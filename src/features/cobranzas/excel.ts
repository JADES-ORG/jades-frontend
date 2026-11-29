type Celda = string | number | null | undefined;

export interface HojaExcel {
  nombre: string;
  encabezados: string[];
  filas: Celda[][];
  anchos: number[];
  importes?: number[];
  filasImportes?: number[];
  fechas?: number[];
  fechaHora?: number[];
  filtro?: boolean;
}

function xml(v: Celda) {
  return String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function columna(i: number) {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
  return s;
}

function serialFecha(v: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(v);
  if (!m) return null;
  const n = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0), Number(m[6] ?? 0));
  return n / 86400000 + 25569;
}

function celda(v: Celda, ref: string, estilo: number) {
  if (typeof v === 'number' && Number.isFinite(v)) return '<c r="' + ref + '" s="' + estilo + '"><v>' + v + '</v></c>';
  return '<c r="' + ref + '" s="' + estilo + '" t="inlineStr"><is><t xml:space="preserve">' + xml(String(v ?? '').slice(0, 32767)) + '</t></is></c>';
}

function hojaXml(hoja: HojaExcel) {
  const cols = hoja.encabezados.map((_, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (hoja.anchos[i] ?? 18) + '" customWidth="1"/>').join('');
  const encabezado = '<row r="1" ht="32" customHeight="1">' + hoja.encabezados.map((v, i) => celda(v, columna(i) + '1', 1)).join('') + '</row>';
  const filas = hoja.filas.map((fila, j) => {
    const n = j + 2;
    let altura = 19;
    const celdas = hoja.encabezados.map((_, i) => {
      const v = fila[i];
      const ref = columna(i) + n;
      if (typeof v === 'string' && (hoja.fechas?.includes(i) || hoja.fechaHora?.includes(i))) {
        const serial = serialFecha(v);
        if (serial !== null) return celda(serial, ref, hoja.fechaHora?.includes(i) ? 4 : 3);
      }
      if (typeof v === 'string') altura = Math.max(altura, Math.min(180, Math.ceil(v.length / Math.max(8, (hoja.anchos[i] ?? 18) - 2)) * 16 + 3));
      return celda(v, ref, (hoja.importes?.includes(i) || hoja.filasImportes?.includes(j)) && typeof v === 'number' ? 2 : typeof v === 'string' ? 5 : 0);
    }).join('');
    return '<row r="' + n + '" ht="' + altura + '" customHeight="1">' + celdas + '</row>';
  }).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="19"/><cols>' + cols + '</cols><sheetData>' + encabezado + filas + '</sheetData>' + (hoja.filas.length && hoja.filtro !== false ? '<autoFilter ref="A1:' + columna(hoja.encabezados.length - 1) + (hoja.filas.length + 1) + '"/>' : '') + '</worksheet>';
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zip(archivos: string[][], codificar: (valor: string) => Uint8Array) {
  const partes: Uint8Array[] = [];
  const centrales: Uint8Array[] = [];
  let offset = 0;
  for (const [ruta, contenido] of archivos) {
    const nombre = codificar(ruta);
    const datos = codificar(contenido);
    const crc = crc32(datos);
    const local = new Uint8Array(30 + nombre.length);
    const l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true);
    l.setUint16(6, 0x0800, true);
    l.setUint16(12, 33, true);
    l.setUint32(14, crc, true);
    l.setUint32(18, datos.length, true);
    l.setUint32(22, datos.length, true);
    l.setUint16(26, nombre.length, true);
    local.set(nombre, 30);
    const central = new Uint8Array(46 + nombre.length);
    const c = new DataView(central.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(14, 33, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, datos.length, true);
    c.setUint32(24, datos.length, true);
    c.setUint16(28, nombre.length, true);
    c.setUint32(42, offset, true);
    central.set(nombre, 46);
    partes.push(local, datos);
    centrales.push(central);
    offset += local.length + datos.length;
  }
  const tamCentral = centrales.reduce((s, c) => s + c.length, 0);
  const fin = new Uint8Array(22);
  const f = new DataView(fin.buffer);
  f.setUint32(0, 0x06054b50, true);
  f.setUint16(8, archivos.length, true);
  f.setUint16(10, archivos.length, true);
  f.setUint32(12, tamCentral, true);
  f.setUint32(16, offset, true);
  const salida = new Uint8Array(new ArrayBuffer(offset + tamCentral + fin.length));
  let pos = 0;
  for (const p of [...partes, ...centrales, fin]) { salida.set(p, pos); pos += p.length; }
  return salida;
}

export function crearLibro(hojas: HojaExcel[], codificar = (valor: string) => new TextEncoder().encode(valor)) {
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const estilos = '<styleSheet xmlns="' + ns + '"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><color rgb="FF182230"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF102F2A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const archivos = [
    ['[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + tipo + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + tipo + 'styles+xml"/>' + hojas.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + tipo + 'worksheet+xml"/>').join('') + '</Types>'],
    ['_rels/.rels', '<Relationships xmlns="' + pkg + '"><Relationship Id="rId1" Type="' + rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<workbook xmlns="' + ns + '" xmlns:r="' + rel + '"><bookViews><workbookView/></bookViews><sheets>' + hojas.map((h, i) => '<sheet name="' + xml(h.nombre) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<Relationships xmlns="' + pkg + '">' + hojas.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + rel + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (hojas.length + 1) + '" Type="' + rel + '/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', estilos],
    ...hojas.map((h, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', hojaXml(h)])
  ];
  return zip(archivos, codificar);
}

export function descargarExcel(nombre: string, hojas: HojaExcel[]) {
  const bytes = crearLibro(hojas);
  const url = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre + '.xlsx';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
