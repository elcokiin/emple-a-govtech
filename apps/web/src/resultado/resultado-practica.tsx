import {
  AppHeader,
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Label,
  Notice,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Steps,
} from "@govtech/ui";
import {
  textoDe,
  textoDeAviso,
  textoDeModo,
  textoFortaleza,
  COMPORTAMIENTOS,
  type Resultado,
} from "@govtech/juez";
import { useMachine } from "@xstate/react";
import { ArrowUp, Check, MessageCircle } from "lucide-react";
import { EJEMPLOS, ejemploDe } from "./ejemplos.ts";
import { selectorMachine } from "./resultado-machine.ts";

const PASOS = ["Caso", "Práctica", "Resultado"];

function Fortaleza({ resultado }: { resultado: Resultado }) {
  const clave = resultado.fortaleza;
  const comportamiento = COMPORTAMIENTOS.find((c) => c === clave);
  if (comportamiento === undefined) {
    return null;
  }
  return (
    <Card className="border-2 border-good-border">
      <CardHeader>
        <Badge variant="good">
          <Check /> Lo que hiciste bien
        </Badge>
        <CardTitle className="pt-2">{textoFortaleza(comportamiento)}</CardTitle>
      </CardHeader>
    </Card>
  );
}

function Mejoras({ resultado }: { resultado: Resultado }) {
  if (resultado.mejoras.length === 0) {
    return null;
  }
  return (
    <section className="grid gap-3" aria-label="Para mejorar">
      {resultado.mejoras.map((punto) => {
        const texto = textoDe(punto.clave);
        return (
          <Card key={punto.clave} className="border-2 border-improve-border">
            <CardHeader>
              <Badge variant="improve">
                <ArrowUp /> Por mejorar
              </Badge>
              <CardTitle className="pt-2">{texto.mejora}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1">
              <p className="text-sm font-extrabold">Otra forma de decirlo</p>
              <p className="flex items-start gap-2 text-base">
                <MessageCircle aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
                <span>«{texto.otraForma}»</span>
              </p>
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}

function Resumen({ resultado }: { resultado: Resultado }) {
  if (resultado.modo === "normal" || resultado.modo === "textoFijo") {
    return (
      <>
        <Fortaleza resultado={resultado} />
        <Mejoras resultado={resultado} />
      </>
    );
  }
  return (
    <Notice variant="hint" title="Esta práctica no tiene resultado">
      {textoDeModo(resultado.modo)}
    </Notice>
  );
}

/** Where an action of the result leads. Without `href` the button does nothing (demo screen). */
export interface AccionesResultado {
  /** «Practicar esto» and «Practicar otra vez»: both start a new practice for now. */
  readonly hrefPracticar?: string | undefined;
  readonly hrefTerminar?: string | undefined;
}

function Accion({
  href,
  variante,
  className = "",
  children,
}: {
  href: string | undefined;
  variante: "default" | "outline" | "ghost";
  className?: string;
  children: string;
}) {
  if (href === undefined) {
    return (
      <Button variant={variante} className={className}>
        {children}
      </Button>
    );
  }
  return (
    <a href={href} className={buttonVariants({ variant: variante, className })}>
      {children}
    </a>
  );
}

/**
 * What the servant sees of a result, with no header: notices, strength, improvements, the mentor
 * card and the actions («Practicar esto» is the only primary one). Shared by the demonstration
 * screen and the real feedback of a practice. It never shows a grade, bars or question codes.
 */
export function CuerpoResultado({
  resultado,
  acciones,
}: {
  resultado: Resultado;
  acciones: AccionesResultado;
}) {
  const hayMejoras = resultado.mejoras.length > 0;
  return (
    <div className="grid gap-4">
      {resultado.modo === "textoFijo"
        ? null
        : resultado.avisos.map((aviso) => (
            <Notice key={aviso} title="Un aviso">
              {textoDeAviso(aviso)}
            </Notice>
          ))}

      <Resumen resultado={resultado} />

      <Card size="sm" className="bg-sunken">
        <CardHeader>
          <CardTitle>Tu mentora revisará esta práctica</CardTitle>
          <CardDescription>Lo que ves aquí es solo para ti.</CardDescription>
        </CardHeader>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Accion href={acciones.hrefPracticar} variante="default" className="sm:col-span-2">
          {hayMejoras ? "Practicar esto" : "Practicar otra vez"}
        </Accion>
        {hayMejoras ? (
          <Accion href={acciones.hrefPracticar} variante="outline">
            Practicar otra vez
          </Accion>
        ) : null}
        <Accion
          href={acciones.hrefTerminar}
          variante="ghost"
          className={hayMejoras ? "" : "sm:col-span-2"}
        >
          Terminar
        </Accion>
      </div>
    </div>
  );
}

/**
 * Demonstration screen of the practice result. It reads the result from `@govtech/juez`, built from
 * made-up judgments. The buttons do nothing yet: the real flow (HU-02) is not built.
 */
export function ResultadoPractica({ prefijo }: { prefijo: string }) {
  const [estado, enviar] = useMachine(selectorMachine);
  const ejemplo = ejemploDe(estado.context.codigo);
  const { resultado } = ejemplo;
  const idSelector = `${prefijo}-ejemplo`;

  return (
    <div className="grid gap-4">
      <Field>
        <Label htmlFor={idSelector}>Ejemplo que quieres ver</Label>
        <Select
          value={estado.context.codigo}
          onValueChange={(valor) => {
            const elegido = EJEMPLOS.find((opcion) => opcion.codigo === valor);
            if (elegido !== undefined) {
              enviar({ type: "elegir", codigo: elegido.codigo });
            }
          }}
        >
          <SelectTrigger id={idSelector}>
            <SelectValue placeholder="Elige un ejemplo" />
          </SelectTrigger>
          <SelectContent>
            {EJEMPLOS.map((opcion) => (
              <SelectItem key={opcion.codigo} value={opcion.codigo}>
                {opcion.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <div className="mx-auto grid w-full max-w-xl overflow-hidden rounded-2xl border-2 border-border bg-background">
        <AppHeader className="grid gap-3">
          <Steps steps={PASOS} current={2} aria-label="Pasos de la práctica" />
          <h3 className="text-2xl font-extrabold">Resultado de la práctica</h3>
        </AppHeader>
        <div className="grid gap-4 p-4 sm:p-6">
          <Badge variant="secondary">Datos de demostración</Badge>

          <CuerpoResultado resultado={resultado} acciones={{}} />
        </div>
      </div>
    </div>
  );
}
