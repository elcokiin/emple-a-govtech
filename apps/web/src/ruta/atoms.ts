import {
  EntradaCatarsisGuardada,
  EntradaCatarsisMia,
  NuevaEntradaCatarsis,
  ParadaDetalle,
  ResultadoAvances,
  RutaAprendizaje,
} from "@govtech/domain/catalogo";
import { AsignacionTelefono, CatarsisBorrada, CatarsisMia } from "@govtech/domain/catarsis";
import { catalogoRoutes } from "@govtech/domain/routes";
import * as Effect from "effect/Effect";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";
import { ErrorCatalogo, pedir } from "../catalogo/api.ts";

/** Cycle of the stop being shown (`?vista=ruta-parada&tema=TEC-PRO&ciclo=1`). */
export const cicloAtom = Atom.searchParam("ciclo");

/** The signed-in caregiver's route. Reading it also stores the badges reached since the last visit. */
export const rutaAtom = Atom.make(
  pedir(catalogoRoutes.miRuta, RutaAprendizaje, { usuario: "cuidador" }),
).pipe(Atom.withLabel("mi-ruta"));

/** One stop of the map; key `TEMA|ciclo`. */
export const paradaAtom = Atom.family((clave: string) => {
  const [tema = "", ciclo = "1"] = clave.split("|");
  return Atom.make(
    pedir(
      `${catalogoRoutes.miRutaParadas}/${encodeURIComponent(tema)}/${encodeURIComponent(ciclo)}`,
      ParadaDetalle,
      { usuario: "cuidador" },
    ),
  ).pipe(Atom.withLabel(`mi-ruta/parada/${clave}`));
});

/** What the signed-in caregiver has registered in Catarsis, newest first. */
export const misEntradasCatarsisAtom = Atom.make(
  pedir(catalogoRoutes.miRutaCatarsisEntradas, Schema.Array(EntradaCatarsisMia), {
    usuario: "cuidador",
  }),
).pipe(Atom.withLabel("mi-ruta/catarsis-entradas"));

/** Private WhatsApp voice catharsis transcripts belonging exclusively to the signed-in server. */
export const misCatarsisAtom = Atom.make(
  pedir(catalogoRoutes.miRutaCatarsis, Schema.Array(CatarsisMia), { usuario: "cuidador" }),
).pipe(Atom.withLabel("mi-ruta/catarsis"));

/** Deletes one of the signed-in server's own voice catharsis records. */
export const borrarCatarsisAtom = Atom.fn<string>()((id, get) =>
  Effect.gen(function* () {
    const resultado = yield* pedir(
      `${catalogoRoutes.miRutaCatarsis}/${encodeURIComponent(id)}`,
      CatarsisBorrada,
      { metodo: "DELETE", usuario: "cuidador" },
    );
    get.refresh(misCatarsisAtom);
    return resultado;
  }),
);

/** WhatsApp number currently linked to the signed-in server's account. */
export const miTelefonoAtom = Atom.make(
  pedir(catalogoRoutes.miRutaTelefono, AsignacionTelefono, { usuario: "cuidador" }),
).pipe(Atom.withLabel("mi-ruta/telefono"));

/** Links or unlinks the signed-in server's WhatsApp phone number and backfills prior catharses. */
export const vincularMiTelefonoAtom = Atom.fn<string | null>()((telefono, get) =>
  Effect.gen(function* () {
    const resultado = yield* pedir(catalogoRoutes.miRutaTelefono, AsignacionTelefono, {
      metodo: "PUT",
      usuario: "cuidador",
      cuerpo: JSON.stringify({ telefono }),
    });
    get.refresh(miTelefonoAtom);
    get.refresh(misCatarsisAtom);
    return resultado;
  }),
);

/** Registers completed Reto Diario cards in one batch and refreshes Mi Ruta (streak & badges). */
export const registrarRetoAtom = Atom.fn<ReadonlyArray<string>>()((contenidoIds, get) =>
  Effect.gen(function* () {
    const reportes = contenidoIds.map((contenidoId) => ({
      clientId: crypto.randomUUID(),
      contenidoId,
      porcentaje: 100,
      ultimaPosicion: 1,
      segundosVistos: 60,
    }));
    const resultado = yield* pedir(catalogoRoutes.progreso, ResultadoAvances, {
      metodo: "POST",
      usuario: "cuidador",
      cuerpo: JSON.stringify(reportes),
    });
    get.refresh(rutaAtom);
    return resultado;
  }),
);

/** Set once someone asks to talk; the support card stays even if they send something else. */
export const pidioApoyoAtom = Atom.make(false);

/** What each Catarsis form collects, before the contract checks it. */
export type EntradaFormulario =
  | {
      readonly tipo: "sensacion";
      readonly sensacion: string;
      readonly sobre: string;
      readonly comentario: string;
    }
  | { readonly tipo: "mejora"; readonly contenidoId: null; readonly comentario: string }
  | {
      readonly tipo: "situacion";
      readonly quePaso: string;
      readonly comoLaGestione: string;
      readonly tema: string | null;
      readonly autorizaCompartir: boolean;
    };

/** Validates a Catarsis entry with the contract, saves it and refreshes the caregiver's list. */
export const registrarCatarsisAtom = Atom.fn<EntradaFormulario>()((datos, get) =>
  Effect.gen(function* () {
    const entrada = yield* Schema.decodeUnknownEffect(NuevaEntradaCatarsis)(datos).pipe(
      Effect.mapError(
        () =>
          new ErrorCatalogo({
            estado: 0,
            mensaje: "Revisa que hayas llenado los campos obligatorios.",
          }),
      ),
    );
    const guardado = yield* pedir(catalogoRoutes.miRutaCatarsisEntradas, EntradaCatarsisGuardada, {
      metodo: "POST",
      usuario: "cuidador",
      cuerpo: JSON.stringify(Schema.encodeSync(NuevaEntradaCatarsis)(entrada)),
    });
    get.refresh(misEntradasCatarsisAtom);
    if (guardado.apoyo) {
      get.set(pidioApoyoAtom, true);
    }
    return guardado;
  }),
);
