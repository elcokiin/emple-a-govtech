import * as HttpApi from "effect/http-api/HttpApi";
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint";
import * as HttpApiGroup from "effect/http-api/HttpApiGroup";
import * as Schema from "effect/Schema";
import {
  AsignacionTelefono,
  CatarsisBorrada,
  CatarsisMia,
  ResumenSentimientosCatarsis,
  TelefonoYaVinculado,
  VinculoTelefonoUsuario,
} from "../catarsis.ts";
import { CATALOGO_PREFIX } from "../routes.ts";
import { Id } from "./comunes.ts";
import { Competencia } from "./competencia.ts";
import {
  CodigoContenido,
  Contenido,
  CursoConAvance,
  EstadoContenido,
  ProtocoloConCasos,
} from "./contenido.ts";
import { AvanceContenido, ResultadoAvances } from "./progreso.ts";
import { ReglaPin } from "./regla-pin.ts";
import { Archivo, CargaAutorizada, MaterialParaVer, SolicitudCarga } from "./archivo.ts";
import {
  BorradorExistente,
  ContenidoNoEncontrado,
  EvidenciaInvalida,
  PermisoInvalido,
  PermisoNoEncontrado,
  ListaDeChequeoIncompleta,
  NoEsElAutor,
  RevisorEsAutor,
  RolNoAutorizado,
  TransicionNoPermitida,
} from "./errores.ts";
import { FiltroCasos, FiltroContenidos } from "./filtros.ts";
import { Hallazgo, TextoAVerificar } from "./lenguaje-claro.ts";
import { EjeConTemas } from "./matriz.ts";
import {
  EvidenciaDescargada,
  MotivoRevocacion,
  NuevaEvidencia,
  NuevoPermiso,
  PermisoConEstado,
  ResumenVencimientos,
} from "./permiso.ts";
import {
  ComentarioDevolucion,
  DatosContenido,
  MotivoRetiro,
  ResultadoChequeo,
  ResumenCarga,
  SemillaInvalida,
  UsuarioNoIdentificado,
} from "./registro.ts";
import { RevisionContenido } from "./revision.ts";
import {
  EntradaCatarsisGuardada,
  EntradaCatarsisMia,
  NuevaEntradaCatarsis,
  ResumenCatarsis,
} from "./catarsis.ts";
import { Ciclo, CodigoTema } from "./matriz.ts";
import { ParadaDetalle, RutaAprendizaje } from "./ruta.ts";
import {
  AdaptacionSesion,
  BorradorAdaptacion,
  DatosAdaptacion,
  MaterialNoPersonalizable,
  PedidoPersonalizacion,
} from "./adaptacion.ts";
import {
  AsignacionEntidad,
  Entidad,
  HabilitacionLider,
  MiembroEntidad,
  Participante,
  PedidoRecomendacion,
  PropuestaSesion,
  ResumenEntidad,
  SinEntidad,
} from "./lider.ts";
import {
  DatosSesion,
  Inscripcion,
  InscripcionNoPermitida,
  MarcaAsistencia,
  MotivoCancelacion,
  Sesion,
  SesionConCupo,
  SesionDetalle,
  SesionInvalida,
  SesionNoEncontrada,
} from "./sesion.ts";

/**
 * Read access to the catalog (scope §5.1). Everything here is published content: drafts and
 * content in review never leave the console. Query values travel as strings and are decoded by
 * the same schemas the repository uses.
 */
export class CatalogoLecturaGroup extends HttpApiGroup.make("CatalogoLectura")
  .add(HttpApiEndpoint.get("ejes", "/ejes", { success: Schema.Array(EjeConTemas) }))
  .add(HttpApiEndpoint.get("competencias", "/competencias", { success: Schema.Array(Competencia) }))
  .add(
    HttpApiEndpoint.get("contenidos", "/contenidos", {
      query: FiltroContenidos.fields,
      success: Schema.Array(Contenido),
    }),
  )
  .add(
    HttpApiEndpoint.get("contenido", "/contenidos/:id", {
      params: { id: Id },
      success: Contenido,
      error: ContenidoNoEncontrado,
    }),
  )
  .add(
    HttpApiEndpoint.get("protocolo", "/protocolos/:codigo", {
      params: { codigo: CodigoContenido },
      success: ProtocoloConCasos,
      error: ContenidoNoEncontrado,
    }),
  )
  .add(
    HttpApiEndpoint.get("casos", "/casos", {
      query: FiltroCasos.fields,
      success: Schema.Array(Contenido),
    }),
  )
  .add(
    HttpApiEndpoint.get("verMaterial", "/contenidos/:id/ver", {
      params: { id: Id },
      success: MaterialParaVer,
      error: ContenidoNoEncontrado,
    }),
  )
  .add(
    HttpApiEndpoint.get("reglaPin", "/config/regla-pin", {
      success: ReglaPin,
      error: ContenidoNoEncontrado,
    }),
  )
  .add(
    HttpApiEndpoint.post("verificarLenguaje", "/lenguaje-claro/verificar", {
      payload: TextoAVerificar,
      success: Schema.Array(Hallazgo),
    }),
  )
  .prefix(CATALOGO_PREFIX) {}

/**
 * Test users of the console, until the login of E01 exists. The server only accepts this header
 * when `CATALOGO_USUARIOS_PRUEBA=true`; otherwise every console endpoint answers 401.
 */
export const UsuarioPrueba = Schema.Literals(["autor", "revisor", "cuidador"]);
const identidad = { "x-usuario-prueba": Schema.optionalKey(UsuarioPrueba) };

const erroresDeAcceso = [UsuarioNoIdentificado, RolNoAutorizado, ContenidoNoEncontrado] as const;
const erroresDelFlujo = [
  ...erroresDeAcceso,
  NoEsElAutor,
  TransicionNoPermitida,
  RevisorEsAutor,
  ListaDeChequeoIncompleta,
] as const;

/**
 * Registration and approval in the console (scope §3.7): drafts in any status, checklist, review,
 * publish, retire, history and bulk import. Authors create and send; reviewers send back, publish
 * and retire, never what they created.
 */
export class CatalogoRegistroGroup extends HttpApiGroup.make("CatalogoRegistro")
  .add(
    HttpApiEndpoint.get("listar", "/contenidos", {
      headers: identidad,
      query: { estado: Schema.optionalKey(EstadoContenido) },
      success: Schema.Array(Contenido),
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.get("obtener", "/contenidos/:id", {
      headers: identidad,
      params: { id: Id },
      success: Contenido,
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.post("crear", "/contenidos", {
      headers: identidad,
      payload: DatosContenido,
      success: Contenido,
      error: [...erroresDeAcceso, BorradorExistente],
    }),
  )
  .add(
    HttpApiEndpoint.put("editar", "/contenidos/:id", {
      headers: identidad,
      params: { id: Id },
      payload: DatosContenido,
      success: Contenido,
      error: erroresDelFlujo,
    }),
  )
  .add(
    HttpApiEndpoint.get("listaDeChequeo", "/contenidos/:id/lista-chequeo", {
      headers: identidad,
      params: { id: Id },
      success: ResultadoChequeo,
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.post("enviarARevision", "/contenidos/:id/enviar-revision", {
      headers: identidad,
      params: { id: Id },
      success: Contenido,
      error: erroresDelFlujo,
    }),
  )
  .add(
    HttpApiEndpoint.post("devolver", "/contenidos/:id/devolver", {
      headers: identidad,
      params: { id: Id },
      payload: ComentarioDevolucion,
      success: Contenido,
      error: erroresDelFlujo,
    }),
  )
  .add(
    HttpApiEndpoint.post("publicar", "/contenidos/:id/publicar", {
      headers: identidad,
      params: { id: Id },
      success: Contenido,
      error: erroresDelFlujo,
    }),
  )
  .add(
    HttpApiEndpoint.post("retirar", "/contenidos/:id/retirar", {
      headers: identidad,
      params: { id: Id },
      payload: MotivoRetiro,
      success: Contenido,
      error: erroresDelFlujo,
    }),
  )
  .add(
    HttpApiEndpoint.get("historial", "/contenidos/:id/historial", {
      headers: identidad,
      params: { id: Id },
      success: Schema.Array(RevisionContenido),
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.post("solicitarCarga", "/contenidos/:id/archivos", {
      headers: identidad,
      params: { id: Id },
      payload: SolicitudCarga,
      success: CargaAutorizada,
      error: [...erroresDeAcceso, EvidenciaInvalida, NoEsElAutor, TransicionNoPermitida],
    }),
  )
  .add(
    HttpApiEndpoint.post("confirmarCarga", "/archivos/:id/confirmar", {
      headers: identidad,
      params: { id: Id },
      success: Archivo,
      error: [...erroresDeAcceso, NoEsElAutor, TransicionNoPermitida],
    }),
  )
  .add(
    HttpApiEndpoint.get("listarArchivos", "/contenidos/:id/archivos", {
      headers: identidad,
      params: { id: Id },
      success: Schema.Array(Archivo),
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.post("subirEvidencia", "/contenidos/:id/evidencias", {
      headers: identidad,
      params: { id: Id },
      payload: NuevaEvidencia,
      success: Archivo,
      error: [...erroresDeAcceso, EvidenciaInvalida],
    }),
  )
  .add(
    HttpApiEndpoint.get("descargarEvidencia", "/evidencias/:id", {
      headers: identidad,
      params: { id: Id },
      success: EvidenciaDescargada,
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.get("listarPermisos", "/contenidos/:id/permisos", {
      headers: identidad,
      params: { id: Id },
      success: Schema.Array(PermisoConEstado),
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.post("registrarPermiso", "/contenidos/:id/permisos", {
      headers: identidad,
      params: { id: Id },
      payload: NuevoPermiso,
      success: PermisoConEstado,
      error: [...erroresDeAcceso, EvidenciaInvalida, PermisoInvalido, PermisoNoEncontrado],
    }),
  )
  .add(
    HttpApiEndpoint.post("revocarPermiso", "/permisos/:id/revocar", {
      headers: identidad,
      params: { id: Id },
      payload: MotivoRevocacion,
      success: PermisoConEstado,
      error: [...erroresDeAcceso, PermisoInvalido, PermisoNoEncontrado],
    }),
  )
  .add(
    HttpApiEndpoint.post("revisarVencimientos", "/vencimientos", {
      headers: identidad,
      success: ResumenVencimientos,
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.post("importar", "/importar", {
      headers: identidad,
      payload: Schema.Array(Schema.Unknown),
      success: ResumenCarga,
      error: [...erroresDeAcceso, SemillaInvalida],
    }),
  )
  .prefix(`${CATALOGO_PREFIX}/consola`) {}

/**
 * What the caregiver does with catalog content (scope §5.1): report progress on material, possibly
 * in batches after being offline, and follow a micro-course.
 */
export class CatalogoCuidadorGroup extends HttpApiGroup.make("CatalogoCuidador")
  .add(
    HttpApiEndpoint.post("registrarProgreso", "/progreso", {
      headers: identidad,
      payload: Schema.Array(AvanceContenido),
      success: ResultadoAvances,
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.get("curso", "/cursos/:id", {
      headers: identidad,
      params: { id: Id },
      success: CursoConAvance,
      error: erroresDeAcceso,
    }),
  )
  .prefix(CATALOGO_PREFIX) {}

const erroresDeSesion = [UsuarioNoIdentificado, RolNoAutorizado, SesionNoEncontrada] as const;

/**
 * Sessions in the console: the EHS team (autor or revisor) schedules in-person, live online and
 * self-study sessions with catalog content, cancels them, sees who registered and takes attendance.
 */
export class SesionesConsolaGroup extends HttpApiGroup.make("SesionesConsola")
  .add(
    HttpApiEndpoint.get("listar", "/sesiones", {
      headers: identidad,
      success: Schema.Array(SesionConCupo),
      error: erroresDeSesion,
    }),
  )
  .add(
    HttpApiEndpoint.post("programar", "/sesiones", {
      headers: identidad,
      payload: DatosSesion,
      success: Sesion,
      error: [...erroresDeSesion, SesionInvalida],
    }),
  )
  .add(
    HttpApiEndpoint.get("obtener", "/sesiones/:id", {
      headers: identidad,
      params: { id: Id },
      success: SesionDetalle,
      error: erroresDeSesion,
    }),
  )
  .add(
    HttpApiEndpoint.post("cancelar", "/sesiones/:id/cancelar", {
      headers: identidad,
      params: { id: Id },
      payload: MotivoCancelacion,
      success: Sesion,
      error: [...erroresDeSesion, InscripcionNoPermitida],
    }),
  )
  .add(
    HttpApiEndpoint.get("inscripciones", "/sesiones/:id/inscripciones", {
      headers: identidad,
      params: { id: Id },
      success: Schema.Array(Inscripcion),
      error: erroresDeSesion,
    }),
  )
  .add(
    HttpApiEndpoint.post("marcarAsistencia", "/sesiones/:id/asistencia", {
      headers: identidad,
      params: { id: Id },
      payload: MarcaAsistencia,
      success: Inscripcion,
      error: [...erroresDeSesion, InscripcionNoPermitida],
    }),
  )
  .add(
    HttpApiEndpoint.get("participantes", "/sesiones/:id/participantes", {
      headers: identidad,
      params: { id: Id },
      success: Schema.Array(Participante),
      error: erroresDeSesion,
    }),
  )
  .add(
    HttpApiEndpoint.post("aprobar", "/sesiones/:id/aprobar", {
      headers: identidad,
      params: { id: Id },
      success: Sesion,
      error: [...erroresDeSesion, InscripcionNoPermitida],
    }),
  )
  .add(
    HttpApiEndpoint.post("rechazar", "/sesiones/:id/rechazar", {
      headers: identidad,
      params: { id: Id },
      payload: MotivoCancelacion,
      success: Sesion,
      error: [...erroresDeSesion, InscripcionNoPermitida],
    }),
  )
  .prefix(`${CATALOGO_PREFIX}/consola`) {}

/**
 * Sessions for the caregiver: what is open, its content, and registering or cancelling. A full
 * session puts the caregiver in line; cancelling gives the seat to the first in line.
 */
export class SesionesCuidadorGroup extends HttpApiGroup.make("SesionesCuidador")
  .add(
    HttpApiEndpoint.get("disponibles", "/sesiones", {
      headers: identidad,
      success: Schema.Array(SesionConCupo),
      error: erroresDeSesion,
    }),
  )
  .add(
    HttpApiEndpoint.get("detalle", "/sesiones/:id", {
      headers: identidad,
      params: { id: Id },
      success: SesionDetalle,
      error: erroresDeSesion,
    }),
  )
  .add(
    HttpApiEndpoint.post("inscribirse", "/sesiones/:id/inscripcion", {
      headers: identidad,
      params: { id: Id },
      success: Inscripcion,
      error: [...erroresDeSesion, InscripcionNoPermitida],
    }),
  )
  .add(
    HttpApiEndpoint.post("cancelarInscripcion", "/sesiones/:id/cancelar-inscripcion", {
      headers: identidad,
      params: { id: Id },
      success: Inscripcion,
      error: [...erroresDeSesion, InscripcionNoPermitida],
    }),
  )
  .prefix(CATALOGO_PREFIX) {}

const erroresDeRuta = [UsuarioNoIdentificado, RolNoAutorizado] as const;

/**
 * The caregiver's learning route (Mi Ruta, E03): the map of the matrix with their progress, the
 * streak and badges, what to do at each stop, and "Catarsis" to share how they feel, what they
 * would improve, challenging situations, and private WhatsApp voice catharses.
 */
export class MiRutaGroup extends HttpApiGroup.make("MiRuta")
  .add(
    HttpApiEndpoint.get("ruta", "/mi-ruta", {
      headers: identidad,
      success: RutaAprendizaje,
      error: erroresDeRuta,
    }),
  )
  .add(
    HttpApiEndpoint.get("parada", "/mi-ruta/paradas/:tema/:ciclo", {
      headers: identidad,
      params: { tema: CodigoTema, ciclo: Ciclo },
      success: ParadaDetalle,
      error: erroresDeRuta,
    }),
  )
  .add(
    HttpApiEndpoint.post("registrarEntradaCatarsis", "/mi-ruta/catarsis/entradas", {
      headers: identidad,
      payload: NuevaEntradaCatarsis,
      success: EntradaCatarsisGuardada,
      error: erroresDeRuta,
    }),
  )
  .add(
    HttpApiEndpoint.get("misEntradasCatarsis", "/mi-ruta/catarsis/entradas", {
      headers: identidad,
      success: Schema.Array(EntradaCatarsisMia),
      error: erroresDeRuta,
    }),
  )
  .add(
    HttpApiEndpoint.get("misCatarsis", "/mi-ruta/catarsis", {
      headers: identidad,
      success: Schema.Array(CatarsisMia),
      error: erroresDeRuta,
    }),
  )
  .add(
    HttpApiEndpoint.delete("borrarCatarsis", "/mi-ruta/catarsis/:id", {
      headers: identidad,
      params: { id: Id },
      success: CatarsisBorrada,
      error: erroresDeRuta,
    }),
  )
  .add(
    HttpApiEndpoint.get("miTelefono", "/mi-ruta/telefono", {
      headers: identidad,
      success: AsignacionTelefono,
      error: erroresDeRuta,
    }),
  )
  .add(
    HttpApiEndpoint.put("vincularTelefono", "/mi-ruta/telefono", {
      headers: identidad,
      payload: AsignacionTelefono,
      success: AsignacionTelefono,
      error: [...erroresDeRuta, TelefonoYaVinculado],
    }),
  )
  .prefix(CATALOGO_PREFIX) {}

/** What the EHS team reads from "Catarsis": totals of feelings, voice catharsis sentiments, and anonymous texts. */
export class CatarsisConsolaGroup extends HttpApiGroup.make("CatarsisConsola")
  .add(
    HttpApiEndpoint.get("resumen", "/catarsis", {
      headers: identidad,
      success: ResumenCatarsis,
      error: erroresDeRuta,
    }),
  )
  .add(
    HttpApiEndpoint.get("sentimientos", "/sentimientos", {
      headers: identidad,
      success: ResumenSentimientosCatarsis,
      error: erroresDeRuta,
    }),
  )
  .prefix(`${CATALOGO_PREFIX}/consola`) {}

const erroresDeLider = [UsuarioNoIdentificado, RolNoAutorizado, SinEntidad] as const;

/**
 * The entity leader: totals of their entity (rule 1: only from 5 people), the content the EHS team
 * enabled for leaders, AI recommendations, and sessions and self-study courses for their entity.
 * In-person sessions wait for a trainer's or admin's approval.
 */
export class LiderGroup extends HttpApiGroup.make("Lider")
  .add(
    HttpApiEndpoint.get("resumen", "/lider/resumen", {
      headers: identidad,
      success: ResumenEntidad,
      error: erroresDeLider,
    }),
  )
  .add(
    HttpApiEndpoint.get("contenidos", "/lider/contenidos", {
      headers: identidad,
      success: Schema.Array(Contenido),
      error: erroresDeLider,
    }),
  )
  .add(
    HttpApiEndpoint.post("recomendar", "/lider/recomendacion", {
      headers: identidad,
      payload: PedidoRecomendacion,
      success: PropuestaSesion,
      error: erroresDeLider,
    }),
  )
  .add(
    HttpApiEndpoint.post("programar", "/lider/sesiones", {
      headers: identidad,
      payload: DatosSesion,
      success: Sesion,
      error: [...erroresDeLider, SesionInvalida, SesionNoEncontrada],
    }),
  )
  .add(
    HttpApiEndpoint.get("participantes", "/lider/sesiones/:id/participantes", {
      headers: identidad,
      params: { id: Id },
      success: Schema.Array(Participante),
      error: [...erroresDeLider, SesionNoEncontrada],
    }),
  )
  .add(
    HttpApiEndpoint.post("marcarAsistencia", "/lider/sesiones/:id/asistencia", {
      headers: identidad,
      params: { id: Id },
      payload: MarcaAsistencia,
      success: Inscripcion,
      error: [...erroresDeLider, SesionNoEncontrada, InscripcionNoPermitida],
    }),
  )
  .add(
    HttpApiEndpoint.post("cancelar", "/lider/sesiones/:id/cancelar", {
      headers: identidad,
      params: { id: Id },
      payload: MotivoCancelacion,
      success: Sesion,
      error: [...erroresDeLider, SesionNoEncontrada, InscripcionNoPermitida],
    }),
  )
  .add(
    HttpApiEndpoint.post("personalizar", "/lider/personalizar", {
      headers: identidad,
      payload: PedidoPersonalizacion,
      success: BorradorAdaptacion,
      error: [...erroresDeLider, ContenidoNoEncontrado, MaterialNoPersonalizable],
    }),
  )
  .add(
    HttpApiEndpoint.post("guardarAdaptacion", "/lider/sesiones/:id/adaptaciones", {
      headers: identidad,
      params: { id: Id },
      payload: DatosAdaptacion,
      success: AdaptacionSesion,
      error: [
        ...erroresDeLider,
        SesionNoEncontrada,
        ContenidoNoEncontrado,
        MaterialNoPersonalizable,
      ],
    }),
  )
  .prefix(CATALOGO_PREFIX) {}

/**
 * What the EHS team and the admin set up for leaders: which published content leaders may use,
 * the entities, and which entity each user belongs to (admin only).
 */
export class ConsolaLideresGroup extends HttpApiGroup.make("ConsolaLideres")
  .add(
    HttpApiEndpoint.get("habilitados", "/contenidos-lideres", {
      headers: identidad,
      success: Schema.Array(Id),
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.put("habilitar", "/contenidos-lideres/:id", {
      headers: identidad,
      params: { id: Id },
      payload: HabilitacionLider,
      success: HabilitacionLider,
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.get("entidades", "/entidades", {
      headers: identidad,
      success: Schema.Array(Entidad),
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.get("miembros", "/entidades/miembros", {
      headers: identidad,
      success: Schema.Array(MiembroEntidad),
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.put("asignar", "/entidades/miembros/:usuarioId", {
      headers: identidad,
      params: { usuarioId: Schema.NonEmptyString },
      payload: AsignacionEntidad,
      success: AsignacionEntidad,
      error: [...erroresDeAcceso, SinEntidad],
    }),
  )
  .add(
    HttpApiEndpoint.get("telefonos", "/telefonos", {
      headers: identidad,
      success: Schema.Array(VinculoTelefonoUsuario),
      error: erroresDeAcceso,
    }),
  )
  .add(
    HttpApiEndpoint.put("asignarTelefono", "/telefonos/:usuarioId", {
      headers: identidad,
      params: { usuarioId: Schema.NonEmptyString },
      payload: AsignacionTelefono,
      success: AsignacionTelefono,
      error: erroresDeAcceso,
    }),
  )
  .prefix(`${CATALOGO_PREFIX}/consola`) {}

/**
 * The catalog API. It is separate from `GovtechApi` because it needs the catalog database: it is
 * served where that database is reachable (Bun locally, Azure Container Apps), not by the
 * stateless Cloudflare Worker.
 */
export class CatalogoApi extends HttpApi.make("CatalogoApi")
  .add(CatalogoLecturaGroup)
  .add(CatalogoRegistroGroup)
  .add(CatalogoCuidadorGroup)
  .add(SesionesConsolaGroup)
  .add(SesionesCuidadorGroup)
  .add(MiRutaGroup)
  .add(CatarsisConsolaGroup)
  .add(LiderGroup)
  .add(ConsolaLideresGroup) {}
