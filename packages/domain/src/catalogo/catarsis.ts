import * as Schema from "effect/Schema";
import { Id, Instante } from "./comunes.ts";
import { CodigoContenido } from "./contenido.ts";
import { CodigoTema } from "./matriz.ts";

const Texto = (maximo: number) => Schema.String.pipe(Schema.check(Schema.isMaxLength(maximo)));
const TextoObligatorio = (maximo: number) =>
  Schema.Trim.pipe(Schema.check(Schema.isNonEmpty()), Schema.check(Schema.isMaxLength(maximo)));

export const Sensacion = Schema.Literals(["bien", "regular", "cargado", "necesito_hablar"]);
export type Sensacion = typeof Sensacion.Type;

/** What the feeling is about. Real service is only described, never recorded (rule 2). */
export const SobreQue = Schema.Literals(["practica", "sesion", "curso", "atencion_real"]);

/** "¿Cómo me he sentido?": only totals reach the EHS team, never the comment. */
export const CatarsisSensacion = Schema.Struct({
  tipo: Schema.Literal("sensacion"),
  sensacion: Sensacion,
  sobre: SobreQue,
  comentario: Texto(1000),
});

/** "¿Qué me gustaría mejorar?" about the courses, optionally about one content. */
export const CatarsisMejora = Schema.Struct({
  tipo: Schema.Literal("mejora"),
  contenidoId: Schema.NullOr(Id),
  comentario: TextoObligatorio(1000),
});

/** "Una situación retadora": what happened and how it was handled. */
export const CatarsisSituacion = Schema.Struct({
  tipo: Schema.Literal("situacion"),
  quePaso: TextoObligatorio(2000),
  comoLaGestione: TextoObligatorio(2000),
  tema: Schema.NullOr(CodigoTema),
  /** Only with this consent can the team turn it into a case or a practice for everyone. */
  autorizaCompartir: Schema.Boolean,
});

export const NuevaEntradaCatarsis = Schema.Union([
  CatarsisSensacion,
  CatarsisMejora,
  CatarsisSituacion,
]);
export type NuevaEntradaCatarsis = typeof NuevaEntradaCatarsis.Type;

/** What the caregiver gets back after registering a Catarsis entry. */
export class EntradaCatarsisGuardada extends Schema.Class<EntradaCatarsisGuardada>(
  "EntradaCatarsisGuardada",
)({
  id: Id,
  recibidoEn: Instante,
  /** How many emails, numbers or addresses were hidden before saving. */
  datosOcultos: Schema.Int,
  /** The caregiver asked to talk with someone: the screen shows the fixed support card. */
  apoyo: Schema.Boolean,
}) {}

/** One of the caregiver's own written Catarsis entries, as saved (personal data already hidden). */
export class EntradaCatarsisMia extends Schema.Class<EntradaCatarsisMia>("EntradaCatarsisMia")({
  id: Id,
  entrada: NuevaEntradaCatarsis,
  recibidoEn: Instante,
}) {}

/** Groups under this size are not shown, so nobody can be singled out (datos-e-indicadores). */
export const MINIMO_PARA_TOTALES = 5;

/**
 * What the EHS team sees from Catarsis: feelings only as totals (and only from
 * `MINIMO_PARA_TOTALES` answers), suggestions and situations without anyone's identity.
 */
export class ResumenCatarsis extends Schema.Class<ResumenCatarsis>("ResumenCatarsis")({
  totalSensaciones: Schema.Int,
  sensaciones: Schema.NullOr(
    Schema.Array(Schema.Struct({ sensacion: Sensacion, cantidad: Schema.Int })),
  ),
  mejoras: Schema.Array(
    Schema.Struct({
      id: Id,
      contenido: Schema.NullOr(Schema.Struct({ codigo: CodigoContenido, titulo: Schema.String })),
      comentario: Schema.String,
      recibidoEn: Instante,
    }),
  ),
  situaciones: Schema.Array(
    Schema.Struct({
      id: Id,
      quePaso: Schema.String,
      comoLaGestione: Schema.String,
      tema: Schema.NullOr(CodigoTema),
      autorizaCompartir: Schema.Boolean,
      recibidoEn: Instante,
    }),
  ),
}) {}

const PATRONES: ReadonlyArray<{ readonly patron: RegExp; readonly reemplazo: string }> = [
  { patron: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gu, reemplazo: "[correo oculto]" },
  {
    patron:
      /\b(?:calle|carrera|cra|kra|cl|cll|avenida|av|diagonal|dg|transversal|tv)\.?\s*\d+[a-z]?\s*(?:bis)?\s*(?:#|n[oº°]\.?)\s*\d+[a-z]?\s*-\s*\d+\b/giu,
    reemplazo: "[dirección oculta]",
  },
  { patron: /(?<!\w)\+?\d(?:[\s.-]?\d){6,}(?!\w)/gu, reemplazo: "[número oculto]" },
];

/**
 * Hides emails, Bogotá-style addresses and long numbers (ID cards, phones) before saving. Names are
 * not detected: the form asks not to write them.
 */
export const ocultarDatosPersonales = (
  texto: string,
): { readonly texto: string; readonly ocultos: number } =>
  PATRONES.reduce(
    (acumulado, { patron, reemplazo }) => {
      let ocultos = acumulado.ocultos;
      const limpio = acumulado.texto.replace(patron, () => {
        ocultos += 1;
        return reemplazo;
      });
      return { texto: limpio, ocultos };
    },
    { texto, ocultos: 0 },
  );
