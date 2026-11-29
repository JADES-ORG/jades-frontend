import { useState } from "react";
import { SelectorFiltro } from "../components/shared/SelectorFiltro";
import type { ReactNode } from "react";
import { Home, ShoppingBag, Wallet, CircleHelp, ReceiptText, Menu, LogOut, UserRound } from "lucide-react";
import type { TiendaClienteResponse } from "../types/finanzas";
import { useCuentaCliente } from "../features/client-portal/state";
import "../features/client-portal/client-portal.css";

export type ClientTab = "resumen" | "compras" | "pagos" | "ayuda" | "perfil";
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
  const { cuenta } = useCuentaCliente();
  const [mobileOpen, setMobileOpen] = useState(false);
  const nombre = cuenta?.nombreCliente || "Mi cuenta";
  const iniciales = nombre.trim().split(/\s+/).slice(0, 2).map(n => n[0]).join("").toUpperCase();
  const tienda = tiendas.find(t => t.idTienda === idTienda);
  return <div className="client-portal">
    <aside className={"client-sidebar " + (mobileOpen ? "is-open" : "")}>
      <div className="client-brand"><span className="client-logo"><ReceiptText size={21} aria-hidden="true" /></span><div><h1>JADES</h1><p>Portal del cliente</p></div></div>
      <div className="client-store-picker">
        <span className="client-store-label">Establecimiento</span>
        <div className="client-store-filter">
          <SelectorFiltro nombre="Establecimiento" valor={String(idTienda)} opciones={tiendas.map(t => [String(t.idTienda), t.nombreTienda + (t.estadoTienda === "INACTIVO" ? " · Inactiva" : "")] as const)} onCambiar={valor => { onSelectTienda(Number(valor)); setMobileOpen(false); }} />
        </div>
        {tiendas.length > 1 && <small>Cambia de establecimiento para consultar otra cuenta.</small>}
        {tienda?.estadoTienda === "INACTIVO" && <small>Establecimiento inactivo · consulta disponible.</small>}
      </div>
      <p className="client-menu-label">MENÚ PRINCIPAL</p>
      <nav aria-label="Menú del cliente">
        {nav.map(({tab, label, Icono}) => <button key={tab} className={currentTab === tab ? "active" : ""} aria-current={currentTab === tab ? "page" : undefined} onClick={() => { onSelectTab(tab); setMobileOpen(false); window.scrollTo({ top: 0 }); }}><Icono size={20} aria-hidden="true" />{label}</button>)}
      </nav>
      <p className="client-menu-label client-account-label">MI CUENTA</p>
      <nav aria-label="Mi cuenta"><button type="button" className={currentTab === "perfil" ? "active" : ""} aria-current={currentTab === "perfil" ? "page" : undefined} onClick={() => { onSelectTab("perfil"); setMobileOpen(false); }}><UserRound size={20} aria-hidden="true" />Mi perfil</button></nav>
      <div className="client-profile"><span className="client-avatar">{iniciales}</span><div><strong>{nombre}</strong><button onClick={onLogout}><LogOut size={13} aria-hidden="true" /> Cerrar sesión</button></div></div>
    </aside>
    <div className="client-main">
      <header className="client-topbar">
        <button className="client-mobile-menu client-button" aria-label="Abrir menú" aria-expanded={mobileOpen} onClick={() => setMobileOpen(v => !v)}><Menu size={19} aria-hidden="true" /></button>
        <div className="client-breadcrumb"><span>{currentTab === "perfil" ? "Mi cuenta" : tienda?.nombreTienda || "Mi cuenta"}</span><span aria-hidden="true">/</span><strong>{planAbierto ? "Detalle de compra" : currentTab === "perfil" ? "Mi perfil" : nav.find(n => n.tab === currentTab)?.label}</strong></div>
      </header>
      <main className="client-content" id="contenido-cliente">{children}</main>
    </div>
  </div>;
}
