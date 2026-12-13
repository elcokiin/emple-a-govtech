import { BaseDatosLocal } from "@govtech/catalogo";
import { Contenido, ResultadoChequeo, ResumenCarga } from "@govtech/domain/catalogo";
import { catalogoRoutes } from "@govtech/domain/routes";
import * as Context from "effect/Context";
import * as Schema from "effect/Schema";
import * as Layer from "effect/Layer";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConfigConsola } from "../src/catalogo.ts";
import { conSemilla, crearServidor } from "../src/servidor.ts";

const conUsuariosPrueba = (usuariosPrueba: boolean) =>
  Layer.succeed(ConfigConsola, ConfigConsola.of({ usuariosPrueba }));

const servidor = crearServidor(conSemilla(BaseDatosLocal()), conUsuariosPrueba(true));
const servidorSinPrueba = crearServidor(conSemilla(BaseDatosLocal()), conUsuariosPrueba(false));

const pedir = (
  metodo: string,
  ruta: string,
  usuario?: "autor" | "revisor" | "cuidador",
  cuerpo?: string,
): Promise<Response> => {
  const headers = new Headers({ "content-type": "application/json" });
  if (usuario !== undefined) {
    headers.set("x-usuario-prueba", usuario);
  }
  const init: RequestInit = { method: metodo, headers };
  if (cuerpo !== undefined) {
    init.body = cuerpo;
  }
  return servidor.handler(new Request(`http://localhost${ruta}`, init), Context.empty());
};

const contenido = async (respuesta: Response) =>
  Schema.decodeUnknownSync(Contenido)(await respuesta.json());

const tarjeta = (codigo: string) => ({
  codigo,
  titulo: "Qué hacer si se cae el sistema",
  descripcion: "Datos de demostración",
  clasificacion: {
    tema: "TEC-PRO",
    subtemaId: "9f703a70-63e2-44c3-94b2-155ba1c7ce7e",
    ciclo: 3,
    temasRelacionados: [],
    competencias: [{ competencia: "efectividad", peso: 1 }],
    modalidades: ["virtual_asincronica"],
    poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
    canales: ["presencial"],
    roles: [],
  },
  cuerpo: {
    tipo: "tarjeta",
    protocoloCodigo: null,
    formato: "vf",
    enunciado: "Si se cae el sistema, se suspende la atención sin dar explicaciones.",
    opciones: [
      { id: "v", texto: "Verdadero" },
      { id: "f", texto: "Falso" },
    ],
    correctas: ["f"],
    explicacion: "Falso. Informe la falla temporal y ofrezca alternativas.",
    mediaUrl: null,
  },
  fuenteRef: "Manual V3, Cap. III §2.2, p. 54",
  duracionMin: 1,
  horasEquivalentes: null,
  revisarAntesDe: null,
});

beforeAll(async () => {
  await pedir("GET", catalogoRoutes.ejes);
}, 60_000);

afterAll(async () => {
  await servidor.dispose();
  await servidorSinPrueba.dispose();
});

describe("catalog console API", () => {
  it("answers 401 when test users are off, even with the header", async () => {
    const respuesta = await servidorSinPrueba.handler(
      new Request(`http://localhost${catalogoRoutes.consolaContenidos}`, {
        headers: { "x-usuario-prueba": "revisor" },
      }),
      Context.empty(),
    );

    expect(respuesta.status).toBe(401);
  });

  it("answers 401 without the test-user header", async () => {
    expect((await pedir("GET", catalogoRoutes.consolaContenidos)).status).toBe(401);
  });

  it("takes a card from draft to the public catalog", async () => {
    const creada = await contenido(
      await pedir(
        "POST",
        catalogoRoutes.consolaContenidos,
        "autor",
        JSON.stringify(tarjeta("T-0950")),
      ),
    );
    const base = `${catalogoRoutes.consolaContenidos}/${creada.id}`;

    const chequeo = Schema.decodeUnknownSync(ResultadoChequeo)(
      await (await pedir("GET", `${base}/lista-chequeo`, "autor")).json(),
    );
    const antes = await pedir("GET", `${catalogoRoutes.contenidos}/${creada.id}`);
    const enviada = await pedir("POST", `${base}/enviar-revision`, "autor");
    const porElAutor = await pedir("POST", `${base}/publicar`, "autor");
    const publicada = await pedir("POST", `${base}/publicar`, "revisor");
    const despues = await pedir("GET", `${catalogoRoutes.contenidos}/${creada.id}`);
    const historial: unknown = await (await pedir("GET", `${base}/historial`, "revisor")).json();

    expect(creada.estado).toBe("borrador");
    expect(chequeo.faltantes).toEqual([]);
    expect(antes.status).toBe(404);
    expect(enviada.status).toBe(200);
    expect(porElAutor.status).toBe(403);
    expect((await contenido(publicada)).estado).toBe("publicado");
    expect(despues.status).toBe(200);
    expect(Array.isArray(historial) && historial.length).toBe(2);
  });

  it("does not let a reviewer publish what they created", async () => {
    const propia = await contenido(
      await pedir(
        "POST",
        catalogoRoutes.consolaContenidos,
        "revisor",
        JSON.stringify(tarjeta("T-0951")),
      ),
    );
    const base = `${catalogoRoutes.consolaContenidos}/${propia.id}`;
    await pedir("POST", `${base}/enviar-revision`, "revisor");

    expect((await pedir("POST", `${base}/publicar`, "revisor")).status).toBe(403);
  });

  it("refuses to send an incomplete draft and lists what is missing", async () => {
    const incompleta = await contenido(
      await pedir(
        "POST",
        catalogoRoutes.consolaContenidos,
        "autor",
        JSON.stringify({ ...tarjeta("T-0952"), descripcion: "" }),
      ),
    );
    const respuesta = await pedir(
      "POST",
      `${catalogoRoutes.consolaContenidos}/${incompleta.id}/enviar-revision`,
      "autor",
    );

    expect(respuesta.status).toBe(422);
    expect(JSON.stringify(await respuesta.json())).toContain("Título y descripción");
  });

  it("rejects an invalid draft with 400", async () => {
    const respuesta = await pedir(
      "POST",
      catalogoRoutes.consolaContenidos,
      "autor",
      JSON.stringify({ ...tarjeta("T-0953"), fuenteRef: "" }),
    );

    expect(respuesta.status).toBe(400);
  });

  it("registers a permit with its evidence and hides the holder of an image authorization", async () => {
    const creado = await contenido(
      await pedir(
        "POST",
        catalogoRoutes.consolaContenidos,
        "autor",
        JSON.stringify({
          ...tarjeta("V-0950"),
          duracionMin: 3,
          cuerpo: {
            tipo: "video",
            formato: "url",
            proveedorVideo: "youtube",
            urlExterna: "https://www.youtube-nocookie.com/embed/aBcDeFgHiJk",
            autorFuente: "DDCS",
            permiteDescarga: false,
            transcripcion: "Transcripción de demostración.",
            textoAlternativo: null,
            personasIdentificables: true,
          },
        }),
      ),
    );
    const base = `${catalogoRoutes.consolaContenidos}/${creado.id}`;
    const evidencia: unknown = await (
      await pedir(
        "POST",
        `${base}/evidencias`,
        "autor",
        JSON.stringify({
          nombre: "autorizacion.pdf",
          mime: "application/pdf",
          contenidoBase64: btoa("%PDF-1.4 demostración"),
        }),
      )
    ).json();
    const evidenciaId = Schema.decodeUnknownSync(Schema.Struct({ id: Schema.String }))(
      evidencia,
    ).id;
    const registro = await pedir(
      "POST",
      `${base}/permisos`,
      "autor",
      JSON.stringify({
        tipo: "autorizacion_imagen",
        titular: "Persona de demostración",
        otorgadoPor: "La persona que aparece",
        alcance: ["mostrar"],
        licenciaCondiciones: "Uso interno del Distrito",
        evidenciaArchivoId: evidenciaId,
        declaracionAceptada: true,
        otorgadoEn: "2026-12-01",
        vigenteHasta: null,
      }),
    );
    const sinDeclaracion = await pedir(
      "POST",
      `${base}/permisos`,
      "autor",
      JSON.stringify({
        tipo: "plataforma_externa",
        titular: "DDCS",
        otorgadoPor: "DDCS",
        alcance: ["mostrar"],
        licenciaCondiciones: "Términos de YouTube",
        evidenciaArchivoId: evidenciaId,
        declaracionAceptada: false,
        otorgadoEn: "2026-12-01",
        vigenteHasta: null,
      }),
    );
    const paraRevisor = JSON.stringify(
      await (await pedir("GET", `${base}/permisos`, "revisor")).json(),
    );

    expect(registro.status).toBe(200);
    expect(sinDeclaracion.status).toBe(400);
    expect(paraRevisor).toContain("Persona de demostración");
  });

  it("serves the PIN rule and records caregiver progress once per report", async () => {
    const regla: unknown = await (await pedir("GET", catalogoRoutes.reglaPin)).json();
    const [protocolo] = Schema.decodeUnknownSync(Schema.Array(Contenido))(
      await (await pedir("GET", `${catalogoRoutes.contenidos}?tipo=protocolo`)).json(),
    );
    const reporte = JSON.stringify([
      {
        clientId: crypto.randomUUID(),
        contenidoId: protocolo?.id ?? "",
        porcentaje: 100,
        ultimaPosicion: 0,
        segundosVistos: 120,
      },
    ]);
    const porAutor = await pedir("POST", catalogoRoutes.progreso, "autor", reporte);
    const primera: unknown = await (
      await pedir("POST", catalogoRoutes.progreso, "cuidador", reporte)
    ).json();
    const segunda: unknown = await (
      await pedir("POST", catalogoRoutes.progreso, "cuidador", reporte)
    ).json();

    expect(regla).toMatchObject({ umbral: 3, pesoMicrocurso: 0.5 });
    expect(porAutor.status).toBe(403);
    expect(primera).toMatchObject({ aplicados: 1, repetidos: 0, completados: [protocolo?.codigo] });
    expect(segunda).toMatchObject({ aplicados: 0, repetidos: 1, completados: [] });
  });

  it("lets only reviewers import a seed", async () => {
    const entrada = { ...tarjeta("T-0954"), version: 1, revisado: false };
    const porAutor = await pedir(
      "POST",
      catalogoRoutes.consolaImportar,
      "autor",
      JSON.stringify([entrada]),
    );
    const porRevisor = await pedir(
      "POST",
      catalogoRoutes.consolaImportar,
      "revisor",
      JSON.stringify([entrada]),
    );
    const resumen = Schema.decodeUnknownSync(ResumenCarga)(await porRevisor.json());

    expect(porAutor.status).toBe(403);
    expect(resumen.insertados).toEqual(["T-0954 v1"]);
  });
});
