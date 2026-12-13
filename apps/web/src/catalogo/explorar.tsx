import { useAtomValue } from "@effect/atom-react";
import type { Contenido, EjeConTemas } from "@govtech/domain/catalogo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@govtech/ui";
import { ejesAtom, publicadosAtom } from "./atoms.ts";
import { Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoTarjetas } from "./esqueletos.tsx";
import { useEnlace } from "./navegacion.tsx";

const contar = (contenidos: ReadonlyArray<Contenido>, tema: string) =>
  contenidos.filter((contenido) => contenido.clasificacion.tema === tema).length;

function Eje({ eje, contenidos }: { eje: EjeConTemas; contenidos: ReadonlyArray<Contenido> }) {
  const enlace = useEnlace();
  return (
    <section className="grid gap-4" aria-labelledby={`eje-${eje.codigo}`}>
      <h2 id={`eje-${eje.codigo}`} className="text-xl font-extrabold">
        {eje.nombre}
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {eje.temas.map((tema) => {
          const cantidad = contar(contenidos, tema.codigo);
          return (
            <li key={tema.codigo}>
              <a
                href={enlace({ vista: "tema", tema: tema.codigo })}
                className="block h-full rounded-2xl focus-ring"
              >
                <Card className="h-full transition-colors hover:border-control">
                  <CardHeader>
                    <CardTitle>{tema.nombre}</CardTitle>
                    <CardDescription>
                      {cantidad === 0
                        ? "Todavía sin contenido publicado"
                        : `${cantidad} contenidos publicados`}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    {tema.subtemas.length} subtemas en{" "}
                    {new Set(tema.subtemas.map((s) => s.ciclo)).size} ciclos
                  </CardContent>
                </Card>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The 2026 matrix: three axes and their topics, with how much published content each has. */
export function Explorar() {
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);

  return (
    <div className="grid gap-8">
      <Titulo
        migas={[{ texto: "Explorar" }]}
        descripcion="Microcursos, material, protocolos, casos y tarjetas del Manual de Servicio a la Ciudadanía V3, organizados con la matriz de ejes temáticos 2026. Elige un tema."
      >
        Explorar el catálogo
      </Titulo>
      <Resultado
        resultado={ejes}
        cargando={<EsqueletoTarjetas cantidad={6} etiqueta="Cargando ejes y temas…" />}
      >
        {(lista) => (
          <Resultado
            resultado={publicados}
            cargando={<EsqueletoTarjetas cantidad={6} etiqueta="Cargando ejes y temas…" />}
          >
            {(contenidos) => (
              <div className="grid gap-10">
                {lista.map((eje) => (
                  <Eje key={eje.codigo} eje={eje} contenidos={contenidos} />
                ))}
              </div>
            )}
          </Resultado>
        )}
      </Resultado>
    </div>
  );
}
