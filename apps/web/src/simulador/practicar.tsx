import { useAtomValue } from "@effect/atom-react";
import { Canal, Dificultad } from "@govtech/domain/catalogo";
type NivelDificultad = typeof Dificultad.Type;
type ViaCanal = typeof Canal.Type;
import { type CasoSimulador, RUBRICA_VIGENTE } from "@govtech/domain/simulador";
import {
  Badge,
  buttonVariants,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CaseCard,
  cn,
  Notice,
} from "@govtech/ui";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Lightbulb, MessageCircle, Mic } from "lucide-react";
import { NOMBRE_COMPETENCIA, Resultado } from "../catalogo/comunes.tsx";
import { EsqueletoTarjetas } from "../catalogo/esqueletos.tsx";
import { Migas, useEnlace } from "../catalogo/navegacion.tsx";
import { casosSimuladorAtom, filtroCanalAtom, filtroDificultadAtom } from "./atoms.ts";

export const NOMBRE_DIFICULTAD = {
  tranquilo: "Tranquilo",
  predispuesto: "Predispuesto",
  exaltado: "Exaltado",
} satisfies { readonly [Nivel in NivelDificultad]: string };

export const NOMBRE_CANAL = {
  presencial: "Presencial",
  telefonico: "Telefónico",
  virtual: "Virtual",
  territorial: "Territorial",
} satisfies { readonly [Via in ViaCanal]: string };

function Chip({ href, activo, children }: { href: string; activo: boolean; children: string }) {
  return (
    <a
      href={href}
      aria-current={activo ? "true" : undefined}
      className={cn(
        "inline-flex min-h-10 items-center rounded-full border-2 px-3.5 text-sm font-bold focus-ring",
        activo
          ? "border-foreground bg-foreground text-background"
          : "border-control bg-background hover:bg-sunken",
      )}
    >
      {children}
    </a>
  );
}

function Filtro({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <h2 className="text-sm font-extrabold text-muted-foreground">{titulo}</h2>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

const NOMBRE_DE_COMPETENCIA = new Map(Object.entries(NOMBRE_COMPETENCIA));

/** Published cases carry the matrix codes; the screen shows the competency names. */
const competenciasDe = (caso: CasoSimulador): string =>
  caso.competencias.map((codigo) => NOMBRE_DE_COMPETENCIA.get(codigo) ?? codigo).join(" · ");

const filtrar = (
  casos: ReadonlyArray<CasoSimulador>,
  dificultad: Option.Option<NivelDificultad>,
  canal: Option.Option<ViaCanal>,
): ReadonlyArray<CasoSimulador> =>
  casos.filter(
    (caso) =>
      (Option.isNone(dificultad) || caso.dificultad === dificultad.value) &&
      (Option.isNone(canal) || caso.canal === canal.value),
  );

function TarjetaDeCaso({ caso }: { caso: CasoSimulador }) {
  const enlace = useEnlace();
  return (
    <CaseCard
      title={caso.titulo}
      skill={competenciasDe(caso)}
      duration={`${String(caso.duracionMin)} min`}
      action={
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{NOMBRE_DIFICULTAD[caso.dificultad]}</Badge>
            <Badge variant="info">{NOMBRE_CANAL[caso.canal]}</Badge>
            <Badge variant="outline">{caso.protocoloCodigo}</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={enlace({ vista: "sesion", caso: caso.id, modo: "voz" })}
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              <Mic aria-hidden="true" />
              Practicar con voz
            </a>
            <a
              href={enlace({ vista: "sesion", caso: caso.id, modo: "chat" })}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <MessageCircle aria-hidden="true" />
              Practicar por chat
            </a>
          </div>
          <a
            className="text-sm font-bold text-info-foreground underline underline-offset-4 focus-ring"
            href={enlace({ vista: "protocolo", codigo: caso.protocoloCodigo })}
          >
            Ver el protocolo {caso.protocoloCodigo}
          </a>
        </div>
      }
    >
      {caso.situacion}
    </CaseCard>
  );
}

/**
 * Simulator home: the published cases, the two ways of practicing and the rubric the person will be
 * measured with. Filters live in the URL, so a filtered list can be shared.
 */
export function Practicar() {
  const resultado = useAtomValue(casosSimuladorAtom);
  const dificultadCruda = useAtomValue(filtroDificultadAtom);
  const canalCrudo = useAtomValue(filtroCanalAtom);
  const enlace = useEnlace();
  const dificultad = Schema.decodeUnknownOption(Dificultad)(dificultadCruda);
  const canal = Schema.decodeUnknownOption(Canal)(canalCrudo);

  const enlaceDeFiltro = (nivel: string, via: string): string => {
    const parametros = new URLSearchParams({ vista: "practicar" });
    if (nivel !== "") {
      parametros.set("dificultad", nivel);
    }
    if (via !== "") {
      parametros.set("canal", via);
    }
    return enlace(Object.fromEntries(parametros));
  };

  return (
    <div className="grid gap-8">
      <header className="grid gap-3">
        <Migas migas={[{ texto: "Simulador" }]} />
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Simulador de atención
        </h1>
        <p className="max-w-3xl text-muted-foreground">
          Practica con ciudadanos simulados antes de atender en ventanilla. Tu resultado es privado:
          solo tú lo ves y nadie más en tu entidad. Los casos, los ciudadanos y la retroalimentación
          son datos de demostración.
        </p>
        <div className="flex flex-wrap gap-2">
          <Badge variant="info">Simulado con IA · datos de demostración</Badge>
          <Badge variant="secondary">Tu voz no se guarda</Badge>
        </div>
      </header>

      <section aria-labelledby="filtros" className="grid gap-4">
        <h2 id="filtros" className="text-xl font-extrabold">
          Filtra los casos
        </h2>
        <Filtro titulo="Dificultad del ciudadano">
          <Chip
            href={enlaceDeFiltro("", Option.getOrElse(() => "")(canal))}
            activo={Option.isNone(dificultad)}
          >
            Todas
          </Chip>
          {Dificultad.literals.map((nivel) => (
            <Chip
              key={nivel}
              href={enlaceDeFiltro(nivel, Option.getOrElse(() => "")(canal))}
              activo={Option.contains(nivel)(dificultad)}
            >
              {NOMBRE_DIFICULTAD[nivel]}
            </Chip>
          ))}
        </Filtro>
        <Filtro titulo="Canal de atención">
          <Chip
            href={enlaceDeFiltro(Option.getOrElse(() => "")(dificultad), "")}
            activo={Option.isNone(canal)}
          >
            Todos
          </Chip>
          {Canal.literals.map((via) => (
            <Chip
              key={via}
              href={enlaceDeFiltro(Option.getOrElse(() => "")(dificultad), via)}
              activo={Option.contains(via)(canal)}
            >
              {NOMBRE_CANAL[via]}
            </Chip>
          ))}
        </Filtro>
      </section>

      <Resultado
        resultado={resultado}
        cargando={<EsqueletoTarjetas cantidad={4} etiqueta="Cargando casos de práctica…" />}
      >
        {(casos) => {
          const visibles = filtrar(casos, dificultad, canal);
          if (visibles.length === 0) {
            return (
              <Notice variant="hint" title="No hay casos con ese filtro">
                Quita un filtro o elige otro canal para ver más casos publicados.
              </Notice>
            );
          }
          return (
            <section aria-labelledby="casos" className="grid gap-4">
              <h2 id="casos" className="text-xl font-extrabold">
                Casos publicados ({String(visibles.length)})
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {visibles.map((caso) => (
                  <TarjetaDeCaso key={caso.id} caso={caso} />
                ))}
              </div>
            </section>
          );
        }}
      </Resultado>

      <Card>
        <CardHeader className="grid gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Lightbulb aria-hidden="true" className="size-5" />
            Cómo te evaluamos
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            La misma rúbrica ({RUBRICA_VIGENTE.version}) en voz y en chat, para que tu avance sea
            comparable. Cada criterio vale lo mismo.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4">
          <ul className="grid gap-3 sm:grid-cols-2">
            {RUBRICA_VIGENTE.criterios.map((criterio) => (
              <li key={criterio.id} className="rounded-xl bg-sunken p-3">
                <p className="font-extrabold">{criterio.nombre}</p>
                <p className="text-sm">{criterio.pregunta}</p>
              </li>
            ))}
          </ul>
          <Notice variant="info" title="Tu resultado es privado">
            Solo tú ves tu devolución. El audio de la práctica no se guarda y la atención real nunca
            se graba. Es una propuesta de la IA con datos de demostración.
          </Notice>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        <a href={enlace({ vista: "historial" })} className={buttonVariants({ variant: "outline" })}>
          Ver mis prácticas
        </a>
        <a href={enlace({ vista: "temas" })} className={buttonVariants({ variant: "ghost" })}>
          Explorar el catálogo
        </a>
      </div>
    </div>
  );
}
