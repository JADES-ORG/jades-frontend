import { SelectorFiltro, SelectorMes } from '../../components/shared/SelectorFiltro';
import { identificarObligacion } from '../../features/cobranzas/cuentas';
import { Paginacion } from '../../components/shared/Paginacion';
import { useEffect, useState } from 'react';
import { AlertTriangle, Banknote, Download, Eye, Percent, Receipt, Search, Users, Wallet } from 'lucide-react';
import { descargarExcel, type HojaExcel } from '../../features/cobranzas/excel';
import { ModalShell, cuerpoModal } from '../../components/store-admin/ModalShell';
import { consultarCorteTienda } from '../../api/finanzas';
import { listarVentas } from '../../api/ventas';
import type { VentaResponse } from '../../types/ventas';
import { obtenerMensajeError } from '../../api/errores';
import { DetalleCorteModal, type CorteItemData } from '../../components/store-admin/DetalleCorteModal';
import { EstadoBadge } from '../../components/store-admin/EstadoBadge';
import { dinero, fecha, hoyLima } from '../../features/client-portal/model';
import type { CorteResponse } from '../../types/finanzas';

function filasDelCorte(cortes: CorteResponse[], dia: string, ventas: VentaResponse[]): CorteItemData[] {
  const fechas = new Map(ventas.map(venta => [venta.id, venta]));
  return cortes.flatMap(corte => {
    const cliente = corte.nombreCliente;
    const compras = new Map(corte.compras.map(compra => [compra.idVenta, compra]));
    return [
      ...corte.obligaciones.map(obligacion => ({
        idVenta: obligacion.idVenta,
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

function comprasOrdenadas(corte: CorteResponse) {
  return [...corte.compras].sort((a, b) => (a.fechaVenta + a.horaVenta).localeCompare(b.fechaVenta + b.horaVenta) || a.idVenta - b.idVenta);
}

type CompraDelCorte = { corte: CorteResponse; compra: CorteResponse['compras'][number] };

const indicadores = [
  { titulo: 'Capital por cobrar', campo: 'totalCapitalExigible', icono: Wallet, tono: 'bg-jades-soft text-jades-primary' },
  { titulo: 'Interés por financiamiento', campo: 'totalInteresesPeriodo', icono: Percent, tono: 'bg-jades-soft text-jades-primary' },
  { titulo: 'Interés por atraso', campo: 'totalMoraAcumulada', icono: AlertTriangle, tono: 'bg-jades-danger-bg text-jades-danger' },
  { titulo: 'Total por cobrar', campo: 'totalExigible', icono: Receipt, tono: 'bg-jades-soft text-jades-primary' },
] as const;

function montoResumen(cortes: CorteResponse[], moneda: string, campo: keyof CorteResponse['resumen']) {
  return Math.round(cortes.filter(c => c.moneda === moneda).reduce((s, c) => s + c.resumen[campo], 0) * 100) / 100;
}

function clientesConMovimientos(cortes: CorteResponse[]) {
  return new Set(cortes.filter(c => c.compras.length || c.obligaciones.length || c.pagosRegistrados.length).map(c => c.idCliente)).size;
}

function productosTexto(detalles: VentaResponse['detalles']) {
  return detalles.map(d => d.cantidad + ' × ' + d.nombreProducto + ' (' + d.subtotal.toFixed(2) + ')').join(' / ');
}

function descargarInforme(ciclo: string, dia: string, cortes: CorteResponse[], filas: CorteItemData[], moneda: string) {
  const monedas = moneda ? [moneda] : ['PEN', 'USD'];
  const compras = cortes.flatMap(corte => comprasOrdenadas(corte).map(compra => ({ corte, compra })));
  const resumen: HojaExcel = {
    nombre: 'Resumen', encabezados: ['Concepto', ...monedas], anchos: [42, ...monedas.map(() => 24)], filtro: false, filasImportes: [6, 7, 8, 9, 10],
    filas: [
      ['Comercio', cortes[0]?.nombreTienda ?? ''],
      ['Mes del corte', ciclo],
      ['Fecha de evaluación', dia],
      ['Moneda', ...monedas],
      ['Clientes con movimientos (por moneda)', ...monedas.map(m => clientesConMovimientos(cortes.filter(c => c.moneda === m)))],
      ['Clientes únicos (todas las seleccionadas)', clientesConMovimientos(cortes)],
      ...indicadores.map(({ titulo, campo }) => [titulo, ...monedas.map(m => montoResumen(cortes, m, campo))]),
      ['Cobrado en el listado', ...monedas.map(m => montoResumen(cortes, m, 'totalPagadoListado'))],
    ],
  };
  const pendientes = filas.filter(f => f.estado !== 'Pagado');
  const pagadas = filas.filter(f => f.estado === 'Pagado');
  const hojas: HojaExcel[] = [
    resumen,
    { nombre: 'Compras', encabezados: ['Cliente', 'Referencia', 'Modalidad', 'Cuotas', 'Moneda', 'Fecha de compra', 'Corte asignado', 'Primer pago pactado', 'Monto de compra', 'Interés estimado', 'Productos y servicios'], anchos: [28, 20, 18, 10, 12, 22, 22, 20, 18, 20, 60], importes: [8, 9], fechaHora: [5, 6], fechas: [7],
      filas: compras.map(({ corte, compra }) => [corte.nombreCliente, compra.codigoCredito ?? 'Venta #' + compra.idVenta, compra.modalidadPago === 'UNICO' ? 'Pago único' : 'En cuotas', compra.numeroCuotas, corte.moneda, compra.horaVenta ? compra.fechaVenta + 'T' + compra.horaVenta : compra.fechaVenta, compra.fechaCorteAsignada, compra.fechaPagoAsignada, compra.totalVenta, compra.interesEstimado, productosTexto(compra.detalles)]) },
    { nombre: 'Por cobrar', encabezados: ['Cliente', 'Obligación', 'Moneda', 'Fecha de compra', 'Fecha de corte', 'Pago pactado', 'Días de atraso', 'Capital', 'Interés', 'Mora', 'Total por cobrar', 'Estado', 'Productos y servicios'], anchos: [28, 30, 12, 18, 22, 18, 16, 16, 16, 16, 20, 18, 60], importes: [7, 8, 9, 10], fechas: [3, 5], fechaHora: [4],
      filas: pendientes.map(f => [f.cliente, f.obligacion, f.moneda, f.fechaCompra, f.fechaCorte, f.fechaPago, f.diasAtraso, f.capital, f.interesCompensatorio, f.mora, f.totalPagar, f.estado, productosTexto(f.detalles)]) },
    { nombre: 'Pagos registrados', encabezados: ['Cliente', 'Obligación', 'Moneda', 'Fecha de compra', 'Fecha de corte', 'Pago pactado', 'Pago realizado', 'Medio de pago', 'Días de atraso', 'Capital pagado', 'Interés pagado', 'Mora pagada', 'Total pagado', 'Estado', 'Productos y servicios'], anchos: [28, 30, 12, 18, 22, 18, 22, 20, 16, 18, 18, 18, 18, 16, 60], importes: [9, 10, 11, 12], fechas: [3, 5], fechaHora: [4, 6],
      filas: pagadas.map(f => [f.cliente, f.obligacion, f.moneda, f.fechaCompra, f.fechaCorte, f.fechaPago, f.fechaPagoEfectivo, f.medioPago, f.diasAtraso, f.capital, f.interesCompensatorio, f.mora, f.totalPagar, f.estado, productosTexto(f.detalles)]) },
  ];
  descargarExcel('JADES-corte-' + ciclo + (moneda ? '-' + moneda : '') + '-al-' + dia, hojas);
}

function fechaConHora(valor: string | null | undefined) {
  return fecha(valor) + (valor?.includes('T') ? ' · ' + valor.split('T')[1].slice(0, 5) + ' h' : '');
}

function DetalleCompra({ dato, filas, onClose, onObligacion }: { dato: CompraDelCorte; filas: CorteItemData[]; onClose: () => void; onObligacion: (fila: CorteItemData) => void }) {
  const { corte, compra } = dato;
  const m = (n: number) => dinero(n, corte.moneda);
  return <ModalShell titulo="Detalle de la compra" descripcion={corte.nombreCliente + ' · ' + (compra.codigoCredito ?? 'Venta #' + compra.idVenta)} onClose={onClose} ancho="amplio">
    <div className={cuerpoModal}>
      <div className="rounded-xl border border-jades-line bg-jades-soft p-5">
        <p className="text-sm text-jades-muted">Monto de la compra</p>
        <p className="mt-1 text-3xl font-bold tabular-nums text-jades-primary">{m(compra.totalVenta)}</p>
      </div>
      <section className="space-y-3">
        <h4 className="text-sm font-bold text-jades-ink">Información de la compra</h4>
        <dl className="grid grid-cols-2 gap-4 rounded-xl border border-jades-line p-4 text-sm sm:grid-cols-3">
          {[
            ['Fecha de compra', fecha(compra.fechaVenta) + (compra.horaVenta ? ' · ' + compra.horaVenta.slice(0, 5) + ' h' : '')],
            ['Corte asignado', fechaConHora(compra.fechaCorteAsignada)],
            ['Primer pago pactado', fecha(compra.fechaPagoAsignada)],
            ['Modalidad de pago', compra.modalidadPago === 'UNICO' ? 'Pago único' : compra.numeroCuotas + ' cuotas'],
            ['Interés estimado del financiamiento', m(compra.interesEstimado)],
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
        <h4 className="text-sm font-bold text-jades-ink">Obligaciones y pagos del corte</h4>
        <div className="divide-y divide-jades-line rounded-xl border border-jades-line px-4">
          {filas.map(f => <button key={f.id} type="button" onClick={() => onObligacion(f)} className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left text-sm hover:text-jades-primary"><span>{f.obligacion}</span><EstadoBadge estado={f.estado}/><strong>{m(f.totalPagar)}</strong><Eye aria-hidden="true" className="size-4"/></button>)}
          {!filas.length && <p className="py-3 text-sm text-jades-muted">No hay obligaciones ni pagos de esta compra en el corte consultado.</p>}
        </div>
      </section>
    </div>
  </ModalShell>;
}

const control = 'min-h-11 rounded-lg border border-jades-line bg-white px-3 text-sm';

export function StoreCortesPage({ idTienda }: { idTienda: number }) {
  const hoy = hoyLima();
  const [ciclo, setCiclo] = useState(hoy.slice(0, 7));
  const [dia, setDia] = useState(hoy);
  const [intento, setIntento] = useState(0);
  const [consulta, setConsulta] = useState<{ clave: string; datos: CorteResponse[]; error: string; ventas?: VentaResponse[]; errorVentas?: string }>();
  const [seleccionado, setSeleccionado] = useState<CorteItemData | null>(null);
  const [compraSeleccionada, setCompraSeleccionada] = useState<CompraDelCorte | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState('');
  const [moneda, setMoneda] = useState('');
  const [vista, setVista] = useState<'obligaciones' | 'compras'>('obligaciones');
  const [pagina, setPagina] = useState(1);
  const clave = `${idTienda}|${ciclo}|${dia}|${intento}`;
  const resultado = consulta?.clave === clave ? consulta : null;

  useEffect(() => {
    if (!ciclo || !dia || dia > hoy) return;
    const controller = new AbortController();
    consultarCorteTienda(idTienda, { ciclo, fechaEvaluacion: dia }, controller.signal)
      .then(async datos => {
        const requiereVentas = datos.some(corte => {
          const incluidas = new Set(corte.compras.map(compra => compra.idVenta));
          return corte.obligaciones.some(obligacion => !incluidas.has(obligacion.idVenta));
        });
        if (!requiereVentas) {
          if (!controller.signal.aborted) setConsulta({ clave, datos, error: '' });
          return;
        }
        try {
          const ventas = await listarVentas(idTienda, undefined, controller.signal);
          if (!controller.signal.aborted) setConsulta({ clave, datos, ventas, error: '' });
        } catch (causa) {
          if (!controller.signal.aborted) setConsulta({ clave, datos, error: '', errorVentas: obtenerMensajeError(causa) });
        }
      })
      .catch((error: unknown) => { if (!controller.signal.aborted) setConsulta({ clave, datos: [], error: obtenerMensajeError(error) }); });
    return () => controller.abort();
  }, [idTienda, ciclo, dia, hoy, clave]);

  const cortes = (resultado?.datos ?? []).filter(corte => !moneda || corte.moneda === moneda);
  const filas = filasDelCorte(cortes, dia, resultado?.ventas ?? []);
  const coincide = (texto: string) => texto.toLocaleLowerCase('es-PE').includes(busqueda.trim().toLocaleLowerCase('es-PE'));
  const filtradas = filas.filter(fila => (!estado || (estado === 'Pendientes' ? ['Pendiente', 'Por vencer'].includes(fila.estado) : estado === fila.estado)) && coincide(`${fila.cliente} ${fila.obligacion}`));
  const compras = cortes.flatMap(corte => comprasOrdenadas(corte)
    .filter(compra => coincide(`${corte.nombreCliente} ${compra.codigoCredito ?? compra.idVenta} ${compra.detalles.map(detalle => detalle.nombreProducto).join(' ')}`))
    .map(compra => ({ corte, compra })));
  const total = vista === 'compras' ? compras.length : filtradas.length;
  const paginaActual = Math.min(pagina, Math.max(1, Math.ceil(total / 10)));
  const monedas = moneda ? [moneda] : ['PEN', 'USD'];
  return <div className="space-y-[18px]">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h2 className="text-xl font-bold text-jades-ink">Cortes y cobranzas</h2><p className="mt-1 text-sm text-jades-muted">Consulta las compras, los pagos y los montos por cobrar de cada corte.</p></div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-[205px] gap-1.5 text-xs font-semibold text-jades-muted"><span>Mes del corte</span><SelectorMes nombre="Mes del corte" valor={ciclo} onCambiar={valor => { setCiclo(valor); setPagina(1); }}/></div>
        <label className="grid gap-1.5 text-xs font-semibold text-jades-muted">Fecha de evaluación<input className={control + ' h-11 text-jades-ink'} type="date" value={dia} max={hoy} onChange={e => { setDia(e.target.value); setPagina(1); }}/></label>
      </div>
    </header>
    {(!ciclo || !dia || dia > hoy) && <p role="alert" className="text-sm text-red-700">Selecciona un mes y una fecha de evaluación válida.</p>}
    {ciclo && dia && dia <= hoy && !resultado && <p role="status" className="text-sm text-jades-muted">Consultando el corte…</p>}
    {resultado?.error && <p role="alert" className="text-sm text-red-700">{resultado.error} <button className="font-semibold underline" onClick={() => setIntento(n => n + 1)}>Reintentar</button></p>}
    {resultado && !resultado.error && <>
      <div className="grid gap-[14px] sm:grid-cols-2 xl:grid-cols-3 min-[1440px]:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-jades-line bg-white p-4">
          <div className="flex items-center gap-2"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-jades-soft text-jades-primary"><Users aria-hidden="true" className="size-5"/></span><p className="text-sm font-medium text-jades-muted">Clientes con movimientos</p></div>
          <p className="text-2xl font-bold tabular-nums text-jades-ink">{clientesConMovimientos(cortes)}</p>
        </div>
        {indicadores.map(({ titulo, campo, icono: Icono, tono }) => <div key={campo} className={'flex min-w-0 flex-col gap-3 rounded-xl border p-4 ' + (campo === 'totalExigible' ? 'border-jades-primary bg-jades-navy text-white' : 'border-jades-line bg-white text-jades-ink')}>
          <div className="flex items-center gap-2"><span className={'grid size-9 shrink-0 place-items-center rounded-lg ' + (campo === 'totalExigible' ? 'bg-white/10 text-white' : tono)}><Icono aria-hidden="true" className="size-5"/></span><p className={'text-sm font-medium ' + (campo === 'totalExigible' ? 'text-emerald-100' : 'text-jades-muted')}>{titulo}</p></div>
          <div className="space-y-1">{monedas.map(m => <p key={m} className="break-words text-xl font-bold leading-tight tabular-nums">{dinero(montoResumen(cortes, m, campo), m)}</p>)}</div>
        </div>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-jades-line bg-white px-4 py-3">
        <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-lg bg-jades-soft text-jades-primary"><Banknote aria-hidden="true" className="size-5"/></span><div><p className="text-sm font-semibold text-jades-ink">Cobrado en el corte</p><p className="text-xs text-jades-muted">Pagos registrados incluidos en la consulta</p></div></div>
        <div className="flex flex-wrap gap-x-5 gap-y-1">{monedas.map(m => <strong key={m} className="text-base tabular-nums text-jades-primary">{dinero(montoResumen(cortes, m, 'totalPagadoListado'), m)}</strong>)}</div>
      </div>
      {resultado.errorVentas && <p role="alert" className="text-sm text-red-700">No se pudieron consultar algunas fechas de compra. {resultado.errorVentas} <button className="font-semibold underline" onClick={() => setIntento(n => n + 1)}>Reintentar</button></p>}
      <div className="overflow-hidden rounded-xl border border-jades-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 pt-5">
          <div><h3 className="text-base font-bold text-jades-ink">Movimientos del corte</h3><p className="mt-1 text-xs text-jades-muted">Compras y cobranzas del mes y moneda seleccionados.</p></div>
          <button type="button" title="Exportar el corte completo del mes y moneda seleccionados" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-jades-primary px-4 text-sm font-semibold text-white transition hover:bg-jades-hover disabled:opacity-50" disabled={!filas.length && !cortes.some(c => c.compras.length)} onClick={() => descargarInforme(ciclo, dia, cortes, filas, moneda)}><Download aria-hidden="true" className="size-4"/> Exportar a Excel</button>
        </div>
        <div className={'grid items-center gap-3 border-y border-jades-line px-5 py-4 sm:grid-cols-2 ' + (vista === 'obligaciones' ? 'xl:grid-cols-[minmax(200px,1.5fr)_minmax(190px,1fr)_minmax(175px,0.85fr)_minmax(180px,0.85fr)]' : 'xl:grid-cols-[minmax(200px,1.5fr)_minmax(190px,1fr)_minmax(175px,0.85fr)]')}>
          <div className="relative min-w-0"><Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/><input aria-label="Buscar cliente u obligación" placeholder="Buscar cliente u obligación" className="h-11 w-full rounded-lg border border-jades-line bg-white pl-9 pr-3 text-sm text-jades-ink placeholder:text-jades-muted focus:border-jades-primary focus:outline-none" value={busqueda} onChange={e => { setBusqueda(e.target.value); setPagina(1); }}/></div>
          <SelectorFiltro<typeof vista> nombre="Tipo de registro" valor={vista} opciones={[['obligaciones', 'Obligaciones y pagos'], ['compras', 'Compras del ciclo']]} onCambiar={valor => { setVista(valor); setEstado(''); setPagina(1); }}/>
          <SelectorFiltro nombre="Moneda" valor={moneda} opciones={[[ '', 'Todas las monedas'], ['PEN', 'Soles (PEN)'], ['USD', 'Dólares (USD)']]} onCambiar={valor => { setMoneda(valor); setPagina(1); }}/>
          {vista === 'obligaciones' && <SelectorFiltro nombre="Estado" valor={estado} opciones={[[ '', 'Todos los estados'], ['Pendientes', 'Pendientes'], ['En mora', 'En mora'], ['Pagado', 'Pagados']]} onCambiar={valor => { setEstado(valor); setPagina(1); }}/>}
        </div>
        {vista === 'compras' ? <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] table-fixed text-left text-[13px]">
            <colgroup>{[30, 17, 18, 16, 13, 6].map((w, i) => <col key={i} style={{ width: w + '%' }}/>)}</colgroup>
            <thead className="border-b border-jades-line bg-jades-subtle text-[10px] font-bold uppercase tracking-wider text-jades-muted"><tr>{['Cliente / compra', 'Fecha de compra', 'Corte asignado', 'Modalidad', 'Monto de compra', ''].map((label, i) => <th key={i} scope="col" className="px-4 py-3">{label || <span className="sr-only">Detalle</span>}</th>)}</tr></thead>
            <tbody className="divide-y divide-jades-line">
              {compras.slice((paginaActual - 1) * 10, paginaActual * 10).map(dato => <tr key={dato.compra.idVenta} className="transition hover:bg-jades-subtle">
                <td className="break-words px-4 py-4"><strong className="block text-jades-ink">{dato.corte.nombreCliente}</strong><p className="mt-1 text-xs text-jades-muted">{dato.compra.codigoCredito ?? 'Venta #' + dato.compra.idVenta}</p></td>
                <td className="px-4 py-4">{fecha(dato.compra.fechaVenta)}</td><td className="px-4 py-4">{fecha(dato.compra.fechaCorteAsignada)}</td><td className="px-4 py-4">{dato.compra.modalidadPago === 'UNICO' ? 'Pago único' : dato.compra.numeroCuotas + ' cuotas'}</td>
                <td className="break-words px-4 py-4 font-bold tabular-nums text-jades-ink">{dinero(dato.compra.totalVenta, dato.corte.moneda)}</td>
                <td className="px-1 py-4 text-center"><button type="button" title="Ver detalle de la compra" aria-label={'Ver compra de ' + dato.corte.nombreCliente} className="inline-grid size-10 place-items-center rounded-lg text-jades-muted hover:bg-jades-soft hover:text-jades-primary" onClick={() => setCompraSeleccionada(dato)}><Eye aria-hidden="true" className="size-[18px]"/></button></td>
              </tr>)}
              {!compras.length && <tr><td colSpan={6} className="p-10 text-center text-jades-muted">No hay compras para esta consulta.</td></tr>}
            </tbody>
          </table>
        </div> : <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] table-fixed text-left text-[13px]">
            <colgroup>{[22, 12, 12, 9, 9, 8, 12, 12, 4].map((w, i) => <col key={i} style={{ width: w + '%' }}/>)}</colgroup>
            <thead className="border-b border-jades-line bg-jades-subtle text-[10px] font-bold uppercase tracking-wider text-jades-muted">
              <tr>{['Cliente / obligación', 'Fecha de corte', 'Pago pactado', 'Capital', 'Interés', 'Mora', 'Importe total', 'Estado', ''].map((label, i) => <th key={i} scope="col" className="px-3 py-3 first:pl-5">{label || <span className="sr-only">Detalle</span>}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-jades-line">
              {filtradas.slice((paginaActual - 1) * 10, paginaActual * 10).map(fila => <tr key={fila.id} className="transition hover:bg-jades-subtle">
                <td className="break-words py-4 pl-5 pr-3"><strong className="block text-jades-ink">{fila.cliente}</strong><p className="mt-1 text-xs text-jades-muted">{fila.obligacion}</p></td>
                <td className="px-3 py-4 text-jades-muted">{fecha(fila.fechaCorte)}</td>
                <td className="px-3 py-4 text-jades-muted">{fecha(fila.fechaPago)}</td>
                {[fila.capital, fila.interesCompensatorio, fila.mora, fila.totalPagar].map((valor, i) => <td key={i} className={'break-words px-3 py-4 tabular-nums ' + (i === 3 ? 'font-bold text-jades-ink' : 'text-slate-700')}>{dinero(valor, fila.moneda)}</td>)}
                <td className="px-1 py-4"><EstadoBadge estado={fila.estado}/></td>
                <td className="px-0 py-4 text-center"><button type="button" title="Ver detalle" aria-label={'Ver detalle de ' + fila.cliente + ', ' + fila.obligacion} className="inline-grid size-9 place-items-center rounded-lg text-jades-muted hover:bg-jades-soft hover:text-jades-primary" onClick={() => setSeleccionado(fila)}><Eye aria-hidden="true" className="size-[18px]"/></button></td>
              </tr>)}
              {!filtradas.length && <tr><td colSpan={9} className="p-10 text-center text-jades-muted">No hay movimientos para esta consulta.</td></tr>}
            </tbody>
          </table>
        </div>}
        <Paginacion total={total} pagina={paginaActual} onCambiar={setPagina} etiqueta={vista === 'compras' ? 'compras' : 'movimientos'}/>
      </div>
    </>}
    {compraSeleccionada && <DetalleCompra dato={compraSeleccionada} filas={filas.filter(f => f.idVenta === compraSeleccionada.compra.idVenta)} onClose={() => setCompraSeleccionada(null)} onObligacion={fila => { setCompraSeleccionada(null); setSeleccionado(fila); }}/>}
    {seleccionado && <DetalleCorteModal titulo={seleccionado.estado === 'Pagado' ? 'Detalle del pago' : 'Detalle de la obligación'} corte={{ ...seleccionado, fechaEvaluacion: dia }} onClose={() => setSeleccionado(null)}/>}
  </div>;
}
