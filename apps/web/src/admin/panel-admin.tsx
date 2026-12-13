import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { NOMBRE_ROL, RolUsuario, type UsuarioAutenticado } from "@govtech/domain/auth";
import {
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
  PasswordInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Spinner,
  avisoError,
  cn,
} from "@govtech/ui";
import { esTelefonoValido, normalizarTelefono } from "@govtech/utils";
import { useMachine } from "@xstate/react";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Schema from "effect/Schema";
import {
  Ban,
  CheckCircle2,
  Phone,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import type { FormEvent } from "react";
import {
  alternarBloqueoAdminAtom,
  cambiarRolAdminAtom,
  crearUsuarioAdminAtom,
  eliminarUsuarioAdminAtom,
  usuariosAdminAtom,
} from "../auth/atoms.ts";
import { Titulo } from "../catalogo/comunes.tsx";
import { EsqueletoDirectorio } from "../catalogo/esqueletos.tsx";
import { TarjetaSentimientosCompacta } from "../catalogo/sentimientos-panel.tsx";
import {
  type FiltroRolAdmin,
  adminMachine,
  filtrarUsuarios,
  validarNuevoUsuario,
} from "./admin-machine.ts";
import { avisarExit } from "../avisos.ts";
import {
  asignarEntidadAtom,
  asignarTelefonoAtom,
  entidadesAtom,
  miembrosEntidadAtom,
  telefonosAdminAtom,
} from "../catalogo/atoms.ts";

const decodificarRol = Schema.decodeUnknownOption(RolUsuario);

const fechaCorta = (iso: string | undefined): string => {
  if (iso === undefined) return "—";
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime())
    ? iso
    : new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" }).format(fecha);
};

function ResumenRoles({ usuarios }: { usuarios: ReadonlyArray<UsuarioAutenticado> }) {
  const servidores = usuarios.filter((u) => u.role === "servidor").length;
  const lideres = usuarios.filter((u) => u.role === "lider").length;
  const entrenadores = usuarios.filter((u) => u.role === "entrenador").length;
  const admins = usuarios.filter((u) => u.role === "admin").length;
  const bloqueados = usuarios.filter((u) => u.banned === true).length;

  const tarjetas: ReadonlyArray<{ readonly etiqueta: string; readonly valor: number }> = [
    { etiqueta: "Total usuarios", valor: usuarios.length },
    { etiqueta: "Servidores públicos", valor: servidores },
    { etiqueta: "Líderes de entidad", valor: lideres },
    { etiqueta: "Entrenadores", valor: entrenadores },
    { etiqueta: "Administradores", valor: admins },
    { etiqueta: "Bloqueados", valor: bloqueados },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {tarjetas.map((item) => (
        <Card key={item.etiqueta}>
          <CardHeader className="grid gap-1 py-4">
            <CardDescription className="text-xs font-extrabold uppercase tracking-wide">
              {item.etiqueta}
            </CardDescription>
            <CardTitle className="text-2xl font-extrabold">{String(item.valor)}</CardTitle>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}

function MensajeMutacion() {
  const crear = useAtomValue(crearUsuarioAdminAtom);
  const cambiarRol = useAtomValue(cambiarRolAdminAtom);
  const bloqueo = useAtomValue(alternarBloqueoAdminAtom);
  const eliminar = useAtomValue(eliminarUsuarioAdminAtom);

  if (AsyncResult.isFailure(crear)) {
    return (
      <Notice variant="danger" title="No se pudo crear el usuario">
        Verifica que el correo no esté registrado y que tu sesión siga activa.
      </Notice>
    );
  }
  if (AsyncResult.isFailure(cambiarRol)) {
    return (
      <Notice variant="danger" title="No se pudo cambiar el rol">
        Intenta nuevamente o recarga la lista de usuarios.
      </Notice>
    );
  }
  if (AsyncResult.isFailure(bloqueo)) {
    return (
      <Notice variant="danger" title="No se pudo actualizar el estado de acceso">
        Intenta nuevamente o recarga la lista de usuarios.
      </Notice>
    );
  }
  if (AsyncResult.isFailure(eliminar)) {
    return (
      <Notice variant="danger" title="No se pudo eliminar el usuario">
        Intenta nuevamente o recarga la lista de usuarios.
      </Notice>
    );
  }
  if (AsyncResult.isSuccess(crear)) {
    return (
      <Notice variant="good" title="Usuario creado">
        Se registró a {crear.value.name} ({crear.value.email}) con el rol{" "}
        {NOMBRE_ROL[crear.value.role]}.
      </Notice>
    );
  }
  return null;
}

const OPCIONES_FILTRO: ReadonlyArray<{
  readonly valor: FiltroRolAdmin;
  readonly etiqueta: string;
}> = [
  { valor: "todos", etiqueta: "Todos" },
  { valor: "servidor", etiqueta: "Servidores" },
  { valor: "lider", etiqueta: "Líderes" },
  { valor: "entrenador", etiqueta: "Entrenadores" },
  { valor: "admin", etiqueta: "Administradores" },
];

const SIN_ENTIDAD = "ninguna";

/** Which entity a person belongs to; it decides what a leader sees and who joins their sessions. */
function SelectorEntidad({ usuarioId, nombre }: { usuarioId: string; nombre: string }) {
  const entidades = useAtomValue(entidadesAtom);
  const miembros = useAtomValue(miembrosEntidadAtom);
  const asignar = useAtomSet(asignarEntidadAtom, { mode: "promiseExit" });
  if (!AsyncResult.isSuccess(entidades) || !AsyncResult.isSuccess(miembros)) {
    return AsyncResult.isInitial(entidades) || AsyncResult.isInitial(miembros) ? (
      <Skeleton className="h-9 w-56 rounded-lg" />
    ) : null;
  }
  const actual =
    miembros.value.find((miembro) => miembro.usuarioId === usuarioId)?.entidad ?? SIN_ENTIDAD;
  const opciones = [
    { value: SIN_ENTIDAD, label: "Sin entidad" },
    ...entidades.value.map((entidad) => ({ value: entidad.codigo, label: entidad.nombre })),
  ];
  return (
    <div className="w-56">
      <Label htmlFor={`entidad-${usuarioId}`} className="sr-only">
        Entidad de {nombre}
      </Label>
      <Select
        value={actual}
        items={opciones}
        onValueChange={(valor) => {
          if (valor === null || valor === actual) {
            return;
          }
          void asignar({ usuarioId, entidad: valor === SIN_ENTIDAD ? null : valor }).then((exit) =>
            avisarExit(exit, {
              exito: "Entidad actualizada",
              error: "No se pudo cambiar la entidad",
            }),
          );
        }}
      >
        <SelectTrigger id={`entidad-${usuarioId}`} size="sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {opciones.map((opcion) => (
            <SelectItem key={opcion.value} value={opcion.value}>
              {opcion.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const leerTextoCampo = Schema.decodeUnknownOption(Schema.String);

/**
 * Links a user's WhatsApp phone number so incoming voice catharses automatically associate with
 * this account and their entity/supervisor. Uses an uncontrolled form keyed by the current phone
 * so no React local state is needed.
 */
function SelectorTelefono({ usuarioId, nombre }: { usuarioId: string; nombre: string }) {
  const telefonos = useAtomValue(telefonosAdminAtom);
  const asignar = useAtomSet(asignarTelefonoAtom, { mode: "promiseExit" });
  if (!AsyncResult.isSuccess(telefonos)) {
    return AsyncResult.isInitial(telefonos) ? <Skeleton className="h-9 w-44 rounded-lg" /> : null;
  }
  const actual = telefonos.value.find((vinculo) => vinculo.usuarioId === usuarioId)?.telefono ?? "";

  const alGuardar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const valor = Option.getOrElse(
      leerTextoCampo(new FormData(evento.currentTarget).get("telefono")),
      () => "",
    ).trim();
    if (valor === actual) {
      return;
    }
    if (valor === "") {
      void asignar({ usuarioId, telefono: null }).then((exit) =>
        avisarExit(exit, {
          exito: "Teléfono desvinculado",
          error: "No se pudo desvincular el teléfono",
        }),
      );
      return;
    }
    const normalizado = normalizarTelefono(valor);
    if (!esTelefonoValido(normalizado)) {
      avisoError("Teléfono inválido", {
        descripcion: "Usa formato internacional, por ejemplo +573001234567.",
      });
      return;
    }
    void asignar({ usuarioId, telefono: normalizado }).then((exit) =>
      avisarExit(exit, {
        exito: "WhatsApp asignado",
        error: "No se pudo asignar el teléfono",
      }),
    );
  };

  return (
    <form key={`${usuarioId}:${actual}`} className="flex items-center gap-1.5" onSubmit={alGuardar}>
      <Label htmlFor={`telefono-${usuarioId}`} className="sr-only">
        WhatsApp de {nombre}
      </Label>
      <div className="relative w-44">
        <Phone
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id={`telefono-${usuarioId}`}
          name="telefono"
          type="tel"
          inputMode="tel"
          placeholder="+573001234567"
          defaultValue={actual}
          className="h-9 pl-8 text-xs"
        />
      </div>
      <Button type="submit" variant="outline" size="sm">
        Guardar
      </Button>
    </form>
  );
}

/**
 * Administrator user management screen backed by Better Auth's admin plugin: create users with
 * explicit roles (`servidor`, `entrenador`, `admin`), search/filter, change roles, ban/unban, and
 * remove accounts.
 */
export function PanelAdmin({ actual }: { actual: UsuarioAutenticado }) {
  const [estado, enviar] = useMachine(adminMachine);
  const lista = useAtomValue(usuariosAdminAtom);
  const crearUsuario = useAtomSet(crearUsuarioAdminAtom);
  const crearEstado = useAtomValue(crearUsuarioAdminAtom);
  const cambiarRol = useAtomSet(cambiarRolAdminAtom);
  const alternarBloqueo = useAtomSet(alternarBloqueoAdminAtom);
  const eliminarUsuario = useAtomSet(eliminarUsuarioAdminAtom);

  const creando = AsyncResult.isWaiting(crearEstado);

  const alCrear = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const error = validarNuevoUsuario(estado.context);
    if (error !== null) {
      enviar({ type: "errorFormulario", mensaje: error });
      return;
    }
    crearUsuario({
      nombre: estado.context.nombre.trim(),
      correo: estado.context.correo.trim(),
      contrasena: estado.context.contrasena,
      rol: estado.context.rol,
    });
    enviar({ type: "limpiarFormulario" });
  };

  return (
    <div className="grid gap-8">
      <Titulo
        descripcion="Administra las cuentas de la plataforma, asigna roles (servidor, líder de entidad, entrenador o administrador), entidades y teléfonos de WhatsApp, y consulta sentimientos agregados."
        acciones={
          <Badge variant="secondary">
            <ShieldCheck aria-hidden="true" />
            Administrador
          </Badge>
        }
      >
        Gestión de usuarios
      </Titulo>

      <MensajeMutacion />

      <TarjetaSentimientosCompacta usuario="revisor" />

      <Card>
        <CardHeader className="grid gap-1.5">
          <CardTitle className="flex items-center gap-2 text-xl">
            <UserPlus aria-hidden="true" className="size-5" />
            Crear nuevo usuario
          </CardTitle>
          <CardDescription>
            Registra una cuenta y elige su rol inicial. La contraseña temporal debe tener al menos 8
            caracteres.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {estado.context.errorFormulario === null ? null : (
            <Notice variant="danger" title="Revisa los datos">
              {estado.context.errorFormulario}
            </Notice>
          )}
          <form className="grid gap-4 md:grid-cols-2 lg:grid-cols-4" onSubmit={alCrear} noValidate>
            <Field>
              <Label htmlFor="admin-nombre">Nombre completo</Label>
              <Input
                id="admin-nombre"
                name="nombre"
                placeholder="Ej. Andrés Salgado"
                value={estado.context.nombre}
                onChange={(evento) =>
                  enviar({ type: "campo", campo: "nombre", valor: evento.target.value })
                }
                disabled={creando}
                required
              />
            </Field>

            <Field>
              <Label htmlFor="admin-correo">Correo electrónico</Label>
              <Input
                id="admin-correo"
                name="correo"
                type="email"
                placeholder="persona@bogota.gov.co"
                value={estado.context.correo}
                onChange={(evento) =>
                  enviar({ type: "campo", campo: "correo", valor: evento.target.value })
                }
                disabled={creando}
                required
              />
            </Field>

            <Field>
              <Label htmlFor="admin-contrasena">Contraseña temporal</Label>
              <PasswordInput
                id="admin-contrasena"
                name="contrasena"
                autoComplete="new-password"
                placeholder="Mínimo 8 caracteres"
                value={estado.context.contrasena}
                onValueChange={(valor) => enviar({ type: "campo", campo: "contrasena", valor })}
                disabled={creando}
                required
              />
            </Field>

            <Field>
              <Label htmlFor="admin-rol">Rol asignado</Label>
              <Select
                value={estado.context.rol}
                disabled={creando}
                onValueChange={(valor) => {
                  const rol = decodificarRol(valor);
                  if (Option.isSome(rol)) {
                    enviar({ type: "rolNuevo", rol: rol.value });
                  }
                }}
              >
                <SelectTrigger id="admin-rol">
                  <SelectValue placeholder="Elige un rol" />
                </SelectTrigger>
                <SelectContent>
                  {RolUsuario.literals.map((rol) => (
                    <SelectItem key={rol} value={rol}>
                      {NOMBRE_ROL[rol]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <div className="md:col-span-2 lg:col-span-4">
              <Button type="submit" disabled={creando} aria-busy={creando}>
                {creando ? <Spinner size="sm" /> : <UserPlus aria-hidden="true" />}
                {creando ? "Creando usuario…" : "Crear usuario"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {AsyncResult.match(lista, {
        onInitial: () => <EsqueletoDirectorio />,
        onFailure: () => (
          <Notice variant="danger" title="No pudimos cargar los usuarios">
            Verifica que iniciaste sesión con un usuario de rol Administrador.
          </Notice>
        ),
        onSuccess: ({ value }) => {
          const visibles = filtrarUsuarios(
            value.users,
            estado.context.busqueda,
            estado.context.filtroRol,
          );
          return (
            <div className="grid gap-6">
              <ResumenRoles usuarios={value.users} />

              <section aria-labelledby="directorio-usuarios" className="grid gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2
                    id="directorio-usuarios"
                    className="flex items-center gap-2 text-xl font-extrabold"
                  >
                    <Users aria-hidden="true" className="size-5" />
                    Directorio de usuarios ({String(visibles.length)} de {String(value.total)})
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative min-w-64 flex-1">
                    <Label htmlFor="buscar-usuarios" className="sr-only">
                      Buscar por nombre o correo
                    </Label>
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      id="buscar-usuarios"
                      type="search"
                      placeholder="Buscar por nombre o correo..."
                      className="pl-10"
                      value={estado.context.busqueda}
                      onChange={(evento) => enviar({ type: "buscar", valor: evento.target.value })}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por rol">
                    {OPCIONES_FILTRO.map((opcion) => (
                      <button
                        key={opcion.valor}
                        type="button"
                        aria-pressed={estado.context.filtroRol === opcion.valor}
                        onClick={() => enviar({ type: "filtrarRol", rol: opcion.valor })}
                        className={cn(
                          "focus-ring inline-flex min-h-10 items-center rounded-full border-2 px-3.5 text-sm font-bold",
                          estado.context.filtroRol === opcion.valor
                            ? "border-foreground bg-foreground text-background"
                            : "border-control bg-background hover:bg-sunken",
                        )}
                      >
                        {opcion.etiqueta}
                      </button>
                    ))}
                  </div>
                </div>

                {visibles.length === 0 ? (
                  <Notice variant="hint" title="Sin coincidencias">
                    Ningún usuario coincide con el filtro actual.
                  </Notice>
                ) : (
                  <div className="grid gap-3">
                    {visibles.map((usuario) => {
                      const esPropio = usuario.id === actual.id;
                      const estaBloqueado = usuario.banned === true;
                      const confirmando = estado.context.confirmandoEliminarId === usuario.id;

                      return (
                        <Card key={usuario.id}>
                          <CardContent className="grid gap-4 pt-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                            <div className="grid gap-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <strong className="text-lg font-extrabold">{usuario.name}</strong>
                                {esPropio ? <Badge variant="info">Tú</Badge> : null}
                                <Badge variant="secondary">{NOMBRE_ROL[usuario.role]}</Badge>
                                <Badge variant={estaBloqueado ? "destructive" : "good"}>
                                  {estaBloqueado ? "Bloqueado" : "Activo"}
                                </Badge>
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {usuario.email} · Creado: {fechaCorta(usuario.createdAt)}
                              </p>
                              {estaBloqueado && usuario.banReason ? (
                                <p className="text-xs font-semibold text-danger-foreground">
                                  Motivo de bloqueo: {usuario.banReason}
                                </p>
                              ) : null}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <div className="w-48">
                                <Label htmlFor={`rol-${usuario.id}`} className="sr-only">
                                  Rol de {usuario.name}
                                </Label>
                                <Select
                                  value={usuario.role}
                                  disabled={esPropio}
                                  onValueChange={(valor) => {
                                    const rol = decodificarRol(valor);
                                    if (Option.isSome(rol) && rol.value !== usuario.role) {
                                      cambiarRol({ userId: usuario.id, rol: rol.value });
                                    }
                                  }}
                                >
                                  <SelectTrigger id={`rol-${usuario.id}`} size="sm">
                                    <SelectValue placeholder="Elige un rol" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {RolUsuario.literals.map((rol) => (
                                      <SelectItem key={rol} value={rol}>
                                        {NOMBRE_ROL[rol]}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>

                              <SelectorEntidad usuarioId={usuario.id} nombre={usuario.name} />

                              <SelectorTelefono usuarioId={usuario.id} nombre={usuario.name} />

                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={esPropio}
                                onClick={() =>
                                  alternarBloqueo({
                                    userId: usuario.id,
                                    bloquear: !estaBloqueado,
                                    motivo: "Acceso suspendido por administración",
                                  })
                                }
                              >
                                {estaBloqueado ? (
                                  <>
                                    <CheckCircle2 aria-hidden="true" />
                                    Reactivar
                                  </>
                                ) : (
                                  <>
                                    <Ban aria-hidden="true" />
                                    Bloquear
                                  </>
                                )}
                              </Button>

                              {esPropio ? null : confirmando ? (
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => {
                                      eliminarUsuario(usuario.id);
                                      enviar({ type: "cancelarEliminar" });
                                    }}
                                  >
                                    Confirmar
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => enviar({ type: "cancelarEliminar" })}
                                  >
                                    Cancelar
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    enviar({ type: "pedirEliminar", userId: usuario.id })
                                  }
                                >
                                  <Trash2 aria-hidden="true" />
                                  Eliminar
                                </Button>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          );
        },
      })}
    </div>
  );
}
