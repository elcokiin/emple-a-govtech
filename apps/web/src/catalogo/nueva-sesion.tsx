import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  type Contenido,
  type EjeConTemas,
  type FormatoExportacion,
  MAX_CONTENIDOS_SESION,
  type Modalidad,
  type ProveedorPersonalizacion,
  esMaterialPersonalizable,
  formatoSugeridoPara,
} from "@govtech/domain/catalogo";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Choice,
  ChoiceGroup,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Field,
  FieldNote,
  Input,
  Label,
  LoadingState,
  Notice,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  SourceNote,
  Spinner,
  Textarea,
  buttonVariants,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { CalendarPlus, ChevronDown, FileText, Sparkles } from "lucide-react";
import type { FormEvent } from "react";
import { avisarExit } from "../avisos.ts";
import type { UsuarioPrueba } from "./api.ts";
import { BotonContinuar, MarcoAsistente } from "./asistente-forma.tsx";
import {
  type Gestion,
  contenidosLiderAtom,
  ejesAtom,
  personalizarMaterialAtom,
  programarSesionAtom,
  publicadosAtom,
  recomendarAtom,
} from "./atoms.ts";
import { NOMBRE_TIPO, Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoFormulario } from "./esqueletos.tsx";
import { NombreTema, useEnlace } from "./navegacion.tsx";
import {
  type BorradorEditable,
  type CampoSesion,
  type NuevaSesionContext,
  type NuevaSesionEvent,
  type PasoSesion,
  adaptacionesDeLaSesion,
  datosDeLaSesion,
  faltaEnAgenda,
  faltaEnContenidoSesion,
  faltaEnModalidad,
  formatoElegidoPara,
  nuevaSesionMachine,
} from "./nueva-sesion-machine.ts";
import { NOMBRE_MODALIDAD } from "./sesiones.tsx";

type Enviar = (evento: NuevaSesionEvent) => void;

const PASOS = ["Modalidad", "Cuándo y dónde", "Contenido"] as const;
const ESTADOS: ReadonlyArray<PasoSesion> = ["modalidad", "agenda", "contenido"];
const ETIQUETA_PASOS = "Pasos para programar la sesión";

const MODALIDADES: ReadonlyArray<{ readonly modalidad: Modalidad; readonly nota: string }> = [
  { modalidad: "presencial", nota: "Fecha, hora y lugar, con cupos y lista de espera." },
  { modalidad: "virtual_sincronica", nota: "En vivo: fecha, hora, enlace y cupos." },
  { modalidad: "virtual_asincronica", nota: "Autoestudio entre dos fechas, sin cupos." },
];

function irAPaso(enviar: Enviar, indice: number) {
  const paso = ESTADOS[indice];
  if (paso !== undefined) {
    enviar({ type: "irA", paso });
  }
}

function Campo({
  campo,
  etiqueta,
  contexto,
  enviar,
  nota,
  tipo = "text",
  placeholder,
}: {
  readonly campo: CampoSesion;
  readonly etiqueta: string;
  readonly contexto: NuevaSesionContext;
  readonly enviar: Enviar;
  readonly nota?: string;
  readonly tipo?: "text" | "date" | "time" | "number" | "url";
  readonly placeholder?: string;
}) {
  const id = `sesion-${campo}`;
  return (
    <Field>
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input
        id={id}
        type={tipo}
        min={tipo === "number" ? 1 : undefined}
        placeholder={placeholder}
        value={contexto[campo]}
        onChange={(evento) => enviar({ type: "texto", campo, valor: evento.target.value })}
      />
      {nota === undefined ? null : <FieldNote>{nota}</FieldNote>}
    </Field>
  );
}

const leerTexto = Schema.decodeUnknownOption(Schema.String);

const MODALIDADES_LIDER: ReadonlyArray<{ readonly valor: Modalidad; readonly texto: string }> = [
  { valor: "virtual_asincronica", texto: "Curso de autoestudio" },
  { valor: "virtual_sincronica", texto: "Sesión virtual en vivo" },
  { valor: "presencial", texto: "Sesión presencial (necesita aprobación)" },
];

const nombreParaLider = (modalidad: Modalidad) =>
  MODALIDADES_LIDER.find((opcion) => opcion.valor === modalidad)?.texto ?? modalidad;

/**
 * The leader describes what their team needs and gets a proposal with enabled content: from the
 * AI model when it is available, otherwise from the rules. Using it fills the wizard.
 */
function RecomendacionIa({ enviar }: { enviar: Enviar }) {
  const recomendar = useAtomSet(recomendarAtom, { mode: "promiseExit" });
  const resultado = useAtomValue(recomendarAtom);
  const pedir = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const modalidad = MODALIDADES_LIDER.find((opcion) => opcion.valor === datos.get("modalidad"));
    const objetivo = leerTexto(datos.get("objetivo"));
    if (modalidad === undefined || Option.isNone(objetivo)) {
      return;
    }
    void recomendar({ objetivo: objetivo.value, modalidad: modalidad.valor }).then((exit) => {
      if (Exit.isFailure(exit)) {
        avisarExit(exit, { exito: "", error: "No se pudo recomendar" });
      }
    });
  };
  return (
    <Card className="border-2 border-primary">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sparkles aria-hidden="true" className="size-5" />
          Te ayudamos a armarla
        </CardTitle>
        <CardDescription>
          Cuéntanos qué necesita tu equipo. Te proponemos título, tema y contenido habilitado para
          líderes, con prioridad en lo que tu entidad ha practicado menos.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form className="grid gap-4" onSubmit={pedir}>
          <Field>
            <Label htmlFor="objetivo">¿Qué quieres fortalecer en tu equipo?</Label>
            <Textarea
              id="objetivo"
              name="objetivo"
              rows={2}
              maxLength={500}
              required
              placeholder="Por ejemplo: que atiendan con calma a personas mayores que llegan desorientadas"
            />
          </Field>
          <Field>
            <Label htmlFor="modalidad-ia">¿Qué quieres crear?</Label>
            <Select
              name="modalidad"
              defaultValue="virtual_asincronica"
              items={MODALIDADES_LIDER.map((opcion) => ({
                value: opcion.valor,
                label: opcion.texto,
              }))}
            >
              <SelectTrigger id="modalidad-ia">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODALIDADES_LIDER.map((opcion) => (
                  <SelectItem key={opcion.valor} value={opcion.valor}>
                    {opcion.texto}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div>
            <Button
              type="submit"
              disabled={AsyncResult.isWaiting(resultado)}
              aria-busy={AsyncResult.isWaiting(resultado)}
            >
              {AsyncResult.isWaiting(resultado) ? (
                <Spinner size="sm" />
              ) : (
                <Sparkles aria-hidden="true" className="size-4" />
              )}
              {AsyncResult.isWaiting(resultado) ? "Pensando…" : "Recomendar"}
            </Button>
          </div>
        </form>
        {AsyncResult.isWaiting(resultado) ? (
          <LoadingState
            variant="inline"
            title="Buscando los mejores contenidos…"
            description="La IA está analizando el tema y seleccionando materiales publicados para tu sesión."
          />
        ) : null}
        {AsyncResult.isSuccess(resultado) && !AsyncResult.isWaiting(resultado) ? (
          <div className="grid gap-3 rounded-xl border border-border bg-background p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={resultado.value.propuesta.origen === "ia" ? "info" : "secondary"}>
                {resultado.value.propuesta.origen === "ia"
                  ? "Sugerido por IA"
                  : "Sugerido por reglas (IA no disponible)"}
              </Badge>
              <Badge variant="outline">{nombreParaLider(resultado.value.modalidad)}</Badge>
            </div>
            <strong className="text-lg">{resultado.value.propuesta.titulo}</strong>
            <p className="text-sm text-muted-foreground">
              {resultado.value.propuesta.justificacion}
            </p>
            <p className="text-sm">
              {resultado.value.propuesta.contenidoIds.length} contenidos de{" "}
              <NombreTema codigo={resultado.value.propuesta.tema} />. Revísalos y ajústalos en los
              siguientes pasos.
            </p>
            <div>
              <Button
                type="button"
                onClick={() =>
                  enviar({
                    type: "aplicarPropuesta",
                    modalidad: resultado.value.modalidad,
                    titulo: resultado.value.propuesta.titulo,
                    descripcion: resultado.value.propuesta.descripcion,
                    tema: resultado.value.propuesta.tema,
                    contenidoIds: resultado.value.propuesta.contenidoIds,
                  })
                }
              >
                Usar esta propuesta
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function PasoModalidad({
  contexto,
  enviar,
  lider,
}: {
  contexto: NuevaSesionContext;
  enviar: Enviar;
  lider: boolean;
}) {
  const faltantes = faltaEnModalidad(contexto);
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={0}
      etiquetaPasos={ETIQUETA_PASOS}
      tituloPaso="¿Qué tipo de sesión es?"
      descripcionPaso={
        lider
          ? "O elige tú: un curso de autoestudio, una sesión virtual en vivo o una presencial."
          : "Son las tres modalidades de la matriz 2026."
      }
      faltantes={faltantes}
      puedeVolver={false}
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <BotonContinuar
          deshabilitado={faltantes.length > 0}
          onClick={() => enviar({ type: "siguiente" })}
        />
      }
    >
      {lider ? <RecomendacionIa enviar={enviar} /> : null}
      <ChoiceGroup legend="Modalidad">
        {MODALIDADES.map(({ modalidad, nota }) => (
          <Choice
            key={modalidad}
            name="modalidad"
            checked={contexto.modalidad === modalidad}
            onChange={() => enviar({ type: "modalidad", modalidad })}
          >
            <span className="grid py-1">
              <span>{lider ? nombreParaLider(modalidad) : NOMBRE_MODALIDAD[modalidad]}</span>
              <span className="text-sm font-normal opacity-80">{nota}</span>
            </span>
          </Choice>
        ))}
      </ChoiceGroup>
    </MarcoAsistente>
  );
}

function SelectorTema({
  ejes,
  tema,
  enviar,
}: {
  readonly ejes: ReadonlyArray<EjeConTemas>;
  readonly tema: string;
  readonly enviar: Enviar;
}) {
  return (
    <Field>
      <Label htmlFor="sesion-tema">Tema de la matriz 2026</Label>
      <Select
        value={tema === "" ? null : tema}
        onValueChange={(valor) => {
          if (valor !== null) {
            enviar({ type: "texto", campo: "tema", valor });
          }
        }}
      >
        <SelectTrigger id="sesion-tema">
          <SelectValue placeholder="Elige un tema de la matriz" />
        </SelectTrigger>
        <SelectContent>
          {ejes.map((eje, indice) => (
            <SelectGroup key={eje.codigo}>
              {indice > 0 ? <SelectSeparator /> : null}
              <SelectLabel>{eje.nombre}</SelectLabel>
              {eje.temas.map((item) => (
                <SelectItem key={item.codigo} value={item.codigo}>
                  {item.nombre}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function CuandoYDonde({ contexto, enviar }: { contexto: NuevaSesionContext; enviar: Enviar }) {
  const comunes = { contexto, enviar };
  if (contexto.modalidad === "virtual_asincronica") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo {...comunes} campo="desde" etiqueta="Disponible desde" tipo="date" />
        <Campo {...comunes} campo="hasta" etiqueta="Disponible hasta" tipo="date" />
      </div>
    );
  }
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo {...comunes} campo="fecha" etiqueta="Fecha" tipo="date" />
        <Campo
          {...comunes}
          campo="horaInicio"
          etiqueta="Hora de inicio"
          tipo="time"
          nota="Hora de Bogotá"
        />
        <Campo {...comunes} campo="horaFin" etiqueta="Hora de fin" tipo="time" />
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
        {contexto.modalidad === "presencial" ? (
          <Campo
            {...comunes}
            campo="lugar"
            etiqueta="Lugar"
            nota="Sede y sala"
            placeholder="SuperCADE Américas, sala de capacitación 2"
          />
        ) : (
          <Campo
            {...comunes}
            campo="enlace"
            etiqueta="Enlace de la sesión"
            tipo="url"
            placeholder="https://"
          />
        )}
        <Campo {...comunes} campo="cupo" etiqueta="Cupos" tipo="number" placeholder="20" />
      </div>
    </>
  );
}

function PasoAgenda({
  contexto,
  ejes,
  enviar,
}: {
  contexto: NuevaSesionContext;
  ejes: ReadonlyArray<EjeConTemas>;
  enviar: Enviar;
}) {
  const faltantes = faltaEnAgenda(contexto);
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={1}
      etiquetaPasos={ETIQUETA_PASOS}
      tituloPaso="Cuándo y dónde"
      descripcionPaso="Los datos que verá el cuidador antes de inscribirse."
      faltantes={faltantes}
      onElegirPaso={(indice) => irAPaso(enviar, indice)}
      puedeVolver
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <BotonContinuar
          deshabilitado={faltantes.length > 0}
          onClick={() => enviar({ type: "siguiente" })}
        />
      }
    >
      <Campo
        contexto={contexto}
        enviar={enviar}
        campo="titulo"
        etiqueta="Título"
        placeholder="Taller: atender a una persona alterada"
      />
      <Field>
        <Label htmlFor="sesion-descripcion">Qué se va a trabajar (opcional)</Label>
        <Textarea
          id="sesion-descripcion"
          rows={3}
          placeholder="Práctica en parejas con el protocolo P-2.7 y un caso real"
          value={contexto.descripcion}
          onChange={(evento) =>
            enviar({ type: "texto", campo: "descripcion", valor: evento.target.value })
          }
        />
      </Field>
      <SelectorTema ejes={ejes} tema={contexto.tema} enviar={enviar} />
      <CuandoYDonde contexto={contexto} enviar={enviar} />
    </MarcoAsistente>
  );
}

function EditorBorrador({
  borrador,
  ocupado,
  onRegenerar,
  enviar,
}: {
  readonly borrador: BorradorEditable;
  readonly ocupado: boolean;
  readonly onRegenerar: () => void;
  readonly enviar: Enviar;
}) {
  const id = borrador.contenidoId;
  return (
    <div className="grid gap-4 rounded-xl border border-border bg-background p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={borrador.origen === "ia" ? "info" : "secondary"}>
          {borrador.origen === "ia"
            ? borrador.proveedorIa === "claude"
              ? "Sugerido por IA (Claude)"
              : "Sugerido por IA (Azure AI Foundry)"
            : "Adaptado por reglas"}
        </Badge>
        <Badge variant="outline">Exportar como {borrador.formatoExportacion.toUpperCase()}</Badge>
        {borrador.extractoOriginalUsado ? (
          <Badge variant="good">Basado en el archivo original</Badge>
        ) : null}
      </div>
      <Field>
        <Label htmlFor={`adapt-titulo-${id}`}>Título adaptado para tu entidad</Label>
        <Input
          id={`adapt-titulo-${id}`}
          maxLength={180}
          value={borrador.tituloAdaptado}
          onChange={(evento) =>
            enviar({
              type: "editarBorrador",
              contenidoId: id,
              campo: "tituloAdaptado",
              valor: evento.target.value,
            })
          }
        />
      </Field>
      <Field>
        <Label htmlFor={`adapt-resumen-${id}`}>Resumen contextual</Label>
        <Textarea
          id={`adapt-resumen-${id}`}
          rows={3}
          maxLength={1200}
          value={borrador.resumenContextual}
          onChange={(evento) =>
            enviar({
              type: "editarBorrador",
              contenidoId: id,
              campo: "resumenContextual",
              valor: evento.target.value,
            })
          }
        />
      </Field>
      <Collapsible>
        <CollapsibleTrigger>
          <span>
            Revisar ejemplos ({borrador.ejemplosEntidad.length}), diapositivas (
            {borrador.diapositivas.length}) y pautas ({borrador.notasPracticas.length})
          </span>
          <ChevronDown aria-hidden="true" />
        </CollapsibleTrigger>
        <CollapsibleContent className="grid gap-4 pt-3">
          {borrador.ejemplosEntidad.map((ejemplo, indice) => (
            <div key={indice} className="grid gap-2 rounded-lg border border-border bg-card p-3">
              <strong className="text-sm">Ejemplo {indice + 1} de tu entidad</strong>
              <Field>
                <Label htmlFor={`adapt-sit-${id}-${indice}`}>Situación frecuente</Label>
                <Textarea
                  id={`adapt-sit-${id}-${indice}`}
                  rows={2}
                  value={ejemplo.situacion}
                  onChange={(evento) =>
                    enviar({
                      type: "editarEjemplo",
                      contenidoId: id,
                      indice,
                      campo: "situacion",
                      valor: evento.target.value,
                    })
                  }
                />
              </Field>
              <Field>
                <Label htmlFor={`adapt-apl-${id}-${indice}`}>Cómo aplicar el material</Label>
                <Textarea
                  id={`adapt-apl-${id}-${indice}`}
                  rows={2}
                  value={ejemplo.aplicacion}
                  onChange={(evento) =>
                    enviar({
                      type: "editarEjemplo",
                      contenidoId: id,
                      indice,
                      campo: "aplicacion",
                      valor: evento.target.value,
                    })
                  }
                />
              </Field>
            </div>
          ))}
          {borrador.notasPracticas.length > 0 ? (
            <div className="grid gap-2">
              <strong className="text-sm">Pautas prácticas para el equipo</strong>
              {borrador.notasPracticas.map((nota, indice) => (
                <Input
                  key={indice}
                  aria-label={`Pauta práctica ${indice + 1}`}
                  value={nota}
                  onChange={(evento) =>
                    enviar({
                      type: "editarNota",
                      contenidoId: id,
                      indice,
                      valor: evento.target.value,
                    })
                  }
                />
              ))}
            </div>
          ) : null}
          {borrador.diapositivas.length > 0 ? (
            <div className="grid gap-2">
              <strong className="text-sm">Estructura del archivo a generar</strong>
              <ol className="grid gap-2 text-sm">
                {borrador.diapositivas.map((diapositiva, indice) => (
                  <li key={indice} className="rounded-lg border border-border bg-card p-3">
                    <strong>
                      {indice + 1}. {diapositiva.titulo}
                    </strong>
                    <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                      {diapositiva.puntos.map((punto, j) => (
                        <li key={j}>{punto}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </CollapsibleContent>
      </Collapsible>
      <SourceNote>
        Fuente oficial sin modificaciones: {borrador.fuenteOficial}. Al programar se genera el{" "}
        {borrador.formatoExportacion.toUpperCase()} personalizado y el archivo original del catálogo
        permanece intacto.
      </SourceNote>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={ocupado} onClick={onRegenerar}>
          <Sparkles aria-hidden="true" className="size-4" />
          Volver a generar
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => enviar({ type: "quitarBorrador", contenidoId: id })}
        >
          Usar solo el original
        </Button>
      </div>
    </div>
  );
}

const PROVEEDORES_IA: ReadonlyArray<{
  readonly valor: ProveedorPersonalizacion;
  readonly etiqueta: string;
}> = [
  { valor: "auto", etiqueta: "Automático" },
  { valor: "claude", etiqueta: "Claude" },
  { valor: "foundry", etiqueta: "Azure AI Foundry" },
];

/**
 * Detects selected PDF, PPTX or DOCX materials and lets the leader preview, edit and attach an
 * entity-personalized version before publishing the session or course.
 */
function PersonalizarMateriales({
  contexto,
  contenidos,
  enviar,
}: {
  readonly contexto: NuevaSesionContext;
  readonly contenidos: ReadonlyArray<Contenido>;
  readonly enviar: Enviar;
}) {
  const personalizar = useAtomSet(personalizarMaterialAtom, { mode: "promiseExit" });
  const personalizables = contexto.contenidoIds
    .map((id) => contenidos.find((item) => item.id === id))
    .filter((item): item is Contenido => item !== undefined && esMaterialPersonalizable(item));
  if (personalizables.length === 0) {
    return null;
  }

  const generar = (contenido: Contenido, formato: FormatoExportacion) => {
    enviar({ type: "iniciarPersonalizacion", contenidoId: contenido.id });
    const objetivo = [contexto.titulo.trim(), contexto.descripcion.trim()]
      .filter((parte) => parte !== "")
      .join(" — ");
    void personalizar({
      contenidoId: contenido.id,
      objetivo,
      formatoExportacion: formato,
      proveedor: contexto.proveedorPersonalizacion,
    }).then((exit) => {
      if (Exit.isSuccess(exit)) {
        enviar({ type: "guardarBorrador", borrador: exit.value });
        avisarExit(exit, {
          exito: "Borrador personalizado listo para revisar",
          error: "No se pudo personalizar",
        });
      } else {
        enviar({ type: "terminarPersonalizacion" });
        avisarExit(exit, { exito: "", error: "No se pudo personalizar el material" });
      }
    });
  };

  return (
    <Card className="border-2 border-primary">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <FileText aria-hidden="true" className="size-5" />
          Personalizar PDF y presentaciones para tu entidad
        </CardTitle>
        <CardDescription>
          Detectamos{" "}
          {personalizables.length === 1 ? "1 material" : `${personalizables.length} materiales`} de
          tipo documento o presentación. Puedes generar una versión contextualizada con los trámites
          y canales de tu entidad sin cambiar el procedimiento oficial.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-muted-foreground">Motor de IA:</span>
          {PROVEEDORES_IA.map((opcion) => (
            <Button
              key={opcion.valor}
              type="button"
              size="sm"
              variant={contexto.proveedorPersonalizacion === opcion.valor ? "default" : "outline"}
              onClick={() => enviar({ type: "elegirProveedor", proveedor: opcion.valor })}
            >
              {opcion.etiqueta}
            </Button>
          ))}
        </div>
        {personalizables.map((contenido) => {
          const borrador = contexto.adaptaciones.find((item) => item.contenidoId === contenido.id);
          const formato =
            borrador?.formatoExportacion ??
            formatoElegidoPara(contexto, contenido.id) ??
            formatoSugeridoPara(contenido);
          const ocupado = contexto.personalizandoId === contenido.id;
          return (
            <div
              key={contenido.id}
              className="grid gap-3 rounded-xl border border-border bg-card p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="grid gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{NOMBRE_TIPO[contenido.tipo]}</Badge>
                    <span className="text-xs font-bold text-muted-foreground">
                      {contenido.codigo}
                    </span>
                  </div>
                  <strong>{contenido.titulo}</strong>
                  <span className="text-xs text-muted-foreground">
                    Fuente oficial: {contenido.fuenteRef}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={formato === "pdf" ? "default" : "outline"}
                    onClick={() =>
                      enviar({
                        type: "elegirFormato",
                        contenidoId: contenido.id,
                        formato: "pdf",
                      })
                    }
                  >
                    PDF
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={formato === "pptx" ? "default" : "outline"}
                    onClick={() =>
                      enviar({
                        type: "elegirFormato",
                        contenidoId: contenido.id,
                        formato: "pptx",
                      })
                    }
                  >
                    PPTX
                  </Button>
                  {borrador === undefined ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={ocupado}
                      onClick={() => generar(contenido, formato)}
                    >
                      <Sparkles aria-hidden="true" className="size-4" />
                      {ocupado ? "Personalizando…" : "Personalizar para mi entidad"}
                    </Button>
                  ) : null}
                </div>
              </div>
              {borrador === undefined ? null : (
                <EditorBorrador
                  borrador={borrador}
                  ocupado={ocupado}
                  onRegenerar={() => generar(contenido, formato)}
                  enviar={enviar}
                />
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function PasoContenidos({
  contexto,
  ejes,
  contenidos,
  usuario,
  gestion,
  enviar,
}: {
  contexto: NuevaSesionContext;
  ejes: ReadonlyArray<EjeConTemas>;
  contenidos: ReadonlyArray<Contenido>;
  usuario: UsuarioPrueba;
  gestion: Gestion;
  enviar: Enviar;
}) {
  const programar = useAtomSet(programarSesionAtom, { mode: "promiseExit" });
  const resultado = useAtomValue(programarSesionAtom);
  const enlace = useEnlace();
  const faltantes = faltaEnContenidoSesion(contexto);
  const lleno = contexto.contenidoIds.length >= MAX_CONTENIDOS_SESION;
  const esperaAprobacion = gestion === "lider" && contexto.modalidad === "presencial";
  const adaptaciones = adaptacionesDeLaSesion(contexto);
  const publicar = () => {
    const exito = esperaAprobacion ? "Enviada a aprobación" : "Sesión programada";
    const error = "No se pudo programar la sesión";
    const mensajes =
      adaptaciones.length > 0
        ? {
            exito,
            descripcionExito: `Se ${adaptaciones.length === 1 ? "generó 1 material personalizado" : `generaron ${adaptaciones.length} materiales personalizados`} para tu entidad.`,
            error,
          }
        : { exito, error };
    void programar({
      datos: datosDeLaSesion(contexto),
      adaptaciones: gestion === "lider" ? adaptaciones : [],
      usuario,
      gestion,
    }).then((exit) => avisarExit(exit, mensajes));
  };
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={2}
      etiquetaPasos={ETIQUETA_PASOS}
      tituloPaso="Contenido del catálogo"
      descripcionPaso={
        gestion === "lider"
          ? `Solo aparece el contenido que el equipo EHS habilitó para líderes. Hasta ${MAX_CONTENIDOS_SESION}, en el orden en que los marques.`
          : `Solo aparece contenido publicado. Hasta ${MAX_CONTENIDOS_SESION}, en el orden en que los marques.`
      }
      faltantes={faltantes}
      onElegirPaso={(indice) => irAPaso(enviar, indice)}
      puedeVolver
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <Button
          type="button"
          disabled={faltantes.length > 0 || AsyncResult.isWaiting(resultado)}
          aria-busy={AsyncResult.isWaiting(resultado)}
          onClick={publicar}
        >
          {AsyncResult.isWaiting(resultado) ? (
            <Spinner size="sm" />
          ) : (
            <CalendarPlus aria-hidden="true" className="size-4" />
          )}
          {AsyncResult.isWaiting(resultado)
            ? esperaAprobacion
              ? "Enviando…"
              : "Programando…"
            : esperaAprobacion
              ? "Enviar a aprobación"
              : "Programar y abrir inscripciones"}
        </Button>
      }
    >
      {esperaAprobacion ? (
        <Notice variant="hint" title="Necesita aprobación">
          Las sesiones presenciales se abren cuando un entrenador o administrador las aprueba.
        </Notice>
      ) : null}
      <p className="text-sm font-bold">
        {contexto.contenidoIds.length} de {MAX_CONTENIDOS_SESION} elegidos
      </p>
      {ejes
        .flatMap((eje) => eje.temas)
        .map((tema) => {
          const delTema = contenidos.filter((item) => item.clasificacion.tema === tema.codigo);
          if (delTema.length === 0) {
            return null;
          }
          return (
            <Collapsible key={tema.codigo} defaultOpen={tema.codigo === contexto.tema}>
              <CollapsibleTrigger>
                <span>
                  {tema.nombre} ({delTema.length})
                </span>
                <ChevronDown aria-hidden="true" />
              </CollapsibleTrigger>
              <CollapsibleContent className="grid gap-2">
                {delTema.map((contenido) => {
                  const marcado = contexto.contenidoIds.includes(contenido.id);
                  return (
                    <Choice
                      key={contenido.id}
                      type="checkbox"
                      checked={marcado}
                      disabled={!marcado && lleno}
                      onChange={() => enviar({ type: "contenido", id: contenido.id })}
                    >
                      {contenido.codigo} · {contenido.titulo} · {NOMBRE_TIPO[contenido.tipo]}
                    </Choice>
                  );
                })}
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      {gestion === "lider" ? (
        <PersonalizarMateriales contexto={contexto} contenidos={contenidos} enviar={enviar} />
      ) : null}
      {AsyncResult.isSuccess(resultado) && !AsyncResult.isWaiting(resultado) ? (
        <Notice
          variant="good"
          title={
            resultado.value.estado === "pendiente" ? "Enviada a aprobación" : "Sesión programada"
          }
          action={
            <Button type="button" variant="outline" onClick={() => enviar({ type: "reiniciar" })}>
              Programar otra
            </Button>
          }
        >
          «{resultado.value.titulo}»{" "}
          {resultado.value.estado === "pendiente"
            ? "abrirá la inscripción cuando la aprueben."
            : "ya está abierta para inscripciones."}{" "}
          <a
            className={buttonVariants({ variant: "link", size: "sm" })}
            href={enlace({ vista: "sesion-detalle", id: resultado.value.id })}
          >
            Ver la sesión
          </a>
        </Notice>
      ) : null}
    </MarcoAsistente>
  );
}

/** Schedules a session with the same wizard frame as the catalog's other registrations. */
export function NuevaSesion({
  usuario,
  gestion,
}: {
  readonly usuario: UsuarioPrueba;
  readonly gestion: Gestion;
}) {
  const [snapshot, enviar] = useMachine(nuevaSesionMachine);
  const ejes = useAtomValue(ejesAtom);
  const contenidos = useAtomValue(gestion === "lider" ? contenidosLiderAtom : publicadosAtom);
  const enlace = useEnlace();
  const lider = gestion === "lider";

  return (
    <div className="grid gap-6">
      <Titulo
        raiz="Inicio"
        migas={[
          { texto: "Sesiones", href: enlace({ vista: "sesiones" }) },
          { texto: lider ? "Crear sesión o curso" : "Programar sesión" },
        ]}
        descripcion={
          lider
            ? "Crea una sesión o un curso para los servidores de tu entidad, con contenido ya aprobado."
            : "Programa la sesión, elige su contenido y abre la inscripción."
        }
      >
        {lider ? "Crear sesión o curso" : "Nueva sesión"}
      </Titulo>
      <Resultado
        resultado={ejes}
        cargando={<EsqueletoFormulario etiqueta="Cargando formulario de sesión…" />}
      >
        {(listaEjes) => (
          <Resultado
            resultado={contenidos}
            cargando={<EsqueletoFormulario etiqueta="Cargando contenidos disponibles…" />}
          >
            {(lista) => (
              <>
                {snapshot.matches("modalidad") ? (
                  <PasoModalidad contexto={snapshot.context} enviar={enviar} lider={lider} />
                ) : null}
                {snapshot.matches("agenda") ? (
                  <PasoAgenda contexto={snapshot.context} ejes={listaEjes} enviar={enviar} />
                ) : null}
                {snapshot.matches("contenido") ? (
                  <PasoContenidos
                    contexto={snapshot.context}
                    ejes={listaEjes}
                    contenidos={lista}
                    usuario={usuario}
                    gestion={gestion}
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
