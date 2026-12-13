import { Contenido } from "@govtech/domain/catalogo";
import * as Schema from "effect/Schema";

/** Demo data for tests only ("datos de demostración"). */

export const AUTOR = "11111111-1111-4111-8111-111111111111";
export const REVISOR = "22222222-2222-4222-8222-222222222222";
export const SUBTEMA_PRO_3 = "9f703a70-63e2-44c3-94b2-155ba1c7ce7e";
export const SUBTEMA_PRO_2 = "08799b23-01bc-4cf1-b78c-aa4b10ed2bee";

const decodificar = Schema.decodeUnknownSync(Contenido);

const comunes = {
  version: 1,
  estado: "publicado",
  descripcion: "Datos de demostración",
  fuenteRef: "Manual V3, Cap. III §2.7",
  duracionMin: 1,
  horasEquivalentes: null,
  autorId: AUTOR,
  revisorId: REVISOR,
  revisarAntesDe: null,
  fuenteExterna: "RUTA",
  idExterno: null,
  actualizadoEn: "2026-12-12T20:00:00.000Z",
};

const clasificacion = {
  tema: "TEC-PRO",
  subtemaId: SUBTEMA_PRO_3,
  ciclo: 3,
  temasRelacionados: ["SOC-SER"],
  competencias: [
    { competencia: "empatia", peso: 0.4 },
    { competencia: "resolucion_conflictos", peso: 0.6 },
  ],
  modalidades: ["virtual_asincronica"],
  poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
  canales: ["presencial", "telefonico"],
  roles: [],
};

export const tarjetaAlterada = decodificar({
  ...comunes,
  id: "33333333-3333-4333-8333-333333333333",
  codigo: "T-0001",
  titulo: "Persona alterada: qué decir",
  clasificacion,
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
    explicacion: "Nombrar que escuchas baja la tensión (Manual V3, Cap. III §2.7).",
    mediaUrl: null,
  },
});

export const protocoloMayores = decodificar({
  ...comunes,
  id: "44444444-4444-4444-8444-444444444444",
  codigo: "P-1.9",
  titulo: "Personas mayores",
  fuenteRef: "Manual V3, Cap. III §1.9",
  duracionMin: 6,
  clasificacion: {
    ...clasificacion,
    subtemaId: SUBTEMA_PRO_2,
    ciclo: 2,
    temasRelacionados: ["TEC-VOC"],
    competencias: [{ competencia: "orientacion_ciudadania", peso: 1 }],
    canales: ["presencial"],
  },
  cuerpo: {
    tipo: "protocolo",
    tipoProtocolo: "poblacional",
    capitulo: "III",
    pagina: 80,
    definicion: "Datos de demostración.",
    queHacer: ["Hablar de frente y con calma."],
    frasesSugeridas: ["Con gusto le explico paso a paso."],
    frasesEvitar: ["Abuelito"],
    marcoNormativo: [],
    vigenciaMeses: null,
  },
});

export const cursoAlterada = decodificar({
  ...comunes,
  id: "55555555-5555-4555-8555-555555555555",
  codigo: "CUR-0001",
  titulo: "Atender a una persona alterada",
  duracionMin: 30,
  clasificacion,
  cuerpo: {
    tipo: "curso",
    objetivoAprendizaje: "Bajar la tensión con una persona alterada",
    criterioFinalizacion: "todas_las_lecciones",
    lecciones: [
      { orden: 1, titulo: "Lee el protocolo", contenidoId: protocoloMayores.id, obligatoria: true },
      {
        orden: 2,
        titulo: "Responde la tarjeta",
        contenidoId: tarjetaAlterada.id,
        obligatoria: true,
      },
    ],
    pesoPin: null,
  },
});

/** The same card as a draft with another code, to check that drafts are not listed. */
export const borrador = decodificar({
  ...comunes,
  id: "66666666-6666-4666-8666-666666666666",
  codigo: "T-0002",
  estado: "borrador",
  revisorId: null,
  titulo: "Borrador de demostración",
  clasificacion,
  cuerpo: tarjetaAlterada.cuerpo,
});
