import { ArrowRight, Wallet, CreditCard, CalendarClock, CalendarRange, ShoppingBag } from "lucide-react";
import { etiquetaMoneda, etiquetaPeriodo, etiquetaTipoTasa, horaCorta, porcentajeTasa } from "../../features/clientes/model";
import { useCuentaCliente } from "../../features/client-portal/state";
import { capitalPorMoneda, dinero, estadoObligacion, estadoCompra, fecha, pendientes, codigo } from "../../features/client-portal/model";
import { Aviso, Empty, Estado } from "../../features/client-portal/ui";

interface Props {
  onVerPlan: (idVenta: number) => void;
  onVerMisCompras: () => void;
  onVerMisPagos: () => void;
}
export function ClientDashboardPage({ onVerPlan, onVerMisCompras, onVerMisPagos }: Props) {
  const { cuenta } = useCuentaCliente();
  if (!cuenta) return null;
  const condicion = cuenta.condicionCrediticia;
  const obligaciones = pendientes(cuenta);
  const vencidas = obligaciones.filter(o => estadoObligacion(o) === "En mora");
  const siguiente = obligaciones[0];
  const capitales = capitalPorMoneda(cuenta);
  const deuda = new Map<string, number>();
  obligaciones.forEach(o => deuda.set(o.moneda, (deuda.get(o.moneda) ?? 0) + o.importePendiente));
  const sinPlan = cuenta.compras.some(c => estadoCompra(cuenta, c) === "Sin plan");
  const recientes = [...cuenta.compras].sort((a,b) => b.fechaCompra.localeCompare(a.fechaCompra) || b.idVenta-a.idVenta).slice(0, 3);
  const utilizado = condicion && condicion.limiteCredito > 0 ? condicion.creditoUtilizado / condicion.limiteCredito * 100 : null;
  return <div className="client-sections">
    <div className="client-heading"><h2>Hola, {cuenta.nombreCliente.trim().split(/\s+/)[0]}</h2><p>Consulta el estado de tu cuenta de crédito.</p></div>
    <section className="client-overview-grid" aria-label="Resumen de tu cuenta">
      <div className="client-debt-card">
        <div className="client-metric-heading"><span>Deuda pendiente registrada</span><Wallet size={23} aria-hidden="true" /></div>
        {deuda.size ? [...deuda].map(([moneda, monto]) => <h3 key={moneda}>{dinero(monto, moneda)}</h3>) : <h3>{sinPlan ? "Por confirmar" : "Sin pagos pendientes"}</h3>}
        <div className="client-debt-breakdown"><span>Capital pendiente</span><div>{capitales.length ? capitales.map(([moneda,monto]) => <strong key={moneda}>{monto == null ? "Por confirmar ("+moneda+")" : dinero(monto,moneda)}</strong>) : "—"}</div></div>
        <small>Incluye los importes de obligaciones pendientes registrados; no es una liquidación anticipada.</small>
      </div>
      <div className="client-stat client-overview-card">
        <span className="client-stat-icon"><CreditCard size={21} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1"><p>Crédito disponible</p><h3>{condicion ? dinero(condicion.creditoDisponible, condicion.monedaCredito) : "Sin condiciones"}</h3>
          {condicion && <><small>Límite: {dinero(condicion.limiteCredito, condicion.monedaCredito)}</small>
          {utilizado != null && <><div className="client-credit-track" role="progressbar" aria-label="Crédito utilizado" aria-valuenow={Math.min(100,Math.max(0,utilizado))}><span style={{width: Math.min(100,Math.max(0,utilizado))+"%"}} /></div><small>{utilizado.toFixed(1)}% utilizado</small></>}</>}
        </div>
      </div>
      <div className="client-stat client-overview-card">
        <span className={"client-stat-icon " + (vencidas.length ? "client-alert-icon" : "")}><CalendarClock size={21} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1"><p>{vencidas.length ? "Obligación vencida más antigua" : "Próximo pago"}</p><h3>{siguiente ? dinero(siguiente.importePendiente,siguiente.moneda) : "Sin pagos pendientes"}</h3>
          {siguiente && <div className="client-inline-meta"><Estado>{estadoObligacion(siguiente)}</Estado><small>{fecha(siguiente.fechaVencimiento)}</small></div>}
          {vencidas.length > 0 && <small>{vencidas.length} obligaciones vencidas</small>}
          <button className="client-link" onClick={onVerMisPagos}>Consultar mis pagos <ArrowRight size={15} aria-hidden="true" /></button>
        </div>
      </div>
    </section>
    {sinPlan && <Aviso>Algunas compras no tienen un plan registrado. Consulta con el establecimiento para confirmar su saldo.</Aviso>}
    {condicion && <section className="client-panel client-detail client-conditions">
      <div className="client-section-title"><CalendarRange size={21} aria-hidden="true" /><h3>Condiciones vigentes de mi crédito</h3></div>
      <div className="client-condition-groups">
        {[
          { titulo: "Calendario y plazo", datos: [
            ["Día de corte", "Día "+condicion.diaCorte],
            ["Hora de corte", horaCorta(condicion.horaCorte)],
            ["Día de pago", "Día "+condicion.diaPago],
            ["Plazo máximo", condicion.plazoMaximo+" meses"],
            ["Moneda del crédito", etiquetaMoneda(condicion.monedaCredito)],
          ] },
          { titulo: "Interés compensatorio", datos: [
            ["Tasa pactada", porcentajeTasa(condicion.tasaInteres)],
            ["Tipo de tasa", etiquetaTipoTasa(condicion.tipoTasa)],
            ["Periodo", etiquetaPeriodo(condicion.periodoTasa)],
            ["Capitalización", condicion.tipoTasa === "NOMINAL" ? etiquetaPeriodo(condicion.capitalizacionTasa) : "No aplica"],
          ] },
          { titulo: "Interés moratorio", datos: [
            ["Tasa pactada", porcentajeTasa(condicion.tasaMoratoria)],
            ["Tipo de tasa", etiquetaTipoTasa(condicion.tipoTasaMora)],
            ["Periodo", etiquetaPeriodo(condicion.periodoTasaMora)],
            ["Capitalización", condicion.tipoTasaMora === "NOMINAL" ? etiquetaPeriodo(condicion.capitalizacionMora) : "No aplica"],
          ] },
        ].map(({titulo, datos}) => <div className="client-condition-group" key={titulo}>
          <h4>{titulo}</h4>
          <dl>{datos.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </div>)}
      </div>
      <p className="client-condition-note">Las condiciones aplicadas a compras anteriores pueden ser distintas.</p>
    </section>}
    <section className="client-panel">
      <div className="client-panel-heading client-between"><div><h3>Últimas compras</h3><p>Hasta tres operaciones recientes</p></div><button className="client-link" onClick={onVerMisCompras}>Ver todas <ArrowRight size={16} aria-hidden="true" /></button></div>
      {recientes.length ? recientes.map(c => <button key={c.idVenta} className="client-recent-row" onClick={() => onVerPlan(c.idVenta)}>
        <span className="client-stat-icon"><ShoppingBag size={19} aria-hidden="true" /></span><span className="client-recent-main"><strong>{codigo(c)}</strong><small>{fecha(c.fechaCompra)}</small></span><span className="client-recent-amount"><strong>{dinero(c.total,c.moneda)}</strong><Estado>{estadoCompra(cuenta,c)}</Estado></span><ArrowRight size={17} aria-hidden="true" />
      </button>) : <Empty>Aún no tienes compras registradas.</Empty>}
    </section>
  </div>;
}
