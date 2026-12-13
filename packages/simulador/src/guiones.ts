import type { CasoSimulador, EmocionCiudadano } from "@govtech/domain/simulador";
import { nombrePersona } from "@govtech/domain/simulador";

/** One line the simulated citizen says, with the intensity it is said with. */
export interface LineaGuion {
  readonly texto: string;
  readonly emocion: EmocionCiudadano;
}

/**
 * The citizen's script: at least one line and a closing. The closing is what the person says when
 * the script is over, never a grade or a mention of the simulation.
 */
export interface GuionCaso {
  readonly lineas: readonly [LineaGuion, ...LineaGuion[]];
  readonly cierre: string;
}

/** Clamps an emotional intensity to the four values the screen knows. */
export const emocionAjustada = (valor: number): EmocionCiudadano => {
  if (valor <= 1) return 1;
  if (valor >= 4) return 4;
  if (valor === 2) return 2;
  return 3;
};

const EMOCION_POR_DIFICULTAD = {
  tranquilo: 2,
  predispuesto: 3,
  exaltado: 4,
} satisfies { readonly [Dificultad in CasoSimulador["dificultad"]]: EmocionCiudadano };

/**
 * Handcrafted scripts of the seeded catalog cases. They are written as ordinary people from
 * Bogotá: short sentences, one idea per turn, no mention of being a simulation and no grades.
 */
const GUIONES: ReadonlyMap<string, GuionCaso> = new Map([
  [
    "CASO-1.3",
    {
      lineas: [
        {
          texto:
            "Buenos días. Mi nombre es Rey. Me robaron la cédula y no sé bien qué hacer; vine al SuperCADE Calle 13 a preguntar.",
          emocion: 2,
        },
        {
          texto:
            "También quería saber si hay un refugio cerca. Es que a veces se me olvidan las cosas y no recuerdo a dónde ir.",
          emocion: 2,
        },
        {
          texto:
            "¿Usted me puede escribir los dos lugares? Así no se me olvida y puedo ir primero a uno y después al otro.",
          emocion: 1,
        },
      ],
      cierre: "Muchas gracias, señor. Con esto ya sé para dónde coger.",
    },
  ],
  [
    "CASO-1.9",
    {
      lineas: [
        {
          texto:
            "Buenas tardes. Soy María Rodríguez. Vengo a preguntar por los subsidios distritales, que no sé si me puedan ayudar.",
          emocion: 3,
        },
        {
          texto:
            'Y le cuento: allá en la fila alguien me llamó "abuelita" y no me gustó. Yo no soy la abuelita de nadie.',
          emocion: 3,
        },
        {
          texto:
            "Necesito que me expliquen bien, porque veo y oigo poco. ¿Me lo puede escribir en letra grande y confirmarme qué debo hacer?",
          emocion: 2,
        },
      ],
      cierre: "Gracias, joven. Así sí entendí. Que Dios le pague.",
    },
  ],
  [
    "CASO-2.6",
    {
      lineas: [
        {
          texto:
            "¡Buenas! Llevo más de una hora esperando en el SuperCADE Manitas y nadie me dice nada.",
          emocion: 4,
        },
        {
          texto: "¿Ustedes creen que uno no tiene más que hacer? Necesito una solución ya.",
          emocion: 4,
        },
        {
          texto:
            "Yo entiendo que hay mucha gente, pero nadie me explicó por qué va tan lento ni cuándo me van a atender.",
          emocion: 3,
        },
      ],
      cierre: "Bueno, gracias por explicarme. Vuelvo cuando me avisen.",
    },
  ],
  [
    "CASO-2.7",
    {
      lineas: [
        {
          texto:
            "Buenas tardes. Vengo a actualizar mi Registro Único de Víctimas y me dicen que esto se demora varias semanas.",
          emocion: 4,
        },
        {
          texto:
            "Ya me han incumplido otras veces. Estoy grabando todo con mi celular, ¿le molesta?",
          emocion: 4,
        },
        {
          texto:
            "No me diga que me calme. Necesito la verdad: qué sigue y cuánto va a tardar de verdad.",
          emocion: 3,
        },
      ],
      cierre: "Gracias por escucharme sin interrumpir. Ya sé qué paso sigue.",
    },
  ],
]);

const primeraOracion = (texto: string): string => {
  const [oracion = ""] = texto.split(/(?<=[.!?…])\s+/u);
  return oracion.trim();
};

const capitalizar = (texto: string): string =>
  texto.length === 0 ? texto : texto.charAt(0).toUpperCase() + texto.slice(1);

/** Third person verb at the beginning of the situation → first person, for the citizen's voice. */
const VERBOS_EN_PRIMERA_PERSONA: ReadonlyMap<string, string> = new Map([
  ["se acerca", "me acerco"],
  ["se sienta", "me siento"],
  ["llega", "llego"],
  ["acude", "acudo"],
  ["viene", "vengo"],
  ["entra", "entro"],
  ["pregunta", "pregunto"],
  ["busca", "busco"],
  ["necesita", "necesito"],
  ["quiere", "quiero"],
  ["solicita", "solicito"],
  ["trabaja", "trabajo"],
  ["tiene", "tengo"],
]);

/**
 * The situation is written in third person («Rey llega al SuperCADE…»). The citizen speaks in
 * first person, so the opening sentence is adapted; when the shape is unknown the sentence is kept
 * as it is, which still reads as the person's own account.
 */
const inicioEnPrimeraPersona = (situacion: string, nombre: string): string => {
  const oracion = primeraOracion(situacion);
  const sinNombre = oracion.startsWith(nombre)
    ? oracion.slice(nombre.length).replace(/^[,;:]?\s*(?:de\s+\d+\s+años[,;]?\s*)?/iu, "")
    : oracion;
  const minusculas = sinNombre.toLowerCase();
  for (const [tercera, primera] of VERBOS_EN_PRIMERA_PERSONA) {
    if (minusculas.startsWith(tercera)) {
      return `${primera}${sinNombre.slice(tercera.length)}`;
    }
  }
  return sinNombre;
};

/** Builds a coherent three-turn script + closing for any case the catalog publishes later. */
const guionGenerico = (caso: CasoSimulador): GuionCaso => {
  const nombre = nombrePersona(caso.personaCiudadano);
  const base = EMOCION_POR_DIFICULTAD[caso.dificultad];
  const inicio = capitalizar(inicioEnPrimeraPersona(caso.situacion, nombre));
  return {
    lineas: [
      {
        texto: `Buenos días. Me llamo ${nombre}. ${inicio}`,
        emocion: base,
      },
      {
        texto: "¿Usted me puede orientar? No quiero irme sin saber qué hacer.",
        emocion: base,
      },
      {
        texto: "¿Y qué tengo que hacer exactamente? Si me lo explica paso a paso, mejor.",
        emocion: emocionAjustada(base - 1),
      },
    ],
    cierre: "Listo, muchas gracias. Ahora sí sé qué sigue.",
  };
};

/**
 * The script of a practice case: handcrafted for the seeded cases, built from the situation, the
 * person and the difficulty for every new case the catalog publishes.
 */
export const guionParaCaso = (caso: CasoSimulador): GuionCaso =>
  GUIONES.get(caso.codigo) ?? guionGenerico(caso);
