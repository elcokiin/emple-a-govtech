import { useAtomValue } from "@effect/atom-react";
import type { Contenido, CursoConAvance } from "@govtech/domain/catalogo";
import { Badge, Card, CardContent, CardHeader, CardTitle, Notice } from "@govtech/ui";
import { Check } from "lucide-react";
import { cursoAtom } from "./atoms.ts";
import { NOMBRE_TIPO, Resultado, Titulo } from "./comunes.tsx";
import { NombreTema, useEnlace } from "./navegacion.tsx";

/** Where a lesson opens: protocols in their page, material in the viewer, with the way back. */
const enlaceDeLeccion = (contenido: Contenido, cursoId: string): string => {
  if (contenido.tipo === "protocolo") {
    return `?vista=protocolo&codigo=${contenido.codigo}`;
  }
  if (contenido.tipo === "caso" || contenido.tipo === "tarjeta") {
    return `?vista=tema&tema=${contenido.clasificacion.tema}`;
  }
  return `?vista=material&id=${contenido.id}&curso=${cursoId}`;
};

function Detalle({ datos }: { datos: CursoConAvance }) {
  const { curso, lecciones, porcentaje, completado } = datos;
  const cuerpo = curso.cuerpo;
  const enlace = useEnlace();
  return (
    <article className="grid gap-6">
      <Titulo
        migas={[
          { texto: "Explorar", href: enlace({ vista: "temas" }) },
          {
            texto: <NombreTema codigo={curso.clasificacion.tema} />,
            href: enlace({ vista: "tema", tema: curso.clasificacion.tema }),
          },
          { texto: curso.codigo },
        ]}
      >
        {curso.titulo}
      </Titulo>
      {cuerpo.tipo === "curso" ? (
        <p className="max-w-3xl">
          <strong>Objetivo:</strong> {cuerpo.objetivoAprendizaje} · {curso.duracionMin} min
        </p>
      ) : null}
      <div className="grid gap-2" aria-label={`Avance: ${porcentaje} %`}>
        <div className="flex justify-between text-sm font-bold">
          <span>Tu avance</span>
          <span>{porcentaje} %</span>
        </div>
        <div className="h-3 rounded-full bg-sunken" aria-hidden>
          <div className="h-3 rounded-full bg-primary" style={{ width: `${porcentaje}%` }} />
        </div>
      </div>
      {completado ? (
        <Notice variant="good" title="¡Terminaste el microcurso!">
          Sumó a tu ruta. Solo tú ves tu avance.
        </Notice>
      ) : null}
      <ol className="grid gap-3">
        {lecciones.map((leccion) => (
          <li key={leccion.orden}>
            <a
              href={enlaceDeLeccion(leccion.contenido, curso.id)}
              className="block rounded-2xl focus-ring"
            >
              <Card className="transition-colors hover:border-control">
                <CardHeader className="flex flex-row items-center justify-between gap-3">
                  <CardTitle className="text-lg">
                    {leccion.orden}. {leccion.titulo}
                  </CardTitle>
                  {leccion.completada ? (
                    <Badge variant="good">
                      <Check /> Hecha
                    </Badge>
                  ) : (
                    <Badge variant="secondary">Pendiente</Badge>
                  )}
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {NOMBRE_TIPO[leccion.contenido.tipo]} · {leccion.contenido.titulo}
                </CardContent>
              </Card>
            </a>
          </li>
        ))}
      </ol>
    </article>
  );
}

/** A micro-course with its lessons and the caregiver's progress. */
export function Curso({ id }: { id: string }) {
  const resultado = useAtomValue(cursoAtom(id));
  return <Resultado resultado={resultado}>{(datos) => <Detalle datos={datos} />}</Resultado>;
}
