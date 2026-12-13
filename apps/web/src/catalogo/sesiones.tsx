import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  type AgendaSesion,
  type Inscripcion,
  type Modalidad,
  type SesionConCupo,
  type SesionDetalle,
  motivoSinAsistencia,
  motivoSinInscripcion,
} from "@govtech/domain/catalogo";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Notice,
  cn,
} from "@govtech/ui";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Schema from "effect/Schema";
import { CalendarClock, MapPin, Video } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import type { UsuarioPrueba } from "./api.ts";
import {
  ahoraAtom,
  asistenciaAtom,
  cancelarSesionAtom,
  inscripcionAtom,
  inscripcionesAtom,
  sesionAtom,
  sesionesConsolaAtom,
  sesionesCuidadorAtom,
} from "./atoms.ts";
import { EtiquetasContenido, Resultado, Titulo, mensajeDe } from "./comunes.tsx";
import { NombreTema, useEnlace } from "./navegacion.tsx";

export const NOMBRE_MODALIDAD = {
  presencial: "Presencial",
  virtual_sincronica: "Virtual en vivo",
  virtual_asincronica: "Autoestudio virtual",
} satisfies { readonly [Clave in Modalidad]: string };

const fechaHora = new Intl.DateTimeFormat("es-CO", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Bogota",
});
const hora = new Intl.DateTimeFormat("es-CO", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Bogota",
});
const fechaCorta = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** When and where, in words: "martes 15 de diciembre, 9:00 a. m. a 11:00 a. m. · Sala 2". */
function Cuando({ agenda }: { agenda: AgendaSesion }) {
  if (agenda.modalidad === "virtual_asincronica") {
    return (
      <span className="flex items-start gap-2">
        <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0" />
        Disponible del {fechaCorta.format(new Date(agenda.disponibleDesde))} al{" "}
        {fechaCorta.format(new Date(agenda.disponibleHasta))}, a tu ritmo
      </span>
    );
  }
  return (
    <>
      <span className="flex items-start gap-2">
        <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0" />
        {fechaHora.format(new Date(agenda.inicio))} a {hora.format(new Date(agenda.fin))}
      </span>
      {agenda.modalidad === "presencial" ? (
        <span className="flex items-start gap-2">
          <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
          {agenda.lugar}
        </span>
      ) : (
        <span className="flex items-start gap-2">
          <Video aria-hidden className="mt-0.5 size-4 shrink-0" />
          En línea; el enlace aparece al inscribirte
        </span>
      )}
    </>
  );
}

function Cupos({ resumen }: { resumen: SesionConCupo }) {
  if (resumen.cuposLibres === null) {
    return <span>{resumen.inscritos} inscritos · sin límite de cupo</span>;
  }
  return (
    <span>
      {resumen.cuposLibres === 0 ? "Sin cupos" : `${resumen.cuposLibres} cupos libres`} ·{" "}
      {resumen.inscritos} inscritos
      {resumen.enEspera === 0 ? "" : ` · ${resumen.enEspera} en lista de espera`}
    </span>
  );
}

const ESTADO_INSCRIPCION = {
  inscrito: { texto: "Inscrito", variante: "good" },
  en_espera: { texto: "En lista de espera", variante: "improve" },
  cancelado: { texto: "Cancelada", variante: "secondary" },
  asistio: { texto: "Asistió", variante: "good" },
  no_asistio: { texto: "No asistió", variante: "secondary" },
} as const satisfies {
  readonly [Estado in Inscripcion["estado"]]: {
    readonly texto: string;
    readonly variante: "good" | "improve" | "secondary";
  };
};

/** "Inscrito", "En lista de espera (puesto 2)", "Completó" for self-study… */
function EstadoInscripcion({
  inscripcion,
  modalidad,
}: {
  inscripcion: Inscripcion;
  modalidad: Modalidad;
}) {
  const estado = ESTADO_INSCRIPCION[inscripcion.estado];
  const texto =
    inscripcion.estado === "asistio" && modalidad === "virtual_asincronica"
      ? "Completó"
      : inscripcion.posicionEspera === null
        ? estado.texto
        : `${estado.texto} (puesto ${inscripcion.posicionEspera})`;
  return <Badge variant={estado.variante}>{texto}</Badge>;
}

function EncabezadoSesion({ resumen }: { resumen: SesionConCupo }) {
  const { sesion } = resumen;
  return (
    <div className="flex flex-wrap gap-2">
      <Badge variant="info">{NOMBRE_MODALIDAD[sesion.agenda.modalidad]}</Badge>
      <Badge variant="secondary">
        <NombreTema codigo={sesion.tema} />
      </Badge>
      {sesion.estado === "cancelada" ? <Badge variant="destructive">Cancelada</Badge> : null}
    </div>
  );
}

const yaTermino = (agenda: AgendaSesion, ahora: number) =>
  agenda.modalidad === "virtual_asincronica"
    ? Date.parse(`${agenda.disponibleHasta}T23:59:59Z`) < ahora
    : Date.parse(agenda.fin) < ahora;

function TarjetaSesion({
  resumen,
  href,
  pie,
}: {
  resumen: SesionConCupo;
  href: string;
  pie?: ReactNode;
}) {
  return (
    <Card className={cn(resumen.sesion.estado === "cancelada" && "opacity-75")}>
      <CardHeader className="grid gap-3">
        <EncabezadoSesion resumen={resumen} />
        <CardTitle className="text-lg">
          <a className="underline-offset-4 hover:underline focus-ring" href={href}>
            {resumen.sesion.titulo}
          </a>
        </CardTitle>
        <CardDescription className="grid gap-1">
          <Cuando agenda={resumen.sesion.agenda} />
        </CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        <Cupos resumen={resumen} />
        {resumen.sesion.contenidoIds.length === 0
          ? null
          : ` · ${resumen.sesion.contenidoIds.length} contenidos del catálogo`}
      </CardContent>
      {pie === undefined ? null : <CardFooter className="flex flex-wrap gap-3">{pie}</CardFooter>}
    </Card>
  );
}

/** "Ver como" for sessions: the EHS team schedules, the caregiver registers. */
function VerSesionesComo({ cuidador }: { cuidador: boolean }) {
  const enlace = useEnlace();
  const opciones = [
    {
      texto: "Equipo EHS",
      href: enlace({ vista: "sesiones", usuario: "revisor" }),
      activo: !cuidador,
    },
    {
      texto: "Cuidador",
      href: enlace({ vista: "sesiones", usuario: "cuidador" }),
      activo: cuidador,
    },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Ver como">
      <span className="text-muted-foreground">Ver como:</span>
      {opciones.map((opcion) => (
        <a
          key={opcion.texto}
          href={opcion.href}
          aria-current={opcion.activo ? "page" : undefined}
          className={cn(
            "inline-flex min-h-10 items-center rounded-full px-4 font-bold focus-ring",
            opcion.activo
              ? "bg-foreground text-background"
              : "border-2 border-control bg-background",
          )}
        >
          {opcion.texto}
        </a>
      ))}
    </div>
  );
}

function Grupo({
  titulo,
  vacio,
  children,
}: {
  titulo: string;
  vacio: string;
  children: ReactNode[];
}) {
  return (
    <section className="grid gap-4">
      <h2 className="text-xl font-extrabold">
        {titulo} ({children.length})
      </h2>
      {children.length === 0 ? (
        <p className="text-muted-foreground">{vacio}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">{children}</div>
      )}
    </section>
  );
}

/** The EHS team's list: upcoming sessions first, then past or cancelled ones. */
function SesionesDelEquipo({ usuario }: { usuario: UsuarioPrueba }) {
  const sesiones = useAtomValue(sesionesConsolaAtom(usuario));
  const ahora = useAtomValue(ahoraAtom);
  const enlace = useEnlace();
  return (
    <Resultado resultado={sesiones}>
      {(lista) => {
        const vigente = (resumen: SesionConCupo) =>
          resumen.sesion.estado === "programada" && !yaTermino(resumen.sesion.agenda, ahora);
        const tarjeta = (resumen: SesionConCupo) => (
          <TarjetaSesion
            key={resumen.sesion.id}
            resumen={resumen}
            href={enlace({ vista: "sesion", id: resumen.sesion.id })}
          />
        );
        return (
          <div className="grid gap-10">
            <Grupo titulo="Próximas y en curso" vacio="No hay sesiones programadas.">
              {lista.filter(vigente).map(tarjeta)}
            </Grupo>
            <Grupo titulo="Terminadas o canceladas" vacio="Todavía no hay sesiones pasadas.">
              {lista.filter((resumen) => !vigente(resumen)).map(tarjeta)}
            </Grupo>
          </div>
        );
      }}
    </Resultado>
  );
}

const TITULO_CAMBIO = {
  inscrito: () => "Quedaste inscrito",
  en_espera: (puesto: number) => `Quedaste en lista de espera, puesto ${puesto}`,
  asistio: () => "Ya completaste este autoestudio",
  no_asistio: () => "Tu inscripción se actualizó",
  cancelado: () => "Cancelaste tu inscripción",
} satisfies { readonly [Estado in Inscripcion["estado"]]: (puesto: number) => string };

function UltimoCambio() {
  const resultado = useAtomValue(inscripcionAtom);
  return AsyncResult.match(resultado, {
    onInitial: () => null,
    onFailure: ({ cause }) => (
      <Notice variant="danger" title="No se pudo completar">
        {mensajeDe(cause)}
      </Notice>
    ),
    onSuccess: ({ value }) => (
      <Notice
        variant={value.estado === "en_espera" ? "hint" : "good"}
        title={TITULO_CAMBIO[value.estado](value.posicionEspera ?? 0)}
      >
        {value.estado === "en_espera"
          ? "Si alguien cancela, el cupo pasa a ti automáticamente."
          : "Puedes ver tus sesiones en esta misma página."}
      </Notice>
    ),
  });
}

/** Register or cancel; a full session offers the waiting list. */
function BotonInscripcion({ resumen }: { resumen: SesionConCupo }) {
  const cambiar = useAtomSet(inscripcionAtom);
  const ahora = useAtomValue(ahoraAtom);
  const mia = resumen.miInscripcion;
  const cerrada = motivoSinInscripcion(resumen.sesion, new Date(ahora));
  if (mia !== null && mia.estado !== "cancelado") {
    return (
      <>
        <EstadoInscripcion inscripcion={mia} modalidad={resumen.sesion.agenda.modalidad} />
        {cerrada === undefined && (mia.estado === "inscrito" || mia.estado === "en_espera") ? (
          <Button
            variant="outline"
            onClick={() => cambiar({ sesionId: resumen.sesion.id, accion: "cancelar-inscripcion" })}
          >
            Cancelar mi inscripción
          </Button>
        ) : null}
      </>
    );
  }
  if (cerrada !== undefined) {
    return <span className="text-sm text-muted-foreground">{cerrada}</span>;
  }
  return (
    <Button onClick={() => cambiar({ sesionId: resumen.sesion.id, accion: "inscripcion" })}>
      {resumen.cuposLibres === 0 ? "Entrar a la lista de espera" : "Inscribirme"}
    </Button>
  );
}

/** What the caregiver sees: open sessions to register in, and their own. */
function AgendaDelCuidador() {
  const sesiones = useAtomValue(sesionesCuidadorAtom);
  const enlace = useEnlace();
  return (
    <div className="grid gap-6">
      <UltimoCambio />
      <Resultado resultado={sesiones}>
        {(lista) => {
          const tarjeta = (resumen: SesionConCupo) => (
            <TarjetaSesion
              key={resumen.sesion.id}
              resumen={resumen}
              href={enlace({ vista: "sesion", id: resumen.sesion.id })}
              pie={<BotonInscripcion resumen={resumen} />}
            />
          );
          const mias = lista.filter(
            (resumen) =>
              resumen.miInscripcion !== null && resumen.miInscripcion.estado !== "cancelado",
          );
          const abiertas = lista.filter((resumen) => !mias.includes(resumen));
          return (
            <div className="grid gap-10">
              <Grupo titulo="Mis sesiones" vacio="Todavía no te has inscrito en ninguna sesión.">
                {mias.map(tarjeta)}
              </Grupo>
              <Grupo titulo="Abiertas para inscribirse" vacio="No hay sesiones abiertas por ahora.">
                {abiertas.map(tarjeta)}
              </Grupo>
            </div>
          );
        }}
      </Resultado>
    </div>
  );
}

/** Sessions: the EHS team schedules them; as a caregiver, the same page is the registration agenda. */
export function Sesiones({ usuario, cuidador }: { usuario: UsuarioPrueba; cuidador: boolean }) {
  const enlace = useEnlace();
  return (
    <div className="grid gap-8">
      <Titulo
        migas={[{ texto: "Sesiones" }]}
        descripcion={
          cuidador
            ? "Inscríbete en sesiones presenciales, en vivo o de autoestudio. Asistir suma a tu PIN."
            : "Sesiones presenciales, virtuales en vivo y de autoestudio, con contenido del catálogo e inscripción abierta."
        }
        acciones={
          <>
            <VerSesionesComo cuidador={cuidador} />
            {cuidador ? null : (
              <a
                href={enlace({ vista: "nueva-sesion" })}
                className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 font-bold text-primary-foreground hover:bg-primary-hover focus-ring"
              >
                Programar sesión
              </a>
            )}
          </>
        }
      >
        {cuidador ? "Sesiones para ti" : "Sesiones"}
      </Titulo>
      {cuidador ? <AgendaDelCuidador /> : <SesionesDelEquipo usuario={usuario} />}
    </div>
  );
}

const leerMotivo = Schema.decodeUnknownOption(Schema.Trim.pipe(Schema.check(Schema.isNonEmpty())));

const CUIDADOR_PRUEBA = "c0de0000-0000-4000-8000-00000000c001";

/** Only the id is stored; until the profile of E01 exists, show a short label instead of a name. */
const etiquetaCuidador = (id: string) =>
  id === CUIDADOR_PRUEBA ? "Cuidador de prueba" : `Cuidador ${id.slice(-4)}`;

function Inscritos({ detalle, usuario }: { detalle: SesionDetalle; usuario: UsuarioPrueba }) {
  const sesion = detalle.resumen.sesion;
  const inscripciones = useAtomValue(inscripcionesAtom(`${usuario}|${sesion.id}`));
  const marcar = useAtomSet(asistenciaAtom);
  const ultima = useAtomValue(asistenciaAtom);
  const ahora = useAtomValue(ahoraAtom);
  const sinAsistencia = motivoSinAsistencia(sesion, new Date(ahora));
  return (
    <section className="grid gap-4" aria-labelledby="inscritos">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="inscritos" className="text-xl font-extrabold">
          Inscritos
        </h2>
        <span className="text-sm text-muted-foreground">
          {sinAsistencia ?? "Marca quién asistió: cuenta como sesión para su PIN."}
        </span>
      </div>
      {AsyncResult.isFailure(ultima) ? (
        <Notice variant="danger" title="No se pudo marcar la asistencia">
          {mensajeDe(ultima.cause)}
        </Notice>
      ) : null}
      <Resultado resultado={inscripciones}>
        {(lista) =>
          lista.length === 0 ? (
            <p className="text-muted-foreground">Nadie se ha inscrito todavía.</p>
          ) : (
            <ul className="grid gap-2">
              {lista.map((inscripcion) => {
                const conCupo =
                  inscripcion.estado === "inscrito" ||
                  inscripcion.estado === "asistio" ||
                  inscripcion.estado === "no_asistio";
                return (
                  <li
                    key={inscripcion.cuidadorId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
                  >
                    <span className="flex flex-wrap items-center gap-3">
                      <strong>{etiquetaCuidador(inscripcion.cuidadorId)}</strong>
                      <EstadoInscripcion
                        inscripcion={inscripcion}
                        modalidad={sesion.agenda.modalidad}
                      />
                    </span>
                    {sinAsistencia === undefined && conCupo ? (
                      <span className="flex gap-2">
                        <Button
                          variant={inscripcion.estado === "asistio" ? "default" : "outline"}
                          onClick={() =>
                            marcar({
                              sesionId: sesion.id,
                              cuidadorId: inscripcion.cuidadorId,
                              asistio: true,
                              usuario,
                            })
                          }
                        >
                          Asistió
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() =>
                            marcar({
                              sesionId: sesion.id,
                              cuidadorId: inscripcion.cuidadorId,
                              asistio: false,
                              usuario,
                            })
                          }
                        >
                          No asistió
                        </Button>
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )
        }
      </Resultado>
      <p className="text-sm text-muted-foreground">
        Solo se guarda el identificador de cada persona; el nombre vendrá de su perfil.
      </p>
    </section>
  );
}

function CancelarSesion({ detalle, usuario }: { detalle: SesionDetalle; usuario: UsuarioPrueba }) {
  const sesion = detalle.resumen.sesion;
  const cancelar = useAtomSet(cancelarSesionAtom);
  const resultado = useAtomValue(cancelarSesionAtom);
  const ahora = useAtomValue(ahoraAtom);
  if (
    sesion.estado === "cancelada" ||
    motivoSinInscripcion(sesion, new Date(ahora)) !== undefined
  ) {
    return null;
  }
  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const motivo = leerMotivo(new FormData(evento.currentTarget).get("motivo"));
    if (Option.isSome(motivo)) {
      cancelar({ sesionId: sesion.id, motivo: motivo.value, usuario });
    }
  };
  return (
    <section className="grid gap-3" aria-labelledby="cancelar">
      <h2 id="cancelar" className="text-xl font-extrabold">
        Cancelar la sesión
      </h2>
      {AsyncResult.isFailure(resultado) ? (
        <Notice variant="danger" title="No se pudo cancelar">
          {mensajeDe(resultado.cause)}
        </Notice>
      ) : null}
      <form className="flex flex-wrap items-end gap-2" onSubmit={enviar}>
        <div className="grid min-w-64 flex-1 gap-1.5">
          <Label htmlFor="motivo-cancelacion">Motivo (lo verán las personas inscritas)</Label>
          <Input
            id="motivo-cancelacion"
            name="motivo"
            required
            placeholder="Por ejemplo: no hay sala"
          />
        </div>
        <Button type="submit" variant="outline">
          Cancelar sesión
        </Button>
      </form>
    </section>
  );
}

function ContenidosDeLaSesion({ detalle }: { detalle: SesionDetalle }) {
  const enlace = useEnlace();
  if (detalle.contenidos.length === 0) {
    return null;
  }
  return (
    <section className="grid gap-3" aria-labelledby="contenido">
      <h2 id="contenido" className="text-xl font-extrabold">
        Contenido de la sesión
      </h2>
      <ol className="grid gap-3">
        {detalle.contenidos.map((contenido, indice) => {
          const href =
            contenido.tipo === "protocolo"
              ? enlace({ vista: "protocolo", codigo: contenido.codigo })
              : contenido.tipo === "curso"
                ? enlace({ vista: "curso", id: contenido.id })
                : contenido.tipo === "caso" || contenido.tipo === "tarjeta"
                  ? enlace({ vista: "tema", tema: contenido.clasificacion.tema })
                  : enlace({ vista: "material", id: contenido.id });
          return (
            <li
              key={contenido.id}
              className="flex gap-3 rounded-xl border border-border bg-card p-3"
            >
              <span className="font-extrabold text-muted-foreground">{indice + 1}.</span>
              <span className="grid gap-2">
                <a className="font-bold underline-offset-4 hover:underline focus-ring" href={href}>
                  {contenido.titulo}
                </a>
                <EtiquetasContenido contenido={contenido} />
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** One session: details and content; the team also sees registrations, attendance and cancel. */
export function SesionVista({
  id,
  usuario,
  cuidador,
}: {
  id: string;
  usuario: UsuarioPrueba;
  cuidador: boolean;
}) {
  const detalle = useAtomValue(sesionAtom(`${cuidador ? "cuidador" : usuario}|${id}`));
  const enlace = useEnlace();
  return (
    <Resultado resultado={detalle}>
      {(valor) => {
        const { resumen } = valor;
        const { sesion } = resumen;
        const inscrito =
          resumen.miInscripcion !== null &&
          (resumen.miInscripcion.estado === "inscrito" ||
            resumen.miInscripcion.estado === "asistio");
        return (
          <article className="grid gap-8">
            <Titulo
              migas={[
                { texto: "Sesiones", href: enlace({ vista: "sesiones" }) },
                { texto: sesion.titulo },
              ]}
              descripcion={sesion.descripcion === "" ? undefined : sesion.descripcion}
            >
              {sesion.titulo}
            </Titulo>
            <div className="grid gap-3 rounded-2xl border border-border bg-card p-5">
              <EncabezadoSesion resumen={resumen} />
              <div className="grid gap-1.5">
                <Cuando agenda={sesion.agenda} />
              </div>
              {sesion.agenda.modalidad === "virtual_sincronica" && (inscrito || !cuidador) ? (
                <a
                  className="font-bold text-info-foreground underline underline-offset-4"
                  href={sesion.agenda.enlace}
                  rel="noreferrer"
                  target="_blank"
                >
                  Entrar a la sesión en línea
                </a>
              ) : null}
              <p className="text-sm text-muted-foreground">
                <Cupos resumen={resumen} />
                {resumen.asistieron === 0 ? "" : ` · ${resumen.asistieron} asistieron`}
              </p>
              {sesion.motivoCancelacion === null ? null : (
                <Notice variant="danger" title="Sesión cancelada">
                  {sesion.motivoCancelacion}
                </Notice>
              )}
              {cuidador ? (
                <div className="flex flex-wrap items-center gap-3">
                  <BotonInscripcion resumen={resumen} />
                </div>
              ) : null}
            </div>
            {cuidador ? <UltimoCambio /> : null}
            {cuidador && sesion.agenda.modalidad === "virtual_asincronica" ? (
              <p className="text-muted-foreground">
                Al completar todo el contenido dentro de las fechas, la sesión cuenta para tu PIN.
              </p>
            ) : null}
            <ContenidosDeLaSesion detalle={valor} />
            {cuidador ? null : (
              <>
                <Inscritos detalle={valor} usuario={usuario} />
                <CancelarSesion detalle={valor} usuario={usuario} />
              </>
            )}
          </article>
        );
      }}
    </Resultado>
  );
}
