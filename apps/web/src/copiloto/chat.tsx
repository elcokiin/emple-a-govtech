import {
  MAX_DESCRIPCION_COPILOTO,
  type RespuestaChatCopiloto,
  type TarjetaFija,
} from "@govtech/domain/copiloto";
import { Bubble, Button, Conversation, Label, Notice, Textarea } from "@govtech/ui";
import { MessageCircle, SendHorizontal, ShieldCheck } from "lucide-react";
import type { ChatContext, ChatEvento } from "./chat-machine.ts";
import { Fuentes, Tarjetas } from "./comunes.tsx";

export const AVISO_PRIVACIDAD_CHAT =
  "No escribas nombres ni números de documento. No se guarda la conversación.";

export const AVISO_FALLO_CHAT =
  "No pudimos conectar con el copiloto. Tu mensaje sigue en el campo; mientras tanto, usa las tarjetas de ayuda o los botones de situación.";

export const EJEMPLOS_CHAT: ReadonlyArray<string> = [
  "Una señora grita porque le negaron el trámite",
  "¿Qué hago si me graban mientras atiendo?",
  "Me siento sobrecargado después de una atención",
];

export type EstadoChat = Pick<ChatContext, "turnos" | "borrador" | "pendiente" | "fallo"> & {
  readonly pensando: boolean;
};

/** Brings a new answer into view. It is a stable ref, so it runs only when the answer appears. */
const acercar = (nodo: HTMLElement | null) => {
  nodo?.scrollIntoView({ block: "nearest" });
};

function AQuienAcudir({ texto }: { texto: string }) {
  return (
    <p className="text-base">
      <strong className="font-extrabold">A quién acudir: </strong>
      {texto}
    </p>
  );
}

function Contenido({ respuesta }: { respuesta: RespuestaChatCopiloto }) {
  // Without a source nothing is stated, even if the server labelled it as an answer.
  const modo =
    respuesta.modo === "respuesta" && respuesta.fuentes.length === 0 ? "sinFuente" : respuesta.modo;
  switch (modo) {
    case "respuesta":
      return (
        <>
          <Bubble className="max-w-full text-base whitespace-pre-line">{respuesta.texto}</Bubble>
          <Fuentes fuentes={respuesta.fuentes} />
        </>
      );
    case "urgente":
      return (
        <div className="grid gap-3 rounded-2xl border-2 border-danger-border bg-card p-3">
          <h3 className="text-lg font-extrabold text-danger-foreground">Esto es urgente</h3>
          {respuesta.texto === "" ? null : <p className="text-base">{respuesta.texto}</p>}
          <Tarjetas tarjetas={respuesta.seguridad} />
          <AQuienAcudir texto={respuesta.aQuienAcudir} />
          {respuesta.fuentes.length === 0 ? null : <Fuentes fuentes={respuesta.fuentes} />}
        </div>
      );
    case "sinFuente":
    case "noDisponible":
      return (
        <Notice
          variant="hint"
          title={
            modo === "sinFuente"
              ? "No tenemos una fuente del Manual para esto"
              : "El copiloto no está disponible ahora"
          }
        >
          <div className="grid gap-2">
            <p>
              {modo === "sinFuente"
                ? "No inventamos una respuesta."
                : "Usa los botones de situación: funcionan sin IA."}
            </p>
            <AQuienAcudir texto={respuesta.aQuienAcudir} />
          </div>
        </Notice>
      );
  }
}

export function VistaChat({
  chat,
  tarjetasFijas,
  enviar,
}: {
  chat: EstadoChat;
  tarjetasFijas: ReadonlyArray<TarjetaFija>;
  enviar: (evento: ChatEvento) => void;
}) {
  const vacio = chat.borrador.trim() === "";
  return (
    <section
      aria-labelledby="copiloto-chat"
      className="overflow-hidden rounded-2xl border-2 border-border bg-card"
    >
      <header className="flex items-center gap-3 px-4 py-3.5 surface-brand grain sm:px-5">
        <MessageCircle aria-hidden="true" className="size-7 shrink-0" />
        <div>
          <h2 id="copiloto-chat" className="text-xl leading-tight font-extrabold">
            Pregúntale al copiloto
          </h2>
          <p className="text-sm font-semibold">Respuestas cortas, con su fuente del Manual.</p>
        </div>
      </header>

      <Conversation
        role="log"
        aria-live="polite"
        aria-label="Conversación con el copiloto"
        className="gap-3 sm:px-5 sm:py-4"
      >
        <Bubble className="text-base">
          Cuéntame qué está pasando en tu punto de atención. Te respondo corto y te digo de dónde
          sale.
        </Bubble>
        {chat.turnos.map((turno) =>
          turno.autor === "servidor" ? (
            <Bubble key={turno.id} own className="text-base whitespace-pre-line">
              {turno.texto}
            </Bubble>
          ) : (
            <div
              key={turno.id}
              ref={acercar}
              className="grid w-full scroll-mt-4 scroll-mb-24 gap-2 justify-self-start sm:max-w-[88%]"
            >
              <Contenido respuesta={turno.respuesta} />
              <p className="text-sm text-muted-foreground">{turno.respuesta.aviso}</p>
            </div>
          ),
        )}
        {chat.pensando ? (
          <>
            <Bubble own className="text-base whitespace-pre-line">
              {chat.pendiente}
            </Bubble>
            <Bubble className="flex items-center gap-2 text-base">
              <span aria-hidden="true" className="flex gap-1">
                <span className="size-2 rounded-full bg-muted-foreground motion-safe:animate-pulse" />
                <span className="size-2 rounded-full bg-muted-foreground motion-safe:animate-pulse motion-safe:[animation-delay:200ms]" />
                <span className="size-2 rounded-full bg-muted-foreground motion-safe:animate-pulse motion-safe:[animation-delay:400ms]" />
              </span>
              Pensando…
            </Bubble>
          </>
        ) : null}
      </Conversation>

      <div className="grid gap-3 p-4 sm:p-5">
        {chat.fallo ? (
          <div role="alert" className="grid gap-3">
            <Notice variant="hint" title="Sin conexión con el copiloto">
              {AVISO_FALLO_CHAT}
            </Notice>
            <Tarjetas tarjetas={tarjetasFijas} />
          </div>
        ) : null}

        <form
          className="grid gap-2"
          onSubmit={(evento) => {
            evento.preventDefault();
            enviar({ type: "preguntar" });
          }}
        >
          <Label htmlFor="copiloto-mensaje">Escribe lo que está pasando</Label>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
            <Textarea
              id="copiloto-mensaje"
              rows={2}
              maxLength={MAX_DESCRIPCION_COPILOTO}
              aria-describedby="copiloto-privacidad"
              enterKeyHint="send"
              className="min-h-16"
              value={chat.borrador}
              readOnly={chat.pensando}
              onChange={(evento) => enviar({ type: "escribir", texto: evento.target.value })}
              onKeyDown={(evento) => {
                if (evento.key === "Enter" && !evento.shiftKey && !evento.nativeEvent.isComposing) {
                  evento.preventDefault();
                  enviar({ type: "preguntar" });
                }
              }}
            />
            <Button type="submit" size="lg" disabled={vacio || chat.pensando}>
              <SendHorizontal aria-hidden="true" />
              Preguntar
            </Button>
          </div>
          <p id="copiloto-privacidad" className="flex items-start gap-2 text-sm font-semibold">
            <ShieldCheck aria-hidden="true" className="mt-px size-4.5 shrink-0" />
            {AVISO_PRIVACIDAD_CHAT}
          </p>
        </form>

        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">Prueba con un ejemplo:</p>
          <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {EJEMPLOS_CHAT.map((ejemplo) => (
              <li key={ejemplo} className="grid">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-auto justify-start rounded-2xl text-left font-bold"
                  disabled={chat.pensando}
                  onClick={() => enviar({ type: "ejemplo", texto: ejemplo })}
                >
                  {ejemplo}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
