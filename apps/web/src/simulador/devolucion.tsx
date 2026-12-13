import { useAtomValue } from "@effect/atom-react";
import {
  type BanderaIa,
  type CasoSimulador,
  CRITERIOS_ORDEN,
  type EvaluacionIa,
  ETIQUETA_CRITERIO,
  type IntentoPractica,
  type MomentoClave,
  type PuntajeCriterio,
} from "@govtech/domain/simulador";
import type { Resultado as ResultadoJuez } from "@govtech/juez";
import {
  Badge,
  buttonVariants,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Notice,
  ScoreBar,
  ScoreSummary,
  SourceNote,
  Steps,
} from "@govtech/ui";
import { Check, TriangleAlert } from "lucide-react";
import { Resultado } from "../catalogo/comunes.tsx";
import { EsqueletoDevolucion } from "../catalogo/esqueletos.tsx";
import { Migas, useEnlace } from "../catalogo/navegacion.tsx";
import { CuerpoResultado } from "../resultado/resultado-practica.tsx";
import { intentoDetalleAtom } from "./atoms.ts";

export const PASOS_DE_PRACTICA = ["Contexto", "Conversación", "Devolución"];

/** What each simulation flag means, in plain Spanish and without alarm. */
const BANDERA_TEXTO = {
  intento_manipulacion:
    "Hubo frases que intentaban influir en la nota; la propuesta no las tiene en cuenta.",
  baja_confianza:
    "La propuesta salió con poca confianza: léela con calma y quédate con lo que te sirva.",
  posible_info_incorrecta:
    "Puede haber un dato del trámite que no coincide con la fuente oficial; verifícalo.",
  transcripcion_incompleta:
    "La transcripción quedó incompleta: parte de lo que dijiste no se alcanzó a registrar.",
  evaluacion_invalida:
    "La IA no logró proponer una devolución completa. Tu conversación quedó guardada.",
} satisfies { readonly [Bandera in BanderaIa]: string };

export interface DatosDevolucion {
  readonly caso: CasoSimulador;
  readonly intento: IntentoPractica;
  readonly evaluacion: EvaluacionIa | null;
  readonly banderas: ReadonlyArray<BanderaIa>;
  /** What the judge built for the servant. Null falls back to the old numeric screen. */
  readonly resultadoServidor: ResultadoJuez | null;
}

function Criterio({
  criterio,
  puntaje,
}: {
  criterio: (typeof CRITERIOS_ORDEN)[number];
  puntaje: PuntajeCriterio | undefined;
}) {
  if (puntaje === undefined) {
    return null;
  }
  return (
    <li className="grid gap-2 rounded-xl border-2 border-border p-3.5">
      <ScoreBar label={ETIQUETA_CRITERIO[criterio]} value={puntaje.puntaje} />
      <blockquote className="border-l-4 border-control pl-3 text-sm italic">
        «{puntaje.evidencia}»
      </blockquote>
      <p className="text-sm">
        <strong>Siguiente paso:</strong> {puntaje.sugerencia}
      </p>
    </li>
  );
}

function Momento({ momento }: { momento: MomentoClave }) {
  const bien = momento.tipo === "bien";
  return (
    <li
      className={
        bien
          ? "grid gap-1 rounded-xl border-2 border-good-border bg-good p-3.5 text-good-foreground"
          : "grid gap-1 rounded-xl border-2 border-improve-border bg-improve p-3.5 text-improve-foreground"
      }
    >
      <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
        {bien ? (
          <Check aria-hidden="true" className="size-4" />
        ) : (
          <TriangleAlert aria-hidden="true" className="size-4" />
        )}
        {bien ? "Lo hiciste bien" : "Puedes mejorar"} · {momento.marcaTiempo}
      </p>
      <blockquote className="text-sm italic">«{momento.frase}»</blockquote>
      <p className="text-sm">{momento.nota}</p>
    </li>
  );
}

/**
 * Private feedback for the servant, built by the judge: one strength, up to two improvements and
 * the next actions. No grade, no bars, no question codes: the numeric proposal is for the mentor.
 * «Practicar esto» still starts a new practice of the same case; it does not focus the improvement
 * point yet.
 */
function VistaResultadoServidor({
  datos,
  resultado,
}: {
  datos: DatosDevolucion;
  resultado: ResultadoJuez;
}) {
  const enlace = useEnlace();
  const { caso, intento } = datos;
  return (
    <div className="mx-auto grid w-full max-w-xl gap-6">
      <header className="grid gap-3">
        <Migas
          migas={[
            { texto: "Simulador", href: enlace({ vista: "practicar" }) },
            { texto: "Mis prácticas", href: enlace({ vista: "historial" }) },
            { texto: "Devolución" },
          ]}
        />
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Tu devolución</h1>
        <p className="text-base text-muted-foreground">{caso.titulo}</p>
        <Badge variant="secondary">Datos de demostración</Badge>
        <Steps steps={PASOS_DE_PRACTICA} current={2} aria-label="Pasos de la práctica" />
      </header>
      <CuerpoResultado
        resultado={resultado}
        acciones={{
          hrefPracticar: enlace({ vista: "sesion", caso: caso.id, modo: intento.modo }),
          hrefTerminar: enlace({ vista: "practicar" }),
        }}
      />
    </div>
  );
}

/**
 * Private feedback of one practice. It is used twice: inline when the session ends and from
 * `?vista=devolucion&intento=<id>`. Always says that it is an AI proposal with demo data.
 */
export function VistaDevolucion({ datos }: { datos: DatosDevolucion }) {
  if (datos.resultadoServidor !== null) {
    return <VistaResultadoServidor datos={datos} resultado={datos.resultadoServidor} />;
  }
  return <VistaDevolucionNumerica datos={datos} />;
}

function VistaDevolucionNumerica({ datos }: { datos: DatosDevolucion }) {
  const enlace = useEnlace();
  const { evaluacion, caso, intento } = datos;
  const banderas = datos.banderas.filter((bandera) => bandera !== "evaluacion_invalida");

  return (
    <div className="grid gap-8">
      <header className="grid gap-3">
        <Migas
          migas={[
            { texto: "Simulador", href: enlace({ vista: "practicar" }) },
            { texto: "Mis prácticas", href: enlace({ vista: "historial" }) },
            { texto: "Devolución" },
          ]}
        />
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Tu devolución</h1>
        <div className="flex flex-wrap gap-2">
          <Badge variant="info">
            Resultado privado · Propuesta de la IA · datos de demostración
          </Badge>
          <Badge variant="secondary">Solo tú ves este resultado</Badge>
        </div>
        <Steps steps={PASOS_DE_PRACTICA} current={2} aria-label="Pasos de la práctica" />
      </header>

      {evaluacion === null ? (
        <Notice variant="hint" title="Todavía no hay una propuesta completa">
          La IA no logró proponer una devolución con evidencia literal de lo que dijiste. Tu
          conversación quedó guardada y puedes repetir el caso cuando quieras.
        </Notice>
      ) : (
        <section aria-labelledby="resultado" className="grid gap-4">
          <h2 id="resultado" className="text-xl font-extrabold">
            {caso.titulo}
          </h2>
          <ScoreSummary label="Resultado de tu práctica" value={evaluacion.total} />
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Por criterio</CardTitle>
              <p className="text-sm text-muted-foreground">
                Cada criterio cita una frase tuya y deja un paso concreto.
              </p>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-3">
                {CRITERIOS_ORDEN.map((criterio) => (
                  <Criterio
                    key={criterio}
                    criterio={criterio}
                    puntaje={evaluacion.criterios.find((puntaje) => puntaje.id === criterio)}
                  />
                ))}
              </ul>
            </CardContent>
          </Card>

          {evaluacion.momentos.length === 0 ? null : (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Momentos clave</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="grid gap-3">
                  {evaluacion.momentos.map((momento) => (
                    <Momento key={`${momento.marcaTiempo}-${momento.frase}`} momento={momento} />
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </section>
      )}

      {banderas.length === 0 ? null : (
        <section aria-labelledby="banderas" className="grid gap-3">
          <h2 id="banderas" className="text-xl font-extrabold">
            Lo que debes saber de esta devolución
          </h2>
          <ul className="grid gap-2">
            {banderas.map((bandera) => (
              <li key={bandera}>
                <Notice variant="hint" title="Para revisar">
                  {BANDERA_TEXTO[bandera]}
                </Notice>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-2">
        <h2 className="text-xl font-extrabold">La fuente del caso</h2>
        <p>
          Este caso se apoya en el protocolo{" "}
          <a
            className="font-bold text-info-foreground underline underline-offset-4 focus-ring"
            href={enlace({ vista: "protocolo", codigo: caso.protocoloCodigo })}
          >
            {caso.protocoloCodigo}
          </a>
          .
        </p>
        <SourceNote>{caso.fuenteRef}</SourceNote>
      </section>

      <Notice variant="info" title="Tu resultado es privado">
        Nadie más en tu entidad ve esta devolución. El audio de la práctica no se guardó y la
        atención real nunca se graba.
      </Notice>

      <div className="flex flex-wrap gap-3">
        <a
          href={enlace({ vista: "sesion", caso: caso.id, modo: intento.modo })}
          className={buttonVariants({ variant: "default" })}
        >
          Repetir este caso
        </a>
        <a href={enlace({ vista: "practicar" })} className={buttonVariants({ variant: "outline" })}>
          Elegir otro caso
        </a>
        <a href={enlace({ vista: "historial" })} className={buttonVariants({ variant: "ghost" })}>
          Ver mis prácticas
        </a>
      </div>
    </div>
  );
}

/** The feedback page of one attempt, loaded from `?vista=devolucion&intento=<id>`. */
export function Devolucion({ intentoId, usuario }: { intentoId: string; usuario: string }) {
  const detalle = useAtomValue(intentoDetalleAtom(`${usuario}|${intentoId}`));
  return (
    <Resultado resultado={detalle} cargando={<EsqueletoDevolucion />}>
      {(datos) => (
        <VistaDevolucion
          datos={{
            caso: datos.caso,
            intento: datos.intento,
            evaluacion: datos.evaluacion,
            banderas:
              datos.evaluacion === null ? ["evaluacion_invalida"] : datos.evaluacion.banderas,
            resultadoServidor: datos.resultadoServidor,
          }}
        />
      )}
    </Resultado>
  );
}
