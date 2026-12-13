import { CodigoCompetencia, type EjeConTemas } from "@govtech/domain/catalogo";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Choice,
  ChoiceGroup,
  Field,
  FieldNote,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Steps,
} from "@govtech/ui";
import { ArrowLeft, ArrowRight, CheckCircle2, CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { NOMBRE_CICLO, NOMBRE_COMPETENCIA } from "./comunes.tsx";

/** Shared layout for multi-step catalog forms (micro-course, material and card wizards). */
export function MarcoAsistente({
  pasos,
  pasoActual,
  etiquetaPasos,
  tituloPaso,
  descripcionPaso,
  onElegirPaso,
  faltantes,
  puedeVolver,
  onVolver,
  accionPrincipal,
  children,
}: {
  readonly pasos: ReadonlyArray<string>;
  readonly pasoActual: number;
  readonly etiquetaPasos: string;
  readonly tituloPaso: string;
  readonly descripcionPaso: string;
  readonly onElegirPaso?: (indice: number) => void;
  readonly faltantes?: ReadonlyArray<string>;
  readonly puedeVolver: boolean;
  readonly onVolver: () => void;
  readonly accionPrincipal: ReactNode;
  readonly children: ReactNode;
}) {
  const hayFaltantes = faltantes !== undefined && faltantes.length > 0;
  return (
    <div className="grid max-w-3xl gap-6">
      <div className="rounded-2xl border border-border bg-card/60 px-4 py-3">
        <Steps
          steps={pasos}
          current={pasoActual}
          aria-label={etiquetaPasos}
          onStepSelect={onElegirPaso}
        />
      </div>
      <Card>
        <CardHeader className="border-b border-border pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="secondary">
              Paso {String(pasoActual + 1)} de {String(pasos.length)}
            </Badge>
            {faltantes === undefined ? null : hayFaltantes ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <CircleAlert aria-hidden="true" className="size-4 text-improve-foreground" />
                {faltantes.length === 1
                  ? "Falta 1 dato en este paso"
                  : `Faltan ${String(faltantes.length)} datos en este paso`}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-good-foreground">
                <CheckCircle2 aria-hidden="true" className="size-4" />
                Paso completo
              </span>
            )}
          </div>
          <CardTitle className="mt-1">{tituloPaso}</CardTitle>
          <CardDescription>{descripcionPaso}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          {children}
          {hayFaltantes ? (
            <div className="rounded-xl border border-border bg-sunken/70 px-4 py-3 text-sm">
              <p className="font-bold text-foreground">Para continuar falta:</p>
              <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                {faltantes.map((item) => (
                  <li key={item} className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-improve-foreground"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
        <CardFooter className="justify-between">
          <div>
            {puedeVolver ? (
              <Button type="button" variant="outline" onClick={onVolver}>
                <ArrowLeft aria-hidden="true" className="size-4" />
                Atrás
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-3">{accionPrincipal}</div>
        </CardFooter>
      </Card>
    </div>
  );
}

/** Standard "Continuar" button for wizard steps. */
export function BotonContinuar({
  deshabilitado,
  texto = "Continuar",
  onClick,
}: {
  readonly deshabilitado: boolean;
  readonly texto?: string;
  readonly onClick: () => void;
}) {
  return (
    <Button type="button" disabled={deshabilitado} onClick={onClick}>
      {texto}
      <ArrowRight aria-hidden="true" className="size-4" />
    </Button>
  );
}

/** Shared topic + subtopic shadcn ui-sdk Select pair grounded in the 2026 matrix. */
export function SelectorTemaYSubtema({
  prefijoId,
  ejes,
  tema,
  subtemaId,
  onTema,
  onSubtema,
}: {
  readonly prefijoId: string;
  readonly ejes: ReadonlyArray<EjeConTemas>;
  readonly tema: string;
  readonly subtemaId: string;
  readonly onTema: (tema: string) => void;
  readonly onSubtema: (subtemaId: string, ciclo: 1 | 2 | 3) => void;
}) {
  const subtemas =
    ejes.flatMap((eje) => eje.temas).find((item) => item.codigo === tema)?.subtemas ?? [];

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field>
        <Label htmlFor={`${prefijoId}-tema`}>Tema de la matriz 2026</Label>
        <Select
          value={tema === "" ? null : tema}
          onValueChange={(valor) => {
            if (valor !== null) {
              onTema(valor);
            }
          }}
        >
          <SelectTrigger id={`${prefijoId}-tema`}>
            <SelectValue placeholder="Elige un tema de la matriz" />
          </SelectTrigger>
          <SelectContent>
            {ejes.map((eje, indice) => (
              <SelectGroup key={eje.codigo}>
                {indice > 0 ? <SelectSeparator /> : null}
                <SelectLabel>{eje.nombre}</SelectLabel>
                {eje.temas.map((item) => (
                  <SelectItem key={item.codigo} value={item.codigo}>
                    {item.nombre}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
        <FieldNote>Organizado por los 3 ejes temáticos de 2026.</FieldNote>
      </Field>

      <Field>
        <Label htmlFor={`${prefijoId}-subtema`}>Subtema y ciclo</Label>
        <Select
          value={subtemaId === "" ? null : subtemaId}
          disabled={subtemas.length === 0}
          onValueChange={(valor) => {
            const elegido = subtemas.find((item) => item.id === valor);
            if (elegido !== undefined) {
              onSubtema(elegido.id, elegido.ciclo);
            }
          }}
        >
          <SelectTrigger id={`${prefijoId}-subtema`}>
            <SelectValue
              placeholder={
                subtemas.length === 0 ? "Primero elige un tema" : "Elige un subtema y ciclo"
              }
            />
          </SelectTrigger>
          <SelectContent>
            {subtemas.map((subtema) => (
              <SelectItem key={subtema.id} value={subtema.id}>
                {NOMBRE_CICLO[subtema.ciclo]} · {subtema.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldNote>Define el nivel del ciclo formativo al que pertenece.</FieldNote>
      </Field>
    </div>
  );
}

/** Shared competency multi-select capped at 3 with a visible counter. */
export function SelectorCompetencias({
  elegidas,
  onAlternar,
}: {
  readonly elegidas: ReadonlyArray<typeof CodigoCompetencia.Type>;
  readonly onAlternar: (codigo: typeof CodigoCompetencia.Type) => void;
}) {
  const lleno = elegidas.length >= 3;
  return (
    <ChoiceGroup
      legend="¿Qué competencias desarrolla?"
      note={`Elige entre una y tres competencias (${String(elegidas.length)} de 3 elegidas).`}
    >
      {CodigoCompetencia.literals.map((codigo) => {
        const marcada = elegidas.includes(codigo);
        return (
          <Choice
            key={codigo}
            type="checkbox"
            checked={marcada}
            disabled={!marcada && lleno}
            onChange={() => onAlternar(codigo)}
          >
            {NOMBRE_COMPETENCIA[codigo]}
          </Choice>
        );
      })}
    </ChoiceGroup>
  );
}
