import { BaseDatosLocal } from "@govtech/catalogo";
import {
  EntradaCatarsisGuardada,
  type NuevaEntradaCatarsis,
  ParadaDetalle,
  ResumenCatarsis,
  RutaAprendizaje,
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
  usuario: "revisor" | "cuidador",
  cuerpo?: typeof NuevaEntradaCatarsis.Encoded,
): Promise<Response> => {
  const headers = new Headers({ "content-type": "application/json", "x-usuario-prueba": usuario });
  const init: RequestInit = { method: metodo, headers };
  if (cuerpo !== undefined) {
    init.body = JSON.stringify(cuerpo);
  }
  return servidor.handler(new Request(`http://localhost${ruta}`, init), Context.empty());
};

beforeAll(async () => {
  await pedir("GET", catalogoRoutes.ejes, "cuidador");
}, 60_000);

afterAll(async () => {
  await servidor.dispose();
});

describe("learning route API", () => {
  it("serves the caregiver's map with the next stop, and the stop's content", async () => {
    const respuesta = await pedir("GET", catalogoRoutes.miRuta, "cuidador");
    expect(respuesta.status).toBe(200);
    const ruta = Schema.decodeUnknownSync(RutaAprendizaje)(await respuesta.json());
    expect(ruta.niveles).toHaveLength(3);
    expect(ruta.siguiente).not.toBeNull();

    const siguiente = ruta.siguiente;
    const detalle = Schema.decodeUnknownSync(ParadaDetalle)(
      await (
        await pedir(
          "GET",
          `${catalogoRoutes.miRutaParadas}/${siguiente?.tema ?? ""}/${siguiente?.ciclo ?? 1}`,
          "cuidador",
        )
      ).json(),
    );
    expect(detalle.parada.tema).toBe(siguiente?.tema);
    expect(detalle.contenidos.length).toBeGreaterThan(0);
  });

  it("keeps the route for caregivers only", async () => {
    expect((await pedir("GET", catalogoRoutes.miRuta, "revisor")).status).toBe(403);
  });

  it("takes a Catarsis entry and shows the team only what is anonymous", async () => {
    const guardado = await pedir("POST", catalogoRoutes.miRutaCatarsisEntradas, "cuidador", {
      tipo: "mejora",
      contenidoId: null,
      comentario: "Quisiera más ejemplos con personas mayores",
    });
    expect(
      Schema.decodeUnknownSync(EntradaCatarsisGuardada)(await guardado.json()).datosOcultos,
    ).toBe(0);

    const resumen = Schema.decodeUnknownSync(ResumenCatarsis)(
      await (await pedir("GET", catalogoRoutes.consolaCatarsis, "revisor")).json(),
    );
    expect(resumen.mejoras.map((mejora) => mejora.comentario)).toContain(
      "Quisiera más ejemplos con personas mayores",
    );
    expect((await pedir("GET", catalogoRoutes.consolaCatarsis, "cuidador")).status).toBe(403);
  });
});
