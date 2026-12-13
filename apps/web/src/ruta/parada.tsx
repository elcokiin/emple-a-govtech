import { useAtomValue } from "@effect/atom-react";
import { type Contenido, NOMBRE_NIVEL } from "@govtech/domain/catalogo";
import { Badge } from "@govtech/ui";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { CheckCircle2, Circle } from "lucide-react";
import { ejesAtom } from "../catalogo/atoms.ts";
import { NOMBRE_TIPO, Resultado } from "../catalogo/comunes.tsx";
import { paradaAtom } from "./atoms.ts";

/** Where each kind of content opens in the catalog, as the test caregiver. */
const enlaceContenido = (contenido: Contenido) => {
  const base = "/catalogo.html?usuario=cuidador&";
  switch (contenido.tipo) {
    case "protocolo":
      return `${base}vista=protocolo&codigo=${encodeURIComponent(contenido.codigo)}`;
    case "curso":
      return `${base}vista=curso&id=${contenido.id}`;
    case "caso":
    case "tarjeta":
      return `${base}vista=tema&tema=${contenido.clasificacion.tema}`;
    default:
      return `${base}vista=material&id=${contenido.id}`;
  }
};

const FECHA = new Intl.DateTimeFormat("es-CO", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "America/Bogota",
});

/** One stop: how far the caregiver is, the content to do and the sessions of the topic. */
export function ParadaVista({ tema, ciclo }: { tema: string; ciclo: string }) {
  const detalle = useAtomValue(paradaAtom(`${tema}|${ciclo}`));
  const ejes = useAtomValue(ejesAtom);
  return (
    <Resultado resultado={detalle}>
      {(valor) => {
        const { parada } = valor;
        const nombre = AsyncResult.isSuccess(ejes)
          ? (ejes.value.flatMap((eje) => eje.temas).find((item) => item.codigo === parada.tema)
              ?.nombre ?? parada.tema)
          : parada.tema;
        const porcentaje = Math.round(
          (Math.min(parada.actividades, parada.meta) / parada.meta) * 100,
        );
        return (
          <article className="grid gap-6">
            <header className="grid gap-2">
              <a className="text-sm font-bold underline underline-offset-4" href="?">
                ← Volver al mapa
              </a>
              <span className="text-sm font-bold text-muted-foreground first-letter:uppercase">
                {NOMBRE_NIVEL[parada.ciclo]}
              </span>
              <h1 className="text-3xl font-extrabold tracking-tight">{nombre}</h1>
              <div
                className="grid gap-1"
                aria-label={`Avance: ${parada.actividades} de ${parada.meta}`}
              >
                <div className="flex justify-between text-sm font-bold">
                  <span>
                    {parada.estado === "completada"
                      ? "¡Parada completada!"
                      : `${parada.actividades} de ${parada.meta} actividades`}
                  </span>
                  <span>{porcentaje} %</span>
                </div>
                <div className="h-3 rounded-full bg-sunken" aria-hidden>
                  <div
                    className="h-3 rounded-full bg-foreground"
                    style={{ width: `${porcentaje}%` }}
                  />
                </div>
              </div>
            </header>
            <section className="grid gap-3" aria-labelledby="que-hacer">
              <h2 id="que-hacer" className="text-xl font-extrabold">
                Qué puedes hacer aquí
              </h2>
              {valor.contenidos.length === 0 ? (
                <p className="text-muted-foreground">
                  Este tema todavía no tiene contenido en este ciclo. El equipo EHS lo está
                  preparando.
                </p>
              ) : (
                <ul className="grid gap-2">
                  {valor.contenidos.map(({ contenido, completado }) => (
                    <li key={contenido.id}>
                      <a
                        href={enlaceContenido(contenido)}
                        className="flex items-start gap-3 rounded-xl border border-border bg-card p-3 focus-ring"
                      >
                        {completado ? (
                          <CheckCircle2
                            aria-label="Hecho"
                            className="mt-0.5 size-5 shrink-0 text-good-foreground"
                          />
                        ) : (
                          <Circle
                            aria-label="Por hacer"
                            className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                          />
                        )}
                        <span className="grid gap-1">
                          <strong>{contenido.titulo}</strong>
                          <span className="flex flex-wrap gap-2 text-sm text-muted-foreground">
                            <Badge variant="secondary">{NOMBRE_TIPO[contenido.tipo]}</Badge>
                            {contenido.duracionMin} min
                          </span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {valor.sesiones.length === 0 ? null : (
              <section className="grid gap-3" aria-labelledby="sesiones-tema">
                <h2 id="sesiones-tema" className="text-xl font-extrabold">
                  Sesiones de este tema
                </h2>
                <ul className="grid gap-2">
                  {valor.sesiones.map((resumen) => {
                    const agenda = resumen.sesion.agenda;
                    return (
                      <li key={resumen.sesion.id}>
                        <a
                          href={`/catalogo.html?usuario=cuidador&vista=sesion&id=${resumen.sesion.id}`}
                          className="grid gap-1 rounded-xl border border-border bg-card p-3 focus-ring"
                        >
                          <strong>{resumen.sesion.titulo}</strong>
                          <span className="text-sm text-muted-foreground">
                            {agenda.modalidad === "virtual_asincronica"
                              ? `Autoestudio hasta el ${agenda.disponibleHasta}`
                              : FECHA.format(new Date(agenda.inicio))}
                            {resumen.miInscripcion === null ? "" : " · ya estás inscrito"}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
                <p className="text-sm text-muted-foreground">
                  Asistir a una sesión también suma en esta parada.
                </p>
              </section>
            )}
          </article>
        );
      }}
    </Resultado>
  );
}
