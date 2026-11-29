import { porcentaje } from '../../features/client-portal/model';
import { etiquetaPeriodo, etiquetaTipoTasa } from '../../features/clientes/model';
import type { CronogramaResponse, PagoUnicoResponse } from '../../types/finanzas';

export function TasasHistoricas({ plan, unico }: { plan?: CronogramaResponse | null; unico?: PagoUnicoResponse | null }) {
  const tasas = (plan ?? unico)?.tasasPactadas;
  const tipo = (valor: string | null) => valor === 'NOMINAL' || valor === 'EFECTIVA' ? etiquetaTipoTasa(valor) : '—';
  const periodo = (valor: string | null) => valor ? etiquetaPeriodo(valor).toLowerCase() : '';
  const tasa = (clase: string | null, valor: number | null, plazo: string | null) => valor == null ? 'No disponible' : tipo(clase) + ' · ' + porcentaje(valor) + ' ' + periodo(plazo);
  const datos = [
    ...(tasas ? [
      ['Tasa de interés pactada', tasa(tasas.tipo, tasas.valor, tasas.periodo)],
      ...(tasas.tipo === 'NOMINAL' ? [['Capitalización de interés', periodo(tasas.capitalizacion) || 'No disponible']] : []),
      ['Tasa moratoria pactada', tasa(tasas.tipoMora, tasas.valorMora, tasas.periodoMora)],
      ...(tasas.tipoMora === 'NOMINAL' ? [['Capitalización moratoria', periodo(tasas.capitalizacionMora) || 'No disponible']] : []),
      ['Tasa moratoria diaria equivalente', porcentaje(tasas.tasaMoraDiaria)],
    ] : []),
    ['Tasa efectiva diaria equivalente', porcentaje((plan ?? unico)?.tasaEfectivaDiaria)],
    ...(plan ? [['Días de gracia', plan.diasGracia == null ? '—' : String(plan.diasGracia)], ['Tasa efectiva mensual equivalente', porcentaje(plan.tasaEfectivaMensual)]] : []),
    ...(unico ? [['Días de financiamiento pactados', String(unico.diasFinanciamiento)], ['Tasa efectiva del periodo pactado', porcentaje(unico.tasaEfectivaPeriodo)]] : []),
  ];
  return <section className="space-y-2">
    <h4 className="text-sm font-bold text-jades-ink">Condiciones originales del financiamiento</h4>
    {!tasas && <p className="text-xs text-jades-muted">Las tasas pactadas originales no están disponibles. Solo se muestran los datos históricos disponibles del cálculo.</p>}
    <dl className="grid grid-cols-2 gap-4 rounded-xl border border-jades-line bg-jades-subtle p-4 text-sm sm:grid-cols-3">
      {datos.map(([etiqueta, valor]) => <div key={etiqueta} className="min-w-0"><dt className="text-xs text-jades-muted">{etiqueta}</dt><dd className="mt-1 break-words font-semibold text-jades-ink">{valor}</dd></div>)}
    </dl>
  </section>;
}
