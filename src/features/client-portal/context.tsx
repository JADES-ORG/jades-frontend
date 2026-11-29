import { useEffect, useState, useCallback } from "react";
import type { ReactNode } from "react";
import { isAxiosError } from "axios";
import { consultarMiCuenta } from "../../api/clientes";
import { obtenerMensajeError } from "../../api/errores";
import type { CuentaCorrienteResponse } from "../../types/finanzas";
import { CuentaClienteContext as Context } from "./state";

export function CuentaClienteProvider({ idTienda, children }: { idTienda: number; children: ReactNode }) {
  const [cuenta, setCuenta] = useState<CuentaCorrienteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const recargar = useCallback(() => {
    setLoading(true);
    setError(null);
    setRevision(n => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let consultando = false;
    async function actualizar() {
      if (consultando || controller.signal.aborted) return;
      consultando = true;
      try {
        const data = await consultarMiCuenta(idTienda, controller.signal);
        if (controller.signal.aborted) return;
        if (data.idTienda !== idTienda) {
          setCuenta(null);
          throw new Error("La cuenta recibida no corresponde al establecimiento seleccionado.");
        }
        setCuenta(anterior => anterior && JSON.stringify(anterior) === JSON.stringify(data) ? anterior : data);
        setError(null);
      } catch (causa) {
        if (controller.signal.aborted) return;
        const status = isAxiosError(causa) ? causa.response?.status : undefined;
        if (status === 401 || status === 403 || status === 404) setCuenta(null);
        setError(obtenerMensajeError(causa));
      } finally {
        consultando = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    function actualizarVisible() {
      if (document.visibilityState === "visible") void actualizar();
    }

    void actualizar();
    const intervalo = window.setInterval(actualizarVisible, 60000);
    window.addEventListener("focus", actualizarVisible);
    document.addEventListener("visibilitychange", actualizarVisible);
    window.addEventListener("online", actualizarVisible);
    return () => {
      controller.abort();
      window.clearInterval(intervalo);
      window.removeEventListener("focus", actualizarVisible);
      document.removeEventListener("visibilitychange", actualizarVisible);
      window.removeEventListener("online", actualizarVisible);
    };
  }, [idTienda, revision]);

  return <Context.Provider value={{ cuenta, loading, error, recargar }}>{children}</Context.Provider>;
}
