import {
  ageFromCase,
  Badge,
  Bubble,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CharacterAvatar,
  type CharacterState,
  Conversation,
  Input,
  LoadingState,
  MicButton,
  MoodMeter,
  Notice,
  SourceNote,
  Spinner,
  Steps,
  TypingBubble,
  VoiceWave,
} from "@govtech/ui";
import {
  type CasoSimulador,
  emocionAMood,
  type MensajePractica,
  type ModoPractica,
  nombrePersona,
  rolPersona,
  RUBRICA_VIGENTE,
} from "@govtech/domain/simulador";
import { useMachine } from "@xstate/react";
import { Keyboard, Lightbulb, Mic, MicOff, PhoneOff, Send, Volume2, VolumeX } from "lucide-react";
import type { SnapshotFrom } from "xstate";
import { Migas, useEnlace } from "../catalogo/navegacion.tsx";
import { PASOS_DE_PRACTICA, VistaDevolucion } from "./devolucion.tsx";
import { type PracticaEvento, practicaMachine, turnosDelServidor } from "./practica-machine.ts";

type Estado = SnapshotFrom<typeof practicaMachine>;
type Enviar = (evento: PracticaEvento) => void;

const dosDigitos = (valor: number): string => String(valor).padStart(2, "0");

/** The avatar takes an optional age; `exactOptionalPropertyTypes` forbids passing `undefined`. */
const edadDelCaso = (persona: string): { readonly age?: number } => {
  const edad = ageFromCase(persona);
  return edad === undefined ? {} : { age: edad };
};

const relojDe = (segundos: number): string =>
  `${dosDigitos(Math.floor(segundos / 60))}:${dosDigitos(segundos % 60)}`;

function CargandoPractica({
  titulo,
  descripcion,
  paso,
}: {
  titulo: string;
  descripcion: string;
  paso: number;
}) {
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 py-4">
      <Steps steps={PASOS_DE_PRACTICA} current={paso} aria-label="Pasos de la práctica" />
      <LoadingState
        variant="card"
        eyebrow="Simulador de práctica"
        title={titulo}
        description={descripcion}
      />
    </div>
  );
}

function Mensaje({ mensaje, nombre }: { mensaje: MensajePractica; nombre: string }) {
  if (mensaje.rol === "sistema") {
    return <p className="text-sm text-muted-foreground">{mensaje.texto}</p>;
  }
  if (mensaje.rol === "servidor") {
    return <Bubble own>{mensaje.texto}</Bubble>;
  }
  const autor = mensaje.rol === "sofia" ? "Sofía" : nombre;
  return (
    <div className="grid justify-self-start gap-1">
      <p className="text-xs font-extrabold text-muted-foreground">
        {autor} · {mensaje.marcaTiempo}
      </p>
      <Bubble>{mensaje.texto}</Bubble>
    </div>
  );
}

function Rubrica() {
  return (
    <Card>
      <CardHeader className="grid gap-1">
        <CardTitle className="text-lg">Te evaluamos en</CardTitle>
        <p className="text-sm text-muted-foreground">La misma rúbrica en voz y en chat.</p>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2">
          {RUBRICA_VIGENTE.criterios.map((criterio) => (
            <li key={criterio.id}>
              <p className="font-extrabold">{criterio.nombre}</p>
              <p className="text-sm">{criterio.pregunta}</p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function Privacidad() {
  return (
    <Notice variant="info" title="Tu resultado es privado">
      Solo tú ves tu devolución. Tu voz no se guarda y la atención real no se graba.
    </Notice>
  );
}

function Sofia({ caso, estado, enviar }: { caso: CasoSimulador; estado: Estado; enviar: Enviar }) {
  const mostradas = caso.pistas.slice(0, estado.context.pistasMostradas);
  const quedan = estado.context.pistasMostradas < caso.pistas.length;
  return (
    <Card>
      <CardHeader className="grid gap-1">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Lightbulb aria-hidden="true" className="size-5" />
          Pistas de Sofía
        </CardTitle>
        <p className="text-sm text-muted-foreground">Solo si las pides.</p>
      </CardHeader>
      <CardContent className="grid gap-3">
        {mostradas.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Usa el botón de pista cuando la necesites.
          </p>
        ) : (
          <ul className="grid gap-2">
            {mostradas.map((pista, indice) => (
              <li key={pista} className="rounded-xl bg-sunken p-2.5 text-sm">
                <strong>Pista {String(indice + 1)}.</strong> {pista}
              </li>
            ))}
          </ul>
        )}
        <Button
          variant="outline"
          size="sm"
          disabled={!quedan}
          onClick={() => enviar({ type: "pedirPista" })}
        >
          <Lightbulb aria-hidden="true" />
          {quedan ? "Pedir otra pista" : "No hay más pistas"}
        </Button>
      </CardContent>
    </Card>
  );
}

function ContextoDelCaso({ caso, enviar }: { caso: CasoSimulador; enviar: Enviar }) {
  const enlace = useEnlace();
  const nombre = nombrePersona(caso.personaCiudadano);
  return (
    <div className="grid gap-8">
      <header className="grid gap-3">
        <Migas
          migas={[
            { texto: "Simulador", href: enlace({ vista: "practicar" }) },
            { texto: "Contexto del caso" },
          ]}
        />
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{caso.titulo}</h1>
        <Steps steps={PASOS_DE_PRACTICA} current={0} aria-label="Pasos de la práctica" />
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <CardHeader className="grid gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <CharacterAvatar
                name={nombre}
                role={rolPersona(caso.personaCiudadano)}
                {...edadDelCaso(caso.personaCiudadano)}
                size={64}
              />
              <div className="grid gap-0.5">
                <CardTitle>{nombre}</CardTitle>
                <p className="text-sm text-muted-foreground">{caso.personaCiudadano}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="info">Simulado con IA · datos de demostración</Badge>
              <Badge variant="secondary">{caso.duracionMin} min</Badge>
            </div>
          </CardHeader>
          <CardContent className="grid gap-5">
            <section className="grid gap-1">
              <h2 className="font-extrabold">Qué pasa</h2>
              <p>{caso.situacion}</p>
            </section>
            <section className="grid gap-1">
              <h2 className="font-extrabold">Tu meta</h2>
              <p>{caso.accionEsperada}</p>
            </section>
            <section className="grid gap-1">
              <h2 className="font-extrabold">Errores comunes</h2>
              <ul className="grid gap-1 text-sm">
                {caso.erroresComunes.map((error) => (
                  <li key={error}>✗ {error}</li>
                ))}
              </ul>
            </section>
            <div className="grid gap-2">
              <a
                className="justify-self-start font-bold text-info-foreground underline underline-offset-4 focus-ring"
                href={enlace({ vista: "protocolo", codigo: caso.protocoloCodigo })}
              >
                Ver el protocolo {caso.protocoloCodigo} y qué hacer
              </a>
              <SourceNote>{caso.fuenteRef}</SourceNote>
            </div>
          </CardContent>
        </Card>
        <aside className="grid content-start gap-4">
          <Rubrica />
          <Privacidad />
        </aside>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={() => enviar({ type: "empezarVoz" })}>
          <Mic aria-hidden="true" />
          Contestar con voz
        </Button>
        <Button variant="secondary" onClick={() => enviar({ type: "empezarChat" })}>
          Practicar por chat
        </Button>
        <a
          href={enlace({ vista: "practicar" })}
          className="inline-flex min-h-12 items-center font-bold text-info-foreground underline underline-offset-4 focus-ring"
        >
          Elegir otro caso
        </a>
      </div>
      <p className="text-sm text-muted-foreground">
        Vas a practicar con un personaje simulado. {nombre} no es una persona real y lo que digas
        aquí no se usa para evaluar tu desempeño real.
      </p>
    </div>
  );
}

function Conversacion({
  caso,
  estado,
  enviar,
}: {
  caso: CasoSimulador;
  estado: Estado;
  enviar: Enviar;
}) {
  const enlace = useEnlace();
  const { context } = estado;
  const nombre = nombrePersona(caso.personaCiudadano);
  const enviando = estado.matches({ chat: "enviando" });
  const puedeTerminar = context.listo || turnosDelServidor(context) >= 1;

  return (
    <div className="grid gap-6">
      <header className="grid gap-3">
        <Migas
          migas={[
            { texto: "Simulador", href: enlace({ vista: "practicar" }) },
            { texto: caso.titulo, href: enlace({ vista: "sesion", caso: caso.id, modo: "chat" }) },
            { texto: "Conversación" },
          ]}
        />
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Práctica por chat con {nombre}
        </h1>
        <Steps steps={PASOS_DE_PRACTICA} current={1} aria-label="Pasos de la práctica" />
      </header>

      {context.aviso === "" ? null : (
        <Notice
          variant="hint"
          title="Sobre la voz"
          action={
            <Button variant="outline" size="sm" onClick={() => enviar({ type: "cerrarAviso" })}>
              Entendido
            </Button>
          }
        >
          {context.aviso}
        </Notice>
      )}
      {context.errorTurno === "" ? null : (
        <Notice variant="danger" title="No pudimos enviar tu respuesta">
          {context.errorTurno} Lo que escribiste sigue aquí.
        </Notice>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-border">
            <div className="flex items-center gap-3">
              <CharacterAvatar
                name={nombre}
                role={rolPersona(caso.personaCiudadano)}
                {...edadDelCaso(caso.personaCiudadano)}
                size={44}
                state={enviando ? "thinking" : "idle"}
              />
              <div className="grid gap-0.5">
                <p className="font-extrabold">{nombre}</p>
                <p className="text-sm text-muted-foreground">{caso.titulo}</p>
              </div>
            </div>
            <Badge variant="info">Simulado con IA · datos de demostración</Badge>
          </CardHeader>
          <MoodMeter mood={emocionAMood(context.emocion)} className="px-5 py-3" />
          <Conversation
            aria-label="Conversación con la persona simulada"
            aria-live="polite"
            className="max-h-[24rem] overflow-y-auto"
          >
            <p className="text-sm text-muted-foreground">
              Práctica con un personaje. Tu devolución es privada y es una propuesta de la IA.
            </p>
            {context.mensajes.map((mensaje) => (
              <Mensaje key={mensaje.id} mensaje={mensaje} nombre={nombre} />
            ))}
            {enviando ? <TypingBubble label={`${nombre} está escribiendo`} /> : null}
            {context.listo ? (
              <p className="text-sm font-bold">
                {nombre} cerró la conversación. Termina para ver tu devolución.
              </p>
            ) : null}
          </Conversation>
          <form
            className="flex flex-wrap items-end gap-2 border-t-2 border-border p-3"
            onSubmit={(evento) => {
              evento.preventDefault();
              enviar({ type: "enviar" });
            }}
          >
            <Input
              aria-label="Tu respuesta"
              className="min-w-0 flex-1"
              autoComplete="off"
              value={context.borrador}
              disabled={context.listo || enviando}
              placeholder={context.listo ? "La conversación terminó" : `Responde a ${nombre}`}
              onChange={(evento) => enviar({ type: "escribir", texto: evento.target.value })}
            />
            <Button
              type="submit"
              size="icon"
              aria-label={enviando ? "Enviando respuesta" : "Enviar respuesta"}
              aria-busy={enviando}
              disabled={context.borrador.trim() === "" || enviando || context.listo}
            >
              {enviando ? <Spinner size="sm" /> : <Send aria-hidden="true" />}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Responder con voz"
              disabled={context.listo || enviando}
              onClick={() => enviar({ type: "cambiarAVoz" })}
            >
              <Mic aria-hidden="true" />
            </Button>
          </form>
        </Card>

        <aside className="grid content-start gap-4">
          <Card>
            <CardContent className="grid gap-2 pt-5">
              <p className="font-extrabold">Cuando termines</p>
              <p className="text-sm text-muted-foreground">
                Recibes una devolución privada con lo que hiciste bien y un paso para mejorar.
              </p>
              <Button disabled={!puedeTerminar} onClick={() => enviar({ type: "terminar" })}>
                Terminar y ver devolución
              </Button>
            </CardContent>
          </Card>
          <Sofia caso={caso} estado={estado} enviar={enviar} />
          <Card>
            <CardHeader className="grid gap-1">
              <CardTitle className="text-lg">La fuente del caso</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              <a
                className="font-bold text-info-foreground underline underline-offset-4 focus-ring"
                href={enlace({ vista: "protocolo", codigo: caso.protocoloCodigo })}
              >
                Protocolo {caso.protocoloCodigo}
              </a>
              <SourceNote>{caso.fuenteRef}</SourceNote>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Llamada({
  caso,
  estado,
  enviar,
}: {
  caso: CasoSimulador;
  estado: Estado;
  enviar: Enviar;
}) {
  const enlace = useEnlace();
  const { context } = estado;
  const nombre = nombrePersona(caso.personaCiudadano);
  const rol = rolPersona(caso.personaCiudadano);
  const enviando = estado.matches({ voz: "enviando" });
  const puedeTerminar = context.listo || turnosDelServidor(context) >= 1;
  const escuchando = context.vozEstado === "escuchando";
  const procesando = context.vozEstado === "procesando";

  const cara: CharacterState = context.hablandoIa
    ? "talking"
    : escuchando
      ? "listening"
      : procesando || enviando
        ? "thinking"
        : "idle";

  const situacion = context.listo
    ? `${nombre} cerró la conversación`
    : context.hablandoIa
      ? `${nombre} está hablando`
      : escuchando
        ? "Te escucho"
        : procesando
          ? "Estoy entendiendo lo que dijiste"
          : enviando
            ? `${nombre} está contestando`
            : "Contesta cuando quieras";

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-6 px-4 py-6 sm:px-7">
      <header className="grid gap-3">
        <Migas
          migas={[
            { texto: "Simulador", href: enlace({ vista: "practicar" }) },
            { texto: caso.titulo, href: enlace({ vista: "sesion", caso: caso.id, modo: "voz" }) },
            { texto: "Llamada" },
          ]}
        />
        <Steps steps={PASOS_DE_PRACTICA} current={1} aria-label="Pasos de la práctica" />
      </header>

      {context.aviso === "" ? null : (
        <Notice
          variant="hint"
          title="Sobre la voz"
          action={
            <Button variant="outline" size="sm" onClick={() => enviar({ type: "cerrarAviso" })}>
              Entendido
            </Button>
          }
        >
          {context.aviso}
        </Notice>
      )}
      {context.errorTurno === "" ? null : (
        <Notice variant="danger" title="No pudimos enviar tu turno">
          {context.errorTurno}
        </Notice>
      )}

      <Card className="overflow-hidden">
        <CardHeader className="grid justify-items-center gap-3 border-b-2 border-border py-6">
          <CharacterAvatar
            name={nombre}
            role={rol}
            {...edadDelCaso(caso.personaCiudadano)}
            state={cara}
            level={context.nivelMic}
            size={180}
          />
          <div className="grid justify-items-center gap-1">
            <h1 className="text-2xl font-extrabold tracking-tight">{nombre}</h1>
            <p className="text-sm text-muted-foreground">
              {rol === "citizen-woman" ? "Ciudadana" : "Ciudadano"} simulada · práctica por voz
            </p>
            <p role="status" className="inline-flex items-center gap-2 font-bold">
              {procesando || enviando ? <Spinner size="xs" /> : null}
              {situacion}
            </p>
            <p className="font-extrabold tabular-nums">{relojDe(context.segundosLlamada)}</p>
          </div>
          <Badge variant="info">Simulado con IA · datos de demostración</Badge>
          <MoodMeter mood={emocionAMood(context.emocion)} className="w-full max-w-sm" />
        </CardHeader>

        <CardContent className="grid gap-4 py-5">
          <div className="flex flex-wrap items-center justify-center gap-4">
            {escuchando || context.hablandoIa ? (
              <VoiceWave speaker={escuchando ? "person" : "citizen"} />
            ) : null}
            <MicButton
              listening={escuchando}
              onClick={() => enviar({ type: "alternarEscucha" })}
              disabled={procesando || enviando || context.listo || context.hablandoIa}
            />
            <p className="max-w-40 text-sm font-bold">
              {escuchando
                ? "Toca para terminar de hablar"
                : context.micApagado
                  ? "Activa el micrófono para hablar"
                  : "Toca para hablar"}
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            <Button
              variant={context.micApagado ? "secondary" : "outline"}
              size="sm"
              aria-pressed={context.micApagado}
              onClick={() => enviar({ type: "alternarMic" })}
            >
              <MicOff aria-hidden="true" />
              {context.micApagado ? "Micrófono apagado" : "Silenciar micrófono"}
            </Button>
            <Button
              variant={context.altavozSilenciado ? "secondary" : "outline"}
              size="sm"
              aria-pressed={context.altavozSilenciado}
              onClick={() => enviar({ type: "alternarAltavoz" })}
            >
              {context.altavozSilenciado ? (
                <VolumeX aria-hidden="true" />
              ) : (
                <Volume2 aria-hidden="true" />
              )}
              {context.altavozSilenciado ? "Altavoz silenciado" : "Silenciar altavoz"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={context.pistasMostradas >= caso.pistas.length}
              onClick={() => enviar({ type: "pedirPista" })}
            >
              <Lightbulb aria-hidden="true" />
              Pista de Sofía
            </Button>
          </div>

          {context.pistasMostradas === 0 ? null : (
            <ul className="grid gap-2">
              {caso.pistas.slice(0, context.pistasMostradas).map((pista, indice) => (
                <li
                  key={pista}
                  className="rounded-xl border-2 border-improve-border bg-improve p-3 text-sm text-improve-foreground"
                >
                  <strong>Pista de Sofía {String(indice + 1)}.</strong> {pista}
                </li>
              ))}
            </ul>
          )}

          <Conversation
            aria-label="Transcripción de la llamada"
            aria-live="polite"
            className="max-h-64 overflow-y-auto rounded-2xl"
          >
            {context.mensajes.map((mensaje) => (
              <Mensaje key={mensaje.id} mensaje={mensaje} nombre={nombre} />
            ))}
            {context.textoRetenido === "" ? null : (
              <Bubble own>
                {context.textoRetenido}
                <span className="mt-1 block text-xs font-extrabold">
                  Lo que dijiste antes de silenciar el micrófono
                </span>
              </Bubble>
            )}
            {escuchando && context.parcial !== "" ? <Bubble own>{context.parcial}</Bubble> : null}
            {enviando ? <TypingBubble label={`${nombre} está contestando`} /> : null}
          </Conversation>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="outline"
              onClick={() => enviar({ type: "cambiarAChat" })}
              disabled={enviando}
            >
              <Keyboard aria-hidden="true" />
              Cambiar a chat
            </Button>
            <Button
              disabled={!puedeTerminar || enviando}
              onClick={() => enviar({ type: "terminar" })}
            >
              <PhoneOff aria-hidden="true" />
              Terminar llamada
            </Button>
          </div>

          <Notice variant="info" title="Tu voz no se guarda">
            El audio se usa solo para la transcripción de esta práctica y se descarta. Si prefieres,
            puedes seguir por chat cuando quieras.
          </Notice>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * One practice session: brief, conversation (chat or voice) and private feedback, all driven by the
 * machine. The URL owns which case and which mode.
 */
export function Sesion({
  casoId,
  modoInicial,
  usuario,
}: {
  casoId: string;
  modoInicial: ModoPractica;
  usuario: string;
}) {
  const [estado, enviar] = useMachine(practicaMachine, {
    input: { casoId, modoInicial, usuario },
  });
  const enlace = useEnlace();
  const { context } = estado;

  if (estado.matches("iniciando")) {
    return (
      <CargandoPractica
        paso={0}
        titulo="Preparando el caso de práctica…"
        descripcion="Estamos organizando el contexto y la primera línea de la conversación."
      />
    );
  }
  if (estado.matches("finalizando")) {
    return (
      <CargandoPractica
        paso={2}
        titulo="Preparando tu devolución privada…"
        descripcion="Estamos evaluando tu práctica con la rúbrica. Solo tú podrás ver este resultado."
      />
    );
  }
  if (estado.matches("errorInicio")) {
    return (
      <div className="grid max-w-2xl gap-4">
        <Notice variant="danger" title="No pudimos abrir la práctica">
          {context.errorInicio}
        </Notice>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => enviar({ type: "reintentar" })}>Reintentar</Button>
          <a
            href={enlace({ vista: "practicar" })}
            className="inline-flex min-h-12 items-center font-bold text-info-foreground underline underline-offset-4 focus-ring"
          >
            Elegir otro caso
          </a>
        </div>
      </div>
    );
  }
  if (context.caso === null) {
    return (
      <CargandoPractica
        paso={0}
        titulo="Cargando el caso…"
        descripcion="Un momento mientras traemos el detalle de la práctica."
      />
    );
  }
  if (estado.matches("devolucion")) {
    if (context.intento === null) {
      return (
        <CargandoPractica
          paso={2}
          titulo="Cargando tu devolución privada…"
          descripcion="Ya casi está listo el resumen de fortalezas y puntos para mejorar."
        />
      );
    }
    return (
      <VistaDevolucion
        datos={{
          caso: context.caso,
          intento: context.intento,
          evaluacion: context.evaluacion,
          banderas: context.banderas,
          resultadoServidor: context.resultadoServidor,
        }}
      />
    );
  }
  if (estado.matches("contexto")) {
    return <ContextoDelCaso caso={context.caso} enviar={enviar} />;
  }
  if (estado.matches("chat")) {
    return <Conversacion caso={context.caso} estado={estado} enviar={enviar} />;
  }
  return <Llamada caso={context.caso} estado={estado} enviar={enviar} />;
}
