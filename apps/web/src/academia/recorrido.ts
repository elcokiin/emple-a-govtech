import type { RolUsuario } from "@govtech/domain/auth";

/** One stop of the end-to-end tour; `vista` is the screen it opens ("" = the role's home). */
export interface PasoRecorrido {
  readonly titulo: string;
  readonly que: string;
  readonly vista: string;
  /** Roles whose side menu reaches this screen. */
  readonly roles: ReadonlyArray<RolUsuario>;
}

export interface EtapaRecorrido {
  readonly id: "servidor" | "lider" | "entrenador" | "admin";
  readonly quien: string;
  readonly para: string;
  readonly pasos: ReadonlyArray<PasoRecorrido>;
}

const SERVIDOR: ReadonlyArray<RolUsuario> = ["servidor"];
const SIMULADOR: ReadonlyArray<RolUsuario> = ["servidor", "entrenador", "admin"];
const CATALOGO: ReadonlyArray<RolUsuario> = ["entrenador", "admin"];

/** The whole product in the order it is lived: learn and practice, organize, curate, administer. */
export const RECORRIDO: ReadonlyArray<EtapaRecorrido> = [
  {
    id: "servidor",
    quien: "Servidor público",
    para: "Aprende, practica y atiende mejor",
    pasos: [
      {
        titulo: "Inicio",
        que: "Tus accesos del día en un solo lugar.",
        vista: "",
        roles: SERVIDOR,
      },
      {
        titulo: "Mi ruta",
        que: "Mapa por ciclos, el siguiente paso marcado y tu avance hacia el PIN.",
        vista: "ruta",
        roles: SERVIDOR,
      },
      {
        titulo: "Reto diario",
        que: "Cinco tarjetas del Manual V3 en unos 3 minutos. Suma a tu racha.",
        vista: "reto-diario",
        roles: SERVIDOR,
      },
      {
        titulo: "Explorar catálogo",
        que: "Protocolos, materiales y microcursos, cada uno con su fuente.",
        vista: "temas",
        roles: ["servidor", "lider", "entrenador", "admin"],
      },
      {
        titulo: "Practicar",
        que: "Conversa por chat o por voz con un ciudadano simulado.",
        vista: "practicar",
        roles: SIMULADOR,
      },
      {
        titulo: "Devolución privada",
        que: "Qué hiciste bien y un paso para mejorar. Solo la ves tú.",
        vista: "historial",
        roles: SIMULADOR,
      },
      {
        titulo: "Copiloto",
        que: "Durante la atención: pasos del protocolo y a quién acudir.",
        vista: "copiloto",
        roles: SERVIDOR,
      },
      {
        titulo: "Sesiones",
        que: "Inscríbete a sesiones; cada asistencia suma a tu PIN.",
        vista: "sesiones",
        roles: SERVIDOR,
      },
      {
        titulo: "Insignias y racha",
        que: "Logros por hitos de tu ruta. No se pierden.",
        vista: "insignias",
        roles: SERVIDOR,
      },
      {
        titulo: "Cuéntame",
        que: "Tu espacio privado para desahogarte, también por WhatsApp.",
        vista: "cuentame",
        roles: SERVIDOR,
      },
      {
        titulo: "Avisos por WhatsApp",
        que: "Recordatorios de tu ruta y tus sesiones, si los activas.",
        vista: "avisos",
        roles: SERVIDOR,
      },
    ],
  },
  {
    id: "lider",
    quien: "Líder de entidad",
    para: "Acompaña a su equipo sin vigilar a nadie",
    pasos: [
      {
        titulo: "Mi entidad",
        que: "Totales de tu equipo, nunca los resultados de una persona.",
        vista: "",
        roles: ["lider"],
      },
      {
        titulo: "Crear sesión o curso",
        que: "La IA propone con base en el catálogo; tú decides.",
        vista: "nueva-sesion",
        roles: ["lider"],
      },
      {
        titulo: "Sesiones y cursos",
        que: "Lo que programaste, quién se inscribió y quién asistió.",
        vista: "sesiones",
        roles: ["lider"],
      },
    ],
  },
  {
    id: "entrenador",
    quien: "Entrenador",
    para: "Cuida el contenido y mira el avance agregado",
    pasos: [
      {
        titulo: "Panel del entrenador",
        que: "Indicadores agregados y prioridades de la matriz.",
        vista: "entrenador",
        roles: CATALOGO,
      },
      {
        titulo: "Registrar contenido",
        que: "Sube protocolos, materiales y tarjetas con su fuente.",
        vista: "registrar",
        roles: CATALOGO,
      },
      {
        titulo: "Armar microcurso",
        que: "Ordena contenidos publicados en un curso corto.",
        vista: "nuevo-curso",
        roles: CATALOGO,
      },
      {
        titulo: "Revisión y permisos",
        que: "Nada se publica sin que una persona lo apruebe.",
        vista: "revision",
        roles: CATALOGO,
      },
      {
        titulo: "Programar sesiones",
        que: "Sesiones abiertas a todas las entidades.",
        vista: "sesiones",
        roles: CATALOGO,
      },
      {
        titulo: "Contenido para líderes",
        que: "Material que los líderes adaptan a su entidad.",
        vista: "contenido-lideres",
        roles: CATALOGO,
      },
      {
        titulo: "Cuéntame del equipo",
        que: "Solo cifras agregadas y autorizadas.",
        vista: "cuentame-equipo",
        roles: CATALOGO,
      },
    ],
  },
  {
    id: "admin",
    quien: "Administración",
    para: "Da acceso a las personas correctas",
    pasos: [
      {
        titulo: "Gestión de usuarios",
        que: "Roles y entidades de cada cuenta.",
        vista: "admin",
        roles: ["admin"],
      },
    ],
  },
];

/** The stage that describes what this role does. */
export const etapaDe = (rol: RolUsuario): EtapaRecorrido["id"] => rol;

/** Whether this role can open the screen from its own side menu. */
export const puedeAbrir = (paso: PasoRecorrido, rol: RolUsuario): boolean =>
  paso.roles.includes(rol);
