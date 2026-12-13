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

type SegmentoDeTurno = {
  readonly id: string;
  readonly hablante: "servidor" | "ciudadano";
  readonly estado: "parcial" | "final";
  readonly texto: string;
};

/**
 * Muting the microphone mid-sentence keeps what was said: the servant's partial segments become
 * final with the same text instead of being discarded. Empty partials are dropped and the
 * citizen's lines are left as they are.
 */
export function pausarTurno<S extends SegmentoDeTurno>(
  segmentos: ReadonlyArray<S>,
): ReadonlyArray<S> {
  return segmentos.flatMap((segmento) => {
    if (segmento.hablante !== "servidor" || segmento.estado !== "parcial") {
      return [segmento];
    }
    if (segmento.texto.trim() === "") {
      return [];
    }
    return [{ ...segmento, estado: "final" }];
  });
}

/**
 * The servant's current turn: everything they said after the citizen's last line, in order, as one
 * text. What was said before muting and after unmuting goes together in a single turn.
 */
export function textoDelTurno(segmentos: ReadonlyArray<SegmentoDeTurno>): string {
  const ultimoCiudadano = segmentos.findLastIndex((segmento) => segmento.hablante === "ciudadano");
  return segmentos
    .slice(ultimoCiudadano + 1)
    .filter((segmento) => segmento.hablante === "servidor")
    .map((segmento) => segmento.texto)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
