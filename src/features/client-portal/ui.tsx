import type { ReactNode } from "react";
import { useState } from "react";
import { Paginacion } from "../../components/shared/Paginacion";
import { useCuentaCliente } from "./state";
import {
  codigo,
  cuotasDe,
  dinero,
  estadoCompra,
  fecha,
} from "./model";
import type { CompraCuentaCorriente, CuentaCorrienteResponse } from "../../types/finanzas";

export function FigmaIcon({
  frame = "14-2",
  name,
  className = "",
}: {
  frame?: string;
  name: string;
  className?: string;
}) {
  return (
    <img
      src={`/client-icons/${frame}-${name}.svg`}
      alt=""
      className={`client-icon ${className}`}
    />
  );
}
export function Aviso({
  children,
  pagos = false,
}: {
  children: ReactNode;
  pagos?: boolean;
}) {
  return (
    <div className="client-notice">
      {pagos ? (
        <span className="client-info-symbol">
          <FigmaIcon frame="14-601" name="imgEllipse" />
          <span>i</span>
        </span>
      ) : (
        <FigmaIcon name="imgIconoInfo" />
      )}
      <span>{children}</span>
    </div>
  );
}
export function Estado({
  children,
  pagos = false,
}: {
  children: string;
  pagos?: boolean;
}) {
  const tone =
    ["Pagado", "Activo", "Activa"].includes(children)
      ? "success"
      : children === "En mora"
        ? "danger"
        : ["Pendiente", "Vence hoy", "Sin plan"].includes(children)
          ? "warning"
          : children === "Próxima"
            ? "blue"
            : children === "Programada"
              ? "purple"
              : "neutral";
  return (
    <span className={`client-status ${tone}`}>
      {pagos && ["Vence hoy", "Próxima", "Programada"].includes(children) ? (
        <FigmaIcon
          frame="14-601"
          name={
            children === "Vence hoy"
              ? "imgEllipse1"
              : children === "Próxima"
                ? "imgEllipse2"
                : "imgEllipse3"
          }
        />
      ) : (
        <span aria-hidden="true">•</span>
      )}{" "}
      {children}
    </span>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="client-empty">{children}</div>;
}
export function CuentaBoundary({ children }: { children: ReactNode }) {
  const { loading, error, recargar } = useCuentaCliente();
  if (loading)
    return (
      <div className="client-panel client-empty" role="status">
        <span className="client-spinner" />
        Cargando tu cuenta…
      </div>
    );
  if (error)
    return (
      <div className="client-panel client-empty" role="alert">
        <h2>No pudimos cargar tu cuenta</h2>
        <p>{error}</p>
        <button className="client-button primary" onClick={recargar}>
          Volver a intentar
        </button>
      </div>
    );
  return children;
}
export function ComprasTable({ cuenta, compras, onVerPlan }: {
  cuenta: CuentaCorrienteResponse;
  compras: CompraCuentaCorriente[];
  onVerPlan: (id: number) => void;
}) {
  const [page, setPage] = useState(1);
  const size = 10;
  const current = Math.min(page, Math.max(1, Math.ceil(compras.length / size)));
  return <>
    {!compras.length ? <Empty>No hay compras que coincidan con esta consulta.</Empty> : <div className="client-table-scroll"><table className="client-table client-compact-table">
      <thead><tr><th>Compra</th><th>Modalidad</th><th>Monto de compra</th><th>Importe pendiente registrado</th><th>Estado</th><th>Acción</th></tr></thead>
      <tbody>{compras.slice((current-1)*size,current*size).map(c => {
        const cuotas = cuotasDe(cuenta,c.idVenta);
        const estado = estadoCompra(cuenta,c);
        const saldo = estado === "Anulada" || estado === "Pagado" ? 0 : cuotas.length ? cuotas.filter(o => o.importePendiente > 0).reduce((s,o) => s+o.importePendiente,0) : null;
        return <tr key={c.idVenta}>
          <td><strong>{codigo(c)}</strong><small>{fecha(c.fechaCompra)}</small></td>
          <td>{c.modalidadPago === "MENSUAL" ? c.numeroCuotas+" "+(c.numeroCuotas === 1 ? "cuota" : "cuotas") : c.modalidadPago === "UNICO" ? "Pago único" : c.modalidadPago}</td>
          <td>{dinero(c.total,c.moneda)}</td><td>{saldo == null ? "Por confirmar" : dinero(saldo,c.moneda)}</td><td><Estado>{estado}</Estado></td>
          <td><button className="client-button" onClick={() => onVerPlan(c.idVenta)} aria-label={"Ver detalle de "+codigo(c)}>Ver detalle</button></td>
        </tr>;
      })}</tbody>
    </table></div>}
    <Paginacion total={compras.length} pagina={current} onCambiar={setPage} etiqueta="compras" />
  </>;
}
