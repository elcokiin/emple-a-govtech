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
  Label,
  NativeSelect,
  NativeSelectOption,
  Notice,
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
import { EJEMPLOS, ejemploDe, type CodigoEjemplo } from "./ejemplos.ts";
import { selectorMachine } from "./resultado-machine.ts";

const PASOS = ["Caso", "Práctica", "Resultado"];

function esCodigo(valor: string): valor is CodigoEjemplo {
  return EJEMPLOS.some((ejemplo) => ejemplo.codigo === valor);
}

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

/**
 * Demonstration screen of the practice result. It reads the result from `@govtech/juez`, built from
 * made-up judgments. The buttons do nothing yet: the real flow (HU-02) is not built.
 */
export function ResultadoPractica({ prefijo }: { prefijo: string }) {
  const [estado, enviar] = useMachine(selectorMachine);
  const ejemplo = ejemploDe(estado.context.codigo);
  const { resultado } = ejemplo;
  const hayMejoras = resultado.mejoras.length > 0;
  const idSelector = `${prefijo}-ejemplo`;

  return (
    <div className="grid gap-4">
      <Field>
        <Label htmlFor={idSelector}>Ejemplo que quieres ver</Label>
        <NativeSelect
          id={idSelector}
          value={estado.context.codigo}
          onChange={(event) => {
            const valor = event.target.value;
            if (esCodigo(valor)) {
              enviar({ type: "elegir", codigo: valor });
            }
          }}
        >
          {EJEMPLOS.map((opcion) => (
            <NativeSelectOption key={opcion.codigo} value={opcion.codigo}>
              {opcion.nombre}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>

      <div className="mx-auto grid w-full max-w-xl overflow-hidden rounded-2xl border-2 border-border bg-background">
        <AppHeader className="grid gap-3">
          <Steps steps={PASOS} current={2} aria-label="Pasos de la práctica" />
          <h3 className="text-2xl font-extrabold">Resultado de la práctica</h3>
        </AppHeader>
        <div className="grid gap-4 p-4 sm:p-6">
          <Badge variant="secondary">Datos de demostración</Badge>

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
            <Button className="sm:col-span-2">
              {hayMejoras ? "Practicar esto" : "Practicar otra vez"}
            </Button>
            {hayMejoras ? <Button variant="outline">Practicar otra vez</Button> : null}
            <Button variant="ghost" className={hayMejoras ? "" : "sm:col-span-2"}>
              Terminar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
