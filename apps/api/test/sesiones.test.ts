import { BaseDatosLocal } from "@govtech/catalogo";
import {
  Contenido,
  type DatosSesion,
  Inscripcion,
  Sesion,
  SesionConCupo,
  SesionDetalle,
} from "@govtech/domain/catalogo";
import { catalogoRoutes } from "@govtech/domain/routes";
import * as Context from "effect/Context";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConfigConsola } from "../src/catalogo.ts";
import { conSemilla, crearServidor } from "../src/servidor.ts";

const servidor = crearServidor(
  conSemilla(BaseDatosLocal()),
  Layer.succeed(ConfigConsola, ConfigConsola.of({ usuariosPrueba: true })),
);

const pedir = (
  metodo: string,
  ruta: string,
  usuario?: "autor" | "revisor" | "cuidador",
  cuerpo?: typeof DatosSesion.Encoded,
): Promise<Response> => {
  const headers = new Headers({ "content-type": "application/json" });
  if (usuario !== undefined) {
    headers.set("x-usuario-prueba", usuario);
  }
  const init: RequestInit = { method: metodo, headers };
  if (cuerpo !== undefined) {
    init.body = JSON.stringify(cuerpo);
  }
  return servidor.handler(new Request(`http://localhost${ruta}`, init), Context.empty());
};

const enDias = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString();

let protocolo = "";

beforeAll(async () => {
  const respuesta = await pedir("GET", `${catalogoRoutes.contenidos}?tipo=protocolo&tema=TEC-PRO`);
  const lista = Schema.decodeUnknownSync(Schema.Array(Contenido))(await respuesta.json());
  protocolo = lista[0]?.id ?? "";
}, 60_000);

afterAll(async () => {
  await servidor.dispose();
});

describe("sessions API", () => {
  it("lets the EHS team schedule a session and a caregiver register until it is full", async () => {
    const programada = await pedir("POST", catalogoRoutes.consolaSesiones, "autor", {
      titulo: "Taller: atender a una persona alterada",
      descripcion: "Datos de demostración",
      tema: "TEC-PRO",
      agenda: {
        modalidad: "virtual_sincronica",
        inicio: enDias(3),
        fin: enDias(3.1),
        enlace: "https://teams.microsoft.com/l/meetup-join/demo",
        cupo: 1,
      },
      contenidoIds: [protocolo],
    });
    expect(programada.status).toBe(200);
    const sesion = Schema.decodeUnknownSync(Sesion)(await programada.json());

    const abiertas = Schema.decodeUnknownSync(Schema.Array(SesionConCupo))(
      await (await pedir("GET", catalogoRoutes.sesiones, "cuidador")).json(),
    );
    expect(abiertas.map((item) => item.sesion.id)).toContain(sesion.id);

    const inscrita = await pedir(
      "POST",
      `${catalogoRoutes.sesiones}/${sesion.id}/inscripcion`,
      "cuidador",
    );
    expect(Schema.decodeUnknownSync(Inscripcion)(await inscrita.json()).estado).toBe("inscrito");

    const otraVez = await pedir(
      "POST",
      `${catalogoRoutes.sesiones}/${sesion.id}/inscripcion`,
      "cuidador",
    );
    expect(otraVez.status).toBe(409);

    const detalle = Schema.decodeUnknownSync(SesionDetalle)(
      await (await pedir("GET", `${catalogoRoutes.sesiones}/${sesion.id}`, "cuidador")).json(),
    );
    expect(detalle.resumen.cuposLibres).toBe(0);
    expect(detalle.resumen.miInscripcion?.estado).toBe("inscrito");
    expect(detalle.contenidos.map((item) => item.id)).toEqual([protocolo]);

    const cancelada = await pedir(
      "POST",
      `${catalogoRoutes.sesiones}/${sesion.id}/cancelar-inscripcion`,
      "cuidador",
    );
    expect(Schema.decodeUnknownSync(Inscripcion)(await cancelada.json()).estado).toBe("cancelado");
  });

  it("refuses a session with a past date and keeps scheduling to the EHS team", async () => {
    const datos: typeof DatosSesion.Encoded = {
      titulo: "Autoestudio vencido",
      descripcion: "",
      tema: "TEC-PRO",
      agenda: {
        modalidad: "virtual_asincronica",
        disponibleDesde: "2026-01-01",
        disponibleHasta: "2026-01-31",
      },
      contenidoIds: [protocolo],
    };
    expect((await pedir("POST", catalogoRoutes.consolaSesiones, "revisor", datos)).status).toBe(
      422,
    );
    expect((await pedir("POST", catalogoRoutes.consolaSesiones, "cuidador", datos)).status).toBe(
      403,
    );
    expect((await pedir("GET", catalogoRoutes.sesiones, "autor")).status).toBe(403);
  });
});
