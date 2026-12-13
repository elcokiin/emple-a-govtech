import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import {
  AdaptacionSesion,
  BorradorAdaptacion,
  DatosAdaptacion,
  MIME_POR_FORMATO,
  PedidoPersonalizacion,
  esMaterialPersonalizable,
  formatoSugeridoPara,
  mimeDeExportacion,
} from "./index.ts";

const ID_CONTENIDO = "d0c00000-0000-4000-8000-000000000001";
const ID_SESION = "d0c00000-0000-4000-8000-000000000010";
const ID_ADAPTACION = "d0c00000-0000-4000-8000-000000000020";

describe("adaptacion domain contracts", () => {
  it("identifies only documents and presentations as personalizable materials", () => {
    expect(esMaterialPersonalizable({ tipo: "documento" })).toBe(true);
    expect(esMaterialPersonalizable({ tipo: "presentacion" })).toBe(true);
    expect(esMaterialPersonalizable({ tipo: "protocolo" })).toBe(false);
    expect(esMaterialPersonalizable({ tipo: "video" })).toBe(false);
    expect(esMaterialPersonalizable({ tipo: "caso" })).toBe(false);
    expect(esMaterialPersonalizable({ tipo: "tarjeta" })).toBe(false);
  });

  it("picks the matching export format and MIME type", () => {
    expect(formatoSugeridoPara({ tipo: "documento" })).toBe("pdf");
    expect(formatoSugeridoPara({ tipo: "presentacion" })).toBe("pptx");
    expect(mimeDeExportacion("pdf")).toBe(MIME_POR_FORMATO.pdf);
    expect(mimeDeExportacion("pptx")).toBe(MIME_POR_FORMATO.pptx);
  });

  it("decodes personalization request, draft, submission and saved adaptation", () => {
    const pedido = Schema.decodeUnknownSync(PedidoPersonalizacion)({
      contenidoId: ID_CONTENIDO,
      objetivo: "  Mejorar orientación en comparendos  ",
      formatoExportacion: "pptx",
      proveedor: "claude",
    });
    expect(pedido.objetivo).toBe("Mejorar orientación en comparendos");
    expect(pedido.proveedor).toBe("claude");

    const base = {
      contenidoId: ID_CONTENIDO,
      formatoExportacion: "pptx",
      tituloAdaptado: "El «no» bien explicado — Secretaría Distrital de Movilidad",
      resumenContextual: "Contextualiza los pasos del Manual V3 para ventanillas de movilidad.",
      ejemplosEntidad: [
        {
          situacion: "Un conductor pregunta por la impugnación fuera de plazo.",
          aplicacion: "Explicar con calma la razón oficial y la ruta vigente.",
        },
      ],
      notasPracticas: ["No inventar plazos ni exoneraciones sin fuente oficial."],
      diapositivas: [
        {
          titulo: "Contexto en Movilidad",
          puntos: ["Escucha sin interrumpir", "Lenguaje claro en comparendos"],
        },
      ],
      origen: "reglas",
    };

    const borrador = Schema.decodeUnknownSync(BorradorAdaptacion)({
      ...base,
      fuenteOficial: "Manual V3, Cap. III §2.7",
      extractoOriginalUsado: true,
      proveedorIa: null,
    });
    expect(borrador.fuenteOficial).toBe("Manual V3, Cap. III §2.7");

    const datos = Schema.decodeUnknownSync(DatosAdaptacion)(base);
    expect(datos.diapositivas).toHaveLength(1);

    const guardada = Schema.decodeUnknownSync(AdaptacionSesion)({
      ...base,
      id: ID_ADAPTACION,
      sesionId: ID_SESION,
      entidad: "SDM",
      fuenteOficial: "Manual V3, Cap. III §2.7",
      mime: MIME_POR_FORMATO.pptx,
      tamanoBytes: 24_500,
      paginas: 5,
      creadaEn: "2026-12-13T12:00:00.000Z",
    });
    expect(guardada.entidad).toBe("SDM");
  });
});
