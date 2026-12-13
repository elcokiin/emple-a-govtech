import { crearCapaModeloAzure, leerConfiguracionAsistente } from "@govtech/asistente";
import { TEMAS, propuestaPorReglas } from "@govtech/catalogo";
import {
  type Contenido,
  CodigoTema,
  Id,
  type PedidoRecomendacion,
  PropuestaSesion,
} from "@govtech/domain/catalogo";
import { ocultarDatosPersonales } from "@govtech/utils";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as LanguageModel from "effect/ai/LanguageModel";

const ESPERA_MAXIMA = Duration.seconds(25);
const MAX_CONTENIDOS = 8;

const INSTRUCCIONES = `Eres el asistente pedagógico de la Ruta del Cuidador (Alcaldía de Bogotá).
Un líder de entidad quiere crear una sesión o un curso para los servidores de su entidad.
Elige SOLO contenidos de la lista que te damos, por su id; nunca inventes contenidos ni
procedimientos. Prefiere los temas que la entidad necesita reforzar. Ordena los contenidos de lo
más básico (ciclo 1) a lo más avanzado (ciclo 3). Escribe en español, en lenguaje claro, sin
nombres de personas. Responde SOLO con un objeto JSON con estas claves:
{"titulo": string, "descripcion": string, "tema": código de tema de la lista, "contenidoIds":
[ids de la lista], "justificacion": string corta que explique por qué}.`;

const RespuestaModelo = Schema.Struct({
  titulo: Schema.NonEmptyString,
  descripcion: Schema.String,
  tema: CodigoTema,
  contenidoIds: Schema.Array(Id),
  justificacion: Schema.NonEmptyString,
});

const leerRespuesta = Schema.decodeUnknownOption(Schema.fromJsonString(RespuestaModelo));

/** The first JSON object in the model's text, which may come wrapped in prose or a code fence. */
const objetoEn = (texto: string) => {
  const inicio = texto.indexOf("{");
  const fin = texto.lastIndexOf("}");
  return inicio === -1 || fin <= inicio ? "" : texto.slice(inicio, fin + 1);
};

const nombreTema = (codigo: string) =>
  TEMAS.find((tema) => tema.codigo === codigo)?.nombre ?? codigo;

/**
 * Keeps only what the leader may use: enabled content ids, a topic that has them, and at most
 * `MAX_CONTENIDOS`. Returns none when nothing usable is left (rule 3: nothing invented).
 */
export const validarPropuestaIa = (
  texto: string,
  contenidos: ReadonlyArray<Contenido>,
): Option.Option<PropuestaSesion> =>
  Option.flatMap(leerRespuesta(objetoEn(texto)), (respuesta) => {
    const permitidos = new Set(contenidos.map((contenido) => contenido.id));
    const ids = [...new Set(respuesta.contenidoIds)]
      .filter((id) => permitidos.has(id))
      .slice(0, MAX_CONTENIDOS);
    if (ids.length === 0) {
      return Option.none();
    }
    const temaValido = contenidos.some(
      (contenido) => contenido.clasificacion.tema === respuesta.tema,
    );
    const tema = temaValido
      ? respuesta.tema
      : (contenidos.find((contenido) => contenido.id === ids[0])?.clasificacion.tema ??
        respuesta.tema);
    return Option.some(
      new PropuestaSesion({
        titulo: respuesta.titulo,
        descripcion: respuesta.descripcion,
        tema,
        contenidoIds: ids,
        justificacion: respuesta.justificacion,
        origen: "ia",
      }),
    );
  });

const describir = (
  pedido: PedidoRecomendacion,
  contenidos: ReadonlyArray<Contenido>,
  temasPorReforzar: ReadonlyArray<string>,
) =>
  [
    `Objetivo del líder: ${ocultarDatosPersonales(pedido.objetivo)}`,
    `Modalidad: ${pedido.modalidad}`,
    `Temas por reforzar en la entidad (de más a menos urgente): ${
      temasPorReforzar.length === 0
        ? "sin datos suficientes"
        : temasPorReforzar.map((tema) => `${tema} (${nombreTema(tema)})`).join(", ")
    }`,
    "Contenidos habilitados (id | tema | ciclo | tipo | título):",
    ...contenidos.map(
      (contenido) =>
        `${contenido.id} | ${contenido.clasificacion.tema} | ${contenido.clasificacion.ciclo} | ${contenido.tipo} | ${contenido.titulo}`,
    ),
  ].join("\n");

export interface ServicioRecomendador {
  /**
   * A proposal for the leader. Uses the AI model when it is configured and answers with usable
   * content; otherwise the rules. Never fails: with no enabled content it returns none.
   */
  readonly recomendar: (
    pedido: PedidoRecomendacion,
    contenidos: ReadonlyArray<Contenido>,
    temasPorReforzar: ReadonlyArray<string>,
  ) => Effect.Effect<Option.Option<PropuestaSesion>>;
}

export class Recomendador extends Context.Service<Recomendador, ServicioRecomendador>()(
  "@govtech/api/Recomendador",
) {}

/** Reads the Azure Foundry settings from the environment (`AZURE_FOUNDRY_*`). */
export const RecomendadorLive = Layer.sync(Recomendador, () => {
  const config = leerConfiguracionAsistente(process.env);
  const preguntarIa = (
    pedido: PedidoRecomendacion,
    contenidos: ReadonlyArray<Contenido>,
    temasPorReforzar: ReadonlyArray<string>,
  ) =>
    Effect.gen(function* () {
      const capa = yield* crearCapaModeloAzure(config);
      const respuesta = yield* LanguageModel.generateText({
        prompt: [
          { role: "system", content: INSTRUCCIONES },
          { role: "user", content: describir(pedido, contenidos, temasPorReforzar) },
        ],
      }).pipe(Effect.provide(capa), Effect.timeout(ESPERA_MAXIMA));
      return validarPropuestaIa(respuesta.text, contenidos);
    }).pipe(
      Effect.tapError((error) => Effect.logWarning(`Recomendación sin IA: ${String(error)}`)),
      Effect.orElseSucceed(() => Option.none<PropuestaSesion>()),
    );

  return Recomendador.of({
    recomendar: (pedido, contenidos, temasPorReforzar) =>
      Effect.gen(function* () {
        if (contenidos.length === 0) {
          return Option.none();
        }
        const deIa =
          config.apiKey === undefined
            ? Option.none<PropuestaSesion>()
            : yield* preguntarIa(pedido, contenidos, temasPorReforzar);
        return Option.orElse(deIa, () =>
          Option.fromNullishOr(propuestaPorReglas(pedido, contenidos, temasPorReforzar)),
        );
      }),
  });
});
