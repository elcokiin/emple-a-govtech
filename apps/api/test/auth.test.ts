import { BaseDatosLocal } from "@govtech/catalogo";
import { ListaUsuariosAdmin, UsuarioAutenticado } from "@govtech/domain/auth";
import { authRoutes, catalogoRoutes, simuladorRoutes } from "@govtech/domain/routes";
import { SimuladorMockLive } from "@govtech/simulador";
import * as Context from "effect/Context";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConfigConsola } from "../src/catalogo.ts";
import { conSemilla, crearServidor } from "../src/servidor.ts";

const servidor = crearServidor(
  conSemilla(BaseDatosLocal()),
  Layer.succeed(ConfigConsola, ConfigConsola.of({ usuariosPrueba: false })),
  SimuladorMockLive,
);

const pedir = (
  metodo: string,
  ruta: string,
  opciones: { readonly cookie?: string; readonly cuerpo?: string } = {},
): Promise<Response> => {
  const headers = new Headers({ "content-type": "application/json" });
  if (opciones.cookie !== undefined) {
    headers.set("cookie", opciones.cookie);
  }
  const init: RequestInit = { method: metodo, headers };
  if (opciones.cuerpo !== undefined) {
    init.body = opciones.cuerpo;
  }
  return servidor.handler(new Request(`http://localhost:3001${ruta}`, init), Context.empty());
};

const extraerCookie = (respuesta: Response): string => {
  const lista = respuesta.headers.getSetCookie();
  return lista
    .map((valor) => valor.split(";")[0] ?? "")
    .filter((valor) => valor !== "")
    .join("; ");
};

const iniciarSesion = async (email: string, password: string): Promise<string> => {
  const respuesta = await pedir("POST", authRoutes.signInEmail, {
    cuerpo: JSON.stringify({ email, password }),
  });
  expect(respuesta.status).toBe(200);
  const cookie = extraerCookie(respuesta);
  expect(cookie).not.toBe("");
  return cookie;
};

const SesionRespuesta = Schema.Struct({
  user: UsuarioAutenticado,
});

beforeAll(async () => {
  await pedir("GET", catalogoRoutes.ejes);
}, 60_000);

afterAll(async () => {
  await servidor.dispose();
});

describe("Better Auth + RBAC API", () => {
  it("authenticates demo accounts for servidor, entrenador and admin", async () => {
    const cuentas = [
      { correo: "servidor@bogota.gov.co", rol: "servidor" },
      { correo: "entrenador@bogota.gov.co", rol: "entrenador" },
      { correo: "admin@bogota.gov.co", rol: "admin" },
    ] as const;

    for (const cuenta of cuentas) {
      const cookie = await iniciarSesion(cuenta.correo, "Cuidadores2026!");
      const sesion = await pedir("GET", authRoutes.getSession, { cookie });
      expect(sesion.status).toBe(200);
      const datos = Schema.decodeUnknownSync(SesionRespuesta)(await sesion.json());
      expect(datos.user.email).toBe(cuenta.correo);
      expect(datos.user.role).toBe(cuenta.rol);
    }
  });

  it("rejects invalid passwords", async () => {
    const respuesta = await pedir("POST", authRoutes.signInEmail, {
      cuerpo: JSON.stringify({ email: "servidor@bogota.gov.co", password: "incorrecta" }),
    });
    expect(respuesta.status).toBe(401);
  });

  it("rejects self registration; only an administrator creates accounts", async () => {
    const respuesta = await pedir("POST", authRoutes.signUpEmail, {
      cuerpo: JSON.stringify({
        name: "Cuenta Nueva",
        email: "nueva@bogota.gov.co",
        password: "Cuidadores2026!",
      }),
    });

    expect(respuesta.ok).toBe(false);
    const intento = await pedir("POST", authRoutes.signInEmail, {
      cuerpo: JSON.stringify({ email: "nueva@bogota.gov.co", password: "Cuidadores2026!" }),
    });
    expect(intento.status).toBe(401);
  });

  it("allows admin to create, list, change role, ban and unban users while blocking non-admins", async () => {
    const cookieAdmin = await iniciarSesion("admin@bogota.gov.co", "Cuidadores2026!");
    const cookieServidor = await iniciarSesion("servidor@bogota.gov.co", "Cuidadores2026!");
    const cookieEntrenador = await iniciarSesion("entrenador@bogota.gov.co", "Cuidadores2026!");

    const intentoServidor = await pedir("GET", `${authRoutes.base}/admin/list-users`, {
      cookie: cookieServidor,
    });
    expect(intentoServidor.status).toBe(403);

    const intentoEntrenador = await pedir("GET", `${authRoutes.base}/admin/list-users`, {
      cookie: cookieEntrenador,
    });
    expect(intentoEntrenador.status).toBe(403);

    const crear = await pedir("POST", `${authRoutes.base}/admin/create-user`, {
      cookie: cookieAdmin,
      cuerpo: JSON.stringify({
        name: "Carlos Prueba",
        email: "carlos.prueba@bogota.gov.co",
        password: "PasswordSegura2026!",
        role: "servidor",
      }),
    });
    expect(crear.status).toBe(200);
    const creado = Schema.decodeUnknownSync(SesionRespuesta)(await crear.json());
    expect(creado.user.role).toBe("servidor");

    const cambiarRol = await pedir("POST", `${authRoutes.base}/admin/set-role`, {
      cookie: cookieAdmin,
      cuerpo: JSON.stringify({ userId: creado.user.id, role: "entrenador" }),
    });
    expect(cambiarRol.status).toBe(200);

    const bloquear = await pedir("POST", `${authRoutes.base}/admin/ban-user`, {
      cookie: cookieAdmin,
      cuerpo: JSON.stringify({ userId: creado.user.id, banReason: "Prueba de bloqueo" }),
    });
    expect(bloquear.status).toBe(200);

    const lista = await pedir("GET", `${authRoutes.base}/admin/list-users?limit=50`, {
      cookie: cookieAdmin,
    });
    expect(lista.status).toBe(200);
    const usuarios = Schema.decodeUnknownSync(ListaUsuariosAdmin)(await lista.json());
    const actualizado = usuarios.users.find((u) => u.id === creado.user.id);
    expect(actualizado?.role).toBe("entrenador");
    expect(actualizado?.banned).toBe(true);

    const desbloquear = await pedir("POST", `${authRoutes.base}/admin/unban-user`, {
      cookie: cookieAdmin,
      cuerpo: JSON.stringify({ userId: creado.user.id }),
    });
    expect(desbloquear.status).toBe(200);
  });

  it("authorizes catalog console with a Better Auth session even when test users are disabled", async () => {
    const sinSesion = await pedir("GET", catalogoRoutes.consolaContenidos);
    expect(sinSesion.status).toBe(401);

    const cookieEntrenador = await iniciarSesion("entrenador@bogota.gov.co", "Cuidadores2026!");
    const conSesion = await pedir("GET", catalogoRoutes.consolaContenidos, {
      cookie: cookieEntrenador,
    });
    expect(conSesion.status).toBe(200);
  });

  it("isolates simulator practice attempts per Better Auth session", async () => {
    const cookieServidor = await iniciarSesion("servidor@bogota.gov.co", "Cuidadores2026!");
    const cookieEntrenador = await iniciarSesion("entrenador@bogota.gov.co", "Cuidadores2026!");

    const casosRespuesta = await pedir("GET", simuladorRoutes.casos);
    const casos: ReadonlyArray<{ readonly id: string }> = Schema.decodeUnknownSync(
      Schema.Array(Schema.Struct({ id: Schema.String })),
    )(await casosRespuesta.json());
    const primerCaso = casos[0];
    expect(primerCaso).toBeDefined();

    if (primerCaso !== undefined) {
      const inicio = await pedir("POST", simuladorRoutes.iniciar, {
        cookie: cookieServidor,
        cuerpo: JSON.stringify({ casoId: primerCaso.id, modo: "chat" }),
      });
      expect(inicio.status).toBe(200);

      const propios = await pedir("GET", simuladorRoutes.practicas, { cookie: cookieServidor });
      const ajenos = await pedir("GET", simuladorRoutes.practicas, { cookie: cookieEntrenador });
      const listaPropios = Schema.decodeUnknownSync(
        Schema.Array(Schema.Struct({ id: Schema.String })),
      )(await propios.json());
      const listaAjenos = Schema.decodeUnknownSync(
        Schema.Array(Schema.Struct({ id: Schema.String })),
      )(await ajenos.json());

      expect(listaPropios.length).toBeGreaterThanOrEqual(1);
      expect(listaAjenos.length).toBe(0);
    }
  });
});
