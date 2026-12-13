import { buttonVariants } from "@govtech/ui";
import { useEnlace } from "../catalogo/navegacion.tsx";

const PESTANAS = [
  { vista: "ruta", texto: "Mapa" },
  { vista: "reto-diario", texto: "Reto diario" },
  { vista: "insignias", texto: "Insignias" },
  { vista: "cuentame", texto: "Cuéntame" },
  { vista: "sesiones", texto: "Sesiones" },
] as const;

/** Links between the route's screens; on phones they are the way to the ones outside the tab bar. */
export function PestanasRuta({ actual }: { actual: (typeof PESTANAS)[number]["vista"] }) {
  const enlace = useEnlace();
  return (
    <nav aria-label="Mi ruta" className="flex flex-wrap gap-2">
      {PESTANAS.map(({ vista, texto }) => (
        <a
          key={vista}
          href={enlace({ vista })}
          aria-current={vista === actual ? "page" : undefined}
          className={buttonVariants({
            variant: vista === actual ? "secondary" : "outline",
            size: "sm",
          })}
        >
          {texto}
        </a>
      ))}
    </nav>
  );
}
