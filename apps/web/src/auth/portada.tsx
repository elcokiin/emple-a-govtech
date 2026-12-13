import { buttonVariants, cn } from "@govtech/ui";
import { ArrowRight, MessageCircle } from "lucide-react";
import { BotonTema } from "../boton-tema.tsx";
import { ENLACE_WHATSAPP_BOT } from "../enlaces.ts";
import { CarruselTecnologias } from "./carrusel-tecnologias.tsx";

const INDICE_SECCIONES = [
  { numero: "01", titulo: "Inicio", href: "#inicio" },
  { numero: "02", titulo: "Simulador", href: "#simulador" },
  { numero: "03", titulo: "Plataforma", href: "#plataforma" },
  { numero: "04", titulo: "Principios", href: "#principios" },
] as const;

const PILARES_SIMULADOR = [
  {
    titulo: "Voz y texto",
    descripcion:
      "Conversa con ciudadanos simulados en escenarios del Manual V3 sin grabar atención real.",
  },
  {
    titulo: "Devolución privada",
    descripcion: "Seis comportamientos observables y sugerencias concretas que solo ves tú.",
  },
  {
    titulo: "Fuentes oficiales",
    descripcion: "Cada trámite, requisito o plazo cita su sección y fecha del catálogo vigente.",
  },
] as const;

const CAPACIDADES = [
  {
    titulo: "Mi ruta",
    descripcion: "Mapa de paradas, racha semanal, insignias y espacio privado Cuéntame.",
  },
  {
    titulo: "Catálogo y matriz 2026",
    descripcion: "Protocolos, tarjetas de lenguaje claro, materiales y microcursos verificados.",
  },
  {
    titulo: "Sesiones y líderes",
    descripcion: "Programación por modalidad, lista de espera y totales agregados por entidad.",
  },
  {
    titulo: "Asistente y WhatsApp",
    descripcion: "Consultas rápidas al Manual V3, recordatorios y desahogo privado desde el chat.",
  },
] as const;

const PRINCIPIOS = [
  {
    numero: "01",
    titulo: "Resultado individual privado",
    detalle:
      "Sin rankings ni evaluación de desempeño; los paneles muestran solo totales agregados.",
  },
  {
    numero: "02",
    titulo: "Sin grabación de audio",
    detalle: "El audio de práctica y catarsis se procesa y se descarta.",
  },
  {
    numero: "03",
    titulo: "Cero procedimientos inventados",
    detalle: "Si un trámite no tiene fuente oficial vigente, no se muestra.",
  },
  {
    numero: "04",
    titulo: "Datos de demostración rotulados",
    detalle: "Todo ejemplo de la hackathon aparece marcado en pantalla.",
  },
] as const;

/**
 * Portada pública de Emplea-a. El acceso vive en su propia pantalla (`?vista=acceder`) y decide
 * entre entrar a la plataforma o escribir al bot de WhatsApp.
 */
export function PortadaPublica() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <div className="mx-auto min-h-svh max-w-[1380px] lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* Barra lateral fija en escritorio; barra superior en móvil. */}
        <aside className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background px-5 lg:h-svh lg:flex-col lg:items-stretch lg:justify-between lg:border-r lg:border-b-0 lg:px-6 lg:py-8">
          <div className="flex items-center gap-6 lg:flex-col lg:items-stretch lg:gap-8">
            <a
              href="#inicio"
              className="focus-ring inline-flex items-center gap-2.5 rounded-md text-left"
            >
              <img
                src="/logo-cuidadores-corazon.png"
                alt="Logo Emplea-a, Cuidadores de la Confianza"
                className="size-7 shrink-0 object-contain"
              />
              <span className="grid leading-tight">
                <span className="text-sm font-extrabold tracking-tight text-foreground">
                  Emplea-a
                </span>
                <span className="text-[11px] font-semibold text-muted-foreground">
                  Cuidadores de la Confianza
                </span>
              </span>
            </a>

            <nav aria-label="Secciones" className="hidden lg:grid lg:gap-1">
              {INDICE_SECCIONES.map((seccion) => (
                <a
                  key={seccion.href}
                  href={seccion.href}
                  className="focus-ring relative flex items-center gap-2.5 py-1.5 pl-3 text-[13px] font-medium text-muted-foreground transition-colors duration-150 before:absolute before:top-1/2 before:left-0 before:h-3.5 before:w-px before:-translate-y-1/2 before:bg-foreground before:opacity-0 before:transition-opacity before:duration-150 hover:text-foreground hover:before:opacity-100"
                >
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground/75">
                    {seccion.numero}
                  </span>
                  <span>{seccion.titulo}</span>
                </a>
              ))}
            </nav>

            <div className="hidden border-t border-border pt-5 lg:grid lg:gap-2">
              <a
                href="?vista=acceder"
                className="group/cta focus-ring inline-flex items-center justify-between rounded-lg border border-border bg-card/70 px-3 py-2 text-xs font-extrabold text-foreground transition-colors duration-150 hover:border-foreground hover:bg-card"
              >
                <span>Acceder</span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-3.5 transition-transform duration-150 group-hover/cta:translate-x-0.5"
                />
              </a>
              <a
                href={ENLACE_WHATSAPP_BOT}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors duration-150 hover:text-foreground"
              >
                <MessageCircle aria-hidden="true" className="size-3.5" />
                <span>Bot de WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="flex items-center gap-1 lg:hidden">
            <BotonTema />
            <a
              href="?vista=acceder"
              className="focus-ring inline-flex items-center gap-1 rounded-md text-xs font-extrabold text-foreground"
            >
              Acceder
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </a>
          </div>

          <div className="hidden border-t border-border pt-4 text-xs lg:grid lg:gap-1">
            <span className="font-semibold text-foreground">Emplea-a · Bogotá D.C.</span>
            <span className="text-muted-foreground">Manual de Servicio V3</span>
            <div className="flex items-center justify-between pt-2">
              <span className="font-semibold text-muted-foreground">Tema</span>
              <BotonTema />
            </div>
          </div>
        </aside>

        <main id="contenido-principal" className="min-w-0">
          <section
            id="inicio"
            className="scroll-mt-16 px-5 pt-7 pb-10 sm:px-9 sm:pt-10 lg:scroll-mt-0 lg:px-12 lg:pt-11 lg:pb-12"
          >
            <div className="grid max-w-3xl gap-3.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1.5 motion-safe:duration-200 motion-safe:fill-mode-both">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
                <span className="font-mono tabular-nums">01</span>
                <span aria-hidden="true">·</span>
                <span className="font-extrabold text-foreground">Emplea-a</span>
                <span aria-hidden="true">·</span>
                <span>Cuidadores de la Confianza</span>
              </div>

              <h1 className="text-3xl leading-[1.06] font-extrabold tracking-[-0.03em] text-balance sm:text-4xl xl:text-[2.85rem]">
                Practica hoy. <span className="text-muted-foreground">Atiende mejor mañana.</span>
              </h1>

              <p className="max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
                Entrenamiento para servidores públicos de Bogotá en{" "}
                <strong className="font-bold text-foreground">Cuidadores de la Confianza</strong>:
                ciudadanos simulados, protocolos del Manual V3 y devolución privada antes de
                atender.
              </p>
            </div>

            <div className="mt-6 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1.5 motion-safe:delay-75 motion-safe:duration-200 motion-safe:fill-mode-both">
              <div className="relative overflow-hidden rounded-2xl border border-border bg-brand-foreground">
                <img
                  src="/bogota-login.jpg"
                  alt="Vista panorámica de Bogotá con el Jardín Botánico y los Cerros Orientales"
                  className="aspect-[16/10] max-h-[26rem] w-full object-cover object-center sm:aspect-[21/9]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-brand-foreground/92 via-brand-foreground/45 to-brand-foreground/15"
                />

                <div className="absolute inset-x-0 bottom-0 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-7">
                  <div className="grid gap-1">
                    <p className="text-base font-extrabold tracking-tight text-primary-foreground sm:text-lg">
                      Emplea-a · Cuidadores de la Confianza
                    </p>
                    <p className="text-xs font-medium text-primary-foreground/85 sm:text-sm">
                      Accede a la plataforma web o practica desde WhatsApp en menos de un minuto.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href="?vista=acceder"
                      className={cn(
                        buttonVariants({ variant: "default" }),
                        "group/acceder transition-[transform,background-color,border-color] duration-150 active:scale-[0.985]",
                      )}
                    >
                      <span>Acceder</span>
                      <ArrowRight
                        aria-hidden="true"
                        className="size-4 transition-transform duration-150 group-hover/acceder:translate-x-0.5"
                      />
                    </a>

                    <a
                      href={ENLACE_WHATSAPP_BOT}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Escribir al bot de Emplea-a por WhatsApp (se abre en una pestaña nueva)"
                      className="focus-ring inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-primary-foreground/30 bg-primary-foreground px-4 py-2.5 text-center text-sm leading-tight font-extrabold text-brand-foreground transition-[transform,background-color] duration-150 hover:bg-primary-foreground/90 active:scale-[0.985] sm:text-base"
                    >
                      <MessageCircle aria-hidden="true" className="size-5 shrink-0" />
                      <span>Escribir por WhatsApp</span>
                    </a>
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>Bogotá D.C. · Jardín Botánico y Cerros Orientales</span>
                <span className="font-mono">Alcaldía Mayor de Bogotá · Manual V3</span>
              </div>
            </div>

            <CarruselTecnologias />
          </section>

          {/* 02 · Simulador */}
          <section
            id="simulador"
            aria-labelledby="titulo-simulador"
            className="scroll-mt-16 border-t border-border px-5 py-12 sm:px-9 lg:scroll-mt-0 lg:px-12 lg:py-16"
          >
            <div className="grid max-w-2xl gap-2">
              <span className="font-mono text-xs tabular-nums text-muted-foreground">02</span>
              <h2
                id="titulo-simulador"
                className="text-xl font-extrabold tracking-tight sm:text-2xl"
              >
                Práctica antes de atender.
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Entrena situaciones frecuentes y casos difíciles del servicio a la ciudadanía en un
                espacio seguro.
              </p>
            </div>

            <div className="mt-8 grid divide-y divide-border border-y border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {PILARES_SIMULADOR.map((pilar) => (
                <div
                  key={pilar.titulo}
                  className="grid content-start gap-1.5 py-5 sm:px-6 sm:first:pl-0 sm:last:pr-0"
                >
                  <h3 className="text-sm font-extrabold text-foreground">{pilar.titulo}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {pilar.descripcion}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 03 · Plataforma */}
          <section
            id="plataforma"
            aria-labelledby="titulo-plataforma"
            className="scroll-mt-16 border-t border-border px-5 py-12 sm:px-9 lg:scroll-mt-0 lg:px-12 lg:py-16"
          >
            <div className="grid max-w-2xl gap-2">
              <span className="font-mono text-xs tabular-nums text-muted-foreground">03</span>
              <h2
                id="titulo-plataforma"
                className="text-xl font-extrabold tracking-tight sm:text-2xl"
              >
                Todo en un solo lugar.
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Cada rol accede a sus herramientas sin perder la coherencia del Manual V3.
              </p>
            </div>

            <dl className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2">
              {CAPACIDADES.map((capacidad) => (
                <div key={capacidad.titulo} className="grid gap-1 border-t border-border pt-4">
                  <dt className="text-sm font-extrabold text-foreground">{capacidad.titulo}</dt>
                  <dd className="text-sm leading-relaxed text-muted-foreground">
                    {capacidad.descripcion}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* 04 · Principios */}
          <section
            id="principios"
            aria-labelledby="titulo-principios"
            className="scroll-mt-16 border-t border-border px-5 py-12 sm:px-9 lg:scroll-mt-0 lg:px-12 lg:py-16"
          >
            <div className="grid max-w-2xl gap-2">
              <span className="font-mono text-xs tabular-nums text-muted-foreground">04</span>
              <h2
                id="titulo-principios"
                className="text-xl font-extrabold tracking-tight sm:text-2xl"
              >
                Reglas que no se negocian.
              </h2>
            </div>

            <ol className="mt-8 divide-y divide-border border-y border-border">
              {PRINCIPIOS.map((principio) => (
                <li
                  key={principio.numero}
                  className="grid gap-1 py-4 sm:grid-cols-[2.5rem_15rem_minmax(0,1fr)] sm:items-baseline sm:gap-4"
                >
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {principio.numero}
                  </span>
                  <span className="text-sm font-bold text-foreground">{principio.titulo}</span>
                  <span className="text-sm text-muted-foreground">{principio.detalle}</span>
                </li>
              ))}
            </ol>

            <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
              <span>Emplea-a · Cuidadores de la Confianza</span>
              <div className="flex items-center gap-4">
                <a
                  href={ENLACE_WHATSAPP_BOT}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring rounded-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  WhatsApp
                </a>
                <a
                  href="?vista=acceder"
                  className="focus-ring rounded-sm font-semibold text-foreground underline-offset-4 hover:underline"
                >
                  Acceder →
                </a>
              </div>
            </footer>
          </section>
        </main>
      </div>
    </div>
  );
}
