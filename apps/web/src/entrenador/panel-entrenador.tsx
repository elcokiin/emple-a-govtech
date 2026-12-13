import { useAtomValue } from "@effect/atom-react";
import type { UsuarioAutenticado } from "@govtech/domain/auth";
import type { Contenido, EjeConTemas } from "@govtech/domain/catalogo";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Notice,
  ScoreBar,
  cn,
} from "@govtech/ui";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  BookOpenCheck,
  CheckCheck,
  ListOrdered,
  type LucideIcon,
  MessageCircle,
  Plus,
  TrendingUp,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { ejesAtom, enRevisionAtom, publicadosAtom } from "../catalogo/atoms.ts";
import { Resultado, Titulo } from "../catalogo/comunes.tsx";
import { EsqueletoLista } from "../catalogo/esqueletos.tsx";
import { useEnlace } from "../catalogo/navegacion.tsx";
import { TarjetaSentimientosCompacta } from "../catalogo/sentimientos-panel.tsx";

interface IndicadorAgregado {
  readonly id: string;
  readonly etiqueta: string;
  readonly valor: string;
  readonly detalle: string;
}

/**
 * Aggregated indicators defined in `docs/producto/datos-e-indicadores.md`. Never per-person,
 * always labeled as demonstration data (business rules 1 and 7).
 */
const INDICADORES_DEMO: ReadonlyArray<IndicadorAgregado> = [
  {
    id: "uso-activo",
    etiqueta: "Uso activo mensual",
    valor: "68 %",
    detalle: "Servidores con al menos 1 práctica en el mes (muestra ≥ 5 personas)",
  },
  {
    id: "recurrentes",
    etiqueta: "Cuidadores recurrentes",
    valor: "44 %",
    detalle: "Practican en 3 o más semanas del mes sobre activos",
  },
  {
    id: "satisfaccion",
    etiqueta: "Satisfacción laboral",
    valor: "4,3 / 5",
    detalle: "Encuesta anónima: preparación ante casos difíciles",
  },
  {
    id: "mejora",
    etiqueta: "Mejora por competencia",
    valor: "+14 pts",
    detalle: "Diferencia agregada entre la primera práctica y el último mes",
  },
];

interface CompetenciaAgregada {
  readonly id: string;
  readonly nombre: string;
  readonly puntaje: number;
  readonly nota: string;
}

const COMPETENCIAS_DEMO: ReadonlyArray<CompetenciaAgregada> = [
  {
    id: "vocacion",
    nombre: "Vocación de servicio",
    puntaje: 84,
    nota: "Fortaleza sostenida en atención presencial y virtual",
  },
  {
    id: "empatia",
    nombre: "Empatía y respeto",
    puntaje: 81,
    nota: "Buen manejo inicial ante ciudadanos predispuestos",
  },
  {
    id: "comunicacion",
    nombre: "Comunicación clara",
    puntaje: 73,
    nota: "Oportunidad de refuerzo al explicar negativas (el «no» bien explicado)",
  },
  {
    id: "efectividad",
    nombre: "Efectividad",
    puntaje: 76,
    nota: "Mejoría tras publicar microcursos de rutas de derivación",
  },
  {
    id: "equipo",
    nombre: "Trabajo en equipo",
    puntaje: 79,
    nota: "Escalamiento oportuno a enlaces de entidad",
  },
  {
    id: "orientacion",
    nombre: "Orientación al ciudadano",
    puntaje: 82,
    nota: "Cierres claros con próximos pasos verificables",
  },
];

function AccionEntrenador({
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
        "grid min-h-40 content-start gap-3 rounded-2xl bg-card p-5 text-card-foreground transition-colors focus-ring",
        destacado ? "border-2 border-primary" : "border border-border hover:border-control",
      )}
    >
      <span
        className={cn(
          "grid size-11 place-items-center rounded-xl",
          destacado ? "bg-primary text-primary-foreground" : "bg-foreground text-background",
        )}
      >
        <Icono aria-hidden="true" className="size-5" />
      </span>
      <strong className="text-lg font-extrabold">{titulo}</strong>
      <span className="text-sm text-muted-foreground">{children}</span>
    </a>
  );
}

const contarPorTema = (contenidos: ReadonlyArray<Contenido>, tema: string) =>
  contenidos.filter((contenido) => contenido.clasificacion.tema === tema).length;

const etiquetaCantidad = (cantidad: number): string => {
  if (cantidad === 0) return "Sin material";
  if (cantidad === 1) return "1 publicado";
  return `${String(cantidad)} publicados`;
};

function BrechasMatriz({
  ejes,
  publicados,
}: {
  ejes: ReadonlyArray<EjeConTemas>;
  publicados: ReadonlyArray<Contenido>;
}) {
  const enlace = useEnlace();
  const temas = ejes
    .flatMap((eje) =>
      eje.temas.map((tema) => ({
        eje: eje.nombre,
        tema,
        cantidad: contarPorTema(publicados, tema.codigo),
      })),
    )
    .toSorted((a, b) => a.cantidad - b.cantidad);
  const sinContenido = temas.filter((item) => item.cantidad === 0).length;

  return (
    <Card>
      <CardHeader className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-xl">Prioridades de cobertura · Matriz 2026</CardTitle>
          <Badge variant={sinContenido > 0 ? "improve" : "good"}>
            {sinContenido === 0
              ? "Cobertura completa"
              : `${String(sinContenido)} ${sinContenido === 1 ? "tema sin contenido" : "temas sin contenido"}`}
          </Badge>
        </div>
        <CardDescription>
          Temas ordenados de menor a mayor cantidad de contenidos publicados para orientar nuevos
          insumos con la DDCS.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2.5">
          {temas.slice(0, 8).map(({ eje, tema, cantidad }) => (
            <li
              key={tema.codigo}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sunken px-4 py-3 text-sm"
            >
              <div className="grid gap-0.5">
                <a
                  href={enlace({ vista: "tema", tema: tema.codigo })}
                  className="font-extrabold underline-offset-4 hover:underline focus-ring"
                >
                  {tema.nombre}
                </a>
                <span className="text-xs text-muted-foreground">
                  {eje} · {tema.codigo}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={cantidad === 0 ? "improve" : "secondary"}>
                  {etiquetaCantidad(cantidad)}
                </Badge>
                <a
                  href={enlace({ vista: "registrar" })}
                  className="text-xs font-bold text-info-foreground underline underline-offset-4 focus-ring"
                >
                  Registrar
                </a>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/**
 * Trainer dashboard (`entrenador` & `admin`): aggregated training indicators (strictly no
 * individual scores or rankings per business rule 1), live catalog queue status, authoring tasks,
 * and matrix coverage priorities.
 */
export function PanelEntrenador({ usuario }: { usuario: UsuarioAutenticado }) {
  const enlace = useEnlace();
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);
  const enRevision = useAtomValue(enRevisionAtom("revisor"));

  const totalPublicados = AsyncResult.isSuccess(publicados) ? publicados.value.length : null;
  const totalRevision = AsyncResult.isSuccess(enRevision) ? enRevision.value.length : null;
  const totalTemas = AsyncResult.isSuccess(ejes)
    ? ejes.value.flatMap((eje) => eje.temas).length
    : null;

  return (
    <div className="grid gap-8">
      <Titulo
        descripcion={`Sesión activa como ${usuario.name}. Gestiona contenidos del catálogo, aprueba revisiones y consulta el avance agregado de las competencias.`}
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Entrenador</Badge>
            <Badge variant="info">Cifras agregadas · datos de demostración</Badge>
          </div>
        }
      >
        Panel del entrenador
      </Titulo>

      <Notice variant="info" title="Privacidad garantizada: solo totales agregados">
        El resultado individual de cada práctica pertenece exclusivamente al servidor público. En
        este panel nunca aparecen puntajes por persona, rankings ni evaluación de desempeño, y solo
        se muestran grupos de 5 o más personas.
      </Notice>

      <section aria-labelledby="estado-catalogo" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="estado-catalogo" className="text-xl font-extrabold">
            Acciones del entrenador
          </h2>
          <div className="flex flex-wrap gap-2 text-sm">
            {totalPublicados === null ? null : (
              <Badge variant="good">
                <BookOpenCheck aria-hidden="true" />
                {String(totalPublicados)} publicados
              </Badge>
            )}
            {totalRevision === null ? null : (
              <Badge variant={totalRevision > 0 ? "improve" : "secondary"}>
                {String(totalRevision)} en revisión
              </Badge>
            )}
            {totalTemas === null ? null : (
              <Badge variant="outline">{String(totalTemas)} temas</Badge>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <AccionEntrenador
            href={enlace({ vista: "revision" })}
            icono={CheckCheck}
            titulo="Revisión y permisos"
            destacado={totalRevision !== null && totalRevision > 0}
          >
            {totalRevision === null
              ? "Aprueba o devuelve borradores y revisa los permisos de uso vigentes."
              : `${String(totalRevision)} ${totalRevision === 1 ? "contenido pendiente" : "contenidos pendientes"} de revisión y control de permisos.`}
          </AccionEntrenador>

          <AccionEntrenador
            href={enlace({ vista: "registrar" })}
            icono={Plus}
            titulo="Registrar contenido"
          >
            Sube videos, documentos, presentaciones, enlaces o tarjetas con lista de chequeo y
            permiso de uso.
          </AccionEntrenador>

          <AccionEntrenador
            href={enlace({ vista: "nuevo-curso" })}
            icono={ListOrdered}
            titulo="Armar microcurso"
          >
            Combina contenidos publicados en rutas cortas de hasta 2 horas y 12 lecciones.
          </AccionEntrenador>

          <AccionEntrenador
            href={enlace({ vista: "practicar" })}
            icono={MessageCircle}
            titulo="Probar el simulador"
          >
            Ensaya los casos publicados en voz o chat para validar los guiones y la rúbrica.
          </AccionEntrenador>
        </div>
      </section>

      <TarjetaSentimientosCompacta usuario="revisor" />

      <section aria-labelledby="indicadores-agregados" className="grid gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="indicadores-agregados" className="flex items-center gap-2 text-xl font-extrabold">
            <Users aria-hidden="true" className="size-5" />
            Indicadores agregados de formación
          </h2>
          <Badge variant="info">Datos de demostración</Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {INDICADORES_DEMO.map((indicador) => (
            <Card key={indicador.id}>
              <CardHeader className="grid gap-1">
                <CardDescription className="font-bold text-foreground">
                  {indicador.etiqueta}
                </CardDescription>
                <CardTitle className="text-3xl font-extrabold">{indicador.valor}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{indicador.detalle}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-xl">
                <TrendingUp aria-hidden="true" className="size-5" />
                Nivel agregado por competencia (Manual V3)
              </CardTitle>
              <Badge variant="info">Promedios agregados · datos de demostración</Badge>
            </div>
            <CardDescription>
              Úsalo para decidir qué temas reforzar en microcursos y charlas de equipo.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {COMPETENCIAS_DEMO.map((comp) => (
              <div key={comp.id} className="grid gap-1.5 rounded-xl bg-sunken p-4">
                <ScoreBar label={comp.nombre} value={comp.puntaje} />
                <p className="text-xs text-muted-foreground">{comp.nota}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      <Resultado
        resultado={ejes}
        cargando={<EsqueletoLista filas={6} etiqueta="Cargando cobertura de la matriz…" />}
      >
        {(listaEjes) => (
          <Resultado
            resultado={publicados}
            cargando={<EsqueletoLista filas={6} etiqueta="Cargando cobertura de la matriz…" />}
          >
            {(listaContenidos) => <BrechasMatriz ejes={listaEjes} publicados={listaContenidos} />}
          </Resultado>
        )}
      </Resultado>
    </div>
  );
}
