import { useAtomSet } from "@effect/atom-react";
import { DESCRIPCION_ROL, NOMBRE_ROL, type RolUsuario } from "@govtech/domain/auth";
import {
  AppHeader,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Label,
  Notice,
  cn,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import { GraduationCap, LogIn, ShieldCheck, UserCheck, UserPlus } from "lucide-react";
import type { FormEvent } from "react";
import { refrescarSesionAtom } from "./atoms.ts";
import { loginMachine } from "./login-machine.ts";

interface AccesoDemo {
  readonly rol: RolUsuario;
  readonly correo: string;
  readonly contrasena: string;
}

const ACCESOS_DEMO: ReadonlyArray<AccesoDemo> = [
  { rol: "servidor", correo: "servidor@bogota.gov.co", contrasena: "Cuidadores2026!" },
  { rol: "entrenador", correo: "entrenador@bogota.gov.co", contrasena: "Cuidadores2026!" },
  { rol: "admin", correo: "admin@bogota.gov.co", contrasena: "Cuidadores2026!" },
];

function IconoRol({ rol }: { rol: RolUsuario }) {
  if (rol === "admin") return <ShieldCheck aria-hidden="true" className="size-5" />;
  if (rol === "entrenador") return <GraduationCap aria-hidden="true" className="size-5" />;
  return <UserCheck aria-hidden="true" className="size-5" />;
}

/**
 * Better Auth sign-in and servidor self-registration screen with one-click demo access for the
 * three roles (`servidor`, `entrenador`, `admin`).
 */
export function PantallaLogin() {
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

  const enviando = estado.matches("enviando");
  const esRegistro = estado.context.modo === "registro";

  const alEnviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    enviar({ type: "enviar" });
  };

  return (
    <div className="min-h-svh bg-background text-foreground">
      <AppHeader className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-3 sm:px-7">
        <div className="inline-flex items-center gap-3">
          <img
            src="/logo-cuidadores.png"
            alt="Logo Cuidadores de Bogotá"
            className="size-11 shrink-0 rounded-full object-cover shadow-xs ring-2 ring-brand-foreground/15"
          />
          <span className="grid leading-tight">
            <span className="text-lg font-extrabold tracking-tight sm:text-xl">
              Ruta del Cuidador
            </span>
            <span className="text-xs font-semibold opacity-90 sm:text-sm">
              Cuidadores de Bogotá · Plataforma de formación
            </span>
          </span>
        </div>
        <Badge variant="secondary">Acceso seguro</Badge>
      </AppHeader>

      <main
        id="contenido-principal"
        className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-10 sm:px-7 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start"
      >
        <Card>
          <CardHeader className="grid gap-3">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-sunken p-1">
              <button
                type="button"
                onClick={() => enviar({ type: "modo", modo: "entrar" })}
                className={cn(
                  "focus-ring min-h-10 rounded-lg px-3 text-sm font-extrabold transition-colors",
                  !esRegistro
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => enviar({ type: "modo", modo: "registro" })}
                className={cn(
                  "focus-ring min-h-10 rounded-lg px-3 text-sm font-extrabold transition-colors",
                  esRegistro
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Crear cuenta
              </button>
            </div>
            <CardTitle className="text-2xl">
              {esRegistro ? "Registro de servidor público" : "Ingresa a la plataforma"}
            </CardTitle>
            <CardDescription>
              {esRegistro
                ? "Las cuentas nuevas se crean con el rol de Servidor público. Un administrador puede cambiar tu rol."
                : "Usa tu correo y contraseña para entrar según tu rol (servidor, entrenador o administrador)."}
            </CardDescription>
          </CardHeader>

          <CardContent className="grid gap-5">
            {estado.context.error === null ? null : (
              <Notice variant="danger" title="No pudimos continuar">
                {estado.context.error}
              </Notice>
            )}

            <form className="grid gap-4" onSubmit={alEnviar} noValidate>
              {esRegistro ? (
                <Field>
                  <Label htmlFor="login-nombre">Nombre completo</Label>
                  <Input
                    id="login-nombre"
                    name="nombre"
                    type="text"
                    autoComplete="name"
                    placeholder="Ej. Laura Gómez"
                    value={estado.context.nombre}
                    onChange={(evento) =>
                      enviar({ type: "campo", campo: "nombre", valor: evento.target.value })
                    }
                    disabled={enviando}
                    required
                  />
                </Field>
              ) : null}

              <Field>
                <Label htmlFor="login-correo">Correo electrónico</Label>
                <Input
                  id="login-correo"
                  name="correo"
                  type="email"
                  autoComplete="email"
                  placeholder="nombre@bogota.gov.co"
                  value={estado.context.correo}
                  onChange={(evento) =>
                    enviar({ type: "campo", campo: "correo", valor: evento.target.value })
                  }
                  disabled={enviando}
                  required
                />
              </Field>

              <Field>
                <Label htmlFor="login-contrasena">Contraseña</Label>
                <Input
                  id="login-contrasena"
                  name="contrasena"
                  type="password"
                  autoComplete={esRegistro ? "new-password" : "current-password"}
                  placeholder="Mínimo 8 caracteres"
                  value={estado.context.contrasena}
                  onChange={(evento) =>
                    enviar({ type: "campo", campo: "contrasena", valor: evento.target.value })
                  }
                  disabled={enviando}
                  required
                />
              </Field>

              <Button type="submit" disabled={enviando} className="w-full">
                {esRegistro ? <UserPlus aria-hidden="true" /> : <LogIn aria-hidden="true" />}
                {enviando
                  ? "Verificando acceso..."
                  : esRegistro
                    ? "Crear cuenta de servidor"
                    : "Entrar"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <section aria-labelledby="demo-roles" className="grid gap-4">
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 id="demo-roles" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Acceso por rol
              </h1>
              <Badge variant="info">Datos de demostración</Badge>
            </div>
            <p className="text-muted-foreground">
              La plataforma separa las vistas según el rol de cada persona. Por motivos de la
              hackathon dejamos disponibles estas cuentas de prueba: puedes entrar a cualquiera de
              los tres perfiles con un clic para conocer la herramienta y facilitar esa parte.
            </p>
          </div>

          <div className="grid gap-3">
            {ACCESOS_DEMO.map((cuenta) => (
              <Card key={cuenta.rol}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-5">
                  <div className="grid gap-1">
                    <div className="flex items-center gap-2">
                      <span className="grid size-9 place-items-center rounded-lg bg-foreground text-background">
                        <IconoRol rol={cuenta.rol} />
                      </span>
                      <div>
                        <p className="font-extrabold">{NOMBRE_ROL[cuenta.rol]}</p>
                        <p className="text-xs text-muted-foreground">
                          {cuenta.correo} · clave: <code>{cuenta.contrasena}</code>
                        </p>
                      </div>
                    </div>
                    <p className="max-w-md text-sm text-muted-foreground">
                      {DESCRIPCION_ROL[cuenta.rol]}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={enviando}
                    onClick={() =>
                      enviar({
                        type: "entrarDemo",
                        correo: cuenta.correo,
                        contrasena: cuenta.contrasena,
                      })
                    }
                  >
                    Entrar como {NOMBRE_ROL[cuenta.rol]}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          <Notice variant="info" title="Privacidad en las prácticas">
            El resultado individual de cada práctica en el simulador es privado del servidor. Los
            entrenadores solo ven cifras agregadas y el catálogo de contenidos; el administrador
            solo gestiona usuarios y roles.
          </Notice>
        </section>
      </main>
    </div>
  );
}
