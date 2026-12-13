import * as Schema from "effect/Schema";
import type { RolCatalogo } from "./catalogo/registro.ts";

/** Application roles managed through Better Auth. */
export const RolUsuario = Schema.Literals(["servidor", "lider", "entrenador", "admin"]);
export type RolUsuario = typeof RolUsuario.Type;

export const NOMBRE_ROL = {
  servidor: "Servidor público",
  lider: "Líder de entidad",
  entrenador: "Entrenador",
  admin: "Administrador",
} satisfies { readonly [Rol in RolUsuario]: string };

export const DESCRIPCION_ROL = {
  servidor: "Explora el catálogo, sigue microcursos y practica en el simulador de forma privada.",
  lider:
    "Ve los totales de su entidad y crea sesiones y cursos para su equipo con contenido habilitado.",
  entrenador: "Gestiona contenidos del catálogo, aprueba revisiones y consulta cifras agregadas.",
  admin: "Administra usuarios, asigna roles y controla el acceso a la plataforma.",
} satisfies { readonly [Rol in RolUsuario]: string };

/** Authenticated user returned by Better Auth session and admin user listing. */
export class UsuarioAutenticado extends Schema.Class<UsuarioAutenticado>("UsuarioAutenticado")({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  role: RolUsuario,
  banned: Schema.optionalKey(Schema.NullOr(Schema.Boolean)),
  banReason: Schema.optionalKey(Schema.NullOr(Schema.String)),
  createdAt: Schema.optionalKey(Schema.String),
}) {}

export const ListaUsuariosAdmin = Schema.Struct({
  users: Schema.Array(UsuarioAutenticado),
  total: Schema.Number,
});
export type ListaUsuariosAdmin = typeof ListaUsuariosAdmin.Type;

/**
 * Normalizes a raw Better Auth role string (which may be comma-separated or missing) into one of
 * the three application roles. Defaults to `servidor` when unrecognized.
 */
export const normalizarRolUsuario = (valor: string | null | undefined): RolUsuario => {
  if (valor === null || valor === undefined) return "servidor";
  const partes = valor
    .split(",")
    .map((parte) => parte.trim())
    .filter((parte) => parte !== "");
  if (partes.includes("admin")) return "admin";
  if (partes.includes("entrenador")) return "entrenador";
  if (partes.includes("lider")) return "lider";
  return "servidor";
};

/**
 * Maps an application role to the internal catalog roles required by `FlujoContenido` and
 * `ProgresoServicio`.
 */
export const aRolesCatalogo = (rol: RolUsuario): readonly [RolCatalogo, ...RolCatalogo[]] => {
  switch (rol) {
    case "admin":
      return ["autor", "revisor", "cuidador"];
    case "entrenador":
      return ["autor", "revisor", "cuidador"];
    case "lider":
      return ["lider"];
    case "servidor":
      return ["cuidador"];
  }
};

export const puedeGestionarCatalogo = (rol: RolUsuario): boolean =>
  rol === "entrenador" || rol === "admin";

export const esLider = (rol: RolUsuario): boolean => rol === "lider";

export const puedeGestionarUsuarios = (rol: RolUsuario): boolean => rol === "admin";

export const puedeVerPanelEntrenador = (rol: RolUsuario): boolean =>
  rol === "entrenador" || rol === "admin";
