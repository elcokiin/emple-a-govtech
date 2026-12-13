import { esTelefonoValido, normalizarTelefono } from "@govtech/utils";
import {
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldError,
  FieldNote,
  Input,
  Label,
  Notice,
  Spinner,
  Switch,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import { MessageCircle, RefreshCw } from "lucide-react";
import { ENLACE_WHATSAPP_BOT } from "../enlaces.ts";
import { avisosMachine } from "./avisos-machine.ts";

/** Opt-in for the WhatsApp reminder. The phone number stays in the machine. */
export function AvisosPanel() {
  const [snapshot, send] = useMachine(avisosMachine);
  const { telefono, acepta, mensaje } = snapshot.context;
  const guardando = snapshot.matches("guardando");
  const consultando = snapshot.matches("consultando");
  const ocupado = guardando || consultando;
  const telefonoValido = esTelefonoValido(normalizarTelefono(telefono));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Aviso por WhatsApp</CardTitle>
        <CardDescription>
          Un mensaje corto con el enlace a tu práctica. Sin resultados y sin detalles de tu
          atención.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field>
          <Label htmlFor="avisos-telefono">Tu número de WhatsApp</Label>
          <Input
            id="avisos-telefono"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+57 300 123 4567"
            value={telefono}
            disabled={ocupado}
            aria-invalid={telefono.length > 0 && !telefonoValido}
            aria-describedby="avisos-telefono-nota"
            onValueChange={(value) => send({ type: "cambiarTelefono", telefono: value })}
          />
          {telefono.length > 0 && !telefonoValido ? (
            <FieldError>
              Escribe el número con el indicativo, por ejemplo +57 300 123 4567.
            </FieldError>
          ) : (
            <FieldNote id="avisos-telefono-nota">
              Solo lo usamos para enviarte el enlace. Puedes pedir la baja cuando quieras.
            </FieldNote>
          )}
        </Field>

        <div className="flex items-center justify-between gap-4 rounded-lg border-2 border-control px-4 py-3">
          <Label htmlFor="avisos-acepta" className="font-extrabold">
            Quiero recibir avisos
          </Label>
          <Switch
            id="avisos-acepta"
            checked={acepta}
            disabled={ocupado}
            onCheckedChange={(checked) => send({ type: "cambiarAcepta", acepta: checked })}
          />
        </div>

        {mensaje === null ? null : (
          <Notice variant="info" title="Estado de tus avisos">
            {mensaje}
          </Notice>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            disabled={ocupado || !telefonoValido}
            aria-busy={guardando}
            onClick={() => send({ type: "guardar" })}
          >
            {guardando ? (
              <Spinner size="sm" data-icon="inline-start" />
            ) : (
              <MessageCircle data-icon="inline-start" />
            )}
            {guardando ? "Guardando…" : "Guardar preferencia"}
          </Button>
          <Button
            variant="outline"
            disabled={ocupado || !telefonoValido}
            aria-busy={consultando}
            onClick={() => send({ type: "consultar" })}
          >
            {consultando ? (
              <Spinner size="sm" data-icon="inline-start" />
            ) : (
              <RefreshCw data-icon="inline-start" />
            )}
            {consultando ? "Consultando…" : "Consultar estado"}
          </Button>
          <a
            className={buttonVariants({ variant: "outline" })}
            href={ENLACE_WHATSAPP_BOT}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle data-icon="inline-start" />
            Abrir WhatsApp
          </a>
        </div>

        <FieldNote>
          Si envías una nota de voz por WhatsApp, la transcribimos como tu catarsis privada (nunca
          guardamos el audio) y te preguntamos si autorizas usar esa información para medir tu
          satisfacción y ayudarte de manera más individualizada. Al guardar tu número con sesión
          iniciada, queda vinculado a tu perfil en Catarsis.
        </FieldNote>

        <FieldNote>
          Conversas con una IA: no escribas ni dictes datos reales de ciudadanos. Datos de
          demostración: el enlace de práctica es un ejemplo y el número sale de la cuenta de Kapso
          del proyecto.
        </FieldNote>
      </CardContent>
    </Card>
  );
}
