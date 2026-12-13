import { useAtomValue } from "@effect/atom-react";
import type { ResumenSentimientosCatarsis } from "@govtech/domain/catarsis";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Notice,
  ScoreBar,
} from "@govtech/ui";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ArrowRight, Building2, HeartHandshake, Mic, Sparkles } from "lucide-react";
import type { UsuarioPrueba } from "./api.ts";
import { sentimientosConsolaAtom } from "./atoms.ts";
import { Resultado } from "./comunes.tsx";
import { EsqueletoPanel, EsqueletoSentimientosCompacto } from "./esqueletos.tsx";
import { useEnlace } from "./navegacion.tsx";

const ETIQUETA_SENTIMIENTO = {
  positivo: "Positivo",
  neutro: "Neutro",
  negativo: "Negativo",
} as const;

const ETIQUETA_SATISFACCION = {
  alta: "Satisfacción alta",
  media: "Satisfacción media",
  baja: "Satisfacción baja",
} as const;

const ETIQUETA_SENSACION = {
  bien: "Bien",
  regular: "Regular",
  cargado: "Cargado",
  necesito_hablar: "Necesita hablar con alguien",
} as const;

function BarraConteo({
  etiqueta,
  cantidad,
  total,
}: {
  etiqueta: string;
  cantidad: number;
  total: number;
}) {
  const porcentaje = total === 0 ? 0 : Math.round((cantidad / total) * 100);
  return (
    <li className="grid grid-cols-[minmax(0,13rem)_minmax(0,1fr)_5rem] items-center gap-3 text-sm">
      <span>{etiqueta}</span>
      <span className="h-3.5 rounded-md bg-sunken" aria-hidden="true">
        <span
          className="block h-3.5 rounded-md bg-foreground"
          style={{ width: `${String(porcentaje)}%` }}
        />
      </span>
      <strong className="text-right">
        {String(cantidad)} ({String(porcentaje)} %)
      </strong>
    </li>
  );
}

/**
 * Full aggregated sentiment & satisfaction breakdown from consented WhatsApp voice catharses
 * analyzed with Jev. Strictly enforces business rule 1 (no transcripts, no individual names,
 * >= 5 minimum threshold) and rule 7 (explicit demo badge).
 */
export function PanelSentimientos({ usuario }: { usuario: UsuarioPrueba }) {
  const estado = useAtomValue(sentimientosConsolaAtom(usuario));

  return (
    <section aria-labelledby="sentimientos-catarsis" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="sentimientos-catarsis" className="flex items-center gap-2 text-xl font-extrabold">
          <Mic aria-hidden="true" className="size-5" />
          Sentimientos y satisfacción · Catarsis por voz (WhatsApp)
        </h2>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">
            <Sparkles aria-hidden="true" />
            Análisis de sentimientos
          </Badge>
          {AsyncResult.isSuccess(estado) && estado.value.incluyeDatosDemo ? (
            <Badge variant="info">Datos de demostración</Badge>
          ) : null}
        </div>
      </div>

      <Notice variant="info" title="Solo totales agregados con consentimiento expreso">
        Cada nota de voz se transcribe como catarsis privada y solo entra en estas cifras cuando el
        servidor público responde que sí autoriza usarla para medir satisfacción y acompañamiento.
        Nunca se muestran audios, transcripciones ni nombres individuales.
      </Notice>

      <Resultado
        resultado={estado}
        cargando={<EsqueletoPanel etiqueta="Cargando sentimientos agregados…" />}
      >
        {(resumen) => <DetalleSentimientos resumen={resumen} />}
      </Resultado>
    </section>
  );
}

function DetalleSentimientos({ resumen }: { resumen: ResumenSentimientosCatarsis }) {
  const totalAutorizadas = resumen.totalAutorizadas;
  const visible = resumen.sentimientos !== null && totalAutorizadas >= resumen.minimoParaTotales;

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="grid gap-1 py-4">
            <CardDescription className="text-xs font-extrabold uppercase tracking-wide">
              Catarsis autorizadas
            </CardDescription>
            <CardTitle className="text-2xl font-extrabold">
              {String(resumen.totalAutorizadas)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            De {String(resumen.totalRecibidas)} recibidas ({String(resumen.totalPendientes)}{" "}
            pendientes, {String(resumen.totalRechazadas)} solo privadas)
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="grid gap-1 py-4">
            <CardDescription className="text-xs font-extrabold uppercase tracking-wide">
              Satisfacción promedio
            </CardDescription>
            <CardTitle className="text-2xl font-extrabold">
              {visible && resumen.satisfaccionPromedio !== null
                ? `${String(resumen.satisfaccionPromedio)} / 100`
                : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            {visible
              ? "Escala agregada de bienestar y satisfacción laboral"
              : `Visible desde ${String(resumen.minimoParaTotales)} autorizadas`}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="grid gap-1 py-4">
            <CardDescription className="text-xs font-extrabold uppercase tracking-wide">
              Vinculadas a servidor
            </CardDescription>
            <CardTitle className="text-2xl font-extrabold">
              {String(resumen.totalVinculadasServidor)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            Conectadas por número de WhatsApp con su perfil y entidad
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="grid gap-1 py-4">
            <CardDescription className="text-xs font-extrabold uppercase tracking-wide">
              Señales de apoyo
            </CardDescription>
            <CardTitle className="text-2xl font-extrabold">
              {visible && resumen.requierenApoyo !== null ? String(resumen.requierenApoyo) : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            {visible
              ? "Recibieron tarjeta inmediata de apoyo y rutas de bienestar"
              : `Visible desde ${String(resumen.minimoParaTotales)} autorizadas`}
          </CardContent>
        </Card>
      </div>

      {!visible ? (
        <Card>
          <CardContent className="pt-5 text-sm text-muted-foreground">
            Hay {String(totalAutorizadas)} catarsis autorizadas. El desglose de sentimientos y
            niveles de satisfacción aparece a partir de {String(resumen.minimoParaTotales)}{" "}
            respuestas autorizadas para que nadie pueda ser identificado.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Sentimiento predominante</CardTitle>
              <CardDescription>Clasificación agregada en notas de voz autorizadas.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-3">
                {(["positivo", "neutro", "negativo"] as const).map((clave) => (
                  <BarraConteo
                    key={clave}
                    etiqueta={ETIQUETA_SENTIMIENTO[clave]}
                    cantidad={
                      resumen.sentimientos?.find((item) => item.sentimiento === clave)?.cantidad ??
                      0
                    }
                    total={totalAutorizadas}
                  />
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Nivel de satisfacción</CardTitle>
              <CardDescription>
                Distribución estimada para orientar el acompañamiento formativo.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-3">
                {(["alta", "media", "baja"] as const).map((nivel) => (
                  <BarraConteo
                    key={nivel}
                    etiqueta={ETIQUETA_SATISFACCION[nivel]}
                    cantidad={
                      resumen.satisfaccion?.find((item) => item.nivel === nivel)?.cantidad ?? 0
                    }
                    total={totalAutorizadas}
                  />
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <HeartHandshake aria-hidden="true" className="size-5" />
                Cómo llegan los servidores en sus notas de voz
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-3">
                {(["bien", "regular", "cargado", "necesito_hablar"] as const).map((sensacion) => (
                  <BarraConteo
                    key={sensacion}
                    etiqueta={ETIQUETA_SENSACION[sensacion]}
                    cantidad={
                      resumen.sensaciones?.find((item) => item.sensacion === sensacion)?.cantidad ??
                      0
                    }
                    total={totalAutorizadas}
                  />
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      {resumen.porEntidad.length === 0 ? null : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 aria-hidden="true" className="size-5" />
              Seguimiento agregado por entidad
            </CardTitle>
            <CardDescription>
              Relacionado a partir del número de WhatsApp del servidor y su entidad asignada. Solo
              se muestran métricas detalladas en entidades con al menos{" "}
              {String(resumen.minimoParaTotales)} catarsis autorizadas.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {resumen.porEntidad.map((entidad) => (
              <div
                key={entidad.entidadCodigo}
                className="grid gap-2 rounded-xl border border-border bg-sunken p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="font-extrabold">
                    {entidad.entidadNombre} ({entidad.entidadCodigo})
                  </strong>
                  <Badge variant={entidad.visible ? "good" : "secondary"}>
                    {String(entidad.totalAutorizadas)} autorizadas
                  </Badge>
                </div>
                {entidad.visible && entidad.satisfaccionPromedio !== null ? (
                  <>
                    <ScoreBar label="Satisfacción agregada" value={entidad.satisfaccionPromedio} />
                    <div className="flex flex-wrap gap-2 text-xs">
                      {(["positivo", "neutro", "negativo"] as const).map((sentimiento) => {
                        const cantidad =
                          entidad.sentimientos?.find((item) => item.sentimiento === sentimiento)
                            ?.cantidad ?? 0;
                        return (
                          <Badge key={sentimiento} variant="outline">
                            {ETIQUETA_SENTIMIENTO[sentimiento]}: {String(cantidad)}
                          </Badge>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Todavía tiene menos de {String(resumen.minimoParaTotales)} respuestas
                    autorizadas; los detalles permanecen ocultos por privacidad.
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/**
 * Compact aggregated sentiment card embedded in the trainer and administrator dashboards,
 * linking directly to the full `Cuéntame` console breakdown.
 */
export function TarjetaSentimientosCompacta({ usuario }: { usuario: UsuarioPrueba }) {
  const estado = useAtomValue(sentimientosConsolaAtom(usuario));
  const enlace = useEnlace();

  return (
    <Card>
      <CardHeader className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-xl">
            <Mic aria-hidden="true" className="size-5" />
            Sentimientos de catarsis por WhatsApp
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {AsyncResult.isSuccess(estado) && estado.value.incluyeDatosDemo ? (
              <Badge variant="info">Datos de demostración</Badge>
            ) : null}
            <a
              href={enlace({ vista: "consola-cuentame" })}
              className="focus-ring inline-flex items-center gap-1 text-sm font-bold text-info-foreground underline underline-offset-4"
            >
              Ver detalle en Cuéntame
              <ArrowRight aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>
        <CardDescription>
          Indicadores agregados de satisfacción y sentimientos a partir de notas de voz autorizadas.
          Nunca se exponen transcripciones ni nombres individuales.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {AsyncResult.match(estado, {
          onInitial: () => <EsqueletoSentimientosCompacto />,
          onFailure: () => (
            <p className="text-sm text-muted-foreground">
              No pudimos cargar el resumen de sentimientos en este momento.
            </p>
          ),
          onSuccess: ({ value }) => {
            const visible =
              value.sentimientos !== null && value.totalAutorizadas >= value.minimoParaTotales;
            const positivos =
              value.sentimientos?.find((item) => item.sentimiento === "positivo")?.cantidad ?? 0;
            const neutros =
              value.sentimientos?.find((item) => item.sentimiento === "neutro")?.cantidad ?? 0;
            const negativos =
              value.sentimientos?.find((item) => item.sentimiento === "negativo")?.cantidad ?? 0;

            return (
              <div className="grid gap-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-sunken p-3.5">
                    <p className="text-xs font-bold uppercase text-muted-foreground">Autorizadas</p>
                    <p className="text-2xl font-extrabold">{String(value.totalAutorizadas)}</p>
                    <p className="text-xs text-muted-foreground">
                      {String(value.totalVinculadasServidor)} vinculadas por teléfono
                    </p>
                  </div>
                  <div className="rounded-xl bg-sunken p-3.5">
                    <p className="text-xs font-bold uppercase text-muted-foreground">
                      Satisfacción promedio
                    </p>
                    <p className="text-2xl font-extrabold">
                      {visible && value.satisfaccionPromedio !== null
                        ? `${String(value.satisfaccionPromedio)} / 100`
                        : "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {visible
                        ? `${String(value.porEntidad.filter((e) => e.visible).length)} entidad(es) con umbral`
                        : `Desde ${String(value.minimoParaTotales)} autorizadas`}
                    </p>
                  </div>
                  <div className="rounded-xl bg-sunken p-3.5">
                    <p className="text-xs font-bold uppercase text-muted-foreground">
                      Distribución emocional
                    </p>
                    {visible ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <Badge variant="good">Positivo: {String(positivos)}</Badge>
                        <Badge variant="secondary">Neutro: {String(neutros)}</Badge>
                        <Badge variant="improve">Negativo: {String(negativos)}</Badge>
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Oculta por privacidad (&lt; {String(value.minimoParaTotales)})
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          },
        })}
      </CardContent>
    </Card>
  );
}
