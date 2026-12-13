import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  CodigoCompetencia,
  type Contenido,
  type EjeConTemas,
  MAX_LECCIONES_CURSO,
} from "@govtech/domain/catalogo";
import {
  Button,
  Choice,
  ChoiceGroup,
  Field,
  FieldNote,
  Input,
  Label,
  NativeSelect,
  NativeSelectOption,
  Notice,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import type { UsuarioPrueba } from "./api.ts";
import {
  type ArmarCursoContext,
  type ArmarCursoEvent,
  type CampoCurso,
  armarCursoMachine,
  datosDelCurso,
  faltaEnCurso,
} from "./armar-curso-machine.ts";
import { crearYEnviarAtom, ejesAtom, publicadosAtom } from "./atoms.ts";
import { NOMBRE_CICLO, NOMBRE_COMPETENCIA, NOMBRE_TIPO, Resultado, Titulo } from "./comunes.tsx";

type Enviar = (evento: ArmarCursoEvent) => void;

function Texto({
  campo,
  etiqueta,
  valor,
  enviar,
  nota,
  tipo = "text",
}: {
  campo: CampoCurso;
  etiqueta: string;
  valor: string;
  enviar: Enviar;
  nota?: string;
  tipo?: "text" | "number";
}) {
  const id = `curso-${campo}`;
  return (
    <Field>
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input
        id={id}
        type={tipo}
        value={valor}
        onChange={(evento) => enviar({ type: "texto", campo, valor: evento.target.value })}
      />
      {nota === undefined ? null : <FieldNote>{nota}</FieldNote>}
    </Field>
  );
}

function Clasificacion({
  c,
  ejes,
  enviar,
}: {
  c: ArmarCursoContext;
  ejes: ReadonlyArray<EjeConTemas>;
  enviar: Enviar;
}) {
  const subtemas =
    ejes.flatMap((eje) => eje.temas).find((tema) => tema.codigo === c.tema)?.subtemas ?? [];
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field>
        <Label htmlFor="curso-tema">Tema de la matriz 2026</Label>
        <NativeSelect
          id="curso-tema"
          value={c.tema}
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
        <Label htmlFor="curso-subtema">Subtema y ciclo</Label>
        <NativeSelect
          id="curso-subtema"
          value={c.subtemaId}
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
    </div>
  );
}

function Lecciones({
  c,
  publicados,
  enviar,
}: {
  c: ArmarCursoContext;
  publicados: ReadonlyArray<Contenido>;
  enviar: Enviar;
}) {
  const disponibles = publicados.filter(
    (contenido) =>
      contenido.tipo !== "curso" &&
      !c.lecciones.some((leccion) => leccion.contenidoId === contenido.id),
  );
  return (
    <section className="grid gap-4">
      <h2 className="text-xl font-extrabold">
        Lecciones ({c.lecciones.length} de {MAX_LECCIONES_CURSO})
      </h2>
      {c.lecciones.length === 0 ? (
        <p className="text-muted-foreground">
          Agrega contenido publicado: material, protocolos o tarjetas.
        </p>
      ) : (
        <ol className="grid gap-2">
          {c.lecciones.map((leccion, indice) => (
            <li
              key={leccion.contenidoId}
              className="flex items-center gap-2 rounded-xl border border-border p-2"
            >
              <span className="flex-1 font-bold">
                {indice + 1}. {leccion.titulo}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Subir"
                disabled={indice === 0}
                onClick={() => enviar({ type: "mover", indice, hacia: -1 })}
              >
                <ArrowUp />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Bajar"
                disabled={indice === c.lecciones.length - 1}
                onClick={() => enviar({ type: "mover", indice, hacia: 1 })}
              >
                <ArrowDown />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Quitar"
                onClick={() => enviar({ type: "quitar", indice })}
              >
                <X />
              </Button>
            </li>
          ))}
        </ol>
      )}
      <Field>
        <Label htmlFor="curso-agregar">Agregar una lección</Label>
        <NativeSelect
          id="curso-agregar"
          value=""
          disabled={c.lecciones.length >= MAX_LECCIONES_CURSO}
          onChange={(evento) => {
            const elegido = disponibles.find((contenido) => contenido.id === evento.target.value);
            if (elegido !== undefined) {
              enviar({
                type: "agregar",
                leccion: { contenidoId: elegido.id, titulo: elegido.titulo },
              });
            }
          }}
        >
          <NativeSelectOption value="">Elige contenido publicado</NativeSelectOption>
          {disponibles.map((contenido) => (
            <NativeSelectOption key={contenido.id} value={contenido.id}>
              {NOMBRE_TIPO[contenido.tipo]} · {contenido.codigo} · {contenido.titulo}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
    </section>
  );
}

function Formulario({
  c,
  ejes,
  publicados,
  usuario,
  enviar,
}: {
  c: ArmarCursoContext;
  ejes: ReadonlyArray<EjeConTemas>;
  publicados: ReadonlyArray<Contenido>;
  usuario: UsuarioPrueba;
  enviar: Enviar;
}) {
  const crear = useAtomSet(crearYEnviarAtom);
  const resultado = useAtomValue(crearYEnviarAtom);
  const faltan = faltaEnCurso(c);
  return (
    <div className="grid gap-8">
      <Clasificacion c={c} ejes={ejes} enviar={enviar} />
      <ChoiceGroup legend="¿Qué competencias desarrolla?" note="Elige de una a tres.">
        {CodigoCompetencia.literals.map((codigo) => (
          <Choice
            key={codigo}
            type="checkbox"
            checked={c.competencias.includes(codigo)}
            onChange={() => enviar({ type: "competencia", codigo })}
          >
            {NOMBRE_COMPETENCIA[codigo]}
          </Choice>
        ))}
      </ChoiceGroup>
      <div className="grid gap-5 sm:grid-cols-2">
        <Texto
          campo="codigo"
          etiqueta="Código"
          nota="Por ejemplo, CUR-0100."
          valor={c.codigo}
          enviar={enviar}
        />
        <Texto
          campo="duracionMin"
          etiqueta="Duración (minutos)"
          nota="Máximo 120."
          tipo="number"
          valor={c.duracionMin}
          enviar={enviar}
        />
      </div>
      <Texto campo="titulo" etiqueta="Título" valor={c.titulo} enviar={enviar} />
      <Texto
        campo="descripcion"
        etiqueta="Descripción corta"
        valor={c.descripcion}
        enviar={enviar}
      />
      <Texto
        campo="objetivo"
        etiqueta="Objetivo de aprendizaje"
        valor={c.objetivo}
        enviar={enviar}
      />
      <Texto campo="fuenteRef" etiqueta="Fuente" valor={c.fuenteRef} enviar={enviar} />
      <Lecciones c={c} publicados={publicados} enviar={enviar} />
      {faltan.length === 0 ? null : (
        <Notice variant="hint" title="Para enviar falta">
          <ul className="grid gap-1">
            {faltan.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </Notice>
      )}
      {AsyncResult.match(resultado, {
        onInitial: () => null,
        onFailure: () => (
          <Notice variant="danger" title="No se pudo enviar">
            Revisa que el código no exista ya y que todas las lecciones estén publicadas.
          </Notice>
        ),
        onSuccess: ({ value }) => (
          <Notice variant="good" title="Microcurso enviado a revisión">
            «{value.titulo}» ({value.codigo}) espera que un revisor lo apruebe.
          </Notice>
        ),
      })}
      <Button
        className="justify-self-start"
        disabled={faltan.length > 0}
        onClick={() => crear({ datos: JSON.stringify(datosDelCurso(c)), usuario })}
      >
        Guardar y enviar a revisión
      </Button>
    </div>
  );
}

/** Builds a micro-course from published content (scope §3.7). */
export function ArmarCurso({ usuario }: { usuario: UsuarioPrueba }) {
  const [snapshot, enviar] = useMachine(armarCursoMachine);
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);
  return (
    <div className="grid gap-8">
      <Titulo volver={{ href: `?vista=consola&usuario=${usuario}`, texto: "Volver a la consola" }}>
        Armar un microcurso
      </Titulo>
      <Resultado resultado={ejes}>
        {(lista) => (
          <Resultado resultado={publicados}>
            {(contenidos) => (
              <Formulario
                c={snapshot.context}
                ejes={lista}
                publicados={contenidos}
                usuario={usuario}
                enviar={enviar}
              />
            )}
          </Resultado>
        )}
      </Resultado>
    </div>
  );
}
