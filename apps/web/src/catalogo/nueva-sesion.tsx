import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  type Contenido,
  type EjeConTemas,
  MAX_CONTENIDOS_SESION,
  type Modalidad,
} from "@govtech/domain/catalogo";
import {
  Button,
  Checkbox,
  Field,
  FieldNote,
  Input,
  Label,
  NativeSelect,
  NativeSelectOption,
  Notice,
  Textarea,
} from "@govtech/ui";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Schema from "effect/Schema";
import { CalendarClock, MapPin, MonitorPlay } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { FormEvent } from "react";
import type { UsuarioPrueba } from "./api.ts";
import { ejesAtom, programarSesionAtom, publicadosAtom } from "./atoms.ts";
import { NOMBRE_TIPO, Resultado, Titulo, mensajeDe } from "./comunes.tsx";
import { useEnlace } from "./navegacion.tsx";
import { NOMBRE_MODALIDAD } from "./sesiones.tsx";

const MODALIDADES: ReadonlyArray<{
  readonly modalidad: Modalidad;
  readonly icono: LucideIcon;
  readonly descripcion: string;
}> = [
  {
    modalidad: "presencial",
    icono: MapPin,
    descripcion: "Fecha, hora y lugar, con un número de cupos y lista de espera.",
  },
  {
    modalidad: "virtual_sincronica",
    icono: MonitorPlay,
    descripcion: "En vivo por Teams u otra plataforma: fecha, hora, enlace y cupos.",
  },
  {
    modalidad: "virtual_asincronica",
    icono: CalendarClock,
    descripcion: "Autoestudio: contenido del catálogo para hacer a su ritmo entre dos fechas.",
  },
];

const esModalidad = (valor: string): valor is Modalidad =>
  MODALIDADES.some((opcion) => opcion.modalidad === valor);

/** A text field's value; a file (never expected here) reads as empty. */
const leerTexto = Schema.decodeUnknownOption(Schema.String);
const textoDe = (valor: FormDataEntryValue | null) =>
  Option.getOrElse(leerTexto(valor), () => "").trim();

/** A date and a time typed in Bogotá, as an instant in UTC. Invalid input stays invalid. */
const instante = (fecha: FormDataEntryValue | null, hora: FormDataEntryValue | null) => {
  const valor = new Date(`${textoDe(fecha)}T${textoDe(hora)}:00-05:00`);
  return Number.isNaN(valor.getTime()) ? "" : valor.toISOString();
};

/** Reads the form into the wire shape of `DatosSesion`; the atom validates it with the contract. */
const leerFormulario = (formulario: HTMLFormElement, modalidad: Modalidad) => {
  const datos = new FormData(formulario);
  const texto = (nombre: string) => textoDe(datos.get(nombre));
  const agenda =
    modalidad === "virtual_asincronica"
      ? { modalidad, disponibleDesde: texto("desde"), disponibleHasta: texto("hasta") }
      : {
          modalidad,
          inicio: instante(datos.get("fecha"), datos.get("horaInicio")),
          fin: instante(datos.get("fecha"), datos.get("horaFin")),
          cupo: Number(texto("cupo")),
          ...(modalidad === "presencial" ? { lugar: texto("lugar") } : { enlace: texto("enlace") }),
        };
  return {
    titulo: texto("titulo"),
    descripcion: texto("descripcion"),
    tema: texto("tema"),
    agenda,
    contenidoIds: datos.getAll("contenido").map(textoDe),
  };
};

function ElegirModalidad() {
  const enlace = useEnlace();
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {MODALIDADES.map(({ modalidad, icono: Icono, descripcion }) => (
        <li key={modalidad}>
          <a
            href={enlace({ vista: "nueva-sesion", modalidad })}
            className="grid h-full content-start gap-3 rounded-2xl border border-border bg-card p-5 text-card-foreground transition-colors hover:border-control focus-ring"
          >
            <span className="grid size-12 place-items-center rounded-xl bg-foreground text-background">
              <Icono aria-hidden className="size-6" />
            </span>
            <strong className="text-xl font-extrabold">{NOMBRE_MODALIDAD[modalidad]}</strong>
            <span className="text-muted-foreground">{descripcion}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Campo({
  id,
  etiqueta,
  nota,
  children,
}: {
  id: string;
  etiqueta: string;
  nota?: string;
  children: React.ReactNode;
}) {
  return (
    <Field>
      <Label htmlFor={id}>{etiqueta}</Label>
      {children}
      {nota === undefined ? null : <FieldNote>{nota}</FieldNote>}
    </Field>
  );
}

function CuandoYDonde({ modalidad }: { modalidad: Modalidad }) {
  if (modalidad === "virtual_asincronica") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="desde" etiqueta="Disponible desde">
          <Input id="desde" name="desde" type="date" required />
        </Campo>
        <Campo
          id="hasta"
          etiqueta="Disponible hasta"
          nota="Completarlo dentro de estas fechas suma al PIN."
        >
          <Input id="hasta" name="hasta" type="date" required />
        </Campo>
      </div>
    );
  }
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo id="fecha" etiqueta="Fecha">
          <Input id="fecha" name="fecha" type="date" required />
        </Campo>
        <Campo id="horaInicio" etiqueta="Hora de inicio" nota="Hora de Bogotá">
          <Input id="horaInicio" name="horaInicio" type="time" required />
        </Campo>
        <Campo id="horaFin" etiqueta="Hora de fin">
          <Input id="horaFin" name="horaFin" type="time" required />
        </Campo>
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
        {modalidad === "presencial" ? (
          <Campo id="lugar" etiqueta="Lugar" nota="Sede y sala">
            <Input
              id="lugar"
              name="lugar"
              required
              placeholder="SuperCADE Américas, sala de capacitación 2"
            />
          </Campo>
        ) : (
          <Campo id="enlace" etiqueta="Enlace de la sesión" nota="Empieza por https://">
            <Input id="enlace" name="enlace" type="url" required placeholder="https://" />
          </Campo>
        )}
        <Campo id="cupo" etiqueta="Cupos" nota="Al llenarse, hay lista de espera">
          <Input id="cupo" name="cupo" type="number" min={1} required placeholder="20" />
        </Campo>
      </div>
    </>
  );
}

function ElegirContenidos({
  ejes,
  contenidos,
  obligatorio,
}: {
  ejes: ReadonlyArray<EjeConTemas>;
  contenidos: ReadonlyArray<Contenido>;
  obligatorio: boolean;
}) {
  const temas = ejes.flatMap((eje) => eje.temas);
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 font-extrabold">
        Contenido del catálogo {obligatorio ? "(al menos uno)" : "(opcional)"}
      </legend>
      <p className="text-sm text-muted-foreground">
        Hasta {MAX_CONTENIDOS_SESION}, en el orden de la lista. Solo aparece contenido publicado.
      </p>
      {temas.map((tema) => {
        const delTema = contenidos.filter((item) => item.clasificacion.tema === tema.codigo);
        if (delTema.length === 0) {
          return null;
        }
        return (
          <details key={tema.codigo} className="rounded-xl border border-border bg-card p-3">
            <summary className="cursor-pointer font-bold">
              {tema.nombre} ({delTema.length})
            </summary>
            <ul className="mt-3 grid gap-2">
              {delTema.map((contenido) => (
                <li key={contenido.id} className="flex items-start gap-3">
                  <Checkbox
                    id={`contenido-${contenido.id}`}
                    name="contenido"
                    value={contenido.id}
                  />
                  <Label htmlFor={`contenido-${contenido.id}`} className="font-normal">
                    <span className="font-bold">{contenido.codigo}</span> · {contenido.titulo} ·{" "}
                    <span className="text-muted-foreground">{NOMBRE_TIPO[contenido.tipo]}</span>
                  </Label>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </fieldset>
  );
}

function UltimaProgramacion() {
  const resultado = useAtomValue(programarSesionAtom);
  const enlace = useEnlace();
  return AsyncResult.match(resultado, {
    onInitial: () => null,
    onFailure: ({ cause }) => (
      <Notice variant="danger" title="No se pudo programar">
        {mensajeDe(cause)}
      </Notice>
    ),
    onSuccess: ({ value }) => (
      <Notice variant="good" title="Sesión programada">
        «{value.titulo}» ya está abierta para inscripciones.{" "}
        <a
          className="font-bold underline underline-offset-4"
          href={enlace({ vista: "sesion", id: value.id })}
        >
          Ver la sesión
        </a>
      </Notice>
    ),
  });
}

function Formulario({ modalidad, usuario }: { modalidad: Modalidad; usuario: UsuarioPrueba }) {
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);
  const programar = useAtomSet(programarSesionAtom);
  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    programar({ datos: leerFormulario(evento.currentTarget, modalidad), usuario });
  };
  return (
    <Resultado resultado={ejes}>
      {(listaEjes) => (
        <Resultado resultado={publicados}>
          {(contenidos) => (
            <form className="grid max-w-3xl gap-6" onSubmit={enviar}>
              <Campo id="titulo" etiqueta="Título">
                <Input
                  id="titulo"
                  name="titulo"
                  required
                  placeholder="Taller: atender a una persona alterada"
                />
              </Campo>
              <Campo
                id="descripcion"
                etiqueta="Qué se va a trabajar"
                nota="Opcional. En lenguaje claro."
              >
                <Textarea
                  id="descripcion"
                  name="descripcion"
                  rows={3}
                  placeholder="Práctica en parejas con el protocolo P-2.7 y un caso real"
                />
              </Campo>
              <Campo id="tema" etiqueta="Tema de la matriz 2026">
                <NativeSelect id="tema" name="tema" required defaultValue="">
                  <NativeSelectOption value="" disabled>
                    Elige un tema
                  </NativeSelectOption>
                  {listaEjes.map((eje) => (
                    <optgroup key={eje.codigo} label={eje.nombre}>
                      {eje.temas.map((tema) => (
                        <NativeSelectOption key={tema.codigo} value={tema.codigo}>
                          {tema.nombre}
                        </NativeSelectOption>
                      ))}
                    </optgroup>
                  ))}
                </NativeSelect>
              </Campo>
              <CuandoYDonde modalidad={modalidad} />
              <ElegirContenidos
                ejes={listaEjes}
                contenidos={contenidos}
                obligatorio={modalidad === "virtual_asincronica"}
              />
              <UltimaProgramacion />
              <div>
                <Button type="submit">Programar y abrir inscripciones</Button>
              </div>
            </form>
          )}
        </Resultado>
      )}
    </Resultado>
  );
}

/** Schedules a session: first the modality, then its fields and the catalog content. */
export function NuevaSesion({ usuario, modalidad }: { usuario: UsuarioPrueba; modalidad: string }) {
  const enlace = useEnlace();
  const elegida = esModalidad(modalidad) ? modalidad : null;
  return (
    <div className="grid gap-8">
      <Titulo
        migas={[
          { texto: "Sesiones", href: enlace({ vista: "sesiones" }) },
          elegida === null
            ? { texto: "Programar sesión" }
            : { texto: "Programar sesión", href: enlace({ vista: "nueva-sesion" }) },
          ...(elegida === null ? [] : [{ texto: NOMBRE_MODALIDAD[elegida] }]),
        ]}
      >
        {elegida === null
          ? "¿Qué tipo de sesión vas a programar?"
          : `Nueva sesión: ${NOMBRE_MODALIDAD[elegida].toLowerCase()}`}
      </Titulo>
      {elegida === null ? (
        <ElegirModalidad />
      ) : (
        <Formulario modalidad={elegida} usuario={usuario} />
      )}
    </div>
  );
}
