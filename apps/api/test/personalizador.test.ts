import { BaseDatosLocal } from "@govtech/catalogo";
import {
  AdaptacionSesion,
  BorradorAdaptacion,
  Contenido,
  Entidad,
  Sesion,
  SesionDetalle,
} from "@govtech/domain/catalogo";
import { authRoutes, catalogoRoutes } from "@govtech/domain/routes";
import { SimuladorMockLive } from "@govtech/simulador";
import * as Context from "effect/Context";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConfigConsola } from "../src/catalogo.ts";
import {
  leerConfigPersonalizador,
  resolverProveedorIa,
  validarBorradorIa,
} from "../src/personalizador.ts";
import { DatosDemoLive, conSemilla, crearServidor } from "../src/servidor.ts";

const contenidoDemo = Schema.decodeUnknownSync(Contenido)({
  id: "d0c00000-0000-4000-8000-000000000001",
  codigo: "DOC-0001",
  version: 1,
  estado: "publicado",
  titulo: "Guía de atención respetuosa",
  descripcion: "Datos de demostración",
  fuenteRef: "Manual V3, Cap. II §6.4",
  duracionMin: 10,
  horasEquivalentes: null,
  autorId: "11111111-1111-4111-8111-111111111111",
  revisorId: "22222222-2222-4222-8222-222222222222",
  revisarAntesDe: null,
  fuenteExterna: "RUTA",
  idExterno: null,
  actualizadoEn: "2026-12-13T10:00:00.000Z",
  clasificacion: {
    tema: "TEC-PRO",
    subtemaId: null,
    ciclo: 1,
    temasRelacionados: [],
    competencias: [{ competencia: "orientacion_ciudadania", peso: 1 }],
    modalidades: ["virtual_asincronica"],
    poblacionObjetivo: "Servidores públicos",
    canales: ["presencial"],
    roles: [],
  },
  cuerpo: {
    tipo: "documento",
    formato: "pdf",
    proveedorVideo: null,
    urlExterna: null,
    autorFuente: "Alcaldía de Bogotá (datos de demostración)",
    permiteDescarga: true,
    transcripcion: null,
    textoAlternativo: null,
    personasIdentificables: false,
  },
});

const entidadDemo = Schema.decodeUnknownSync(Entidad)({
  codigo: "SDS",
  nombre: "Secretaría Distrital de Salud",
  descripcion: "Salud pública en Bogotá",
  tramitesFrecuentes: ["Afiliación al régimen subsidiado"],
  canalesPrincipales: ["presencial", "telefonico"],
  poblacionFrecuente: "Familias y cuidadores",
  colorPrimario: "#1E6B52",
});

describe("validarBorradorIa", () => {
  it("parses valid AI JSON and always keeps the catalog's official source intact (rule 3)", () => {
    const salida = validarBorradorIa(
      '```json\n{"tituloAdaptado":"Guía para Salud","resumenContextual":"Aplicación en puntos de salud.","ejemplosEntidad":[{"situacion":"Consulta por afiliación","aplicacion":"Explicar el paso oficial."}],"notasPracticas":["Escuchar primero"],"diapositivas":[{"titulo":"En Salud","puntos":["Claridad y respeto"]}]}\n```',
      {
        contenido: contenidoDemo,
        entidad: entidadDemo,
        objetivo: "Mejorar orientación en afiliación",
        formatoExportacion: "pdf",
        temasPorReforzar: ["TEC-PRO"],
        extractoOriginal: "Texto oficial del PDF",
      },
      "claude",
    );
    expect(Option.isSome(salida)).toBe(true);
    if (Option.isSome(salida)) {
      expect(salida.value.origen).toBe("ia");
      expect(salida.value.proveedorIa).toBe("claude");
      expect(salida.value.fuenteOficial).toBe("Manual V3, Cap. II §6.4");
      expect(salida.value.extractoOriginalUsado).toBe(true);
    }
  });

  it("selects between Claude, Azure AI Foundry and rules fallback cleanly", () => {
    const ambos = leerConfigPersonalizador({
      PERSONALIZADOR_PROVEEDOR: "foundry",
      ANTHROPIC_API_KEY: "sk-ant-test",
      AZURE_FOUNDRY_API_KEY: "az-test",
    });
    expect(resolverProveedorIa("auto", ambos)).toBe("foundry");
    expect(resolverProveedorIa("claude", ambos)).toBe("claude");
    expect(resolverProveedorIa("foundry", ambos)).toBe("foundry");

    const soloFoundry = leerConfigPersonalizador({
      AZURE_FOUNDRY_API_KEY: "az-test",
    });
    expect(resolverProveedorIa("auto", soloFoundry)).toBe("foundry");
    expect(resolverProveedorIa("claude", soloFoundry)).toBeUndefined();

    const sinLlaves = leerConfigPersonalizador({});
    expect(resolverProveedorIa("auto", sinLlaves)).toBeUndefined();
  });

  it("returns none when the AI output is invalid or empty", () => {
    const salida = validarBorradorIa("no es json", {
      contenido: contenidoDemo,
      entidad: entidadDemo,
      objetivo: "",
      formatoExportacion: "pptx",
      temasPorReforzar: [],
      extractoOriginal: "",
    });
    expect(Option.isNone(salida)).toBe(true);
  });
});

describe("entity personalization HTTP API", () => {
  const servidor = crearServidor(
    conSemilla(BaseDatosLocal()),
    Layer.succeed(ConfigConsola, ConfigConsola.of({ usuariosPrueba: false })),
    SimuladorMockLive,
    undefined,
    DatosDemoLive,
  );

  const pedir = (metodo: string, ruta: string, cookie: string, cuerpo?: string) => {
    const headers = new Headers({ "content-type": "application/json", cookie });
    const init: RequestInit = { method: metodo, headers };
    if (cuerpo !== undefined) {
      init.body = cuerpo;
    }
    return servidor.handler(new Request(`http://localhost:3001${ruta}`, init), Context.empty());
  };

  const entrar = async (correo: string) => {
    const respuesta = await pedir(
      "POST",
      authRoutes.signInEmail,
      "",
      JSON.stringify({
        email: correo,
        password: "Cuidadores2026!",
      }),
    );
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
  const enDias = (dias: number) =>
    new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);

  let admin = "";
  let lider = "";
  let ana = "";
  let beto = "";

  beforeAll(async () => {
    admin = await entrar("admin@bogota.gov.co");
    lider = await entrar("lider@bogota.gov.co");
    ana = await entrar("servidor@bogota.gov.co");
    beto = await entrar("servidor2@bogota.gov.co");
    // Move beto to SDM so we can verify cross-entity download isolation
    expect(
      (
        await pedir(
          "PUT",
          `${catalogoRoutes.consolaEntidades}/miembros/${await usuarioId(beto)}`,
          admin,
          JSON.stringify({ entidad: "SDM" }),
        )
      ).status,
    ).toBe(200);
  }, 60_000);

  afterAll(async () => {
    await servidor.dispose();
  });

  it("personalizes PDF and PPTX materials for SG and restricts binary downloads to SG", async () => {
    const habilitados = await json(Schema.Array(Contenido), pedir("GET", `${L}/contenidos`, lider));
    const documento = habilitados.find((item) => item.tipo === "documento");
    const presentacion = habilitados.find((item) => item.tipo === "presentacion");
    const protocolo = habilitados.find((item) => item.tipo === "protocolo");
    expect(documento).toBeDefined();
    expect(presentacion).toBeDefined();
    expect(protocolo).toBeDefined();
    if (documento === undefined || presentacion === undefined || protocolo === undefined) {
      return;
    }

    // Protocols are rejected with 422
    expect(
      (
        await pedir(
          "POST",
          `${L}/personalizar`,
          lider,
          JSON.stringify({
            contenidoId: protocolo.id,
            objetivo: "Reforzar trato respetuoso",
            formatoExportacion: "pdf",
          }),
        )
      ).status,
    ).toBe(422);

    const borradorPdf = await json(
      BorradorAdaptacion,
      pedir(
        "POST",
        `${L}/personalizar`,
        lider,
        JSON.stringify({
          contenidoId: documento.id,
          objetivo: "Orientación en SuperCADE para personas mayores",
          formatoExportacion: "pdf",
        }),
      ),
    );
    expect(borradorPdf.fuenteOficial).toBe(documento.fuenteRef);
    expect(borradorPdf.tituloAdaptado).toContain("Secretaría General");

    const borradorPptx = await json(
      BorradorAdaptacion,
      pedir(
        "POST",
        `${L}/personalizar`,
        lider,
        JSON.stringify({
          contenidoId: presentacion.id,
          objetivo: "Explicar negativas con claridad en CADE",
          formatoExportacion: "pptx",
        }),
      ),
    );
    expect(borradorPptx.extractoOriginalUsado).toBe(true);

    const curso = await json(
      Sesion,
      pedir(
        "POST",
        `${L}/sesiones`,
        lider,
        JSON.stringify({
          titulo: "Curso contextualizado SG",
          descripcion: "Materiales adaptados para ventanillas CADE",
          tema: documento.clasificacion.tema,
          agenda: {
            modalidad: "virtual_asincronica",
            disponibleDesde: enDias(0),
            disponibleHasta: enDias(5),
          },
          contenidoIds: [documento.id, presentacion.id],
        }),
      ),
    );

    const guardadaPdf = await json(
      AdaptacionSesion,
      pedir(
        "POST",
        `${L}/sesiones/${curso.id}/adaptaciones`,
        lider,
        JSON.stringify({
          contenidoId: borradorPdf.contenidoId,
          formatoExportacion: "pdf",
          tituloAdaptado: borradorPdf.tituloAdaptado,
          resumenContextual: borradorPdf.resumenContextual,
          ejemplosEntidad: borradorPdf.ejemplosEntidad,
          notasPracticas: borradorPdf.notasPracticas,
          diapositivas: borradorPdf.diapositivas,
          origen: borradorPdf.origen,
        }),
      ),
    );
    const guardadaPptx = await json(
      AdaptacionSesion,
      pedir(
        "POST",
        `${L}/sesiones/${curso.id}/adaptaciones`,
        lider,
        JSON.stringify({
          contenidoId: borradorPptx.contenidoId,
          formatoExportacion: "pptx",
          tituloAdaptado: borradorPptx.tituloAdaptado,
          resumenContextual: borradorPptx.resumenContextual,
          ejemplosEntidad: borradorPptx.ejemplosEntidad,
          notasPracticas: borradorPptx.notasPracticas,
          diapositivas: borradorPptx.diapositivas,
          origen: borradorPptx.origen,
        }),
      ),
    );
    expect(guardadaPdf.entidad).toBe("SG");
    expect(guardadaPptx.entidad).toBe("SG");

    // Caregiver of SG sees both adaptations in session detail and downloads valid binaries
    const detalleAna = await json(
      SesionDetalle,
      pedir("GET", `${catalogoRoutes.sesiones}/${curso.id}`, ana),
    );
    expect(detalleAna.adaptaciones).toHaveLength(2);

    const rutaPdf = `${catalogoRoutes.adaptaciones}/${guardadaPdf.id}/archivo`;
    const descargaPdf = await pedir("GET", rutaPdf, ana);
    expect(descargaPdf.status).toBe(200);
    expect(descargaPdf.headers.get("content-type")).toBe("application/pdf");
    const pdfBytes = new Uint8Array(await descargaPdf.arrayBuffer());
    expect(new TextDecoder("latin1").decode(pdfBytes.slice(0, 4))).toBe("%PDF");

    const rutaPptx = `${catalogoRoutes.adaptaciones}/${guardadaPptx.id}/archivo`;
    const descargaPptx = await pedir("GET", rutaPptx, ana);
    expect(descargaPptx.status).toBe(200);
    const pptxBytes = new Uint8Array(await descargaPptx.arrayBuffer());
    expect(pptxBytes[0]).toBe(0x50);
    expect(pptxBytes[1]).toBe(0x4b);

    // Cross-entity caregiver gets 404; unauthenticated gets 401
    expect((await pedir("GET", rutaPdf, beto)).status).toBe(404);
    expect((await pedir("GET", rutaPdf, "")).status).toBe(401);
  });
});
