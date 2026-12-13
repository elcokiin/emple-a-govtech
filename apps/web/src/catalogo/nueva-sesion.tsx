import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  type Contenido,
  type EjeConTemas,
  MAX_CONTENIDOS_SESION,
  type Modalidad,
} from "@govtech/domain/catalogo";
import {
  Button,
  Choice,
  ChoiceGroup,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Field,
  FieldNote,
  Input,
  Label,
  Notice,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Textarea,
  buttonVariants,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { CalendarPlus, ChevronDown } from "lucide-react";
import { avisarExit } from "../avisos.ts";
import type { UsuarioPrueba } from "./api.ts";
import { BotonContinuar, MarcoAsistente } from "./asistente-forma.tsx";
import { ejesAtom, programarSesionAtom, publicadosAtom } from "./atoms.ts";
import { NOMBRE_TIPO, Resultado, Titulo } from "./comunes.tsx";
import { useEnlace } from "./navegacion.tsx";
import {
  type CampoSesion,
  type NuevaSesionContext,
  type NuevaSesionEvent,
  type PasoSesion,
  datosDeLaSesion,
  faltaEnAgenda,
  faltaEnContenidoSesion,
  faltaEnModalidad,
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

function PasoModalidad({ contexto, enviar }: { contexto: NuevaSesionContext; enviar: Enviar }) {
  const faltantes = faltaEnModalidad(contexto);
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={0}
      etiquetaPasos={ETIQUETA_PASOS}
      tituloPaso="¿Qué tipo de sesión es?"
      descripcionPaso="Son las tres modalidades de la matriz 2026."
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
      <ChoiceGroup legend="Modalidad">
        {MODALIDADES.map(({ modalidad, nota }) => (
          <Choice
            key={modalidad}
            name="modalidad"
            checked={contexto.modalidad === modalidad}
            onChange={() => enviar({ type: "modalidad", modalidad })}
          >
            <span className="grid py-1">
              <span>{NOMBRE_MODALIDAD[modalidad]}</span>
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

function PasoContenidos({
  contexto,
  ejes,
  contenidos,
  usuario,
  enviar,
}: {
  contexto: NuevaSesionContext;
  ejes: ReadonlyArray<EjeConTemas>;
  contenidos: ReadonlyArray<Contenido>;
  usuario: UsuarioPrueba;
  enviar: Enviar;
}) {
  const programar = useAtomSet(programarSesionAtom, { mode: "promiseExit" });
  const resultado = useAtomValue(programarSesionAtom);
  const enlace = useEnlace();
  const faltantes = faltaEnContenidoSesion(contexto);
  const lleno = contexto.contenidoIds.length >= MAX_CONTENIDOS_SESION;
  const publicar = () => {
    void programar({ datos: datosDeLaSesion(contexto), usuario }).then((exit) =>
      avisarExit(exit, { exito: "Sesión programada", error: "No se pudo programar la sesión" }),
    );
  };
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={2}
      etiquetaPasos={ETIQUETA_PASOS}
      tituloPaso="Contenido del catálogo"
      descripcionPaso={`Solo aparece contenido publicado. Hasta ${MAX_CONTENIDOS_SESION}, en el orden en que los marques.`}
      faltantes={faltantes}
      onElegirPaso={(indice) => irAPaso(enviar, indice)}
      puedeVolver
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <Button
          type="button"
          disabled={faltantes.length > 0 || AsyncResult.isWaiting(resultado)}
          onClick={publicar}
        >
          <CalendarPlus aria-hidden="true" className="size-4" />
          Programar y abrir inscripciones
        </Button>
      }
    >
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
      {AsyncResult.isSuccess(resultado) && !AsyncResult.isWaiting(resultado) ? (
        <Notice
          variant="good"
          title="Sesión programada"
          action={
            <Button type="button" variant="outline" onClick={() => enviar({ type: "reiniciar" })}>
              Programar otra
            </Button>
          }
        >
          «{resultado.value.titulo}» ya está abierta para inscripciones.{" "}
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
export function NuevaSesion({ usuario }: { readonly usuario: UsuarioPrueba }) {
  const [snapshot, enviar] = useMachine(nuevaSesionMachine);
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);
  const enlace = useEnlace();

  return (
    <div className="grid gap-6">
      <Titulo
        raiz="Inicio"
        migas={[
          { texto: "Sesiones", href: enlace({ vista: "sesiones" }) },
          { texto: "Programar sesión" },
        ]}
        descripcion="Programa la sesión, elige su contenido y abre la inscripción."
      >
        Nueva sesión
      </Titulo>
      <Resultado resultado={ejes}>
        {(listaEjes) => (
          <Resultado resultado={publicados}>
            {(contenidos) => (
              <>
                {snapshot.matches("modalidad") ? (
                  <PasoModalidad contexto={snapshot.context} enviar={enviar} />
                ) : null}
                {snapshot.matches("agenda") ? (
                  <PasoAgenda contexto={snapshot.context} ejes={listaEjes} enviar={enviar} />
                ) : null}
                {snapshot.matches("contenido") ? (
                  <PasoContenidos
                    contexto={snapshot.context}
                    ejes={listaEjes}
                    contenidos={contenidos}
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
