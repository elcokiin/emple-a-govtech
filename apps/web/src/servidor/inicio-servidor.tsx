import { useAtomValue } from "@effect/atom-react";
import type { UsuarioAutenticado } from "@govtech/domain/auth";
import type { Contenido, EjeConTemas } from "@govtech/domain/catalogo";
import { Badge, Card, CardContent, CardHeader, CardTitle, Notice, cn } from "@govtech/ui";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  CalendarDays,
  History,
  type LucideIcon,
  Map as MapIcon,
  MessageCircle,
  Search,
  ShieldCheck,
  Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import { ejesAtom, publicadosAtom } from "../catalogo/atoms.ts";
import { Resultado, Titulo } from "../catalogo/comunes.tsx";
import { EsqueletoLista } from "../catalogo/esqueletos.tsx";
import { useEnlace } from "../catalogo/navegacion.tsx";
import { rutaAtom } from "../ruta/atoms.ts";
import { TarjetaPin, resumenPinCorto } from "../ruta/tarjeta-pin.tsx";
import { intentosSimuladorAtom } from "../simulador/atoms.ts";

function TarjetaAccion({
  href,
  icono: Icono,
  titulo,
  destacado = false,
  children,
}: {
  href: string;
  icono: LucideIcon;
  titulo: string;
  destacado?: boolean;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className={cn(
        "grid min-h-44 content-start gap-3 rounded-2xl bg-card p-5 text-card-foreground transition-colors focus-ring",
        destacado ? "border-2 border-primary" : "border border-border hover:border-control",
      )}
    >
      <span
        className={cn(
          "grid size-12 place-items-center rounded-xl",
          destacado ? "bg-primary text-primary-foreground" : "bg-foreground text-background",
        )}
      >
        <Icono aria-hidden="true" className="size-6" />
      </span>
      <strong className="text-xl font-extrabold">{titulo}</strong>
      <span className="text-sm text-muted-foreground">{children}</span>
    </a>
  );
}

const contarEnTema = (contenidos: ReadonlyArray<Contenido>, tema: string) =>
  contenidos.filter((contenido) => contenido.clasificacion.tema === tema).length;

function TemasDisponibles({
  ejes,
  publicados,
}: {
  ejes: ReadonlyArray<EjeConTemas>;
  publicados: ReadonlyArray<Contenido>;
}) {
  const enlace = useEnlace();
  const destacados = ejes
    .flatMap((eje) =>
      eje.temas.map((tema) => ({
        eje: eje.nombre,
        tema,
        cantidad: contarEnTema(publicados, tema.codigo),
      })),
    )
    .filter((item) => item.cantidad > 0)
    .slice(0, 6);

  return (
    <section aria-labelledby="temas-servidor" className="grid gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="temas-servidor" className="text-xl font-extrabold">
          Temas listos para estudiar
        </h2>
        <a
          href={enlace({ vista: "temas" })}
          className="text-sm font-bold text-info-foreground underline underline-offset-4 focus-ring"
        >
          Ver toda la matriz 2026
        </a>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {destacados.map(({ eje, tema, cantidad }) => (
          <Card key={tema.codigo}>
            <CardHeader className="grid gap-1.5">
              <span className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                {eje}
              </span>
              <CardTitle className="text-lg">{tema.nombre}</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-3">
              <Badge variant="secondary">
                {cantidad === 1 ? "1 contenido" : `${String(cantidad)} contenidos`}
              </Badge>
              <a
                href={enlace({ vista: "tema", tema: tema.codigo })}
                className="text-sm font-bold text-info-foreground underline underline-offset-4 focus-ring"
              >
                Abrir tema
              </a>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

const resumenIntentos = (total: number | null): string => {
  if (total === null) {
    return "Revisa tus prácticas anteriores y las recomendaciones de la IA.";
  }
  if (total === 0) {
    return "Todavía no has completado una práctica. Empieza tu primer caso hoy.";
  }
  return total === 1
    ? "1 práctica registrada solo para ti."
    : `${String(total)} prácticas registradas solo para ti.`;
};

/**
 * Home screen for the `servidor` role: quick path to practice in the simulator, explore published
 * catalog material/micro-courses, and review private practice history.
 */
export function InicioServidor({ usuario }: { usuario: UsuarioAutenticado }) {
  const enlace = useEnlace();
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);
  const intentos = useAtomValue(intentosSimuladorAtom(usuario.id));
  const ruta = useAtomValue(rutaAtom);

  const totalContenidos = AsyncResult.isSuccess(publicados) ? publicados.value.length : null;
  const totalTemas = AsyncResult.isSuccess(ejes)
    ? ejes.value.flatMap((eje) => eje.temas).length
    : null;
  const totalIntentos = AsyncResult.isSuccess(intentos) ? intentos.value.length : null;
  const racha = AsyncResult.isSuccess(ruta) ? ruta.value.racha.dias : null;
  const pin = AsyncResult.isSuccess(ruta) ? ruta.value.pin : null;

  return (
    <div className="grid gap-8">
      <Titulo
        descripcion="Tu ruta personal para estudiar protocolos del Manual V3 y practicar con ciudadanos simulados antes de atender."
        acciones={<Badge variant="secondary">Servidor público</Badge>}
      >
        Hola, {usuario.name}
      </Titulo>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <TarjetaAccion href={enlace({ vista: "ruta" })} icono={MapIcon} titulo="Mi ruta">
          {racha === null
            ? "Tu mapa de aprendizaje, tus insignias y tus días de racha."
            : `Llevas ${racha === 1 ? "1 día" : `${String(racha)} días`} de racha. Mira tu siguiente paso.`}
        </TarjetaAccion>

        <TarjetaAccion href={enlace({ vista: "reto-diario" })} icono={Zap} titulo="Reto diario">
          Cinco tarjetas rápidas del Manual V3 en 3 minutos para afianzar criterios y sumar a tu
          racha.
        </TarjetaAccion>

        <TarjetaAccion
          href={enlace({ vista: "practicar" })}
          icono={MessageCircle}
          titulo="Practicar en el simulador"
          destacado
        >
          Entrena por voz o por chat con ciudadanos simulados y recibe retroalimentación privada al
          instante.
        </TarjetaAccion>

        <TarjetaAccion
          href={enlace({ vista: "temas" })}
          icono={Search}
          titulo="Explorar el catálogo"
        >
          {totalContenidos === null || totalTemas === null
            ? "Consulta protocolos, tarjetas, material de apoyo y microcursos publicados."
            : `${String(totalContenidos)} contenidos publicados en ${String(totalTemas)} temas de la matriz 2026.`}
        </TarjetaAccion>

        <TarjetaAccion
          href={enlace({ vista: "sesiones" })}
          icono={CalendarDays}
          titulo="Inscribirme en sesiones"
        >
          {resumenPinCorto(pin)}
        </TarjetaAccion>

        <TarjetaAccion
          href={enlace({ vista: "historial" })}
          icono={History}
          titulo="Mis prácticas privadas"
        >
          {resumenIntentos(totalIntentos)}
        </TarjetaAccion>
      </div>

      {pin === null ? null : <TarjetaPin pin={pin} />}

      <Notice variant="info" title="Tu espacio es privado">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
          Solo tú ves tus prácticas y resultados. El audio no se guarda y no se usa para evaluación
          de desempeño.
        </span>
      </Notice>

      <Resultado
        resultado={ejes}
        cargando={<EsqueletoLista filas={6} etiqueta="Cargando temas disponibles…" />}
      >
        {(listaEjes) => (
          <Resultado
            resultado={publicados}
            cargando={<EsqueletoLista filas={6} etiqueta="Cargando temas disponibles…" />}
          >
            {(listaContenidos) => (
              <TemasDisponibles ejes={listaEjes} publicados={listaContenidos} />
            )}
          </Resultado>
        )}
      </Resultado>
    </div>
  );
}
