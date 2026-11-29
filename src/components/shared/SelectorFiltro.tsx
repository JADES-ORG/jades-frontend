import { useEffect, useId, useRef, useState, useLayoutEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, Check } from 'lucide-react';

interface DesplegableFiltroProps {
  nombre: string;
  etiqueta: string;
  activo: boolean;
  calendario?: boolean;
  alAbrir?: () => void;
  children: (cerrar: () => void) => ReactNode;
}

export function DesplegableFiltro({ nombre, etiqueta, activo, calendario = false, alAbrir, children }: DesplegableFiltroProps) {
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);
  const disparador = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [posicion, setPosicion] = useState({ left: 0, top: 0, width: 0, maxHeight: 0 });
  useLayoutEffect(() => {
    if (!abierto) return;
    function ubicar() {
      const rect = disparador.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(Math.max(rect.width, calendario ? 320 : 180), window.innerWidth - 24);
      const abajo = window.innerHeight - rect.bottom - 12;
      const arriba = rect.top - 12;
      const altura = panel.current?.scrollHeight ?? 0;
      const haciaArriba = abajo < Math.min(altura, 360) && arriba > abajo;
      const maxHeight = Math.max(0, (haciaArriba ? arriba : abajo) - 8);
      const left = Math.max(12, Math.min(calendario ? rect.right - width : rect.left, window.innerWidth - width - 12));
      const top = haciaArriba ? rect.top - 8 - Math.min(altura, maxHeight) : rect.bottom + 8;
      setPosicion(prev => prev.left === left && prev.top === top && prev.width === width && prev.maxHeight === maxHeight ? prev : { left, top, width, maxHeight });
    }
    ubicar();
    const observer = new ResizeObserver(ubicar);
    if (panel.current) observer.observe(panel.current);
    window.addEventListener('resize', ubicar);
    window.addEventListener('scroll', ubicar, true);
    return () => { observer.disconnect(); window.removeEventListener('resize', ubicar); window.removeEventListener('scroll', ubicar, true); };
  }, [abierto, calendario]);

  useEffect(() => {
    if (!abierto) return;
    function cerrarFuera(e: PointerEvent) {
      if (e.target instanceof Node && !contenedor.current?.contains(e.target) && !panel.current?.contains(e.target)) setAbierto(false);
    }
    function cerrarEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setAbierto(false);
        disparador.current?.focus();
      }
    }
    document.addEventListener('pointerdown', cerrarFuera);
    const cerrarFoco = (e: FocusEvent) => { if (e.target instanceof Node && !contenedor.current?.contains(e.target) && !panel.current?.contains(e.target)) setAbierto(false); };
    document.addEventListener('focusin', cerrarFoco);
    (panel.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]') ?? panel.current?.querySelector<HTMLButtonElement>('button'))?.focus({ preventScroll: true });
    document.addEventListener('keydown', cerrarEscape);
    return () => {
      document.removeEventListener('pointerdown', cerrarFuera);
      document.removeEventListener('focusin', cerrarFoco);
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

  return <div ref={contenedor} className="relative min-w-0" onBlur={e => { if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget) && !panel.current?.contains(e.relatedTarget)) setAbierto(false); }}>
    <button ref={disparador} type="button" aria-label={nombre + ': ' + etiqueta} aria-expanded={abierto} aria-controls={abierto ? panelId : undefined} title={etiqueta} onClick={alternar} className={'flex h-11 w-full min-w-0 items-center gap-2 rounded-lg border bg-white px-3 text-left text-sm text-jades-ink transition hover:border-jades-primary ' + (abierto || activo ? 'border-jades-primary' : 'border-jades-line')}>
      {calendario && <Calendar aria-hidden="true" className="size-4 shrink-0 text-jades-muted"/>}
      <span className="min-w-0 flex-1 truncate">{etiqueta}</span>
      <ChevronDown aria-hidden="true" className={'size-4 shrink-0 text-jades-muted transition-transform ' + (abierto ? 'rotate-180' : '')}/>
    </button>
    {abierto && createPortal(<div ref={panel} id={panelId} role="group" aria-label={'Elegir ' + nombre.toLowerCase()} style={posicion} className="fixed z-[100] overflow-y-auto rounded-xl border border-jades-line bg-white p-2 shadow-lg">
      {children(cerrar)}
    </div>, document.body)}
  </div>;
}

export function OpcionFiltro({ etiqueta, activo, submenu = false, onClick }: { etiqueta: string; activo: boolean; submenu?: boolean; onClick: () => void }) {
  return <button type="button" aria-pressed={activo} onClick={onClick} className={'flex min-h-9 w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition ' + (activo ? 'bg-jades-soft font-semibold text-jades-primary' : 'text-jades-ink hover:bg-jades-subtle')}>
    <span className="min-w-0 break-words">{etiqueta}</span>{activo ? <Check aria-hidden="true" className="size-4 shrink-0"/> : submenu && <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-jades-muted"/>}
  </button>;
}

export function SelectorFiltro<T extends string>({ nombre, valor, opciones, onCambiar }: { nombre: string; valor: T; opciones: readonly (readonly [T, string])[]; onCambiar: (valor: T) => void }) {
  const etiqueta = opciones.find(([opcion]) => opcion === valor)?.[1] ?? nombre;
  return <DesplegableFiltro nombre={nombre} etiqueta={etiqueta} activo={valor !== opciones[0]?.[0]}>
    {cerrar => <div className="space-y-0.5">
      {opciones.map(([opcion, texto]) => <OpcionFiltro key={opcion} etiqueta={texto} activo={valor === opcion} onClick={() => { onCambiar(opcion); cerrar(); }}/>)}
    </div>}
  </DesplegableFiltro>;
}

export const mesesFiltro = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export function CalendarioMes({ anioConsulta, onAnio, mes, anio, onMes, maximo }: { anioConsulta: number; onAnio: (anio: number) => void; mes: string; anio: string; onMes: (mes: string, anio: string) => void; maximo?: string }) {
  return <div className="space-y-2 p-2">
    <div className="flex items-center justify-between gap-2">
      <button type="button" aria-label="Año anterior" disabled={anioConsulta <= 1} onClick={() => onAnio(anioConsulta - 1)} className="grid size-9 place-items-center rounded-lg text-jades-muted hover:bg-jades-subtle disabled:opacity-40"><ChevronLeft aria-hidden="true" className="size-4"/></button>
      <span className="text-sm font-bold tabular-nums text-jades-ink">{anioConsulta}</span>
      <button type="button" aria-label="Año siguiente" disabled={anioConsulta >= (maximo ? Number(maximo.slice(0, 4)) : 9999)} onClick={() => onAnio(anioConsulta + 1)} className="grid size-9 place-items-center rounded-lg text-jades-muted hover:bg-jades-subtle disabled:opacity-40"><ChevronRight aria-hidden="true" className="size-4"/></button>
    </div>
    <div className="grid grid-cols-3 gap-1">
      {mesesFiltro.map((nombre, i) => {
        const valor = String(i + 1).padStart(2, '0');
        const elegido = Number(anio) === anioConsulta && mes === valor;
        const fueraDeRango = !!maximo && String(anioConsulta).padStart(4, '0') + '-' + valor > maximo;
        return <button key={nombre} type="button" aria-label={nombre + ' de ' + anioConsulta} aria-pressed={elegido} disabled={fueraDeRango} onClick={() => onMes(valor, String(anioConsulta).padStart(4, '0'))} className={'min-h-9 rounded-lg px-2 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ' + (elegido ? 'bg-jades-soft font-semibold text-jades-primary' : 'text-jades-ink hover:bg-jades-subtle')}>{nombre.slice(0, 3)}.</button>;
      })}
    </div>
  </div>;
}

export function SelectorMes({ nombre, valor, onCambiar, maximo }: { nombre: string; valor: string; onCambiar: (valor: string) => void; maximo?: string }) {
  const [anio, mes] = valor.split('-');
  const [anioConsulta, setAnioConsulta] = useState(Number(anio));
  return <DesplegableFiltro nombre={nombre} etiqueta={mesesFiltro[Number(mes) - 1] + ' de ' + anio} activo={false} calendario alAbrir={() => setAnioConsulta(Number(anio))}>
    {cerrar => <CalendarioMes anioConsulta={anioConsulta} onAnio={setAnioConsulta} mes={mes} anio={anio} maximo={maximo} onMes={(nuevoMes, nuevoAnio) => { onCambiar(nuevoAnio + '-' + nuevoMes); cerrar(); }}/>}
  </DesplegableFiltro>;
}
