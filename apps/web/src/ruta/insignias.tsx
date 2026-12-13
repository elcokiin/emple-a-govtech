import { useAtomValue } from "@effect/atom-react";
import type { Insignia } from "@govtech/domain/catalogo";
import { cn } from "@govtech/ui";
import { Flame, Footprints, Lock, type LucideIcon, Sparkles, Trophy } from "lucide-react";
import { Resultado, Titulo } from "../catalogo/comunes.tsx";
import { EsqueletoInsignias } from "../catalogo/esqueletos.tsx";
import { rutaAtom } from "./atoms.ts";
import { PestanasRuta } from "./pestanas.tsx";
import { useEnlace } from "../catalogo/navegacion.tsx";

const ICONO = {
  inicio: Footprints,
  habilidad: Sparkles,
  constancia: Flame,
  logro: Trophy,
} as const satisfies { readonly [Categoria in Insignia["categoria"]]: LucideIcon };

const FECHA = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Bogota",
});

function Medalla({ insignia }: { insignia: Insignia }) {
  const Icono = ICONO[insignia.categoria];
  const lograda = insignia.obtenidaEn !== null;
  return (
    <li
      className={cn(
        "grid content-start justify-items-center gap-2 rounded-2xl border p-4 text-center",
        lograda ? "border-border bg-card" : "border-dashed border-border",
        insignia.nueva && "border-2 border-foreground",
      )}
    >
      <span
        className={cn(
          "relative grid size-20 place-items-center rounded-full border-4",
          lograda
            ? "border-foreground bg-brand text-brand-foreground"
            : "border-border bg-sunken text-muted-foreground",
        )}
      >
        <Icono aria-hidden className="size-9" />
        {lograda ? null : (
          <span className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full bg-background">
            <Lock aria-hidden className="size-4" />
          </span>
        )}
      </span>
      <strong className="leading-tight font-extrabold">{insignia.nombre}</strong>
      <span className="text-xs text-muted-foreground">{insignia.descripcion}</span>
      {insignia.obtenidaEn === null ? (
        <span className="grid w-full gap-1 text-xs font-bold">
          {insignia.actual} de {insignia.meta}
          <span className="h-2 rounded-full bg-sunken" aria-hidden>
            <span
              className="block h-2 rounded-full bg-foreground"
              style={{ width: `${Math.round((insignia.actual / insignia.meta) * 100)}%` }}
            />
          </span>
        </span>
      ) : (
        <span className="text-xs font-bold">
          {insignia.nueva ? "¡Nueva! · " : ""}Obtenida el{" "}
          {FECHA.format(new Date(insignia.obtenidaEn))}
        </span>
      )}
    </li>
  );
}

/** Badges: the ones earned first, then the locked ones with how far the caregiver is. */
export function Insignias() {
  const ruta = useAtomValue(rutaAtom);
  const enlace = useEnlace();
  return (
    <Resultado resultado={ruta} cargando={<EsqueletoInsignias />}>
      {(valor) => {
        const logradas = valor.insignias.filter((insignia) => insignia.obtenidaEn !== null);
        const pendientes = valor.insignias.filter((insignia) => insignia.obtenidaEn === null);
        return (
          <div className="mx-auto grid w-full max-w-2xl gap-6">
            <Titulo
              raiz="Inicio"
              migas={[
                { texto: "Mi ruta", href: enlace({ vista: "ruta" }) },
                { texto: "Insignias" },
              ]}
              descripcion={`${logradas.length} de ${valor.insignias.length} insignias. Se ganan al alcanzar hitos de tu ruta y no se pierden.`}
            >
              Mis insignias
            </Titulo>
            <PestanasRuta actual="insignias" />
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[...logradas, ...pendientes].map((insignia) => (
                <Medalla key={insignia.codigo} insignia={insignia} />
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">
              Sin rankings: nadie más ve tus insignias. Se premia volver y mejorar.
            </p>
          </div>
        );
      }}
    </Resultado>
  );
}
