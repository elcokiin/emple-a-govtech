import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import { describe, expect, it } from "vitest";
import { ContenidoRepo } from "../contenido-repo.ts";
import { ejecutar } from "../prueba-base.ts";
import { SemillaInvalida } from "./esquema.ts";
import { ESPACIO_CATALOGO, idDeContenido, uuidV5 } from "../uuid.ts";
import { REVISOR_SEMILLA, importarSemilla } from "./importar.ts";

const clasificacion = {
  tema: "TEC-PRO",
  subtemaId: "9f703a70-63e2-44c3-94b2-155ba1c7ce7e",
  ciclo: 3,
  temasRelacionados: ["SOC-SER"],
  competencias: [
    { competencia: "resolucion_conflictos", peso: 0.6 },
    { competencia: "empatia", peso: 0.4 },
  ],
  modalidades: ["virtual_asincronica"],
  poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
  canales: [],
  roles: [],
};

const protocolo = {
  codigo: "P-2.7",
  version: 1,
  revisado: true,
  titulo: "Personas alteradas",
  descripcion: "",
  clasificacion,
  cuerpo: {
    tipo: "protocolo",
    tipoProtocolo: "situacional",
    capitulo: "III",
    pagina: 60,
    definicion: "Datos de demostración.",
    queHacer: ["Escuchar sin interrumpir."],
    frasesSugeridas: ["Le estoy escuchando atentamente."],
    frasesEvitar: ["Cálmese."],
    marcoNormativo: [],
    vigenciaMeses: null,
  },
  fuenteRef: "Manual V3, Cap. III §2.7, p. 60",
  duracionMin: 5,
  horasEquivalentes: null,
  revisarAntesDe: null,
};

const tarjeta = {
  ...protocolo,
  codigo: "T-0001",
  revisado: false,
  titulo: "Qué decirle a una persona alterada",
  cuerpo: {
    tipo: "tarjeta",
    protocoloCodigo: "P-2.7",
    formato: "frase",
    enunciado: "Un ciudadano grita por la demora. ¿Qué dices?",
    opciones: [
      { id: "a", texto: "Cálmese, por favor" },
      { id: "b", texto: "Le estoy escuchando atentamente" },
    ],
    correctas: ["b"],
    explicacion: "Validar lo que siente baja la tensión.",
    mediaUrl: null,
  },
  duracionMin: 1,
};

/** The load error's messages, joined; empty when the load did not fail that way. */
const erroresDe = <A, E, R>(programa: Effect.Effect<A, E, R>) =>
  Effect.map(Effect.flip(programa), (error) =>
    error instanceof SemillaInvalida ? error.errores.join("\n") : "",
  );

const contar = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const [fila] = yield* sql<{
    readonly contenidos: number;
    readonly publicados: number;
    readonly eventos: number;
    readonly revisiones: number;
  }>`
    SELECT (SELECT count(*)::int FROM catalogo.contenido) AS contenidos,
           (SELECT count(*)::int FROM catalogo.contenido WHERE estado = 'publicado') AS publicados,
           (SELECT count(*)::int FROM catalogo.outbox) AS eventos,
           (SELECT count(*)::int FROM catalogo.revision_contenido) AS revisiones`;
  return fila;
});

describe("uuidV5", () => {
  it("matches the RFC 9562 test vector", async () => {
    const dns = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

    expect(await Effect.runPromise(uuidV5(dns, "www.example.com"))).toBe(
      "2ed6657d-e927-568b-95e1-2665a8aea6a2",
    );
    expect(await Effect.runPromise(uuidV5(ESPACIO_CATALOGO, "x"))).toMatch(/^[0-9a-f-]{36}$/u);
  });
});

describe("importarSemilla", () => {
  it("publishes only what was reviewed, with the review and the event", async () => {
    const { resumen, conteo, publicado, borrador } = await ejecutar(
      Effect.gen(function* () {
        const resumen = yield* importarSemilla([protocolo, tarjeta]);
        const repo = yield* ContenidoRepo;
        return {
          resumen,
          conteo: yield* contar,
          publicado: yield* repo.obtener(yield* idDeContenido("P-2.7", 1)),
          borrador: yield* repo.obtener(yield* idDeContenido("T-0001", 1)),
        };
      }),
    );

    expect(resumen.insertados).toEqual(["P-2.7 v1", "T-0001 v1"]);
    expect(resumen.publicados).toEqual(["P-2.7 v1"]);
    expect(publicado.estado).toBe("publicado");
    expect(publicado.revisorId).toBe(REVISOR_SEMILLA);
    expect(borrador.estado).toBe("revision");
    expect(borrador.revisorId).toBeNull();
    expect(conteo).toEqual({ contenidos: 2, publicados: 1, eventos: 1, revisiones: 1 });
  });

  it("changes nothing when the same seed is loaded again", async () => {
    const { segunda, conteo } = await ejecutar(
      Effect.gen(function* () {
        yield* importarSemilla([protocolo, tarjeta]);
        return { segunda: yield* importarSemilla([protocolo, tarjeta]), conteo: yield* contar };
      }),
    );

    expect(segunda.sinCambios).toEqual(["P-2.7 v1", "T-0001 v1"]);
    expect(segunda.insertados).toEqual([]);
    expect(conteo).toEqual({ contenidos: 2, publicados: 1, eventos: 1, revisiones: 1 });
  });

  it("updates a draft in review and publishes it once it is reviewed", async () => {
    const { resumen, conteo } = await ejecutar(
      Effect.gen(function* () {
        yield* importarSemilla([protocolo, tarjeta]);
        return {
          resumen: yield* importarSemilla([protocolo, { ...tarjeta, revisado: true }]),
          conteo: yield* contar,
        };
      }),
    );

    expect(resumen.actualizados).toEqual(["T-0001 v1"]);
    expect(resumen.publicados).toEqual(["T-0001 v1"]);
    expect(conteo).toEqual({ contenidos: 2, publicados: 2, eventos: 2, revisiones: 2 });
  });

  it("refuses to change a published version and writes nothing", async () => {
    const cambiado = { ...protocolo, titulo: "Otro título" };
    const mensaje = await ejecutar(
      Effect.gen(function* () {
        yield* importarSemilla([protocolo]);
        return yield* erroresDe(importarSemilla([tarjeta, cambiado]));
      }),
    );
    const conteo = await ejecutar(
      Effect.gen(function* () {
        yield* importarSemilla([protocolo]);
        yield* Effect.exit(importarSemilla([tarjeta, cambiado]));
        return yield* contar;
      }),
    );

    expect(mensaje).toMatch(/P-2\.7 v1 ya está publicado; para cambiarla, sube la versión/u);
    expect(conteo).toEqual({ contenidos: 1, publicados: 1, eventos: 1, revisiones: 1 });
  });

  it("publishes a new version and retires the previous one", async () => {
    const { anterior, conteo } = await ejecutar(
      Effect.gen(function* () {
        yield* importarSemilla([protocolo]);
        yield* importarSemilla([{ ...protocolo, version: 2, titulo: "Personas alteradas (v2)" }]);
        const repo = yield* ContenidoRepo;
        return {
          anterior: yield* repo.obtener(yield* idDeContenido("P-2.7", 1)),
          conteo: yield* contar,
        };
      }),
    );

    expect(anterior.estado).toBe("retirado");
    expect(conteo).toEqual({ contenidos: 2, publicados: 1, eventos: 2, revisiones: 2 });
  });

  it("validates the whole seed first and loads nothing when one entry is wrong", async () => {
    const sinCita = { ...tarjeta, codigo: "T-0002", fuenteRef: "" };
    const huerfana = {
      ...tarjeta,
      codigo: "T-0003",
      cuerpo: { ...tarjeta.cuerpo, protocoloCodigo: "P-9.9" },
    };
    const mensaje = await ejecutar(
      erroresDe(importarSemilla([protocolo, sinCita, huerfana, protocolo])),
    );
    const conteo = await ejecutar(
      Effect.gen(function* () {
        yield* Effect.exit(importarSemilla([protocolo, sinCita]));
        return yield* contar;
      }),
    );

    expect(mensaje).toMatch(/Entrada 2/u);
    expect(mensaje).toMatch(/P-9\.9 no está en la semilla/u);
    expect(mensaje).toMatch(/P-2\.7 v1 aparece dos veces/u);
    expect(conteo).toEqual({ contenidos: 0, publicados: 0, eventos: 0, revisiones: 0 });
  });
});
