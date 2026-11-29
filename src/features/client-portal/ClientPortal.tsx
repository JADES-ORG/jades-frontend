import { useEffect, useState } from "react";
import { ClientPortalLayout } from "../../layouts/ClientPortalLayout";
import type { ClientTab } from "../../layouts/ClientPortalLayout";
import { ClientDashboardPage } from "../../pages/client-portal/ClientDashboardPage";
import { ClientComprasPage } from "../../pages/client-portal/ClientComprasPage";
import { ClientPagosPage } from "../../pages/client-portal/ClientPagosPage";
import { ClientPlanPagosPage } from "../../pages/client-portal/ClientPlanPagosPage";
import { ClientPerfilPage } from "../../pages/client-portal/ClientPerfilPage";
import { ClientAyudaPage } from "../../pages/client-portal/ClientAyudaPage";
import { CuentaClienteProvider } from "./context";
import { listarTiendasCliente } from "../../api/clientes";
import { obtenerMensajeError } from "../../api/errores";
import type { LoginResponse, TiendaClienteResponse } from "../../types/finanzas";
import { useCuentaCliente } from "./state";
import { CuentaBoundary } from "./ui";

export function ClientPortal({ onLogout, usuario }: { onLogout: () => void; usuario: LoginResponse }) {
  const [resultado, setResultado] = useState<{ tiendas: TiendaClienteResponse[]; error: string } | null>(null);
  const [idTienda, setIdTienda] = useState<number | null>(null);
  const [intento, setIntento] = useState(0);
  const [perfilSinTienda, setPerfilSinTienda] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    listarTiendasCliente(controller.signal).then(tiendas => {
      if (controller.signal.aborted) return;
      setResultado({ tiendas, error: "" });
      setIdTienda((tiendas.find(tienda => tienda.cuotasPendientes > 0) ?? tiendas[0])?.idTienda ?? null);
    }).catch((causa: unknown) => {
      if (!controller.signal.aborted) setResultado({ tiendas: [], error: obtenerMensajeError(causa) });
    });
    return () => controller.abort();
  }, [intento]);

  if (resultado && !resultado.error && idTienda == null && perfilSinTienda) return <div className="client-portal min-h-screen"><main className="client-content mx-auto w-full max-w-4xl"><button className="client-button mb-4" onClick={() => setPerfilSinTienda(false)}>Volver</button><ClientPerfilPage usuario={usuario} /></main></div>;

  if (idTienda == null || !resultado) return <div className="min-h-screen bg-slate-50 p-6">
    <div className="mx-auto max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">Portal cliente</h1>
      {!resultado ? <p role="status">Cargando establecimientos…</p> : resultado.error
        ? <p role="alert" className="text-red-700">{resultado.error} <button className="font-semibold underline" onClick={() => {
          setResultado(null);
          setIntento(n => n + 1);
        }}>Reintentar</button></p>
        : <div className="space-y-3">
          <p className="text-sm text-jades-muted">Tu cuenta está lista. Comparte tu correo registrado con el administrador del negocio para que pueda vincularte y configurar tus condiciones de crédito.</p>
          <button type="button" className="rounded-lg border border-jades-line px-4 py-2 text-sm font-semibold text-jades-primary hover:bg-jades-soft" onClick={() => { setResultado(null); setIntento(n => n + 1); }}>Actualizar establecimientos</button>
        </div>}
      {resultado && !resultado.error && <button type="button" className="block text-sm font-semibold text-jades-primary" onClick={() => setPerfilSinTienda(true)}>Mi perfil</button>}
      <button className="text-sm font-semibold text-[#137b57]" onClick={onLogout}>Cerrar sesión</button>
    </div>
  </div>;

  return <CuentaClienteProvider key={idTienda} idTienda={idTienda}>
    <PortalTienda usuario={usuario} tiendas={resultado.tiendas} idTienda={idTienda} onSelectTienda={setIdTienda} onLogout={onLogout} />
  </CuentaClienteProvider>;
}

interface PortalTiendaProps {
  usuario: LoginResponse;
  tiendas: TiendaClienteResponse[];
  idTienda: number;
  onSelectTienda: (id: number) => void;
  onLogout: () => void;
}

function PortalTienda({ usuario, tiendas, idTienda, onSelectTienda, onLogout }: PortalTiendaProps) {
  const { cuenta } = useCuentaCliente();
  const [tab, setTab] = useState<ClientTab>("resumen");
  const [idVenta, setIdVenta] = useState<number | null>(null);
  const navigate = (next: ClientTab) => {
    setTab(next);
    setIdVenta(null);
    window.scrollTo({ top: 0 });
  };
  const verPlan = (id: number) => {
    setIdVenta(id);
    setTab("compras");
    window.scrollTo({ top: 0 });
  };
  return (
    <ClientPortalLayout
        tiendas={tiendas}
        idTienda={idTienda}
        onSelectTienda={onSelectTienda}
        currentTab={tab}
        onSelectTab={navigate}
        onLogout={onLogout}
        planAbierto={idVenta != null}
      >
        {tab === "perfil" ? <ClientPerfilPage usuario={usuario} documento={cuenta?.documentoCliente} /> : <CuentaBoundary>
          {idVenta != null ? (
            <ClientPlanPagosPage
              key={idVenta}
              idVenta={idVenta}
              onBackToCompras={() => navigate("compras")}
            />
          ) : tab === "resumen" ? (
            <ClientDashboardPage
              onVerPlan={verPlan}
              onVerMisCompras={() => navigate("compras")}
              onVerMisPagos={() => navigate("pagos")}
            />
          ) : tab === "compras" ? (
            <ClientComprasPage onVerPlan={verPlan} />
          ) : tab === "pagos" ? (
            <ClientPagosPage />
          ) : (
            <ClientAyudaPage onNavigate={navigate} />
          )}
        </CuentaBoundary>}
    </ClientPortalLayout>
  );
}
