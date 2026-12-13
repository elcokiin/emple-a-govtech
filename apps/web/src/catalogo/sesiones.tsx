import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  type AdaptacionSesion,
  type AgendaSesion,
  type Inscripcion,
  type Modalidad,
  type SesionConCupo,
  type SesionDetalle,
  motivoSinAsistencia,
  motivoSinInscripcion,
} from "@govtech/domain/catalogo";
import { catalogoRoutes } from "@govtech/domain/routes";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Input,
  Label,
  Notice,
  SourceNote,
  buttonVariants,
  cn,
} from "@govtech/ui";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import {
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  Download,
  FileText,
  MapPin,
  Video,
} from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { avisarExit } from "../avisos.ts";
import { type UsuarioPrueba, urlCatalogo } from "./api.ts";
import {
  ahoraAtom,
  type Gestion,
  aprobacionAtom,
  asistenciaAtom,
  cancelarSesionAtom,
  inscripcionAtom,
  participantesAtom,
  resumenLiderAtom,
  sesionAtom,
  sesionesConsolaAtom,
  sesionesCuidadorAtom,
} from "./atoms.ts";
import { EtiquetasContenido, Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoDetalle, EsqueletoListaCompacta, EsqueletoTarjetas } from "./esqueletos.tsx";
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
  inscripcion: Pick<Inscripcion, "estado" | "posicionEspera">;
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
      {sesion.estado === "pendiente" ? <Badge variant="improve">Espera aprobación</Badge> : null}
      {sesion.estado === "rechazada" ? <Badge variant="destructive">No aprobada</Badge> : null}
      {sesion.entidad === null ? null : <Badge variant="outline">Solo su entidad</Badge>}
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

/** Approve or turn down a leader's in-person session, with a reason the leader sees. */
function DecisionAprobacion({ sesionId, usuario }: { sesionId: string; usuario: UsuarioPrueba }) {
  const decidir = useAtomSet(aprobacionAtom, { mode: "promiseExit" });
  const enviar = (aprobar: boolean, motivo: string) => {
    void decidir({ sesionId, aprobar, motivo, usuario }).then((exit) =>
      avisarExit(exit, {
        exito: aprobar ? "Sesión aprobada: ya tiene inscripción abierta" : "Sesión no aprobada",
        error: "No se pudo registrar la decisión",
      }),
    );
  };
  const rechazar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const motivo = leerMotivo(new FormData(evento.currentTarget).get("motivo"));
    if (Option.isSome(motivo)) {
      enviar(false, motivo.value);
    }
  };
  return (
    <div className="grid w-full gap-3">
      <Button type="button" onClick={() => enviar(true, "")}>
        Aprobar
      </Button>
      <form className="flex flex-wrap items-end gap-2" onSubmit={rechazar}>
        <div className="grid min-w-48 flex-1 gap-1.5">
          <Label htmlFor={`rechazo-${sesionId}`}>Motivo para no aprobarla</Label>
          <Input
            id={`rechazo-${sesionId}`}
            name="motivo"
            required
            placeholder="Por ejemplo: la sala no está disponible"
          />
        </div>
        <Button type="submit" variant="outline">
          No aprobar
        </Button>
      </form>
    </div>
  );
}

/** The EHS team's list: sessions waiting for approval, upcoming ones, then the rest. */
function SesionesDelEquipo({ usuario }: { usuario: UsuarioPrueba }) {
  const sesiones = useAtomValue(sesionesConsolaAtom(usuario));
  const ahora = useAtomValue(ahoraAtom);
  const enlace = useEnlace();
  return (
    <Resultado
      resultado={sesiones}
      cargando={<EsqueletoTarjetas cantidad={4} etiqueta="Cargando sesiones…" />}
    >
      {(lista) => {
        const vigente = (resumen: SesionConCupo) =>
          resumen.sesion.estado === "programada" && !yaTermino(resumen.sesion.agenda, ahora);
        const tarjeta = (resumen: SesionConCupo) => (
          <TarjetaSesion
            key={resumen.sesion.id}
            resumen={resumen}
            href={enlace({ vista: "sesion-detalle", id: resumen.sesion.id })}
          />
        );
        const pendientes = lista.filter((resumen) => resumen.sesion.estado === "pendiente");
        return (
          <div className="grid gap-10">
            {pendientes.length === 0 ? null : (
              <Grupo titulo="Esperan tu aprobación" vacio="No hay sesiones por aprobar.">
                {pendientes.map((resumen) => (
                  <TarjetaSesion
                    key={resumen.sesion.id}
                    resumen={resumen}
                    href={enlace({ vista: "sesion-detalle", id: resumen.sesion.id })}
                    pie={<DecisionAprobacion sesionId={resumen.sesion.id} usuario={usuario} />}
                  />
                ))}
              </Grupo>
            )}
            <Grupo titulo="Próximas y en curso" vacio="No hay sesiones programadas.">
              {lista.filter(vigente).map(tarjeta)}
            </Grupo>
            <Grupo titulo="Terminadas o canceladas" vacio="Todavía no hay sesiones pasadas.">
              {lista
                .filter((resumen) => !vigente(resumen) && resumen.sesion.estado !== "pendiente")
                .map(tarjeta)}
            </Grupo>
          </div>
        );
      }}
    </Resultado>
  );
}

/** Register or cancel; a full session offers the waiting list. */
function BotonInscripcion({ resumen }: { resumen: SesionConCupo }) {
  const cambiar = useAtomSet(inscripcionAtom, { mode: "promiseExit" });
  const ahora = useAtomValue(ahoraAtom);
  const mia = resumen.miInscripcion;
  const cerrada = motivoSinInscripcion(resumen.sesion, new Date(ahora));
  const inscribir = () => {
    void cambiar({ sesionId: resumen.sesion.id, accion: "inscripcion" }).then((exit) =>
      avisarExit(exit, {
        exito: resumen.cuposLibres === 0 ? "Quedaste en lista de espera" : "Quedaste inscrito",
        descripcionExito:
          resumen.cuposLibres === 0
            ? "Si alguien cancela, el cupo pasa a ti automáticamente."
            : "La ves en «Mis sesiones».",
        error: "No se pudo inscribir",
      }),
    );
  };
  const retirar = () => {
    void cambiar({ sesionId: resumen.sesion.id, accion: "cancelar-inscripcion" }).then((exit) =>
      avisarExit(exit, {
        exito: "Cancelaste tu inscripción",
        error: "No se pudo cancelar la inscripción",
      }),
    );
  };
  if (mia !== null && mia.estado !== "cancelado") {
    return (
      <>
        <EstadoInscripcion inscripcion={mia} modalidad={resumen.sesion.agenda.modalidad} />
        {cerrada === undefined && (mia.estado === "inscrito" || mia.estado === "en_espera") ? (
          <Button type="button" variant="outline" onClick={retirar}>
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
    <Button type="button" onClick={inscribir}>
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
      <Resultado
        resultado={sesiones}
        cargando={<EsqueletoTarjetas cantidad={4} etiqueta="Cargando sesiones…" />}
      >
        {(lista) => {
          const tarjeta = (resumen: SesionConCupo) => (
            <TarjetaSesion
              key={resumen.sesion.id}
              resumen={resumen}
              href={enlace({ vista: "sesion-detalle", id: resumen.sesion.id })}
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

/** The sessions of the leader's entity, in the order they were scheduled. */
function SesionesDelLider() {
  const resumen = useAtomValue(resumenLiderAtom);
  const enlace = useEnlace();
  return (
    <Resultado
      resultado={resumen}
      cargando={<EsqueletoTarjetas cantidad={4} etiqueta="Cargando sesiones de tu entidad…" />}
    >
      {(valor) => (
        <Grupo
          titulo={`Sesiones y cursos de ${valor.entidad.nombre}`}
          vacio="Todavía no has creado ninguna."
        >
          {valor.sesiones.map((item) => (
            <TarjetaSesion
              key={item.sesion.id}
              resumen={item}
              href={enlace({ vista: "sesion-detalle", id: item.sesion.id })}
            />
          ))}
        </Grupo>
      )}
    </Resultado>
  );
}

export type Audiencia = "cuidador" | "equipo" | "lider";

/** Sessions: the team and leaders schedule them; for a `servidor` it is the registration agenda. */
export function Sesiones({ usuario, audiencia }: { usuario: UsuarioPrueba; audiencia: Audiencia }) {
  const enlace = useEnlace();
  const cuidador = audiencia === "cuidador";
  return (
    <div className="grid gap-8">
      <Titulo
        raiz="Inicio"
        migas={[{ texto: "Sesiones" }]}
        descripcion={
          cuidador
            ? "Inscríbete en sesiones presenciales, en vivo o de autoestudio. Asistir suma a tu PIN."
            : audiencia === "lider"
              ? "Las sesiones y cursos que creaste para tu entidad. Las presenciales esperan la aprobación de un entrenador."
              : "Sesiones presenciales, virtuales en vivo y de autoestudio, con contenido del catálogo e inscripción abierta."
        }
        acciones={
          cuidador ? undefined : (
            <a
              href={enlace({ vista: "nueva-sesion" })}
              className={buttonVariants({ variant: "default" })}
            >
              <CalendarPlus aria-hidden="true" className="size-4" />
              {audiencia === "lider" ? "Crear sesión o curso" : "Programar sesión"}
            </a>
          )
        }
      >
        {cuidador ? "Sesiones para ti" : "Sesiones"}
      </Titulo>
      {audiencia === "cuidador" ? <AgendaDelCuidador /> : null}
      {audiencia === "equipo" ? <SesionesDelEquipo usuario={usuario} /> : null}
      {audiencia === "lider" ? <SesionesDelLider /> : null}
    </div>
  );
}

const leerMotivo = Schema.decodeUnknownOption(Schema.Trim.pipe(Schema.check(Schema.isNonEmpty())));

function Inscritos({
  detalle,
  usuario,
  gestion,
}: {
  detalle: SesionDetalle;
  usuario: UsuarioPrueba;
  gestion: Gestion;
}) {
  const sesion = detalle.resumen.sesion;
  const inscripciones = useAtomValue(participantesAtom(`${gestion}|${sesion.id}`));
  const marcarAsistencia = useAtomSet(asistenciaAtom, { mode: "promiseExit" });
  const ahora = useAtomValue(ahoraAtom);
  const sinAsistencia = motivoSinAsistencia(sesion, new Date(ahora));
  const marcar = (cuidadorId: string, asistio: boolean) => {
    void marcarAsistencia({ sesionId: sesion.id, cuidadorId, asistio, usuario, gestion }).then(
      (exit) =>
        avisarExit(exit, {
          exito: asistio ? "Marcado: asistió" : "Marcado: no asistió",
          error: "No se pudo marcar la asistencia",
        }),
    );
  };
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
      <Resultado
        resultado={inscripciones}
        cargando={<EsqueletoListaCompacta filas={4} etiqueta="Cargando personas inscritas…" />}
      >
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
                      <strong>{inscripcion.nombre}</strong>
                      <EstadoInscripcion
                        inscripcion={{ estado: inscripcion.estado, posicionEspera: null }}
                        modalidad={sesion.agenda.modalidad}
                      />
                    </span>
                    {sinAsistencia === undefined && conCupo ? (
                      <span className="flex gap-2">
                        <Button
                          variant={inscripcion.estado === "asistio" ? "default" : "outline"}
                          onClick={() => marcar(inscripcion.cuidadorId, true)}
                        >
                          Asistió
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => marcar(inscripcion.cuidadorId, false)}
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
        Aquí solo ves la participación en esta sesión. Los resultados de práctica de cada persona
        son privados.
      </p>
    </section>
  );
}

function CancelarSesion({
  detalle,
  usuario,
  gestion,
}: {
  detalle: SesionDetalle;
  usuario: UsuarioPrueba;
  gestion: Gestion;
}) {
  const sesion = detalle.resumen.sesion;
  const cancelar = useAtomSet(cancelarSesionAtom, { mode: "promiseExit" });
  const ahora = useAtomValue(ahoraAtom);
  if (
    sesion.estado === "cancelada" ||
    sesion.estado === "rechazada" ||
    (sesion.estado === "programada" && motivoSinInscripcion(sesion, new Date(ahora)) !== undefined)
  ) {
    return null;
  }
  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const motivo = leerMotivo(new FormData(evento.currentTarget).get("motivo"));
    if (Option.isSome(motivo)) {
      void cancelar({ sesionId: sesion.id, motivo: motivo.value, usuario, gestion }).then((exit) =>
        avisarExit(exit, { exito: "Sesión cancelada", error: "No se pudo cancelar la sesión" }),
      );
    }
  };
  return (
    <section className="grid gap-3" aria-labelledby="cancelar">
      <h2 id="cancelar" className="text-xl font-extrabold">
        Cancelar la sesión
      </h2>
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

function TarjetaAdaptacion({ adaptacion }: { readonly adaptacion: AdaptacionSesion }) {
  const urlArchivo = urlCatalogo(
    `${catalogoRoutes.adaptaciones}/${encodeURIComponent(adaptacion.id)}/archivo`,
  );
  const formato = adaptacion.formatoExportacion.toUpperCase();
  const unidadPaginas = adaptacion.formatoExportacion === "pptx" ? "diapositivas" : "páginas";
  return (
    <div className="grid gap-3 rounded-xl border-2 border-primary/30 bg-background p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="info">
          <FileText aria-hidden="true" className="mr-1 size-3.5" />
          Adaptado para {adaptacion.entidad} ({formato})
        </Badge>
        <Badge variant={adaptacion.origen === "ia" ? "good" : "secondary"}>
          {adaptacion.origen === "ia" ? "Asistido por IA" : "Adaptado por reglas"}
        </Badge>
        {adaptacion.paginas === null ? null : (
          <span className="text-xs text-muted-foreground">
            {adaptacion.paginas} {unidadPaginas}
          </span>
        )}
      </div>
      <strong className="text-base">{adaptacion.tituloAdaptado}</strong>
      <p className="text-sm text-muted-foreground">{adaptacion.resumenContextual}</p>
      <div className="flex flex-wrap gap-2">
        <a
          href={urlArchivo}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ size: "sm" })}
        >
          <Download aria-hidden="true" className="size-4" />
          {adaptacion.formatoExportacion === "pdf"
            ? "Abrir o descargar PDF adaptado"
            : "Descargar presentación PPTX adaptada"}
        </a>
      </div>
      {adaptacion.formatoExportacion === "pdf" ? (
        <Collapsible>
          <CollapsibleTrigger>
            <span>Ver PDF adaptado aquí</span>
            <ChevronDown aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-2">
            <iframe
              src={urlArchivo}
              title={adaptacion.tituloAdaptado}
              className="h-[65svh] w-full rounded-xl border border-border"
            />
          </CollapsibleContent>
        </Collapsible>
      ) : null}
      <Collapsible>
        <CollapsibleTrigger>
          <span>
            Ver ejemplos de la entidad ({adaptacion.ejemplosEntidad.length}) y guía estructurada
          </span>
          <ChevronDown aria-hidden="true" />
        </CollapsibleTrigger>
        <CollapsibleContent className="grid gap-4 pt-3 text-sm">
          {adaptacion.ejemplosEntidad.length > 0 ? (
            <div className="grid gap-2">
              <strong>Ejemplos en tu entidad</strong>
              {adaptacion.ejemplosEntidad.map((ejemplo, indice) => (
                <div
                  key={indice}
                  className="grid gap-1 rounded-lg border border-border bg-card p-3"
                >
                  <p>
                    <strong>Situación:</strong> {ejemplo.situacion}
                  </p>
                  <p className="text-muted-foreground">
                    <strong>Aplicación:</strong> {ejemplo.aplicacion}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
          {adaptacion.diapositivas.length > 0 ? (
            <div className="grid gap-2">
              <strong>Guion / secciones</strong>
              <ol className="grid gap-2">
                {adaptacion.diapositivas.map((diapositiva, indice) => (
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
          {adaptacion.notasPracticas.length > 0 ? (
            <div className="grid gap-1">
              <strong>Pautas prácticas</strong>
              <ul className="list-disc pl-5 text-muted-foreground">
                {adaptacion.notasPracticas.map((nota, indice) => (
                  <li key={indice}>{nota}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </CollapsibleContent>
      </Collapsible>
      <SourceNote>
        Fuente oficial sin modificaciones: {adaptacion.fuenteOficial}. El material original del
        catálogo sigue disponible en el enlace superior.
      </SourceNote>
    </div>
  );
}

function ContenidosDeLaSesion({
  detalle,
  cuidador,
}: {
  detalle: SesionDetalle;
  cuidador: boolean;
}) {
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
          const adaptacion = detalle.adaptaciones.find((item) => item.contenidoId === contenido.id);
          return (
            <li
              key={contenido.id}
              className="flex gap-3 rounded-xl border border-border bg-card p-3"
            >
              <span className="font-extrabold text-muted-foreground">{indice + 1}.</span>
              <span className="grid flex-1 gap-2">
                <a className="font-bold underline-offset-4 hover:underline focus-ring" href={href}>
                  {contenido.titulo}
                </a>
                <EtiquetasContenido contenido={contenido} />
                {adaptacion === undefined ? null : <TarjetaAdaptacion adaptacion={adaptacion} />}
                {cuidador && contenido.tipo === "caso" ? (
                  <a
                    href={enlace({ vista: "sesion", caso: contenido.id, modo: "chat" })}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Practicar este caso
                  </a>
                ) : null}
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
  audiencia,
}: {
  id: string;
  usuario: UsuarioPrueba;
  audiencia: Audiencia;
}) {
  const cuidador = audiencia === "cuidador";
  const gestion: Gestion = audiencia === "lider" ? "lider" : "consola";
  const detalle = useAtomValue(sesionAtom(`${cuidador ? "cuidador" : usuario}|${id}`));
  const enlace = useEnlace();
  return (
    <Resultado
      resultado={detalle}
      cargando={<EsqueletoDetalle etiqueta="Cargando detalle de la sesión…" />}
    >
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
              raiz="Inicio"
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
              {sesion.estado === "pendiente" ? (
                <Notice variant="hint" title="Espera aprobación">
                  Un entrenador o administrador debe aprobarla antes de abrir la inscripción.
                </Notice>
              ) : null}
              {sesion.motivoRechazo === null ? null : (
                <Notice variant="danger" title="No fue aprobada">
                  {sesion.motivoRechazo}
                </Notice>
              )}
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
            {cuidador && sesion.agenda.modalidad === "virtual_asincronica" ? (
              <p className="text-muted-foreground">
                Al completar todo el contenido dentro de las fechas, la sesión cuenta para tu PIN.
              </p>
            ) : null}
            <ContenidosDeLaSesion detalle={valor} cuidador={cuidador} />
            {cuidador ? null : (
              <>
                {audiencia === "equipo" && sesion.estado === "pendiente" ? (
                  <DecisionAprobacion sesionId={sesion.id} usuario={usuario} />
                ) : null}
                <Inscritos detalle={valor} usuario={usuario} gestion={gestion} />
                <CancelarSesion detalle={valor} usuario={usuario} gestion={gestion} />
              </>
            )}
          </article>
        );
      }}
    </Resultado>
  );
}
