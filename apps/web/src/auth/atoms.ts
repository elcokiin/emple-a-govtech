import {
  ListaUsuariosAdmin,
  UsuarioAutenticado,
  normalizarRolUsuario,
  type RolUsuario,
} from "@govtech/domain/auth";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";
import { authClient } from "./cliente.ts";

/** Auth error returned by Better Auth endpoints or network failure. */
export class ErrorAuth extends Schema.TaggedError<ErrorAuth>()("ErrorAuth", {
  mensaje: Schema.String,
}) {}

const mensajeError = (codigo: string | undefined, respaldo: string): string => {
  switch (codigo) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "El correo o la contraseña no coinciden.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Ya existe una cuenta con ese correo.";
    case "BANNED_USER":
      return "Tu cuenta está bloqueada. Comunícate con un administrador.";
    case "PASSWORD_TOO_SHORT":
      return "La contraseña debe tener al menos 8 caracteres.";
    case "FORBIDDEN":
    case "YOU_ARE_NOT_ALLOWED_TO_LIST_USERS":
    case "YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS":
    case "YOU_ARE_NOT_ALLOWED_TO_SET_USERS_ROLE":
    case "YOU_ARE_NOT_ALLOWED_TO_BAN_USERS":
    case "YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS":
      return "Tu rol no tiene permiso para realizar esta acción.";
    default:
      return respaldo;
  }
};

const aFechaIso = (valor: Date | string | undefined): string | undefined => {
  if (valor === undefined) return undefined;
  return valor instanceof Date ? valor.toISOString() : valor;
};

const aUsuarioAutenticado = (usuario: {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role?: string | null | undefined;
  readonly banned?: boolean | null | undefined;
  readonly banReason?: string | null | undefined;
  readonly createdAt?: Date | string | undefined;
}): UsuarioAutenticado => {
  const fecha = aFechaIso(usuario.createdAt);
  if (fecha === undefined) {
    return new UsuarioAutenticado({
      id: usuario.id,
      name: usuario.name,
      email: usuario.email,
      role: normalizarRolUsuario(usuario.role),
      banned: usuario.banned ?? null,
      banReason: usuario.banReason ?? null,
    });
  }
  return new UsuarioAutenticado({
    id: usuario.id,
    name: usuario.name,
    email: usuario.email,
    role: normalizarRolUsuario(usuario.role),
    banned: usuario.banned ?? null,
    banReason: usuario.banReason ?? null,
    createdAt: fecha,
  });
};

const cargarSesion = Effect.gen(function* () {
  const respuesta = yield* Effect.tryPromise({
    try: () => authClient.getSession(),
    catch: () => new ErrorAuth({ mensaje: "No pudimos consultar tu sesión." }),
  });
  if (respuesta.error !== null) {
    return yield* new ErrorAuth({
      mensaje: mensajeError(respuesta.error.code, "No pudimos consultar tu sesión."),
    });
  }
  const datos = respuesta.data;
  if (datos === null) {
    return Option.none<UsuarioAutenticado>();
  }
  return Option.some(aUsuarioAutenticado(datos.user));
});

/** Current authenticated user from Better Auth (`Option.none()` when signed out). */
export const sesionAtom = Atom.make(cargarSesion).pipe(
  Atom.withLabel("auth/sesion"),
  Atom.keepAlive,
);

/** Signs out the current user and refreshes the session atom. */
export const cerrarSesionAtom = Atom.fn<void>()((_, get) =>
  Effect.gen(function* () {
    yield* Effect.tryPromise({
      try: () => authClient.signOut(),
      catch: () => new ErrorAuth({ mensaje: "No pudimos cerrar la sesión." }),
    });
    window.history.pushState({}, "", "?");
    window.dispatchEvent(new PopStateEvent("popstate"));
    get.refresh(sesionAtom);
  }),
);

/** Refreshes `sesionAtom` after a successful login or registration from an XState machine. */
export const refrescarSesionAtom = Atom.fn<void>()((_, get) =>
  Effect.sync(() => {
    get.refresh(sesionAtom);
  }),
);

const cargarUsuariosAdmin = Effect.gen(function* () {
  const respuesta = yield* Effect.tryPromise({
    try: () => authClient.admin.listUsers({ query: { limit: 100 } }),
    catch: () => new ErrorAuth({ mensaje: "No pudimos cargar el listado de usuarios." }),
  });
  if (respuesta.error !== null) {
    return yield* new ErrorAuth({
      mensaje: mensajeError(respuesta.error.code, "No pudimos cargar el listado de usuarios."),
    });
  }
  const lista = respuesta.data.users.map(aUsuarioAutenticado);
  return yield* Schema.decodeUnknownEffect(ListaUsuariosAdmin)({
    users: lista,
    total: respuesta.data.total,
  }).pipe(Effect.mapError(() => new ErrorAuth({ mensaje: "La lista de usuarios no es válida." })));
});

/** All registered users, readable only by `admin`. */
export const usuariosAdminAtom = Atom.make(cargarUsuariosAdmin).pipe(
  Atom.withLabel("admin/usuarios"),
);

export interface NuevoUsuarioAdmin {
  readonly nombre: string;
  readonly correo: string;
  readonly contrasena: string;
  readonly rol: RolUsuario;
}

/** Creates a new user with one of the three roles (`servidor`, `entrenador`, `admin`). */
export const crearUsuarioAdminAtom = Atom.fn<NuevoUsuarioAdmin>()((entrada, get) =>
  Effect.gen(function* () {
    const respuesta = yield* Effect.tryPromise({
      try: () =>
        authClient.admin.createUser({
          name: entrada.nombre,
          email: entrada.correo,
          password: entrada.contrasena,
          role: entrada.rol,
        }),
      catch: () => new ErrorAuth({ mensaje: "No pudimos crear el usuario." }),
    });
    if (respuesta.error !== null) {
      return yield* new ErrorAuth({
        mensaje: mensajeError(respuesta.error.code, "No pudimos crear el usuario."),
      });
    }
    get.refresh(usuariosAdminAtom);
    return aUsuarioAutenticado(respuesta.data.user);
  }),
);

export interface CambioRolAdmin {
  readonly userId: string;
  readonly rol: RolUsuario;
}

/** Updates a user's role (`servidor`, `entrenador`, `admin`). */
export const cambiarRolAdminAtom = Atom.fn<CambioRolAdmin>()((entrada, get) =>
  Effect.gen(function* () {
    const respuesta = yield* Effect.tryPromise({
      try: () =>
        authClient.admin.setRole({
          userId: entrada.userId,
          role: entrada.rol,
        }),
      catch: () => new ErrorAuth({ mensaje: "No pudimos actualizar el rol del usuario." }),
    });
    if (respuesta.error !== null) {
      return yield* new ErrorAuth({
        mensaje: mensajeError(respuesta.error.code, "No pudimos actualizar el rol del usuario."),
      });
    }
    get.refresh(usuariosAdminAtom);
    return true;
  }),
);

export interface BloqueoUsuarioAdmin {
  readonly userId: string;
  readonly bloquear: boolean;
  readonly motivo: string;
}

/** Bans or unbans a user account. */
export const alternarBloqueoAdminAtom = Atom.fn<BloqueoUsuarioAdmin>()((entrada, get) =>
  Effect.gen(function* () {
    const respuesta = yield* Effect.tryPromise({
      try: () =>
        entrada.bloquear
          ? authClient.admin.banUser({
              userId: entrada.userId,
              banReason:
                entrada.motivo !== "" ? entrada.motivo : "Acceso suspendido por administración",
            })
          : authClient.admin.unbanUser({
              userId: entrada.userId,
            }),
      catch: () =>
        new ErrorAuth({
          mensaje: entrada.bloquear
            ? "No pudimos bloquear al usuario."
            : "No pudimos reactivar al usuario.",
        }),
    });
    if (respuesta.error !== null) {
      return yield* new ErrorAuth({
        mensaje: mensajeError(
          respuesta.error.code,
          entrada.bloquear ? "No pudimos bloquear al usuario." : "No pudimos reactivar al usuario.",
        ),
      });
    }
    get.refresh(usuariosAdminAtom);
    return true;
  }),
);

/** Permanently deletes a user account. */
export const eliminarUsuarioAdminAtom = Atom.fn<string>()((userId, get) =>
  Effect.gen(function* () {
    const respuesta = yield* Effect.tryPromise({
      try: () => authClient.admin.removeUser({ userId }),
      catch: () => new ErrorAuth({ mensaje: "No pudimos eliminar el usuario." }),
    });
    if (respuesta.error !== null) {
      return yield* new ErrorAuth({
        mensaje: mensajeError(respuesta.error.code, "No pudimos eliminar el usuario."),
      });
    }
    get.refresh(usuariosAdminAtom);
    return true;
  }),
);

/** Signs in with email/password for use in XState `fromPromise` actors. */
export async function iniciarSesionConCorreo(entrada: {
  readonly correo: string;
  readonly contrasena: string;
}): Promise<UsuarioAutenticado> {
  const respuesta = await authClient.signIn.email({
    email: entrada.correo.trim(),
    password: entrada.contrasena,
  });
  if (respuesta.error !== null) {
    throw new Error(
      mensajeError(respuesta.error.code, "No pudimos iniciar sesión. Revisa tus credenciales."),
    );
  }
  return aUsuarioAutenticado(respuesta.data.user);
}

/** Registers a new `servidor` account with email/password for use in XState `fromPromise` actors. */
export async function registrarCuentaServidor(entrada: {
  readonly nombre: string;
  readonly correo: string;
  readonly contrasena: string;
}): Promise<UsuarioAutenticado> {
  const respuesta = await authClient.signUp.email({
    name: entrada.nombre.trim(),
    email: entrada.correo.trim(),
    password: entrada.contrasena,
  });
  if (respuesta.error !== null) {
    throw new Error(
      mensajeError(respuesta.error.code, "No pudimos crear la cuenta. Intenta con otro correo."),
    );
  }
  return aUsuarioAutenticado(respuesta.data.user);
}
