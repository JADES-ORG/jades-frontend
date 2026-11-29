import { dinero, fecha, porcentaje } from '../../features/client-portal/model';
import type { CronogramaResponse } from '../../types/finanzas';

export function CronogramaCredito({ plan, definitivo = false, soloTabla = false }: { plan: CronogramaResponse; definitivo?: boolean; soloTabla?: boolean }) {
  const m = (v: number) => dinero(v, plan.moneda);
  return <section className="space-y-4">
    <h4 className="text-sm font-bold text-jades-ink">{definitivo ? 'Cronograma registrado' : 'Cronograma preliminar — método francés'}</h4>
    {!soloTabla && <dl className="jades-finance-grid grid gap-3 rounded-xl border border-jades-line bg-jades-subtle p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">{([
      ['Fecha de venta', fecha(plan.fechaVenta)], ['Fecha de corte', fecha(plan.fechaCorte)],
      ['Fin de gracia', fecha(plan.fechaFinGracia)], ['Días de gracia', plan.diasGracia ?? '—'],
      ['Capital inicial', m(plan.capitalVenta)], ['Interés de gracia', m(plan.interesGracia)],
      ['Capital capitalizado', m(plan.capitalCapitalizado)], ['Cuota base', m(plan.cuotaBase)],
      ['TEM', porcentaje(plan.tasaEfectivaMensual)], ['Número de cuotas', plan.numeroCuotas], ['Primera cuota', fecha(plan.cuotas[0]?.fechaVencimiento)],
      ['Intereses de cuotas', m(plan.interesesTotales)],
      ['Total a pagar', m(plan.totalFinanciamiento)],
    ] as const).map(([titulo, valor]) => <div key={titulo}><dt className="text-jades-muted">{titulo}</dt><dd className="font-semibold">{valor}</dd></div>)}</dl>}
    <div className="overflow-x-auto border border-jades-line rounded-xl">
      <table className="w-full text-left text-xs whitespace-nowrap">
        <thead className="bg-jades-subtle text-jades-muted"><tr>{['N.°','Vencimiento','Saldo inicial','Interés','Amortización','Cuota','Saldo final'].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-jades-line">{plan.cuotas.map(c => <tr key={c.numeroCuota}>
          <td className="p-3">{c.numeroCuota}</td><td className="p-3">{fecha(c.fechaVencimiento)}</td>
          <td className="p-3">{m(c.saldoInicial)}</td><td className="p-3">{m(c.interes)}</td>
          <td className="p-3">{m(c.amortizacion)}</td><td className="p-3 font-semibold">{m(c.cuota)}</td><td className="p-3">{m(c.saldoFinal)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {definitivo && <p className="text-xs leading-relaxed text-jades-muted">La última cuota puede variar ligeramente por el redondeo a dos decimales, para que el saldo pendiente quede en cero.</p>}
  </section>;
}
