import { BaseDatosLocal } from "@govtech/catalogo";
import { authRoutes, catalogoRoutes } from "@govtech/domain/routes";
import {
  Contenido,
  Participante,
  PropuestaSesion,
  ResumenEntidad,
  Sesion,
  SesionConCupo,
} from "@govtech/domain/catalogo";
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

type Cuerpo = Readonly<
  Record<
    string,
    | string
    | number
    | boolean
    | null
    | ReadonlyArray<string>
    | Readonly<Record<string, string | number>>
  >
>;

const pedir = (metodo: string, ruta: string, cookie: string, cuerpo?: Cuerpo) => {
  const headers = new Headers({ "content-type": "application/json", cookie });
  const init: RequestInit = { method: metodo, headers };
  if (cuerpo !== undefined) {
    init.body = JSON.stringify(cuerpo);
  }
  return servidor.handler(new Request(`http://localhost:3001${ruta}`, init), Context.empty());
};

const entrar = async (correo: string) => {
  const respuesta = await pedir("POST", authRoutes.signInEmail, "", {
    email: correo,
    password: "Cuidadores2026!",
  });
  expect(respuesta.status).toBe(200);
  return respuesta.headers
    .getSetCookie()
    .map((valor) => valor.split(";")[0] ?? "")
    .join("; ");
};

const json = async <A, I>(esquema: Schema.Codec<A, I>, respuesta: Promise<Response>) => {
  const recibida = await respuesta;
  expect(recibida.status).toBe(200);
  return Schema.decodeUnknownSync(esquema)(await recibida.json());
};

const usuarioId = async (cookie: string) => {
  const respuesta = await pedir("GET", authRoutes.getSession, cookie);
  const datos = Schema.decodeUnknownSync(
    Schema.Struct({ user: Schema.Struct({ id: Schema.String }) }),
  )(await respuesta.json());
  return datos.user.id;
};

const L = catalogoRoutes.lider;
const enDias = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString();
let admin = "";
let entrenador = "";
let lider = "";
let ana = "";
let beto = "";

beforeAll(async () => {
  admin = await entrar("admin@bogota.gov.co");
  entrenador = await entrar("entrenador@bogota.gov.co");
  lider = await entrar("lider@bogota.gov.co");
  ana = await entrar("servidor@bogota.gov.co");
  beto = await entrar("servidor2@bogota.gov.co");
  const asignar = async (cookie: string, entidad: string) =>
    expect(
      (
        await pedir(
          "PUT",
          `${catalogoRoutes.consolaEntidades}/miembros/${await usuarioId(cookie)}`,
          admin,
          {
            entidad,
          },
        )
      ).status,
    ).toBe(200);
  await asignar(lider, "SG");
  await asignar(ana, "SG");
  await asignar(beto, "SDM");
}, 60_000);

afterAll(async () => {
  await servidor.dispose();
});

describe("entity leaders API", () => {
  it("lets only an administrator assign entities", async () => {
    const respuesta = await pedir(
      "PUT",
      `${catalogoRoutes.consolaEntidades}/miembros/alguien`,
      entrenador,
      {
        entidad: "SG",
      },
    );
    expect(respuesta.status).toBe(403);
  });

  it("recommends enabled content, schedules for the entity and waits for approval", async () => {
    const sinHabilitar = await pedir("POST", `${L}/recomendacion`, lider, {
      objetivo: "Atender mejor a personas mayores",
      modalidad: "presencial",
    });
    expect(sinHabilitar.status).toBe(409);

    const publicados = await json(
      Schema.Array(Contenido),
      pedir("GET", `${catalogoRoutes.contenidos}?tema=TEC-PRO&tipo=protocolo`, lider),
    );
    const protocolo = publicados[0]?.id ?? "";
    expect(
      (
        await pedir("PUT", `${catalogoRoutes.consolaContenidosLideres}/${protocolo}`, entrenador, {
          habilitado: true,
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await pedir("PUT", `${catalogoRoutes.consolaContenidosLideres}/${protocolo}`, lider, {
          habilitado: true,
        })
      ).status,
    ).toBe(403);

    const propuesta = await json(
      PropuestaSesion,
      pedir("POST", `${L}/recomendacion`, lider, {
        objetivo: "Atender mejor a personas mayores",
        modalidad: "presencial",
      }),
    );
    expect(propuesta).toMatchObject({ contenidoIds: [protocolo], origen: "reglas" });

    const sesion = await json(
      Sesion,
      pedir("POST", `${L}/sesiones`, lider, {
        titulo: propuesta.titulo,
        descripcion: propuesta.descripcion,
        tema: propuesta.tema,
        agenda: {
          modalidad: "presencial",
          inicio: enDias(3),
          fin: enDias(3.1),
          lugar: "Sala de juntas",
          cupo: 10,
        },
        contenidoIds: propuesta.contenidoIds,
      }),
    );
    expect(sesion).toMatchObject({ estado: "pendiente", entidad: "SG" });

    const antes = await json(
      Schema.Array(SesionConCupo),
      pedir("GET", catalogoRoutes.sesiones, ana),
    );
    expect(antes.map((item) => item.sesion.id)).not.toContain(sesion.id);

    expect(
      (await pedir("POST", `${catalogoRoutes.consolaSesiones}/${sesion.id}/aprobar`, lider)).status,
    ).toBe(403);
    const aprobada = await json(
      Sesion,
      pedir("POST", `${catalogoRoutes.consolaSesiones}/${sesion.id}/aprobar`, entrenador),
    );
    expect(aprobada.estado).toBe("programada");

    const deAna = await json(
      Schema.Array(SesionConCupo),
      pedir("GET", catalogoRoutes.sesiones, ana),
    );
    const deBeto = await json(
      Schema.Array(SesionConCupo),
      pedir("GET", catalogoRoutes.sesiones, beto),
    );
    expect(deAna.map((item) => item.sesion.id)).toContain(sesion.id);
    expect(deBeto.map((item) => item.sesion.id)).not.toContain(sesion.id);
    expect(
      (await pedir("POST", `${catalogoRoutes.sesiones}/${sesion.id}/inscripcion`, beto)).status,
    ).toBe(404);
    expect(
      (await pedir("POST", `${catalogoRoutes.sesiones}/${sesion.id}/inscripcion`, ana)).status,
    ).toBe(200);

    const participantes = await json(
      Schema.Array(Participante),
      pedir("GET", `${L}/sesiones/${sesion.id}/participantes`, lider),
    );
    expect(participantes).toEqual([
      expect.objectContaining({ nombre: "Camila Torres (Demo)", estado: "inscrito" }),
    ]);

    const resumen = await json(ResumenEntidad, pedir("GET", `${L}/resumen`, lider));
    expect(resumen.entidad.codigo).toBe("SG");
    expect(resumen.personas).toBe(1);
    // Fewer than 5 servers: no totals, so nobody can be singled out.
    expect(resumen.totales).toBeNull();
    expect(resumen.sesiones.map((item) => item.sesion.id)).toContain(sesion.id);
  });

  it("keeps leader screens for leaders", async () => {
    expect((await pedir("GET", `${L}/resumen`, ana)).status).toBe(403);
  });
});
