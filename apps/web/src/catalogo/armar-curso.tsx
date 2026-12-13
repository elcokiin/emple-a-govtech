import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { type Contenido, type EjeConTemas, MAX_LECCIONES_CURSO } from "@govtech/domain/catalogo";
import {
  Badge,
  Button,
  Field,
  FieldNote,
  Input,
  Label,
  Notice,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  Textarea,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ArrowDown, ArrowUp, BookOpen, Send, X } from "lucide-react";
import type { UsuarioPrueba } from "./api.ts";
import {
  type ArmarCursoContext,
  type ArmarCursoEvent,
  type CampoCurso,
  type PasoCurso,
  armarCursoMachine,
  datosDelCurso,
  faltaEnClasificacionCurso,
  faltaEnCurso,
  faltaEnDetallesCurso,
  faltaEnLeccionesCurso,
} from "./armar-curso-machine.ts";
import {
  BotonContinuar,
  MarcoAsistente,
  SelectorCompetencias,
  SelectorTemaYSubtema,
} from "./asistente-forma.tsx";
import { crearYEnviarAtom, ejesAtom, publicadosAtom } from "./atoms.ts";
import { NOMBRE_TIPO, Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoFormulario } from "./esqueletos.tsx";

type Enviar = (evento: ArmarCursoEvent) => void;

const PASOS = ["Clasificación", "Detalles del curso", "Lecciones y envío"] as const;
const ESTADOS: ReadonlyArray<PasoCurso> = ["clasificacion", "detalles", "lecciones"];

function CampoTexto({
  campo,
  etiqueta,
  placeholder,
  valor,
  enviar,
  nota,
  largo = false,
  tipo = "text",
}: {
  readonly campo: CampoCurso;
  readonly etiqueta: string;
  readonly placeholder: string;
  readonly valor: string;
  readonly enviar: Enviar;
  readonly nota?: string;
  readonly largo?: boolean;
  readonly tipo?: "text" | "number";
}) {
  const id = `curso-${campo}`;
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
          type={tipo}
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
  c,
  ejes,
  enviar,
}: {
  readonly c: ArmarCursoContext;
  readonly ejes: ReadonlyArray<EjeConTemas>;
  readonly enviar: Enviar;
}) {
  const faltan = faltaEnClasificacionCurso(c);
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={0}
      etiquetaPasos="Pasos para armar un microcurso"
      tituloPaso="Ubica el microcurso en la matriz 2026"
      descripcionPaso="Elige el tema, el subtema y las competencias que fortalecerán los cuidadores."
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
        prefijoId="curso"
        ejes={ejes}
        tema={c.tema}
        subtemaId={c.subtemaId}
        onTema={(tema) => enviar({ type: "tema", tema })}
        onSubtema={(subtemaId, ciclo) => enviar({ type: "subtema", subtemaId, ciclo })}
      />
      <SelectorCompetencias
        elegidas={c.competencias}
        onAlternar={(codigo) => enviar({ type: "competencia", codigo })}
      />
    </MarcoAsistente>
  );
}

function PasoDetalles({ c, enviar }: { readonly c: ArmarCursoContext; readonly enviar: Enviar }) {
  const faltan = faltaEnDetallesCurso(c);
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={1}
      etiquetaPasos="Pasos para armar un microcurso"
      tituloPaso="Define los detalles del microcurso"
      descripcionPaso="Escribe información clara para que el equipo identifique rápido el propósito y la duración."
      onElegirPaso={(indice) => {
        const paso = ESTADOS[indice];
        if (paso !== undefined) {
          enviar({ type: "irA", paso });
        }
      }}
      faltantes={faltan}
      puedeVolver
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <BotonContinuar
          deshabilitado={faltan.length > 0}
          onClick={() => enviar({ type: "siguiente" })}
        />
      }
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <CampoTexto
          campo="codigo"
          etiqueta="Código"
          placeholder="Ej. CUR-0100"
          nota="Usa el prefijo CUR- seguido de 4 dígitos."
          valor={c.codigo}
          enviar={enviar}
        />
        <CampoTexto
          campo="duracionMin"
          etiqueta="Duración estimada (minutos)"
          placeholder="Ej. 45"
          nota="Máximo 120 minutos (2 horas)."
          tipo="number"
          valor={c.duracionMin}
          enviar={enviar}
        />
      </div>
      <CampoTexto
        campo="titulo"
        etiqueta="Título del microcurso"
        placeholder="Ej. Atención con lenguaje claro en ventanilla única"
        valor={c.titulo}
        enviar={enviar}
      />
      <CampoTexto
        campo="descripcion"
        etiqueta="Descripción corta"
        placeholder="Resume en una o dos frases de qué trata este microcurso y a quién ayuda."
        valor={c.descripcion}
        enviar={enviar}
        largo
      />
      <CampoTexto
        campo="objetivo"
        etiqueta="Objetivo de aprendizaje"
        placeholder="Ej. Aplicar frases de contención y pasos claros al responder peticiones ciudadanas."
        valor={c.objetivo}
        enviar={enviar}
        largo
      />
      <CampoTexto
        campo="fuenteRef"
        etiqueta="Fuente o referente"
        placeholder="Ej. Manual de Servicio a la Ciudadanía V3, Cap. II y III"
        nota="Indica el documento, equipo o manual que respalda el microcurso."
        valor={c.fuenteRef}
        enviar={enviar}
      />
    </MarcoAsistente>
  );
}

function PasoLecciones({
  c,
  publicados,
  usuario,
  enviar,
}: {
  readonly c: ArmarCursoContext;
  readonly publicados: ReadonlyArray<Contenido>;
  readonly usuario: UsuarioPrueba;
  readonly enviar: Enviar;
}) {
  const crear = useAtomSet(crearYEnviarAtom);
  const resultado = useAtomValue(crearYEnviarAtom);
  const faltanLecciones = faltaEnLeccionesCurso(c);
  const faltanTodos = faltaEnCurso(c);
  const disponibles = publicados.filter(
    (contenido) =>
      contenido.tipo !== "curso" &&
      !c.lecciones.some((leccion) => leccion.contenidoId === contenido.id),
  );

  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={2}
      etiquetaPasos="Pasos para armar un microcurso"
      tituloPaso="Organiza las lecciones y envía a revisión"
      descripcionPaso="Combina entre 1 y 12 contenidos publicados en el orden en que los verá el cuidador."
      onElegirPaso={(indice) => {
        const paso = ESTADOS[indice];
        if (paso !== undefined) {
          enviar({ type: "irA", paso });
        }
      }}
      faltantes={faltanLecciones}
      puedeVolver
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <Button
          type="button"
          disabled={faltanTodos.length > 0 || AsyncResult.isWaiting(resultado)}
          aria-busy={AsyncResult.isWaiting(resultado)}
          onClick={() => crear({ datos: JSON.stringify(datosDelCurso(c)), usuario })}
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
      <div className="rounded-xl border border-border bg-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid gap-0.5">
            <span className="text-xs font-extrabold tracking-wide text-muted-foreground uppercase">
              Resumen del microcurso
            </span>
            <p className="font-extrabold text-foreground">
              {c.codigo} · {c.titulo}
            </p>
          </div>
          <Badge variant="info">{c.duracionMin} min</Badge>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">{c.objetivo}</p>
      </div>

      <Field>
        <Label htmlFor="curso-agregar">
          Agregar una lección ({String(c.lecciones.length)} de {String(MAX_LECCIONES_CURSO)})
        </Label>
        <Select
          value={null}
          disabled={c.lecciones.length >= MAX_LECCIONES_CURSO || disponibles.length === 0}
          onValueChange={(valor) => {
            const elegido = disponibles.find((contenido) => contenido.id === valor);
            if (elegido !== undefined) {
              enviar({
                type: "agregar",
                leccion: { contenidoId: elegido.id, titulo: elegido.titulo },
              });
            }
          }}
        >
          <SelectTrigger id="curso-agregar">
            <SelectValue
              placeholder={
                c.lecciones.length >= MAX_LECCIONES_CURSO
                  ? "Llegaste al máximo de 12 lecciones"
                  : disponibles.length === 0
                    ? "No hay más contenidos publicados disponibles"
                    : "Busca y elige un contenido publicado para agregar"
              }
            />
          </SelectTrigger>
          <SelectContent>
            {disponibles.map((contenido) => (
              <SelectItem key={contenido.id} value={contenido.id}>
                {NOMBRE_TIPO[contenido.tipo]} · {contenido.codigo} · {contenido.titulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldNote>Puedes combinar materiales, protocolos, casos prácticos o tarjetas.</FieldNote>
      </Field>

      {c.lecciones.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border bg-background/60 px-5 py-8 text-center">
          <BookOpen aria-hidden="true" className="size-6 text-muted-foreground" />
          <p className="font-bold text-foreground">Todavía no has agregado lecciones</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Usa el selector de arriba para añadir al menos un contenido publicado y ordénalo como
            prefieras.
          </p>
        </div>
      ) : (
        <ol className="grid gap-2.5">
          {c.lecciones.map((leccion, indice) => (
            <li
              key={leccion.contenidoId}
              className="flex items-center gap-3 rounded-xl border border-border bg-background px-3.5 py-2.5 shadow-xs"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground text-xs font-extrabold text-background">
                {String(indice + 1)}
              </span>
              <span className="min-w-0 flex-1 truncate font-bold text-foreground">
                {leccion.titulo}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Subir lección"
                  disabled={indice === 0}
                  onClick={() => enviar({ type: "mover", indice, hacia: -1 })}
                >
                  <ArrowUp className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Bajar lección"
                  disabled={indice === c.lecciones.length - 1}
                  onClick={() => enviar({ type: "mover", indice, hacia: 1 })}
                >
                  <ArrowDown className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Quitar lección"
                  onClick={() => enviar({ type: "quitar", indice })}
                >
                  <X className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {AsyncResult.match(resultado, {
        onInitial: () => null,
        onFailure: () => (
          <Notice variant="danger" title="No se pudo enviar">
            Revisa que el código no exista ya y que todas las lecciones estén publicadas.
          </Notice>
        ),
        onSuccess: ({ value }) => (
          <Notice
            variant="good"
            title="Microcurso enviado a revisión"
            action={
              <Button type="button" variant="outline" onClick={() => enviar({ type: "reiniciar" })}>
                Armar otro microcurso
              </Button>
            }
          >
            «{value.titulo}» ({value.codigo}) espera que un revisor lo apruebe en «Revisión y
            permisos».
          </Notice>
        ),
      })}
    </MarcoAsistente>
  );
}

/** Builds a micro-course from published content in 3 guided steps (scope §3.7). */
export function ArmarCurso({ usuario }: { readonly usuario: UsuarioPrueba }) {
  const [snapshot, enviar] = useMachine(armarCursoMachine);
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);

  return (
    <div className="grid gap-6">
      <Titulo
        migas={[{ texto: "Armar un microcurso" }]}
        descripcion="Combina contenidos publicados en una ruta corta de máximo 2 horas y 12 lecciones."
      >
        Armar un microcurso
      </Titulo>
      <Resultado
        resultado={ejes}
        cargando={<EsqueletoFormulario etiqueta="Preparando creador de microcurso…" />}
      >
        {(lista) => (
          <Resultado
            resultado={publicados}
            cargando={<EsqueletoFormulario etiqueta="Preparando creador de microcurso…" />}
          >
            {(contenidos) => (
              <>
                {snapshot.matches("clasificacion") ? (
                  <PasoClasificacion c={snapshot.context} ejes={lista} enviar={enviar} />
                ) : null}
                {snapshot.matches("detalles") ? (
                  <PasoDetalles c={snapshot.context} enviar={enviar} />
                ) : null}
                {snapshot.matches("lecciones") ? (
                  <PasoLecciones
                    c={snapshot.context}
                    publicados={contenidos}
                    usuario={usuario}
                    enviar={enviar}
                  />
                ) : null}
              </>
            )}
          </Resultado>
        )}
      </Resultado>
    </div>
  );
}
