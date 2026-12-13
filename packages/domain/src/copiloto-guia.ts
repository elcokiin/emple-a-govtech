import {
  type CierreCopiloto,
  fuenteDelManual,
  PasoCopiloto,
  RespuestaCierre,
  RespuestaCopiloto,
  type SituacionCopiloto,
  type SolicitudCopiloto,
  TarjetaFija,
} from "./copiloto.ts";

// Contenido tomado solo del Manual V3 (cap. III, P-2.6 p. 57 y P-2.7 p. 59) y de
// docs/producto/apoyo-situaciones-estresantes.md. Pendiente de revisión por un profesional en
// salud mental antes de publicarse (ver docs/producto/apoyo-situaciones-estresantes.md).

const AVISO =
  "Esta guía no diagnostica ni reemplaza el apoyo psicológico. No guarda lo que ocurrió ni lo que escribiste.";

const A_QUIEN_ACUDIR_PUNTO =
  "A tu líder o coordinador del punto y a seguridad del punto. Si hay peligro, llama al 123.";

const RESPIRACION = "Respira: inhala 4 segundos, sostén 4 y exhala 6. Repite tres veces.";

/** Approved fixed cards (seguridad, frase para bajar tensión, a quién llamar). Web falls back to these if the API fails. */
export const TARJETAS_FIJAS: ReadonlyArray<TarjetaFija> = [
  new TarjetaFija({
    id: "seguridad",
    titulo: "Seguridad primero",
    texto: "Si hay peligro: aléjate, avisa a seguridad del punto y llama al 123.",
  }),
  new TarjetaFija({
    id: "frase",
    titulo: "Una frase para bajar la tensión",
    texto: "Le estoy escuchando atentamente.",
  }),
  new TarjetaFija({
    id: "llamar",
    titulo: "A quién llamar",
    texto:
      "A seguridad del punto, a tu líder o coordinador y, en una emergencia, al 123. No estás solo o sola.",
  }),
];

const FUENTE_ALTERADAS = fuenteDelManual({
  capitulo: "III",
  protocoloId: "P-2.7",
  nombre: "Atención a personas alteradas",
  pagina: 59,
});

const FUENTE_SOBRECARGA = fuenteDelManual({
  capitulo: "III",
  protocoloId: "P-2.6",
  nombre: "Sobrecarga emocional del servidor o servidora",
  pagina: 57,
});

const PASOS_MOLESTA: ReadonlyArray<PasoCopiloto> = [
  new PasoCopiloto({
    texto:
      "Escucha sin interrumpir, aunque la persona eleve la voz, y valida lo que siente. No lo tomes como algo personal.",
    fuente: FUENTE_ALTERADAS,
  }),
  new PasoCopiloto({
    texto:
      "No discutas quién tiene la razón. Busca una solución posible y no prometas lo que no está en tus competencias.",
    fuente: FUENTE_ALTERADAS,
  }),
  new PasoCopiloto({
    texto:
      "Si la conducta persiste, avisa a tu líder del punto. Si la persona graba la atención, no se lo impidas.",
    fuente: FUENTE_ALTERADAS,
  }),
];

const PASOS_SOBRECARGA: ReadonlyArray<PasoCopiloto> = [
  new PasoCopiloto({
    texto: "Detente unos segundos y respira profundo tres veces.",
    fuente: FUENTE_SOBRECARGA,
  }),
  new PasoCopiloto({
    texto:
      "Reconoce lo que sientes y pide apoyo o un relevo temporal a un compañero, compañera o a tu coordinador.",
    fuente: FUENTE_SOBRECARGA,
  }),
  new PasoCopiloto({
    texto:
      "Retoma la atención con actitud neutral y voz calmada. Después, informa a tu líder o pide acompañamiento.",
    fuente: FUENTE_SOBRECARGA,
  }),
];

const PRACTICAR_MOLESTA = "C22";

function urgente(situacion: SituacionCopiloto): RespuestaCopiloto {
  return new RespuestaCopiloto({
    situacion,
    modo: "urgente",
    seguridad: TARJETAS_FIJAS,
    pasos: [],
    frases: [],
    cuidarte: RESPIRACION,
    aQuienAcudir: A_QUIEN_ACUDIR_PUNTO,
    aviso: AVISO,
  });
}

/** Words that only raise the situation to "agresion"; they never lower it nor interpret the person. */
const PATRON_AGRESION = /\b(golpe\w*|amenaz\w*|arma|armas|insult\w*|agred\w*|agresi\w*)\b/u;

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function situacionAfinada(solicitud: SolicitudCopiloto): SituacionCopiloto {
  if (solicitud.situacion === "persona-en-crisis" || solicitud.situacion === "agresion") {
    return solicitud.situacion;
  }
  if (
    solicitud.descripcion !== undefined &&
    PATRON_AGRESION.test(normalizar(solicitud.descripcion))
  ) {
    return "agresion";
  }
  return solicitud.situacion;
}

/** Pure and deterministic: same request, same answer. No I/O, no model. */
export function armarGuia(solicitud: SolicitudCopiloto): RespuestaCopiloto {
  const situacion = situacionAfinada(solicitud);

  switch (situacion) {
    case "agresion":
    case "persona-en-crisis":
      return urgente(situacion);
    case "persona-molesta":
      return new RespuestaCopiloto({
        situacion,
        modo: "guia",
        seguridad: [],
        pasos: PASOS_MOLESTA,
        frases: ["Le estoy escuchando atentamente.", "Entiendo su molestia."],
        cuidarte: `La molestia de la ciudadanía no es personal. ${RESPIRACION}`,
        aQuienAcudir: A_QUIEN_ACUDIR_PUNTO,
        practicarCasoId: PRACTICAR_MOLESTA,
        aviso: AVISO,
      });
    case "me-siento-sobrepasado":
      return new RespuestaCopiloto({
        situacion,
        modo: "guia",
        seguridad: [],
        pasos: PASOS_SOBRECARGA,
        frases: ["Me siento tenso/a, pero puedo manejar esta situación."],
        cuidarte: `Cuidarte también es cuidar a los demás. ${RESPIRACION}`,
        aQuienAcudir:
          "A un compañero o a tu coordinador para un relevo corto. Después, a tu líder, a bienestar de tu entidad o a tu ARL.",
        aviso: AVISO,
      });
    case "no-se-el-tramite":
      return new RespuestaCopiloto({
        situacion,
        modo: "sinFuente",
        seguridad: [],
        pasos: [],
        frases: [],
        cuidarte: "No tienes que saberlo todo: pedir apoyo también es atender bien.",
        aQuienAcudir:
          "No tengo una fuente del Manual para este trámite. Pregunta a tu líder o coordinador, o a un compañero con experiencia.",
        aviso: AVISO,
      });
  }
}

/** Fixed answer to "¿Cómo quedaste?". */
export function armarCierre(cierre: CierreCopiloto): RespuestaCierre {
  switch (cierre.estado) {
    case "bien":
      return new RespuestaCierre({
        estado: cierre.estado,
        mensaje: "Qué bueno. Gracias por cuidarte. Si más tarde cambia, aquí estamos.",
      });
    case "cargado":
      return new RespuestaCierre({
        estado: cierre.estado,
        mensaje:
          "Es normal sentirse cargado después de una atención difícil. Pide un relevo corto a un compañero o a tu coordinador y, al final de la jornada, cuéntaselo a tu líder.",
      });
    case "necesito-hablar":
      return new RespuestaCierre({
        estado: cierre.estado,
        mensaje:
          "Gracias por decirlo. No tienes que cargar con esto solo o sola. Solo se contacta a alguien si tú lo pides.",
        aQuienAcudir:
          "Habla con un compañero de apoyo, con bienestar de tu entidad o con tu ARL. Si hay peligro, llama al 123.",
      });
  }
}
