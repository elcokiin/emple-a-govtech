import {
  Contenido,
  EjeConTemas,
  ProtocoloConCasos,
  ResultadoChequeo,
} from "@govtech/domain/catalogo";
import { catalogoRoutes } from "@govtech/domain/routes";
import * as Effect from "effect/Effect";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";
import { type UsuarioPrueba, pedir } from "./api.ts";

/** Which screen and which item, from the URL (`?vista=tema&tema=TEC-PRO`). */
export const vistaAtom = Atom.searchParam("vista");
export const temaAtom = Atom.searchParam("tema");
export const codigoAtom = Atom.searchParam("codigo");
export const usuarioAtom = Atom.searchParam("usuario");

/** The console test user; reviewer unless the URL says `usuario=autor`. */
export const usuarioPrueba = (valor: string): UsuarioPrueba =>
  valor === "autor" ? "autor" : "revisor";

const contenidos = Schema.Array(Contenido);

export const ejesAtom = Atom.make(pedir(catalogoRoutes.ejes, Schema.Array(EjeConTemas))).pipe(
  Atom.withLabel("catalogo/ejes"),
  Atom.keepAlive,
);

/** All published content, for counts per topic. */
export const publicadosAtom = Atom.make(pedir(catalogoRoutes.contenidos, contenidos)).pipe(
  Atom.withLabel("catalogo/publicados"),
  Atom.keepAlive,
);

/** Published content of a topic, including content where it is a related topic. */
export const contenidosDelTema = Atom.family((tema: string) =>
  Atom.make(
    pedir(
      `${catalogoRoutes.contenidos}?tema=${encodeURIComponent(tema)}&incluirRelacionados=true`,
      contenidos,
    ),
  ).pipe(Atom.withLabel(`catalogo/tema/${tema}`)),
);

export const protocoloAtom = Atom.family((codigo: string) =>
  Atom.make(
    pedir(`${catalogoRoutes.protocolos}/${encodeURIComponent(codigo)}`, ProtocoloConCasos),
  ).pipe(Atom.withLabel(`catalogo/protocolo/${codigo}`)),
);

/** Content in review, as the console user sees it. */
export const enRevisionAtom = Atom.family((usuario: UsuarioPrueba) =>
  Atom.make(
    pedir(`${catalogoRoutes.consolaContenidos}?estado=revision`, contenidos, { usuario }),
  ).pipe(Atom.withLabel(`consola/revision/${usuario}`)),
);

export const chequeoAtom = Atom.family((clave: string) => {
  const [usuario = "revisor", id = ""] = clave.split("|");
  return Atom.make(
    pedir(`${catalogoRoutes.consolaContenidos}/${id}/lista-chequeo`, ResultadoChequeo, {
      usuario: usuarioPrueba(usuario),
    }),
  ).pipe(Atom.withLabel(`consola/chequeo/${id}`));
});

export interface AccionRevision {
  readonly id: string;
  readonly accion: "publicar" | "devolver";
  readonly usuario: UsuarioPrueba;
  readonly comentario: string;
}

/**
 * Publishes or sends back a version in review, then refreshes the review list and the published
 * catalog so both screens show the new state.
 */
export const revisarAtom = Atom.fn<AccionRevision>()((entrada, get) =>
  Effect.gen(function* () {
    const ruta = `${catalogoRoutes.consolaContenidos}/${entrada.id}/${entrada.accion}`;
    const resultado = yield* pedir(ruta, Contenido, {
      metodo: "POST",
      usuario: entrada.usuario,
      cuerpo:
        entrada.accion === "devolver"
          ? JSON.stringify({ comentario: entrada.comentario })
          : undefined,
    });
    get.refresh(enRevisionAtom(entrada.usuario));
    get.refresh(publicadosAtom);
    return resultado;
  }),
);

export interface NuevoBorrador {
  /** The draft in the contract's wire shape (see `datosDeLaTarjeta`). */
  readonly datos: string;
  readonly usuario: UsuarioPrueba;
}

/**
 * Saves a new draft and sends it to review in one go. If the checklist stops it, the draft stays
 * saved and the error explains what is missing.
 */
export const crearYEnviarAtom = Atom.fn<NuevoBorrador>()((entrada, get) =>
  Effect.gen(function* () {
    const borrador = yield* pedir(catalogoRoutes.consolaContenidos, Contenido, {
      metodo: "POST",
      usuario: entrada.usuario,
      cuerpo: entrada.datos,
    });
    const enviado = yield* pedir(
      `${catalogoRoutes.consolaContenidos}/${borrador.id}/enviar-revision`,
      Contenido,
      { metodo: "POST", usuario: entrada.usuario },
    );
    get.refresh(enRevisionAtom("revisor"));
    get.refresh(enRevisionAtom("autor"));
    return enviado;
  }),
);
