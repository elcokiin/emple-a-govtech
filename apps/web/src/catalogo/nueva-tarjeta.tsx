import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  CodigoCompetencia,
  type EjeConTemas,
  verificarLenguajeClaro,
} from "@govtech/domain/catalogo";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Choice,
  ChoiceGroup,
  Field,
  FieldNote,
  Input,
  Label,
  NativeSelect,
  NativeSelectOption,
  Notice,
  SourceNote,
  Steps,
  Textarea,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import type { ReactNode } from "react";
import type { UsuarioPrueba } from "./api.ts";
import { crearYEnviarAtom, ejesAtom } from "./atoms.ts";
import { NOMBRE_CICLO, NOMBRE_COMPETENCIA, Resultado, Titulo } from "./comunes.tsx";
import {
  type CampoTexto,
  MAX_EXPLICACION,
  MAX_OPCIONES,
  type NuevaTarjetaContext,
  type NuevaTarjetaEvent,
  datosDeLaTarjeta,
  faltaEnClasificacion,
  faltaEnContenido,
  nuevaTarjetaMachine,
} from "./nueva-tarjeta-machine.ts";
import { useEnlace } from "./navegacion.tsx";

type Enviar = (evento: NuevaTarjetaEvent) => void;

const PASOS = ["Clasificación", "Contenido", "Revisar y enviar"];
const ESTADOS = ["clasificacion", "contenido", "revision"] as const;
const COMPETENCIAS = CodigoCompetencia.literals;

function Faltantes({ lista }: { lista: ReadonlyArray<string> }) {
  if (lista.length === 0) {
    return null;
  }
  return (
    <Notice variant="hint" title="Para seguir falta">
      <ul className="grid gap-1">
        {lista.map((item) => (
          <li key={item}>• {item}</li>
        ))}
      </ul>
    </Notice>
  );
}

function Navegacion({
  atras,
  siguiente,
  enviar,
}: {
  atras: boolean;
  siguiente: ReactNode;
  enviar: Enviar;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      {atras ? (
        <Button variant="outline" onClick={() => enviar({ type: "atras" })}>
          Atrás
        </Button>
      ) : null}
      {siguiente}
    </div>
  );
}

function CampoDeTexto({
  campo,
  etiqueta,
  nota,
  valor,
  enviar,
  largo = false,
}: {
  campo: CampoTexto;
  etiqueta: string;
  nota?: string;
  valor: string;
  enviar: Enviar;
  largo?: boolean;
}) {
  const id = `tarjeta-${campo}`;
  const cambiar = (texto: string) => enviar({ type: "texto", campo, valor: texto });
  return (
    <Field>
      <Label htmlFor={id}>{etiqueta}</Label>
      {largo ? (
        <Textarea id={id} value={valor} onChange={(evento) => cambiar(evento.target.value)} />
      ) : (
        <Input id={id} value={valor} onChange={(evento) => cambiar(evento.target.value)} />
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
  contexto: NuevaTarjetaContext;
  ejes: ReadonlyArray<EjeConTemas>;
  enviar: Enviar;
}) {
  const temas = ejes.flatMap((eje) => eje.temas);
  const subtemas = temas.find((tema) => tema.codigo === contexto.tema)?.subtemas ?? [];
  const faltan = faltaEnClasificacion(contexto);
  return (
    <div className="grid gap-6">
      <Field>
        <Label htmlFor="tarjeta-tema">Tema de la matriz 2026</Label>
        <NativeSelect
          id="tarjeta-tema"
          value={contexto.tema}
          onChange={(evento) => enviar({ type: "tema", tema: evento.target.value })}
        >
          <NativeSelectOption value="">Elige un tema</NativeSelectOption>
          {ejes.map((eje) => (
            <optgroup key={eje.codigo} label={eje.nombre}>
              {eje.temas.map((tema) => (
                <NativeSelectOption key={tema.codigo} value={tema.codigo}>
                  {tema.nombre}
                </NativeSelectOption>
              ))}
            </optgroup>
          ))}
        </NativeSelect>
      </Field>
      <Field>
        <Label htmlFor="tarjeta-subtema">Subtema y ciclo</Label>
        <NativeSelect
          id="tarjeta-subtema"
          value={contexto.subtemaId}
          disabled={subtemas.length === 0}
          onChange={(evento) => {
            const subtema = subtemas.find((item) => item.id === evento.target.value);
            if (subtema !== undefined) {
              enviar({ type: "subtema", subtemaId: subtema.id, ciclo: subtema.ciclo });
            }
          }}
        >
          <NativeSelectOption value="">Elige un subtema</NativeSelectOption>
          {subtemas.map((subtema) => (
            <NativeSelectOption key={subtema.id} value={subtema.id}>
              {NOMBRE_CICLO[subtema.ciclo]} · {subtema.nombre}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <ChoiceGroup legend="¿Qué competencias desarrolla?" note="Elige de una a tres.">
        {COMPETENCIAS.map((codigo) => (
          <Choice
            key={codigo}
            type="checkbox"
            checked={contexto.competencias.includes(codigo)}
            onChange={() => enviar({ type: "competencia", codigo })}
          >
            {NOMBRE_COMPETENCIA[codigo]}
          </Choice>
        ))}
      </ChoiceGroup>
      <Faltantes lista={faltan} />
      <Navegacion
        atras={false}
        enviar={enviar}
        siguiente={
          <Button disabled={faltan.length > 0} onClick={() => enviar({ type: "siguiente" })}>
            Seguir
          </Button>
        }
      />
    </div>
  );
}

function PasoContenido({ contexto, enviar }: { contexto: NuevaTarjetaContext; enviar: Enviar }) {
  const faltan = faltaEnContenido(contexto);
  return (
    <div className="grid gap-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <CampoDeTexto
          campo="codigo"
          etiqueta="Código"
          nota="Por ejemplo, T-0100."
          valor={contexto.codigo}
          enviar={enviar}
        />
        <CampoDeTexto campo="titulo" etiqueta="Título" valor={contexto.titulo} enviar={enviar} />
      </div>
      <CampoDeTexto
        campo="descripcion"
        etiqueta="Descripción corta"
        nota="Para qué sirve la tarjeta, en una frase."
        valor={contexto.descripcion}
        enviar={enviar}
      />
      <CampoDeTexto
        campo="enunciado"
        etiqueta="Pregunta"
        valor={contexto.enunciado}
        enviar={enviar}
        largo
      />
      <fieldset className="grid gap-3">
        <legend className="mb-1 font-extrabold">Opciones (marca la correcta)</legend>
        {contexto.opciones.map((texto, indice) => (
          <div key={`opcion-${String(indice)}`} className="flex items-center gap-3">
            <input
              type="radio"
              name="tarjeta-correcta"
              className="size-5 accent-primary"
              aria-label={`La opción ${String(indice + 1)} es la correcta`}
              checked={contexto.correcta === indice}
              onChange={() => enviar({ type: "correcta", indice })}
            />
            <Input
              aria-label={`Opción ${String(indice + 1)}`}
              value={texto}
              onChange={(evento) => enviar({ type: "opcion", indice, valor: evento.target.value })}
            />
          </div>
        ))}
        {contexto.opciones.length < MAX_OPCIONES ? (
          <Button
            variant="link"
            className="justify-self-start"
            onClick={() => enviar({ type: "agregarOpcion" })}
          >
            Agregar otra opción
          </Button>
        ) : null}
      </fieldset>
      <CampoDeTexto
        campo="explicacion"
        etiqueta="Explicación"
        nota={`Por qué es la respuesta correcta. ${String(contexto.explicacion.length)} de ${String(MAX_EXPLICACION)} caracteres.`}
        valor={contexto.explicacion}
        enviar={enviar}
        largo
      />
      <CampoDeTexto
        campo="fuenteRef"
        etiqueta="Fuente"
        nota="Capítulo, sección y página del Manual V3."
        valor={contexto.fuenteRef}
        enviar={enviar}
      />
      <Faltantes lista={faltan} />
      <Navegacion
        atras
        enviar={enviar}
        siguiente={
          <Button disabled={faltan.length > 0} onClick={() => enviar({ type: "siguiente" })}>
            Revisar
          </Button>
        }
      />
    </div>
  );
}

function PasoRevision({
  contexto,
  usuario,
  enviar,
}: {
  contexto: NuevaTarjetaContext;
  usuario: UsuarioPrueba;
  enviar: Enviar;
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
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{contexto.enunciado}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <ul className="grid gap-1">
            {contexto.opciones
              .filter((texto) => texto.trim() !== "")
              .map((texto) => (
                <li key={texto}>
                  {texto === correcta ? "✓" : "•"} {texto}
                </li>
              ))}
          </ul>
          <p>{contexto.explicacion}</p>
          <SourceNote>{contexto.fuenteRef}</SourceNote>
        </CardContent>
      </Card>

      <section className="grid gap-3">
        <h2 className="text-lg font-extrabold">Lenguaje claro</h2>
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
              <Button variant="outline" onClick={() => enviar({ type: "reiniciar" })}>
                Crear otra
              </Button>
            }
          >
            «{value.titulo}» ({value.codigo}) espera que un revisor la apruebe en «Revisión y
            permisos».
          </Notice>
        ),
      })}

      <Navegacion
        atras
        enviar={enviar}
        siguiente={
          <Button
            disabled={hayErrores}
            onClick={() => crear({ datos: JSON.stringify(datosDeLaTarjeta(contexto)), usuario })}
          >
            Guardar y enviar a revisión
          </Button>
        }
      />
      {hayErrores ? (
        <p className="text-sm text-muted-foreground">
          Corrige los errores de lenguaje claro para poder enviarla.
        </p>
      ) : null}
    </div>
  );
}

/** The card wizard of the EHS console (scope §3.7, steps adapted to cards). */
export function NuevaTarjeta({ usuario }: { usuario: UsuarioPrueba }) {
  const [snapshot, enviar] = useMachine(nuevaTarjetaMachine);
  const ejes = useAtomValue(ejesAtom);
  const paso = ESTADOS.findIndex((estado) => snapshot.matches(estado));

  const enlace = useEnlace();
  return (
    <div className="grid gap-8">
      <Titulo
        migas={[
          { texto: "Registrar contenido", href: enlace({ vista: "registrar" }) },
          { texto: "Tarjeta" },
        ]}
      >
        Nueva tarjeta del Reto Diario
      </Titulo>
      <Steps steps={PASOS} current={paso} aria-label="Pasos para registrar la tarjeta" />
      <Resultado resultado={ejes}>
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
