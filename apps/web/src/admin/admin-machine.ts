import type { RolUsuario, UsuarioAutenticado } from "@govtech/domain/auth";
import { assign, setup } from "xstate";

export type FiltroRolAdmin = "todos" | RolUsuario;
export type CampoNuevoUsuario = "nombre" | "correo" | "contrasena";

export interface AdminContext {
  readonly busqueda: string;
  readonly filtroRol: FiltroRolAdmin;
  readonly nombre: string;
  readonly correo: string;
  readonly contrasena: string;
  readonly rol: RolUsuario;
  readonly errorFormulario: string | null;
  readonly confirmandoEliminarId: string | null;
}

export type AdminEvent =
  | { readonly type: "buscar"; readonly valor: string }
  | { readonly type: "filtrarRol"; readonly rol: FiltroRolAdmin }
  | { readonly type: "campo"; readonly campo: CampoNuevoUsuario; readonly valor: string }
  | { readonly type: "rolNuevo"; readonly rol: RolUsuario }
  | { readonly type: "errorFormulario"; readonly mensaje: string | null }
  | { readonly type: "limpiarFormulario" }
  | { readonly type: "pedirEliminar"; readonly userId: string }
  | { readonly type: "cancelarEliminar" };

export const validarNuevoUsuario = (
  contexto: Pick<AdminContext, "nombre" | "correo" | "contrasena">,
): string | null => {
  if (contexto.nombre.trim().length < 2) {
    return "Escribe el nombre completo del usuario.";
  }
  const correo = contexto.correo.trim();
  if (correo === "" || !correo.includes("@")) {
    return "Escribe un correo electrónico válido.";
  }
  if (contexto.contrasena.length < 8) {
    return "La contraseña temporal debe tener al menos 8 caracteres.";
  }
  return null;
};

export const filtrarUsuarios = (
  usuarios: ReadonlyArray<UsuarioAutenticado>,
  busqueda: string,
  filtroRol: FiltroRolAdmin,
): ReadonlyArray<UsuarioAutenticado> => {
  const texto = busqueda.trim().toLowerCase();
  return usuarios.filter((usuario) => {
    if (filtroRol !== "todos" && usuario.role !== filtroRol) {
      return false;
    }
    if (texto === "") {
      return true;
    }
    return (
      usuario.name.toLowerCase().includes(texto) || usuario.email.toLowerCase().includes(texto)
    );
  });
};

const INICIAL: AdminContext = {
  busqueda: "",
  filtroRol: "todos",
  nombre: "",
  correo: "",
  contrasena: "",
  rol: "servidor",
  errorFormulario: null,
  confirmandoEliminarId: null,
};

const adminSetup = setup<AdminContext, AdminEvent>({});

/**
 * UI state machine for the admin user management console: search, role filtering, new-user form
 * fields, and two-step delete confirmation without React state hooks.
 */
export const adminMachine = adminSetup.createMachine({
  id: "adminUsuarios",
  initial: "activo",
  context: INICIAL,
  states: {
    activo: {
      on: {
        buscar: {
          actions: assign({ busqueda: ({ event }) => event.valor }),
        },
        filtrarRol: {
          actions: assign({ filtroRol: ({ event }) => event.rol }),
        },
        campo: {
          actions: assign(({ event }) => ({
            [event.campo]: event.valor,
            errorFormulario: null,
          })),
        },
        rolNuevo: {
          actions: assign({ rol: ({ event }) => event.rol, errorFormulario: null }),
        },
        errorFormulario: {
          actions: assign({ errorFormulario: ({ event }) => event.mensaje }),
        },
        limpiarFormulario: {
          actions: assign({
            nombre: "",
            correo: "",
            contrasena: "",
            rol: "servidor",
            errorFormulario: null,
          }),
        },
        pedirEliminar: {
          actions: assign({ confirmandoEliminarId: ({ event }) => event.userId }),
        },
        cancelarEliminar: {
          actions: assign({ confirmandoEliminarId: null }),
        },
      },
    },
  },
});
