export function normalizarBusqueda(valor: string | number | null | undefined): string {
  return String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-PE').replace(/\s+/g, ' ').trim();
}

export function coincideBusqueda(busqueda: string, ...campos: (string | number | null | undefined)[]): boolean {
  const termino = normalizarBusqueda(busqueda);
  return !termino || normalizarBusqueda(campos.filter(campo => campo != null).join(' ')).includes(termino);
}
