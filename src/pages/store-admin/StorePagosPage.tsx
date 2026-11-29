import { Paginacion } from '../../components/shared/Paginacion';
import React, { useState } from 'react';
import {
  Clock,
  AlertTriangle,
  Calendar,
  Search,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { consultarCreditoDisponible } from '../../api/clientes';
import { obtenerMensajeError } from '../../api/errores';
import { DetalleCorteModal, type CorteItemData } from '../../components/store-admin/DetalleCorteModal';
import { EstadoBadge } from '../../components/store-admin/EstadoBadge';
import { ModalShell, cuerpoModal } from '../../components/store-admin/ModalShell';
import type { LiquidacionResponse, Moneda, PagoResponse } from '../../types/finanzas';
import type { CreditoDisponibleResponse } from '../../types/clientes';
import { RegistrarPagoModal } from '../../components/store-admin/RegistrarPagoModal';
import { dinero, fecha, hoyLima } from '../../features/client-portal/model';
import { historialDeCuenta, obligacionesPendientes, proximosSieteDias, useCuentasTienda, type ObligacionCobro } from '../../features/cobranzas/cuentas';

type EstadoFiltro = 'TODOS' | 'PENDIENTES' | 'MORA' | 'PAGADOS';
type PeriodoFiltro = 'TODAS' | 'HOY' | 'PROXIMOS' | 'ESTE_MES' | 'MES' | 'RANGO';
type CampoOrden = 'fecha' | 'total';
type OrdenPago = { campo: CampoOrden; direccion: 'asc' | 'desc' };
type PagoHistorial = ReturnType<typeof historialDeCuenta>[number];
type FilaPago =
  | { tipo: 'pendiente'; dato: ObligacionCobro; fechaReferencia: string; total: number; clave: string }
  | { tipo: 'pagado'; dato: PagoHistorial; fechaReferencia: string; total: number; clave: string };

const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

function coincidePeriodo(dia: string, periodo: PeriodoFiltro, hoy: string, mes: string, anio: string, desde: string, hasta: string) {
  switch (periodo) {
    case 'HOY': return dia === hoy;
    case 'PROXIMOS': return proximosSieteDias(dia, hoy);
    case 'ESTE_MES': return dia.slice(0, 7) === hoy.slice(0, 7);
    case 'MES': return dia.slice(0, 7) === anio + '-' + mes;
    case 'RANGO': return (!desde || dia >= desde) && (!hasta || dia <= hasta);
    default: return true;
  }
}

interface StorePagosPageProps {
  idTienda: number;
  revision: number;
  onPagoRegistrado: () => void;
}

export const StorePagosPage: React.FC<StorePagosPageProps> = ({
  idTienda,
  revision,
  onPagoRegistrado,
}) => {
  const { cuentas, cargando, error, recargar } = useCuentasTienda(idTienda, revision);
  const [searchTerm, setSearchTerm] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<EstadoFiltro>('TODOS');
  const [periodo, setPeriodo] = useState<PeriodoFiltro>('TODAS');
  const [mes, setMes] = useState(() => hoyLima().slice(5, 7));
  const [anio, setAnio] = useState(() => hoyLima().slice(0, 4));
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [orden, setOrden] = useState<OrdenPago>({ campo: 'fecha', direccion: 'asc' });
  const [seleccionada, setSeleccionada] = useState<ObligacionCobro | null>(null);
  const [moneda, setMoneda] = useState<Moneda>('PEN');
  const [detalle, setDetalle] = useState<CorteItemData | null>(null);
  const [confirmacion, setConfirmacion] = useState<{ operacion: PagoResponse | LiquidacionResponse; medio: string; idCliente: number; referencia: string } | null>(null);
  const [credito, setCredito] = useState<CreditoDisponibleResponse | null>(null);
  const [errorCredito, setErrorCredito] = useState('');
  async function consultarSaldo(idCliente: number) {
    setErrorCredito('');
    try {
      setCredito(await consultarCreditoDisponible(idTienda, idCliente));
    } catch (causa) {
      setErrorCredito(obtenerMensajeError(causa));
    }
  }
  const [pagina, setPagina] = useState(1);
  const pagos = cargando || error ? [] : obligacionesPendientes(cuentas).filter(pago => pago.moneda === moneda);
  const hoy = hoyLima();
  const indicadores = [
    { titulo: 'Vence hoy', icono: Clock, tono: 'bg-jades-warning-bg text-jades-warning', filas: pagos.filter(p => p.estado === 'Pendiente' && p.fechaVencimiento === hoy), estado: 'PENDIENTES', periodo: 'HOY' },
    { titulo: 'En mora', icono: AlertTriangle, tono: 'bg-jades-danger-bg text-jades-danger', filas: pagos.filter(p => p.estado === 'En mora'), estado: 'MORA', periodo: 'TODAS' },
    { titulo: 'Próximos 7 días', icono: Calendar, tono: 'bg-jades-soft text-jades-primary', filas: pagos.filter(p => p.estado === 'Por vencer' && proximosSieteDias(p.fechaVencimiento, hoy)), estado: 'PENDIENTES', periodo: 'PROXIMOS' },
  ] as const;

  const historial = cargando || error ? [] : cuentas.flatMap(historialDeCuenta);
  const anioActual = Number(hoy.slice(0, 4));
  const anios = new Set([anioActual - 1, anioActual, anioActual + 1, Number(anio)]);
  for (const dia of [...pagos.map(p => p.fechaVencimiento), ...historial.map(p => p.fechaPagoEfectivo)]) {
    const y = Number(dia.slice(0, 4));
    if (Number.isInteger(y) && y > 0) anios.add(y);
  }
  const opcionesAnio = [...anios].sort((a, b) => b - a);
  const rangoInvalido = periodo === 'RANGO' && !!desde && !!hasta && desde > hasta;
  const termino = searchTerm.trim().toLocaleLowerCase('es-PE');
  const filasPendientes: FilaPago[] = pagos.map(dato => ({
    tipo: 'pendiente', dato, fechaReferencia: dato.fechaVencimiento, total: dato.importePendiente, clave: 'cuota-' + dato.idCuota,
  }));
  const filasPagadas: FilaPago[] = historial.filter(p => p.moneda === moneda).map(dato => ({
    tipo: 'pagado', dato, fechaReferencia: dato.fechaPagoEfectivo.slice(0, 10), total: dato.totalPagar, clave: 'pago-' + dato.id,
  }));
  const filas = [...filasPendientes, ...filasPagadas].filter(fila => {
    const coincideEstado = estadoFilter === 'TODOS' || (fila.tipo === 'pagado'
      ? estadoFilter === 'PAGADOS'
      : estadoFilter === (fila.dato.estado === 'En mora' ? 'MORA' : 'PENDIENTES'));
    return coincideEstado && !rangoInvalido
      && (fila.dato.cliente + ' ' + fila.dato.obligacion).toLocaleLowerCase('es-PE').includes(termino)
      && coincidePeriodo(fila.fechaReferencia, periodo, hoy, mes, anio, desde, hasta);
  }).sort((a, b) => {
    const comparacion = orden.campo === 'fecha' ? a.fechaReferencia.localeCompare(b.fechaReferencia) : a.total - b.total;
    return comparacion * (orden.direccion === 'asc' ? 1 : -1) || a.clave.localeCompare(b.clave, 'es', { numeric: true });
  });
  const total = filas.length;
  const paginaActual = Math.min(pagina, Math.max(1, Math.ceil(total / 10)));
  const visibles = filas.slice((paginaActual - 1) * 10, paginaActual * 10);
  const esHistorial = estadoFilter === 'PAGADOS';
  const etiquetaFecha = esHistorial || estadoFilter === 'TODOS' ? 'Fecha de pago' : 'Vencimiento';
  const etiquetaTotal = esHistorial ? 'Total pagado' : estadoFilter === 'TODOS' ? 'Importe total' : 'Total a pagar';
  const claseFiltro = 'h-11 w-full appearance-none rounded-lg border border-jades-line bg-white px-3.5 pr-9 text-sm text-jades-ink focus:outline-none focus:border-jades-primary';
  const filtrosActivos = !!searchTerm || estadoFilter !== 'TODOS' || periodo !== 'TODAS' || moneda !== 'PEN';

  function cambiarOrden(campo: CampoOrden) {
    setOrden(anterior => ({ campo, direccion: anterior.campo === campo ? (anterior.direccion === 'asc' ? 'desc' : 'asc') : (campo === 'total' ? 'desc' : 'asc') }));
    setPagina(1);
  }

  function limpiarFiltros() {
    setSearchTerm('');
    setMoneda('PEN');
    setEstadoFilter('TODOS');
    setPeriodo('TODAS');
    setMes(hoy.slice(5, 7));
    setAnio(hoy.slice(0, 4));
    setDesde('');
    setHasta('');
    setOrden({ campo: 'fecha', direccion: 'asc' });
    setPagina(1);
  }

  function cabeceraOrden(campo: CampoOrden, etiqueta: string) {
    const Icono = orden.campo === campo ? (orden.direccion === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
    return <th scope="col" aria-sort={orden.campo === campo ? (orden.direccion === 'asc' ? 'ascending' : 'descending') : 'none'} className="px-4 py-3">
      <button type="button" className="inline-flex items-center gap-1.5 whitespace-nowrap text-left uppercase tracking-wider hover:text-jades-primary" onClick={() => cambiarOrden(campo)}>{etiqueta}<Icono aria-hidden="true" className={'size-3.5 shrink-0 ' + (orden.campo === campo ? 'text-jades-primary' : 'text-jades-muted')}/></button>
    </th>;
  }

  return (
    <div className="space-y-[18px]">
      <div>
        <h2 className="text-xl font-bold text-jades-ink tracking-tight">
          Pagos
        </h2>
        <p className="text-xs text-jades-muted mt-1">
          Consulta las obligaciones por cobrar y los pagos registrados de tus clientes.
        </p>
      </div>


      {cargando && <p role="status" className="text-sm text-jades-muted">Cargando obligaciones…</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error} <button onClick={recargar} className="font-semibold underline">Reintentar</button></p>}
      {!cargando && !error && <div className="grid gap-[14px] md:grid-cols-3">
        {indicadores.map(({ titulo, icono: Icono, tono, filas, estado, periodo: periodoTarjeta }) => (
          <button key={titulo} type="button" aria-pressed={estadoFilter === estado && periodo === periodoTarjeta} onClick={() => { setSearchTerm(''); setEstadoFilter(estado); setPeriodo(periodoTarjeta); setPagina(1); }} className="flex items-start gap-4 rounded-xl border border-jades-line bg-white p-5 text-left transition hover:border-jades-primary aria-pressed:border-jades-primary">
            <span className={"grid size-11 shrink-0 place-items-center rounded-xl " + tono}><Icono aria-hidden="true" className="size-5"/></span>
            <div className="min-w-0">
              <p className="text-sm text-jades-muted">{titulo}</p>
              <p className="break-words text-2xl font-bold tabular-nums text-jades-ink">{dinero(filas.reduce((suma, fila) => suma + fila.importePendiente, 0), moneda)}</p>
              <p className="mt-1 text-xs text-jades-muted">{filas.length} {filas.length === 1 ? 'obligación' : 'obligaciones'}</p>
            </div>
          </button>
        ))}
      </div>}

      <div className="overflow-hidden rounded-[13px] border border-jades-line bg-white">
        <div className="space-y-4 border-b border-jades-line p-4 sm:p-5">
          <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_minmax(142px,0.48fr)_minmax(180px,0.65fr)_minmax(200px,0.72fr)]">
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="pagos-busqueda" className="block text-xs font-medium text-jades-muted">Buscar</label>
              <div className="relative">
                <Search aria-hidden="true" className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/>
                <input id="pagos-busqueda" type="text" placeholder="Cliente u obligación" value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setPagina(1); }} className="h-11 w-full rounded-lg border border-jades-line bg-white py-2 pl-10 pr-4 text-sm text-jades-ink placeholder-jades-muted focus:outline-none focus:border-jades-primary"/>
              </div>
            </div>
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="pagos-moneda" className="block text-xs font-medium text-jades-muted">Moneda</label>
              <div className="relative">
                <select id="pagos-moneda" value={moneda} className={claseFiltro} onChange={e => { setMoneda(e.target.value as Moneda); setPagina(1); }}>
                  <option value="PEN">Soles (PEN)</option><option value="USD">Dólares (USD)</option>
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/>
              </div>
            </div>
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="pagos-estado" className="block text-xs font-medium text-jades-muted">Estado</label>
              <div className="relative">
                <select id="pagos-estado" value={estadoFilter} className={claseFiltro} onChange={e => { setEstadoFilter(e.target.value as EstadoFiltro); setPagina(1); }}>
                  <option value="TODOS">Todos los estados</option><option value="PENDIENTES">Pendientes</option><option value="MORA">En mora</option><option value="PAGADOS">Pagados</option>
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/>
              </div>
            </div>
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="pagos-periodo" className="block text-xs font-medium text-jades-muted">Periodo</label>
              <div className="relative">
                <select id="pagos-periodo" value={periodo} className={claseFiltro} onChange={e => { setPeriodo(e.target.value as PeriodoFiltro); setPagina(1); }}>
                  <option value="TODAS">Todas las fechas</option><option value="HOY">Hoy</option><option value="PROXIMOS">Próximos 7 días</option><option value="ESTE_MES">Este mes</option><option value="MES">Seleccionar mes</option><option value="RANGO">Rango personalizado</option>
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/>
              </div>
            </div>
          </div>
          {(periodo === 'MES' || periodo === 'RANGO' || filtrosActivos) && <div className="flex flex-wrap items-end justify-between gap-3 border-t border-jades-line pt-3">
            {periodo === 'MES' && <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <label htmlFor="pagos-mes" className="block text-xs font-medium text-jades-muted">Mes</label>
                <div className="relative w-44 max-w-full"><select id="pagos-mes" value={mes} className={claseFiltro} onChange={e => { setMes(e.target.value); setPagina(1); }}>{meses.map((nombre, i) => <option key={nombre} value={String(i + 1).padStart(2, '0')}>{nombre}</option>)}</select><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/></div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pagos-anio" className="block text-xs font-medium text-jades-muted">Año</label>
                <div className="relative w-28 max-w-full"><select id="pagos-anio" value={anio} className={claseFiltro} onChange={e => { setAnio(e.target.value); setPagina(1); }}>{opcionesAnio.map(y => <option key={y} value={String(y)}>{y}</option>)}</select><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/></div>
              </div>
            </div>}
            {periodo === 'RANGO' && <div className="flex flex-wrap items-end gap-3">
              <label className="space-y-1.5 text-xs font-medium text-jades-muted">Desde<input type="date" value={desde} onChange={e => { setDesde(e.target.value); setPagina(1); }} className="block h-11 w-44 rounded-lg border border-jades-line bg-white px-3 text-sm text-jades-ink"/></label>
              <label className="space-y-1.5 text-xs font-medium text-jades-muted">Hasta<input type="date" value={hasta} onChange={e => { setHasta(e.target.value); setPagina(1); }} className="block h-11 w-44 rounded-lg border border-jades-line bg-white px-3 text-sm text-jades-ink"/></label>
              {rangoInvalido && <p role="alert" className="w-full text-xs text-jades-danger">La fecha final debe ser igual o posterior a la inicial.</p>}
            </div>}
            <div className="ml-auto flex min-h-11 items-center gap-3">
              <span className="text-xs text-jades-muted">{total} {total === 1 ? 'resultado' : 'resultados'}</span>
              <button type="button" onClick={limpiarFiltros} className="rounded-lg border border-jades-line px-3 py-2 text-xs font-semibold text-jades-primary hover:bg-jades-subtle">Limpiar filtros</button>
            </div>
          </div>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1120px] table-fixed text-left text-[13px]">
            <colgroup>
              <col className="w-[20%]"/><col className="w-[13%]"/><col className="w-[10%]"/><col className="w-[9%]"/><col className="w-[8%]"/><col className="w-[13%]"/><col className="w-[10%]"/><col className="w-[17%]"/>
            </colgroup>
            <thead className="border-b border-jades-line bg-jades-subtle text-[10px] font-bold uppercase tracking-wider text-jades-muted">
              <tr>
                <th scope="col" className="px-6 py-3">Cliente / obligación</th>
                {cabeceraOrden('fecha', etiquetaFecha)}
                <th scope="col" className="px-4 py-3">Capital</th>
                <th scope="col" className="px-4 py-3">Interés</th>
                <th scope="col" className="px-4 py-3">Mora</th>
                {cabeceraOrden('total', etiquetaTotal)}
                <th scope="col" className="px-3 py-3">Estado</th>
                <th scope="col" className="px-6 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-jades-line text-slate-700">
              {visibles.map(fila => {
                const item = fila.dato;
                return <tr key={fila.clave} className="transition hover:bg-jades-subtle">
                  <td className="px-6 py-4"><p className="break-words font-bold text-jades-ink">{item.cliente}</p><p className="mt-0.5 text-[11px] text-jades-muted">{item.obligacion}</p></td>
                  <td className="px-4 py-4 text-jades-muted">
                    {fecha(fila.fechaReferencia)}
                    {fila.tipo === 'pagado' && fila.dato.fechaPagoEfectivo.includes('T') && <span className="mt-0.5 block text-[11px]">{fila.dato.fechaPagoEfectivo.split('T')[1]?.slice(0, 5)} h</span>}
                  </td>
                  <td className="break-words px-4 py-4 font-medium tabular-nums">{dinero(item.capital, item.moneda)}</td>
                  <td className="break-words px-4 py-4 font-medium tabular-nums">{dinero(item.interesCompensatorio, item.moneda)}</td>
                  <td className="break-words px-4 py-4 font-medium tabular-nums">{dinero(fila.tipo === 'pagado' ? fila.dato.mora : fila.dato.moraPendiente, item.moneda)}</td>
                  <td className="break-words px-4 py-4 font-bold tabular-nums text-jades-ink">{dinero(fila.total, item.moneda)}</td>
                  <td className="px-3 py-4"><EstadoBadge estado={fila.tipo === 'pagado' ? 'Pagado' : fila.dato.estado === 'En mora' ? 'En mora' : 'Pendiente'}/></td>
                  <td className="px-6 py-4 text-right">
                    {fila.tipo === 'pagado' ? <button type="button" className="min-h-11 w-full max-w-[144px] rounded-lg border border-jades-line px-2 text-sm font-semibold hover:bg-jades-subtle" onClick={() => setDetalle(fila.dato)}>Ver detalle</button>
                      : fila.dato.gestionable ? <button type="button" className="min-h-11 w-full max-w-[144px] rounded-lg border border-jades-line px-2 text-sm font-semibold hover:bg-jades-subtle" onClick={() => setSeleccionada(fila.dato)}>Gestionar pago</button>
                      : <span className="block break-words text-xs leading-relaxed text-jades-muted">{fila.dato.inicioCobro > hoy.slice(0, 7) ? 'Disponible desde ' + fecha(fila.dato.inicioCobro + '-01').split(' ').slice(1).join(' ') : 'Paga primero la cuota pendiente más antigua'}</span>}
                  </td>
                </tr>;
              })}
              {!cargando && !error && total === 0 && <tr><td colSpan={8} className="py-12 text-center text-xs text-jades-muted">{rangoInvalido ? 'Selecciona un rango de fechas válido.' : 'No se encontraron resultados con los filtros seleccionados.'}</td></tr>}
            </tbody>
          </table>
        </div>
        <Paginacion total={total} pagina={paginaActual} onCambiar={setPagina} etiqueta={esHistorial ? 'pagos' : estadoFilter === 'TODOS' ? 'resultados' : 'obligaciones'}/>
      </div>
      {seleccionada && <RegistrarPagoModal obligacion={seleccionada} onClose={() => setSeleccionada(null)} onRegistrado={(operacion, medio) => {
        setSeleccionada(null);
        setConfirmacion({ operacion, medio, idCliente: seleccionada.idCliente, referencia: 'totalPagar' in operacion ? seleccionada.codigo : seleccionada.obligacion });
        setCredito(null);
        void consultarSaldo(seleccionada.idCliente);
        onPagoRegistrado();
      }} />}
      {detalle && <DetalleCorteModal titulo="Detalle del pago" corte={detalle} onClose={() => setDetalle(null)} />}
      {confirmacion && <ModalShell titulo={'totalPagar' in confirmacion.operacion ? 'Liquidación registrada' : 'Pago registrado'} descripcion={confirmacion.referencia} onClose={() => setConfirmacion(null)}>
        <div className={cuerpoModal}>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            {(() => {
              const pago = confirmacion.operacion;
              const liquidado = 'totalPagar' in pago;
              return [
                ['Pago efectivo', `${fecha(pago.fechaPagoEfectivo)} · ${pago.horaPagoEfectivo ?? '—'}`],
                ['Medio', liquidado ? confirmacion.medio : pago.medioPago],
                ['Capital', dinero(liquidado ? pago.capital : pago.capitalPagado, pago.moneda)],
                ['Interés compensatorio', dinero(liquidado ? pago.interesCompensatorio : pago.interesPagado, pago.moneda)],
                ['Mora', dinero(liquidado ? pago.mora : pago.moraPagada, pago.moneda)],
                ['Total cobrado', dinero(liquidado ? pago.totalPagar : pago.totalExigible, pago.moneda)],
                ['Saldo del crédito', dinero(liquidado ? pago.saldoCapitalRestante : pago.saldoCredito, pago.moneda)],
              ].map(([titulo, valor]) => <div key={titulo}><dt className="text-jades-muted">{titulo}</dt><dd className="font-semibold">{valor}</dd></div>);
            })()}
          </dl>
          {credito && <p className="rounded-lg bg-emerald-50 p-3 text-sm">Disponible <strong>{dinero(credito.creditoDisponible, credito.monedaCredito)}</strong> · Utilizado <strong>{dinero(credito.creditoUtilizado, credito.monedaCredito)}</strong></p>}
          {!credito && !errorCredito && <p role="status" className="text-sm">Consultando crédito actualizado…</p>}
          {errorCredito && <p role="alert" className="text-sm text-red-700">{errorCredito} <button className="font-semibold underline" onClick={() => void consultarSaldo(confirmacion.idCliente)}>Consultar saldo</button></p>}
        </div>
      </ModalShell>}
    </div>
  );
};
