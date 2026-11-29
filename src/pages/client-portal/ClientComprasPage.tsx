import { SelectorFiltro } from '../../components/shared/SelectorFiltro';
import { useState } from "react";
import { Search } from "lucide-react";
import { useCuentaCliente } from "../../features/client-portal/state";
import { coincide, estadoCompra } from "../../features/client-portal/model";
import { ComprasTable } from "../../features/client-portal/ui";

interface Props {
  onVerPlan: (idVenta: number) => void;
}
export function ClientComprasPage({ onVerPlan }: Props) {
  const { cuenta } = useCuentaCliente();
  const [query, setQuery] = useState("");
  const [estado, setEstado] = useState("Todas");
  if (!cuenta) return null;
  const compras = cuenta.compras.filter(
    (c) =>
      coincide(c, query) &&
      (estado === "Todas" || estadoCompra(cuenta, c) === estado),
  ).sort((a,b) => b.fechaCompra.localeCompare(a.fechaCompra) || b.idVenta-a.idVenta);
  return (
    <div className="client-sections">
      <div className="client-heading">
        <h2>Mis compras</h2>
        <p>Detalle de tus compras realizadas a crédito.</p>
      </div>
      <section className="client-panel">
        <div className="client-filters">
          <label className="client-search">
            <Search size={17} aria-hidden="true" />
            <input
              aria-label="Buscar compra"
              placeholder="Buscar por código o fecha"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="w-full sm:w-56"><SelectorFiltro nombre="Estado de la compra" valor={estado} opciones={[["Todas", "Todos los estados"], ["Pendiente", "Pendiente"], ["En mora", "En mora"], ["Pagado", "Pagado"], ["Sin plan", "Sin plan"], ["Anulada", "Anulada"]]} onCambiar={setEstado}/></div>
        </div>
        <ComprasTable
          key={`${query}:${estado}`}
          cuenta={cuenta}
          compras={compras}
          onVerPlan={onVerPlan}
        />
      </section>
    </div>
  );
}
