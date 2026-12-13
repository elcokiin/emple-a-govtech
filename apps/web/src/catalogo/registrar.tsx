import { Film, ListOrdered, MessageSquareText } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Titulo } from "./comunes.tsx";
import { useEnlace } from "./navegacion.tsx";

interface Opcion {
  readonly vista: string;
  readonly icono: LucideIcon;
  readonly titulo: string;
  readonly descripcion: string;
}

const OPCIONES: ReadonlyArray<Opcion> = [
  {
    vista: "nuevo-material",
    icono: Film,
    titulo: "Material",
    descripcion:
      "Video, presentación, documento, imagen, audio o enlace, con su permiso de uso y evidencia.",
  },
  {
    vista: "nueva-tarjeta",
    icono: MessageSquareText,
    titulo: "Tarjeta del Reto Diario",
    descripcion:
      "Una situación corta con su respuesta correcta, revisada con el verificador de lenguaje claro.",
  },
  {
    vista: "nuevo-curso",
    icono: ListOrdered,
    titulo: "Microcurso",
    descripcion:
      "Una ruta corta con contenido ya publicado: 2 horas o menos, 12 lecciones o menos.",
  },
];

/** First step of registering content: choose what kind of content it is. */
export function Registrar() {
  const enlace = useEnlace();
  return (
    <div className="grid gap-8">
      <Titulo migas={[{ texto: "Registrar contenido" }]}>
        ¿Qué tipo de contenido vas a registrar?
      </Titulo>
      <ul className="grid gap-4 md:grid-cols-3">
        {OPCIONES.map(({ vista, icono: Icono, titulo, descripcion }) => (
          <li key={vista}>
            <a
              href={enlace({ vista })}
              className="grid h-full content-start gap-3 rounded-2xl border border-border bg-card p-5 text-card-foreground transition-colors hover:border-control focus-ring"
            >
              <span className="grid size-12 place-items-center rounded-xl bg-foreground text-background">
                <Icono aria-hidden className="size-6" />
              </span>
              <strong className="text-xl font-extrabold">{titulo}</strong>
              <span className="text-muted-foreground">{descripcion}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
