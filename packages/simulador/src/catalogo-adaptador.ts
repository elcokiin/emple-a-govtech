import type { Contenido } from "@govtech/domain/catalogo";
import type { CasoSimulador } from "@govtech/domain/simulador";

/** Maximum hints a practice case shows before the conversation starts. */
const MAX_PISTAS = 5;

/**
 * Hints are what the protocol says to do plus the phrases it suggests. The first steps of
 * `queHacer` are the actionable part; when the protocol is not published yet, the expected action
 * of the case is the only hint we have.
 */
const pistasDelProtocolo = (
  queHacer: ReadonlyArray<string>,
  frasesSugeridas: ReadonlyArray<string>,
  accionEsperada: string,
): ReadonlyArray<string> => {
  const combinadas = [...queHacer.slice(0, 2), ...frasesSugeridas];
  const unicas = [...new Set(combinadas)];
  return unicas.length > 0 ? unicas.slice(0, MAX_PISTAS) : [accionEsperada];
};

/**
 * A published catalog case joined with its published protocol. The simulator never keeps its own
 * copy of a case: this adapter is the only place that knowledge lives. Returns `null` when the
 * content is not a practice case.
 */
export const construirCasoSimulador = (
  caso: Contenido,
  protocolo: Contenido | null,
): CasoSimulador | null => {
  if (caso.cuerpo.tipo !== "caso") {
    return null;
  }
  const cuerpo = caso.cuerpo;
  const cuerpoProtocolo =
    protocolo !== null && protocolo.cuerpo.tipo === "protocolo" ? protocolo.cuerpo : null;

  return {
    id: caso.id,
    codigo: caso.codigo,
    titulo: caso.titulo,
    descripcion: caso.descripcion.length > 0 ? caso.descripcion : caso.titulo,
    tema: caso.clasificacion.tema,
    ciclo: caso.clasificacion.ciclo,
    protocoloCodigo: cuerpo.protocoloCodigo,
    situacion: cuerpo.situacion,
    accionEsperada: cuerpo.accionEsperada,
    erroresComunes: cuerpo.erroresComunes,
    personaCiudadano: cuerpo.personaCiudadano,
    dificultad: cuerpo.dificultad,
    canal: cuerpo.canal,
    duracionMin: caso.duracionMin,
    fuenteRef: caso.fuenteRef,
    competencias: caso.clasificacion.competencias.map((item) => item.competencia),
    pistas:
      cuerpoProtocolo === null
        ? [cuerpo.accionEsperada]
        : pistasDelProtocolo(
            cuerpoProtocolo.queHacer,
            cuerpoProtocolo.frasesSugeridas,
            cuerpo.accionEsperada,
          ),
    frasesEvitar:
      cuerpoProtocolo !== null && cuerpoProtocolo.frasesEvitar.length > 0
        ? cuerpoProtocolo.frasesEvitar
        : cuerpo.erroresComunes,
  };
};
