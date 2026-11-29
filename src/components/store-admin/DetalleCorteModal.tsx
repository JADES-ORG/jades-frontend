import { useEffect, useState } from 'react';
import { consultarCronograma, consultarPagoUnico } from '../../api/finanzas';
import { TasasHistoricas } from './TasasHistoricas';
import type { CronogramaResponse, PagoUnicoResponse } from '../../types/finanzas';
import { dinero, fecha } from '../../features/client-portal/model';
import type { Moneda } from '../../types/finanzas';
import type { DetalleVentaResponse } from '../../types/ventas';
import { cuerpoModal, ModalShell } from './ModalShell';
import { EstadoBadge } from './EstadoBadge';

export interface CorteItemData {
  id: string;
  idVenta?: number;
  modalidadPago?: string;
  cliente: string;
  obligacion: string;
  fechaCorte: string | null;
  fechaPago: string;
  fechaCompra?: string;
  fechaEvaluacion?: string;
  fechaPagoEfectivo?: string;
  medioPago?: string;
  diasAtraso?: number;
  capital: number;
  interesCompensatorio: number;
  mora: number;
  totalPagar: number;
  moneda: Moneda;
  estado: string;
  detalles: DetalleVentaResponse[];
}

function horaDetalle(valor?: string | null): string {
  const hora = valor?.split('T')[1];
  return hora ? hora.slice(0, 5) + ' h' : '—';
}

function fechaConHora(valor?: string | null): string {
  return valor?.includes('T') ? fecha(valor) + ' · ' + horaDetalle(valor) : fecha(valor);
}

function nombreMedio(valor?: string): string {
  if (!valor) return '—';
  const nombre = valor.toLowerCase().replaceAll('_', ' ');
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
}

export function DetalleCorteModal({ corte, onClose, titulo = 'Detalle del corte' }: { corte: CorteItemData; onClose: () => void; titulo?: string }) {
  const [historico, setHistorico] = useState<{ idVenta: number; plan: CronogramaResponse | null; unico: PagoUnicoResponse | null; error: boolean } | null>(null);
  const [intento, setIntento] = useState(0);
  const idVenta = corte.idVenta;
  const modalidad = corte.modalidadPago;
  useEffect(() => {
    if (idVenta == null || (modalidad !== 'UNICO' && modalidad !== 'MENSUAL')) return;
    const controller = new AbortController();
    const consulta = modalidad === 'UNICO'
      ? consultarPagoUnico(idVenta, controller.signal).then(unico => ({ plan: null, unico }))
      : consultarCronograma(idVenta, controller.signal).then(plan => ({ plan, unico: null }));
    consulta.then(datos => { if (!controller.signal.aborted) setHistorico({ idVenta, ...datos, error: false }); })
      .catch(() => { if (!controller.signal.aborted) setHistorico({ idVenta, plan: null, unico: null, error: true }); });
    return () => controller.abort();
  }, [idVenta, modalidad, intento]);
  const actual = historico?.idVenta === idVenta ? historico : null;
  const pagado = corte.estado === 'Pagado';
  const etiquetaTotal = pagado ? 'Total pagado' : 'Total a pagar';
  const importeProductos = corte.detalles.reduce((total, detalle) => total + detalle.subtotal, 0);
  const datos = [
    ['Fecha de compra', fecha(corte.fechaCompra)],
    ['Fecha pactada', fecha(corte.fechaPago)],
    ...(corte.fechaCorte ? [['Fecha de corte', fechaConHora(corte.fechaCorte)]] : []),
    ...(!pagado && corte.fechaEvaluacion ? [['Fecha de evaluación', fecha(corte.fechaEvaluacion)]] : []),
    ...(pagado ? [
      ['Fecha de pago', fecha(corte.fechaPagoEfectivo)],
      ['Hora de pago', horaDetalle(corte.fechaPagoEfectivo)],
      ['Medio de pago', nombreMedio(corte.medioPago)],
    ] : []),
    ['Días de atraso', corte.diasAtraso == null ? '—' : corte.diasAtraso + (corte.diasAtraso === 1 ? ' día' : ' días')],
  ];
  return <ModalShell titulo={titulo} ancho="amplio" descripcion={corte.cliente + ' · ' + corte.obligacion} onClose={onClose}>
    <div className={cuerpoModal}>
      <div className={'flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 sm:p-5 ' + (pagado ? 'border-jades-line bg-jades-soft' : 'border-jades-line bg-jades-subtle')}>
        <div className="min-w-0">
          <p className="text-sm font-medium text-jades-muted">{etiquetaTotal}</p>
          <p className={'mt-1 break-words text-3xl font-bold tabular-nums ' + (pagado ? 'text-jades-primary' : 'text-jades-ink')}>{dinero(corte.totalPagar, corte.moneda)}</p>
        </div>
        <EstadoBadge estado={corte.estado}/>
      </div>
      <section className="space-y-3">
        <h4 className="text-sm font-bold text-jades-ink">{pagado ? 'Información del pago' : 'Información de la obligación'}</h4>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl border border-jades-line p-4 text-sm sm:grid-cols-3">
          {datos.map(([etiqueta, valor]) => <div key={etiqueta} className="min-w-0">
            <dt className="text-xs text-jades-muted">{etiqueta}</dt>
            <dd className="mt-1 break-words font-semibold text-jades-ink">{valor}</dd>
          </div>)}
        </dl>
      </section>
      <section className="space-y-3">
        <h4 className="text-sm font-bold text-jades-ink">{pagado ? 'Desglose del pago' : 'Desglose del importe'}</h4>
        <dl className="divide-y divide-jades-line rounded-xl border border-jades-line px-4 text-sm">
          {[
            ['Capital', corte.capital],
            ['Interés por financiamiento', corte.interesCompensatorio],
            ['Interés por mora', corte.mora],
          ].map(([etiqueta, valor]) => <div key={etiqueta} className="flex items-center justify-between gap-3 py-3">
            <dt className="text-jades-muted">{etiqueta}</dt>
            <dd className="shrink-0 font-semibold tabular-nums text-jades-ink">{dinero(Number(valor), corte.moneda)}</dd>
          </div>)}
          <div className="flex items-center justify-between gap-3 py-3">
            <dt className="font-bold text-jades-ink">{etiquetaTotal}</dt>
            <dd className="shrink-0 text-base font-bold tabular-nums text-jades-primary">{dinero(corte.totalPagar, corte.moneda)}</dd>
          </div>
        </dl>
      </section>
      {idVenta != null && (modalidad === 'UNICO' || modalidad === 'MENSUAL') && (actual?.error ? <p role="alert" className="text-xs text-jades-muted">No se pudieron consultar las condiciones originales. <button type="button" className="font-semibold text-jades-primary underline" onClick={() => { setHistorico(null); setIntento(n => n + 1); }}>Reintentar</button></p> : actual ? <TasasHistoricas plan={actual.plan} unico={actual.unico}/> : <p role="status" className="text-xs text-jades-muted">Consultando condiciones originales…</p>)}
      <section className="space-y-3">
        <div>
          <h4 className="text-sm font-bold text-jades-ink">Productos y servicios de la compra</h4>
          <p className="mt-1 text-xs text-jades-muted">Importes de la venta original, no del pago individual.</p>
        </div>
        <div className="rounded-xl border border-jades-line px-4 text-sm">
          {corte.detalles.length ? <>
            <ul className="divide-y divide-jades-line">
              {corte.detalles.map(detalle => <li className="flex items-center justify-between gap-3 py-3" key={detalle.idProducto}>
                <span className="min-w-0 break-words text-jades-ink">{detalle.cantidad} × {detalle.nombreProducto}</span>
                <span className="shrink-0 tabular-nums text-jades-ink">{dinero(detalle.subtotal, corte.moneda)}</span>
              </li>)}
            </ul>
            <div className="flex items-center justify-between gap-3 border-t border-jades-line py-3">
              <span className="font-semibold text-jades-ink">Monto de la compra</span>
              <strong className="shrink-0 tabular-nums text-jades-ink">{dinero(importeProductos, corte.moneda)}</strong>
            </div>
          </> : <p className="py-4 text-xs text-jades-muted">Sin detalle de productos disponible.</p>}
        </div>
      </section>
    </div>
  </ModalShell>;
}
