import { useAtomValue } from "@effect/atom-react";
import { MINIMO_PARA_TOTALES, type ResumenCatarsis } from "@govtech/domain/catalogo";
import { Badge, Notice } from "@govtech/ui";
import type { UsuarioPrueba } from "./api.ts";
import { catarsisConsolaAtom } from "./atoms.ts";
import { Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoPanel } from "./esqueletos.tsx";
import { NombreTema } from "./navegacion.tsx";
import { PanelSentimientos } from "./sentimientos-panel.tsx";

const NOMBRE_SENSACION = {
  bien: "Bien",
  regular: "Regular",
  cargado: "Cargado",
  necesito_hablar: "Necesita hablar con alguien",
} as const;

const FECHA = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "long",
  timeZone: "America/Bogota",
});

function Sensaciones({ resumen }: { resumen: ResumenCatarsis }) {
  const sensaciones = resumen.sensaciones;
  return (
    <section
      aria-labelledby="sensaciones"
      className="grid gap-3 rounded-2xl border border-border bg-card p-5 text-card-foreground"
    >
      <h2 id="sensaciones" className="text-xl font-extrabold">
        Cómo se han sentido
      </h2>
      {sensaciones === null ? (
        <p className="text-muted-foreground">
          Hay {resumen.totalSensaciones} respuestas. Los totales aparecen desde{" "}
          {MINIMO_PARA_TOTALES}, para que nadie pueda ser identificado.
        </p>
      ) : (
        <ul className="grid gap-3">
          {(["bien", "regular", "cargado", "necesito_hablar"] as const).map((sensacion) => {
            const cantidad =
              sensaciones.find((fila) => fila.sensacion === sensacion)?.cantidad ?? 0;
            const porcentaje = Math.round((cantidad / resumen.totalSensaciones) * 100);
            return (
              <li
                key={sensacion}
                className="grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)_4rem] items-center gap-3 text-sm"
              >
                <span>{NOMBRE_SENSACION[sensacion]}</span>
                <span className="h-4 rounded-md bg-sunken" aria-hidden>
                  <span
                    className="block h-4 rounded-md bg-foreground"
                    style={{ width: `${porcentaje}%` }}
                  />
                </span>
                <strong className="text-right">
                  {cantidad} ({porcentaje} %)
                </strong>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">
        De {resumen.totalSensaciones} respuestas. Los comentarios de esta pregunta son solo para
        quien los escribe.
      </p>
    </section>
  );
}

/** Catarsis for the EHS team: totals of feelings, voice catharsis sentiments, and anonymous texts. */
export function CatarsisConsola({ usuario }: { usuario: UsuarioPrueba }) {
  const resumen = useAtomValue(catarsisConsolaAtom(usuario));
  return (
    <div className="grid gap-8">
      <Titulo
        raiz="Inicio"
        migas={[{ texto: "Catarsis" }]}
        descripcion="Registros anónimos de catarsis desde la ruta y catarsis autorizadas por voz en WhatsApp. Sin nombres ni identificadores."
      >
        Catarsis
      </Titulo>
      <PanelSentimientos usuario={usuario} />
      <Resultado
        resultado={resumen}
        cargando={<EsqueletoPanel etiqueta="Cargando respuestas de Catarsis…" />}
      >
        {(valor) => (
          <>
            <Sensaciones resumen={valor} />
            <section aria-labelledby="mejoras" className="grid gap-3">
              <h2 id="mejoras" className="text-xl font-extrabold">
                Qué mejorarían de los cursos ({valor.mejoras.length})
              </h2>
              {valor.mejoras.length === 0 ? (
                <p className="text-muted-foreground">Todavía no hay sugerencias.</p>
              ) : (
                <ul className="grid gap-3 md:grid-cols-2">
                  {valor.mejoras.map((mejora) => (
                    <li
                      key={mejora.id}
                      className="grid gap-2 rounded-xl border border-border bg-card p-4"
                    >
                      <p>{mejora.comentario}</p>
                      <span className="text-sm text-muted-foreground">
                        {FECHA.format(new Date(mejora.recibidoEn))}
                        {mejora.contenido === null
                          ? ""
                          : ` · sobre ${mejora.contenido.codigo} ${mejora.contenido.titulo}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section aria-labelledby="situaciones" className="grid gap-3">
              <h2 id="situaciones" className="text-xl font-extrabold">
                Situaciones retadoras ({valor.situaciones.length})
              </h2>
              <Notice variant="info" title="Antes de usarlas">
                Solo las que tienen autorización pueden volverse casos de práctica, y siempre sin
                datos de la persona ni del ciudadano.
              </Notice>
              {valor.situaciones.length === 0 ? (
                <p className="text-muted-foreground">Todavía no hay situaciones.</p>
              ) : (
                <ul className="grid gap-3">
                  {valor.situaciones.map((situacion) => (
                    <li
                      key={situacion.id}
                      className="grid gap-3 rounded-xl border border-border bg-card p-4"
                    >
                      <div className="flex flex-wrap gap-2">
                        <Badge variant={situacion.autorizaCompartir ? "good" : "secondary"}>
                          {situacion.autorizaCompartir
                            ? "Autoriza usarla para práctica"
                            : "Solo para el equipo"}
                        </Badge>
                        {situacion.tema === null ? null : (
                          <Badge variant="outline">
                            <NombreTema codigo={situacion.tema} />
                          </Badge>
                        )}
                        <span className="text-sm text-muted-foreground">
                          {FECHA.format(new Date(situacion.recibidoEn))}
                        </span>
                      </div>
                      <div className="grid gap-1">
                        <strong>Qué pasó</strong>
                        <p>{situacion.quePaso}</p>
                      </div>
                      <div className="grid gap-1">
                        <strong>Cómo la gestionó</strong>
                        <p>{situacion.comoLaGestione}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </Resultado>
    </div>
  );
}
