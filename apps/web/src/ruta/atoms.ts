import {
  CuentameGuardado,
  CuentameMio,
  NuevoCuentame,
  ParadaDetalle,
  RutaAprendizaje,
} from "@govtech/domain/catalogo";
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

/** What the test caregiver has told in Cuéntame, newest first. */
export const loQueConteAtom = Atom.make(
  pedir(catalogoRoutes.cuentame, Schema.Array(CuentameMio), { usuario: "cuidador" }),
).pipe(Atom.withLabel("mi-ruta/cuentame"));

/** Set once someone asks to talk; the support card stays even if they send something else. */
export const pidioApoyoAtom = Atom.make(false);

/** What each Cuéntame form collects, before the contract checks it. */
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

/** Validates an entry with the contract, saves it and refreshes the caregiver's list. */
export const contarAtom = Atom.fn<EntradaFormulario>()((datos, get) =>
  Effect.gen(function* () {
    const entrada = yield* Schema.decodeUnknownEffect(NuevoCuentame)(datos).pipe(
      Effect.mapError(
        () =>
          new ErrorCatalogo({
            estado: 0,
            mensaje: "Revisa que hayas llenado los campos obligatorios.",
          }),
      ),
    );
    const guardado = yield* pedir(catalogoRoutes.cuentame, CuentameGuardado, {
      metodo: "POST",
      usuario: "cuidador",
      cuerpo: JSON.stringify(Schema.encodeSync(NuevoCuentame)(entrada)),
    });
    get.refresh(loQueConteAtom);
    if (guardado.apoyo) {
      get.set(pidioApoyoAtom, true);
    }
    return guardado;
  }),
);
