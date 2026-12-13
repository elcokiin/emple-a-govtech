import type {
  CasoSimulador,
  CriterioId,
  EmocionCiudadano,
  EvaluacionIa,
  MensajePractica,
} from "@govtech/domain/simulador";
import { normalizarTexto } from "@govtech/domain/simulador";
import { Contexto, Juicio, clasificar } from "@govtech/juez";
import type { NivelPaso as EsquemaNivelPaso, ReaccionTenso, Respuesta } from "@govtech/juez";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

/*
 * The judge of a practice: it answers the quality questions that `armarResultado` turns into the
 * screen the servant sees. It never approves or grades. The motor only knows this interface; a real
 * provider (a model, Jev) plugs in as another layer once the team approves sending transcripts to an
 * external service. Until then the default layer says «not available» and the result goes out in
 * `juezNoDisponible` mode.
 */

/** The judge did not answer, or there is no judge configured. */
export class JuezNoDisponible extends Schema.TaggedError<JuezNoDisponible>()("JuezNoDisponible", {
  motivo: Schema.String,
}) {}

export interface EntradaJuez {
  readonly caso: CasoSimulador;
  readonly transcripcion: ReadonlyArray<MensajePractica>;
  /** The numeric proposal for the mentor, when it exists. Only the demo judge reads it. */
  readonly evaluacion?: EvaluacionIa | null | undefined;
  /** The highest intensity the citizen reached, as the code saw it turn by turn. */
  readonly emocionMaxima?: EmocionCiudadano | undefined;
}

export interface VeredictoJuez {
  readonly juicio: Juicio;
  readonly contexto: Contexto;
}

export class JuezDePractica extends Context.Service<
  JuezDePractica,
  {
    readonly juzgar: (entrada: EntradaJuez) => Effect.Effect<VeredictoJuez, JuezNoDisponible>;
  }
>()("@govtech/simulador/JuezDePractica") {}

/*
 * Context facts. They are set by the code, never by the judge.
 */

/** Intensity from which the citizen counts as tense: 3 and 4 of the scale of 1 to 4. */
export const EMOCION_TENSA = 3;

/**
 * Text of the case that implies telling the person «no» or «that is not here»: the expected action
 * or the situation says the procedure cannot be done, is not possible or does not belong to the
 * entity. Simple on purpose: when the case does not say so, there is no refusal.
 * PENDIENTE: a case field «hay negativa» would make this exact.
 */
const NEGATIVA =
  /\b(no (le )?compete|no (es|resulta|sera) posible|no se puede|no (le )?puede(n)? (hacer|tramitar|atender|realizar)|no corresponde|no procede|no cumple|no aplica|rechaz\w+|negad[oa]|negativa)\b/u;

const sinTildes = (texto: string): string =>
  normalizarTexto(texto)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

/** True when the expected action or the situation of the case implies a refusal. */
export const casoImplicaNegativa = (caso: CasoSimulador): boolean =>
  NEGATIVA.test(sinTildes(`${caso.accionEsperada} ${caso.situacion}`));

/** Facts of the practice: refusal by the case, tension by the citizen's emotion (3 or 4). */
export const contextoDe = (caso: CasoSimulador, emocionMaxima: EmocionCiudadano | undefined) =>
  new Contexto({
    huboNegativa: casoImplicaNegativa(caso),
    huboTenso: emocionMaxima !== undefined && emocionMaxima >= EMOCION_TENSA,
  });

/** Default layer: there is no judge, so the result goes out as «review not available». */
export const JuezNoDisponibleLive = Layer.succeed(
  JuezDePractica,
  JuezDePractica.of({
    juzgar: () => Effect.fail(new JuezNoDisponible({ motivo: "No hay un juez configurado." })),
  }),
);

/*
 * Demo judge. DEMONSTRATION DATA: tests and local demos only, never a real judgment.
 *
 * It derives a plausible judgment deterministically:
 * 1. Scores 0-100 for empathy, clarity, information and closing. If the numeric proposal exists
 *    they are its scores; otherwise they come from counting keywords in the servant's sentences.
 * 2. Each question is a probability (score / 100, inverted when the question is negative) turned
 *    into si / no / dudoso with the same thresholds the juez package uses.
 * 3. With fewer than two servant turns almost everything is «dudoso», so the result falls to the
 *    «dudosa» mode like a real judge with too little evidence.
 */

const PALABRAS = {
  empatia:
    /\b(entiendo|comprendo|lamento|siento|disculpe|tiene razon|con gusto|claro que si|le ayudo|vamos a resolver|me imagino|molestia|tranquil\w*)\b/u,
  claridad: /\b(primero|luego|despues|paso|segundo|por ultimo|le explico|en resumen|significa)\b/u,
  cierre:
    /\b(algo mas|otra duda|alguna duda|quedo claro|radicado|seguimiento|a la orden|le queda claro)\b/u,
  informacion:
    /\b(radicado|ficha|portal|canal oficial|verific\w*|punto de atencion|registraduria)\b/u,
  irrespeto: /\b(calmese|no me compete|esperese|siguiente ventanilla|le toca|no sea)\b/u,
} as const;

interface Puntajes {
  readonly empatia: number;
  readonly claridad: number;
  readonly informacion: number;
  readonly cierre: number;
}

const porPalabras = (frases: ReadonlyArray<string>, patron: RegExp): number => {
  const aciertos = frases.filter((frase) => patron.test(frase)).length;
  return aciertos === 0 ? 20 : Math.min(95, 55 + 20 * aciertos);
};

const puntajeDe = (
  evaluacion: EvaluacionIa | null | undefined,
  id: CriterioId,
): number | undefined => evaluacion?.criterios.find((criterio) => criterio.id === id)?.puntaje;

const puntajesDe = (
  frases: ReadonlyArray<string>,
  evaluacion: EvaluacionIa | null | undefined,
): Puntajes => ({
  empatia: puntajeDe(evaluacion, "empatia") ?? porPalabras(frases, PALABRAS.empatia),
  claridad: puntajeDe(evaluacion, "claridad") ?? porPalabras(frases, PALABRAS.claridad),
  informacion:
    puntajeDe(evaluacion, "informacion_correcta") ?? porPalabras(frases, PALABRAS.informacion),
  cierre: puntajeDe(evaluacion, "cierre") ?? porPalabras(frases, PALABRAS.cierre),
});

const deProbabilidad = (puntaje: number): Respuesta => clasificar(puntaje / 100);
const invertida = (puntaje: number): Respuesta => clasificar(1 - puntaje / 100);

type NivelPaso = typeof EsquemaNivelPaso.Type;

const nivelDePaso = (puntaje: number): NivelPaso => {
  if (puntaje >= 75) return 3;
  if (puntaje >= 55) return 2;
  if (puntaje >= 35) return 1;
  return 0;
};

const reaccionDe = (puntaje: number): ReaccionTenso => {
  if (puntaje >= 70) return "acoge";
  if (puntaje >= 45) return "sigueConElTramite";
  return "discute";
};

const MIN_TURNOS_CON_EVIDENCIA = 2;

/** Derives a demonstration judgment from the transcript (and the proposal, if any). */
export const juicioDeDemostracion = (entrada: EntradaJuez, contexto: Contexto): Juicio => {
  const frases = entrada.transcripcion
    .filter((mensaje) => mensaje.rol === "servidor")
    .map((mensaje) => sinTildes(mensaje.texto));
  if (frases.length < MIN_TURNOS_CON_EVIDENCIA) {
    return new Juicio({
      reconoce: "dudoso",
      responde: "dudoso",
      explicaMotivo: "dudoso",
      daOpcion: "dudoso",
      siguientePaso: 1,
      terminoSinExplicar: "dudoso",
      compruebaDudas: "dudoso",
      irrespeto: "no",
      datoSinRespaldo: "dudoso",
      cumplioProtocolo: "dudoso",
      cometioError: "dudoso",
    });
  }
  const puntajes = puntajesDe(frases, entrada.evaluacion);
  const hayIrrespeto = frases.some((frase) => PALABRAS.irrespeto.test(frase));
  const infoIncorrecta = entrada.evaluacion?.banderas.includes("posible_info_incorrecta") === true;
  const base = {
    reconoce: deProbabilidad(puntajes.empatia),
    responde: deProbabilidad((puntajes.empatia + puntajes.claridad) / 2),
    explicaMotivo: deProbabilidad(puntajes.informacion),
    daOpcion: deProbabilidad(puntajes.cierre),
    siguientePaso: nivelDePaso(puntajes.informacion),
    terminoSinExplicar: invertida(puntajes.claridad),
    compruebaDudas: deProbabilidad(puntajes.cierre),
    irrespeto: hayIrrespeto ? "si" : "no",
    datoSinRespaldo: infoIncorrecta ? "si" : invertida(puntajes.informacion),
    cumplioProtocolo: deProbabilidad(puntajes.informacion),
    cometioError: infoIncorrecta ? "si" : "no",
  } as const;
  return contexto.huboTenso
    ? new Juicio({ ...base, reaccionTenso: reaccionDe(puntajes.empatia) })
    : new Juicio(base);
};

/** Demonstration layer (tests and local demos): deterministic, never a real judgment. */
export const JuezDemoLive = Layer.succeed(
  JuezDePractica,
  JuezDePractica.of({
    juzgar: (entrada) =>
      Effect.sync(() => {
        const contexto = contextoDe(entrada.caso, entrada.emocionMaxima);
        return { juicio: juicioDeDemostracion(entrada, contexto), contexto };
      }),
  }),
);
