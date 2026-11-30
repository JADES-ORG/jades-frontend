import { useEffect, useState } from "react";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import type { CronogramaResponse, PagoUnicoResponse } from "../../types/finanzas";
import { consultarCronograma, consultarMiCorte, consultarPagoUnico } from "../../api/finanzas";
import { obtenerMensajeError } from "../../api/errores";
import { useCuentaCliente } from "../../features/client-portal/state";
import {
  capitalCompra,
  codigo,
  dinero,
  fecha,
  porcentaje,
  cuotasDe,
  estadoCompra,
} from "../../features/client-portal/model";
import type { DetalleVentaResponse } from "../../types/ventas";
import { Aviso, Empty, FigmaIcon, Estado } from "../../features/client-portal/ui";
import { TasasHistoricas } from "../../components/store-admin/TasasHistoricas";

interface Props {
  idVenta: number;
  onBackToCompras: () => void;
}
export function ClientPlanPagosPage({ idVenta, onBackToCompras }: Props) {
  const { cuenta } = useCuentaCliente();
  const compra = cuenta?.compras.find((c) => c.idVenta === idVenta);
  const unico = compra?.modalidadPago === "UNICO";
  const [plan, setPlan] = useState<CronogramaResponse | null>(null);
  const [pagoUnico, setPagoUnico] = useState<PagoUnicoResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [detalle, setDetalle] = useState<{ clave: string; productos: DetalleVentaResponse[]; error?: string } | null>(null);
  const fechaCorte = unico ? pagoUnico?.fechaCorteAsignada : plan?.fechaCorte;
  const ciclo = fechaCorte?.slice(0, 7);
  const idTienda = cuenta?.idTienda;
  const productosPagados = cuenta?.pagos.find(pago => pago.idVenta === idVenta && pago.detalles?.length)?.detalles;
  const claveDetalle = `${idTienda}|${idVenta}|${ciclo}`;
  const detalleActual = detalle?.clave === claveDetalle ? detalle : null;
  const productos = productosPagados ?? detalleActual?.productos;

  useEffect(() => {
    if (!ciclo || !idTienda || productosPagados) return;
    const controller = new AbortController();
    consultarMiCorte(idTienda, ciclo, controller.signal).then(corte => {
      if (controller.signal.aborted) return;
      if (corte.idTienda !== idTienda) throw new Error('El corte recibido no corresponde al establecimiento seleccionado.');
      const compra = corte.compras.find(compraCorte => compraCorte.idVenta === idVenta);
      setDetalle({ clave: claveDetalle, productos: compra?.detalles ?? [] });
    }).catch((causa: unknown) => {
      if (!controller.signal.aborted) setDetalle({ clave: claveDetalle, productos: [], error: obtenerMensajeError(causa) });
    });
    return () => controller.abort();
  }, [idTienda, idVenta, ciclo, claveDetalle, productosPagados]);

  useEffect(() => {
    const controller = new AbortController();
    if (!compra) return () => controller.abort();
    const request = unico
      ? consultarPagoUnico(idVenta, controller.signal).then((data) => {
          if (!controller.signal.aborted) setPagoUnico(data);
        })
      : consultarCronograma(idVenta, controller.signal).then((data) => {
          if (!controller.signal.aborted) setPlan(data);
        });
    request
      .catch((e) => {
        if (!controller.signal.aborted) setError(obtenerMensajeError(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [idVenta, unico, compra, revision]);
  if (!compra || !cuenta)
    return (
      <Empty>
        Esta compra no pertenece a tu cuenta.
        <button className="client-button" onClick={onBackToCompras}>
          Volver a mis compras
        </button>
      </Empty>
    );
  return (
    <div className="client-sections">
      <button className="client-link self-start" onClick={onBackToCompras}><ArrowLeft size={17} aria-hidden="true" /> Volver a mis compras</button>
      <div className="client-heading">
        <h2>Detalle de compra</h2>
        <p>
          {codigo(compra)} · {fecha(compra.fechaCompra)} · {unico ? "Pago único" : "Pago en cuotas"}
        </p>
      </div>
      <section className="client-panel client-detail"><dl>
        <div><dt>Monto original de compra</dt><dd>{dinero(compra.total,compra.moneda)}</dd></div>
        <div><dt>Importe pendiente registrado</dt><dd>{estadoCompra(cuenta,compra) === "Pagado" || estadoCompra(cuenta,compra) === "Anulada" ? dinero(0,compra.moneda) : cuotasDe(cuenta,idVenta).length ? dinero(cuotasDe(cuenta,idVenta).filter(o => o.importePendiente > 0).reduce((s,o) => s+o.importePendiente,0),compra.moneda) : "Por confirmar"}</dd></div>
        <div><dt>Estado de la compra</dt><dd><Estado>{estadoCompra(cuenta,compra)}</Estado></dd></div>
      </dl></section>
      {!loading && !error && <section className="client-panel client-detail">
        <div className="client-section-title"><ShoppingBag size={21} aria-hidden="true" /><h3>Productos y servicios adquiridos</h3></div>
        {detalleActual?.error && !productosPagados ? <p role="alert">{detalleActual.error}</p>
          : productos?.length ? <ul className="divide-y divide-jades-line">
            {productos.map(producto => <li className="flex flex-wrap justify-between gap-3 py-3 text-sm tabular-nums" key={producto.idProducto}>
              <span>{producto.cantidad} × {producto.nombreProducto} <small className="client-unit-price">· {dinero(producto.precioUnitario, compra.moneda)} c/u</small></span><strong>{dinero(producto.subtotal, compra.moneda)}</strong>
            </li>)}
          </ul> : <p>{ciclo && !detalleActual ? 'Consultando detalle…' : 'Esta compra no tiene un detalle disponible en el corte.'}</p>}
      </section>}
      {loading ? (
        <div className="client-panel client-empty" role="status">
          <span className="client-spinner" />
          Cargando el detalle de tu compra…
        </div>
      ) : error ? (
        <div className="client-panel client-empty" role="alert">
          <p>{error}</p>
          <button
            className="client-button"
            onClick={() => {
              setLoading(true);
              setError(null);
              setRevision((n) => n + 1);
            }}
          >
            Volver a intentar
          </button>
        </div>
      ) : plan ? (
        <>
          <div className="client-stat-grid">
            <div className="client-stat">
              <span className="client-stat-icon">
                <FigmaIcon frame="14-277" name="imgIconoReceipt1" />
              </span>
              <div>
                <p>Monto financiado</p>
                <h3>{dinero(plan.capitalCapitalizado, plan.moneda)}</h3>
                <small>
                  Gracia capitalizada {dinero(plan.interesGracia, plan.moneda)}
                </small>
              </div>
            </div>
            <div className="client-stat">
              <span className="client-stat-icon">
                <FigmaIcon frame="14-277" name="imgIconoWallet1" />
              </span>
              <div>
                <p>Total de cuotas</p>
                <h3>{dinero(plan.totalFinanciamiento, plan.moneda)}</h3>
                <small>{plan.numeroCuotas} cuotas · método francés</small>
              </div>
            </div>
            <div className="client-stat">
              <span className="client-stat-icon">
                <FigmaIcon frame="14-277" name="imgIconoCalendar" />
              </span>
              <div>
                <p>Saldo de capital</p>
                <h3>{dinero(capitalCompra(cuenta, compra), compra.moneda)}</h3>
                <small>
                  {plan.fechaFinGracia
                    ? `Fin de gracia: ${fecha(plan.fechaFinGracia)}`
                    : "Según obligaciones registradas"}
                </small>
              </div>
            </div>
          </div>
          <section className="client-panel client-detail">
            <h3>Condiciones del financiamiento</h3>
            <dl>{[
              ["Capital original", dinero(plan.capitalVenta,plan.moneda)],
              ["Fecha de corte", fecha(plan.fechaCorte)],
              ["Fin de gracia", fecha(plan.fechaFinGracia)],
              ["Interés de gracia", dinero(plan.interesGracia,plan.moneda)],
              ["Intereses del financiamiento", dinero(plan.interesesTotales,plan.moneda)],
              ["Cuota base", dinero(plan.cuotaBase,plan.moneda)],
            ].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          </section>
          <section className="client-panel">
            <div className="client-panel-heading">
              <h3>Cronograma</h3>
              <p>
                Importes en {plan.moneda} · TEM{" "}
                {porcentaje(plan.tasaEfectivaMensual)}
              </p>
            </div>
            {plan.cuotas.length ? (
              <div className="client-table-scroll">
                <table className="client-table client-schedule-table">
                  <thead>
                    <tr>
                      <th>N.º</th>
                      <th>Vencimiento</th>
                      <th>Saldo inicial</th>
                      <th>Interés</th>
                      <th>Amortización</th>
                      <th>Cuota</th>
                      <th>Saldo final</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.cuotas.map((c) => (
                      <tr key={c.numeroCuota}>
                        <td>{String(c.numeroCuota).padStart(2, "0")}</td>
                        <td>{fecha(c.fechaVencimiento)}</td>
                        <td>{dinero(c.saldoInicial, plan.moneda)}</td>
                        <td>{dinero(c.interes, plan.moneda)}</td>
                        <td>{dinero(c.amortizacion, plan.moneda)}</td>
                        <td>{dinero(c.cuota, plan.moneda)}</td>
                        <td>{dinero(c.saldoFinal, plan.moneda)}</td>
                        <td><Estado>{({ PAGADO: "Pagado", PAGADA: "Pagado", PENDIENTE: "Pendiente", VENCIDO: "En mora", VENCIDA: "En mora", EN_MORA: "En mora", MORA: "En mora", PROGRAMADA: "Programada", PROGRAMADO: "Programada" } as Record<string, string>)[c.estado.toUpperCase()] ?? c.estado}</Estado></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>El cronograma todavía no tiene cuotas registradas.</Empty>
            )}
          </section>
        </>
      ) : pagoUnico ? (
        <>
          <div className="client-stat-grid">
            {[
              ["Capital", dinero(pagoUnico.capital, pagoUnico.moneda)],
              [
                "Interés compensatorio",
                dinero(pagoUnico.interesCompensatorio, pagoUnico.moneda),
              ],
              [
                "Total sin mora",
                dinero(pagoUnico.totalSinMora, pagoUnico.moneda),
              ],
            ].map(([label, value]) => (
              <div className="client-stat" key={label}>
                <div>
                  <p>{label}</p>
                  <h3>{value}</h3>
                </div>
              </div>
            ))}
          </div>
          <section className="client-panel client-detail">
            <h3>Condiciones de la obligación</h3>
            <dl>
              <div>
                <dt>Fecha de compra</dt>
                <dd>{fecha(pagoUnico.fechaVenta)}</dd>
              </div>
              <div>
                <dt>Fecha de corte</dt>
                <dd>{fecha(pagoUnico.fechaCorteAsignada)}</dd>
              </div>
              <div>
                <dt>Fecha de pago</dt>
                <dd>{fecha(pagoUnico.fechaPago)}</dd>
              </div>
              <div>
                <dt>Días de financiamiento</dt>
                <dd>{pagoUnico.diasFinanciamiento}</dd>
              </div>
              <div>
                <dt>Tasa efectiva diaria</dt>
                <dd>{porcentaje(pagoUnico.tasaEfectivaDiaria)}</dd>
              </div>
              <div>
                <dt>Tasa efectiva del período</dt>
                <dd>{porcentaje(pagoUnico.tasaEfectivaPeriodo)}</dd>
              </div>
              <div>
                <dt>Estado</dt>
                <dd>{pagoUnico.estadoCuota}</dd>
              </div>
            </dl>
            <p>
              Si existe atraso, consulta el importe actualizado en Mis pagos.
            </p>
          </section>
        </>
      ) : null}
      {!loading && !error && (plan || pagoUnico) && <section className="client-panel client-detail"><TasasHistoricas plan={plan} unico={pagoUnico} /></section>}
      <Aviso>
        Solo consulta. Para efectuar un pago, comunícate con {cuenta.comercio}.
        No se aceptan pagos parciales.
      </Aviso>
    </div>
  );
}
