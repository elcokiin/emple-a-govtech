import * as Atom from "effect/reactivity/Atom";
import { listarCasosSimulador, listarIntentosSimulador, obtenerIntentoSimulador } from "./api.ts";

/**
 * Simulator state. Screens, filters and the current attempt live in the URL, so a reload or a shared
 * link lands on the same practice; server data lives in atoms. No React state anywhere.
 */

export const casoParamAtom = Atom.searchParam("caso");
export const modoParamAtom = Atom.searchParam("modo");
export const intentoParamAtom = Atom.searchParam("intento");
export const filtroDificultadAtom = Atom.searchParam("dificultad");
export const filtroCanalAtom = Atom.searchParam("canal");

/** Every published case ready to practice; the catalog owns the content. */
export const casosSimuladorAtom = Atom.make(listarCasosSimulador()).pipe(
  Atom.withLabel("simulador/casos"),
  Atom.keepAlive,
);

/** Private attempts of one person: only they see their own practice history. */
export const intentosSimuladorAtom = Atom.family((usuario: string) =>
  Atom.make(listarIntentosSimulador(usuario)).pipe(Atom.withLabel(`simulador/intentos/${usuario}`)),
);

/** One attempt with its case, conversation and proposal; key `usuario|id`. */
export const intentoDetalleAtom = Atom.family((clave: string) => {
  const [usuario = "", id = ""] = clave.split("|");
  return Atom.make(obtenerIntentoSimulador(id, usuario)).pipe(
    Atom.withLabel(`simulador/intento/${id}`),
  );
});
