import { Paginacion } from '../../components/shared/Paginacion';
import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Clock,
  AlertTriangle,
  Calendar,
  Search,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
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
type PeriodoFiltro = 'TODAS' | 'HOY' | 'PROXIMOS' | 'MES' | 'RANGO';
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
    case 'MES': return dia.slice(0, 7) === anio + '-' + mes;
    case 'RANGO': return (!desde || dia >= desde) && (!hasta || dia <= hasta);
    default: return true;
  }
}

interface DesplegableFiltroProps {
  nombre: string;
  etiqueta: string;
  activo: boolean;
  calendario?: boolean;
  alAbrir?: () => void;
  children: (cerrar: () => void) => React.ReactNode;
}

function DesplegableFiltro({ nombre, etiqueta, activo, calendario = false, alAbrir, children }: DesplegableFiltroProps) {
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);
  const disparador = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!abierto) return;
    function cerrarFuera(e: PointerEvent) {
      if (e.target instanceof Node && !contenedor.current?.contains(e.target)) setAbierto(false);
    }
    function cerrarEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setAbierto(false);
        disparador.current?.focus();
      }
    }
    document.addEventListener('pointerdown', cerrarFuera);
    document.addEventListener('keydown', cerrarEscape);
    return () => {
      document.removeEventListener('pointerdown', cerrarFuera);
      document.removeEventListener('keydown', cerrarEscape);
    };
  }, [abierto]);

  function cerrar() {
    setAbierto(false);
    disparador.current?.focus();
  }

  function alternar() {
    if (!abierto) alAbrir?.();
    setAbierto(!abierto);
  }

  return <div ref={contenedor} className="relative min-w-0" onBlur={e => { if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) setAbierto(false); }}>
    <button ref={disparador} type="button" aria-label={nombre + ': ' + etiqueta} aria-expanded={abierto} aria-controls={abierto ? panelId : undefined} title={etiqueta} onClick={alternar} className={'flex h-11 w-full min-w-0 items-center gap-2 rounded-lg border bg-white px-3 text-left text-sm text-jades-ink transition hover:border-jades-primary ' + (abierto || activo ? 'border-jades-primary' : 'border-jades-line')}>
      {calendario && <Calendar aria-hidden="true" className="size-4 shrink-0 text-jades-muted"/>}
      <span className="min-w-0 flex-1 truncate">{etiqueta}</span>
      <ChevronDown aria-hidden="true" className={'size-4 shrink-0 text-jades-muted transition-transform ' + (abierto ? 'rotate-180' : '')}/>
    </button>
    {abierto && <div id={panelId} role="group" aria-label={'Elegir ' + nombre.toLowerCase()} className={'absolute top-full z-40 mt-2 rounded-xl border border-jades-line bg-white p-2 shadow-lg ' + (calendario ? 'right-0 w-[min(320px,calc(100vw_-_48px))]' : 'left-0 w-full min-w-[160px]')}>
      {children(cerrar)}
    </div>}
  </div>;
}

function OpcionFiltro({ etiqueta, activo, submenu = false, onClick }: { etiqueta: string; activo: boolean; submenu?: boolean; onClick: () => void }) {
  return <button type="button" aria-pressed={activo} onClick={onClick} className={'flex min-h-9 w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition ' + (activo ? 'bg-jades-soft font-semibold text-jades-primary' : 'text-jades-ink hover:bg-jades-subtle')}>
    {etiqueta}{activo ? <Check aria-hidden="true" className="size-4 shrink-0"/> : submenu && <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-jades-muted"/>}
  </button>;
}

function SelectorFiltro<T extends string>({ nombre, valor, opciones, onCambiar }: { nombre: string; valor: T; opciones: readonly (readonly [T, string])[]; onCambiar: (valor: T) => void }) {
  const etiqueta = opciones.find(([opcion]) => opcion === valor)?.[1] ?? nombre;
  return <DesplegableFiltro nombre={nombre} etiqueta={etiqueta} activo={valor !== opciones[0]?.[0]}>
    {cerrar => <div className="space-y-0.5">
      {opciones.map(([opcion, texto]) => <OpcionFiltro key={opcion} etiqueta={texto} activo={valor === opcion} onClick={() => { onCambiar(opcion); cerrar(); }}/>)}
    </div>}
  </DesplegableFiltro>;
}

const opcionesMoneda = [['PEN', 'Soles (PEN)'], ['USD', 'Dólares (USD)']] as const;
const opcionesEstado = [['TODOS', 'Todos los estados'], ['PENDIENTES', 'Pendientes'], ['MORA', 'En mora'], ['PAGADOS', 'Pagados']] as const;

interface SelectorPeriodoProps {
  periodo: PeriodoFiltro;
  mes: string;
  anio: string;
  desde: string;
  hasta: string;
  onCambiar: (periodo: PeriodoFiltro, mes?: string, anio?: string, desde?: string, hasta?: string) => void;
}

const opcionesPeriodo = [
  ['TODAS', 'Todas las fechas'],
  ['HOY', 'Hoy'],
  ['PROXIMOS', 'Próximos 7 días'],
  ['MES', 'Seleccionar mes'],
  ['RANGO', 'Rango personalizado'],
] as const;

function SelectorPeriodo({ periodo, mes, anio, desde, hasta, onCambiar }: SelectorPeriodoProps) {
  const [modo, setModo] = useState<'MES' | 'RANGO' | null>(null);
  const [anioConsulta, setAnioConsulta] = useState(Number(anio));
  const [inicio, setInicio] = useState(desde);
  const [fin, setFin] = useState(hasta);
  const rangoIncorrecto = !!inicio && !!fin && inicio > fin;
  const fechaBreve = (valor: string) => valor.split('-').reverse().join('/');
  const etiqueta = periodo === 'MES' ? meses[Number(mes) - 1] + ' de ' + anio
    : periodo === 'RANGO' ? desde && hasta ? fechaBreve(desde) + ' – ' + fechaBreve(hasta)
      : desde ? 'Desde ' + fechaBreve(desde) : hasta ? 'Hasta ' + fechaBreve(hasta) : 'Rango personalizado'
      : opcionesPeriodo.find(([valor]) => valor === periodo)?.[1] ?? 'Todas las fechas';

  function preparar() {
    setModo(periodo === 'MES' || periodo === 'RANGO' ? periodo : null);
    setAnioConsulta(Number(anio));
    setInicio(desde);
    setFin(hasta);
  }

  return <DesplegableFiltro nombre="Periodo" etiqueta={etiqueta} activo={periodo !== 'TODAS'} calendario alAbrir={preparar}>
    {cerrar => <>
      <div className="space-y-0.5">
        {opcionesPeriodo.map(([valor, nombre]) => {
          const activo = modo ? modo === valor : periodo === valor;
          return <OpcionFiltro key={valor} etiqueta={nombre} activo={activo} submenu={valor === 'MES' || valor === 'RANGO'} onClick={() => {
            if (valor === 'MES' || valor === 'RANGO') setModo(valor);
            else { onCambiar(valor); cerrar(); }
          }}/>;
        })}
      </div>
      {modo === 'MES' && <div className="mt-2 space-y-2 border-t border-jades-line p-2 pt-3">
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="Año anterior" disabled={anioConsulta <= 1} onClick={() => setAnioConsulta(y => y - 1)} className="grid size-9 place-items-center rounded-lg text-jades-muted hover:bg-jades-subtle disabled:opacity-40"><ChevronLeft aria-hidden="true" className="size-4"/></button>
          <span className="text-sm font-bold tabular-nums text-jades-ink">{anioConsulta}</span>
          <button type="button" aria-label="Año siguiente" disabled={anioConsulta >= 9999} onClick={() => setAnioConsulta(y => y + 1)} className="grid size-9 place-items-center rounded-lg text-jades-muted hover:bg-jades-subtle disabled:opacity-40"><ChevronRight aria-hidden="true" className="size-4"/></button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {meses.map((nombre, i) => {
            const valor = String(i + 1).padStart(2, '0');
            const elegido = periodo === 'MES' && Number(anio) === anioConsulta && mes === valor;
            return <button key={nombre} type="button" aria-label={nombre + ' de ' + anioConsulta} aria-pressed={elegido} onClick={() => { onCambiar('MES', valor, String(anioConsulta).padStart(4, '0')); cerrar(); }} className={'min-h-9 rounded-lg px-2 py-2 text-sm transition ' + (elegido ? 'bg-jades-soft font-semibold text-jades-primary' : 'text-jades-ink hover:bg-jades-subtle')}>{nombre.slice(0, 3)}.</button>;
          })}
        </div>
      </div>}
      {modo === 'RANGO' && <div className="mt-2 space-y-3 border-t border-jades-line p-2 pt-3">
        <label className="block space-y-1.5 text-xs font-medium text-jades-muted">Desde<input type="date" value={inicio} onChange={e => setInicio(e.target.value)} className="block h-11 w-full min-w-0 rounded-lg border border-jades-line bg-white px-3 text-sm text-jades-ink"/></label>
        <label className="block space-y-1.5 text-xs font-medium text-jades-muted">Hasta<input type="date" value={fin} onChange={e => setFin(e.target.value)} className="block h-11 w-full min-w-0 rounded-lg border border-jades-line bg-white px-3 text-sm text-jades-ink"/></label>
        {rangoIncorrecto && <p role="alert" className="text-xs text-jades-danger">La fecha final debe ser igual o posterior a la inicial.</p>}
        <button type="button" disabled={rangoIncorrecto || (!inicio && !fin)} onClick={() => { onCambiar('RANGO', undefined, undefined, inicio, fin); cerrar(); }} className="h-11 w-full rounded-lg bg-jades-primary px-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Aplicar rango</button>
      </div>}
    </>}
  </DesplegableFiltro>;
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
  const todasObligaciones = cargando || error ? [] : obligacionesPendientes(cuentas);
  const pagos = todasObligaciones.filter(pago => pago.moneda === moneda);
  const hoy = hoyLima();
  const indicadores = [
    { titulo: 'Vence hoy', icono: Clock, tono: 'bg-jades-warning-bg text-jades-warning', filas: pagos.filter(p => p.estado === 'Pendiente' && p.fechaVencimiento === hoy), estado: 'PENDIENTES', periodo: 'HOY' },
    { titulo: 'En mora', icono: AlertTriangle, tono: 'bg-jades-danger-bg text-jades-danger', filas: pagos.filter(p => p.estado === 'En mora'), estado: 'MORA', periodo: 'TODAS' },
    { titulo: 'Próximos 7 días', icono: Calendar, tono: 'bg-jades-soft text-jades-primary', filas: pagos.filter(p => p.estado === 'Por vencer' && proximosSieteDias(p.fechaVencimiento, hoy)), estado: 'PENDIENTES', periodo: 'PROXIMOS' },
  ] as const;

  const historial = cargando || error ? [] : cuentas.flatMap(historialDeCuenta);
  const rangoInvalido = periodo === 'RANGO' && !!desde && !!hasta && desde > hasta;
  const termino = searchTerm.trim().toLocaleLowerCase('es-PE');
  const filasPendientes: FilaPago[] = todasObligaciones.map(dato => ({
    tipo: 'pendiente', dato, fechaReferencia: dato.fechaVencimiento, total: dato.importePendiente, clave: 'cuota-' + dato.idCuota,
  }));
  const filasPagadas: FilaPago[] = historial.map(dato => ({
    tipo: 'pagado', dato, fechaReferencia: dato.fechaPagoEfectivo.slice(0, 10), total: dato.totalPagar, clave: 'pago-' + dato.id,
  }));
  const coincidencias = [...filasPendientes, ...filasPagadas].filter(fila => {
    const coincideEstado = estadoFilter === 'TODOS' || (fila.tipo === 'pagado'
      ? estadoFilter === 'PAGADOS'
      : estadoFilter === (fila.dato.estado === 'En mora' ? 'MORA' : 'PENDIENTES'));
    return coincideEstado && !rangoInvalido
      && (fila.dato.cliente + ' ' + fila.dato.obligacion).toLocaleLowerCase('es-PE').includes(termino)
      && coincidePeriodo(fila.fechaReferencia, periodo, hoy, mes, anio, desde, hasta);
  });
  const otraMoneda: Moneda = moneda === 'PEN' ? 'USD' : 'PEN';
  const coincidenciasOtraMoneda = termino ? coincidencias.filter(fila => fila.dato.moneda === otraMoneda).length : 0;
  const filas = coincidencias.filter(fila => fila.dato.moneda === moneda).sort((a, b) => {
    const comparacion = orden.campo === 'fecha' ? a.fechaReferencia.localeCompare(b.fechaReferencia) : a.total - b.total;
    return comparacion * (orden.direccion === 'asc' ? 1 : -1) || a.clave.localeCompare(b.clave, 'es', { numeric: true });
  });
  const total = filas.length;
  const paginaActual = Math.min(pagina, Math.max(1, Math.ceil(total / 10)));
  const visibles = filas.slice((paginaActual - 1) * 10, paginaActual * 10);
  const esHistorial = estadoFilter === 'PAGADOS';
  const etiquetaFecha = esHistorial || estadoFilter === 'TODOS' ? 'Fecha de pago' : 'Vencimiento';
  const etiquetaTotal = esHistorial ? 'Total pagado' : estadoFilter === 'TODOS' ? 'Importe total' : 'Total a pagar';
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

      <div className="rounded-[13px] border border-jades-line bg-white">
        <div className="grid items-center gap-3 border-b border-jades-line p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-[minmax(180px,1fr)_minmax(145px,0.55fr)_minmax(180px,0.7fr)_minmax(245px,0.85fr)_auto]">
          <div className="relative min-w-0">
            <Search aria-hidden="true" className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-jades-muted"/>
            <input id="pagos-busqueda" type="text" aria-label="Buscar cliente u obligación" placeholder="Buscar cliente u obligación" value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setPagina(1); }} className="h-11 w-full rounded-lg border border-jades-line bg-white py-2 pl-10 pr-4 text-sm text-jades-ink placeholder-jades-muted focus:outline-none focus:border-jades-primary"/>
          </div>
          <SelectorFiltro<Moneda> nombre="Moneda" valor={moneda} opciones={opcionesMoneda} onCambiar={valor => { setMoneda(valor); setPagina(1); }}/>
          <SelectorFiltro<EstadoFiltro> nombre="Estado" valor={estadoFilter} opciones={opcionesEstado} onCambiar={valor => { setEstadoFilter(valor); setPagina(1); }}/>
          <SelectorPeriodo periodo={periodo} mes={mes} anio={anio} desde={desde} hasta={hasta} onCambiar={(valor, nuevoMes, nuevoAnio, nuevoDesde, nuevoHasta) => {
            setPeriodo(valor);
            if (nuevoMes !== undefined) setMes(nuevoMes);
            if (nuevoAnio !== undefined) setAnio(nuevoAnio);
            if (nuevoDesde !== undefined) setDesde(nuevoDesde);
            if (nuevoHasta !== undefined) setHasta(nuevoHasta);
            setPagina(1);
          }}/>
          <button type="button" aria-label="Limpiar filtros" title="Limpiar filtros" disabled={!filtrosActivos} onClick={limpiarFiltros} className={'flex h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-jades-primary hover:bg-jades-subtle sm:col-span-2 xl:col-span-1 ' + (filtrosActivos ? '' : 'hidden xl:invisible xl:flex')}><X aria-hidden="true" className="size-4 shrink-0"/> Limpiar</button>
        </div>
        {coincidenciasOtraMoneda > 0 && <div className="flex flex-wrap items-center justify-between gap-2 border-b border-jades-line bg-jades-soft px-5 py-3 text-xs text-jades-navy" role="status">
          <span>{coincidenciasOtraMoneda} {coincidenciasOtraMoneda === 1 ? 'resultado encontrado' : 'resultados encontrados'} en {otraMoneda === 'USD' ? 'dólares' : 'soles'}.</span>
          <button type="button" className="font-semibold text-jades-primary hover:underline" onClick={() => { setMoneda(otraMoneda); setPagina(1); }}>Ver {otraMoneda === 'USD' ? 'dólares (USD)' : 'soles (PEN)'}</button>
        </div>}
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
