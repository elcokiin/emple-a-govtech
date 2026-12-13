import { useMachine } from "@xstate/react";
import {
  type EstadoAnimo,
  type RespuestaCierre,
  type RespuestaCopiloto,
  type SituacionCopiloto,
  type TarjetaFija,
} from "@govtech/domain/copiloto";
import { TARJETAS_FIJAS } from "@govtech/domain/copiloto-guia";
import { Badge, Button, buttonVariants, Notice } from "@govtech/ui";
import {
  HeartHandshake,
  LifeBuoy,
  LoaderCircle,
  MessageSquareQuote,
  ShieldAlert,
} from "lucide-react";
import type { ReactNode } from "react";
import { Migas, useEnlace } from "../catalogo/navegacion.tsx";
import { copilotoMachine, type CopilotoEvento } from "./copiloto-machine.ts";

/** What the screen shows. The machine decides; the view only draws. */
export type FaseCopiloto = "eligiendo" | "cargando" | "fallo" | "guia" | "ayuda";

export const SITUACIONES: ReadonlyArray<{
  readonly id: SituacionCopiloto;
  readonly etiqueta: string;
}> = [
  { id: "persona-molesta", etiqueta: "Una persona está molesta" },
  { id: "no-se-el-tramite", etiqueta: "No sé el trámite" },
  { id: "agresion", etiqueta: "Me están agrediendo" },
  { id: "persona-en-crisis", etiqueta: "Hay una persona en crisis" },
  { id: "me-siento-sobrepasado", etiqueta: "Me siento sobrepasado/a" },
];

const ESTADOS: ReadonlyArray<{
  readonly id: EstadoAnimo;
  readonly etiqueta: string;
}> = [
  { id: "bien", etiqueta: "Bien" },
  { id: "cargado", etiqueta: "Cargado" },
  { id: "necesito-hablar", etiqueta: "Necesito hablar" },
];

export const AVISO_FALLO =
  "No pudimos traer la guía en este momento. Mientras tanto, aquí tienes las tarjetas de ayuda.";

function Seccion({
  titulo,
  icono,
  children,
}: {
  titulo: string;
  icono: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-3 rounded-2xl border-2 border-border bg-card p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-extrabold">
        {icono}
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Tarjetas({ tarjetas }: { tarjetas: ReadonlyArray<TarjetaFija> }) {
  return (
    <ul className="grid gap-3">
      {tarjetas.map((tarjeta) => (
        <li
          key={tarjeta.id}
          className="grid gap-1 rounded-xl border-2 border-danger-border bg-danger p-3.5 text-danger-foreground"
        >
          <p className="text-base font-extrabold">{tarjeta.titulo}</p>
          <p className="text-base">{tarjeta.texto}</p>
        </li>
      ))}
    </ul>
  );
}

function Elegir({ enviar }: { enviar: (evento: CopilotoEvento) => void }) {
  return (
    <section aria-labelledby="copiloto-situacion" className="grid gap-3">
      <h2 id="copiloto-situacion" className="text-lg font-extrabold">
        ¿Qué está pasando?
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {SITUACIONES.map((situacion) => (
          <li key={situacion.id} className="grid">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-auto justify-start py-3 text-left"
              onClick={() => enviar({ type: "elegir", situacion: situacion.id })}
            >
              {situacion.etiqueta}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Guia({
  respuesta,
  cierre,
  errorCierre,
  enviandoCierre,
  respondido,
  enviar,
}: {
  respuesta: RespuestaCopiloto;
  cierre: RespuestaCierre | null;
  errorCierre: string;
  enviandoCierre: boolean;
  respondido: boolean;
  enviar: (evento: CopilotoEvento) => void;
}) {
  const enlace = useEnlace();
  const urgente = respuesta.modo === "urgente";
  const sinFuente = respuesta.modo === "sinFuente";
  return (
    <div className="grid gap-4">
      {sinFuente ? (
        <Notice variant="hint" title="No tenemos una fuente del Manual para esto">
          No inventamos una respuesta. Acude a la persona que se indica abajo.
        </Notice>
      ) : null}

      {urgente || respuesta.seguridad.length > 0 ? (
        <Seccion
          titulo="Seguridad primero"
          icono={<ShieldAlert aria-hidden="true" className="size-5" />}
        >
          <Tarjetas tarjetas={respuesta.seguridad} />
        </Seccion>
      ) : null}

      {respuesta.pasos.length > 0 ? (
        <Seccion
          titulo="Qué hacer ahora"
          icono={<LifeBuoy aria-hidden="true" className="size-5" />}
        >
          <ol className="grid gap-3">
            {respuesta.pasos.map((paso, indice) => (
              <li
                key={`${paso.fuente.protocoloId}-${indice}`}
                className="grid gap-1 rounded-xl bg-sunken p-3.5"
              >
                <p className="text-base">{paso.texto}</p>
                <p className="text-sm font-bold text-muted-foreground">
                  {`${paso.fuente.nombre} · Manual, p. ${paso.fuente.pagina}`}
                </p>
              </li>
            ))}
          </ol>
        </Seccion>
      ) : null}

      {respuesta.frases.length > 0 ? (
        <Seccion
          titulo="Qué decir"
          icono={<MessageSquareQuote aria-hidden="true" className="size-5" />}
        >
          <ul className="grid gap-2">
            {respuesta.frases.map((frase) => (
              <li key={frase}>
                <blockquote className="rounded-xl border-l-4 border-info-border bg-info p-3 text-base italic text-info-foreground">
                  «{frase}»
                </blockquote>
              </li>
            ))}
          </ul>
        </Seccion>
      ) : null}

      <Seccion titulo="Cuidarte" icono={<HeartHandshake aria-hidden="true" className="size-5" />}>
        <p className="text-base">{respuesta.cuidarte}</p>
      </Seccion>

      <Seccion titulo="A quién acudir" icono={<LifeBuoy aria-hidden="true" className="size-5" />}>
        <p className="text-base">{respuesta.aQuienAcudir}</p>
      </Seccion>

      <p className="text-sm text-muted-foreground">{respuesta.aviso}</p>

      {respuesta.practicarCasoId === undefined ? null : (
        <div>
          <a
            href={enlace({ vista: "practicar" })}
            className={buttonVariants({ variant: "outline" })}
          >
            Practicar este caso
          </a>
        </div>
      )}

      <section aria-labelledby="copiloto-cierre" className="grid gap-3 rounded-2xl bg-sunken p-4">
        <h2 id="copiloto-cierre" className="text-lg font-extrabold">
          ¿Cómo quedaste?
        </h2>
        {respondido && cierre !== null ? (
          <div role="status" className="grid gap-2">
            <p className="text-base">{cierre.mensaje}</p>
            {cierre.aQuienAcudir === undefined ? null : (
              <p className="text-base font-bold">{cierre.aQuienAcudir}</p>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-3">
              {ESTADOS.map((estado) => (
                <Button
                  key={estado.id}
                  type="button"
                  variant="outline"
                  disabled={enviandoCierre}
                  onClick={() => enviar({ type: "cerrar", estado: estado.id })}
                >
                  {estado.etiqueta}
                </Button>
              ))}
            </div>
            {errorCierre === "" ? null : (
              <Notice variant="danger" title="No se envió tu respuesta">
                {errorCierre}
              </Notice>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export interface VistaCopilotoProps {
  readonly fase: FaseCopiloto;
  readonly respuesta: RespuestaCopiloto | null;
  readonly cierre: RespuestaCierre | null;
  readonly errorCierre: string;
  readonly enviandoCierre: boolean;
  readonly respondido: boolean;
  /** Approved fixed cards; injectable so tests do not depend on the real content. */
  readonly tarjetasFijas?: ReadonlyArray<TarjetaFija>;
  readonly enviar: (evento: CopilotoEvento) => void;
}

/** Pure view of the copilot: everything it shows comes in as props. */
export function VistaCopiloto({
  fase,
  respuesta,
  cierre,
  errorCierre,
  enviandoCierre,
  respondido,
  tarjetasFijas = TARJETAS_FIJAS,
  enviar,
}: VistaCopilotoProps) {
  const enlace = useEnlace();
  const mostrarTarjetas = fase === "fallo" || fase === "ayuda";
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <header className="grid gap-3">
        <Migas raiz="Inicio" migas={[{ texto: "Copiloto" }]} />
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Copiloto</h1>
        <p className="text-base text-muted-foreground">
          Una guía corta para este momento, con la fuente del Manual. No diagnostica ni guarda lo
          que vives: es privado.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            size="lg"
            variant="destructive"
            onClick={() => enviar({ type: "ayudaAhora" })}
          >
            <LifeBuoy aria-hidden="true" />
            Necesito ayuda ahora
          </Button>
          <Badge variant="secondary">Funciona sin conexión a un modelo</Badge>
        </div>
      </header>

      {fase === "eligiendo" ? <Elegir enviar={enviar} /> : null}

      {fase === "cargando" ? (
        <p role="status" className="flex items-center gap-2 text-muted-foreground">
          <LoaderCircle aria-hidden="true" className="size-5 motion-safe:animate-spin" />
          Preparando tu guía…
        </p>
      ) : null}

      {fase === "fallo" ? (
        <Notice variant="hint" title="Sin conexión con la guía">
          {AVISO_FALLO}
        </Notice>
      ) : null}

      {mostrarTarjetas ? (
        <Seccion
          titulo="Seguridad primero"
          icono={<ShieldAlert aria-hidden="true" className="size-5" />}
        >
          <Tarjetas tarjetas={tarjetasFijas} />
        </Seccion>
      ) : null}

      {fase === "guia" && respuesta !== null ? (
        <Guia
          respuesta={respuesta}
          cierre={cierre}
          errorCierre={errorCierre}
          enviandoCierre={enviandoCierre}
          respondido={respondido}
          enviar={enviar}
        />
      ) : null}

      {fase === "eligiendo" || fase === "cargando" ? null : (
        <div className="flex flex-wrap gap-3">
          {fase === "fallo" ? (
            <Button type="button" variant="outline" onClick={() => enviar({ type: "reintentar" })}>
              Reintentar
            </Button>
          ) : null}
          <Button type="button" variant="outline" onClick={() => enviar({ type: "volver" })}>
            Elegir otra situación
          </Button>
          <a href={enlace()} className={buttonVariants({ variant: "ghost" })}>
            Volver al inicio
          </a>
        </div>
      )}
    </div>
  );
}

/** `?vista=copiloto`: the machine owns the flow; this component only connects it to the view. */
export function Copiloto() {
  const [estado, enviar] = useMachine(copilotoMachine);
  const { context } = estado;
  const fase: FaseCopiloto = estado.matches("guia")
    ? "guia"
    : estado.matches("fallo")
      ? "fallo"
      : estado.matches("ayuda")
        ? "ayuda"
        : estado.matches("cargando")
          ? "cargando"
          : "eligiendo";
  return (
    <VistaCopiloto
      fase={fase}
      respuesta={context.respuesta}
      cierre={context.cierre}
      errorCierre={context.errorCierre}
      enviandoCierre={estado.matches({ guia: "enviando" })}
      respondido={estado.matches({ guia: "respondido" })}
      enviar={enviar}
    />
  );
}
