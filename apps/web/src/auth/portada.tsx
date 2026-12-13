import { buttonVariants, cn } from "@govtech/ui";
import { useMachine } from "@xstate/react";
import { ArrowRight, ArrowUpRight, Check, Copy, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import { BotonTema } from "../boton-tema.tsx";
import { ENLACE_MCP_CATALOGO, ENLACE_WHATSAPP_BOT } from "../enlaces.ts";
import { CarruselTecnologias } from "./carrusel-tecnologias.tsx";
import { copiarMcpMachine } from "./copiar-mcp-machine.ts";

const INDICE_SECCIONES = [
  { numero: "01", titulo: "Inicio", href: "#inicio" },
  { numero: "02", titulo: "Simulador", href: "#simulador" },
  { numero: "03", titulo: "Asistente y flujo", href: "#asistente" },
  { numero: "04", titulo: "Plataforma e indicadores", href: "#plataforma" },
  { numero: "05", titulo: "Normativa y reglas", href: "#normativa" },
] as const;

const PILARES_SIMULADOR = [
  {
    titulo: "Conversaciones por voz y texto",
    descripcion:
      "Practica situaciones cotidianas y casos difíciles de atención ciudadana en un entorno seguro, sin grabar atenciones reales.",
  },
  {
    titulo: "Retroalimentación confidencial",
    descripcion:
      "Recibe observaciones claras sobre hábitos de servicio y pasos concretos de mejora que solo puedes ver tú.",
  },
  {
    titulo: "Respaldo institucional vigente",
    descripcion:
      "Cada orientación sobre trámites, requisitos o plazos se apoya en los lineamientos y protocolos oficiales vigentes.",
  },
] as const;

const CAPACIDADES = [
  {
    titulo: "Ruta de formación continua",
    descripcion:
      "Avanza a tu ritmo con paradas prácticas, constancia semanal, reconocimientos y un espacio privado de desahogo emocional.",
  },
  {
    titulo: "Guías y materiales actualizados",
    descripcion:
      "Consulta protocolos de atención, tarjetas de lenguaje claro, microcursos y recursos revisados por equipos entrenadores.",
  },
  {
    titulo: "Acompañamiento para entrenadores y líderes",
    descripcion:
      "Coordina sesiones presenciales o virtuales, gestiona cupos y observa el clima del equipo mediante cruces agregados por entidad.",
  },
  {
    titulo: "Asistente en WhatsApp, Claude y ChatGPT",
    descripcion:
      "Resuelve dudas rápidas en el puesto de trabajo, recibe recordatorios o conecta herramientas externas al catálogo oficial de solo lectura.",
  },
] as const;

const NORMATIVA_Y_REGLAS = [
  {
    numero: "01",
    titulo: "Ley 1581 de 2012 · Habeas Data",
    detalle:
      "Ocultamiento automático de cédulas, correos, teléfonos y direcciones antes del procesamiento con IA, más autorización expresa para sumar notas de Catarsis a indicadores de bienestar.",
  },
  {
    numero: "02",
    titulo: "Ley 1712 de 2014 · Transparencia y acceso",
    detalle:
      "Toda respuesta sobre trámites, requisitos y plazos cita fuentes públicas vigentes; si un procedimiento no tiene respaldo oficial, no se inventa.",
  },
  {
    numero: "03",
    titulo: "Decreto 1078 de 2015 · Gobierno Digital y MIPG",
    detalle:
      "Interoperabilidad abierta mediante estándar MCP de solo lectura, arquitectura de seguridad por capas y fortalecimiento continuo del talento humano.",
  },
  {
    numero: "04",
    titulo: "Ley 1437 de 2011 · CPACA y lenguaje claro",
    detalle:
      "Orientaciones respetuosas, breves y comprensibles para eliminar barreras en el servicio a la ciudadanía y garantizar un trato digno.",
  },
  {
    numero: "05",
    titulo: "NTC 5854 / WCAG 2.1 · Accesibilidad y confidencialidad",
    detalle:
      "Sin rankings individuales ni evaluación punitiva: los resultados personales son privados, el tablero agregado exige 5 o más respuestas y todo ejemplo se rotula como datos de demostración.",
  },
] as const;

/** Marca minimalista de Claude (destello radial). */
function IconoClaude() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-3.5 shrink-0">
      <path d="M12 2.2c.65 0 1.15.52 1.15 1.17l.12 5.25 3.63-3.8c.46-.46 1.2-.46 1.66 0 .45.46.45 1.2 0 1.65l-3.8 3.63 5.25.12c.65 0 1.17.5 1.17 1.15s-.52 1.15-1.17 1.15l-5.25.12 3.8 3.63c.45.46.45 1.2 0 1.66-.46.45-1.2.45-1.66 0l-3.63-3.8-.12 5.25c0 .65-.5 1.17-1.15 1.17s-1.15-.52-1.15-1.17l-.12-5.25-3.63 3.8c-.46.45-1.2.45-1.66 0-.45-.46-.45-1.2 0-1.66l3.8-3.63-5.25-.12c-.65 0-1.17-.5-1.17-1.15s.52-1.15 1.17-1.15l5.25-.12-3.8-3.63c-.45-.45-.45-1.2 0-1.65.46-.46 1.2-.46 1.66 0l3.63 3.8.12-5.25c0-.65.5-1.17 1.15-1.17Z" />
    </svg>
  );
}

/** Marca minimalista de ChatGPT (nudo hexagonal). */
function IconoChatGpt() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-3.5 shrink-0"
    >
      <path d="M12 3.2a4.3 4.3 0 0 1 4.1 3A4.3 4.3 0 0 1 20 10.4a4.3 4.3 0 0 1-1.3 3.1 4.3 4.3 0 0 1-2.5 6.8 4.3 4.3 0 0 1-4.2-.8 4.3 4.3 0 0 1-7-1.9 4.3 4.3 0 0 1 .9-4.1A4.3 4.3 0 0 1 6.7 6a4.3 4.3 0 0 1 5.3-2.8Z" />
      <path d="M9.5 10.5 12 9l2.5 1.5v3L12 15l-2.5-1.5v-3Z" />
    </svg>
  );
}

/**
 * Insignia interactiva para copiar el endpoint MCP del catálogo sin alterar el ancho del botón.
 * Al pasar el cursor muestra "Copiar MCP" y al hacer clic transiciona suavemente a "Copiado".
 */
function BadgeMcp({ nombre, icono }: { readonly nombre: string; readonly icono: ReactNode }) {
  const [estado, enviar] = useMachine(copiarMcpMachine, {
    input: { enlace: ENLACE_MCP_CATALOGO },
  });
  const copiado = estado.matches("copiado");

  return (
    <button
      type="button"
      onClick={() => enviar({ type: "copiar" })}
      aria-label={
        copiado ? `Enlace MCP copiado para ${nombre}` : `Copiar enlace MCP para ${nombre}`
      }
      className={cn(
        "group/mcp focus-ring relative inline-flex cursor-pointer items-center gap-1.5 rounded-full border bg-brand-foreground/75 px-2.5 py-1 text-[11px] font-bold text-primary-foreground backdrop-blur-sm transition-[border-color,background-color,transform] duration-200 active:scale-[0.97]",
        copiado
          ? "border-good-border/75 bg-brand-foreground/90"
          : "border-primary-foreground/25 hover:border-primary-foreground/55 hover:bg-brand-foreground/90",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 inline-flex -translate-x-1/2 translate-y-1 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap opacity-0 shadow-md backdrop-blur-md transition-[opacity,transform,border-color,color] duration-200 ease-out group-hover/mcp:translate-y-0 group-hover/mcp:opacity-100 group-focus-visible/mcp:translate-y-0 group-focus-visible/mcp:opacity-100",
          copiado
            ? "border-good-border/60 bg-brand-foreground/95 text-good-border"
            : "border-primary-foreground/25 bg-brand-foreground/95 text-primary-foreground",
        )}
      >
        {copiado ? (
          <Check aria-hidden="true" className="size-2.5 shrink-0" />
        ) : (
          <Copy aria-hidden="true" className="size-2.5 shrink-0" />
        )}
        <span>{copiado ? "Enlace copiado" : "Copiar MCP"}</span>
      </span>

      <span className="relative grid size-3.5 shrink-0 place-items-center" aria-hidden="true">
        <span
          className={cn(
            "col-start-1 row-start-1 inline-flex items-center justify-center transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-opacity",
            copiado
              ? "scale-50 -rotate-45 opacity-0 motion-reduce:scale-100 motion-reduce:rotate-0"
              : "scale-100 rotate-0 opacity-100",
          )}
        >
          {icono}
        </span>
        <span
          className={cn(
            "col-start-1 row-start-1 inline-flex items-center justify-center text-good-border transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-opacity",
            copiado
              ? "scale-100 rotate-0 opacity-100"
              : "scale-50 rotate-45 opacity-0 motion-reduce:scale-100 motion-reduce:rotate-0",
          )}
        >
          <Check className="size-3.5 shrink-0" strokeWidth={2.5} />
        </span>
      </span>

      <span className="inline-grid overflow-hidden leading-tight">
        <span
          className={cn(
            "col-start-1 row-start-1 text-center transition-[transform,opacity,filter] duration-300 ease-out motion-reduce:transition-opacity",
            copiado
              ? "-translate-y-full opacity-0 blur-[2px] motion-reduce:translate-y-0 motion-reduce:blur-none"
              : "translate-y-0 opacity-100 blur-0",
          )}
        >
          {nombre}
        </span>
        <span
          aria-hidden={!copiado}
          className={cn(
            "col-start-1 row-start-1 text-center text-good-border transition-[transform,opacity,filter] duration-300 ease-out motion-reduce:transition-opacity",
            copiado
              ? "translate-y-0 opacity-100 blur-0"
              : "translate-y-full opacity-0 blur-[2px] motion-reduce:translate-y-0 motion-reduce:blur-none",
          )}
        >
          Copiado
        </span>
      </span>
    </button>
  );
}

/**
 * Portada pública de Emple-a. El acceso vive en su propia pantalla (`?vista=acceder`) y decide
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
                alt="Logo Emple-a, Cuidadores de la Confianza"
                className="size-7 shrink-0 object-contain"
              />
              <span className="grid leading-tight">
                <span className="text-sm font-extrabold tracking-tight text-foreground">
                  Emple-a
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
            <span className="font-semibold text-foreground">Emple-a · Bogotá D.C.</span>
            <span className="text-muted-foreground">Formación en servicio ciudadano</span>
            <div className="flex items-center justify-between pt-2">
              <span className="font-semibold text-muted-foreground">Tema</span>
              <BotonTema />
            </div>
          </div>
        </aside>

        <main id="contenido-principal" className="min-w-0">
          {/* 01 · Inicio */}
          <section
            id="inicio"
            className="scroll-mt-16 px-5 pt-7 pb-10 sm:px-9 sm:pt-10 lg:scroll-mt-0 lg:px-12 lg:pt-11 lg:pb-12"
          >
            <div className="grid max-w-3xl gap-3.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1.5 motion-safe:duration-200 motion-safe:fill-mode-both">
              <h1 className="text-3xl leading-[1.06] font-extrabold tracking-[-0.03em] text-balance sm:text-4xl xl:text-[2.85rem]">
                Practica hoy. <span className="text-muted-foreground">Atiende mejor mañana.</span>
              </h1>

              <p className="max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
                Entrenamiento y acompañamiento para equipos de atención ciudadana en{" "}
                <strong className="font-bold text-foreground">Cuidadores de la Confianza</strong>:
                situaciones simuladas, guías oficiales actualizadas y retroalimentación privada
                antes de salir a atender.
              </p>
            </div>

            <div className="mt-6 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1.5 motion-safe:delay-75 motion-safe:duration-200 motion-safe:fill-mode-both">
              <div className="relative min-h-[22rem] overflow-hidden rounded-2xl border border-border bg-brand-foreground sm:min-h-[24rem] lg:min-h-[26rem]">
                <img
                  src="/bogota-login.jpg"
                  alt="Vista panorámica de Bogotá con el Jardín Botánico y los Cerros Orientales"
                  className="absolute inset-0 size-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-brand-foreground/95 via-brand-foreground/60 to-brand-foreground/20"
                />

                <div className="relative flex min-h-[22rem] flex-col justify-end gap-5 p-5 sm:min-h-[24rem] sm:gap-6 sm:p-7 lg:min-h-[26rem]">
                  {/* Bloque intermedio (Selección 3): identidad y mensaje de acceso */}
                  <div className="grid max-w-xl gap-1">
                    <p className="text-base font-extrabold tracking-tight text-primary-foreground sm:text-lg">
                      Emple-a · Cuidadores de la Confianza
                    </p>
                    <p className="text-xs font-medium text-primary-foreground/90 sm:text-sm">
                      Accede a la plataforma web o practica desde WhatsApp en menos de un minuto.
                    </p>
                  </div>

                  {/* Fila inferior: Integración Claude y ChatGPT (Selección 2) + acciones principales */}
                  <div className="flex flex-col justify-between gap-4 border-t border-primary-foreground/15 pt-4 sm:flex-row sm:items-end">
                    <div className="grid max-w-md gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <BadgeMcp nombre="Claude" icono={<IconoClaude />} />
                        <BadgeMcp nombre="ChatGPT" icono={<IconoChatGpt />} />
                        <span className="font-mono text-[11px] font-semibold text-primary-foreground/75">
                          · Conectable vía MCP
                        </span>
                      </div>
                      <p className="text-xs leading-snug font-medium text-primary-foreground/85">
                        Conecta el catálogo oficial a Claude o ChatGPT para consultar protocolos y
                        trámites vigentes desde tu asistente habitual.
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2.5">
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
                        aria-label="Escribir al bot de Emple-a por WhatsApp (se abre en una pestaña nueva)"
                        className="focus-ring inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-primary-foreground/30 bg-primary-foreground px-4 py-2.5 text-center text-sm leading-tight font-extrabold text-brand-foreground transition-[transform,background-color] duration-150 hover:bg-primary-foreground/90 active:scale-[0.985] sm:text-base"
                      >
                        <MessageCircle aria-hidden="true" className="size-5 shrink-0" />
                        <span>Escribir por WhatsApp</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>Bogotá D.C. · Jardín Botánico y Cerros Orientales</span>
                <span className="font-mono">
                  Alcaldía Mayor de Bogotá · Cuidadores de la Confianza
                </span>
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
                Entrena situaciones frecuentes y conversaciones retadoras del servicio a la
                ciudadanía con personas simuladas, pistas de apoyo y retroalimentación privada.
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

            <figure className="mt-8 overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
                  <span>Simulador conversacional · Práctica guiada por chat o voz</span>
                </div>
                <span className="rounded-full border border-border bg-background px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                  Datos de demostración
                </span>
              </div>
              <img
                src="/capturas/simulador-conversacion.png"
                alt="Captura del simulador de Emple-a mostrando una conversación práctica con un ciudadano simulado, medidor de estado de ánimo y pistas de apoyo privadas"
                loading="lazy"
                className="block w-full object-cover"
              />
              <figcaption className="border-t border-border px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                El servidor observa en tiempo real cómo evoluciona el estado de ánimo de la persona
                simulada, puede pedir pistas a Sofía cuando lo necesite y recibe su
                retroalimentación privada al cerrar el ejercicio.
              </figcaption>
            </figure>

            <div className="mt-10">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div className="grid max-w-2xl gap-1.5">
                  <h3 className="text-base font-extrabold tracking-tight text-foreground sm:text-lg">
                    Cómo funciona el simulacro, el juez y la retroalimentación.
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Cada conversación combina al ciudadano simulado con reglas deterministas y un
                    juez estructurado sobre las 6 conductas del Manual V3: entrega 1 fortaleza y
                    máximo 2 mejoras privadas, sin mostrar calificaciones numéricas al servidor.
                  </p>
                </div>

                <a
                  href="/flujo-simulador/index.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors duration-150 hover:border-foreground"
                >
                  <span>Abrir diagrama aparte</span>
                  <ArrowUpRight aria-hidden="true" className="size-3.5" />
                </a>
              </div>

              <div className="mt-5 overflow-hidden rounded-2xl border border-border bg-brand-foreground shadow-xs">
                <iframe
                  src="/flujo-simulador/index.html"
                  title="Diagrama interactivo del flujo del simulador, el juez de práctica y la entrega de retroalimentación privada"
                  loading="lazy"
                  className="block h-[585px] w-full border-0 sm:h-[545px]"
                />
              </div>

              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Toca cualquier recorrido superior o selecciona un nodo del diagrama para ver cómo
                reacciona el ciudadano por voz o texto, cómo decide el juez ante tensión o negativa
                y cómo se aísla la nota numérica para la cola de mentora.
              </p>
            </div>
          </section>

          {/* 03 · Asistente de WhatsApp y capa de filtrado de datos */}
          <section
            id="asistente"
            aria-labelledby="titulo-asistente"
            className="scroll-mt-16 border-t border-border px-5 py-12 sm:px-9 lg:scroll-mt-0 lg:px-12 lg:py-16"
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="grid max-w-2xl gap-2">
                <span className="font-mono text-xs tabular-nums text-muted-foreground">03</span>
                <h2
                  id="titulo-asistente"
                  className="text-xl font-extrabold tracking-tight sm:text-2xl"
                >
                  Asistente de WhatsApp y filtrado de datos por capas.
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Quien atiende en punto de servicio puede escribir o enviar una nota de voz sin
                  salir de WhatsApp. Antes de consultar fuentes oficiales o redactar una respuesta,
                  cada mensaje pasa por capas de privacidad, consentimiento y enrutamiento de mínimo
                  privilegio.
                </p>
              </div>

              <a
                href="/flujo-bot/index.html"
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors duration-150 hover:border-foreground"
              >
                <span>Abrir diagrama aparte</span>
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </a>
            </div>

            <div className="mt-7 overflow-hidden rounded-2xl border border-border bg-brand-foreground shadow-xs">
              <iframe
                src="/flujo-bot/index.html"
                title="Diagrama interactivo del flujo multicapa de filtrado y enrutamiento de datos del asistente de Emple-a"
                loading="lazy"
                className="block h-[585px] w-full border-0 sm:h-[545px]"
              />
            </div>

            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Toca cualquier recorrido superior o selecciona un nodo del diagrama para ver cómo se
              protegen los datos personales, cómo se decide qué fuente oficial abrir y cómo se
              aíslan las métricas agregadas.
            </p>
          </section>

          {/* 04 · Plataforma y cruce de datos para indicadores de confianza */}
          <section
            id="plataforma"
            aria-labelledby="titulo-plataforma"
            className="scroll-mt-16 border-t border-border px-5 py-12 sm:px-9 lg:scroll-mt-0 lg:px-12 lg:py-16"
          >
            <div className="grid max-w-2xl gap-2">
              <span className="font-mono text-xs tabular-nums text-muted-foreground">04</span>
              <h2
                id="titulo-plataforma"
                className="text-xl font-extrabold tracking-tight sm:text-2xl"
              >
                Formación, bienestar e indicadores de confianza en un solo lugar.
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Servidores públicos, equipos entrenadores y líderes de entidad trabajan con el mismo
                lenguaje de cuidado, respetando siempre la privacidad individual.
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

            <div className="mt-9 grid gap-6 lg:grid-cols-2">
              <figure className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5 text-xs">
                  <span className="font-semibold text-foreground">
                    Cruce agregado para indicador de confianza
                  </span>
                  <span className="rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    Datos de demostración
                  </span>
                </div>
                <img
                  src="/capturas/cruce-entidades.png"
                  alt="Captura del panel de Catarsis mostrando sentimiento predominante, satisfacción y seguimiento agregado por entidad a partir de 5 o más notas autorizadas"
                  loading="lazy"
                  className="block h-auto w-full"
                />
                <figcaption className="flex-1 border-t border-border px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                  Cruce entre notas de voz autorizadas por WhatsApp y entidad asignada: solo muestra
                  indicadores agregados cuando hay 5 o más respuestas, sin nombres ni textos
                  individuales.
                </figcaption>
              </figure>

              <figure className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5 text-xs">
                  <span className="font-semibold text-foreground">
                    Ruta personal y constancia de práctica
                  </span>
                  <span className="rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    Datos de demostración
                  </span>
                </div>
                <img
                  src="/capturas/ruta-aprendizaje.png"
                  alt="Captura de Mi ruta de aprendizaje mostrando racha semanal de práctica, comodines y siguiente actividad sugerida"
                  loading="lazy"
                  className="block h-auto w-full"
                />
                <figcaption className="flex-1 border-t border-border px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                  Cada servidor ve su ritmo semanal, retoma su siguiente paso formativo y consulta
                  sesiones o guías sin presión ni tablas de comparación.
                </figcaption>
              </figure>
            </div>
          </section>

          {/* 05 · Marco normativo y reglas */}
          <section
            id="normativa"
            aria-labelledby="titulo-normativa"
            className="scroll-mt-16 border-t border-border px-5 py-12 sm:px-9 lg:scroll-mt-0 lg:px-12 lg:py-16"
          >
            <div className="grid max-w-2xl gap-2">
              <span className="font-mono text-xs tabular-nums text-muted-foreground">05</span>
              <h2
                id="titulo-normativa"
                className="text-xl font-extrabold tracking-tight sm:text-2xl"
              >
                Marco normativo y reglas que no se negocian.
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Cada decisión técnica y pedagógica de Emple-a responde a las normas de protección de
                datos, transparencia, gobierno digital y servicio ciudadano vigentes en Colombia.
              </p>
            </div>

            <ol className="mt-8 divide-y divide-border border-y border-border">
              {NORMATIVA_Y_REGLAS.map((regla) => (
                <li
                  key={regla.numero}
                  className="grid gap-1 py-4 sm:grid-cols-[2.5rem_16.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-4"
                >
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {regla.numero}
                  </span>
                  <span className="text-sm font-bold text-foreground">{regla.titulo}</span>
                  <span className="text-sm leading-relaxed text-muted-foreground">
                    {regla.detalle}
                  </span>
                </li>
              ))}
            </ol>

            <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
              <span>Emple-a · Cuidadores de la Confianza</span>
              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="/flujo-simulador/index.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring rounded-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  Flujo del simulador
                </a>
                <a
                  href="/flujo-bot/index.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring rounded-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  Flujo de datos
                </a>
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
