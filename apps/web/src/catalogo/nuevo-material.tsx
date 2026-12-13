import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { type EjeConTemas, TipoPermiso } from "@govtech/domain/catalogo";
import {
  Badge,
  Button,
  Checkbox,
  Choice,
  ChoiceGroup,
  Field,
  FieldNote,
  FileUploadField,
  Input,
  Label,
  LoadingState,
  Notice,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  Textarea,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import * as Cause from "effect/Cause";
import * as Match from "effect/Match";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Send } from "lucide-react";
import type { ReactNode } from "react";
import { ErrorCatalogo, type UsuarioPrueba } from "./api.ts";
import {
  BotonContinuar,
  MarcoAsistente,
  SelectorCompetencias,
  SelectorTemaYSubtema,
} from "./asistente-forma.tsx";
import { crearMaterialAtom, ejesAtom } from "./atoms.ts";
import { Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoFormulario } from "./esqueletos.tsx";
import { useEnlace } from "./navegacion.tsx";
import {
  type CampoMaterial,
  MIMES_EVIDENCIA,
  MIMES_POR_TIPO,
  type NuevoMaterialContext,
  type NuevoMaterialEvent,
  type PasoMaterial,
  type TipoMaterial,
  datosDelMaterial,
  faltaEnDatos,
  faltaEnMaterial,
  faltaEnPermiso,
  nuevoMaterialMachine,
  permisoDelMaterial,
} from "./nuevo-material-machine.ts";

type Enviar = (evento: NuevoMaterialEvent) => void;

const PASOS = ["Datos", "Material", "Permiso de uso", "Revisar y enviar"] as const;
const ESTADOS: ReadonlyArray<PasoMaterial> = ["datos", "material", "permiso", "revision"];
const MB = 1_048_576;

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

function irAPaso(enviar: Enviar, indice: number) {
  const paso = ESTADOS[indice];
  if (paso !== undefined) {
    enviar({ type: "irA", paso });
  }
}

function CampoTexto({
  campo,
  etiqueta,
  placeholder,
  valor,
  enviar,
  nota,
  largo = false,
  tipo = "text",
}: {
  readonly campo: CampoMaterial;
  readonly etiqueta: string;
  readonly placeholder: string;
  readonly valor: string;
  readonly enviar: Enviar;
  readonly nota?: string;
  readonly largo?: boolean;
  readonly tipo?: "text" | "number" | "date" | "url";
}) {
  const id = `material-${campo}`;
  const cambiar = (texto: string) => enviar({ type: "texto", campo, valor: texto });
  return (
    <Field>
      <Label htmlFor={id}>{etiqueta}</Label>
      {largo ? (
        <Textarea
          id={id}
          placeholder={placeholder}
          value={valor}
          onChange={(evento) => cambiar(evento.target.value)}
        />
      ) : (
        <Input
          id={id}
          type={tipo}
          placeholder={placeholder}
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
  readonly c: NuevoMaterialContext;
  readonly ejes: ReadonlyArray<EjeConTemas>;
  readonly enviar: Enviar;
}) {
  const faltan = faltaEnDatos(c);
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={0}
      etiquetaPasos="Pasos para registrar material"
      tituloPaso="Clasifica y describe el material"
      descripcionPaso="Indica el formato, su ubicación en la matriz 2026 y los datos básicos de catálogo."
      faltantes={faltan}
      puedeVolver={false}
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <BotonContinuar
          deshabilitado={faltan.length > 0}
          onClick={() => enviar({ type: "siguiente" })}
        />
      }
    >
      <ChoiceGroup
        legend="¿Qué tipo de material vas a registrar?"
        note="El siguiente paso se adapta al formato que elijas."
      >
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

      <SelectorTemaYSubtema
        prefijoId="material"
        ejes={ejes}
        tema={c.tema}
        subtemaId={c.subtemaId}
        onTema={(tema) => enviar({ type: "tema", tema })}
        onSubtema={(subtemaId, ciclo) => enviar({ type: "subtema", subtemaId, ciclo })}
      />

      <SelectorCompetencias
        elegidas={c.competencias}
        onAlternar={(codigo) => enviar({ type: "competencia", codigo })}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <CampoTexto
          campo="codigo"
          etiqueta="Código"
          placeholder="Ej. V-0100 o PR-0100"
          nota="Prefijo del tipo seguido de guion y 4 dígitos."
          valor={c.codigo}
          enviar={enviar}
        />
        <CampoTexto
          campo="duracionMin"
          etiqueta="Duración estimada (minutos)"
          placeholder="Ej. 8"
          nota="Tiempo promedio para verlo o leerlo."
          tipo="number"
          valor={c.duracionMin}
          enviar={enviar}
        />
      </div>
      <CampoTexto
        campo="titulo"
        etiqueta="Título"
        placeholder="Ej. Escucha activa en atención presencial"
        valor={c.titulo}
        enviar={enviar}
      />
      <CampoTexto
        campo="descripcion"
        etiqueta="Descripción corta"
        placeholder="Resume en una o dos frases qué aporta este material al cuidador."
        valor={c.descripcion}
        enviar={enviar}
        largo
      />
      <CampoTexto
        campo="fuenteRef"
        etiqueta="Fuente"
        placeholder="Ej. Dirección Distrital de Calidad del Servicio (DDCS)"
        nota="Quién lo produjo o de dónde sale."
        valor={c.fuenteRef}
        enviar={enviar}
      />
    </MarcoAsistente>
  );
}

function PasoMaterial({
  c,
  enviar,
}: {
  readonly c: NuevoMaterialContext;
  readonly enviar: Enviar;
}) {
  const faltan = faltaEnMaterial(c);
  const mimes: ReadonlyArray<string> =
    c.tipo === "presentacion" || c.tipo === "documento" ? MIMES_POR_TIPO[c.tipo] : [];
  const limiteMb = c.tipo === "presentacion" ? 50 : 30;
  const etiquetaFormatos = c.tipo === "presentacion" ? "PDF o PPTX" : "PDF o DOCX";

  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={1}
      etiquetaPasos="Pasos para registrar material"
      tituloPaso="Adjunta o enlaza el recurso"
      descripcionPaso={Match.value(c.tipo).pipe(
        Match.when(
          "video",
          () => "Agrega el enlace de YouTube y su transcripción para garantizar accesibilidad.",
        ),
        Match.when("enlace", () => "Agrega una URL segura (https://) y quién publica el recurso."),
        Match.orElse(
          () => `Sube el archivo en formato ${etiquetaFormatos} (máximo ${String(limiteMb)} MB).`,
        ),
      )}
      onElegirPaso={(indice) => irAPaso(enviar, indice)}
      faltantes={faltan}
      puedeVolver
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <BotonContinuar
          deshabilitado={faltan.length > 0}
          onClick={() => enviar({ type: "siguiente" })}
        />
      }
    >
      {c.tipo === "video" || c.tipo === "enlace" ? (
        <CampoTexto
          campo="url"
          etiqueta={
            c.tipo === "video" ? "Enlace del video en YouTube" : "Enlace externo (https://)"
          }
          placeholder={
            c.tipo === "video"
              ? "https://www.youtube.com/watch?v=..."
              : "https://bogota.gov.co/servicios/..."
          }
          tipo="url"
          valor={c.url}
          enviar={enviar}
          nota={
            c.tipo === "video"
              ? "Se reproducirá de forma privada desde youtube-nocookie.com."
              : "Se abrirá fuera de la app con un aviso previo al usuario."
          }
        />
      ) : (
        <Field>
          <Label htmlFor="material-archivo">Archivo del material</Label>
          <FileUploadField
            id="material-archivo"
            file={c.archivo}
            accept={mimes}
            maxSizeBytes={limiteMb * MB}
            placeholder={`Arrastra tu archivo ${etiquetaFormatos} o haz clic para seleccionarlo`}
            hint={`Formatos permitidos: ${etiquetaFormatos} · Máximo ${String(limiteMb)} MB`}
            onFileChange={(archivo) => enviar({ type: "archivo", archivo })}
          />
          <FieldNote>
            Se sube directo al almacenamiento privado de Azure con un enlace temporal que vence en
            15 minutos.
          </FieldNote>
        </Field>
      )}
      {c.tipo === "video" ? (
        <CampoTexto
          campo="transcripcion"
          etiqueta="Transcripción del video"
          placeholder="Pega aquí la transcripción completa del audio para personas con discapacidad auditiva..."
          nota="Obligatoria para cumplir criterios de accesibilidad."
          valor={c.transcripcion}
          enviar={enviar}
          largo
        />
      ) : null}
      <CampoTexto
        campo="autorFuente"
        etiqueta="Autor o entidad que publica"
        placeholder="Ej. Secretaría General · Dirección Distrital de Calidad del Servicio"
        valor={c.autorFuente}
        enviar={enviar}
      />
    </MarcoAsistente>
  );
}

function PasoPermiso({ c, enviar }: { readonly c: NuevoMaterialContext; readonly enviar: Enviar }) {
  const faltan = faltaEnPermiso(c);
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={2}
      etiquetaPasos="Pasos para registrar material"
      tituloPaso="Registra el permiso de uso"
      descripcionPaso="La evidencia queda privada: solo pueden verla quien registra el material y los revisores."
      onElegirPaso={(indice) => irAPaso(enviar, indice)}
      faltantes={faltan}
      puedeVolver
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <BotonContinuar
          texto="Revisar"
          deshabilitado={faltan.length > 0}
          onClick={() => enviar({ type: "siguiente" })}
        />
      }
    >
      <Field>
        <Label htmlFor="material-tipo-permiso">Tipo de permiso</Label>
        <Select
          value={c.tipoPermiso}
          onValueChange={(valor) => {
            const elegido = TipoPermiso.literals.find((tipo) => tipo === valor);
            if (elegido !== undefined) {
              enviar({ type: "tipoPermiso", tipoPermiso: elegido });
            }
          }}
        >
          <SelectTrigger id="material-tipo-permiso">
            <SelectValue placeholder="Elige el tipo de permiso" />
          </SelectTrigger>
          <SelectContent>
            {TipoPermiso.literals.map((tipo) => (
              <SelectItem key={tipo} value={tipo}>
                {NOMBRE_PERMISO[tipo]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <CampoTexto
          campo="titular"
          etiqueta="Titular de derechos"
          placeholder="Ej. Secretaría General de la Alcaldía Mayor"
          nota="Persona o entidad titular del material."
          valor={c.titular}
          enviar={enviar}
        />
        <CampoTexto
          campo="otorgadoPor"
          etiqueta="Quién lo otorga"
          placeholder="Ej. Dirección Distrital de Calidad del Servicio"
          nota="Cargo o área que autoriza su publicación."
          valor={c.otorgadoPor}
          enviar={enviar}
        />
      </div>

      <CampoTexto
        campo="licencia"
        etiqueta="Licencia o condiciones de uso"
        placeholder="Ej. Uso formativo interno para servidores del Distrito / CC BY-NC 4.0"
        valor={c.licencia}
        enviar={enviar}
      />

      <CampoTexto
        campo="vigenteHasta"
        etiqueta="Vigente hasta (opcional)"
        placeholder="AAAA-MM-DD"
        tipo="date"
        nota="Déjalo vacío si no vence. 30 días antes avisaremos para renovarlo."
        valor={c.vigenteHasta}
        enviar={enviar}
      />

      <Field>
        <Label htmlFor="material-evidencia">Evidencia del permiso</Label>
        <FileUploadField
          id="material-evidencia"
          file={c.evidencia}
          accept={MIMES_EVIDENCIA}
          maxSizeBytes={5 * MB}
          placeholder="Adjunta el PDF, correo o captura que respalda el permiso"
          hint="Formatos permitidos: PDF, PNG o JPG · Máximo 5 MB"
          onFileChange={(evidencia) => enviar({ type: "evidencia", evidencia })}
        />
      </Field>

      <Label className="min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3.5 font-medium">
        <Checkbox
          checked={c.declaracion}
          onCheckedChange={(aceptada) =>
            enviar({ type: "declaracion", aceptada: aceptada === true })
          }
          className="mt-0.5"
        />
        <span>
          Declaro que cuento con el permiso de uso descrito y que la evidencia adjunta lo respalda.
        </span>
      </Label>
    </MarcoAsistente>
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
  readonly c: NuevoMaterialContext;
  readonly usuario: UsuarioPrueba;
  readonly enviar: Enviar;
}) {
  const crear = useAtomSet(crearMaterialAtom);
  const resultado = useAtomValue(crearMaterialAtom);
  const evidencia = c.evidencia;
  const fila = (etiqueta: string, valor: ReactNode) => (
    <div className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[11rem_1fr]">
      <dt className="text-sm font-bold text-muted-foreground">{etiqueta}</dt>
      <dd className="text-sm font-semibold text-foreground">{valor}</dd>
    </div>
  );

  const enviando = AsyncResult.isWaiting(resultado);
  return (
    <MarcoAsistente
      pasos={PASOS}
      pasoActual={3}
      etiquetaPasos="Pasos para registrar material"
      tituloPaso="Revisa antes de enviar"
      descripcionPaso="Confirma que los datos, el recurso y la evidencia estén completos antes de enviarlo a revisión."
      onElegirPaso={(indice) => irAPaso(enviar, indice)}
      puedeVolver
      onVolver={() => enviar({ type: "atras" })}
      accionPrincipal={
        <Button
          type="button"
          disabled={evidencia === null || enviando}
          aria-busy={enviando}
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
          {enviando ? <Spinner size="sm" /> : <Send aria-hidden="true" className="size-4" />}
          {enviando ? "Subiendo y enviando…" : "Guardar y enviar a revisión"}
        </Button>
      }
    >
      <dl className="divide-y divide-border rounded-xl border border-border bg-background p-4">
        {fila(
          "Tipo",
          <Badge variant="secondary">
            {TIPOS.find(([tipo]) => tipo === c.tipo)?.[1] ?? c.tipo}
          </Badge>,
        )}
        {fila("Código y título", `${c.codigo} · ${c.titulo}`)}
        {fila("Duración", `${c.duracionMin} minutos`)}
        {fila("Material", c.archivo?.name ?? c.url)}
        {fila("Permiso", `${NOMBRE_PERMISO[c.tipoPermiso]} · ${c.licencia}`)}
        {fila("Evidencia", evidencia?.name ?? "Sin archivo")}
      </dl>

      {enviando ? (
        <LoadingState
          variant="inline"
          title="Subiendo archivos y enviando a revisión…"
          description="Espera un momento mientras guardamos el material y su evidencia."
        />
      ) : null}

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
              <Button type="button" variant="outline" onClick={() => enviar({ type: "reiniciar" })}>
                Registrar otro
              </Button>
            }
          >
            «{value.titulo}» ({value.codigo}) espera que un revisor lo apruebe en «Revisión y
            permisos».
          </Notice>
        ),
      })}
    </MarcoAsistente>
  );
}

/** The material wizard of the EHS console (scope §3.7 and §3.8). */
export function NuevoMaterial({ usuario }: { readonly usuario: UsuarioPrueba }) {
  const [snapshot, enviar] = useMachine(nuevoMaterialMachine);
  const ejes = useAtomValue(ejesAtom);
  const c = snapshot.context;
  const enlace = useEnlace();

  return (
    <div className="grid gap-6">
      <Titulo
        migas={[
          { texto: "Registrar contenido", href: enlace({ vista: "registrar" }) },
          { texto: "Material" },
        ]}
        descripcion="Registra videos, presentaciones, documentos o enlaces externos con su permiso de uso."
      >
        Registrar material
      </Titulo>
      <Resultado
        resultado={ejes}
        cargando={<EsqueletoFormulario etiqueta="Preparando formulario de material…" />}
      >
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
