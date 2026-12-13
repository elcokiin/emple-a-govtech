import { BaseDatosLocal } from "@govtech/catalogo";
import { simuladorRoutes } from "@govtech/domain/routes";
import {
  CRITERIOS_ORDEN,
  CasoSimulador,
  RespuestaDetalleIntento,
  RespuestaIniciarPractica,
  RespuestaTerminarPractica,
  RespuestaTranscripcionVoz,
  RespuestaTurnoPractica,
  ResumenIntento,
  SesionVoz,
  totalPonderado,
} from "@govtech/domain/simulador";
import { SimuladorMockLive, SimuladorMockSinJuezLive } from "@govtech/simulador";
import * as Context from "effect/Context";
import * as Schema from "effect/Schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConfigConsolaLive } from "../src/catalogo.ts";
import { conSemilla, crearServidor } from "../src/servidor.ts";

/**
 * One server for the file: the real seeded PGlite catalog plus the deterministic simulator. The
 * mock layer is the only substitution: it never reads credentials or reaches the network.
 */
const servidor = crearServidor(conSemilla(BaseDatosLocal()), ConfigConsolaLive, SimuladorMockLive);

interface Pedido {
  readonly metodo?: "GET" | "POST";
  readonly usuario?: string;
  readonly cuerpo?: string;
}

const pedir = (ruta: string, opciones: Pedido = {}) => {
  const headers = new Headers();
  if (opciones.cuerpo !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (opciones.usuario !== undefined) {
    headers.set("x-usuario-prueba", opciones.usuario);
  }
  return servidor.handler(
    new Request(`http://localhost${ruta}`, {
      method: opciones.metodo ?? "GET",
      headers,
      body: opciones.cuerpo,
    }),
    Context.empty(),
  );
};

const decodificarCasos = Schema.decodeUnknownSync(Schema.Array(CasoSimulador));
const decodificarResumenes = Schema.decodeUnknownSync(Schema.Array(ResumenIntento));
const decodificarInicio = Schema.decodeUnknownSync(RespuestaIniciarPractica);
const decodificarTurno = Schema.decodeUnknownSync(RespuestaTurnoPractica);
const decodificarTerminar = Schema.decodeUnknownSync(RespuestaTerminarPractica);
const decodificarDetalle = Schema.decodeUnknownSync(RespuestaDetalleIntento);
const decodificarSesionVoz = Schema.decodeUnknownSync(SesionVoz);
const decodificarTranscripcion = Schema.decodeUnknownSync(RespuestaTranscripcionVoz);

/** Two respectful, clear interventions: enough for a valid evaluation with literal evidence. */
const turnosDelServidor: ReadonlyArray<string> = [
  "Buenas tardes, entiendo su preocupación. La escucho sin interrumpir.",
  "Primero le explico el paso uno: su registro sigue en curso. Luego revisamos el tiempo real y el canal de seguimiento.",
];

const iniciar = async (usuario: string | undefined, casoId: string) => {
  const cuerpo = JSON.stringify({ casoId });
  const respuesta =
    usuario === undefined
      ? await pedir(simuladorRoutes.iniciar, { metodo: "POST", cuerpo })
      : await pedir(simuladorRoutes.iniciar, { metodo: "POST", usuario, cuerpo });
  expect(respuesta.status).toBe(200);
  return decodificarInicio(await respuesta.json());
};

const hablar = async (usuario: string, intentoId: string, texto: string) => {
  const respuesta = await pedir(`${simuladorRoutes.practicas}/${intentoId}/turno`, {
    metodo: "POST",
    usuario,
    cuerpo: JSON.stringify({ texto }),
  });
  expect(respuesta.status).toBe(200);
  return decodificarTurno(await respuesta.json());
};

beforeAll(async () => {
  // The first request waits for catalog migrations and seed loading.
  await pedir(simuladorRoutes.casos);
}, 60_000);

afterAll(async () => {
  await servidor.dispose();
});

describe("simulator API", () => {
  it("lists the published catalog cases with the hints of their protocol", async () => {
    const respuesta = await pedir(simuladorRoutes.casos);
    const casos = decodificarCasos(await respuesta.json());

    expect(respuesta.status).toBe(200);
    expect(casos.map((caso) => caso.codigo)).toEqual([
      "CASO-1.3",
      "CASO-1.9",
      "CASO-2.6",
      "CASO-2.7",
    ]);
    expect(casos.every((caso) => caso.pistas.length > 0)).toBe(true);

    const rey = casos.find((caso) => caso.codigo === "CASO-1.3");
    expect(rey?.protocoloCodigo).toBe("P-1.3");
    expect(rey?.pistas.join(" ")).toContain("Señor");

    const alterada = casos.find((caso) => caso.codigo === "CASO-2.7");
    expect(alterada?.protocoloCodigo).toBe("P-2.7");
    expect(alterada?.pistas).toHaveLength(5);
    expect(alterada?.pistas).toContain("Entiendo su molestia");
  });

  it("filters cases by difficulty and protocol", async () => {
    const exaltados = await pedir(`${simuladorRoutes.casos}?dificultad=exaltado`);
    const listaExaltados = decodificarCasos(await exaltados.json());
    expect(exaltados.status).toBe(200);
    expect(listaExaltados.map((caso) => caso.codigo)).toEqual(["CASO-2.6", "CASO-2.7"]);

    const porProtocolo = await pedir(`${simuladorRoutes.casos}?protocolo=P-1.9`);
    const listaProtocolo = decodificarCasos(await porProtocolo.json());
    expect(porProtocolo.status).toBe(200);
    expect(listaProtocolo.map((caso) => caso.codigo)).toEqual(["CASO-1.9"]);
  });

  it("starts a practice by catalog id and opens with the citizen speaking", async () => {
    const casos = decodificarCasos(await (await pedir(simuladorRoutes.casos)).json());
    const mayores = casos.find((caso) => caso.codigo === "CASO-1.9");
    if (mayores === undefined) throw new Error("El seed no trae CASO-1.9");

    const abierto = await iniciar("servidora-catalogo", mayores.id);

    expect(abierto.caso.codigo).toBe("CASO-1.9");
    expect(abierto.intento.casoId).toBe(mayores.id);
    expect(abierto.intento.estado).toBe("en_curso");
    expect(abierto.mensajes).toHaveLength(1);
    expect(abierto.mensajes[0]?.rol).toBe("ciudadano");
    expect(abierto.mensajes[0]?.esIa).toBe(true);
  });

  it("runs a full practice by code and returns a validated four-criterion evaluation", async () => {
    const usuario = "servidora-ana";
    const abierto = await iniciar(usuario, "CASO-2.7");

    expect(abierto.caso.codigo).toBe("CASO-2.7");
    expect(abierto.intento.estado).toBe("en_curso");
    expect(abierto.intento.modo).toBe("chat");
    expect(abierto.mensajes).toHaveLength(1);
    expect(abierto.mensajes[0]?.rol).toBe("ciudadano");
    expect(abierto.mensajes[0]?.texto.length).toBeGreaterThan(0);

    for (const texto of turnosDelServidor) {
      const turno = await hablar(usuario, abierto.intento.id, texto);
      expect(turno.mensajes).toHaveLength(2);
      expect(turno.mensajes[0]?.rol).toBe("servidor");
      expect(turno.mensajes[1]?.rol).toBe("ciudadano");
      expect(turno.mensajes[1]?.esIa).toBe(true);
      expect(turno.emocion).toBeGreaterThanOrEqual(1);
      expect(turno.emocion).toBeLessThanOrEqual(4);
    }

    const fin = await pedir(`${simuladorRoutes.practicas}/${abierto.intento.id}/terminar`, {
      metodo: "POST",
      usuario,
    });
    expect(fin.status).toBe(200);
    const evaluado = decodificarTerminar(await fin.json());

    expect(evaluado.intento.estado).toBe("evaluado");
    const evaluacion = evaluado.evaluacion;
    if (evaluacion === null) throw new Error("Se esperaba una evaluación válida");

    expect(evaluacion.criterios.map((criterio) => criterio.id)).toEqual([...CRITERIOS_ORDEN]);
    expect(evaluacion.total).toBe(totalPonderado(evaluacion.criterios));

    const dicho = turnosDelServidor.join(" ");
    for (const criterio of evaluacion.criterios) {
      expect(dicho).toContain(criterio.evidencia);
    }
    for (const momento of evaluacion.momentos) {
      expect(dicho).toContain(momento.frase);
    }

    const detalleRespuesta = await pedir(`${simuladorRoutes.practicas}/${abierto.intento.id}`, {
      usuario,
    });
    expect(detalleRespuesta.status).toBe(200);
    const detalle = decodificarDetalle(await detalleRespuesta.json());
    expect(detalle.mensajes).toHaveLength(1 + turnosDelServidor.length * 2);
    expect(detalle.evaluacion?.total).toBe(evaluacion.total);

    // What the servant sees: the judge's result, with no numbers or question codes.
    expect(evaluado.resultadoServidor?.modo).toBe("normal");
    expect(detalle.resultadoServidor).toEqual(evaluado.resultadoServidor);
    expect(JSON.stringify(evaluado.resultadoServidor)).not.toMatch(/puntaje|total|\bQ\d+/u);

    // Another person never gets that result.
    const ajeno = await pedir(`${simuladorRoutes.practicas}/${abierto.intento.id}`, {
      usuario: "servidor-ajeno-resultado",
    });
    expect(ajeno.status).toBe(404);
  });

  it("returns the result in juezNoDisponible mode when there is no judge", async () => {
    const sinJuez = crearServidor(
      conSemilla(BaseDatosLocal()),
      ConfigConsolaLive,
      SimuladorMockSinJuezLive,
    );
    const pedirSinJuez = (ruta: string, cuerpo?: string) =>
      sinJuez.handler(
        new Request(`http://localhost${ruta}`, {
          method: "POST",
          headers: new Headers({
            "content-type": "application/json",
            "x-usuario-prueba": "servidor-sin-juez",
          }),
          body: cuerpo,
        }),
        Context.empty(),
      );
    try {
      const abierto = decodificarInicio(
        await (await pedirSinJuez(simuladorRoutes.iniciar, '{"casoId":"CASO-2.7"}')).json(),
      );
      const turno = await pedirSinJuez(
        `${simuladorRoutes.practicas}/${abierto.intento.id}/turno`,
        JSON.stringify({ texto: turnosDelServidor[0] }),
      );
      expect(turno.status).toBe(200);
      const fin = await pedirSinJuez(`${simuladorRoutes.practicas}/${abierto.intento.id}/terminar`);
      expect(fin.status).toBe(200);
      const evaluado = decodificarTerminar(await fin.json());
      expect(evaluado.resultadoServidor?.modo).toBe("juezNoDisponible");
      expect(evaluado.evaluacion).not.toBeNull();
    } finally {
      await sinJuez.dispose();
    }
  }, 60_000);

  it("keeps practice attempts private, including anonymous local sessions", async () => {
    // No header: the attempt belongs to the anonymous local session.
    const anonima = await iniciar(undefined, "CASO-1.3");

    const propias = decodificarResumenes(await (await pedir(simuladorRoutes.practicas)).json());
    expect(propias.map((intento) => intento.id)).toContain(anonima.intento.id);
    expect(propias.find((intento) => intento.id === anonima.intento.id)?.totalMensajes).toBe(1);

    // Another person sees an empty list and gets a 404 stating the attempt was not found.
    const ajenas = decodificarResumenes(
      await (await pedir(simuladorRoutes.practicas, { usuario: "servidor-ajeno" })).json(),
    );
    expect(ajenas).toEqual([]);

    const ajeno = await pedir(`${simuladorRoutes.practicas}/${anonima.intento.id}`, {
      usuario: "servidor-ajeno",
    });
    expect(ajeno.status).toBe(404);
    expect(JSON.stringify(await ajeno.json())).toContain("IntentoNoEncontrado");
  });

  it("guards the practice lifecycle: unknown case, empty finish and closed attempt", async () => {
    const desconocido = await pedir(simuladorRoutes.iniciar, {
      metodo: "POST",
      cuerpo: JSON.stringify({ casoId: "CASO-9.9" }),
    });
    expect(desconocido.status).toBe(404);

    const usuario = "servidora-guardas";
    const vacia = await iniciar(usuario, "CASO-1.3");
    const terminarVacia = await pedir(`${simuladorRoutes.practicas}/${vacia.intento.id}/terminar`, {
      metodo: "POST",
      usuario,
    });
    expect(terminarVacia.status).toBe(400);
    expect(JSON.stringify(await terminarVacia.json())).toContain("PracticaVacia");

    await hablar(usuario, vacia.intento.id, turnosDelServidor[0] ?? "Entiendo su molestia.");
    const cerrada = await pedir(`${simuladorRoutes.practicas}/${vacia.intento.id}/terminar`, {
      metodo: "POST",
      usuario,
    });
    expect(cerrada.status).toBe(200);

    const tarde = await pedir(`${simuladorRoutes.practicas}/${vacia.intento.id}/turno`, {
      metodo: "POST",
      usuario,
      cuerpo: JSON.stringify({ texto: "¿Algo más en que pueda ayudarle?" }),
    });
    expect(tarde.status).toBe(409);
    expect(JSON.stringify(await tarde.json())).toContain("IntentoCerrado");
  });

  it("serves simulated voice sessions, fallback transcription and missing audio", async () => {
    const sesionRespuesta = await pedir(
      `${simuladorRoutes.vozSesion}?proposito=practica&refId=intento-demo`,
      { usuario: "servidora-voz" },
    );
    expect(sesionRespuesta.status).toBe(200);
    const sesion = decodificarSesionVoz(await sesionRespuesta.json());
    expect(sesion.simulada).toBe(true);
    expect(sesion.proveedor).toBe("simulada");

    const transcripcionRespuesta = await pedir(simuladorRoutes.vozTranscribir, {
      metodo: "POST",
      usuario: "servidora-voz",
      cuerpo: JSON.stringify({
        audioBase64: "AAAA",
        ultimo: "Le estoy escuchando atentamente",
        borrador: "buenos dias, vengo por mi tramite",
      }),
    });
    expect(transcripcionRespuesta.status).toBe(200);
    expect(decodificarTranscripcion(await transcripcionRespuesta.json()).texto).toBeNull();

    const audioInexistente = await pedir(`${simuladorRoutes.vozAudio}/no-existe`);
    expect(audioInexistente.status).toBe(404);
  });
});
