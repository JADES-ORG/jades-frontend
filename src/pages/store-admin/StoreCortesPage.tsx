import { TasasHistoricas } from '../../components/store-admin/TasasHistoricas';
import { coincideBusqueda } from '../../features/busqueda';
import { SelectorFiltro, SelectorMes } from '../../components/shared/SelectorFiltro';
import { identificarObligacion } from '../../features/cobranzas/cuentas';
import { Paginacion } from '../../components/shared/Paginacion';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, CircleCheck, Clock, Download, Eye, Search, Users, Wallet } from 'lucide-react';
import { descargarExcel, type HojaExcel } from '../../features/cobranzas/excel';
import { ModalShell, cuerpoModal } from '../../components/store-admin/ModalShell';
import { consultarCorteTienda, consultarCronograma, consultarPagoUnico } from '../../api/finanzas';
import { listarVentas } from '../../api/ventas';
import type { VentaResponse } from '../../types/ventas';
import { obtenerMensajeError } from '../../api/errores';
import { DetalleCorteModal, type CorteItemData } from '../../components/store-admin/DetalleCorteModal';
import { EstadoBadge } from '../../components/store-admin/EstadoBadge';
import { dinero, fecha, hoyLima } from '../../features/client-portal/model';
import type { CorteResponse, CronogramaResponse, PagoUnicoResponse } from '../../types/finanzas';

function filasDelCorte(cortes: CorteResponse[], dia: string, ventas: VentaResponse[]): CorteItemData[] {
  const fechas = new Map(ventas.map(venta => [venta.id, venta]));
  return cortes.flatMap(corte => {
    const cliente = corte.nombreCliente;
    const compras = new Map(corte.compras.map(compra => [compra.idVenta, compra]));
    return [
      ...corte.obligaciones.map(obligacion => ({
        idVenta: obligacion.idVenta,
        modalidadPago: compras.get(obligacion.idVenta)?.modalidadPago ?? fechas.get(obligacion.idVenta)?.modalidadPago,
        id: `cuota-${obligacion.idCuota}`,
        cliente,
        obligacion: identificarObligacion(compras.get(obligacion.idVenta)?.modalidadPago ?? fechas.get(obligacion.idVenta)?.modalidadPago, obligacion.numeroCuota, obligacion.codigoCredito),
        fechaCorte: obligacion.fechaCorteObligacion,
        fechaPago: obligacion.fechaVencimiento,
        fechaCompra: compras.get(obligacion.idVenta)?.fechaVenta ?? fechas.get(obligacion.idVenta)?.fechaVenta,
        diasAtraso: obligacion.diasAtraso,
        capital: obligacion.amortizacion,
        interesCompensatorio: obligacion.interes,
        mora: obligacion.moraCalculada,
        totalPagar: obligacion.totalPagar,
        moneda: corte.moneda,
        estado: obligacion.enMora ? 'En mora' : obligacion.fechaVencimiento > dia ? 'Por vencer' : 'Pendiente',
        detalles: obligacion.detalles,
      })),
      ...corte.pagosRegistrados.map(pago => ({
        idVenta: pago.idVenta,
        modalidadPago: pago.modalidadPago,
        id: `pago-${pago.idPago}`,
        cliente,
        obligacion: identificarObligacion(pago.modalidadPago, pago.numeroCuota, pago.codigoCredito),
        fechaCorte: pago.fechaCorteObligacion,
        fechaPago: pago.fechaPagoPactada,
        fechaCompra: pago.fechaCompra,
        fechaPagoEfectivo: pago.horaPagoEfectivo ? `${pago.fechaPagoEfectivo}T${pago.horaPagoEfectivo}` : pago.fechaPagoEfectivo,
        medioPago: pago.medioPago,
        diasAtraso: pago.diasAtraso,
        capital: pago.capitalPagado,
        interesCompensatorio: pago.interesPagado,
        mora: pago.moraPagada,
        totalPagar: pago.totalPagado,
        moneda: pago.moneda,
        estado: 'Pagado',
        detalles: pago.detalles,
      })),
    ];
  });
}

function cobradoEnPeriodo(fila: CorteItemData, ciclo: string) {
  return fila.estado === 'Pagado' && fila.fechaPagoEfectivo?.slice(0, 7) === ciclo;
}

function comprasOrdenadas(corte: CorteResponse) {
  return [...corte.compras].sort((a, b) => (a.fechaVenta + a.horaVenta).localeCompare(b.fechaVenta + b.horaVenta) || a.idVenta - b.idVenta);
}

type CompraDelCorte = { corte: CorteResponse; compra: CorteResponse['compras'][number] };

function sumarImportes(datos: CorteItemData[]) {
  return datos.reduce((total, f) => total + Math.round(f.totalPagar * 100), 0) / 100;
}

function tieneMovimientos(corte: CorteResponse) {
  return corte.compras.length > 0 || corte.obligaciones.length > 0 || corte.pagosRegistrados.length > 0;
}

function ahoraLima() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date()).replace(' ', 'T');
}

function siguientePeriodo(periodo: string) {
  const [anio, mes] = periodo.split('-').map(Number);
  return String(anio + (mes === 12 ? 1 : 0)).padStart(4, '0') + '-' + String(mes === 12 ? 1 : mes + 1).padStart(2, '0');
}

function normalizarMomento(valor: string) {
  return valor.length === 16 ? valor + ':00' : valor.slice(0, 19);
}

function fechasCorte(corte: CorteResponse) {
  return [...new Set([
    ...(corte.fechaCorteActual && corte.horaCorte ? [corte.fechaCorteActual + 'T' + corte.horaCorte] : []),
    ...corte.compras.map(c => c.fechaCorteAsignada),
    ...corte.obligaciones.map(o => o.fechaCorteObligacion),
    ...corte.pagosRegistrados.map(p => p.fechaCorteObligacion),
    ...(corte.cierres ?? []).map(c => c.fechaCorte),
  ].filter((d): d is string => !!d && d.slice(0, 7) === corte.ciclo).map(d => d.includes('T') ? normalizarMomento(d) : d))].sort();
}

function estadoCorte(corte: CorteResponse, ahora: string) {
  const fechas = fechasCorte(corte);
  if (!fechas.length) return 'Sin corte del ciclo';
  if (fechas.some(f => f.includes('T') && f > ahora)) return 'Preliminar';
  if (corte.calendarioIncompleto || fechas.some(f => !f.includes('T')) || !corte.cierres) return 'Por verificar';
  const generados = new Set(corte.cierres.filter(c => c.fechaGeneracion).map(c => normalizarMomento(c.fechaCorte)));
  return fechas.every(f => generados.has(f)) ? 'Cerrado' : 'Pendiente de generación';
}

function tonoEstadoCorte(estado: string) {
  if (estado === 'Cerrado') return 'bg-jades-soft text-jades-primary';
  if (estado === 'Pendiente de generación' || estado === 'Por verificar') return 'bg-jades-warning-bg text-jades-warning';
  return 'bg-jades-subtle text-jades-muted';
}

function registroGeneracion(corte: CorteResponse) {
  const fechas = fechasCorte(corte);
  const generados = (corte.cierres ?? []).filter(c => c.fechaGeneracion && fechas.includes(normalizarMomento(c.fechaCorte)));
  const ultima = generados.map(c => c.fechaGeneracion!).sort().at(-1);
  if (!ultima) return '';
  return (fechas.length > 1 ? generados.length + ' de ' + fechas.length + ' listados generados · Última generación: ' : 'Listado generado: ') + fechaConHora(ultima);
}

function etiquetaCorte(corte: CorteResponse) {
  const fechas = fechasCorte(corte);
  return fechas.length > 1 ? 'Varias fechas' : fechas.length ? fecha(fechas[0]) : '—';
}

function totalVencido(cortes: CorteResponse[], moneda: string) {
  return Math.round(cortes.filter(c => c.moneda === moneda).flatMap(c => c.obligaciones)
    .filter(o => o.enMora).reduce((s, o) => s + o.totalPagar, 0) * 100) / 100;
}

function clientesConDeuda(cortes: CorteResponse[]) {
  return new Set(cortes.filter(c => c.obligaciones.some(o => o.totalPagar > 0)).map(c => c.idCliente)).size;
}

function montoResumen(cortes: CorteResponse[], moneda: string, campo: keyof CorteResponse['resumen']) {
  return Math.round(cortes.filter(c => c.moneda === moneda).reduce((s, c) => s + c.resumen[campo], 0) * 100) / 100;
}

function productosTexto(detalles: VentaResponse['detalles']) {
  return detalles.map(d => d.cantidad + ' × ' + d.nombreProducto + ' (' + d.subtotal.toFixed(2) + ')').join(' / ');
}

function descargarInforme(ciclo: string, dia: string, cortes: CorteResponse[], filas: CorteItemData[], moneda: string, individual = false) {
  const monedas = moneda ? [moneda] : ['PEN', 'USD'];
  const cliente = individual ? cortes[0] : undefined;
  if (individual && !cliente) return;
  const orden = (a: CorteItemData, b: CorteItemData) => a.cliente.localeCompare(b.cliente, 'es-PE') || (a.fechaCompra ?? '').localeCompare(b.fechaCompra ?? '') || a.fechaPago.localeCompare(b.fechaPago);
  const pendientes = filas.filter(f => f.estado !== 'Pagado').sort(orden);
  const pagadas = filas.filter(f => cobradoEnPeriodo(f, ciclo)).sort(orden);
  const pagosOtrosMeses = filas.filter(f => f.estado === 'Pagado' && !cobradoEnPeriodo(f, ciclo)).sort(orden);
  const origen = (f: CorteItemData) => f.fechaCorte?.slice(0, 7) === ciclo ? 'Ciclo seleccionado' : f.fechaCorte && f.fechaCorte.slice(0, 7) < ciclo ? 'Ciclos anteriores' : 'Sin clasificar';
  const porOrigen = (datos: CorteItemData[], tipo: string) => sumarImportes(datos.filter(f => origen(f) === tipo));
  const compras = [...cortes].sort((a,b) => a.nombreCliente.localeCompare(b.nombreCliente, 'es-PE')).flatMap(corte => comprasOrdenadas(corte).map(compra => ({ corte, compra })));
  const periodo = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(ciclo + '-01T12:00:00Z'));
  const nombrePeriodo = periodo.charAt(0).toUpperCase() + periodo.slice(1);
  const contexto = [
    cortes[0]?.nombreTienda ?? 'JADES',
    ...(cliente ? [cliente.nombreCliente + ' · DNI ' + cliente.documentoCliente] : []),
    'Periodo: ' + nombrePeriodo + ' · Actualizado al ' + fecha(dia),
    'Moneda: ' + (moneda === 'PEN' ? 'Soles (PEN)' : moneda === 'USD' ? 'Dólares (USD)' : 'Soles y dólares'),
    ...(ciclo > dia.slice(0, 7) ? ['Periodo preliminar · Importes sujetos a cambios hasta el corte.'] : []),
  ];
  const resumen: HojaExcel = {
    nombre: 'Resumen', encabezados: ['Indicador', ...monedas], anchos: [46, ...monedas.map(() => 25)], filtro: false, filasImportes: [], monedasColumnas: monedas,
    filasDestacadas: [], filasSeccion: [], filasAlerta: [], filas: [],
    nota: 'Los saldos se evalúan a la fecha de actualización e incluyen las obligaciones pendientes del ciclo y de periodos anteriores. Total cobrado considera exclusivamente los pagos realizados en el mes seleccionado.',
  };
  function filaResumen(etiqueta: string, valores: (string | number)[], importe = false, tono?: 'destacado' | 'seccion' | 'alerta') {
    const i = resumen.filas.length;
    resumen.filas.push([etiqueta, ...valores]);
    if (importe) resumen.filasImportes?.push(i);
    if (tono === 'destacado') resumen.filasDestacadas?.push(i);
    if (tono === 'seccion') resumen.filasSeccion?.push(i);
    if (tono === 'alerta') resumen.filasAlerta?.push(i);
  }
  const totales = (campo: keyof CorteResponse['resumen']) => monedas.map(m => montoResumen(cortes, m, campo));
  const pendientesMoneda = (m: string) => pendientes.filter(f => f.moneda === m);
  if (cliente) {
    const fechas = fechasCorte(cliente);
    filaResumen('Fecha de corte', [fechas.length === 1 ? fechaConHora(fechas[0]) : etiquetaCorte(cliente)]);
    if (fechas.length > 1) fechas.forEach((f, i) => filaResumen('Corte ' + (i + 1), [fechaConHora(f)]));
    filaResumen('Estado del corte', [estadoCorte(cliente, ahoraLima())]);
    const registro = registroGeneracion(cliente);
    if (registro) resumen.nota += ' ' + registro + '.';
    filaResumen('Fecha de pago pactada', [cliente.fechaLimitePago ? fecha(cliente.fechaLimitePago) : 'Consultar obligaciones']);
    filaResumen('Situación de cobranza', [], false, 'seccion');
  }
  filaResumen('Total por cobrar', totales('totalExigible'), true, 'destacado');
  filaResumen('Cobrado durante el mes', totales('totalPagadoListado'), true);
  filaResumen('Total vencido', monedas.map(m => totalVencido(cortes, m)), true, 'alerta');
  if (!cliente) {
    filaResumen('Clientes con deuda', monedas.map(m => clientesConDeuda(cortes.filter(c => c.moneda === m))));
    if (monedas.length > 1) resumen.nota += ' Total de clientes distintos con deuda: ' + clientesConDeuda(cortes) + '.';
  }
  filaResumen('Obligaciones pendientes', monedas.map(m => pendientesMoneda(m).length));
  filaResumen('Composición del saldo pendiente', [], false, 'seccion');
  filaResumen('Capital pendiente', totales('totalCapitalExigible'), true);
  filaResumen('Interés por financiamiento', totales('totalInteresesPeriodo'), true);
  filaResumen('Interés por mora', totales('totalMoraAcumulada'), true);
  filaResumen('Origen del saldo pendiente', [], false, 'seccion');
  filaResumen('Pendiente del ciclo', monedas.map(m => porOrigen(pendientesMoneda(m), 'Ciclo seleccionado')), true);
  filaResumen('Deuda de ciclos anteriores', monedas.map(m => porOrigen(pendientesMoneda(m), 'Ciclos anteriores')), true);
  if (pendientes.some(f => origen(f) === 'Sin clasificar')) filaResumen('Otras obligaciones sin clasificar', monedas.map(m => porOrigen(pendientesMoneda(m), 'Sin clasificar')), true);
  filaResumen('Ventas del ciclo', [], false, 'seccion');
  filaResumen('Monto de ventas del ciclo', totales('totalComprasCiclo'), true);
  filaResumen('Cantidad de ventas', monedas.map(m => compras.filter(c => c.corte.moneda === m).length));
  const hojas: HojaExcel[] = [resumen];
  if (!cliente) {
    hojas.push({
      nombre: 'Por cliente', encabezados: ['Cliente', 'DNI', 'Moneda', 'Corte del periodo', 'Estado del corte', 'Pendiente del ciclo', 'Deuda anterior', 'Otras obligaciones', 'Total por cobrar', 'Cobrado durante el mes', 'Total vencido'],
      anchos: [27, 13, 11, 19, 17, 18, 17, 17, 18, 17, 17], importes: [5, 6, 7, 8, 9, 10],
      filas: cortes.filter(tieneMovimientos).sort((a,b) => a.nombreCliente.localeCompare(b.nombreCliente, 'es-PE')).map(c => {
        const deuda = filasDelCorte([c], dia, []).filter(f => f.estado !== 'Pagado');
        return [c.nombreCliente, c.documentoCliente, c.moneda, etiquetaCorte(c), estadoCorte(c, ahoraLima()), porOrigen(deuda, 'Ciclo seleccionado'), porOrigen(deuda, 'Ciclos anteriores'), porOrigen(deuda, 'Sin clasificar'), c.resumen.totalExigible, c.resumen.totalPagadoListado, totalVencido([c], c.moneda)];
      }),
    });
  }
  const detalle: HojaExcel[] = [
    { nombre: 'Ventas del ciclo', encabezados: ['Cliente', 'Referencia', 'Modalidad', 'Cuotas', 'Moneda', 'Fecha de venta', 'Corte asignado', 'Primer pago pactado', 'Monto de venta', 'Interés estimado', 'Productos y servicios'], anchos: [27, 18, 16, 9, 11, 19, 19, 18, 17, 17, 38], importes: [8, 9], fechaHora: [5, 6], fechas: [7],
      filas: compras.map(({ corte, compra }) => [corte.nombreCliente, compra.codigoCredito ?? 'Venta #' + compra.idVenta, compra.modalidadPago === 'UNICO' ? 'Pago único' : 'En cuotas', compra.numeroCuotas, corte.moneda, compra.horaVenta ? compra.fechaVenta + 'T' + compra.horaVenta : compra.fechaVenta, compra.fechaCorteAsignada, compra.fechaPagoAsignada, compra.totalVenta, compra.interesEstimado, productosTexto(compra.detalles)]) },
    { nombre: 'Por cobrar', encabezados: ['Cliente', 'Obligación', 'Moneda', 'Origen de la deuda', 'Fecha de compra', 'Fecha de corte', 'Pago pactado', 'Días de atraso', 'Capital', 'Interés', 'Mora', 'Total por cobrar', 'Estado', 'Productos y servicios'], anchos: [27, 27, 11, 20, 16, 19, 16, 13, 15, 15, 15, 18, 15, 38], importes: [8, 9, 10, 11], fechas: [4, 6], fechaHora: [5],
      filas: pendientes.map(f => [f.cliente, f.obligacion, f.moneda, origen(f), f.fechaCompra, f.fechaCorte, f.fechaPago, f.diasAtraso, f.capital, f.interesCompensatorio, f.mora, f.totalPagar, f.estado, productosTexto(f.detalles)]) },
    { nombre: 'Pagos registrados', encabezados: ['Cliente', 'Obligación', 'Moneda', 'Fecha de compra', 'Fecha de corte', 'Pago pactado', 'Pago realizado', 'Medio de pago', 'Días de atraso', 'Capital pagado', 'Interés pagado', 'Mora pagada', 'Total pagado', 'Productos y servicios'], anchos: [27, 27, 11, 16, 19, 16, 19, 17, 13, 16, 16, 16, 17, 38], importes: [9, 10, 11, 12], fechas: [3, 5], fechaHora: [4, 6],
      filas: pagadas.map(f => [f.cliente, f.obligacion, f.moneda, f.fechaCompra, f.fechaCorte, f.fechaPago, f.fechaPagoEfectivo, f.medioPago, f.diasAtraso, f.capital, f.interesCompensatorio, f.mora, f.totalPagar, productosTexto(f.detalles)]) },
  ];
  if (pagosOtrosMeses.length) {
    const hojaPagos = detalle.find(h => h.nombre === 'Pagos registrados')!;
    detalle.push({
      ...hojaPagos,
      nombre: 'Pagos de otros meses',
      nota: 'Obligaciones del corte seleccionado pagadas en otro mes. Estos importes son informativos y no se suman al cobrado durante el mes.',
      filas: pagosOtrosMeses.map(f => [f.cliente, f.obligacion, f.moneda, f.fechaCompra, f.fechaCorte, f.fechaPago, f.fechaPagoEfectivo, f.medioPago, f.diasAtraso, f.capital, f.interesCompensatorio, f.mora, f.totalPagar, productosTexto(f.detalles)]),
    });
  }
  function seleccionarColumnas(h: HojaExcel, indices: number[]): HojaExcel {
    const ajustar = (columnas?: number[]) => columnas?.filter(i => indices.includes(i)).map(i => indices.indexOf(i));
    return { ...h, encabezados: indices.map(i => h.encabezados[i]), anchos: indices.map(i => h.anchos[i]), filas: h.filas.map(f => indices.map(i => f[i])), importes: ajustar(h.importes), fechas: ajustar(h.fechas), fechaHora: ajustar(h.fechaHora) };
  }
  hojas.push(...detalle.map(h => cliente ? seleccionarColumnas(h, h.encabezados.map((_, i) => i).filter(i => !['Cliente', 'Moneda'].includes(h.encabezados[i]))) : h));
  descargarExcel('JADES-corte-' + ciclo + (cliente ? '-cliente-' + cliente.idCliente : '') + (moneda ? '-' + moneda : '') + '-al-' + dia, hojas.map(h => ({
    ...h,
    titulo: 'JADES · ' + (h.nombre === 'Resumen' ? cliente ? 'Reporte individual de cobranza' : 'Reporte general de cobranza' : h.nombre),
    contexto,
    columnaMoneda: h.encabezados.indexOf('Moneda'),
    monedaFija: cliente?.moneda,
  })));
}

function fechaConHora(valor: string | null | undefined) {
  return fecha(valor) + (valor?.includes('T') ? ' · ' + valor.split('T')[1].slice(0, 5) + ' h' : '');
}

function DetalleCompra({ dato, onClose }: { dato: CompraDelCorte; onClose: () => void }) {
  const { corte, compra } = dato;
  const m = (n: number) => dinero(n, corte.moneda);
  const [plan, setPlan] = useState<CronogramaResponse | null>(null);
  const [unico, setUnico] = useState<PagoUnicoResponse | null>(null);
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const consulta = compra.modalidadPago === 'UNICO'
      ? consultarPagoUnico(compra.idVenta, controller.signal).then(dato => { if (!controller.signal.aborted) setUnico(dato); })
      : consultarCronograma(compra.idVenta, controller.signal).then(dato => { if (!controller.signal.aborted) setPlan(dato); });
    consulta.catch(causa => { if (!controller.signal.aborted) setError(obtenerMensajeError(causa)); });
    return () => controller.abort();
  }, [compra.idVenta, compra.modalidadPago, intento]);
  const hoy = hoyLima();
  return <ModalShell titulo="Detalle de la venta" descripcion={corte.nombreCliente + ' · ' + (compra.codigoCredito ?? 'Venta #' + compra.idVenta)} onClose={onClose} ancho="detalle">
    <div className={cuerpoModal}>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ['Monto de la venta', m(compra.totalVenta)],
          ['Intereses del financiamiento', m(compra.interesEstimado)],
          ['Total pactado sin mora', plan ? m(plan.totalFinanciamiento) : unico ? m(unico.totalSinMora) : '—'],
        ].map(([k, v], i) => <div key={k} className={'rounded-xl border border-jades-line p-4 ' + (i === 2 ? 'bg-jades-soft' : 'bg-white')}><p className="text-xs text-jades-muted">{k}</p><p className="mt-1 text-xl font-bold tabular-nums text-jades-ink">{v}</p></div>)}
      </div>
      <section className="space-y-3">
        <h4 className="text-sm font-bold text-jades-ink">Información de la venta</h4>
        <dl className="grid grid-cols-2 gap-4 rounded-xl border border-jades-line p-4 text-sm sm:grid-cols-3">
          {[
            ['Fecha de venta', fecha(compra.fechaVenta) + (compra.horaVenta ? ' · ' + compra.horaVenta.slice(0, 5) + ' h' : '')],
            ['Corte asignado', fechaConHora(compra.fechaCorteAsignada)],
            ['Primer pago pactado', fecha(compra.fechaPagoAsignada)],
            ['Modalidad de pago', compra.modalidadPago === 'UNICO' ? 'Pago único' : compra.numeroCuotas + ' cuotas'],
            ['Moneda', corte.moneda === 'PEN' ? 'Soles (PEN)' : 'Dólares (USD)'],
          ].map(([k, v]) => <div key={k}><dt className="text-xs text-jades-muted">{k}</dt><dd className="mt-1 font-semibold text-jades-ink">{v}</dd></div>)}
        </dl>
      </section>
      <section className="space-y-3">
        <h4 className="text-sm font-bold text-jades-ink">Productos y servicios</h4>
        <div className="divide-y divide-jades-line rounded-xl border border-jades-line px-4">
          {compra.detalles.map(d => <div key={d.idProducto} className="flex justify-between gap-3 py-3 text-sm"><span>{d.cantidad} × {d.nombreProducto}</span><strong>{m(d.subtotal)}</strong></div>)}
          {!compra.detalles.length && <p className="py-3 text-sm text-jades-muted">Sin detalle de productos disponible.</p>}
        </div>
      </section>
      <section className="space-y-3">
        <h4 className="text-sm font-bold text-jades-ink">{compra.modalidadPago === 'UNICO' ? 'Pago pactado' : 'Cronograma completo de cuotas'}</h4>
        <p className="text-xs text-jades-muted">Importes originales sin mora. Los estados corresponden a la consulta actual, no solo al corte seleccionado.</p>
        {error ? <p role="alert" className="text-sm text-red-700">{error} <button type="button" className="underline" onClick={() => { setError(''); setIntento(n => n + 1); }}>Reintentar</button></p> : !plan && !unico ? <p role="status" className="text-sm text-jades-muted">Consultando plan de pagos…</p> : <div className="overflow-x-auto rounded-xl border border-jades-line">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-jades-subtle text-xs text-jades-muted"><tr>{['Cuota', 'Vencimiento', 'Capital', 'Interés', 'Importe pactado', 'Estado'].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-jades-line">
              {plan?.cuotas.map(q => <tr key={q.numeroCuota}>
                <td className="p-3">{q.numeroCuota}</td><td className="p-3">{fecha(q.fechaVencimiento)}</td><td className="p-3">{m(q.amortizacion)}</td><td className="p-3">{m(q.interes)}</td><td className="p-3 font-semibold">{m(q.cuota)}</td><td className="p-3"><EstadoBadge estado={q.fechaPagoEfectivo || ['PAGADA', 'PAGADO'].includes(q.estado.toUpperCase()) ? 'Pagado' : q.fechaVencimiento < hoy ? 'En mora' : 'Pendiente'}/></td>
              </tr>)}
              {unico && <tr><td className="p-3">Único</td><td className="p-3">{fecha(unico.fechaPago)}</td><td className="p-3">{m(unico.capital)}</td><td className="p-3">{m(unico.interesCompensatorio)}</td><td className="p-3 font-semibold">{m(unico.totalSinMora)}</td><td className="p-3"><EstadoBadge estado={unico.fechaPagoEfectivo || ['PAGADA', 'PAGADO'].includes(unico.estadoCuota.toUpperCase()) ? 'Pagado' : unico.fechaPago < hoy ? 'En mora' : 'Pendiente'}/></td></tr>}
            </tbody>
          </table>
        </div>}
        {(plan || unico) && <TasasHistoricas plan={plan} unico={unico}/>}
        {plan && <p className="text-xs text-jades-muted">La última cuota puede variar ligeramente por el redondeo a dos decimales.</p>}
      </section>
      <button type="button" onClick={onClose} className="flex items-center gap-2 text-sm font-semibold text-jades-primary"><ArrowLeft className="size-4"/> Volver al reporte del cliente</button>
    </div>
  </ModalShell>;
}

function DetalleClienteCorte({ corte, filas, dia, ahora, onClose, onVenta, onObligacion }: { corte: CorteResponse; filas: CorteItemData[]; dia: string; ahora: string; onClose: () => void; onVenta: (dato: CompraDelCorte) => void; onObligacion: (fila: CorteItemData) => void }) {
  const m = (n: number) => dinero(n, corte.moneda);
  const pendientes = filas.filter(f => f.estado !== 'Pagado');
  const pagos = filas.filter(f => cobradoEnPeriodo(f, corte.ciclo));
  const pagosOtrosMeses = filas.filter(f => f.estado === 'Pagado' && !cobradoEnPeriodo(f, corte.ciclo));
  const anteriores = pendientes.filter(f => !!f.fechaCorte && f.fechaCorte.slice(0, 7) < corte.ciclo);
  const delCiclo = pendientes.filter(f => f.fechaCorte?.slice(0, 7) === corte.ciclo);
  const otros = pendientes.filter(f => !anteriores.includes(f) && !delCiclo.includes(f));
  const sumar = sumarImportes;
  const [tab, setTab] = useState<'ventas' | 'pendientes' | 'pagos'>('ventas');
  const pendienteCiclo = sumar(delCiclo);
  const deudaAnterior = sumar(anteriores);
  const deudaOtros = sumar(otros);
  const diferencia = Math.round(corte.resumen.totalExigible * 100) - Math.round(pendienteCiclo * 100) - Math.round(deudaAnterior * 100) - Math.round(deudaOtros * 100);
  const periodo = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(corte.ciclo + '-01T12:00:00Z'));
  const nombrePeriodo = periodo.charAt(0).toUpperCase() + periodo.slice(1);
  const estado = estadoCorte(corte, ahora);
  const fechas = fechasCorte(corte);
  const grupos = [
    { titulo: 'Obligaciones del ciclo', subtotal: 'Subtotal pendiente del ciclo', descripcion: 'Pagos asignados al corte seleccionado que todavía están pendientes.', datos: delCiclo },
    { titulo: 'Deuda de ciclos anteriores', subtotal: 'Subtotal de deuda anterior', descripcion: 'Obligaciones impagas de cortes anteriores incluidas en el saldo actual.', datos: anteriores },
    { titulo: 'Otras obligaciones', subtotal: 'Subtotal de otras obligaciones', descripcion: 'Obligaciones que no se han podido clasificar dentro del ciclo o de los cortes anteriores.', datos: otros },
    { titulo: 'Cobros del mes', subtotal: 'Total cobrado durante el mes', descripcion: 'Pagos realizados en el mes seleccionado, independientemente de su corte de origen.', datos: pagos, esPago: true },
    { titulo: 'Pagos del corte en otros meses', subtotal: 'Importe informativo (no incluido en el total cobrado)', descripcion: 'Obligaciones del corte seleccionado que se pagaron en otro mes.', datos: pagosOtrosMeses, esPago: true },
  ];
  return <div className="space-y-[18px]">
      <button type="button" onClick={onClose} className="inline-flex items-center gap-2 text-sm font-medium text-jades-muted hover:text-jades-primary"><ArrowLeft className="size-4"/> Volver a cortes y cobranzas</button>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-bold text-jades-ink">Reporte de cobranza</h2><p className="mt-1 text-sm text-jades-ink">{corte.nombreCliente} · DNI {corte.documentoCliente}</p><p className="mt-1 text-xs text-jades-muted">{nombrePeriodo} · {corte.moneda === 'PEN' ? 'Soles (PEN)' : 'Dólares (USD)'}</p></div>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-jades-primary px-4 text-sm font-semibold text-white hover:bg-jades-hover" onClick={() => descargarInforme(corte.ciclo, dia, [corte], filas, corte.moneda, true)}><Download className="size-4"/> Exportar reporte</button>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <div className="min-w-0">
          <p className="text-xs text-jades-muted">{fechas.length === 1 ? 'Fecha y hora de corte' : 'Fechas de corte del periodo'}</p>
          <p className="mt-1 break-words font-semibold text-jades-ink">{fechas.length ? fechas.map(fechaConHora).join(' · ') : 'No disponible'}</p>
        </div>
        <span className={'rounded-full px-3 py-1 text-xs font-semibold ' + tonoEstadoCorte(estado)}>{estado}</span>
      </div>
      {estado === 'Preliminar' && <div className="flex items-start gap-3 rounded-lg border border-jades-line bg-jades-soft p-4 text-sm text-jades-ink">
        <Clock aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-jades-primary"/>
        <div><p className="font-semibold">Reporte preliminar</p><p className="mt-1 text-xs leading-relaxed text-jades-muted">Incluye las operaciones registradas hasta hoy. Los importes pueden variar hasta el corte; no se proyecta la mora futura.</p></div>
      </div>}
      <section className="grid gap-3 md:grid-cols-3">
        <div className="flex flex-col justify-center rounded-xl bg-jades-navy p-5 text-white">
          <div className="mb-2 flex items-center gap-2 text-emerald-100"><Wallet className="size-5"/><p className="text-sm font-medium">Total pendiente de cobro</p></div>
          <p className="mt-1 break-words text-3xl font-bold tabular-nums">{m(corte.resumen.totalExigible)}</p>
          <p className="mt-2 text-xs text-emerald-100">Actualizado al {fecha(dia)} · Incluye los saldos anteriores del reporte.</p>
        </div>
          <div className="flex flex-col justify-center rounded-xl border border-jades-line bg-white p-5">
            <div className="mb-2 flex items-center gap-2 text-jades-primary"><Clock className="size-5"/><p className="text-sm font-medium text-jades-muted">Pendiente del ciclo seleccionado</p></div>
            <p className="mt-2 break-words text-xl font-bold tabular-nums text-jades-ink">{m(pendienteCiclo)}</p>
            <p className="mt-1 text-xs text-jades-muted">{delCiclo.length} {delCiclo.length === 1 ? 'obligación pendiente' : 'obligaciones pendientes'}</p>
          </div>
          <div className={'flex flex-col justify-center rounded-xl border p-5 ' + (deudaAnterior > 0 ? 'border-red-100 bg-red-50' : 'border-jades-line bg-white')}>
            <div className="mb-2 flex items-center gap-2 text-jades-danger"><AlertTriangle className="size-5"/><p className="text-sm font-medium text-jades-muted">Deuda de ciclos anteriores</p></div>
            <p className={'mt-2 break-words text-xl font-bold tabular-nums ' + (deudaAnterior > 0 ? 'text-jades-danger' : 'text-jades-ink')}>{m(deudaAnterior)}</p>
            <p className="mt-1 text-xs text-jades-muted">{anteriores.length} {anteriores.length === 1 ? 'obligación pendiente' : 'obligaciones pendientes'} de otros cortes</p>
          </div>
        {otros.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-jades-line bg-jades-subtle p-3 text-sm md:col-span-3"><span>Otras obligaciones sin clasificar</span><strong className="tabular-nums">{m(deudaOtros)}</strong></div>}
        {diferencia !== 0 && <p role="status" className="rounded-lg border border-jades-line bg-jades-subtle p-3 text-xs text-jades-muted md:col-span-3">El desglose de las obligaciones disponibles no coincide con el total informado por el servidor. Revisa el detalle del reporte.</p>}
      </section>
      <section className="space-y-3 rounded-xl border border-jades-line bg-white p-5">
        <h4 className="text-base font-bold text-jades-ink">Desglose de la deuda</h4>
        <dl className="grid grid-cols-1 gap-4 rounded-xl border border-jades-line p-4 text-sm sm:grid-cols-3">
          {[
            ['Capital por cobrar', m(corte.resumen.totalCapitalExigible)], ['Interés por financiamiento', m(corte.resumen.totalInteresesPeriodo)], ['Interés por mora', m(corte.resumen.totalMoraAcumulada)],
          ].map(([k, v]) => <div key={k}><dt className="text-xs text-jades-muted">{k}</dt><dd className="mt-1 font-semibold tabular-nums text-jades-ink">{v}</dd></div>)}
        </dl>
        <dl className="grid grid-cols-1 gap-3 rounded-xl border border-jades-line bg-jades-subtle p-4 text-sm sm:grid-cols-3">
          <div><dt className="text-xs text-jades-muted">Cobrado durante el mes</dt><dd className="mt-1 font-bold tabular-nums text-jades-primary">{m(corte.resumen.totalPagadoListado)}</dd></div>
          <div><dt className="text-xs text-jades-muted">Total vencido</dt><dd className="mt-1 font-semibold tabular-nums text-jades-ink">{m(totalVencido([corte], corte.moneda))}</dd></div>
          <div><dt className="text-xs text-jades-muted">Fecha de pago pactada</dt><dd className="mt-1 font-semibold text-jades-ink">{corte.fechaLimitePago ? fecha(corte.fechaLimitePago) : 'Consultar obligaciones'}</dd></div>
        </dl>
      </section>
      <section className="rounded-xl border border-jades-line bg-white">
        <div className="px-5 pt-5"><h3 className="text-base font-bold text-jades-ink">Detalle del periodo</h3><p className="mt-1 text-xs text-jades-muted">Consulta las operaciones y sus importes.</p></div>
        <div role="group" aria-label="Detalle del periodo" className="flex flex-wrap gap-x-5 border-b border-jades-line px-5 pt-3">
          {([['ventas', 'Ventas del ciclo'], ['pendientes', 'Obligaciones pendientes'], ['pagos', 'Pagos registrados']] as const).map(([valor, etiqueta]) => <button key={valor} type="button" aria-pressed={tab === valor} onClick={() => setTab(valor)} className={'border-b-2 px-1 py-3 text-sm font-medium transition ' + (tab === valor ? 'border-jades-primary text-jades-primary' : 'border-transparent text-jades-muted hover:text-jades-ink')}>{etiqueta}</button>)}
        </div>
        <div className="space-y-5 p-5">
      {tab === 'ventas' && <section className="space-y-3">
        <div><h4 className="text-sm font-bold text-jades-ink">Ventas del ciclo</h4><p className="mt-1 text-xs text-jades-muted">Ordenadas por fecha de venta. Consulta los productos, intereses y el plan completo de cada operación.</p></div>
        <div className="overflow-x-auto rounded-xl border border-jades-line">
          <table className="w-full min-w-[650px] table-fixed text-left text-xs">
            <colgroup>{[22, 19, 20, 15, 17, 7].map((ancho, i) => <col key={i} style={{ width: ancho + '%' }}/>)}</colgroup>
            <thead className="bg-jades-subtle text-xs text-jades-muted"><tr>{['Venta', 'Fecha', 'Modalidad', 'Monto', 'Intereses del plan', ''].map((h,i) => <th key={i} className="p-3">{h || <span className="sr-only">Detalle</span>}</th>)}</tr></thead>
            <tbody className="divide-y divide-jades-line">{comprasOrdenadas(corte).map(compra => <tr key={compra.idVenta}><td className="p-3 font-semibold">{compra.codigoCredito ?? 'Venta #' + compra.idVenta}</td><td className="p-3">{fecha(compra.fechaVenta)}</td><td className="p-3">{compra.modalidadPago === 'UNICO' ? 'Pago único' : compra.numeroCuotas + ' cuotas'}</td><td className="p-3">{m(compra.totalVenta)}</td><td className="p-3">{m(compra.interesEstimado)}</td><td className="p-1 text-center"><button type="button" aria-label="Ver detalle de la venta" title="Ver detalle de la venta" className="inline-grid size-9 place-items-center rounded-lg text-jades-muted hover:bg-jades-soft hover:text-jades-primary" onClick={() => onVenta({ corte, compra })}><Eye className="size-4"/></button></td></tr>)}
            {!corte.compras.length && <tr><td colSpan={6} className="p-4 text-center text-jades-muted">No hay ventas asignadas a este ciclo.</td></tr>}</tbody>
          </table>
        </div>
      </section>}
      {tab !== 'ventas' && grupos.filter(g => tab === 'pagos' ? g.esPago && (g.datos.length > 0 || g.titulo === 'Cobros del mes') : !g.esPago && (g.datos.length > 0 || g.titulo === 'Obligaciones del ciclo')).map(g => <section key={g.titulo} className="space-y-3">
        <div><h4 className="text-sm font-bold text-jades-ink">{g.titulo}</h4><p className="mt-1 text-xs text-jades-muted">{g.descripcion}</p></div>
        <div className="overflow-x-auto rounded-xl border border-jades-line">
          <table className="w-full min-w-[650px] table-fixed text-left text-xs">
            <colgroup>{[23, 16, 10, 10, 9, 12, 13, 7].map((ancho, i) => <col key={i} style={{ width: ancho + '%' }}/>)}</colgroup>
            <thead className="bg-jades-subtle text-jades-muted"><tr>{['Obligación', g.esPago ? 'Fecha de pago' : 'Pago pactado', 'Capital', 'Interés', 'Mora', 'Total', 'Estado', ''].map((h,i) => <th key={i} className="p-3">{h || <span className="sr-only">Detalle</span>}</th>)}</tr></thead>
            <tbody className="divide-y divide-jades-line">{[...g.datos].sort((a,b) => (a.fechaCompra ?? '').localeCompare(b.fechaCompra ?? '') || a.fechaPago.localeCompare(b.fechaPago)).map(f => <tr key={f.id}>
              <td className="p-3 font-semibold">{f.obligacion}</td><td className="p-3">{fecha(g.esPago ? f.fechaPagoEfectivo : f.fechaPago)}</td><td className="p-3">{m(f.capital)}</td><td className="p-3">{m(f.interesCompensatorio)}</td><td className="p-3">{m(f.mora)}</td><td className="p-3 font-semibold">{m(f.totalPagar)}</td><td className="p-2"><EstadoBadge estado={f.estado}/></td><td className="p-1 text-center"><button type="button" title="Ver detalle" aria-label={'Ver ' + f.obligacion} className="inline-grid size-9 place-items-center rounded-lg text-jades-muted hover:bg-jades-soft hover:text-jades-primary" onClick={() => onObligacion(f)}><Eye className="size-4"/></button></td>
            </tr>)}
            {!g.datos.length && <tr><td colSpan={8} className="p-4 text-center text-jades-muted">{tab === 'pagos' ? 'No hay cobros durante el mes seleccionado.' : 'Sin obligaciones por cobrar en este ciclo. Las cuotas futuras están en el detalle de cada venta.'}</td></tr>}</tbody>
            <tfoot className="border-t border-jades-line bg-jades-subtle text-jades-ink"><tr>
              <th scope="row" colSpan={5} className="px-3 py-3 text-left text-xs font-semibold">{g.subtotal}</th>
              <td className="break-words px-3 py-3 text-xs font-bold tabular-nums">{m(sumar(g.datos))}</td>
              <td colSpan={2}/>
            </tr></tfoot>
          </table>
        </div>
      </section>)}
        </div>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-jades-line pt-3 text-xs text-jades-muted">
        <span>Los saldos y la mora corresponden a la fecha de actualización, no al saldo original del cierre.</span>
        {registroGeneracion(corte) && <span className="inline-flex items-center gap-1.5"><Clock aria-hidden="true" className="size-3.5"/>{registroGeneracion(corte)}</span>}
      </footer>
  </div>;
}

export function StoreCortesPage({ idTienda }: { idTienda: number }) {
  const [ahora, setAhora] = useState(ahoraLima);
  const hoy = ahora.slice(0, 10);
  const periodoActual = hoy.slice(0, 7);
  const periodoMaximo = siguientePeriodo(periodoActual);
  const [ciclo, setCiclo] = useState(periodoActual);
  const periodoValido = !!ciclo && ciclo <= periodoMaximo;
  const periodoPreliminar = ciclo > periodoActual;
  const dia = hoy;
  const [intento, setIntento] = useState(0);
  const [consulta, setConsulta] = useState<{ clave: string; datos: CorteResponse[]; error: string; consultado?: string; ventas?: VentaResponse[]; errorVentas?: string }>();
  const [clienteSeleccionado, setClienteSeleccionado] = useState<{ idCliente: number; moneda: string } | null>(null);
  const scrollListado = useRef(0);
  const [seleccionado, setSeleccionado] = useState<CorteItemData | null>(null);
  const [compraSeleccionada, setCompraSeleccionada] = useState<CompraDelCorte | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [moneda, setMoneda] = useState('');
  const [pagina, setPagina] = useState(1);
  const clave = `${idTienda}|${ciclo}|${dia}`;
  const resultado = consulta?.clave === clave ? consulta : null;

  useEffect(() => {
    const actualizar = () => setAhora(ahoraLima());
    const timer = window.setInterval(actualizar, 30000);
    window.addEventListener('focus', actualizar);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', actualizar); };
  }, []);

  useEffect(() => {
    if (!periodoValido) return;
    const controller = new AbortController();
    const horaConsulta = ahoraLima();
    consultarCorteTienda(idTienda, { ciclo, fechaEvaluacion: dia }, controller.signal)
      .then(async datos => {
        const requiereVentas = datos.some(corte => {
          const incluidas = new Set(corte.compras.map(compra => compra.idVenta));
          return corte.obligaciones.some(obligacion => !incluidas.has(obligacion.idVenta));
        });
        if (!requiereVentas) {
          if (!controller.signal.aborted) setConsulta({ clave, datos, error: '', consultado: horaConsulta });
          return;
        }
        try {
          const ventas = await listarVentas(idTienda, undefined, controller.signal);
          if (!controller.signal.aborted) setConsulta({ clave, datos, ventas, error: '', consultado: horaConsulta });
        } catch (causa) {
          if (!controller.signal.aborted) setConsulta({ clave, datos, error: '', consultado: horaConsulta, errorVentas: obtenerMensajeError(causa) });
        }
      })
      .catch((error: unknown) => { if (!controller.signal.aborted) setConsulta({ clave, datos: [], error: obtenerMensajeError(error) }); });
    return () => controller.abort();
  }, [idTienda, ciclo, dia, clave, intento, periodoValido]);

  const hayCierrePendiente = (resultado?.datos ?? []).some(corte => {
    if (!corte.cierres) return false;
    return corte.cierres.some(c => !c.fechaGeneracion && normalizarMomento(c.fechaCorte) <= ahora);
  });
  useEffect(() => {
    if (!hayCierrePendiente) return;
    const actualizar = () => setIntento(n => n + 1);
    const timer = window.setInterval(actualizar, 30000);
    window.addEventListener('focus', actualizar);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', actualizar); };
  }, [hayCierrePendiente]);

  const cortes = (resultado?.datos ?? []).filter(corte => !moneda || corte.moneda === moneda);
  const filas = filasDelCorte(cortes, dia, resultado?.ventas ?? []);
  const filtradas = cortes.filter(corte => tieneMovimientos(corte) && (
    coincideBusqueda(busqueda, corte.nombreCliente, corte.documentoCliente)
    || corte.compras.some(compra => coincideBusqueda(busqueda, compra.codigoCredito ?? 'Venta #' + compra.idVenta))
    || filasDelCorte([corte], dia, resultado?.ventas ?? []).some(fila => coincideBusqueda(busqueda, fila.obligacion))
  ))
    .sort((a, b) => a.nombreCliente.localeCompare(b.nombreCliente, 'es-PE') || a.idCliente - b.idCliente);
  const total = filtradas.length;
  const paginaActual = Math.min(pagina, Math.max(1, Math.ceil(total / 10)));
  const monedas = moneda ? [moneda] : ['PEN', 'USD'];
  const corteDetalle = clienteSeleccionado ? cortes.find(c => c.idCliente === clienteSeleccionado.idCliente && c.moneda === clienteSeleccionado.moneda) : undefined;
  const volver = () => { setClienteSeleccionado(null); window.requestAnimationFrame(() => window.scrollTo(0, scrollListado.current)); };
  return <div className="space-y-[18px]">
    {clienteSeleccionado ? (corteDetalle ? <DetalleClienteCorte key={corteDetalle.idCliente + '-' + corteDetalle.moneda} corte={corteDetalle} filas={filasDelCorte([corteDetalle], dia, resultado?.ventas ?? [])} dia={dia} ahora={ahora} onClose={volver} onVenta={setCompraSeleccionada} onObligacion={setSeleccionado}/> : <div className="space-y-3"><button type="button" className="text-sm font-medium text-jades-primary" onClick={volver}>Volver a cortes y cobranzas</button><p role="status" className="text-sm text-jades-muted">{resultado ? 'No hay datos del cliente para esta consulta.' : 'Actualizando reporte…'}</p></div>) : <>
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h2 className="text-xl font-bold text-jades-ink">Cortes y cobranzas</h2><p className="mt-1 text-sm text-jades-muted">Consulta los reportes de facturación y cobranza de tus clientes.</p></div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-[205px] gap-1.5 text-xs font-semibold text-jades-muted"><span>Periodo de facturación</span><SelectorMes nombre="Periodo de facturación" valor={ciclo} maximo={periodoMaximo} onCambiar={valor => { setCiclo(valor); setPagina(1); }}/></div>
      </div>
    </header>
    <p className="flex items-center gap-2 text-xs text-jades-muted"><Clock aria-hidden="true" className="size-4"/> Saldos actualizados al {fecha(dia)} · El estado de cada corte se confirma con el registro del servidor.</p>
    {!periodoValido && <p role="alert" className="text-sm text-red-700">Selecciona un periodo anterior, el actual o el siguiente.</p>}
    {periodoValido && periodoPreliminar && <div className="flex items-start gap-3 rounded-xl border border-jades-line bg-jades-soft p-4">
      <Clock aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-jades-primary"/>
      <div><p className="text-sm font-semibold text-jades-ink">Periodo preliminar</p><p className="mt-1 text-xs leading-relaxed text-jades-muted">Consulta las compras y obligaciones ya registradas para el próximo corte, junto con las deudas anteriores. Los importes pueden variar hasta el cierre y la mora se calcula al día de hoy.</p></div>
    </div>}
    {periodoValido && !resultado && <p role="status" className="text-sm text-jades-muted">Consultando el corte…</p>}
    {resultado?.error && <p role="alert" className="text-sm text-red-700">{resultado.error} <button className="font-semibold underline" onClick={() => setIntento(n => n + 1)}>Reintentar</button></p>}
    {resultado && !resultado.error && <>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px]">
        {[
          { titulo: 'Total por cobrar', icono: Wallet, destacado: true, tono: 'bg-white/10 text-white', importes: monedas.map(m => dinero(montoResumen(cortes, m, 'totalExigible'), m)), descripcion: periodoPreliminar ? 'Pendiente del próximo ciclo y anteriores' : 'Obligaciones pendientes del corte' },
          { titulo: 'Total cobrado', icono: CircleCheck, destacado: false, tono: 'bg-jades-soft text-jades-primary', importes: monedas.map(m => dinero(montoResumen(cortes, m, 'totalPagadoListado'), m)), descripcion: periodoPreliminar ? 'Aún no comienza el mes seleccionado' : 'Pagos realizados durante el mes' },
          { titulo: 'Total vencido', icono: AlertTriangle, destacado: false, tono: 'bg-jades-danger-bg text-jades-danger', importes: monedas.map(m => dinero(totalVencido(cortes, m), m)), descripcion: 'Deuda fuera de plazo' },
          { titulo: 'Clientes con deuda', icono: Users, destacado: false, tono: 'bg-jades-soft text-jades-primary', importes: [String(clientesConDeuda(cortes))], descripcion: cortes.reduce((s, c) => s + c.obligaciones.filter(o => o.totalPagar > 0).length, 0) + ' obligaciones por cobrar' },
        ].map(({ titulo, icono: Icono, destacado, tono, importes, descripcion }) => <div key={titulo} className={'flex min-w-0 flex-col gap-3 rounded-xl border p-4 ' + (destacado ? 'border-jades-primary bg-jades-navy text-white' : 'border-jades-line bg-white text-jades-ink')}>
          <div className="flex items-center gap-2">
            <span className={'grid size-9 shrink-0 place-items-center rounded-lg ' + tono}><Icono aria-hidden="true" className="size-5"/></span>
            <p className={'text-sm font-medium ' + (destacado ? 'text-emerald-100' : 'text-jades-muted')}>{titulo}</p>
          </div>
          <div className="flex min-h-[54px] flex-col justify-center gap-1">
            {importes.map((importe, i) => <p key={i} className="break-words text-xl font-bold leading-tight tabular-nums">{importe}</p>)}
          </div>
          <p className={'mt-auto text-xs ' + (destacado ? 'text-emerald-100' : 'text-jades-muted')}>{descripcion}</p>
        </div>)}
      </div>
      {resultado.errorVentas && <p role="alert" className="text-sm text-red-700">No se pudieron consultar algunas fechas de compra. {resultado.errorVentas} <button className="font-semibold underline" onClick={() => setIntento(n => n + 1)}>Reintentar</button></p>}
      <div className="overflow-hidden rounded-xl border border-jades-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 pt-5">
          <div><h3 className="text-base font-bold text-jades-ink">Resumen de cobranza por cliente</h3><p className="mt-1 text-xs text-jades-muted">Incluye las obligaciones del ciclo, pendientes anteriores y cobros realizados durante el mes.</p></div>
          <button type="button" title="Exportar el corte completo del mes y moneda seleccionados" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-jades-primary px-4 text-sm font-semibold text-white transition hover:bg-jades-hover disabled:opacity-50" disabled={!filas.length && !cortes.some(c => c.compras.length)} onClick={() => descargarInforme(ciclo, dia, cortes, filas, moneda)}><Download aria-hidden="true" className="size-4"/> Exportar a Excel</button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-jades-line px-5 py-4">
          <div className="relative w-full min-w-0 sm:max-w-[360px]"><Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/><input aria-label="Buscar cliente, DNI u obligación" placeholder="Buscar cliente, DNI u obligación" className="h-11 w-full rounded-lg border border-jades-line bg-white pl-9 pr-3 text-sm text-jades-ink placeholder:text-jades-muted focus:border-jades-primary focus:outline-none" value={busqueda} onChange={e => { setBusqueda(e.target.value); setPagina(1); }}/></div>

          <div className="w-full sm:w-[220px]">          <SelectorFiltro nombre="Moneda" valor={moneda} opciones={[[ '', 'Todas las monedas'], ['PEN', 'Soles (PEN)'], ['USD', 'Dólares (USD)']]} onCambiar={valor => { setMoneda(valor); setPagina(1); }}/></div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] table-fixed text-left text-[13px]">
            <colgroup>{[28, 20, 16, 16, 15, 5].map((w, i) => <col key={i} style={{ width: w + '%' }}/>)}</colgroup>
            <thead className="border-b border-jades-line bg-jades-subtle text-[10px] font-bold uppercase tracking-wider text-jades-muted"><tr>{['Cliente', 'Corte del periodo', 'Por cobrar', 'Cobrado en el mes', 'Vencido', ''].map((label, i) => <th key={i} scope="col" className="px-4 py-3">{label || <span className="sr-only">Detalle</span>}</th>)}</tr></thead>
            <tbody className="divide-y divide-jades-line">
              {filtradas.slice((paginaActual - 1) * 10, paginaActual * 10).map(corte => <tr key={corte.idCliente + '-' + corte.moneda} className="transition hover:bg-jades-subtle">
                <td className="break-words px-4 py-4"><strong className="block text-jades-ink">{corte.nombreCliente}</strong><p className="mt-1 text-xs text-jades-muted">DNI {corte.documentoCliente} · {corte.moneda}</p></td>
                <td className="px-4 py-4"><p>{etiquetaCorte(corte)}</p><span className={'mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ' + tonoEstadoCorte(estadoCorte(corte, ahora))}>{estadoCorte(corte, ahora)}</span></td>
                <td className="break-words px-4 py-4 font-bold tabular-nums text-jades-ink">{dinero(corte.resumen.totalExigible, corte.moneda)}</td>
                <td className="break-words px-4 py-4 tabular-nums">{dinero(corte.resumen.totalPagadoListado, corte.moneda)}</td>
                <td className={'break-words px-4 py-4 tabular-nums ' + (totalVencido([corte], corte.moneda) > 0 ? 'font-semibold text-jades-danger' : 'text-jades-muted')}>{dinero(totalVencido([corte], corte.moneda), corte.moneda)}</td>
                <td className="px-1 py-4 text-center"><button type="button" title="Ver reporte del cliente" aria-label={'Ver reporte de ' + corte.nombreCliente} className="inline-grid size-9 place-items-center rounded-lg text-jades-muted hover:bg-jades-soft hover:text-jades-primary" onClick={() => { scrollListado.current = window.scrollY; setClienteSeleccionado({ idCliente: corte.idCliente, moneda: corte.moneda }); window.scrollTo(0, 0); }}><Eye aria-hidden="true" className="size-[18px]"/></button></td>
              </tr>)}
              {!filtradas.length && <tr><td colSpan={6} className="p-10 text-center text-jades-muted">No hay clientes con movimientos para esta consulta.</td></tr>}
            </tbody>
          </table>
        </div>
        <Paginacion total={total} pagina={paginaActual} onCambiar={setPagina} etiqueta="clientes"/>
      </div>
    </>}
    </>}
    {compraSeleccionada && <DetalleCompra key={compraSeleccionada.compra.idVenta} dato={compraSeleccionada} onClose={() => setCompraSeleccionada(null)}/>}
    {seleccionado && <DetalleCorteModal titulo={seleccionado.estado === 'Pagado' ? 'Detalle del pago' : 'Detalle de la obligación'} corte={{ ...seleccionado, fechaEvaluacion: dia }} onClose={() => setSeleccionado(null)}/>}
  </div>;
}
