import { catalogoRoutes } from "@govtech/domain/routes";
import { Contenido, EjeConTemas, Hallazgo, ProtocoloConCasos } from "@govtech/domain/catalogo";
import { BaseDatosLocal } from "@govtech/catalogo";
import * as Context from "effect/Context";
import * as Schema from "effect/Schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { conSemilla, crearServidor } from "../src/servidor.ts";

/** One server for the file: an in-memory database loaded with the repository seed. */
const servidor = crearServidor(conSemilla(BaseDatosLocal()));
const pedir = (ruta: string) =>
  servidor.handler(new Request(`http://localhost${ruta}`), Context.empty());

const contenidos = Schema.decodeUnknownSync(Schema.Array(Contenido));
const codigos = (lista: ReadonlyArray<Contenido>) => lista.map((item) => item.codigo);

beforeAll(async () => {
  // The first request waits for migrations and the seed load.
  await pedir(catalogoRoutes.ejes);
}, 60_000);

afterAll(async () => {
  await servidor.dispose();
});

describe("catalog API", () => {
  it("serves the 2026 matrix as a tree", async () => {
    const respuesta = await pedir(catalogoRoutes.ejes);
    const ejes = Schema.decodeUnknownSync(Schema.Array(EjeConTemas))(await respuesta.json());

    expect(respuesta.status).toBe(200);
    expect(ejes.map((eje) => eje.codigo)).toEqual(["TEC", "SOC", "EST"]);
    expect(ejes.flatMap((eje) => eje.temas).length).toBe(8);
  });

  it("serves the 6 competencies of the Manual", async () => {
    const respuesta = await pedir(catalogoRoutes.competencias);
    const lista: unknown = await respuesta.json();

    expect(respuesta.status).toBe(200);
    expect(Array.isArray(lista) && lista.length).toBe(6);
  });

  it("lists published content filtered by kind, topic and cycle from the query string", async () => {
    const tarjetas = contenidos(
      await (await pedir(`${catalogoRoutes.contenidos}?tipo=tarjeta`)).json(),
    );
    const lid = contenidos(await (await pedir(`${catalogoRoutes.contenidos}?tema=EST-LID`)).json());
    const ciclo3 = contenidos(
      await (await pedir(`${catalogoRoutes.contenidos}?tipo=protocolo&ciclo=3`)).json(),
    );
    const socRelacionado = contenidos(
      await (
        await pedir(
          `${catalogoRoutes.contenidos}?tema=SOC-SER&incluirRelacionados=true&tipo=protocolo`,
        )
      ).json(),
    );

    expect(tarjetas.length).toBe(24);
    expect(codigos(lid)).toEqual(["T-0024"]);
    expect(ciclo3.every((item) => item.clasificacion.ciclo === 3)).toBe(true);
    expect(codigos(socRelacionado)).toEqual(expect.arrayContaining(["P-2.5", "P-2.6", "P-2.7"]));
  });

  it("rejects an unknown filter value instead of ignoring it", async () => {
    const respuesta = await pedir(`${catalogoRoutes.contenidos}?ciclo=7`);

    expect(respuesta.status).toBe(400);
  });

  it("returns a published protocol with its cases", async () => {
    const respuesta = await pedir(`${catalogoRoutes.protocolos}/P-2.7`);
    const protocolo = Schema.decodeUnknownSync(ProtocoloConCasos)(await respuesta.json());

    expect(respuesta.status).toBe(200);
    expect(protocolo.protocolo.titulo).toBe("Atención a personas alteradas");
    expect(codigos(protocolo.casos)).toEqual(["CASO-2.7"]);
  });

  it("answers 404 for an unknown protocol or content", async () => {
    const protocolo = await pedir(`${catalogoRoutes.protocolos}/P-9.9`);
    const contenido = await pedir(
      `${catalogoRoutes.contenidos}/99999999-9999-4999-8999-999999999999`,
    );

    expect(protocolo.status).toBe(404);
    expect(contenido.status).toBe(404);
  });

  it("returns one content by id", async () => {
    const [primera] = contenidos(
      await (await pedir(`${catalogoRoutes.contenidos}?tipo=tarjeta`)).json(),
    );
    const respuesta = await pedir(`${catalogoRoutes.contenidos}/${primera?.id ?? ""}`);
    const detalle = Schema.decodeUnknownSync(Contenido)(await respuesta.json());

    expect(respuesta.status).toBe(200);
    expect(detalle.codigo).toBe(primera?.codigo);
  });

  it("lists cases for the simulator by protocol and difficulty", async () => {
    const exaltados = contenidos(
      await (await pedir(`${catalogoRoutes.casos}?dificultad=exaltado`)).json(),
    );
    const deMayores = contenidos(
      await (await pedir(`${catalogoRoutes.casos}?protocolo=P-1.9`)).json(),
    );

    expect(codigos(exaltados)).toEqual(["CASO-2.6", "CASO-2.7"]);
    expect(codigos(deMayores)).toEqual(["CASO-1.9"]);
  });

  it("checks plain language without a user or a database", async () => {
    const respuesta = await servidor.handler(
      new Request(`http://localhost${catalogoRoutes.lenguajeClaro}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ texto: "En virtud de lo anterior, atienda al indigente." }),
      }),
      Context.empty(),
    );
    const hallazgos = Schema.decodeUnknownSync(Schema.Array(Hallazgo))(await respuesta.json());

    expect(respuesta.status).toBe(200);
    expect(hallazgos.map((hallazgo) => hallazgo.regla)).toEqual(["no_incluyente", "jerga"]);
  });

  it("keeps the system API on the same server", async () => {
    const respuesta = await pedir("/api/health");

    expect(respuesta.status).toBe(200);
  });
});
