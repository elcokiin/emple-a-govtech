import {
  CargaAutorizada,
  Contenido,
  CursoConAvance,
  EjeConTemas,
  MaterialParaVer,
  PermisoConEstado,
  ProtocoloConCasos,
  ResultadoAvances,
  ResultadoChequeo,
  ResumenVencimientos,
} from "@govtech/domain/catalogo";
import { catalogoRoutes } from "@govtech/domain/routes";
import * as Effect from "effect/Effect";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";
import { ErrorCatalogo, type UsuarioPrueba, pedir } from "./api.ts";
import type { permisoDelMaterial } from "./nuevo-material-machine.ts";

/** Which screen and which item, from the URL (`?vista=tema&tema=TEC-PRO`). */
export const vistaAtom = Atom.searchParam("vista");
export const temaAtom = Atom.searchParam("tema");
export const codigoAtom = Atom.searchParam("codigo");
export const usuarioAtom = Atom.searchParam("usuario");
export const idAtom = Atom.searchParam("id");
export const cursoParamAtom = Atom.searchParam("curso");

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

/** One published content by id. */
export const contenidoAtom = Atom.family((id: string) =>
  Atom.make(pedir(`${catalogoRoutes.contenidos}/${encodeURIComponent(id)}`, Contenido)).pipe(
    Atom.withLabel(`catalogo/contenido/${id}`),
  ),
);

/** The signed URL of a published material's file; fails with 404 for material without a file. */
export const materialParaVerAtom = Atom.family((id: string) =>
  Atom.make(
    pedir(`${catalogoRoutes.contenidos}/${encodeURIComponent(id)}/ver`, MaterialParaVer),
  ).pipe(Atom.withLabel(`catalogo/ver/${id}`)),
);

/** A micro-course with the caregiver's progress (test user `cuidador`). */
export const cursoAtom = Atom.family((id: string) =>
  Atom.make(
    pedir(`${catalogoRoutes.cursos}/${encodeURIComponent(id)}`, CursoConAvance, {
      usuario: "cuidador",
    }),
  ).pipe(Atom.withLabel(`catalogo/curso/${id}`)),
);

export interface AvanceEnPantalla {
  readonly contenidoId: string;
  readonly porcentaje: number;
  /** The course the caregiver came from, to refresh its progress. */
  readonly cursoId: string;
}

/** Reports that the caregiver saw or read a material (scope §6.9). */
export const registrarAvanceAtom = Atom.fn<AvanceEnPantalla>()((entrada, get) =>
  Effect.gen(function* () {
    const resultado = yield* pedir(catalogoRoutes.progreso, ResultadoAvances, {
      metodo: "POST",
      usuario: "cuidador",
      cuerpo: JSON.stringify([
        {
          clientId: crypto.randomUUID(),
          contenidoId: entrada.contenidoId,
          porcentaje: entrada.porcentaje,
          ultimaPosicion: 0,
          segundosVistos: 0,
        },
      ]),
    });
    if (entrada.cursoId !== "") {
      get.refresh(cursoAtom(entrada.cursoId));
    }
    return resultado;
  }),
);

export interface NuevoMaterial {
  readonly usuario: UsuarioPrueba;
  /** `DatosContenido` in wire shape. */
  readonly datos: string;
  /** The file of a presentation or document; null for videos and links. */
  readonly archivo: File | null;
  readonly evidencia: File;
  /** `NuevoPermiso` in wire shape, without `evidenciaArchivoId`. */
  readonly permiso: ReturnType<typeof permisoDelMaterial>;
}

const enPaso = (paso: string) => (error: ErrorCatalogo) =>
  new ErrorCatalogo({ estado: error.estado, mensaje: `${paso}: ${error.mensaje}` });

const aBase64 = (archivo: File) =>
  Effect.tryPromise({
    try: async () => {
      const bytes = new Uint8Array(await archivo.arrayBuffer());
      let texto = "";
      for (let inicio = 0; inicio < bytes.length; inicio += 0x8000) {
        texto += String.fromCharCode(...bytes.subarray(inicio, inicio + 0x8000));
      }
      return btoa(texto);
    },
    catch: () => new ErrorCatalogo({ estado: 0, mensaje: "No pudimos leer la evidencia" }),
  });

const Identificado = Schema.Struct({ id: Schema.String });
const ArchivoProcesadoRespuesta = Schema.Struct({
  estado: Schema.String,
  motivoRechazo: Schema.NullOr(Schema.String),
});

/**
 * Registers material end to end, in order: draft, direct upload of the file to Blob Storage and its
 * processing, evidence, usage permit, and review. Each failure says which step stopped it; what was
 * done before stays saved as a draft.
 */
export const registrarMaterial = (entrada: NuevoMaterial) =>
  Effect.gen(function* () {
    const base = catalogoRoutes.consolaContenidos;
    const borrador = yield* pedir(base, Contenido, {
      metodo: "POST",
      usuario: entrada.usuario,
      cuerpo: entrada.datos,
    }).pipe(Effect.mapError(enPaso("Guardar el borrador")));

    if (entrada.archivo !== null) {
      const archivo = entrada.archivo;
      const carga = yield* pedir(`${base}/${borrador.id}/archivos`, CargaAutorizada, {
        metodo: "POST",
        usuario: entrada.usuario,
        cuerpo: JSON.stringify({
          nombre: archivo.name,
          mime: archivo.type,
          tamanoBytes: archivo.size,
        }),
      }).pipe(Effect.mapError(enPaso("Preparar la subida")));
      const subida = yield* Effect.tryPromise({
        try: () =>
          fetch(carga.urlCarga, {
            method: "PUT",
            headers: { "x-ms-blob-type": "BlockBlob", "content-type": archivo.type },
            body: archivo,
          }),
        catch: () =>
          new ErrorCatalogo({
            estado: 0,
            mensaje: "Subir el archivo: no pudimos conectar con el almacenamiento",
          }),
      });
      if (!subida.ok) {
        return yield* new ErrorCatalogo({
          estado: subida.status,
          mensaje: "Subir el archivo: el almacenamiento lo rechazó",
        });
      }
      const procesado = yield* pedir(
        `${catalogoRoutes.consolaArchivos}/${carga.archivo.id}/confirmar`,
        ArchivoProcesadoRespuesta,
        { metodo: "POST", usuario: entrada.usuario },
      ).pipe(Effect.mapError(enPaso("Procesar el archivo")));
      if (procesado.estado !== "listo") {
        return yield* new ErrorCatalogo({
          estado: 422,
          mensaje: `Procesar el archivo: ${procesado.motivoRechazo ?? "no quedó listo"}`,
        });
      }
    }

    const evidencia = yield* pedir(`${base}/${borrador.id}/evidencias`, Identificado, {
      metodo: "POST",
      usuario: entrada.usuario,
      cuerpo: JSON.stringify({
        nombre: entrada.evidencia.name,
        mime: entrada.evidencia.type,
        contenidoBase64: yield* aBase64(entrada.evidencia),
      }),
    }).pipe(Effect.mapError(enPaso("Subir la evidencia")));

    yield* pedir(`${base}/${borrador.id}/permisos`, PermisoConEstado, {
      metodo: "POST",
      usuario: entrada.usuario,
      cuerpo: JSON.stringify({ ...entrada.permiso, evidenciaArchivoId: evidencia.id }),
    }).pipe(Effect.mapError(enPaso("Registrar el permiso")));

    const enviado = yield* pedir(`${base}/${borrador.id}/enviar-revision`, Contenido, {
      metodo: "POST",
      usuario: entrada.usuario,
    }).pipe(Effect.mapError(enPaso("Enviar a revisión")));
    return enviado;
  });

export const crearMaterialAtom = Atom.fn<NuevoMaterial>()((entrada, get) =>
  Effect.tap(registrarMaterial(entrada), () =>
    Effect.sync(() => get.refresh(enRevisionAtom("revisor"))),
  ),
);

/** Every material in the console (any status), for the permits tray. */
export const materialesAtom = Atom.family((usuario: UsuarioPrueba) =>
  Atom.make(
    Effect.map(pedir(catalogoRoutes.consolaContenidos, contenidos, { usuario }), (lista) =>
      lista.filter(
        (contenido) => !["protocolo", "caso", "tarjeta", "curso"].includes(contenido.tipo),
      ),
    ),
  ).pipe(Atom.withLabel(`consola/materiales/${usuario}`)),
);

/** The permits of one material; key `usuario|contenidoId`. */
export const permisosAtom = Atom.family((clave: string) => {
  const [usuario = "revisor", id = ""] = clave.split("|");
  return Atom.make(
    pedir(`${catalogoRoutes.consolaContenidos}/${id}/permisos`, Schema.Array(PermisoConEstado), {
      usuario: usuarioPrueba(usuario),
    }),
  ).pipe(Atom.withLabel(`consola/permisos/${id}`));
});

export interface Revocacion {
  readonly permisoId: string;
  readonly contenidoId: string;
  readonly motivo: string;
  readonly usuario: UsuarioPrueba;
}

/** Revokes a permit; material left without a current permit is retired by the server. */
export const revocarAtom = Atom.fn<Revocacion>()((entrada, get) =>
  Effect.gen(function* () {
    const resultado = yield* pedir(
      `${catalogoRoutes.consolaPermisos}/${entrada.permisoId}/revocar`,
      PermisoConEstado,
      {
        metodo: "POST",
        usuario: entrada.usuario,
        cuerpo: JSON.stringify({ motivo: entrada.motivo }),
      },
    );
    get.refresh(permisosAtom(`${entrada.usuario}|${entrada.contenidoId}`));
    get.refresh(materialesAtom(entrada.usuario));
    return resultado;
  }),
);

/** Runs the daily expiry check on demand. */
export const vencimientosAtom = Atom.fn<UsuarioPrueba>()((usuario, get) =>
  Effect.gen(function* () {
    const resumen = yield* pedir(catalogoRoutes.consolaVencimientos, ResumenVencimientos, {
      metodo: "POST",
      usuario,
    });
    get.refresh(materialesAtom(usuario));
    return resumen;
  }),
);
