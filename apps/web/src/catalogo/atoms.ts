import {
  AdaptacionSesion,
  BorradorAdaptacion,
  CargaAutorizada,
  Contenido,
  CursoConAvance,
  DatosAdaptacion,
  EjeConTemas,
  MaterialParaVer,
  PermisoConEstado,
  ProtocoloConCasos,
  ResultadoAvances,
  ResultadoChequeo,
  ResumenVencimientos,
  DatosSesion,
  Inscripcion,
  Sesion,
  SesionConCupo,
  SesionDetalle,
  ResumenCatarsis,
  AsignacionEntidad,
  Entidad,
  HabilitacionLider,
  MiembroEntidad,
  Participante,
  type PedidoPersonalizacion,
  PedidoRecomendacion,
  PropuestaSesion,
  ResumenEntidad,
} from "@govtech/domain/catalogo";
import {
  AsignacionTelefono,
  ResumenSentimientosCatarsis,
  VinculoTelefonoUsuario,
} from "@govtech/domain/catarsis";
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

/** Desktop rail: labels and icons, or icons only. The app owns it so it survives navigation. */
export const menuAbiertoAtom = Atom.make(true);

/** Mobile menu sheet; closed after choosing a destination. */
export const menuMovilAtom = Atom.make(false);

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

/** Every session, for the EHS team. */
export const sesionesConsolaAtom = Atom.family((usuario: UsuarioPrueba) =>
  Atom.make(pedir(catalogoRoutes.consolaSesiones, Schema.Array(SesionConCupo), { usuario })).pipe(
    Atom.withLabel(`consola/sesiones/${usuario}`),
  ),
);

/** Sessions open to the test caregiver, and the ones they registered in. */
export const sesionesCuidadorAtom = Atom.make(
  pedir(catalogoRoutes.sesiones, Schema.Array(SesionConCupo), { usuario: "cuidador" }),
).pipe(Atom.withLabel("cuidador/sesiones"));

/** One session with its content; key `usuario|id`. The caregiver reads it with their registration. */
export const sesionAtom = Atom.family((clave: string) => {
  const [usuario = "revisor", id = ""] = clave.split("|");
  const comoCuidador = usuario === "cuidador";
  const base = comoCuidador ? catalogoRoutes.sesiones : catalogoRoutes.consolaSesiones;
  return Atom.make(
    pedir(`${base}/${encodeURIComponent(id)}`, SesionDetalle, {
      usuario: comoCuidador ? "cuidador" : usuarioPrueba(usuario),
    }),
  ).pipe(Atom.withLabel(`sesion/${clave}`));
});

/** Who manages a session: the EHS team through the console, or the entity's leader. */
export type Gestion = "consola" | "lider";

const baseDeGestion = (gestion: Gestion) =>
  gestion === "lider" ? `${catalogoRoutes.lider}/sesiones` : catalogoRoutes.consolaSesiones;

const gestionDe = (valor: string): Gestion => (valor === "lider" ? "lider" : "consola");

/** People in a session with their name and participation only; key `gestion|id`. */
export const participantesAtom = Atom.family((clave: string) => {
  const [gestion = "consola", id = ""] = clave.split("|");
  return Atom.make(
    pedir(
      `${baseDeGestion(gestionDe(gestion))}/${encodeURIComponent(id)}/participantes`,
      Schema.Array(Participante),
    ),
  ).pipe(Atom.withLabel(`participantes/${clave}`));
});

/** Who registered in a session, for the EHS team; key `usuario|id`. */
export const inscripcionesAtom = Atom.family((clave: string) => {
  const [usuario = "revisor", id = ""] = clave.split("|");
  return Atom.make(
    pedir(
      `${catalogoRoutes.consolaSesiones}/${encodeURIComponent(id)}/inscripciones`,
      Schema.Array(Inscripcion),
      { usuario: usuarioPrueba(usuario) },
    ),
  ).pipe(Atom.withLabel(`consola/inscripciones/${id}`));
});

/** First line of a schema failure, which carries the rule that failed in Spanish. */
const primerProblema = (error: Schema.SchemaError) =>
  new ErrorCatalogo({
    estado: 0,
    mensaje: `Revisa los datos: ${error.message.split("\n").at(-1)?.trim() ?? error.message}`,
  });

export interface NuevaSesion {
  /** What the form collected, before validation. */
  readonly datos: unknown;
  /** Optional entity-personalized adaptations to generate and attach right after creation. */
  readonly adaptaciones?: ReadonlyArray<unknown> | undefined;
  readonly usuario: UsuarioPrueba;
  readonly gestion: Gestion;
}

/** Validates the form with the contract's schema, schedules the session and refreshes the list. */
export const programarSesionAtom = Atom.fn<NuevaSesion>()((entrada, get) =>
  Effect.gen(function* () {
    const datos = yield* Schema.decodeUnknownEffect(DatosSesion)(entrada.datos).pipe(
      Effect.mapError(primerProblema),
    );
    const adaptaciones = yield* Effect.forEach(entrada.adaptaciones ?? [], (item) =>
      Schema.decodeUnknownEffect(DatosAdaptacion)(item).pipe(Effect.mapError(primerProblema)),
    );
    const sesion = yield* pedir(baseDeGestion(entrada.gestion), Sesion, {
      metodo: "POST",
      usuario: entrada.usuario,
      cuerpo: JSON.stringify(Schema.encodeSync(DatosSesion)(datos)),
    });
    if (entrada.gestion === "lider" && adaptaciones.length > 0) {
      yield* Effect.forEach(adaptaciones, (adaptacion) =>
        pedir(
          `${catalogoRoutes.lider}/sesiones/${encodeURIComponent(sesion.id)}/adaptaciones`,
          AdaptacionSesion,
          {
            metodo: "POST",
            usuario: entrada.usuario,
            cuerpo: JSON.stringify(Schema.encodeSync(DatosAdaptacion)(adaptacion)),
          },
        ),
      );
    }
    get.refresh(sesionesConsolaAtom(entrada.usuario));
    get.refresh(resumenLiderAtom);
    get.refresh(sesionesCuidadorAtom);
    return sesion;
  }),
);

export interface CambioInscripcion {
  readonly sesionId: string;
  readonly accion: "inscripcion" | "cancelar-inscripcion";
}

/** The test caregiver registers in a session or cancels; both lists and the detail refresh. */
export const inscripcionAtom = Atom.fn<CambioInscripcion>()((entrada, get) =>
  Effect.gen(function* () {
    const resultado = yield* pedir(
      `${catalogoRoutes.sesiones}/${encodeURIComponent(entrada.sesionId)}/${entrada.accion}`,
      Inscripcion,
      { metodo: "POST", usuario: "cuidador" },
    );
    get.refresh(sesionesCuidadorAtom);
    get.refresh(sesionAtom(`cuidador|${entrada.sesionId}`));
    return resultado;
  }),
);

export interface Asistencia {
  readonly sesionId: string;
  readonly cuidadorId: string;
  readonly asistio: boolean;
  readonly usuario: UsuarioPrueba;
  readonly gestion: Gestion;
}

/** Takes one person's attendance and refreshes the list of registrations. */
export const asistenciaAtom = Atom.fn<Asistencia>()((entrada, get) =>
  Effect.gen(function* () {
    const resultado = yield* pedir(
      `${baseDeGestion(entrada.gestion)}/${encodeURIComponent(entrada.sesionId)}/asistencia`,
      Inscripcion,
      {
        metodo: "POST",
        usuario: entrada.usuario,
        cuerpo: JSON.stringify({ cuidadorId: entrada.cuidadorId, asistio: entrada.asistio }),
      },
    );
    get.refresh(participantesAtom(`${entrada.gestion}|${entrada.sesionId}`));
    get.refresh(sesionAtom(`${entrada.usuario}|${entrada.sesionId}`));
    return resultado;
  }),
);

export interface CancelacionSesion {
  readonly sesionId: string;
  readonly motivo: string;
  readonly usuario: UsuarioPrueba;
  readonly gestion: Gestion;
}

/** Cancels a session with a reason; registration closes for everyone. */
export const cancelarSesionAtom = Atom.fn<CancelacionSesion>()((entrada, get) =>
  Effect.gen(function* () {
    const resultado = yield* pedir(
      `${baseDeGestion(entrada.gestion)}/${encodeURIComponent(entrada.sesionId)}/cancelar`,
      Sesion,
      {
        metodo: "POST",
        usuario: entrada.usuario,
        cuerpo: JSON.stringify({ motivo: entrada.motivo }),
      },
    );
    get.refresh(sesionesConsolaAtom(entrada.usuario));
    get.refresh(sesionAtom(`${entrada.usuario}|${entrada.sesionId}`));
    get.refresh(sesionesCuidadorAtom);
    get.refresh(resumenLiderAtom);
    return resultado;
  }),
);

/** The time the page opened, read once so screens render the same on every pass. */
export const ahoraAtom = Atom.make(() => Date.now()).pipe(Atom.keepAlive);

/** What caregivers shared in Catarsis, without identity, for the EHS team. */
export const catarsisConsolaAtom = Atom.family((usuario: UsuarioPrueba) =>
  Atom.make(pedir(catalogoRoutes.consolaCatarsis, ResumenCatarsis, { usuario })).pipe(
    Atom.withLabel(`consola/catarsis/${usuario}`),
  ),
);

/** The leader's home: their entity, its totals (from 5 people) and its sessions. */
export const resumenLiderAtom = Atom.make(
  pedir(`${catalogoRoutes.lider}/resumen`, ResumenEntidad),
).pipe(Atom.withLabel("lider/resumen"));

/** Published content the EHS team enabled for leaders. */
export const contenidosLiderAtom = Atom.make(
  pedir(`${catalogoRoutes.lider}/contenidos`, Schema.Array(Contenido)),
).pipe(Atom.withLabel("lider/contenidos"));

/** Asks the recommender for a session or course; the AI model when it is available. */
export const recomendarAtom = Atom.fn<typeof PedidoRecomendacion.Encoded>()((pedido) =>
  Effect.map(
    pedir(`${catalogoRoutes.lider}/recomendacion`, PropuestaSesion, {
      metodo: "POST",
      cuerpo: JSON.stringify(pedido),
    }),
    (propuesta) => ({ propuesta, modalidad: pedido.modalidad }),
  ),
);

/** Requests a structured entity-personalized draft for a PDF, PPTX or DOCX catalog material. */
export const personalizarMaterialAtom = Atom.fn<typeof PedidoPersonalizacion.Encoded>()((pedido) =>
  pedir(`${catalogoRoutes.lider}/personalizar`, BorradorAdaptacion, {
    metodo: "POST",
    cuerpo: JSON.stringify(pedido),
  }),
);

export interface GuardadoAdaptacion {
  readonly sesionId: string;
  readonly datos: unknown;
  readonly usuario: UsuarioPrueba;
}

/** Generates and saves the real PDF or PPTX adaptation for a material in a leader's session. */
export const guardarAdaptacionAtom = Atom.fn<GuardadoAdaptacion>()((entrada, get) =>
  Effect.gen(function* () {
    const datos = yield* Schema.decodeUnknownEffect(DatosAdaptacion)(entrada.datos).pipe(
      Effect.mapError(primerProblema),
    );
    const guardada = yield* pedir(
      `${catalogoRoutes.lider}/sesiones/${encodeURIComponent(entrada.sesionId)}/adaptaciones`,
      AdaptacionSesion,
      {
        metodo: "POST",
        usuario: entrada.usuario,
        cuerpo: JSON.stringify(Schema.encodeSync(DatosAdaptacion)(datos)),
      },
    );
    get.refresh(sesionAtom(`${entrada.usuario}|${entrada.sesionId}`));
    get.refresh(sesionAtom(`cuidador|${entrada.sesionId}`));
    return guardada;
  }),
);

export interface DecisionAprobacion {
  readonly sesionId: string;
  readonly aprobar: boolean;
  readonly motivo: string;
  readonly usuario: UsuarioPrueba;
}

/** A trainer or admin approves or turns down a leader's in-person session. */
export const aprobacionAtom = Atom.fn<DecisionAprobacion>()((entrada, get) =>
  Effect.gen(function* () {
    const ruta = `${catalogoRoutes.consolaSesiones}/${encodeURIComponent(entrada.sesionId)}`;
    const resultado = entrada.aprobar
      ? yield* pedir(`${ruta}/aprobar`, Sesion, { metodo: "POST", usuario: entrada.usuario })
      : yield* pedir(`${ruta}/rechazar`, Sesion, {
          metodo: "POST",
          usuario: entrada.usuario,
          cuerpo: JSON.stringify({ motivo: entrada.motivo }),
        });
    get.refresh(sesionesConsolaAtom(entrada.usuario));
    get.refresh(sesionAtom(`${entrada.usuario}|${entrada.sesionId}`));
    return resultado;
  }),
);

/** Ids of the content enabled for leaders, for the EHS team's switches. */
export const habilitadosLiderAtom = Atom.make(
  pedir(catalogoRoutes.consolaContenidosLideres, Schema.Array(Schema.String)),
).pipe(Atom.withLabel("consola/contenidos-lideres"));

export interface Habilitacion {
  readonly contenidoId: string;
  readonly habilitado: boolean;
}

export const habilitarAtom = Atom.fn<Habilitacion>()((entrada, get) =>
  Effect.gen(function* () {
    const resultado = yield* pedir(
      `${catalogoRoutes.consolaContenidosLideres}/${encodeURIComponent(entrada.contenidoId)}`,
      HabilitacionLider,
      { metodo: "PUT", cuerpo: JSON.stringify({ habilitado: entrada.habilitado }) },
    );
    get.refresh(habilitadosLiderAtom);
    return resultado;
  }),
);

export const entidadesAtom = Atom.make(
  pedir(catalogoRoutes.consolaEntidades, Schema.Array(Entidad)),
).pipe(Atom.withLabel("consola/entidades"));

/** Which entity each user belongs to; only an administrator can read it. */
export const miembrosEntidadAtom = Atom.make(
  pedir(`${catalogoRoutes.consolaEntidades}/miembros`, Schema.Array(MiembroEntidad)),
).pipe(Atom.withLabel("consola/miembros"));

export interface Asignacion {
  readonly usuarioId: string;
  readonly entidad: string | null;
}

export const asignarEntidadAtom = Atom.fn<Asignacion>()((entrada, get) =>
  Effect.gen(function* () {
    const resultado = yield* pedir(
      `${catalogoRoutes.consolaEntidades}/miembros/${encodeURIComponent(entrada.usuarioId)}`,
      AsignacionEntidad,
      { metodo: "PUT", cuerpo: JSON.stringify({ entidad: entrada.entidad }) },
    );
    get.refresh(miembrosEntidadAtom);
    return resultado;
  }),
);

/** Aggregated voice-catharsis sentiment & satisfaction summary (Jev) for trainers and admins. */
export const sentimientosConsolaAtom = Atom.family((usuario: UsuarioPrueba) =>
  Atom.make(
    pedir(catalogoRoutes.consolaSentimientos, ResumenSentimientosCatarsis, { usuario }),
  ).pipe(Atom.withLabel(`consola/sentimientos/${usuario}`)),
);

/** Phone-to-user links for WhatsApp voice catharses; only an administrator can read/edit them. */
export const telefonosAdminAtom = Atom.make(
  pedir(catalogoRoutes.consolaTelefonos, Schema.Array(VinculoTelefonoUsuario)),
).pipe(Atom.withLabel("consola/telefonos"));

export interface AsignacionTelefonoUsuario {
  readonly usuarioId: string;
  readonly telefono: string | null;
}

export const asignarTelefonoAtom = Atom.fn<AsignacionTelefonoUsuario>()((entrada, get) =>
  Effect.gen(function* () {
    const resultado = yield* pedir(
      `${catalogoRoutes.consolaTelefonos}/${encodeURIComponent(entrada.usuarioId)}`,
      AsignacionTelefono,
      { metodo: "PUT", cuerpo: JSON.stringify({ telefono: entrada.telefono }) },
    );
    get.refresh(telefonosAdminAtom);
    get.refresh(sentimientosConsolaAtom("revisor"));
    return resultado;
  }),
);
