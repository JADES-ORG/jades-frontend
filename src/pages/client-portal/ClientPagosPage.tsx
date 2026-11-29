import { useState, Fragment } from "react";
import { Search, ChevronDown, CalendarClock, History } from "lucide-react";
import { coincideBusqueda } from "../../features/busqueda";
import { SelectorFiltro } from "../../components/shared/SelectorFiltro";
import { Paginacion } from "../../components/shared/Paginacion";
import { useCuentaCliente } from "../../features/client-portal/state";
import { codigo, dinero, estadoObligacion, fecha, pendientes } from "../../features/client-portal/model";
import { Aviso, Empty, Estado } from "../../features/client-portal/ui";

export function ClientPagosPage() {
  const { cuenta } = useCuentaCliente();
  const [tab, setTab] = useState<"pendientes" | "historial">("pendientes");
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("todos");
  const [paginaPendientes, setPaginaPendientes] = useState(1);
  const [paginaPagos, setPaginaPagos] = useState(1);
  const [detalle, setDetalle] = useState<number | null>(null);
  if (!cuenta) return null;
  const referencia = (idVenta: number, numeroCuota: number) => {
    const c = cuenta.compras.find(c => c.idVenta === idVenta);
    return (c ? codigo(c) : "Venta #"+idVenta)+" · "+(c?.modalidadPago === "UNICO" ? "Pago único" : "Cuota "+String(numeroCuota).padStart(2,"0"));
  };
  const coincide = (idVenta: number, numeroCuota: number, idPago?: number) => coincideBusqueda(busqueda, referencia(idVenta,numeroCuota), "Venta #"+idVenta, "Cuota "+numeroCuota, idPago == null ? "" : "Pago #"+idPago);
  const todas = pendientes(cuenta);
  const faltantes = todas.filter(o => coincide(o.idVenta,o.numeroCuota) && (estado === "todos" || estadoObligacion(o) === estado));
  const pagos = cuenta.pagos.filter(p => coincide(p.idVenta,p.numeroCuota,p.idPago)).sort((a,b) => b.fechaPago.localeCompare(a.fechaPago) || b.idPago-a.idPago);
  const paginaActiva = Math.min(paginaPendientes,Math.max(1,Math.ceil(faltantes.length/10)));
  const paginaHistorial = Math.min(paginaPagos,Math.max(1,Math.ceil(pagos.length/10)));
  const visibles = faltantes.slice((paginaActiva-1)*10,paginaActiva*10);
  const grupos = [
    { titulo: "Pagos vencidos", items: visibles.filter(o => estadoObligacion(o) === "En mora") },
    { titulo: "Vencen hoy", items: visibles.filter(o => estadoObligacion(o) === "Vence hoy") },
    { titulo: "Próximos vencimientos", items: visibles.filter(o => estadoObligacion(o) === "Próxima") },
  ];
  const cambiarTab = (valor: "pendientes"|"historial") => { setTab(valor); setBusqueda(""); setEstado("todos"); setDetalle(null); setPaginaPendientes(1); setPaginaPagos(1); };
  return <div className="client-sections">
    <div className="client-heading"><h2>Mis pagos</h2><p>Consulta tus obligaciones pendientes y los pagos que ya realizaste.</p></div>
    <section className="client-panel">
      <div className="client-tabs" role="group" aria-label="Vista de pagos">
        <button className={tab === "pendientes" ? "active" : ""} aria-pressed={tab === "pendientes"} onClick={() => cambiarTab("pendientes")}><CalendarClock size={18} aria-hidden="true" /> Pagos pendientes <span>{todas.length}</span></button>
        <button className={tab === "historial" ? "active" : ""} aria-pressed={tab === "historial"} onClick={() => cambiarTab("historial")}><History size={18} aria-hidden="true" /> Historial de pagos <span>{cuenta.pagos.length}</span></button>
      </div>
      <div className="client-filters">
        <label className="client-search"><Search size={17} aria-hidden="true" /><input aria-label="Buscar obligación" placeholder="Buscar crédito, venta o cuota" value={busqueda} onChange={e => { setBusqueda(e.target.value); setPaginaPendientes(1); setPaginaPagos(1); setDetalle(null); }} /></label>
        {tab === "pendientes" && <div className="w-full sm:w-56"><SelectorFiltro nombre="Estado de la obligación" valor={estado} opciones={[["todos","Todos los estados"],["En mora","En mora"],["Vence hoy","Vence hoy"],["Próxima","Próxima"]]} onCambiar={valor => { setEstado(valor); setPaginaPendientes(1); }} /></div>}
      </div>
      {tab === "pendientes" ? <>
        <div className="client-payment-note">Importes registrados. El cobro puede variar si pagas antes del vencimiento.</div>
        {!faltantes.length ? <Empty>{todas.length ? "No hay obligaciones que coincidan con el filtro." : "No tienes pagos pendientes registrados."}</Empty> : grupos.filter(g => g.items.length).map(g => <div key={g.titulo} className="client-payment-group">
          <h3>{g.titulo}</h3>
          <div className="client-table-scroll"><table className="client-table client-compact-table">
            <thead><tr><th>Obligación</th><th>Vencimiento</th><th>Amortización</th><th>Interés compensatorio</th><th>Interés moratorio</th><th>Total pendiente</th><th>Estado</th></tr></thead>
            <tbody>{g.items.map(o => <tr key={o.idCuota}><td><strong>{referencia(o.idVenta,o.numeroCuota)}</strong></td><td>{fecha(o.fechaVencimiento)}</td><td>{dinero(o.capital,o.moneda)}</td><td>{dinero(o.interesCompensatorio,o.moneda)}</td><td>{dinero(o.moraPendiente,o.moneda)}</td><td><strong>{dinero(o.importePendiente,o.moneda)}</strong></td><td><Estado>{estadoObligacion(o)}</Estado></td></tr>)}</tbody>
          </table></div>
        </div>)}
        <Paginacion total={faltantes.length} pagina={paginaActiva} onCambiar={setPaginaPendientes} etiqueta="obligaciones" />
      </> : <>
        {!pagos.length ? <Empty>{cuenta.pagos.length ? "No hay pagos que coincidan con la búsqueda." : "Todavía no hay pagos registrados."}</Empty> : <div className="client-table-scroll"><table className="client-table client-compact-table">
          <thead><tr><th>Obligación</th><th>Fecha de pago</th><th>Medio de pago</th><th>Total pagado</th><th>Detalle</th></tr></thead>
          <tbody>{pagos.slice((paginaHistorial-1)*10,paginaHistorial*10).map(p => <Fragment key={p.idPago}>
            <tr><td><strong>{referencia(p.idVenta,p.numeroCuota)}</strong><small>Pago #{p.idPago}</small></td><td>{fecha(p.fechaPago)}{p.horaPagoEfectivo && <small>{p.horaPagoEfectivo}</small>}</td><td>{p.medioPago}</td><td><strong>{dinero(p.totalExigible,p.moneda)}</strong></td><td><button className="client-button" aria-expanded={detalle === p.idPago} onClick={() => setDetalle(d => d === p.idPago ? null : p.idPago)}>{detalle === p.idPago ? "Ocultar" : "Ver detalle"} <ChevronDown size={15} aria-hidden="true" /></button></td></tr>
            {detalle === p.idPago && <tr className="client-payment-detail"><td colSpan={5}><dl>{[["Amortización",dinero(p.capitalPagado,p.moneda)],["Interés compensatorio",dinero(p.interesPagado,p.moneda)],["Interés moratorio",dinero(p.moraPagada,p.moneda)],["Total pagado",dinero(p.totalExigible,p.moneda)],["Días de atraso",String(p.diasAtraso)],["Estado",p.estado]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              {p.detalles?.length > 0 && <div className="client-paid-products"><strong>Productos y servicios de la compra</strong>{p.detalles.map((item,i) => <div key={item.idProducto+"-"+i}><span>{item.cantidad} × {item.nombreProducto}</span><span>{dinero(item.subtotal,p.moneda)}</span></div>)}</div>}
            </td></tr>}
          </Fragment>)}</tbody>
        </table></div>}
        <Paginacion total={pagos.length} pagina={paginaHistorial} onCambiar={p => { setPaginaPagos(p); setDetalle(null); }} etiqueta="pagos" />
      </>}
    </section>
    <Aviso>Esta es una vista de consulta. Los pagos se registran directamente en el establecimiento.</Aviso>
  </div>;
}
