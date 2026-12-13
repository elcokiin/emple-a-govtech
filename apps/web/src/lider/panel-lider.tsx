import { useAtomValue } from "@effect/atom-react";
import { MINIMO_PERSONAS_ENTIDAD, type TotalesEntidad } from "@govtech/domain/catalogo";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Notice,
  buttonVariants,
} from "@govtech/ui";
import { CalendarPlus, ShieldCheck } from "lucide-react";
import { resumenLiderAtom } from "../catalogo/atoms.ts";
import { Resultado, Titulo } from "../catalogo/comunes.tsx";
import { EsqueletoPanel } from "../catalogo/esqueletos.tsx";
import { NombreTema, useEnlace } from "../catalogo/navegacion.tsx";

function Cifra({ valor, texto }: { valor: number; texto: string }) {
  return (
    <Card>
      <CardContent className="grid gap-1 pt-5">
        <strong className="text-3xl font-extrabold tabular-nums">{valor}</strong>
        <span className="text-sm text-muted-foreground">{texto}</span>
      </CardContent>
    </Card>
  );
}

function Totales({ totales, personas }: { totales: TotalesEntidad | null; personas: number }) {
  if (totales === null) {
    return (
      <Notice variant="hint" title="Aún no hay totales">
        Tu entidad tiene {personas === 1 ? "1 servidor" : `${personas} servidores`} en la
        plataforma. Los totales aparecen desde {MINIMO_PERSONAS_ENTIDAD}, para que nadie pueda ser
        identificado.
      </Notice>
    );
  }
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Cifra valor={totales.activosUltimos30Dias} texto="practicaron en los últimos 30 días" />
        <Cifra valor={totales.contenidosCompletados} texto="contenidos completados" />
        <Cifra valor={totales.asistencias} texto="asistencias a sesiones" />
        <Cifra valor={totales.insignias} texto="insignias ganadas" />
      </div>
      {totales.temasPorReforzar.length === 0 ? null : (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Temas por reforzar</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {totales.temasPorReforzar.map((tema) => (
              <Badge key={tema} variant="improve">
                <NombreTema codigo={tema} />
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** "2 sesiones y cursos; 1 espera la aprobación de un entrenador." */
const resumenDeSesiones = (total: number, pendientes: number) => {
  if (total === 0) {
    return "Todavía no has creado sesiones ni cursos.";
  }
  const creadas = total === 1 ? "1 sesión o curso" : `${total} sesiones y cursos`;
  if (pendientes === 0) {
    return `${creadas}.`;
  }
  const espera = pendientes === 1 ? "1 espera" : `${pendientes} esperan`;
  return `${creadas}; ${espera} la aprobación de un entrenador.`;
};

/**
 * Home of an entity leader: totals of their servers (never per person, rule 1) and a quick way to
 * create a session or course for them.
 */
export function PanelLider() {
  const resumen = useAtomValue(resumenLiderAtom);
  const enlace = useEnlace();
  return (
    <Resultado
      resultado={resumen}
      cargando={<EsqueletoPanel etiqueta="Cargando indicadores de tu entidad…" />}
    >
      {(valor) => {
        const pendientes = valor.sesiones.filter((item) => item.sesion.estado === "pendiente");
        return (
          <div className="grid gap-8">
            <Titulo
              descripcion={`${valor.personas === 1 ? "1 servidor" : `${valor.personas} servidores`} de tu entidad usan la plataforma.`}
              acciones={
                <a href={enlace({ vista: "nueva-sesion" })} className={buttonVariants()}>
                  <CalendarPlus aria-hidden="true" className="size-4" />
                  Crear sesión o curso
                </a>
              }
            >
              {valor.entidad.nombre}
            </Titulo>
            <Totales totales={valor.totales} personas={valor.personas} />
            <section className="grid gap-3" aria-labelledby="sesiones-entidad">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="sesiones-entidad" className="text-xl font-extrabold">
                  Lo que has creado
                </h2>
                <a
                  href={enlace({ vista: "sesiones" })}
                  className={buttonVariants({ variant: "link", size: "sm" })}
                >
                  Ver todas
                </a>
              </div>
              <p className="text-muted-foreground">
                {resumenDeSesiones(valor.sesiones.length, pendientes.length)}
              </p>
            </section>
            <Notice variant="info" title="Lo que ves aquí">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
                Solo totales de tu entidad y, en tus sesiones, quién se inscribió y asistió. Los
                resultados de práctica de cada persona son privados.
              </span>
            </Notice>
          </div>
        );
      }}
    </Resultado>
  );
}
