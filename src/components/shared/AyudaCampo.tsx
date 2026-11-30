import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

export function AyudaCampo({ etiqueta, texto }: { etiqueta: string; texto: string }) {
  const id = useId();
  const boton = useRef<HTMLButtonElement>(null);
  const mensaje = useRef<HTMLDivElement>(null);
  const [abierto, setAbierto] = useState(false);

  useLayoutEffect(() => {
    if (!abierto) return;

    const posicionar = () => {
      const origen = boton.current;
      const panel = mensaje.current;
      if (!origen || !panel) return;
      const rect = origen.getBoundingClientRect();
      const ancho = document.documentElement.clientWidth;
      const alto = document.documentElement.clientHeight;
      const margen = 12;
      const espacio = 8;
      if (rect.bottom < 0 || rect.top > alto || rect.right < 0 || rect.left > ancho) {
        setAbierto(false);
        return;
      }
      const anchoPanel = panel.offsetWidth;
      const altoPanel = panel.offsetHeight;
      const arriba = rect.top - altoPanel - espacio;
      const abajo = rect.bottom + espacio;
      const top = abajo + altoPanel <= alto - margen
        ? abajo
        : arriba >= margen ? arriba : Math.max(margen, alto - altoPanel - margen);
      const left = Math.max(margen, Math.min(rect.left + rect.width / 2 - anchoPanel / 2, ancho - anchoPanel - margen));
      panel.style.left = left + 'px';
      panel.style.top = top + 'px';
      panel.style.visibility = 'visible';
    };

    const cerrarFuera = (e: Event) => {
      if (!(e.target instanceof Node)) return;
      if (!boton.current?.contains(e.target) && !mensaje.current?.contains(e.target)) setAbierto(false);
    };
    const cerrarEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setAbierto(false);
      boton.current?.focus();
    };

    posicionar();
    document.addEventListener('pointerdown', cerrarFuera, true);
    document.addEventListener('focusin', cerrarFuera, true);
    document.addEventListener('keydown', cerrarEscape, true);
    window.addEventListener('resize', posicionar);
    window.addEventListener('scroll', posicionar, true);
    return () => {
      document.removeEventListener('pointerdown', cerrarFuera, true);
      document.removeEventListener('focusin', cerrarFuera, true);
      document.removeEventListener('keydown', cerrarEscape, true);
      window.removeEventListener('resize', posicionar);
      window.removeEventListener('scroll', posicionar, true);
    };
  }, [abierto, texto]);

  return <>
    <button
      ref={boton}
      type="button"
      className="jades-help-trigger"
      aria-label={`Ayuda sobre ${etiqueta}`}
      aria-expanded={abierto}
      aria-describedby={abierto ? id : undefined}
      onClick={e => { e.stopPropagation(); setAbierto(v => !v); }}
    >
      <Info aria-hidden="true" size={16} />
    </button>
    {abierto && createPortal(
      <div ref={mensaje} id={id} role="tooltip" className="jades-help-tooltip" onClick={e => e.stopPropagation()}>
        {texto}
      </div>,
      document.body
    )}
  </>;
}
