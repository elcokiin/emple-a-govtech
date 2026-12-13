import type { AvancePin } from "@govtech/domain/catalogo";
import { Badge, Progress, cn } from "@govtech/ui";
import { Award, CalendarDays, CheckCircle2, GraduationCap } from "lucide-react";
import { useEnlace } from "../catalogo/navegacion.tsx";

const NUMERO = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

const formatearPuntos = (valor: number): string => NUMERO.format(valor);

const redondear = (valor: number): number => Math.round(valor * 100) / 100;

/** Short one-line summary for compact cards (e.g. server home). */
export const resumenPinCorto = (pin: AvancePin | null): string => {
  if (pin === null) {
    return "Presenciales, en vivo y de autoestudio. Asistir suma a tu PIN.";
  }
  if (pin.alcanzado) {
    return `Meta del PIN alcanzada (${formatearPuntos(pin.puntos)} de ${formatearPuntos(pin.umbral)} pts). Puedes seguir asistiendo a sesiones.`;
  }
  return `Llevas ${formatearPuntos(pin.puntos)} de ${formatearPuntos(pin.umbral)} pts hacia tu PIN (${String(pin.porcentaje)} %). Asistir a sesiones suma ${formatearPuntos(pin.pesoSesion)} pt.`;
};

const mensajeGuia = (pin: AvancePin): string => {
  if (pin.alcanzado) {
    return "Completaste el requisito de sesiones y microcursos para tu PIN de Cuidador de la Confianza.";
  }
  if (pin.puntos >= pin.umbral && pin.sesionesAsistidas < pin.minSesionesReales) {
    const faltanSesiones = pin.minSesionesReales - pin.sesionesAsistidas;
    return `Ya alcanzaste los puntos, pero necesitas asistir al menos a ${String(faltanSesiones)} ${faltanSesiones === 1 ? "sesión" : "sesiones"} presencial, en vivo o de autoestudio.`;
  }
  const faltan = Math.max(0, redondear(pin.umbral - pin.puntos));
  if (pin.topeMicrocursos !== null && pin.puntosMicrocursos >= pin.topeMicrocursos) {
    return `Llegaste al tope de puntos por microcursos (${formatearPuntos(pin.topeMicrocursos)} pts). Asiste a sesiones para completar los ${formatearPuntos(faltan)} pts restantes.`;
  }
  return `Te faltan ${formatearPuntos(faltan)} pts para el PIN. Cada sesión asistida suma ${formatearPuntos(pin.pesoSesion)} pt y cada microcurso ${formatearPuntos(pin.pesoMicrocurso)} pts.`;
};

/**
 * Private progress indicator towards the Caregiver PIN (`HU-03.5`), computed from the active
 * `catalogo.regla_pin` rule, attended sessions and completed micro-courses.
 */
export function TarjetaPin({ pin }: { pin: AvancePin }) {
  const enlace = useEnlace();
  const cumpleMinSesiones = pin.sesionesAsistidas >= pin.minSesionesReales;

  return (
    <section
      aria-labelledby="avance-pin"
      className={cn(
        "grid gap-4 rounded-2xl border bg-card p-4 text-card-foreground",
        pin.alcanzado ? "border-good-border" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "grid size-12 shrink-0 place-items-center rounded-2xl",
              pin.alcanzado ? "bg-good text-good-foreground" : "bg-foreground text-brand",
            )}
          >
            <Award aria-hidden="true" className="size-6" />
          </span>
          <div className="grid">
            <h2 id="avance-pin" className="text-lg font-extrabold">
              {pin.alcanzado ? "¡Meta del PIN alcanzada!" : "Avance hacia tu PIN"}
            </h2>
            <span className="text-sm text-muted-foreground">
              {formatearPuntos(pin.puntos)} de {formatearPuntos(pin.umbral)} pts equivalentes a
              sesiones
            </span>
          </div>
        </div>
        <Badge variant={pin.alcanzado ? "good" : "secondary"}>
          {pin.alcanzado ? "PIN listo" : `${String(pin.porcentaje)} %`}
        </Badge>
      </div>

      <Progress
        value={pin.porcentaje}
        aria-label={`Avance hacia el PIN: ${String(pin.porcentaje)} por ciento`}
      />

      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-sunken/50 p-3">
          <CalendarDays
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <div className="grid gap-0.5 text-sm">
            <span className="font-bold">
              {pin.sesionesAsistidas === 1
                ? "1 sesión asistida"
                : `${String(pin.sesionesAsistidas)} sesiones asistidas`}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              {cumpleMinSesiones ? (
                <>
                  <CheckCircle2 aria-hidden="true" className="size-3.5 text-good-foreground" />
                  Mínimo de sesiones cumplido
                </>
              ) : (
                `Mínimo ${String(pin.minSesionesReales)} requerida · ${formatearPuntos(pin.pesoSesion)} pt c/u`
              )}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-sunken/50 p-3">
          <GraduationCap
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <div className="grid gap-0.5 text-sm">
            <span className="font-bold">
              {pin.microcursosCompletados === 1
                ? "1 microcurso terminado"
                : `${String(pin.microcursosCompletados)} microcursos terminados`}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatearPuntos(pin.puntosMicrocursos)} pts
              {pin.topeMicrocursos === null
                ? ` · ${formatearPuntos(pin.pesoMicrocurso)} pts c/u`
                : ` de ${formatearPuntos(pin.topeMicrocursos)} pts máx.`}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted-foreground">{mensajeGuia(pin)}</p>
        {pin.alcanzado ? null : (
          <a
            href={enlace({ vista: "sesiones" })}
            className="font-bold text-info-foreground underline underline-offset-4 focus-ring"
          >
            Ver sesiones disponibles
          </a>
        )}
      </div>
    </section>
  );
}
