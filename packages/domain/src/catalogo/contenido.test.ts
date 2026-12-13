import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { Contenido } from "./contenido.ts";

const AUTOR = "11111111-1111-4111-8111-111111111111";
const REVISOR = "22222222-2222-4222-8222-222222222222";

const clasificacion = {
  tema: "TEC-PRO",
  subtemaId: null,
  ciclo: 3,
  temasRelacionados: ["SOC-SER"],
  competencias: [{ competencia: "resolucion_conflictos", peso: 1 }],
  modalidades: ["virtual_asincronica"],
  poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
  canales: ["presencial"],
  roles: [],
};

const tarjeta = {
  tipo: "tarjeta",
  protocoloCodigo: "P-2.7",
  formato: "frase",
  enunciado: "Un ciudadano grita por la demora. ¿Qué dices?",
  opciones: [
    { id: "a", texto: "Cálmese, por favor" },
    { id: "b", texto: "Le estoy escuchando atentamente" },
    { id: "c", texto: "No grite" },
  ],
  correctas: ["b"],
  explicacion:
    "Nombrar que escuchas baja la tensión; pedir calma la sube (Manual V3, Cap. III §2.7).",
  mediaUrl: null,
};

const base = {
  id: "33333333-3333-4333-8333-333333333333",
  codigo: "T-0001",
  version: 1,
  estado: "borrador",
  titulo: "Persona alterada: qué decir",
  descripcion: "",
  clasificacion,
  cuerpo: tarjeta,
  fuenteRef: "Manual V3, Cap. III §2.7",
  duracionMin: 1,
  horasEquivalentes: null,
  autorId: AUTOR,
  revisorId: null,
  revisarAntesDe: null,
  fuenteExterna: "RUTA",
  idExterno: null,
  actualizadoEn: "2026-12-12T20:00:00.000Z",
};

const decodificar = Schema.decodeUnknownSync(Contenido);
const decodificarOpcion = Schema.decodeUnknownOption(Contenido);

describe("Contenido", () => {
  it("decodes a card and takes its kind from the body", () => {
    const resultado = decodificar(base);

    expect(resultado).toBeInstanceOf(Contenido);
    expect(resultado.tipo).toBe("tarjeta");
  });

  it("rejects a reviewer who is also the author", () => {
    expect(() => decodificar({ ...base, revisorId: AUTOR })).toThrow(/quien revisa/u);
    expect(decodificar({ ...base, revisorId: REVISOR }).revisorId).toBe(REVISOR);
  });

  it("rejects a card without competencies or with more than three", () => {
    const sin = { ...clasificacion, competencias: [] };
    const cuatro = {
      ...clasificacion,
      competencias: [
        { competencia: "empatia", peso: 0.5 },
        { competencia: "colaboracion", peso: 0.5 },
        { competencia: "efectividad", peso: 0.5 },
        { competencia: "comunicacion_efectiva", peso: 0.5 },
      ],
    };

    expect(() => decodificar({ ...base, clasificacion: sin })).toThrow(/de 1 a 3/u);
    expect(() => decodificar({ ...base, clasificacion: cuatro })).toThrow(/de 1 a 3/u);
  });

  it("rejects a correct answer that is not one of the options", () => {
    const cuerpo = { ...tarjeta, correctas: ["z"] };

    expect(() => decodificar({ ...base, cuerpo })).toThrow(/no está entre las opciones/u);
  });

  it("rejects an explanation longer than 280 characters", () => {
    const cuerpo = { ...tarjeta, explicacion: "a".repeat(281) };

    expect(Option.isNone(decodificarOpcion({ ...base, cuerpo }))).toBe(true);
  });

  it("rejects a true-or-false card without exactly two options", () => {
    const cuerpo = { ...tarjeta, formato: "vf" };

    expect(() => decodificar({ ...base, cuerpo })).toThrow(/verdadero o falso/u);
  });

  it("rejects a related topic equal to the main topic and more than two related topics", () => {
    const mismo = { ...clasificacion, temasRelacionados: ["TEC-PRO"] };
    const tres = { ...clasificacion, temasRelacionados: ["SOC-SER", "TEC-VOC", "TEC-COM"] };

    expect(() => decodificar({ ...base, clasificacion: mismo })).toThrow(/tema principal/u);
    expect(Option.isNone(decodificarOpcion({ ...base, clasificacion: tres }))).toBe(true);
  });

  it("rejects the same competency twice", () => {
    const repetida = {
      ...clasificacion,
      competencias: [
        { competencia: "empatia", peso: 0.5 },
        { competencia: "empatia", peso: 0.3 },
      ],
    };

    expect(() => decodificar({ ...base, clasificacion: repetida })).toThrow(/dos veces/u);
  });

  it("does not store the axis: a topic that is not a code is rejected", () => {
    const sinCodigo = { ...clasificacion, tema: "Aplicación de protocolos" };

    expect(Option.isNone(decodificarOpcion({ ...base, clasificacion: sinCodigo }))).toBe(true);
  });

  describe("material", () => {
    const video = {
      tipo: "video",
      formato: "url",
      proveedorVideo: "youtube",
      urlExterna: "https://www.youtube-nocookie.com/embed/aBcDeFgHiJk",
      autorFuente: "DDCS",
      permiteDescarga: false,
      transcripcion: "Transcripción manual de la demo.",
      textoAlternativo: null,
      personasIdentificables: false,
    };

    it("accepts a YouTube video for the demo (decision D2)", () => {
      expect(decodificar({ ...base, codigo: "V-0001", cuerpo: video }).tipo).toBe("video");
    });

    it("rejects a format that does not belong to the kind", () => {
      const cuerpo = { ...video, tipo: "imagen", formato: "pdf", proveedorVideo: null };

      expect(() => decodificar({ ...base, cuerpo })).toThrow(/no aplica/u);
    });

    it("rejects a link without URL and a video without provider", () => {
      const enlace = { ...video, tipo: "enlace", proveedorVideo: null, urlExterna: null };
      const sinProveedor = { ...video, proveedorVideo: null };

      expect(() => decodificar({ ...base, cuerpo: enlace })).toThrow(/necesita su URL/u);
      expect(() => decodificar({ ...base, cuerpo: sinProveedor })).toThrow(/proveedor/u);
    });

    it("rejects a plain http link", () => {
      const cuerpo = { ...video, urlExterna: "http://example.com" };

      expect(Option.isNone(decodificarOpcion({ ...base, cuerpo }))).toBe(true);
    });
  });

  describe("micro-course", () => {
    const leccion = (orden: number) => ({
      orden,
      titulo: `Lección ${orden}`,
      contenidoId: "44444444-4444-4444-8444-444444444444",
      obligatoria: true,
    });
    const curso = {
      tipo: "curso",
      objetivoAprendizaje: "Atender a una persona alterada",
      criterioFinalizacion: "todas_las_lecciones",
      lecciones: [leccion(1)],
      pesoPin: null,
    };
    const doce = Array.from({ length: 12 }, (_, indice) => leccion(indice + 1));
    const trece = [...doce, leccion(13)];

    it("accepts up to 12 lessons and 2 hours", () => {
      const cuerpo = { ...curso, lecciones: doce };

      expect(decodificar({ ...base, cuerpo, duracionMin: 120 }).tipo).toBe("curso");
    });

    it("rejects more than 12 lessons, more than 2 hours or a repeated order", () => {
      const conTrece = { ...curso, lecciones: trece };
      const repetido = { ...curso, lecciones: [leccion(1), leccion(1)] };

      expect(Option.isNone(decodificarOpcion({ ...base, cuerpo: conTrece }))).toBe(true);
      expect(() => decodificar({ ...base, cuerpo: curso, duracionMin: 121 })).toThrow(/2 horas/u);
      expect(() => decodificar({ ...base, cuerpo: repetido })).toThrow(/mismo orden/u);
    });
  });
});
