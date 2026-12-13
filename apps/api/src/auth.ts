import { UsuarioAutenticado, normalizarRolUsuario, type RolUsuario } from "@govtech/domain/auth";
import { AUTH_PREFIX } from "@govtech/domain/routes";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { getMigrations } from "better-auth/db/migration";
import { admin } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import type * as Headers from "effect/http/Headers";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as SqlClient from "effect/sql/SqlClient";
import { crearKyselyDesdeSqlClient } from "./kysely-sql-client.ts";

const statement = {
  ...defaultStatements,
} as const;

export const controlAcceso = createAccessControl(statement);

export const rolServidor = controlAcceso.newRole({});
export const rolLider = controlAcceso.newRole({});
export const rolEntrenador = controlAcceso.newRole({});
export const rolAdmin = controlAcceso.newRole({
  ...adminAc.statements,
});

export interface CuentaDemo {
  readonly nombre: string;
  readonly correo: string;
  readonly contrasena: string;
  readonly rol: RolUsuario;
}

/**
 * Demo accounts seeded on startup so the three roles can be tried immediately in local dev and
 * tests. Fictional identities only (business rule 8).
 */
export const CUENTAS_DEMO: ReadonlyArray<CuentaDemo> = [
  {
    nombre: "Camila Torres (Demo)",
    correo: "servidor@bogota.gov.co",
    contrasena: "Cuidadores2026!",
    rol: "servidor",
  },
  {
    nombre: "Andrés Molina (Demo)",
    correo: "lider@bogota.gov.co",
    contrasena: "Cuidadores2026!",
    rol: "lider",
  },
  {
    nombre: "Mateo Ríos (Demo)",
    correo: "entrenador@bogota.gov.co",
    contrasena: "Cuidadores2026!",
    rol: "entrenador",
  },
  {
    nombre: "Sofía Vargas (Demo)",
    correo: "revisor@bogota.gov.co",
    contrasena: "Cuidadores2026!",
    rol: "entrenador",
  },
  {
    nombre: "Laura Méndez (Demo)",
    correo: "admin@bogota.gov.co",
    contrasena: "Cuidadores2026!",
    rol: "admin",
  },
  {
    nombre: "Paula Gómez (Demo)",
    correo: "servidor2@bogota.gov.co",
    contrasena: "Cuidadores2026!",
    rol: "servidor",
  },
  {
    nombre: "Jorge Castillo (Demo)",
    correo: "servidor3@bogota.gov.co",
    contrasena: "Cuidadores2026!",
    rol: "servidor",
  },
  {
    nombre: "Natalia Ruiz (Demo)",
    correo: "servidor4@bogota.gov.co",
    contrasena: "Cuidadores2026!",
    rol: "servidor",
  },
  {
    nombre: "Diego Herrera (Demo)",
    correo: "servidor5@bogota.gov.co",
    contrasena: "Cuidadores2026!",
    rol: "servidor",
  },
];

const SECRETO_LOCAL = "cuidadores-bogota-secreto-local-no-usar-en-produccion-2026";

/** Origins allowed to call the API with cookies: local development plus `BETTER_AUTH_TRUSTED_ORIGINS`. */
export const origenesConfiables = (): Array<string> => {
  const base = [
    "http://127.0.0.1:3000",
    "http://localhost:3000",
    "http://127.0.0.1:3001",
    "http://localhost:3001",
  ];
  const extras = (process.env["BETTER_AUTH_TRUSTED_ORIGINS"] ?? "")
    .split(",")
    .map((valor) => valor.trim())
    .filter((valor) => valor !== "");
  return [...base, ...extras];
};

const crearInstanciaAuth = (database: BetterAuthOptions["database"]) =>
  betterAuth({
    database,
    baseURL: process.env["BETTER_AUTH_URL"] ?? "http://localhost:3001",
    basePath: AUTH_PREFIX,
    secret: process.env["BETTER_AUTH_SECRET"] ?? SECRETO_LOCAL,
    trustedOrigins: origenesConfiables(),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
    },
    advanced: {
      database: {
        generateId: "uuid",
      },
    },
    plugins: [
      admin({
        ac: controlAcceso,
        roles: {
          servidor: rolServidor,
          lider: rolLider,
          entrenador: rolEntrenador,
          admin: rolAdmin,
        },
        defaultRole: "servidor",
        adminRoles: ["admin"],
      }),
    ],
  });

type InstanciaAuth = ReturnType<typeof crearInstanciaAuth>;

const aWebHeaders = (cabeceras: Headers.Headers): globalThis.Headers => {
  const resultado = new globalThis.Headers();
  for (const [clave, valor] of Object.entries(cabeceras)) {
    if (valor !== undefined) {
      resultado.set(clave, valor);
    }
  }
  return resultado;
};

const sembrarCuentasDemo = (auth: InstanciaAuth, cuentas: ReadonlyArray<CuentaDemo>) =>
  Effect.forEach(
    cuentas,
    (cuenta) =>
      Effect.tryPromise({
        try: () =>
          auth.api.createUser({
            body: {
              name: cuenta.nombre,
              email: cuenta.correo,
              password: cuenta.contrasena,
              role: cuenta.rol,
            },
          }),
        catch: (causa) => causa,
      }).pipe(
        Effect.catch((causa) =>
          Effect.logWarning(`No se pudo crear la cuenta demo ${cuenta.correo}: ${String(causa)}`),
        ),
      ),
    { discard: true },
  );

const servicioDe = (auth: InstanciaAuth) =>
  AuthServicio.of({
    manejar: (request) =>
      Effect.tryPromise({
        try: () => auth.handler(request),
        catch: (causa) =>
          new Error("Error interno en el servicio de autenticación", { cause: causa }),
      }).pipe(Effect.orDie),
    sesion: (cabeceras) =>
      Effect.tryPromise({
        try: () => auth.api.getSession({ headers: aWebHeaders(cabeceras) }),
        catch: () => null,
      }).pipe(
        Effect.orElseSucceed(() => null),
        Effect.map((resultado) => {
          if (resultado === null) {
            return Option.none<UsuarioAutenticado>();
          }
          const usuario = resultado.user;
          return Option.some(
            new UsuarioAutenticado({
              id: usuario.id,
              name: usuario.name,
              email: usuario.email,
              role: normalizarRolUsuario(usuario.role),
              banned: usuario.banned ?? null,
              banReason: usuario.banReason ?? null,
              createdAt: usuario.createdAt.toISOString(),
            }),
          );
        }),
      ),
  });

export interface ServicioAuth {
  readonly manejar: (request: Request) => Effect.Effect<Response>;
  readonly sesion: (cabeceras: Headers.Headers) => Effect.Effect<Option.Option<UsuarioAutenticado>>;
}

/** Authentication service backed by Better Auth. */
export class AuthServicio extends Context.Service<AuthServicio, ServicioAuth>()(
  "@govtech/api/AuthServicio",
) {}

/**
 * In-memory Better Auth layer for tests and stateless runs. Seeds the demo accounts on startup
 * without touching disk.
 */
export const AuthMemoriaLive = (
  cuentas: ReadonlyArray<CuentaDemo> = CUENTAS_DEMO,
): Layer.Layer<AuthServicio> =>
  Layer.effect(
    AuthServicio,
    Effect.gen(function* () {
      const auth = crearInstanciaAuth(
        memoryAdapter({
          user: [],
          session: [],
          account: [],
          verification: [],
        }),
      );
      yield* sembrarCuentasDemo(auth, cuentas);
      return servicioDe(auth);
    }),
  );

/**
 * Better Auth layer backed by the application's shared Effect `SqlClient` (Azure HorizonDB
 * PostgreSQL 17 when `CATALOGO_DATABASE_URL` is set, or PGlite locally). Runs Better Auth's
 * migrations and idempotently seeds the demo accounts on startup.
 */
export const AuthSqlLive = (
  cuentas: ReadonlyArray<CuentaDemo> = CUENTAS_DEMO,
): Layer.Layer<AuthServicio, never, SqlClient.SqlClient> =>
  Layer.effect(
    AuthServicio,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const db = crearKyselyDesdeSqlClient(sql);
      const auth = crearInstanciaAuth({ db, type: "postgres" });
      yield* Effect.tryPromise({
        try: async () => {
          const { runMigrations } = await getMigrations(auth.options);
          await runMigrations();
        },
        catch: (causa) =>
          new Error("No se pudieron migrar las tablas de autenticación", { cause: causa }),
      }).pipe(Effect.orDie);
      yield* sembrarCuentasDemo(auth, cuentas);
      yield* Effect.addFinalizer(() => Effect.promise(() => db.destroy()));
      return servicioDe(auth);
    }),
  );

/** Mounts Better Auth's HTTP endpoints under `/api/auth/*` inside the Effect `HttpRouter`. */
export const AuthApiLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const router = yield* HttpRouter.HttpRouter;
    const auth = yield* AuthServicio;
    yield* router.add("*", `${AUTH_PREFIX}/*`, (request) =>
      Effect.gen(function* () {
        const webRequest = yield* HttpServerRequest.toWeb(request).pipe(Effect.orDie);
        const response = yield* auth.manejar(webRequest);
        return HttpServerResponse.fromWeb(response);
      }),
    );
  }),
);
