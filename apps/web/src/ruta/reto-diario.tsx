import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Notice,
  Progress,
  ProgressLabel,
  ProgressValue,
  SourceNote,
  avisoExito,
  buttonVariants,
  cn,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Flame,
  MessageCircle,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { publicadosAtom } from "../catalogo/atoms.ts";
import { Resultado, Titulo } from "../catalogo/comunes.tsx";
import { EsqueletoLista } from "../catalogo/esqueletos.tsx";
import { NombreTema, useEnlace } from "../catalogo/navegacion.tsx";
import { registrarRetoAtom } from "./atoms.ts";
import { PestanasRuta } from "./pestanas.tsx";
import {
  type TarjetaReto,
  extraerTarjetas,
  fechaHoyBogota,
  retoDiarioMachine,
  seleccionarTarjetasDelDia,
} from "./reto-diario-machine.ts";

const ETIQUETA_FORMATO: Readonly<Record<TarjetaReto["formato"], string>> = {
  frase: "¿Qué dirías?",
  situacion: "Situación en punto",
  vf: "Verdadero o falso",
  opcion: "Opción múltiple",
};

function JuegoReto({ todas, fechaIso }: { todas: ReadonlyArray<TarjetaReto>; fechaIso: string }) {
  const enlace = useEnlace();
  const registrarReto = useAtomSet(registrarRetoAtom);
  const [estado, enviar] = useMachine(retoDiarioMachine, {
    input: { tarjetas: seleccionarTarjetasDelDia(todas, fechaIso, 0) },
  });

  const { tarjetas, indice, seleccion, aciertos, ronda } = estado.context;
  const total = tarjetas.length;
  const actual = tarjetas[indice];

  if (total === 0 || (actual === undefined && !estado.matches("completado"))) {
    return (
      <Notice variant="hint" title="Todavía no hay tarjetas publicadas">
        Cuando el equipo publique tarjetas del Reto Diario en el catálogo, aparecerán aquí.
      </Notice>
    );
  }

  if (estado.matches("completado")) {
    const porcentajeAciertos = Math.round((aciertos / total) * 100);
    const hayMasTarjetas = todas.length > total;

    const empezarOtraRonda = () => {
      const siguientes = seleccionarTarjetasDelDia(todas, fechaIso, ronda + 1);
      enviar({ type: "otraRonda", tarjetas: siguientes });
    };

    return (
      <Card className="border-2 border-good-border">
        <CardHeader className="grid gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="good">Reto del día completado</Badge>
            <Badge variant="secondary">Solo tú ves tu resultado</Badge>
          </div>
          <CardTitle className="flex items-center gap-2 text-2xl">
            <Flame aria-hidden className="size-6 text-primary" />
            {aciertos === total
              ? "¡Excelente! Respondiste todas con el Manual V3"
              : `Acertaste ${String(aciertos)} de ${String(total)} tarjetas`}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6">
          <Progress value={porcentajeAciertos}>
            <ProgressLabel>Precisión de esta ronda</ProgressLabel>
            <ProgressValue />
          </Progress>

          <Notice variant="good" title="Avance sumado a tu ruta y tu racha">
            Estas {String(total)} tarjetas ya cuentan en tu avance personal. Si quieres afianzar una
            situación difícil en voz o chat, sigue al simulador.
          </Notice>

          <div className="flex flex-wrap gap-3">
            <a href={enlace({ vista: "ruta" })} className={buttonVariants()}>
              Ver mi ruta y racha
              <ArrowRight aria-hidden className="size-4" />
            </a>
            <a
              href={enlace({ vista: "practicar" })}
              className={buttonVariants({ variant: "outline" })}
            >
              <MessageCircle aria-hidden className="size-4" />
              Practicar en el simulador
            </a>
            {hayMasTarjetas ? (
              <Button type="button" variant="secondary" onClick={empezarOtraRonda}>
                <RotateCcw aria-hidden className="size-4" />
                Practicar otra ronda (5 nuevas)
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (actual === undefined) {
    return null;
  }

  const revisando = estado.matches("revisando");
  const esUltima = indice + 1 >= total;
  const acertoActual = seleccion !== null && actual.correctas.includes(seleccion);
  const avance = Math.round(((revisando ? indice + 1 : indice) / total) * 100);

  const avanzar = () => {
    if (esUltima) {
      registrarReto(tarjetas.map((tarjeta) => tarjeta.id));
      avisoExito("¡Reto completado! Sumaste a tu racha de hoy.");
    }
    enviar({ type: "siguiente" });
  };

  return (
    <div className="grid gap-5">
      <Progress value={avance}>
        <ProgressLabel>
          Tarjeta {String(indice + 1)} de {String(total)} · ~3 min
        </ProgressLabel>
        <ProgressValue />
      </Progress>

      <Card>
        <CardHeader className="grid gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{ETIQUETA_FORMATO[actual.formato]}</Badge>
            <Badge variant="outline">
              <NombreTema codigo={actual.tema} />
            </Badge>
            <span className="ml-auto text-xs font-bold text-muted-foreground">{actual.codigo}</span>
          </div>
          <CardTitle className="text-xl leading-snug sm:text-2xl">{actual.enunciado}</CardTitle>
        </CardHeader>

        <CardContent className="grid gap-4">
          <div role="group" aria-label="Opciones de respuesta" className="grid gap-3">
            {actual.opciones.map((opcion) => {
              const elegida = seleccion === opcion.id;
              const esCorrecta = actual.correctas.includes(opcion.id);
              const mostrarBien = revisando && esCorrecta;
              const mostrarMal = revisando && elegida && !esCorrecta;

              return (
                <button
                  key={opcion.id}
                  type="button"
                  disabled={revisando}
                  aria-pressed={elegida}
                  onClick={() => enviar({ type: "elegir", opcionId: opcion.id })}
                  className={cn(
                    "flex min-h-14 w-full items-start gap-3 rounded-xl border-2 p-4 text-left text-base transition-colors focus-ring",
                    !revisando &&
                      !elegida &&
                      "border-border bg-card hover:border-control hover:bg-sunken",
                    !revisando && elegida && "border-foreground bg-sunken font-bold",
                    mostrarBien && "border-good-border bg-good font-bold text-good-foreground",
                    mostrarMal && "border-danger-border bg-danger font-bold text-danger-foreground",
                    revisando && !mostrarBien && !mostrarMal && "border-border bg-card opacity-65",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-extrabold uppercase",
                      !revisando && elegida && "border-foreground bg-foreground text-background",
                      !revisando && !elegida && "border-control text-muted-foreground",
                      mostrarBien && "border-good-border bg-good-foreground text-good",
                      mostrarMal && "border-danger-border bg-danger-foreground text-danger",
                    )}
                  >
                    {mostrarBien ? (
                      <Check className="size-4" strokeWidth={3} />
                    ) : mostrarMal ? (
                      <X className="size-4" strokeWidth={3} />
                    ) : (
                      opcion.id
                    )}
                  </span>
                  <span className="min-w-0 flex-1">{opcion.texto}</span>
                </button>
              );
            })}
          </div>

          {revisando ? (
            <div className="grid gap-3 pt-1">
              <Notice
                variant={acertoActual ? "good" : "hint"}
                title={acertoActual ? "¡Bien aplicado!" : "Buen punto para reforzar"}
              >
                {actual.explicacion}
              </Notice>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SourceNote>{actual.fuenteRef}</SourceNote>
                {actual.protocoloCodigo === null ? null : (
                  <a
                    href={enlace({ vista: "protocolo", codigo: actual.protocoloCodigo })}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-info-foreground underline underline-offset-4 focus-ring"
                  >
                    <BookOpen aria-hidden className="size-4" />
                    Abrir protocolo {actual.protocoloCodigo}
                  </a>
                )}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <span className="text-sm text-muted-foreground">
              {revisando
                ? `${String(aciertos)} ${aciertos === 1 ? "acierto" : "aciertos"} hasta ahora`
                : "Elige una opción para comprobar con el Manual V3."}
            </span>
            {revisando ? (
              <Button type="button" size="lg" onClick={avanzar}>
                {esUltima ? "Terminar y sumar a mi racha" : "Siguiente tarjeta"}
                <ArrowRight aria-hidden className="size-4" />
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                disabled={seleccion === null}
                onClick={() => enviar({ type: "comprobar" })}
              >
                <Sparkles aria-hidden className="size-4" />
                Comprobar respuesta
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/** Interactive 3–5 minute daily card challenge built from published catalog cards (`HU-04.1`). */
export function RetoDiario() {
  const publicados = useAtomValue(publicadosAtom);
  const fechaIso = fechaHoyBogota();

  return (
    <div className="grid max-w-3xl gap-6">
      <PestanasRuta actual="reto-diario" />
      <Titulo
        descripcion="Cinco tarjetas breves del Manual V3 para afianzar criterios de atención en 3 minutos. Tu resultado es privado y suma a tu racha."
        acciones={<Badge variant="secondary">3 a 5 min · Privado</Badge>}
      >
        Reto diario
      </Titulo>
      <Resultado
        resultado={publicados}
        cargando={<EsqueletoLista filas={3} etiqueta="Preparando tu reto diario…" />}
      >
        {(contenidos) => <JuegoReto todas={extraerTarjetas(contenidos)} fechaIso={fechaIso} />}
      </Resultado>
    </div>
  );
}
