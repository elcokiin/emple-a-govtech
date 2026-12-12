/**
 * Adds a live-transcript segment to the list. A segment with an id already in the list replaces
 * it in place, so partial results never pile up; a new id is appended at the end.
 */
export function fusionarSegmento<S extends { readonly id: string }>(
  segmentos: ReadonlyArray<S>,
  segmento: S,
): ReadonlyArray<S> {
  const posicion = segmentos.findIndex((actual) => actual.id === segmento.id);
  if (posicion === -1) {
    return [...segmentos, segmento];
  }
  return segmentos.map((actual, indice) => (indice === posicion ? segmento : actual));
}
