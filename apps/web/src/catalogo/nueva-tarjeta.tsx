import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { type EjeConTemas, verificarLenguajeClaro } from "@govtech/domain/catalogo";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  FieldNote,
  Input,
  Label,
  Notice,
  RadioGroup,
  RadioGroupItem,
  SourceNote,
  Spinner,
  Textarea,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Check, Plus, Send } from "lucide-react";
import type { UsuarioPrueba } from "./api.ts";
import {
  BotonContinuar,
  MarcoAsistente,
  SelectorCompetencias,
  SelectorTemaYSubtema,
} from "./asistente-forma.tsx";
import { crearYEnviarAtom, ejesAtom } from "./atoms.ts";
import { Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoFormulario } from "./esqueletos.tsx";
import { useEnlace } from "./navegacion.tsx";
import {
  type CampoTexto,
  MAX_EXPLICACION,
  MAX_OPCIONES,
  type NuevaTarjetaContext,
  type NuevaTarjetaEvent,
  type PasoTarjeta,
  datosDeLaTarjeta,
  faltaEnClasificacion,
  faltaEnContenido,
  nuevaTarjetaMachine,
} from "./nueva-tarjeta-machine.ts";

type Enviar = (evento: NuevaTarjetaEvent) => void;

const PASOS = ["Clasificación", "Contenido", "Revisar y enviar"] as const;
const ESTADOS: ReadonlyArray<PasoTarjeta> = ["clasificacion", "contenido", "revision"];

function irAPaso(enviar: Enviar, indice: number) {
  const paso = ESTADOS[indice];
  if (paso !== undefined) {
    enviar({ type: "irA", paso });
  }
}

function CampoDeTexto({
  campo,
  etiqueta,
  placeholder,
  nota,
  valor,
  enviar,
  largo = false,
}: {
  readonly campo: CampoTexto;
  readonly etiqueta: string;
  readonly placeholder: string;
  readonly nota?: string;
  readonly valor: string;
  readonly enviar: Enviar;
  readonly largo?: boolean;
}) {
  const id = `tarjeta-${campo}`;
  const cambiar = (texto: string) => enviar({ type: "texto", campo, valor: texto });
  return (
    <Field>
      <Label htmlFor={id}>{etiqueta}</Label>
      {largo ? (
        <Textarea
          id={id}
          placeholder={placeholder}
          value={valor}
          onChange={(evento) => cambiar(evento.target.value)}
        />
      ) : (
        <Input
          id={id}
          placeholder={placeholder}
          value={valor}
          onChange={(evento) => cambiar(evento.target.value)}
        />
      )}
      {nota === undefined ? null : <FieldNote>{nota}</FieldNote>}
    </Field>
  );
}

function PasoClasificacion({
  contexto,
  ejes,
  enviar,
}: {
  readonly contexto: NuevaTarjetaContext;
  readonly ejes: ReadonlyArray<EjeConTemas>;
  readonly enviar: Enviar;
}) {
  const faltan = faltaEnClasificacion(contexto);
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={0}
      etiquetaPasos="Pasos para registrar la tarjeta"
      tituloPaso="Ubica la tarjeta en la matriz 2026"
      descripcionPaso="Selecciona el tema, subtema y competencias que evalúa esta tarjeta del Reto Diario."
      faltantes={faltan}
      puedeVolver={false}
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <BotonContinuar
          deshabilitado={faltan.length > 0}
          onClick={() => enviar({ type: "siguiente" })}
        />
      }
    >
      <SelectorTemaYSubtema
        prefijoId="tarjeta"
        ejes={ejes}
        tema={contexto.tema}
        subtemaId={contexto.subtemaId}
        onTema={(tema) => enviar({ type: "tema", tema })}
        onSubtema={(subtemaId, ciclo) => enviar({ type: "subtema", subtemaId, ciclo })}
      />
      <SelectorCompetencias
        elegidas={contexto.competencias}
        onAlternar={(codigo) => enviar({ type: "competencia", codigo })}
      />
    </MarcoAsistente>
  );
}

function PasoContenido({
  contexto,
  enviar,
}: {
  readonly contexto: NuevaTarjetaContext;
  readonly enviar: Enviar;
}) {
  const faltan = faltaEnContenido(contexto);
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={1}
      etiquetaPasos="Pasos para registrar la tarjeta"
      tituloPaso="Redacta la situación y sus opciones"
      descripcionPaso="Usa lenguaje claro, una pregunta breve y entre 2 y 4 opciones con su explicación."
      onElegirPaso={(indice) => irAPaso(enviar, indice)}
      faltantes={faltan}
      puedeVolver
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <BotonContinuar
          texto="Revisar"
          deshabilitado={faltan.length > 0}
          onClick={() => enviar({ type: "siguiente" })}
        />
      }
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <CampoDeTexto
          campo="codigo"
          etiqueta="Código"
          placeholder="Ej. T-0100"
          nota="Prefijo T- seguido de 4 dígitos."
          valor={contexto.codigo}
          enviar={enviar}
        />
        <CampoDeTexto
          campo="titulo"
          etiqueta="Título"
          placeholder="Ej. Qué decir a una persona alterada"
          valor={contexto.titulo}
          enviar={enviar}
        />
      </div>
      <CampoDeTexto
        campo="descripcion"
        etiqueta="Descripción corta"
        placeholder="Ej. Identificar frases que validan la emoción y bajan la tensión en ventanilla."
        nota="Para qué sirve la tarjeta, en una frase."
        valor={contexto.descripcion}
        enviar={enviar}
        largo
      />
      <CampoDeTexto
        campo="enunciado"
        etiqueta="Pregunta o situación"
        placeholder="Ej. Un ciudadano alza la voz porque su trámite lleva dos semanas sin respuesta. ¿Cuál es la mejor respuesta inicial?"
        valor={contexto.enunciado}
        enviar={enviar}
        largo
      />
      <fieldset className="grid gap-3">
        <legend className="text-sm font-bold text-foreground">
          Opciones de respuesta (marca la correcta)
        </legend>
        <RadioGroup
          value={String(contexto.correcta)}
          onValueChange={(valor) => {
            if (valor !== null) {
              const indice = Number(valor);
              if (Number.isInteger(indice)) {
                enviar({ type: "correcta", indice });
              }
            }
          }}
          className="grid gap-2.5"
        >
          {contexto.opciones.map((texto, indice) => (
            <div
              key={`opcion-${String(indice)}`}
              className="flex items-center gap-3 rounded-xl border border-border bg-background p-2.5"
            >
              <RadioGroupItem
                value={String(indice)}
                aria-label={`La opción ${String(indice + 1)} es la correcta`}
              />
              <Input
                aria-label={`Opción ${String(indice + 1)}`}
                placeholder={`Opción ${String(indice + 1)}: escribe una posible respuesta`}
                value={texto}
                onChange={(evento) =>
                  enviar({ type: "opcion", indice, valor: evento.target.value })
                }
              />
            </div>
          ))}
        </RadioGroup>
        {contexto.opciones.length < MAX_OPCIONES ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="justify-self-start"
            onClick={() => enviar({ type: "agregarOpcion" })}
          >
            <Plus aria-hidden="true" className="size-4" />
            Agregar otra opción
          </Button>
        ) : null}
      </fieldset>
      <CampoDeTexto
        campo="explicacion"
        etiqueta="Explicación"
        placeholder="Explica por qué esa respuesta es la correcta según el Manual V3..."
        nota={`Por qué es la respuesta correcta. ${String(contexto.explicacion.length)} de ${String(MAX_EXPLICACION)} caracteres.`}
        valor={contexto.explicacion}
        enviar={enviar}
        largo
      />
      <CampoDeTexto
        campo="fuenteRef"
        etiqueta="Fuente"
        placeholder="Ej. Manual V3, Cap. III §2.7, p. 60"
        nota="Capítulo, sección y página del Manual V3."
        valor={contexto.fuenteRef}
        enviar={enviar}
      />
    </MarcoAsistente>
  );
}

function PasoRevision({
  contexto,
  usuario,
  enviar,
}: {
  readonly contexto: NuevaTarjetaContext;
  readonly usuario: UsuarioPrueba;
  readonly enviar: Enviar;
}) {
  const crear = useAtomSet(crearYEnviarAtom);
  const resultado = useAtomValue(crearYEnviarAtom);
  const hallazgos = [
    ...verificarLenguajeClaro({ texto: contexto.titulo }).map((h) => ({ campo: "Título", h })),
    ...verificarLenguajeClaro({ texto: contexto.descripcion }).map((h) => ({
      campo: "Descripción",
      h,
    })),
    ...verificarLenguajeClaro({ texto: contexto.enunciado, tipo: "enunciado" }).map((h) => ({
      campo: "Pregunta",
      h,
    })),
    ...verificarLenguajeClaro({ texto: contexto.explicacion }).map((h) => ({
      campo: "Explicación",
      h,
    })),
  ];
  const hayErrores = hallazgos.some(({ h }) => h.severidad === "error");
  const correcta = contexto.opciones[contexto.correcta] ?? "";

  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={2}
      etiquetaPasos="Pasos para registrar la tarjeta"
      tituloPaso="Vista previa y lenguaje claro"
      descripcionPaso="Comprueba cómo la verá el cuidador y corrige cualquier hallazgo de lenguaje claro antes de enviar."
      onElegirPaso={(indice) => irAPaso(enviar, indice)}
      puedeVolver
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <Button
          type="button"
          disabled={hayErrores || AsyncResult.isWaiting(resultado)}
          aria-busy={AsyncResult.isWaiting(resultado)}
          onClick={() => crear({ datos: JSON.stringify(datosDeLaTarjeta(contexto)), usuario })}
        >
          {AsyncResult.isWaiting(resultado) ? (
            <Spinner size="sm" />
          ) : (
            <Send aria-hidden="true" className="size-4" />
          )}
          {AsyncResult.isWaiting(resultado)
            ? "Enviando a revisión…"
            : "Guardar y enviar a revisión"}
        </Button>
      }
    >
      <Card className="bg-background">
        <CardHeader>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{contexto.codigo}</Badge>
            <Badge variant="secondary">{contexto.titulo}</Badge>
          </div>
          <CardTitle className="mt-1 text-lg">{contexto.enunciado}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <ul className="grid gap-2 text-sm">
            {contexto.opciones
              .filter((texto) => texto.trim() !== "")
              .map((texto) => {
                const esCorrecta = texto === correcta;
                return (
                  <li
                    key={texto}
                    className={
                      esCorrecta
                        ? "flex items-center gap-2 rounded-lg border border-good-border bg-good px-3 py-2 font-bold text-good-foreground"
                        : "flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-foreground"
                    }
                  >
                    {esCorrecta ? (
                      <Check aria-hidden="true" className="size-4 shrink-0" strokeWidth={3} />
                    ) : (
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-border" />
                    )}
                    <span>{texto}</span>
                  </li>
                );
              })}
          </ul>
          <p className="text-sm text-foreground">{contexto.explicacion}</p>
          <SourceNote>{contexto.fuenteRef}</SourceNote>
        </CardContent>
      </Card>

      <section className="grid gap-3">
        <h2 className="text-base font-extrabold">Verificación de lenguaje claro</h2>
        {hallazgos.length === 0 ? (
          <Notice variant="good" title="Todo en orden">
            No encontramos problemas de lenguaje claro.
          </Notice>
        ) : (
          <ul className="grid gap-2">
            {hallazgos.map(({ campo, h }) => (
              <li key={`${campo}-${h.regla}-${h.fragmento}`}>
                <Notice
                  variant={h.severidad === "error" ? "danger" : "hint"}
                  title={`${campo}: ${h.mensaje}`}
                >
                  {h.sugerencia === null ? null : `Sugerencia: ${h.sugerencia}`}
                </Notice>
              </li>
            ))}
          </ul>
        )}
      </section>

      {hayErrores ? (
        <p className="text-sm font-semibold text-danger-foreground">
          Vuelve al paso «Contenido» para corregir los errores de lenguaje claro y habilitar el
          envío.
        </p>
      ) : null}

      {AsyncResult.match(resultado, {
        onInitial: () => null,
        onFailure: () => (
          <Notice variant="danger" title="No se pudo enviar">
            Revisa que el código no exista ya y que la lista de chequeo esté completa. Si el
            borrador se guardó, aparece en la consola.
          </Notice>
        ),
        onSuccess: ({ value }) => (
          <Notice
            variant="good"
            title="Enviada a revisión"
            action={
              <Button type="button" variant="outline" onClick={() => enviar({ type: "reiniciar" })}>
                Crear otra
              </Button>
            }
          >
            «{value.titulo}» ({value.codigo}) espera que un revisor la apruebe en «Revisión y
            permisos».
          </Notice>
        ),
      })}
    </MarcoAsistente>
  );
}

/** The card wizard of the EHS console (scope §3.7, steps adapted to cards). */
export function NuevaTarjeta({ usuario }: { readonly usuario: UsuarioPrueba }) {
  const [snapshot, enviar] = useMachine(nuevaTarjetaMachine);
  const ejes = useAtomValue(ejesAtom);
  const enlace = useEnlace();

  return (
    <div className="grid gap-6">
      <Titulo
        migas={[
          { texto: "Registrar contenido", href: enlace({ vista: "registrar" }) },
          { texto: "Tarjeta" },
        ]}
        descripcion="Crea una situación breve de práctica con verificación automática de lenguaje claro."
      >
        Nueva tarjeta del Reto Diario
      </Titulo>
      <Resultado
        resultado={ejes}
        cargando={<EsqueletoFormulario etiqueta="Preparando formulario de tarjeta…" />}
      >
        {(lista) => (
          <>
            {snapshot.matches("clasificacion") ? (
              <PasoClasificacion contexto={snapshot.context} ejes={lista} enviar={enviar} />
            ) : null}
            {snapshot.matches("contenido") ? (
              <PasoContenido contexto={snapshot.context} enviar={enviar} />
            ) : null}
            {snapshot.matches("revision") ? (
              <PasoRevision contexto={snapshot.context} usuario={usuario} enviar={enviar} />
            ) : null}
          </>
        )}
      </Resultado>
    </div>
  );
}
