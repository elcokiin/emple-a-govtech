import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { CodigoCompetencia, type EjeConTemas, TipoPermiso } from "@govtech/domain/catalogo";
import {
  Button,
  Choice,
  ChoiceGroup,
  Field,
  FieldNote,
  Input,
  Label,
  NativeSelect,
  NativeSelectOption,
  Notice,
  Steps,
  Textarea,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import * as Cause from "effect/Cause";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import type { ReactNode } from "react";
import { ErrorCatalogo, type UsuarioPrueba } from "./api.ts";
import { crearMaterialAtom, ejesAtom } from "./atoms.ts";
import { NOMBRE_CICLO, NOMBRE_COMPETENCIA, Resultado, Titulo } from "./comunes.tsx";
import {
  type CampoMaterial,
  MIMES_EVIDENCIA,
  MIMES_POR_TIPO,
  type NuevoMaterialContext,
  type NuevoMaterialEvent,
  type TipoMaterial,
  datosDelMaterial,
  faltaEnDatos,
  faltaEnMaterial,
  faltaEnPermiso,
  nuevoMaterialMachine,
  permisoDelMaterial,
} from "./nuevo-material-machine.ts";
import { useEnlace } from "./navegacion.tsx";

type Enviar = (evento: NuevoMaterialEvent) => void;

const PASOS = ["Datos", "Material", "Permiso de uso", "Revisar y enviar"];
const ESTADOS = ["datos", "material", "permiso", "revision"] as const;
const TIPOS: ReadonlyArray<readonly [TipoMaterial, string]> = [
  ["video", "Video de YouTube"],
  ["presentacion", "Presentación (PDF o PPTX)"],
  ["documento", "Documento (PDF o DOCX)"],
  ["enlace", "Enlace externo"],
];
const NOMBRE_PERMISO = {
  propio_ddcs: "Material propio de la DDCS",
  aliado_autorizado: "Un aliado o experto lo autoriza",
  licencia_abierta: "Licencia abierta (por ejemplo, Creative Commons)",
  plataforma_externa: "Plataforma externa (YouTube, sitio web)",
  autorizacion_imagen: "Autorización de imagen de una persona que aparece",
} satisfies { readonly [Tipo in typeof TipoPermiso.Type]: string };

function Faltantes({ lista }: { lista: ReadonlyArray<string> }) {
  return lista.length === 0 ? null : (
    <Notice variant="hint" title="Para seguir falta">
      <ul className="grid gap-1">
        {lista.map((item) => (
          <li key={item}>• {item}</li>
        ))}
      </ul>
    </Notice>
  );
}

function Navegar({
  enviar,
  atras,
  faltan,
  texto,
}: {
  enviar: Enviar;
  atras: boolean;
  faltan: number;
  texto: string;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      {atras ? (
        <Button variant="outline" onClick={() => enviar({ type: "atras" })}>
          Atrás
        </Button>
      ) : null}
      <Button disabled={faltan > 0} onClick={() => enviar({ type: "siguiente" })}>
        {texto}
      </Button>
    </div>
  );
}

function Texto({
  campo,
  etiqueta,
  valor,
  enviar,
  nota,
  largo = false,
  tipo = "text",
}: {
  campo: CampoMaterial;
  etiqueta: string;
  valor: string;
  enviar: Enviar;
  nota?: string;
  largo?: boolean;
  tipo?: "text" | "number" | "date" | "url";
}) {
  const id = `material-${campo}`;
  const cambiar = (texto: string) => enviar({ type: "texto", campo, valor: texto });
  return (
    <Field>
      <Label htmlFor={id}>{etiqueta}</Label>
      {largo ? (
        <Textarea id={id} value={valor} onChange={(evento) => cambiar(evento.target.value)} />
      ) : (
        <Input
          id={id}
          type={tipo}
          value={valor}
          onChange={(evento) => cambiar(evento.target.value)}
        />
      )}
      {nota === undefined ? null : <FieldNote>{nota}</FieldNote>}
    </Field>
  );
}

function PasoDatos({
  c,
  ejes,
  enviar,
}: {
  c: NuevoMaterialContext;
  ejes: ReadonlyArray<EjeConTemas>;
  enviar: Enviar;
}) {
  const subtemas =
    ejes.flatMap((eje) => eje.temas).find((tema) => tema.codigo === c.tema)?.subtemas ?? [];
  const faltan = faltaEnDatos(c);
  return (
    <div className="grid gap-6">
      <ChoiceGroup legend="¿Qué vas a registrar?">
        {TIPOS.map(([tipo, nombre]) => (
          <Choice
            key={tipo}
            name="material-tipo"
            checked={c.tipo === tipo}
            onChange={() => enviar({ type: "tipo", tipo })}
          >
            {nombre}
          </Choice>
        ))}
      </ChoiceGroup>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field>
          <Label htmlFor="material-tema">Tema de la matriz 2026</Label>
          <NativeSelect
            id="material-tema"
            value={c.tema}
            onChange={(evento) => enviar({ type: "tema", tema: evento.target.value })}
          >
            <NativeSelectOption value="">Elige un tema</NativeSelectOption>
            {ejes.map((eje) => (
              <optgroup key={eje.codigo} label={eje.nombre}>
                {eje.temas.map((tema) => (
                  <NativeSelectOption key={tema.codigo} value={tema.codigo}>
                    {tema.nombre}
                  </NativeSelectOption>
                ))}
              </optgroup>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <Label htmlFor="material-subtema">Subtema y ciclo</Label>
          <NativeSelect
            id="material-subtema"
            value={c.subtemaId}
            disabled={subtemas.length === 0}
            onChange={(evento) => {
              const subtema = subtemas.find((item) => item.id === evento.target.value);
              if (subtema !== undefined) {
                enviar({ type: "subtema", subtemaId: subtema.id, ciclo: subtema.ciclo });
              }
            }}
          >
            <NativeSelectOption value="">Elige un subtema</NativeSelectOption>
            {subtemas.map((subtema) => (
              <NativeSelectOption key={subtema.id} value={subtema.id}>
                {NOMBRE_CICLO[subtema.ciclo]} · {subtema.nombre}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <ChoiceGroup legend="¿Qué competencias desarrolla?" note="Elige de una a tres.">
        {CodigoCompetencia.literals.map((codigo) => (
          <Choice
            key={codigo}
            type="checkbox"
            checked={c.competencias.includes(codigo)}
            onChange={() => enviar({ type: "competencia", codigo })}
          >
            {NOMBRE_COMPETENCIA[codigo]}
          </Choice>
        ))}
      </ChoiceGroup>
      <div className="grid gap-5 sm:grid-cols-2">
        <Texto
          campo="codigo"
          etiqueta="Código"
          nota="Por ejemplo, V-0100 o PR-0100."
          valor={c.codigo}
          enviar={enviar}
        />
        <Texto
          campo="duracionMin"
          etiqueta="Duración (minutos)"
          tipo="number"
          valor={c.duracionMin}
          enviar={enviar}
        />
      </div>
      <Texto campo="titulo" etiqueta="Título" valor={c.titulo} enviar={enviar} />
      <Texto
        campo="descripcion"
        etiqueta="Descripción corta"
        valor={c.descripcion}
        enviar={enviar}
      />
      <Texto
        campo="fuenteRef"
        etiqueta="Fuente"
        nota="Quién lo produjo o de dónde sale."
        valor={c.fuenteRef}
        enviar={enviar}
      />
      <Faltantes lista={faltan} />
      <Navegar enviar={enviar} atras={false} faltan={faltan.length} texto="Seguir" />
    </div>
  );
}

function PasoMaterial({ c, enviar }: { c: NuevoMaterialContext; enviar: Enviar }) {
  const faltan = faltaEnMaterial(c);
  const mimes: ReadonlyArray<string> =
    c.tipo === "presentacion" || c.tipo === "documento" ? MIMES_POR_TIPO[c.tipo] : [];
  return (
    <div className="grid gap-6">
      {c.tipo === "video" || c.tipo === "enlace" ? (
        <Texto
          campo="url"
          etiqueta={c.tipo === "video" ? "Enlace del video en YouTube" : "Enlace (https://…)"}
          tipo="url"
          valor={c.url}
          enviar={enviar}
          nota={
            c.tipo === "video"
              ? "Se reproducirá desde youtube-nocookie.com."
              : "Se abrirá fuera de la app, con un aviso."
          }
        />
      ) : (
        <Field>
          <Label htmlFor="material-archivo">Archivo</Label>
          <Input
            id="material-archivo"
            type="file"
            accept={mimes.join(",")}
            onChange={(evento) =>
              enviar({ type: "archivo", archivo: evento.target.files?.item(0) ?? null })
            }
          />
          <FieldNote>
            Se sube directo al almacenamiento privado de Azure con un enlace que vence en 15
            minutos.
          </FieldNote>
        </Field>
      )}
      {c.tipo === "video" ? (
        <Texto
          campo="transcripcion"
          etiqueta="Transcripción"
          nota="Obligatoria para accesibilidad."
          valor={c.transcripcion}
          enviar={enviar}
          largo
        />
      ) : null}
      <Texto
        campo="autorFuente"
        etiqueta="Autor o quien publica"
        valor={c.autorFuente}
        enviar={enviar}
      />
      <Faltantes lista={faltan} />
      <Navegar enviar={enviar} atras faltan={faltan.length} texto="Seguir" />
    </div>
  );
}

function PasoPermiso({ c, enviar }: { c: NuevoMaterialContext; enviar: Enviar }) {
  const faltan = faltaEnPermiso(c);
  return (
    <div className="grid gap-6">
      <Notice title="Permiso de uso">
        Registra con qué permiso se puede mostrar este material. La evidencia queda privada: solo la
        ven quien la sube y los revisores.
      </Notice>
      <Field>
        <Label htmlFor="material-tipo-permiso">Tipo de permiso</Label>
        <NativeSelect
          id="material-tipo-permiso"
          value={c.tipoPermiso}
          onChange={(evento) => {
            const elegido = TipoPermiso.literals.find((tipo) => tipo === evento.target.value);
            if (elegido !== undefined) {
              enviar({ type: "tipoPermiso", tipoPermiso: elegido });
            }
          }}
        >
          {TipoPermiso.literals.map((tipo) => (
            <NativeSelectOption key={tipo} value={tipo}>
              {NOMBRE_PERMISO[tipo]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Texto
          campo="titular"
          etiqueta="Titular"
          nota="Quién tiene los derechos."
          valor={c.titular}
          enviar={enviar}
        />
        <Texto
          campo="otorgadoPor"
          etiqueta="Quién lo otorga"
          nota="Cargo de quien autoriza."
          valor={c.otorgadoPor}
          enviar={enviar}
        />
      </div>
      <Texto
        campo="licencia"
        etiqueta="Licencia o condiciones"
        valor={c.licencia}
        enviar={enviar}
      />
      <Texto
        campo="vigenteHasta"
        etiqueta="Vigente hasta (opcional)"
        tipo="date"
        nota="Déjalo vacío si no vence. 30 días antes avisaremos para renovarlo."
        valor={c.vigenteHasta}
        enviar={enviar}
      />
      <Field>
        <Label htmlFor="material-evidencia">Evidencia del permiso</Label>
        <Input
          id="material-evidencia"
          type="file"
          accept={MIMES_EVIDENCIA.join(",")}
          onChange={(evento) =>
            enviar({ type: "evidencia", evidencia: evento.target.files?.item(0) ?? null })
          }
        />
        <FieldNote>PDF de la autorización, correo o captura de la licencia. Máximo 5 MB.</FieldNote>
      </Field>
      <Label className="min-h-12 items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 size-5 accent-primary"
          checked={c.declaracion}
          onChange={(evento) => enviar({ type: "declaracion", aceptada: evento.target.checked })}
        />
        Declaro que cuento con el permiso de uso descrito y que la evidencia adjunta lo respalda.
      </Label>
      <Faltantes lista={faltan} />
      <Navegar enviar={enviar} atras faltan={faltan.length} texto="Revisar" />
    </div>
  );
}

const mensajeDe = (causa: Cause.Cause<unknown>) => {
  const error = Cause.squash(causa);
  return error instanceof ErrorCatalogo ? error.mensaje : "No se pudo completar el registro.";
};

function PasoRevision({
  c,
  usuario,
  enviar,
}: {
  c: NuevoMaterialContext;
  usuario: UsuarioPrueba;
  enviar: Enviar;
}) {
  const crear = useAtomSet(crearMaterialAtom);
  const resultado = useAtomValue(crearMaterialAtom);
  const evidencia = c.evidencia;
  const fila = (etiqueta: string, valor: ReactNode) => (
    <div className="grid gap-1 sm:grid-cols-[12rem_1fr]">
      <dt className="font-bold">{etiqueta}</dt>
      <dd>{valor}</dd>
    </div>
  );
  return (
    <div className="grid gap-6">
      <dl className="grid gap-3">
        {fila("Tipo", TIPOS.find(([tipo]) => tipo === c.tipo)?.[1] ?? c.tipo)}
        {fila("Código y título", `${c.codigo} · ${c.titulo}`)}
        {fila("Material", c.archivo?.name ?? c.url)}
        {fila("Permiso", `${NOMBRE_PERMISO[c.tipoPermiso]} · ${c.licencia}`)}
        {fila("Evidencia", evidencia?.name ?? "")}
      </dl>
      {AsyncResult.match(resultado, {
        onInitial: () => null,
        onFailure: ({ cause }) => (
          <Notice variant="danger" title="No se completó">
            {mensajeDe(cause)}. Lo que alcanzó a guardarse queda como borrador en la consola.
          </Notice>
        ),
        onSuccess: ({ value }) => (
          <Notice
            variant="good"
            title="Enviado a revisión"
            action={
              <Button variant="outline" onClick={() => enviar({ type: "reiniciar" })}>
                Registrar otro
              </Button>
            }
          >
            «{value.titulo}» ({value.codigo}) espera que un revisor lo apruebe.
          </Notice>
        ),
      })}
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => enviar({ type: "atras" })}>
          Atrás
        </Button>
        <Button
          disabled={evidencia === null || AsyncResult.isWaiting(resultado)}
          onClick={() => {
            if (evidencia !== null) {
              crear({
                usuario,
                datos: JSON.stringify(datosDelMaterial(c)),
                archivo: c.archivo,
                evidencia,
                permiso: permisoDelMaterial(c, new Date().toISOString().slice(0, 10)),
              });
            }
          }}
        >
          Guardar y enviar a revisión
        </Button>
      </div>
    </div>
  );
}

/** The material wizard of the EHS console (scope §3.7 and §3.8). */
export function NuevoMaterial({ usuario }: { usuario: UsuarioPrueba }) {
  const [snapshot, enviar] = useMachine(nuevoMaterialMachine);
  const ejes = useAtomValue(ejesAtom);
  const paso = ESTADOS.findIndex((estado) => snapshot.matches(estado));
  const c = snapshot.context;
  const enlace = useEnlace();
  return (
    <div className="grid gap-8">
      <Titulo
        migas={[
          { texto: "Registrar contenido", href: enlace({ vista: "registrar" }) },
          { texto: "Material" },
        ]}
      >
        Registrar material
      </Titulo>
      <Steps steps={PASOS} current={paso} aria-label="Pasos para registrar material" />
      <Resultado resultado={ejes}>
        {(lista) => (
          <>
            {snapshot.matches("datos") ? <PasoDatos c={c} ejes={lista} enviar={enviar} /> : null}
            {snapshot.matches("material") ? <PasoMaterial c={c} enviar={enviar} /> : null}
            {snapshot.matches("permiso") ? <PasoPermiso c={c} enviar={enviar} /> : null}
            {snapshot.matches("revision") ? (
              <PasoRevision c={c} usuario={usuario} enviar={enviar} />
            ) : null}
          </>
        )}
      </Resultado>
    </div>
  );
}
