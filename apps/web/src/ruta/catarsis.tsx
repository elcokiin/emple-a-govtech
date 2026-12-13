import { useAtomSet, useAtomValue } from "@effect/atom-react";
import type { EjeConTemas, EntradaCatarsisMia } from "@govtech/domain/catalogo";
import type { CatarsisMia } from "@govtech/domain/catarsis";
import {
  Badge,
  Button,
  Choice,
  ChoiceGroup,
  Field,
  FieldNote,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  avisoError,
} from "@govtech/ui";
import { esTelefonoValido, normalizarTelefono } from "@govtech/utils";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { HeartHandshake, Mic, Phone, Trash2 } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { ejesAtom } from "../catalogo/atoms.ts";
import { avisarExit } from "../avisos.ts";
import { Resultado, Titulo } from "../catalogo/comunes.tsx";
import { EsqueletoFormulario, EsqueletoListaCompacta } from "../catalogo/esqueletos.tsx";
import { useEnlace } from "../catalogo/navegacion.tsx";
import {
  type EntradaFormulario,
  borrarCatarsisAtom,
  miTelefonoAtom,
  misCatarsisAtom,
  misEntradasCatarsisAtom,
  pidioApoyoAtom,
  registrarCatarsisAtom,
  vincularMiTelefonoAtom,
} from "./atoms.ts";
import { PestanasRuta } from "./pestanas.tsx";

const leerTexto = Schema.decodeUnknownOption(Schema.String);
const texto = (datos: FormData, nombre: string) =>
  Option.getOrElse(leerTexto(datos.get(nombre)), () => "").trim();

const SENSACIONES = [
  { valor: "bien", texto: "Bien" },
  { valor: "regular", texto: "Regular" },
  { valor: "cargado", texto: "Cargado" },
  { valor: "necesito_hablar", texto: "Necesito hablar con alguien" },
] as const;

const SOBRE = [
  { value: "practica", label: "Una práctica en la app" },
  { value: "sesion", label: "Una sesión" },
  { value: "curso", label: "Un curso o material" },
  { value: "atencion_real", label: "Mi trabajo con la ciudadanía" },
];

/** Fixed, approved text (rule 6): it must show even if anything else fails. */
function TarjetaDeApoyo() {
  return (
    <section
      aria-labelledby="apoyo"
      className="grid gap-2 rounded-2xl border-2 border-foreground bg-card p-4 text-card-foreground"
    >
      <h2 id="apoyo" className="flex items-center gap-2 text-lg font-extrabold">
        <HeartHandshake aria-hidden className="size-6" /> No estás solo
      </h2>
      <ol className="grid list-decimal gap-1 pl-5">
        <li>Si hay peligro: aléjate, avisa a seguridad del punto y llama al 123.</li>
        <li>Respira: inhala 4 segundos, sostén 4, exhala 6. Repite tres veces.</li>
        <li>Pide un relevo corto a un compañero o a tu coordinador.</li>
        <li>Habla con bienestar de tu entidad o con tu ARL.</li>
      </ol>
    </section>
  );
}

/** The fixed support card stays on screen after someone asks to talk. */
function Apoyo() {
  return useAtomValue(pidioApoyoAtom) ? <TarjetaDeApoyo /> : null;
}

/** Sends a Catarsis entry, clears the form only if it was saved, and says what happened. */
function useEnviar() {
  const registrar = useAtomSet(registrarCatarsisAtom, { mode: "promiseExit" });
  return (datos: EntradaFormulario, formulario: HTMLFormElement) => {
    void registrar(datos).then((exit) => {
      if (Exit.isSuccess(exit)) {
        formulario.reset();
      }
      avisarExit(exit, {
        exito: "Catarsis registrada",
        descripcionExito:
          Exit.isSuccess(exit) && exit.value.datosOcultos > 0
            ? `Lo recibimos sin tu nombre y ocultamos ${exit.value.datosOcultos} dato(s) personal(es).`
            : "Lo recibimos sin tu nombre.",
        error: "No se pudo enviar",
      });
    });
  };
}

function Bloque({
  id,
  titulo,
  nota,
  children,
}: {
  id: string;
  titulo: string;
  nota: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-3 rounded-2xl border border-border bg-card p-4 text-card-foreground"
    >
      <h2 id={id} className="text-xl font-extrabold">
        {titulo}
      </h2>
      <p className="text-sm text-muted-foreground">{nota}</p>
      {children}
    </section>
  );
}

function ComoMeSiento() {
  const registrar = useEnviar();
  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    registrar(
      {
        tipo: "sensacion",
        sensacion: texto(datos, "sensacion"),
        sobre: texto(datos, "sobre"),
        comentario: texto(datos, "comentario"),
      },
      evento.currentTarget,
    );
  };
  return (
    <Bloque
      id="sentir"
      titulo="¿Cómo te has sentido?"
      nota="El equipo solo ve totales, nunca tu comentario."
    >
      <form className="grid gap-4" onSubmit={enviar}>
        <ChoiceGroup legend="Me he sentido…" className="grid gap-2">
          {SENSACIONES.map((opcion) => (
            <Choice key={opcion.valor} name="sensacion" value={opcion.valor} required>
              {opcion.texto}
            </Choice>
          ))}
        </ChoiceGroup>
        <Field>
          <Label htmlFor="sobre">¿Sobre qué?</Label>
          <Select name="sobre" defaultValue="practica" items={SOBRE}>
            <SelectTrigger id="sobre">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SOBRE.map((opcion) => (
                <SelectItem key={opcion.value} value={opcion.value}>
                  {opcion.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <Label htmlFor="comentario-sentir">¿Quieres agregar algo más? (opcional)</Label>
          <Textarea
            id="comentario-sentir"
            name="comentario"
            rows={2}
            maxLength={1000}
            placeholder="Por ejemplo: la práctica me ayudó a sentirme más tranquila con personas alteradas"
          />
        </Field>
        <Button type="submit">Enviar</Button>
      </form>
    </Bloque>
  );
}

function QueMejoraria() {
  const registrar = useEnviar();
  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    registrar(
      { tipo: "mejora", contenidoId: null, comentario: texto(datos, "comentario") },
      evento.currentTarget,
    );
  };
  return (
    <Bloque
      id="mejorar"
      titulo="¿Qué mejorarías de los cursos?"
      nota="El equipo EHS lo lee sin saber quién lo escribió y lo usa para mejorar el contenido."
    >
      <form className="grid gap-4" onSubmit={enviar}>
        <Field>
          <Label htmlFor="comentario-mejora">Tu idea</Label>
          <Textarea
            id="comentario-mejora"
            name="comentario"
            rows={3}
            maxLength={1000}
            required
            placeholder="Por ejemplo: más casos de atención telefónica o videos más cortos"
          />
        </Field>
        <Button type="submit">Enviar</Button>
      </form>
    </Bloque>
  );
}

function SituacionRetadora({ ejes }: { ejes: ReadonlyArray<EjeConTemas> }) {
  const registrar = useEnviar();
  const temas = [
    { value: "", label: "No sé o ninguno" },
    ...ejes.flatMap((eje) => eje.temas).map((tema) => ({ value: tema.codigo, label: tema.nombre })),
  ];
  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const tema = texto(datos, "tema");
    registrar(
      {
        tipo: "situacion",
        quePaso: texto(datos, "quePaso"),
        comoLaGestione: texto(datos, "comoLaGestione"),
        tema: tema === "" ? null : tema,
        autorizaCompartir: datos.get("autorizaCompartir") === "si",
      },
      evento.currentTarget,
    );
  };
  return (
    <Bloque
      id="situacion"
      titulo="Una situación retadora"
      nota="Descríbela sin nombres ni datos del ciudadano. Ocultamos correos, números y direcciones."
    >
      <form className="grid gap-4" onSubmit={enviar}>
        <Field>
          <Label htmlFor="quePaso">¿Qué pasó?</Label>
          <Textarea
            id="quePaso"
            name="quePaso"
            rows={3}
            maxLength={2000}
            required
            placeholder="Por ejemplo: una persona llegó molesta porque llevaba tres visitas sin respuesta"
          />
        </Field>
        <Field>
          <Label htmlFor="comoLaGestione">¿Cómo la gestionaste?</Label>
          <Textarea
            id="comoLaGestione"
            name="comoLaGestione"
            rows={3}
            maxLength={2000}
            required
            placeholder="Por ejemplo: la escuché sin interrumpir, revisé su caso y le di un plazo claro"
          />
        </Field>
        <Field>
          <Label htmlFor="tema-situacion">Tema (opcional)</Label>
          <Select name="tema" defaultValue="" items={temas}>
            <SelectTrigger id="tema-situacion">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {temas.map((opcion) => (
                <SelectItem key={opcion.value} value={opcion.value}>
                  {opcion.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <ChoiceGroup
          legend="¿Podemos usarla, sin tu nombre, para crear casos de práctica?"
          className="grid gap-2"
        >
          <Choice name="autorizaCompartir" value="si" required>
            Sí, autorizo
          </Choice>
          <Choice name="autorizaCompartir" value="no" required>
            No, solo para el equipo
          </Choice>
        </ChoiceGroup>
        <FieldNote>
          Si es una emergencia, usa el protocolo de seguridad del punto y la línea 123.
        </FieldNote>
        <Button type="submit">Enviar</Button>
      </form>
    </Bloque>
  );
}

const FECHA = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "short",
  timeZone: "America/Bogota",
});

const resumenDe = ({ entrada }: EntradaCatarsisMia) => {
  switch (entrada.tipo) {
    case "sensacion":
      return `Me sentí: ${SENSACIONES.find((opcion) => opcion.valor === entrada.sensacion)?.texto ?? ""}`;
    case "mejora":
      return `Idea: ${entrada.comentario}`;
    case "situacion":
      return `Situación: ${entrada.quePaso}`;
  }
};

const ETIQUETA_CONSENTIMIENTO = {
  autorizado: { texto: "Autorizada para análisis", variante: "good" as const },
  rechazado: { texto: "Solo para mí", variante: "secondary" as const },
  pendiente: { texto: "Esperando tu confirmación en WhatsApp", variante: "info" as const },
};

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

function TarjetaCatarsis({
  item,
  alBorrar,
}: {
  item: CatarsisMia;
  alBorrar: (id: string) => void;
}) {
  const estado = ETIQUETA_CONSENTIMIENTO[item.estadoConsentimiento];
  return (
    <li className="grid gap-2.5 rounded-xl border border-border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold">{FECHA.format(new Date(item.recibidoEn))}</span>
          <Badge variant={estado.variante}>{estado.texto}</Badge>
          {item.analisis === null ? null : (
            <>
              <Badge variant="outline">
                Sentimiento: {ETIQUETA_SENTIMIENTO[item.analisis.sentimiento]}
              </Badge>
              <Badge variant="outline">{ETIQUETA_SATISFACCION[item.analisis.satisfaccion]}</Badge>
            </>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => alBorrar(item.id)}
          aria-label="Borrar esta catarsis"
        >
          <Trash2 aria-hidden="true" className="size-4" />
          Borrar
        </Button>
      </div>
      <p className="text-foreground">{item.transcripcion}</p>
    </li>
  );
}

function MisCatarsisPorVoz() {
  const catarsis = useAtomValue(misCatarsisAtom);
  const miTelefono = useAtomValue(miTelefonoAtom);
  const borrar = useAtomSet(borrarCatarsisAtom, { mode: "promiseExit" });
  const vincular = useAtomSet(vincularMiTelefonoAtom, { mode: "promiseExit" });

  const guardarTelefono = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const valor = texto(new FormData(evento.currentTarget), "telefono");
    if (valor === "") {
      void vincular(null).then((exit) =>
        avisarExit(exit, {
          exito: "Número desvinculado",
          error: "No se pudo desvincular el número",
        }),
      );
      return;
    }
    const normalizado = normalizarTelefono(valor);
    if (!esTelefonoValido(normalizado)) {
      avisoError("Número inválido", {
        descripcion: "Escribe el número con indicativo, por ejemplo +57 300 123 4567.",
      });
      return;
    }
    void vincular(normalizado).then((exit) =>
      avisarExit(exit, {
        exito: "WhatsApp vinculado",
        descripcionExito: "Tus notas de voz por WhatsApp aparecerán aquí de forma privada para ti.",
        error: "No se pudo vincular tu WhatsApp",
      }),
    );
  };

  const alBorrar = (id: string) => {
    void borrar(id).then((exit) =>
      avisarExit(exit, {
        exito: "Catarsis borrada",
        error: "No se pudo borrar la catarsis",
      }),
    );
  };

  return (
    <section
      aria-labelledby="mis-catarsis"
      className="grid gap-4 rounded-2xl border border-border bg-card p-4 text-card-foreground"
    >
      <div className="grid gap-1">
        <h2 id="mis-catarsis" className="flex items-center gap-2 text-xl font-extrabold">
          <Mic aria-hidden="true" className="size-5" />
          Mis catarsis por voz (WhatsApp)
        </h2>
        <p className="text-sm text-muted-foreground">
          Solo tú puedes leer tus transcripciones. Nunca guardamos el audio y puedes borrar cada
          registro cuando quieras. Si en WhatsApp autorizas usar una catarsis, alimenta de forma
          agregada los indicadores de bienestar sin mostrar tu texto ni tu nombre.
        </p>
      </div>

      <Resultado
        resultado={miTelefono}
        cargando={<EsqueletoListaCompacta filas={1} etiqueta="Cargando teléfono vinculado…" />}
      >
        {(vinculo) => (
          <form
            key={vinculo.telefono ?? "sin-telefono"}
            className="flex flex-wrap items-end gap-2 rounded-xl bg-sunken p-3"
            onSubmit={guardarTelefono}
          >
            <Field className="min-w-52 flex-1">
              <Label htmlFor="catarsis-telefono" className="flex items-center gap-1.5">
                <Phone aria-hidden="true" className="size-4" />
                Tu número de WhatsApp vinculado
              </Label>
              <Input
                id="catarsis-telefono"
                name="telefono"
                type="tel"
                inputMode="tel"
                placeholder="+57 300 123 4567"
                defaultValue={vinculo.telefono ?? ""}
              />
            </Field>
            <Button type="submit" variant="outline">
              {vinculo.telefono === null ? "Vincular número" : "Actualizar"}
            </Button>
          </form>
        )}
      </Resultado>

      <Resultado
        resultado={catarsis}
        cargando={<EsqueletoListaCompacta filas={2} etiqueta="Cargando tus catarsis…" />}
      >
        {(items) =>
          items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Todavía no tienes notas de voz transcritas. Envía un audio al WhatsApp de Cuidadores y
              aparecerá aquí.
            </p>
          ) : (
            <ul className="grid gap-3">
              {items.map((item) => (
                <TarjetaCatarsis key={item.id} item={item} alBorrar={alBorrar} />
              ))}
            </ul>
          )
        }
      </Resultado>
    </section>
  );
}

function MisRegistrosCatarsis() {
  const lista = useAtomValue(misEntradasCatarsisAtom);
  return (
    <section aria-labelledby="mis-registros-catarsis" className="grid gap-2">
      <h2 id="mis-registros-catarsis" className="text-xl font-extrabold">
        Mis registros de catarsis
      </h2>
      <Resultado
        resultado={lista}
        cargando={<EsqueletoListaCompacta filas={3} etiqueta="Cargando tu historial…" />}
      >
        {(items) =>
          items.length === 0 ? (
            <p className="text-muted-foreground">Todavía no has registrado ninguna catarsis.</p>
          ) : (
            <ul className="grid gap-2">
              {items.map((item) => (
                <li key={item.id} className="rounded-xl border border-border bg-card p-3 text-sm">
                  <span className="font-bold">{FECHA.format(new Date(item.recibidoEn))}</span> ·{" "}
                  {resumenDe(item)}
                </li>
              ))}
            </ul>
          )
        }
      </Resultado>
    </section>
  );
}

/** "Catarsis": voice catharses, how the caregiver feels, course improvements, and challenging situations. */
export function Catarsis() {
  const ejes = useAtomValue(ejesAtom);
  const enlace = useEnlace();
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6">
      <Titulo
        raiz="Inicio"
        migas={[{ texto: "Mi ruta", href: enlace({ vista: "ruta" }) }, { texto: "Catarsis" }]}
        descripcion="Tu espacio seguro y privado de catarsis. El equipo solo ve cifras agregadas y aportes anónimos, y nada de esto cuenta para tu evaluación."
      >
        Catarsis
      </Titulo>
      <PestanasRuta actual="catarsis" />
      <Apoyo />
      <MisCatarsisPorVoz />
      <ComoMeSiento />
      <QueMejoraria />
      <Resultado
        resultado={ejes}
        cargando={<EsqueletoFormulario etiqueta="Cargando temas para registrar una situación…" />}
      >
        {(lista) => <SituacionRetadora ejes={lista} />}
      </Resultado>
      <MisRegistrosCatarsis />
    </div>
  );
}
