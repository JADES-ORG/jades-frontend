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
  titulo?: string;
  contexto?: string[];
  nota?: string;
  monedasColumnas?: string[];
  columnaMoneda?: number;
  monedaFija?: string;
  filasDestacadas?: number[];
  filasSeccion?: number[];
  filasAlerta?: number[];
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

const formatos = ['0', '4', '164', '165', '166', '167'];
const tonos = [
  { fuente: 0, fondo: 0 },
  { fuente: 0, fondo: 3 },
  { fuente: 1, fondo: 2 },
  { fuente: 2, fondo: 4 },
  { fuente: 3, fondo: 5 },
  { fuente: 2, fondo: 3 },
];

function estilo(tono: number, formato = 0) {
  return 1 + tono * formatos.length + formato;
}

function encabezadoFila(hoja: HojaExcel) {
  return hoja.titulo ? 3 + (hoja.contexto?.length ?? 0) : 1;
}

function hojaXml(hoja: HojaExcel) {
  const ultimaCol = columna(hoja.encabezados.length - 1);
  const cabecera = encabezadoFila(hoja);
  const fusiones: string[] = [];
  const cols = hoja.encabezados.map((_, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (hoja.anchos[i] ?? 18) + '" customWidth="1"/>').join('');
  function filaCompleta(n: number, v: string, s: number, altura: number) {
    if (hoja.encabezados.length > 1) fusiones.push('A' + n + ':' + ultimaCol + n);
    return '<row r="' + n + '" ht="' + altura + '" customHeight="1">' + hoja.encabezados.map((_, i) => celda(i === 0 ? v : '', columna(i) + n, s)).join('') + '</row>';
  }
  const portada = hoja.titulo ? filaCompleta(1, hoja.titulo, 37, 34) + (hoja.contexto ?? []).map((v, i) => filaCompleta(i + 2, v, estilo(5), 23)).join('') : '';
  const encabezado = '<row r="' + cabecera + '" ht="32" customHeight="1">' + hoja.encabezados.map((v, i) => celda(v, columna(i) + cabecera, estilo(2))).join('') + '</row>';
  const filas = hoja.filas.map((fila, j) => {
    const n = j + cabecera + 1;
    if (hoja.filasSeccion?.includes(j)) return filaCompleta(n, String(fila[0] ?? ''), estilo(2), 27);
    const tono = hoja.filasDestacadas?.includes(j) ? 3 : hoja.filasAlerta?.includes(j) ? 4 : j % 2 ? 1 : 0;
    let altura = tono >= 3 ? 27 : 21;
    const celdas = hoja.encabezados.map((_, i) => {
      const v = fila[i];
      const ref = columna(i) + n;
      if (typeof v === 'string' && (hoja.fechas?.includes(i) || hoja.fechaHora?.includes(i))) {
        const serial = serialFecha(v);
        if (serial !== null) return celda(serial, ref, estilo(tono, hoja.fechaHora?.includes(i) ? 3 : 2));
      }
      if (typeof v === 'string') altura = Math.max(altura, Math.min(180, Math.ceil(v.length / Math.max(8, (hoja.anchos[i] ?? 18) - 2)) * 16 + 5));
      const importe = typeof v === 'number' && (hoja.importes?.includes(i) || hoja.filasImportes?.includes(j));
      const moneda = hoja.monedasColumnas?.[i - 1] ?? hoja.monedaFija ?? (hoja.columnaMoneda != null && hoja.columnaMoneda >= 0 ? fila[hoja.columnaMoneda] : undefined);
      return celda(v, ref, estilo(tono, importe ? moneda === 'PEN' ? 4 : moneda === 'USD' ? 5 : 1 : 0));
    }).join('');
    return '<row r="' + n + '" ht="' + altura + '" customHeight="1">' + celdas + '</row>';
  }).join('');
  const nota = hoja.nota ? filaCompleta(cabecera + hoja.filas.length + 2, hoja.nota, estilo(5), 45) : '';
  const filtro = hoja.filas.length && hoja.filtro !== false ? '<autoFilter ref="A' + cabecera + ':' + ultimaCol + (hoja.filas.length + cabecera) + '"/>' : '';
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" view="normal" topLeftCell="A1" workbookViewId="0"><selection activeCell="A1" sqref="A1"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="21"/><cols>' + cols + '</cols><sheetData>' + portada + encabezado + filas + nota + '</sheetData>' + filtro + (fusiones.length ? '<mergeCells count="' + fusiones.length + '">' + fusiones.map(r => '<mergeCell ref="' + r + '"/>').join('') + '</mergeCells>' : '') + '<printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="' + (hoja.encabezados.length > 5 ? 'landscape' : 'portrait') + '" fitToWidth="1" fitToHeight="0"/></worksheet>';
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
  const fuentes = [
    '<font><sz val="11"/><color rgb="FF182230"/><name val="Calibri"/></font>',
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>',
    '<font><b/><sz val="12"/><color rgb="FF087F5B"/><name val="Calibri"/></font>',
    '<font><b/><sz val="12"/><color rgb="FFB91C1C"/><name val="Calibri"/></font>',
    '<font><b/><sz val="18"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>',
  ];
  const rellenos = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>', ...['FF102F2A','FFF3F6F5','FFE5F3ED','FFFCEBEC'].map(color => '<fill><patternFill patternType="solid"><fgColor rgb="' + color + '"/><bgColor indexed="64"/></patternFill></fill>')];
  const estiloCelda = (fuente: number, fondo: number, formato: string) => '<xf numFmtId="' + formato + '" fontId="' + fuente + '" fillId="' + fondo + '" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>';
  const estilosCelda = [estiloCelda(0,0,'0'), ...tonos.flatMap(t => formatos.map(f => estiloCelda(t.fuente,t.fondo,f))), estiloCelda(4,2,'0')];
  const estilos = '<styleSheet xmlns="' + ns + '"><numFmts count="4"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy hh:mm"/><numFmt numFmtId="166" formatCode="&quot;S/ &quot;#,##0.00"/><numFmt numFmtId="167" formatCode="&quot;US$ &quot;#,##0.00"/></numFmts><fonts count="' + fuentes.length + '">' + fuentes.join('') + '</fonts><fills count="' + rellenos.length + '">' + rellenos.join('') + '</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + estilosCelda.length + '">' + estilosCelda.join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const titulosImpresion = '<definedNames>' + hojas.map((h,i) => '<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">' + xml("'" + h.nombre.replace(/'/g, "''") + "'!$1:$" + encabezadoFila(h)) + '</definedName>').join('') + '</definedNames>';
  const archivos = [
    ['[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + tipo + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + tipo + 'styles+xml"/>' + hojas.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + tipo + 'worksheet+xml"/>').join('') + '</Types>'],
    ['_rels/.rels', '<Relationships xmlns="' + pkg + '"><Relationship Id="rId1" Type="' + rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<workbook xmlns="' + ns + '" xmlns:r="' + rel + '"><bookViews><workbookView/></bookViews><sheets>' + hojas.map((h, i) => '<sheet name="' + xml(h.nombre) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets>' + titulosImpresion + '</workbook>'],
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
