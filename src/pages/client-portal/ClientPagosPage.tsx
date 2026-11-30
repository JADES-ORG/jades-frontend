import { useState, Fragment } from "react";
import { Search, ChevronDown, CalendarClock, History, AlertCircle } from "lucide-react";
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
  const [grupo, setGrupo] = useState<"vencidos" | "por-vencer" | null>(null);
  const [estado, setEstado] = useState("todos");
  const [paginaVencidos, setPaginaVencidos] = useState(1);
  const [paginaPorVencer, setPaginaPorVencer] = useState(1);
  const reiniciarPaginasPendientes = () => { setPaginaVencidos(1); setPaginaPorVencer(1); };
  const [paginaPagos, setPaginaPagos] = useState(1);
  const [detalle, setDetalle] = useState<number | null>(null);
  if (!cuenta) return null;
  const referencia = (idVenta: number, numeroCuota: number) => {
    const c = cuenta.compras.find(c => c.idVenta === idVenta);
    return (c ? codigo(c) : "Venta #"+idVenta)+" · "+(c?.modalidadPago === "UNICO" ? "Pago único" : "Cuota "+String(numeroCuota).padStart(2,"0"));
  };
  const coincide = (idVenta: number, numeroCuota: number, idPago?: number) => coincideBusqueda(busqueda, referencia(idVenta,numeroCuota), "Venta #"+idVenta, "Cuota "+numeroCuota, idPago == null ? "" : "Pago #"+idPago);
  const todas = pendientes(cuenta);
  const faltantes = todas.filter(o => coincide(o.idVenta,o.numeroCuota));
  const pagos = cuenta.pagos.filter(p => coincide(p.idVenta,p.numeroCuota,p.idPago)).sort((a,b) => b.fechaPago.localeCompare(a.fechaPago) || b.idPago-a.idPago);
  const vencidos = faltantes.filter(o => estadoObligacion(o) === "En mora");
  const futuros = faltantes.filter(o => estadoObligacion(o) !== "En mora");
  const porVencer = futuros.filter(o => estado === "todos" || estadoObligacion(o) === estado);
  const grupoActual = grupo ?? (todas.some(o => estadoObligacion(o) === "En mora") ? "vencidos" : "por-vencer");
  const paginaHistorial = Math.min(paginaPagos,Math.max(1,Math.ceil(pagos.length/10)));
  const grupos = [
    { clave: "vencidos" as const, titulo: "Pagos vencidos", items: vencidos, total: vencidos.length, pagina: Math.min(paginaVencidos, Math.max(1, Math.ceil(vencidos.length/10))), cambiar: setPaginaVencidos, Icono: AlertCircle, vacio: "No hay pagos vencidos para esta consulta." },
    { clave: "por-vencer" as const, titulo: "Próximos vencimientos", items: porVencer, total: futuros.length, pagina: Math.min(paginaPorVencer, Math.max(1, Math.ceil(porVencer.length/10))), cambiar: setPaginaPorVencer, Icono: CalendarClock, vacio: "No hay próximos vencimientos para esta consulta." },
  ];
  const activo = grupos.find(g => g.clave === grupoActual) ?? grupos[0];
  const cambiarTab = (valor: "pendientes"|"historial") => { if (valor === tab) return; setTab(valor); setBusqueda(""); setEstado("todos"); setGrupo(null); setDetalle(null); reiniciarPaginasPendientes(); setPaginaPagos(1); };
  return <div className="client-sections">
    <div className="client-heading"><h2>Mis pagos</h2><p>Consulta tus obligaciones pendientes y los pagos que ya realizaste.</p></div>
    <section className="client-panel">
      <div className="client-tabs" role="group" aria-label="Vista de pagos">
        <button className={tab === "pendientes" ? "active" : ""} aria-pressed={tab === "pendientes"} onClick={() => cambiarTab("pendientes")}><CalendarClock size={18} aria-hidden="true" /> Pagos pendientes <span>{todas.length}</span></button>
        <button className={tab === "historial" ? "active" : ""} aria-pressed={tab === "historial"} onClick={() => cambiarTab("historial")}><History size={18} aria-hidden="true" /> Historial de pagos <span>{cuenta.pagos.length}</span></button>
      </div>
      {tab === "pendientes" && <div className="client-payment-switch" role="group" aria-label="Tipo de vencimiento">
        {grupos.map(({clave,titulo,total,Icono}) => <button type="button" key={clave} aria-pressed={grupoActual === clave} className={grupoActual === clave ? "active" : ""} onClick={() => setGrupo(clave)}>
          <Icono size={18} aria-hidden="true" /><span>{titulo}</span><strong>{total}</strong>
        </button>)}
      </div>}
      <div className="client-filters">
        <label className="client-search"><Search size={17} aria-hidden="true" /><input aria-label="Buscar obligación" placeholder="Buscar crédito, venta o cuota" value={busqueda} onChange={e => { setBusqueda(e.target.value); reiniciarPaginasPendientes(); setPaginaPagos(1); setDetalle(null); }} /></label>
        {tab === "pendientes" && grupoActual === "por-vencer" && <div className="w-full sm:w-56"><SelectorFiltro nombre="Estado de la obligación" valor={estado} opciones={[["todos","Todos los estados"],["Vence hoy","Vence hoy"],["Pendiente","Pendiente"]]} onCambiar={valor => { setEstado(valor); setPaginaPorVencer(1); }} /></div>}
      </div>
      {tab === "pendientes" ? <>
        <div className="client-payment-note">Importes registrados. El cobro puede variar si pagas antes del vencimiento.</div>
        {!activo.items.length ? <Empty>{!todas.length ? "No tienes pagos pendientes registrados." : activo.vacio}</Empty> : <>
        <div className="client-table-scroll"><table className="client-table client-compact-table client-obligations-table">
          <thead><tr><th>Obligación</th><th>Vencimiento</th><th>Amortización</th><th>Interés compensatorio</th><th>Interés moratorio</th><th>Total pendiente</th><th>Estado</th></tr></thead>
          <tbody>{activo.items.slice((activo.pagina-1)*10,activo.pagina*10).map(o => <tr key={o.idCuota}><td><strong>{referencia(o.idVenta,o.numeroCuota)}</strong></td><td>{fecha(o.fechaVencimiento)}</td><td>{dinero(o.capital,o.moneda)}</td><td>{dinero(o.interesCompensatorio,o.moneda)}</td><td>{dinero(o.moraPendiente,o.moneda)}</td><td><strong>{dinero(o.importePendiente,o.moneda)}</strong></td><td><Estado>{estadoObligacion(o)}</Estado></td></tr>)}</tbody>
        </table></div>
        <Paginacion total={activo.items.length} pagina={activo.pagina} onCambiar={activo.cambiar} etiqueta={activo.clave === "vencidos" ? "pagos vencidos" : "pagos por vencer"} />
        </>}
      </> : <>
        {!pagos.length ? <Empty>{cuenta.pagos.length ? "No hay pagos que coincidan con la búsqueda." : "Todavía no hay pagos registrados."}</Empty> : <div className="client-table-scroll"><table className="client-table client-compact-table">
          <thead><tr><th>Obligación</th><th>Fecha de pago</th><th>Medio de pago</th><th>Total pagado</th><th>Detalle</th></tr></thead>
          <tbody>{pagos.slice((paginaHistorial-1)*10,paginaHistorial*10).map(p => <Fragment key={p.idPago}>
            <tr><td><strong>{referencia(p.idVenta,p.numeroCuota)}</strong><small>Pago #{p.idPago}</small></td><td>{fecha(p.fechaPago)}{p.horaPagoEfectivo && <small>{p.horaPagoEfectivo}</small>}</td><td>{p.medioPago}</td><td><strong>{dinero(p.totalExigible,p.moneda)}</strong></td><td><button className="client-button" aria-expanded={detalle === p.idPago} onClick={() => setDetalle(d => d === p.idPago ? null : p.idPago)}>{detalle === p.idPago ? "Ocultar" : "Ver detalle"} <ChevronDown size={15} aria-hidden="true" className={detalle === p.idPago ? "rotate-180" : ""} /></button></td></tr>
            {detalle === p.idPago && <tr className="client-payment-detail"><td colSpan={5}><dl>{[["Amortización",dinero(p.capitalPagado,p.moneda)],["Interés compensatorio",dinero(p.interesPagado,p.moneda)],["Interés moratorio",dinero(p.moraPagada,p.moneda)],["Total pagado",dinero(p.totalExigible,p.moneda)],["Días de atraso",String(p.diasAtraso)],["Estado",p.estado]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              {p.detalles?.length > 0 && <div className="client-paid-products"><strong>Productos y servicios de la compra</strong>{p.detalles.map((item,i) => <div key={item.idProducto+"-"+i}><span>{item.cantidad} × {item.nombreProducto} <small className="client-unit-price">· {dinero(item.precioUnitario,p.moneda)} c/u</small></span><span>{dinero(item.subtotal,p.moneda)}</span></div>)}</div>}
            </td></tr>}
          </Fragment>)}</tbody>
        </table></div>}
        <Paginacion total={pagos.length} pagina={paginaHistorial} onCambiar={p => { setPaginaPagos(p); setDetalle(null); }} etiqueta="pagos" />
      </>}
    </section>
    <Aviso>Esta es una vista de consulta. Los pagos se registran directamente en el establecimiento.</Aviso>
  </div>;
}
