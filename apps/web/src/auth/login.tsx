import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { NOMBRE_ROL, type RolUsuario } from "@govtech/domain/auth";
import { Button, Cloth, Field, Input, Label, PasswordInput, Spinner, cn } from "@govtech/ui";
import { useMachine } from "@xstate/react";
import { ArrowLeft, ArrowRight, ArrowUpRight, MessageCircle } from "lucide-react";
import type { FormEvent } from "react";
import { BotonTema } from "../boton-tema.tsx";
import { vistaAtom } from "../catalogo/atoms.ts";
import { ENLACE_WHATSAPP_BOT } from "../enlaces.ts";
import { refrescarSesionAtom } from "./atoms.ts";
import { loginMachine } from "./login-machine.ts";
import { PortadaPublica } from "./portada.tsx";

interface AccesoDemo {
  readonly rol: RolUsuario;
  readonly correo: string;
  readonly contrasena: string;
}

const CLAVE_DEMO = "Cuidadores2026!";

const ACCESOS_DEMO = [
  { rol: "servidor", correo: "servidor@bogota.gov.co", contrasena: CLAVE_DEMO },
  { rol: "lider", correo: "lider@bogota.gov.co", contrasena: CLAVE_DEMO },
  {
    rol: "entrenador",
    correo: "entrenador@bogota.gov.co",
    contrasena: CLAVE_DEMO,
  },
  { rol: "admin", correo: "admin@bogota.gov.co", contrasena: CLAVE_DEMO },
] as const satisfies ReadonlyArray<AccesoDemo>;

interface FilaDemoProps {
  readonly cuenta: AccesoDemo;
  readonly bloqueado: boolean;
  readonly activa: boolean;
  readonly alEntrar: (cuenta: AccesoDemo) => void;
}

/** Una credencial de prueba; al pulsarla se completa el formulario paso a paso. */
function FilaDemo({ cuenta, bloqueado, activa, alEntrar }: FilaDemoProps) {
  return (
    <button
      type="button"
      disabled={bloqueado}
      aria-busy={activa}
      onClick={() => alEntrar(cuenta)}
      aria-label={`Acceder como ${NOMBRE_ROL[cuenta.rol]}`}
      className={cn(
        "group/demo focus-ring relative flex w-full cursor-pointer items-center justify-between gap-3 px-2.5 py-2.5 text-left transition-colors duration-150",
        activa
          ? "bg-card/85 text-foreground"
          : "bg-transparent hover:bg-card/70 disabled:cursor-not-allowed disabled:opacity-50",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-2 left-0 w-0.5 rounded-r transition-opacity duration-150",
          activa ? "bg-brand opacity-100" : "bg-foreground opacity-0 group-hover/demo:opacity-100",
        )}
      />

      <span className="grid min-w-0 gap-0.5 leading-tight">
        <span className="text-sm font-bold text-foreground">{NOMBRE_ROL[cuenta.rol]}</span>
        <span className="truncate font-mono text-xs text-muted-foreground transition-colors duration-150 group-hover/demo:text-foreground/80">
          {cuenta.correo}
        </span>
      </span>

      <span className="shrink-0 text-muted-foreground transition-colors duration-150 group-hover/demo:text-foreground">
        {activa ? (
          <Spinner size="xs" />
        ) : (
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 transition-transform duration-150 group-hover/demo:translate-x-0.5 group-hover/demo:-translate-y-0.5"
          />
        )}
      </span>
    </button>
  );
}

/**
 * Dedicated Better Auth sign-in page (`?vista=acceder`). Accounts are created by an administrator,
 * so there is no self-registration.
 */
export function PantallaAutenticacion() {
  const refrescarSesion = useAtomSet(refrescarSesionAtom);
  const [estado, enviar] = useMachine(loginMachine, {
    input: {
      alAutenticar: () => {
        window.history.pushState({}, "", "?");
        window.dispatchEvent(new PopStateEvent("popstate"));
        refrescarSesion();
      },
    },
  });

  const llenandoCorreo = estado.matches("autocompletandoCorreo");
  const enPausaContrasena = estado.matches("pausaContrasena");
  const llenandoContrasena = estado.matches("autocompletandoContrasena");
  const enPausaClic = estado.matches("pausaClic");
  const confirmandoDemo = estado.matches("confirmandoDemo");
  const enviando = estado.matches("enviando");
  const autocompletando =
    llenandoCorreo || enPausaContrasena || llenandoContrasena || enPausaClic || confirmandoDemo;
  const ocupado = autocompletando || enviando;
  const rolDemoActivo = estado.context.demoActiva?.rol ?? null;

  const alEnviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    enviar({ type: "enviar" });
  };

  const entrarDemo = (cuenta: AccesoDemo) => {
    const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (movimientoReducido) {
      enviar({
        type: "entrarDemo",
        correo: cuenta.correo,
        contrasena: cuenta.contrasena,
      });
      return;
    }
    enviar({
      type: "autocompletarDemo",
      rol: cuenta.rol,
      correo: cuenta.correo,
      contrasena: cuenta.contrasena,
    });
  };

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-4 px-5 sm:px-8">
          <a
            href="?"
            className="group/volver focus-ring inline-flex items-center gap-2 rounded-md text-xs font-bold text-muted-foreground transition-colors duration-150 hover:text-foreground"
          >
            <ArrowLeft
              aria-hidden="true"
              className="size-3.5 transition-transform duration-150 group-hover/volver:-translate-x-0.5"
            />
            <span>Volver</span>
          </a>

          <BotonTema />
        </div>
      </header>

      <main
        id="contenido-principal"
        className="mx-auto flex w-full max-w-[60rem] flex-1 flex-col justify-center px-5 py-10 sm:px-6 sm:py-14"
      >
        <div className="grid gap-10 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1.5 motion-safe:duration-200 motion-safe:fill-mode-both lg:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] lg:items-center lg:gap-12">
          <section className="grid gap-6">
            <div className="grid gap-5">
              <a
                href="?"
                className="focus-ring inline-flex w-fit items-center gap-2.5 rounded-md text-left"
              >
                <img
                  src="/logo-cuidadores-corazon.png"
                  alt="Logo Emplea-a, Cuidadores de la Confianza"
                  className="size-8 shrink-0 object-contain"
                />
                <span className="grid leading-tight">
                  <span className="text-base font-extrabold tracking-tight text-foreground">
                    Emplea-a
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">
                    Cuidadores de la Confianza
                  </span>
                </span>
              </a>

              <div className="grid gap-1">
                <h1 className="text-2xl font-extrabold tracking-[-0.025em]">Acceder</h1>
                <p className="text-sm text-muted-foreground">
                  Entra con tu correo de Bogotá y tu clave.
                </p>
              </div>
            </div>

            <form className="grid gap-4" onSubmit={alEnviar} noValidate>
              <Field>
                <Label htmlFor="login-correo">Correo electrónico</Label>
                <Input
                  id="login-correo"
                  name="correo"
                  type="email"
                  autoComplete="email"
                  placeholder="servidor@bogota.gov.co"
                  value={estado.context.correo}
                  onChange={(evento) =>
                    enviar({
                      type: "campo",
                      campo: "correo",
                      valor: evento.target.value,
                    })
                  }
                  readOnly={autocompletando}
                  disabled={enviando}
                  className={cn(
                    "transition-[border-color,box-shadow] duration-150",
                    llenandoCorreo && "border-foreground ring-2 ring-foreground/10",
                  )}
                  required
                />
              </Field>

              <Field>
                <Label htmlFor="login-contrasena">Clave</Label>
                <PasswordInput
                  id="login-contrasena"
                  name="contrasena"
                  autoComplete="current-password"
                  placeholder="Tu clave"
                  value={estado.context.contrasena}
                  onValueChange={(valor) => enviar({ type: "campo", campo: "contrasena", valor })}
                  readOnly={autocompletando}
                  disabled={enviando}
                  className={cn(
                    "transition-[border-color,box-shadow] duration-150",
                    llenandoContrasena && "border-foreground ring-2 ring-foreground/10",
                  )}
                  required
                />
              </Field>

              <Button
                type="submit"
                disabled={ocupado && !confirmandoDemo}
                aria-busy={enviando || confirmandoDemo}
                className={cn(
                  "w-full transition-[transform,background-color,border-color] duration-150",
                  confirmandoDemo
                    ? "scale-[0.985] border-primary-active bg-primary-active"
                    : "active:scale-[0.985]",
                )}
              >
                {enviando ? (
                  <>
                    <Spinner size="sm" />
                    Verificando…
                  </>
                ) : (
                  <>
                    <span>Acceder</span>
                    <ArrowRight
                      aria-hidden="true"
                      className={cn(
                        "size-4 transition-transform duration-150",
                        confirmandoDemo && "translate-x-0.5",
                      )}
                    />
                  </>
                )}
              </Button>
            </form>
          </section>

          <div
            aria-hidden="true"
            className="h-px w-full bg-border lg:h-full lg:w-px lg:self-stretch"
          />

          <Cloth
            pin="top"
            wind={0.14}
            stiffness={0.58}
            settle={0.42}
            drag
            float={false}
            brush={0.32}
            light={0.45}
            sheen={0.25}
            weave={0.18}
            shadow={0.28}
            cornerRadius={16}
            perspective={1600}
            speed={0.85}
            backing="auto"
            className="min-h-[25.5rem] w-full"
          >
            <section
              aria-labelledby="credenciales-demo"
              className="flex h-full flex-col justify-center gap-4 p-4 sm:p-5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2
                  id="credenciales-demo"
                  className="text-xs font-extrabold tracking-wide text-foreground uppercase"
                >
                  Credenciales de prueba
                </h2>
                <span className="font-mono text-[11px] text-muted-foreground">
                  Datos de demostración
                </span>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                Visibles solo durante la hackathon. Elige un rol para completar y acceder.
              </p>

              <ul className="divide-y divide-border border-y border-border">
                {ACCESOS_DEMO.map((cuenta) => (
                  <li key={cuenta.rol}>
                    <FilaDemo
                      cuenta={cuenta}
                      bloqueado={ocupado}
                      activa={rolDemoActivo === cuenta.rol && ocupado}
                      alEntrar={entrarDemo}
                    />
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Clave común</span>
                <code className="font-mono text-foreground/85">{CLAVE_DEMO}</code>
              </div>
            </section>
          </Cloth>
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
          <span>¿Prefieres practicar por chat?</span>
          <a
            href={ENLACE_WHATSAPP_BOT}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring inline-flex items-center gap-1.5 rounded-md font-bold text-foreground underline-offset-4 hover:underline"
          >
            <MessageCircle aria-hidden="true" className="size-3.5" />
            <span>Escribir por WhatsApp</span>
          </a>
        </footer>
      </main>
    </div>
  );
}

/**
 * Pantalla de entrada sin sesión: la portada pública por defecto y el acceso en `?vista=acceder`.
 */
export function PantallaLogin() {
  const vista = useAtomValue(vistaAtom);
  if (vista === "acceder") {
    return <PantallaAutenticacion />;
  }
  return <PortadaPublica />;
}
