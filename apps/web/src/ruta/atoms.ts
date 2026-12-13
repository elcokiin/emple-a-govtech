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

/** Which screen, from the URL (`?vista=parada&tema=TEC-PRO&ciclo=1`). */
export const vistaAtom = Atom.searchParam("vista");
export const temaAtom = Atom.searchParam("tema");
export const cicloAtom = Atom.searchParam("ciclo");

/** The test caregiver's route. Reading it also stores the badges reached since the last visit. */
export const rutaAtom = Atom.make(
  pedir(catalogoRoutes.miRuta, RutaAprendizaje, { usuario: "cuidador" }),
).pipe(Atom.keepAlive, Atom.withLabel("mi-ruta"));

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

/** Validates an entry with the contract, saves it and refreshes the caregiver's list. */
export const contarAtom = Atom.fn<unknown>()((datos, get) =>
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
    return guardado;
  }),
);
