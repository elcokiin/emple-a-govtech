import { useAtomValue } from "@effect/atom-react";
import type { ResumenIntento } from "@govtech/domain/simulador";
import {
  Badge,
  buttonVariants,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Notice,
  ScoreBar,
} from "@govtech/ui";
import { MessageCircle, Mic } from "lucide-react";
import { Resultado } from "../catalogo/comunes.tsx";
import { EsqueletoTarjetas } from "../catalogo/esqueletos.tsx";
import { Migas, useEnlace } from "../catalogo/navegacion.tsx";
import { intentosSimuladorAtom } from "./atoms.ts";

const fecha = (iso: string): string => {
  const momento = new Date(iso);
  return Number.isNaN(momento.getTime())
    ? iso
    : new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" }).format(momento);
};

function Intento({ intento }: { intento: ResumenIntento }) {
  const enlace = useEnlace();
  const evaluado = intento.estado === "evaluado" && intento.total !== null;
  return (
    <Card>
      <CardHeader className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={intento.modo === "voz" ? "info" : "secondary"}>
            {intento.modo === "voz" ? (
              <Mic aria-hidden="true" />
            ) : (
              <MessageCircle aria-hidden="true" />
            )}
            {intento.modo === "voz" ? "Voz" : "Chat"}
          </Badge>
          <Badge variant={evaluado ? "good" : "outline"}>
            {evaluado ? "Evaluado" : "En curso"}
          </Badge>
          <span className="text-sm text-muted-foreground">{fecha(intento.actualizadoEn)}</span>
        </div>
        <CardTitle className="text-lg">{intento.casoTitulo}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <p className="text-sm text-muted-foreground">
          {intento.totalMensajes === 1
            ? "1 mensaje en la conversación."
            : `${String(intento.totalMensajes)} mensajes en la conversación.`}
        </p>
        {intento.total === null ? null : (
          <ScoreBar label="Propuesta de la IA" value={intento.total} />
        )}
        <div className="flex flex-wrap gap-2">
          {evaluado ? (
            <a
              href={enlace({ vista: "devolucion", intento: intento.id })}
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              Ver mi devolución
            </a>
          ) : (
            <a
              href={enlace({ vista: "sesion", caso: intento.casoId, modo: intento.modo })}
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              Continuar practicando
            </a>
          )}
          <a
            href={enlace({ vista: "sesion", caso: intento.casoId, modo: intento.modo })}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Repetir este caso
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Private practice history of one person. Nobody else sees it: no rankings, no comparisons and no
 * performance evaluation (business rule 1).
 */
export function Historial({ usuario }: { usuario: string }) {
  const intentos = useAtomValue(intentosSimuladorAtom(usuario));
  const enlace = useEnlace();

  return (
    <div className="grid gap-8">
      <header className="grid gap-3">
        <Migas
          migas={[
            { texto: "Simulador", href: enlace({ vista: "practicar" }) },
            { texto: "Mis prácticas" },
          ]}
        />
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Mis prácticas</h1>
        <p className="max-w-3xl text-muted-foreground">
          Este historial es privado: solo tú lo ves. No hay comparaciones entre personas ni
          evaluación de desempeño; los resultados son propuestas de la IA con datos de demostración.
        </p>
        <div className="flex flex-wrap gap-2">
          <Badge variant="info">Resultado privado · datos de demostración</Badge>
          <Badge variant="secondary">Tu voz no se guarda</Badge>
        </div>
      </header>

      <Notice variant="info" title="Solo tú ves esto">
        Tu entidad recibe únicamente totales agregados, nunca tus conversaciones.
      </Notice>

      <Resultado
        resultado={intentos}
        cargando={<EsqueletoTarjetas cantidad={4} etiqueta="Cargando tus prácticas…" />}
      >
        {(lista) =>
          lista.length === 0 ? (
            <div className="grid justify-items-start gap-3">
              <p className="text-muted-foreground">Todavía no has practicado ningún caso.</p>
              <a
                href={enlace({ vista: "practicar" })}
                className={buttonVariants({ variant: "default" })}
              >
                Empezar una práctica
              </a>
            </div>
          ) : (
            <section aria-labelledby="intentos" className="grid gap-4">
              <h2 id="intentos" className="text-xl font-extrabold">
                Tus intentos ({String(lista.length)})
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {lista.map((intento) => (
                  <Intento key={intento.id} intento={intento} />
                ))}
              </div>
            </section>
          )
        }
      </Resultado>

      <div className="flex flex-wrap gap-3">
        <a href={enlace({ vista: "practicar" })} className={buttonVariants({ variant: "outline" })}>
          Practicar otro caso
        </a>
        <a href={enlace()} className={buttonVariants({ variant: "ghost" })}>
          Volver al catálogo
        </a>
      </div>
    </div>
  );
}
