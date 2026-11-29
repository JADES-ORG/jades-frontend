import { useState } from "react";
import type { ReactNode } from "react";
import { Home, ShoppingBag, Wallet, CircleHelp, ReceiptText, Store, Menu, LogOut, RefreshCw, ChevronDown } from "lucide-react";
import type { TiendaClienteResponse } from "../types/finanzas";
import { useCuentaCliente } from "../features/client-portal/state";
import "../features/client-portal/client-portal.css";

export type ClientTab = "resumen" | "compras" | "pagos" | "ayuda";
interface Props {
  currentTab: ClientTab;
  tiendas: TiendaClienteResponse[];
  idTienda: number;
  onSelectTienda: (id: number) => void;
  onSelectTab: (tab: ClientTab) => void;
  onLogout: () => void;
  children: ReactNode;
  planAbierto?: boolean;
}
const nav = [
  { tab: "resumen", label: "Mi resumen", Icono: Home },
  { tab: "compras", label: "Mis compras", Icono: ShoppingBag },
  { tab: "pagos", label: "Mis pagos", Icono: Wallet },
  { tab: "ayuda", label: "Ayuda", Icono: CircleHelp },
] as const;
export function ClientPortalLayout({ currentTab, tiendas, idTienda, onSelectTienda, onSelectTab, onLogout, children, planAbierto }: Props) {
  const { cuenta, loading, recargar } = useCuentaCliente();
  const [mobileOpen, setMobileOpen] = useState(false);
  const nombre = cuenta?.nombreCliente || "Mi cuenta";
  const iniciales = nombre.trim().split(/\s+/).slice(0, 2).map(n => n[0]).join("").toUpperCase();
  const tienda = tiendas.find(t => t.idTienda === idTienda);
  return <div className="client-portal">
    <aside className={"client-sidebar " + (mobileOpen ? "is-open" : "")}>
      <div className="client-brand"><span className="client-logo"><ReceiptText size={21} aria-hidden="true" /></span><div><h1>JADES</h1><p>Portal del cliente</p></div></div>
      <div className="client-store-picker">
        <label htmlFor="client-store">Establecimiento</label>
        <div className="client-store-select">
          <Store size={19} aria-hidden="true" />
          <select id="client-store" value={idTienda} onChange={e => { onSelectTienda(Number(e.target.value)); setMobileOpen(false); }}>
            {tiendas.map(t => <option key={t.idTienda} value={t.idTienda}>{t.nombreTienda}{t.estadoTienda === "INACTIVO" ? " · Inactiva" : ""}</option>)}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </div>
        {tiendas.length > 1 && <small>Cambia de establecimiento para consultar otra cuenta.</small>}
        {tienda?.estadoTienda === "INACTIVO" && <small>Establecimiento inactivo · consulta disponible.</small>}
      </div>
      <p className="client-menu-label">MENÚ PRINCIPAL</p>
      <nav aria-label="Menú del cliente">
        {nav.map(({tab, label, Icono}) => <button key={tab} className={currentTab === tab ? "active" : ""} aria-current={currentTab === tab ? "page" : undefined} onClick={() => { onSelectTab(tab); setMobileOpen(false); window.scrollTo({ top: 0 }); }}><Icono size={20} aria-hidden="true" />{label}</button>)}
      </nav>
      <div className="client-profile"><span className="client-avatar">{iniciales}</span><div><strong>{nombre}</strong><button onClick={onLogout}><LogOut size={13} aria-hidden="true" /> Cerrar sesión</button></div></div>
    </aside>
    <div className="client-main">
      <header className="client-topbar">
        <button className="client-mobile-menu client-button" aria-label="Abrir menú" aria-expanded={mobileOpen} onClick={() => setMobileOpen(v => !v)}><Menu size={19} aria-hidden="true" /></button>
        <div className="client-breadcrumb"><span>{tienda?.nombreTienda || "Mi cuenta"}</span><span aria-hidden="true">/</span><strong>{planAbierto ? "Detalle de compra" : nav.find(n => n.tab === currentTab)?.label}</strong></div>
        <button className="client-button client-refresh-button" disabled={loading} onClick={recargar} aria-label="Actualizar cuenta"><RefreshCw size={16} aria-hidden="true" /><span>{loading ? "Actualizando…" : "Actualizar cuenta"}</span></button>
      </header>
      <main className="client-content" id="contenido-cliente">{children}</main>
    </div>
  </div>;
}
