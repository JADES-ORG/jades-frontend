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
  const claseFiltro = 'min-h-11 w-full appearance-none rounded-lg border border-jades-line bg-white px-3.5 pr-9 text-sm text-jades-ink focus:outline-none focus:border-jades-primary';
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
        <div className="space-y-3 border-b border-jades-line p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full min-w-0 sm:flex-1 sm:max-w-80">
              <Search aria-hidden="true" className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/>
              <input type="text" placeholder="Buscar cliente u obligación" aria-label="Buscar cliente u obligación" value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setPagina(1); }} className="min-h-11 w-full rounded-lg border border-jades-line bg-white py-2 pl-10 pr-4 text-sm text-jades-ink placeholder-jades-muted focus:outline-none focus:border-jades-primary"/>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
              <div className="relative min-w-[130px] flex-1 sm:flex-none">
                <select aria-label="Moneda" value={moneda} className={claseFiltro + ' sm:w-36'} onChange={e => { setMoneda(e.target.value as Moneda); setPagina(1); }}>
                  <option value="PEN">Soles (PEN)</option><option value="USD">Dólares (USD)</option>
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/>
              </div>
              <div className="relative min-w-[130px] flex-1 sm:flex-none">
                <select aria-label="Estado" value={estadoFilter} className={claseFiltro + ' sm:w-36'} onChange={e => { setEstadoFilter(e.target.value as EstadoFiltro); setPagina(1); }}>
                  <option value="TODOS">Todos los estados</option><option value="PENDIENTES">Pendientes</option><option value="MORA">En mora</option><option value="PAGADOS">Pagados</option>
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/>
              </div>
              <div className="relative min-w-[160px] flex-1 sm:flex-none">
                <select aria-label="Periodo" value={periodo} className={claseFiltro + ' sm:w-44'} onChange={e => { setPeriodo(e.target.value as PeriodoFiltro); setPagina(1); }}>
                  <option value="TODAS">Todas las fechas</option><option value="HOY">Hoy</option><option value="PROXIMOS">Próximos 7 días</option><option value="ESTE_MES">Este mes</option><option value="MES">Seleccionar mes</option><option value="RANGO">Rango personalizado</option>
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/>
              </div>
            </div>
          </div>
          {periodo === 'MES' && <div className="flex flex-wrap items-end justify-end gap-3 rounded-lg bg-jades-subtle p-3">
            <label className="min-w-0 flex-1 space-y-1 text-xs font-medium text-jades-muted sm:flex-none">Mes
              <div className="relative"><select value={mes} className={claseFiltro + ' sm:w-40'} onChange={e => { setMes(e.target.value); setPagina(1); }}>{meses.map((nombre, i) => <option key={nombre} value={String(i + 1).padStart(2, '0')}>{nombre}</option>)}</select><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2"/></div>
            </label>
            <label className="min-w-0 flex-1 space-y-1 text-xs font-medium text-jades-muted sm:flex-none">Año
              <div className="relative"><select value={anio} className={claseFiltro + ' sm:w-28'} onChange={e => { setAnio(e.target.value); setPagina(1); }}>{opcionesAnio.map(y => <option key={y} value={String(y)}>{y}</option>)}</select><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2"/></div>
            </label>
          </div>}
          {periodo === 'RANGO' && <div className="flex flex-wrap items-end justify-end gap-3 rounded-lg bg-jades-subtle p-3">
            <label className="min-w-0 flex-1 space-y-1 text-xs font-medium text-jades-muted sm:flex-none">Desde<input type="date" value={desde} onChange={e => { setDesde(e.target.value); setPagina(1); }} className="block min-h-11 w-full rounded-lg border border-jades-line bg-white px-3 text-sm text-jades-ink sm:w-44"/></label>
            <label className="min-w-0 flex-1 space-y-1 text-xs font-medium text-jades-muted sm:flex-none">Hasta<input type="date" value={hasta} onChange={e => { setHasta(e.target.value); setPagina(1); }} className="block min-h-11 w-full rounded-lg border border-jades-line bg-white px-3 text-sm text-jades-ink sm:w-44"/></label>
            {rangoInvalido && <p role="alert" className="w-full text-right text-xs text-jades-danger">La fecha final debe ser igual o posterior a la inicial.</p>}
          </div>}
          {filtrosActivos && <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-jades-muted">{periodo === 'MES' ? meses[Number(mes) - 1] + ' de ' + anio : periodo === 'RANGO' ? (desde ? fecha(desde) : 'Sin fecha inicial') + ' – ' + (hasta ? fecha(hasta) : 'Sin fecha final') : ''}</p>
            <button type="button" onClick={limpiarFiltros} className="text-xs font-semibold text-jades-primary hover:underline">Limpiar filtros</button>
          </div>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-jades-line bg-jades-subtle text-[10px] font-bold uppercase tracking-wider text-jades-muted">
              <tr>
                <th scope="col" className="px-6 py-3">Cliente / obligación</th>
                {cabeceraOrden('fecha', etiquetaFecha)}
                <th scope="col" className="px-4 py-3">Capital</th>
                <th scope="col" className="px-4 py-3">Interés</th>
                <th scope="col" className="px-4 py-3">Mora</th>
                {cabeceraOrden('total', etiquetaTotal)}
                <th scope="col" className="px-4 py-3">Estado</th>
                <th scope="col" className="px-6 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-jades-line text-slate-700">
              {visibles.map(fila => {
                const item = fila.dato;
                const pagado = fila.tipo === 'pagado';
                return <tr key={fila.clave} className="transition hover:bg-jades-subtle">
                  <td className="px-6 py-4"><p className="break-words font-bold text-jades-ink">{item.cliente}</p><p className="mt-0.5 text-[11px] text-jades-muted">{item.obligacion}</p></td>
                  <td className="whitespace-nowrap px-4 py-4 text-jades-muted">
                    {fecha(fila.fechaReferencia)}
                    {estadoFilter === 'TODOS' && <span className="mt-0.5 block text-[11px]">{pagado ? 'Pago realizado' : 'Vencimiento'}</span>}
                    {fila.tipo === 'pagado' && fila.dato.fechaPagoEfectivo.includes('T') && <span className="mt-0.5 block text-[11px]">{fila.dato.fechaPagoEfectivo.split('T')[1]?.slice(0, 5)} h</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 font-medium tabular-nums">{dinero(item.capital, item.moneda)}</td>
                  <td className="whitespace-nowrap px-4 py-4 font-medium tabular-nums">{dinero(item.interesCompensatorio, item.moneda)}</td>
                  <td className="whitespace-nowrap px-4 py-4 font-medium tabular-nums">{dinero(fila.tipo === 'pagado' ? fila.dato.mora : fila.dato.moraPendiente, item.moneda)}</td>
                  <td className="whitespace-nowrap px-4 py-4 font-bold tabular-nums text-jades-ink">{dinero(fila.total, item.moneda)}</td>
                  <td className="px-4 py-4"><EstadoBadge estado={fila.tipo === 'pagado' ? 'Pagado' : fila.dato.estado === 'En mora' ? 'En mora' : 'Pendiente'}/></td>
                  <td className="px-6 py-4 text-right">
                    {fila.tipo === 'pagado' ? <button type="button" className="min-h-11 whitespace-nowrap rounded-lg border border-jades-line px-4 text-sm font-semibold hover:bg-jades-subtle" onClick={() => setDetalle(fila.dato)}>Ver detalle</button>
                      : fila.dato.gestionable ? <button type="button" className="min-h-11 whitespace-nowrap rounded-lg border border-jades-line px-4 text-sm font-semibold hover:bg-jades-subtle" onClick={() => setSeleccionada(fila.dato)}>Gestionar pago</button>
                      : <span className="text-xs text-jades-muted">{fila.dato.inicioCobro > hoy.slice(0, 7) ? 'Disponible desde ' + fecha(fila.dato.inicioCobro + '-01').split(' ').slice(1).join(' ') : 'Paga primero la cuota pendiente más antigua'}</span>}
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
