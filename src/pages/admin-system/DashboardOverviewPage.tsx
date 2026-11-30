import React from 'react';
import { EstadoBadge } from '../../components/store-admin/EstadoBadge';
import type { TiendaDetalleResponse } from '../../types/tiendas';
import { Store, CircleCheck, CircleMinus, Users, ArrowRight } from 'lucide-react';

interface DashboardOverviewPageProps {
  tiendas: TiendaDetalleResponse[];
  cargando: boolean;
  error: string | null;
  onRecargar: () => void;
  onGoToStores: () => void;
}

export const DashboardOverviewPage: React.FC<DashboardOverviewPageProps> = ({
  tiendas,
  cargando,
  error,
  onRecargar,
  onGoToStores,
}) => {
  return (
    <div className="space-y-[18px]">
      {/* Título de la sección y botón Registrar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-jades-ink tracking-tight">
            Resumen de la plataforma
          </h2>
          <p className="text-xs text-jades-muted mt-1">
            Estado general de los establecimientos registrados en JADES.
          </p>
        </div>

      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error} <button type="button" onClick={onRecargar} className="underline font-semibold">Reintentar</button></p>}
      {cargando && <p role="status" className="text-xs text-jades-muted">Cargando tiendas...</p>}
      <div className="grid grid-cols-1 gap-[14px] sm:grid-cols-2 xl:grid-cols-4">
        {[
          { etiqueta: 'Tiendas registradas', valor: tiendas.length, Icono: Store, tono: 'bg-jades-soft text-jades-primary' },
          { etiqueta: 'Tiendas activas', valor: tiendas.filter(t => t.estadoTienda === 'ACTIVO').length, Icono: CircleCheck, tono: 'bg-jades-soft text-jades-primary' },
          { etiqueta: 'Tiendas inactivas', valor: tiendas.filter(t => t.estadoTienda === 'INACTIVO').length, Icono: CircleMinus, tono: 'bg-rose-50 text-rose-600' },
          { etiqueta: 'Administradores del negocio', valor: new Set(tiendas.flatMap(t => t.administradores.map(a => a.idUsuario))).size, Icono: Users, tono: 'bg-jades-warning-bg text-jades-warning' },
        ].map(({ etiqueta, valor, Icono, tono }) => (
          <div key={etiqueta} className="jades-dashboard-metric flex min-w-0 items-center gap-3 rounded-xl border border-jades-line bg-white p-4">
            <span className={'grid size-11 shrink-0 place-items-center rounded-xl ' + tono}><Icono aria-hidden="true" className="size-5" /></span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-jades-muted">{etiqueta}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-jades-ink">{cargando || error ? '—' : valor}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabla: Tiendas recientes */}
      <div className="bg-white rounded-[13px] border border-jades-line overflow-hidden">
        <div className="p-5 border-b border-jades-line">
          <h3 className="text-[15px] font-bold text-jades-ink">Últimas tiendas registradas</h3>
          <p className="text-xs text-jades-muted mt-0.5">Vista de hasta cinco establecimientos, ordenados por registro.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-jades-subtle border-b border-jades-line text-[10px] font-bold text-jades-muted uppercase tracking-wider">
              <tr>
                <th className="py-3 px-6">TIENDA</th>
                <th className="py-3 px-6">RUC</th>
                <th className="py-3 px-6">ESTADO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-jades-line text-slate-700">
              {[...tiendas].sort((a, b) => b.idTienda - a.idTienda).slice(0, 5).map(t => (
                <tr key={t.idTienda} className="hover:bg-jades-subtle transition">
                  <td className="py-4 px-6 font-semibold text-jades-ink">{t.nombreTienda}</td>
                  <td className="py-4 px-6">{t.documentoTienda}</td>
                  <td className="py-4 px-6"><EstadoBadge estado={t.estadoTienda === 'ACTIVO' ? 'Activo' : 'Inactivo'} /></td>
                </tr>
              ))}
              {!tiendas.length && <tr><td colSpan={3} className="py-8 text-center text-jades-muted">{cargando ? 'Cargando tiendas...' : error ? 'No se pudo cargar el listado.' : 'No hay tiendas registradas.'}</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="p-4 border-t border-jades-line flex justify-end">
          <button
            onClick={onGoToStores}
            className="px-4 py-2 border border-jades-line text-slate-700 hover:bg-jades-subtle text-xs font-semibold rounded-xl transition cursor-pointer"
          >
            Ver todas las tiendas <ArrowRight className="ml-1 inline size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
