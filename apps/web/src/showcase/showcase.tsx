import type { ReactNode } from "react";
import { ResultadoPractica } from "../resultado/resultado-practica.tsx";
import {
  AppHeader,
  AppNav,
  Badge,
  Bubble,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  CaseCard,
  CharacterAvatar,
  Checkbox,
  Choice,
  ChoiceGroup,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Conversation,
  DateInput,
  FactChip,
  Field,
  FieldError,
  FieldNote,
  Input,
  Label,
  LoadingBar,
  LoadingState,
  LockedCase,
  MicButton,
  MoodMeter,
  Notice,
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
  PasswordInput,
  Progress,
  ProgressLabel,
  ProgressValue,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Skeleton,
  SourceNote,
  Spinner,
  Steps,
  Switch,
  Textarea,
  TimeInput,
  TypingBubble,
  VoiceWave,
  WeekStamps,
} from "@govtech/ui";
import {
  ArrowUp,
  CalendarCheck,
  Check,
  ChevronDown,
  House,
  Info,
  MessageCircleQuestionMark,
  Send,
  TriangleAlert,
  User,
  X,
} from "lucide-react";

const steps = ["Caso", "Práctica", "Resultado"];
const nav = [
  { label: "Inicio", href: "#inicio", icon: House },
  { label: "Asistente", href: "#asistente", icon: MessageCircleQuestionMark },
  { label: "Mi semana", href: "#mi-semana", icon: CalendarCheck },
  { label: "Mis datos", href: "#mis-datos", icon: User },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

/** Every component once, inside one theme. `theme` prefixes ids so both columns stay valid. */
function Components({ theme }: { theme: "claro" | "oscuro" }) {
  return (
    <div className="grid content-start gap-10 bg-background p-6 text-foreground sm:p-10">
      <h1 className="text-4xl font-extrabold tracking-tight">En {theme}</h1>

      <Section title="Pantalla: Resultado de la práctica">
        <p className="max-w-prose text-sm text-muted-foreground">
          Muestra con datos de demostración. El resultado lo arma <code>@govtech/juez</code>; los
          botones aún no llevan a ninguna parte porque falta el recorrido de práctica (HU-02).
        </p>
        <ResultadoPractica prefijo={theme} />
      </Section>

      <Section title="Botones">
        <div className="flex flex-wrap gap-3">
          <Button>Empezar la práctica</Button>
          <Button variant="outline">Probar otro caso</Button>
          <Button variant="destructive">
            <TriangleAlert />
            Necesito ayuda ahora
          </Button>
          <Button aria-busy="true">
            <Spinner size="sm" />
            Preparando
          </Button>
          <Button disabled>Desactivado</Button>
          <Button variant="secondary">Secundario</Button>
          <Button variant="ghost">Ahora no</Button>
          <Button variant="link">Ver la fuente</Button>
          <Button variant="outline" aria-pressed="true">
            Opción elegida
          </Button>
          <Button variant="outline" size="icon" aria-label="Cerrar">
            <X />
          </Button>
        </div>
      </Section>

      <Section title="Etiquetas">
        <div className="flex flex-wrap gap-2.5">
          <Badge variant="good">
            <Check /> Muy bien
          </Badge>
          <Badge variant="improve">
            <ArrowUp /> Por mejorar
          </Badge>
          <Badge variant="destructive">
            <TriangleAlert /> Sin conexión
          </Badge>
          <Badge variant="info">
            <Info /> Simulada con IA
          </Badge>
          <Badge variant="secondary">Datos de demostración</Badge>
        </div>
      </Section>

      <Section title="Tarjeta">
        <Card>
          <CardHeader>
            <CardTitle>Trámite rechazado</CardTitle>
            <CardDescription>Doña Gloria, ciudadana simulada</CardDescription>
          </CardHeader>
          <CardContent>
            Le rechazaron el trámite por segunda vez y nadie le ha dicho por qué.
          </CardContent>
          <CardFooter>
            <p>
              <strong>Tu reto:</strong> hoy la respuesta es «no». Explícasela bien.
            </p>
          </CardFooter>
        </Card>
      </Section>

      <Section title="Campos">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field>
            <Label htmlFor={`${theme}-respuesta`}>Tu respuesta</Label>
            <Input id={`${theme}-respuesta`} placeholder="Escribe aquí" />
          </Field>
          <Field>
            <Label htmlFor={`${theme}-codigo`}>Código del reporte</Label>
            <Input
              id={`${theme}-codigo`}
              defaultValue="12"
              aria-invalid="true"
              aria-describedby={`${theme}-codigo-error`}
            />
            <FieldError id={`${theme}-codigo-error`}>
              El código está incompleto. Revísalo.
            </FieldError>
          </Field>
          <Field>
            <Label htmlFor={`${theme}-relato`}>¿Qué pasó?</Label>
            <Textarea
              id={`${theme}-relato`}
              placeholder="Describe brevemente la situación ocurrida..."
              aria-describedby={`${theme}-relato-nota`}
            />
            <FieldNote id={`${theme}-relato-nota`}>No incluyas datos del ciudadano.</FieldNote>
          </Field>
          <Field>
            <Label htmlFor={`${theme}-clave`}>Clave</Label>
            <PasswordInput
              id={`${theme}-clave`}
              defaultValue="Cuidadores2026!"
              autoComplete="current-password"
            />
          </Field>
          <Field>
            <Label htmlFor={`${theme}-entidad`}>Entidad</Label>
            <Select defaultValue="todas">
              <SelectTrigger id={`${theme}-entidad`}>
                <SelectValue placeholder="Elige una entidad" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas las entidades</SelectItem>
                <SelectItem value="a">Secretaría General</SelectItem>
                <SelectItem value="b">SuperCADE CAD</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Progress value={65}>
          <ProgressLabel>Avance del microcurso</ProgressLabel>
          <ProgressValue />
        </Progress>
        <Collapsible>
          <CollapsibleTrigger>
            <span>Ver la respuesta sugerida</span>
            <ChevronDown aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent>
            Valida primero la emoción de la persona antes de explicar el siguiente paso.
          </CollapsibleContent>
        </Collapsible>
      </Section>

      <Section title="Fechas, horas y números">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field>
            <Label id={`${theme}-fecha`}>Fecha de la sesión</Label>
            <DateInput aria-labelledby={`${theme}-fecha`} defaultValue="2026-12-13" />
            <FieldNote>Se guarda como 2026-12-13.</FieldNote>
          </Field>
          <Field>
            <Label id={`${theme}-hora`}>Hora de inicio</Label>
            <TimeInput aria-labelledby={`${theme}-hora`} defaultValue="14:30" />
            <FieldNote>Formato de 24 horas.</FieldNote>
          </Field>
          <Field>
            <Label htmlFor={`${theme}-cupos`}>Cupos</Label>
            <NumberInput defaultValue={12} min={1}>
              <NumberInputGroup>
                <NumberInputControl id={`${theme}-cupos`} />
                <NumberInputIncrement />
                <NumberInputDecrement />
              </NumberInputGroup>
            </NumberInput>
          </Field>
          <Field>
            <Label id={`${theme}-fecha-invalida`}>Fecha fuera de plazo</Label>
            <DateInput
              aria-labelledby={`${theme}-fecha-invalida`}
              defaultValue="2020-01-01"
              min="2026-01-01"
            />
            <FieldError>La fecha ya pasó.</FieldError>
          </Field>
          <Field>
            <Label id={`${theme}-fecha-vacia`}>Fecha sin elegir</Label>
            <DateInput aria-labelledby={`${theme}-fecha-vacia`} />
            <FieldNote>Así se ve vacía.</FieldNote>
          </Field>
          <Field>
            <Label id={`${theme}-fecha-bloqueada`}>Fecha bloqueada</Label>
            <DateInput
              aria-labelledby={`${theme}-fecha-bloqueada`}
              defaultValue="2026-12-13"
              disabled
            />
            <FieldNote>No se puede cambiar.</FieldNote>
          </Field>
        </div>
      </Section>

      <Section title="Selección">
        <div className="grid gap-1">
          <Label className="min-h-12">
            <Checkbox /> Permito que guarden mi avance
          </Label>
          <Label className="min-h-12">
            <Checkbox defaultChecked /> Casilla marcada
          </Label>
          <Label className="min-h-12">
            <Switch defaultChecked /> Recordarme practicar
          </Label>
        </div>
        <RadioGroup defaultValue="carga" aria-label="¿Cómo quedaste?">
          <Label className="min-h-12">
            <RadioGroupItem value="bien" /> Bien
          </Label>
          <Label className="min-h-12">
            <RadioGroupItem value="carga" /> Con carga
          </Label>
        </RadioGroup>
      </Section>

      <Separator />

      <Section title="Avisos">
        <Notice title="Practicas con una IA">No escribas datos reales de ciudadanos.</Notice>
        <Notice variant="good" title="Guardamos tu avance">
          Solo tú puedes verlo.
        </Notice>
        <Notice variant="hint" title="Una pista">
          Antes de explicar, reconoce lo que siente.
        </Notice>
        <Notice
          variant="danger"
          title="Doña Gloria no pudo responder"
          action={<Button variant="outline">Reintentar</Button>}
        >
          Tu mensaje sigue aquí. Inténtalo otra vez.
        </Notice>
      </Section>

      <Section title="Encabezados y conversación">
        <AppHeader className="grid gap-3">
          <strong className="text-lg font-extrabold">Entrenador de Cuidadores</strong>
          <Steps steps={steps} current={1} aria-label="Pasos de la práctica" />
        </AppHeader>
        <div className="overflow-hidden rounded-2xl">
          <AppHeader variant="urgent" className="flex items-center justify-between gap-3">
            <div className="leading-snug">
              <strong className="text-lg font-extrabold">Doña Gloria</strong>
              <p className="text-sm">Ciudadana simulada con IA</p>
            </div>
            <Button variant="outline" size="sm" className="hover:bg-primary-hover">
              <TriangleAlert />
              Ayuda
            </Button>
          </AppHeader>
          <MoodMeter mood="Más tranquila" className="bg-card px-4 py-3" />
          <Conversation>
            <Bubble>¡Otra vez me rechazaron el trámite y nadie me explica!</Bubble>
            <Bubble own>Doña Gloria, entiendo su molestia. Cuénteme qué le dijeron.</Bubble>
            <TypingBubble label="Doña Gloria está escribiendo" />
          </Conversation>
          <div className="flex gap-2 bg-card p-4">
            <Input aria-label="Tu respuesta" placeholder="Escribe aquí" />
            <Button size="icon" aria-label="Enviar">
              <Send />
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Casos, sellos y datos rápidos">
        <Card>
          <CardHeader>
            <CardTitle>Tu semana</CardTitle>
            <CardDescription>Tres prácticas la completan. El lunes empieza otra.</CardDescription>
          </CardHeader>
          <CardContent>
            <WeekStamps done={1} />
          </CardContent>
        </Card>
        <CaseCard
          title="Trámite rechazado"
          skill="Explicar un «no»"
          duration="2 minutos"
          done
          action={<Button variant="outline">Practicar otra vez</Button>}
        >
          Es la segunda vez y nadie le explica por qué. Hoy la respuesta es «no».
        </CaseCard>
        <LockedCase
          title="Se cayó el sistema a mitad del trámite"
          hint="Se abre al terminar un caso más."
        />
        <div className="flex flex-wrap gap-2">
          <FactChip>El final es lo que más se recuerda</FactChip>
          <FactChip>«Cálmese» no calma</FactChip>
        </div>
        <SourceNote>Manual de Servicio a la Ciudadanía, versión 3, página 54.</SourceNote>
      </Section>

      <Section title="Preguntas con opciones">
        <ChoiceGroup legend="¿Cómo te sentiste esta semana?">
          <Choice name={`${theme}-animo`}>Bien</Choice>
          <Choice name={`${theme}-animo`} defaultChecked>
            Con mucha carga
          </Choice>
          <Choice name={`${theme}-animo`}>Prefiero no decir</Choice>
        </ChoiceGroup>
        <ChoiceGroup legend="¿Qué pesó más?" note="Elige las que quieras.">
          <Choice type="checkbox" defaultChecked>
            Casos sin solución
          </Choice>
          <Choice type="checkbox">Filas largas</Choice>
        </ChoiceGroup>
      </Section>

      <Section title="Personaje de la práctica por voz">
        <p className="max-w-prose text-sm text-muted-foreground">
          Cara ilustrada de la persona simulada. El mismo nombre da siempre la misma cara. Habla,
          escucha, piensa y parpadea; con «reducir movimiento» queda quieta. Datos de demostración.
        </p>
        <div className="flex flex-wrap items-end gap-8">
          <figure className="grid justify-items-center gap-2">
            <CharacterAvatar name="Gloria Rincón" age={62} state="talking" />
            <figcaption className="text-sm font-extrabold">Habla doña Gloria</figcaption>
          </figure>
          <figure className="grid justify-items-center gap-2">
            <CharacterAvatar
              name="Hernando Pulido"
              role="citizen-man"
              state="listening"
              level={0.6}
            />
            <figcaption className="text-sm font-extrabold">Te escucha</figcaption>
          </figure>
          <figure className="grid justify-items-center gap-2">
            <CharacterAvatar name="Yuliana Mora" state="thinking" size={112} />
            <figcaption className="text-sm font-extrabold">Pensando</figcaption>
          </figure>
          <figure className="grid justify-items-center gap-2">
            <CharacterAvatar name="Rosa Amaya" size={96} />
            <figcaption className="text-sm font-extrabold">En reposo</figcaption>
          </figure>
        </div>
      </Section>

      <Section title="Estados de carga">
        <div className="flex flex-wrap items-center gap-4">
          <Spinner size="xs" />
          <Spinner size="sm" />
          <Spinner size="default" />
          <Spinner size="lg" />
          <Spinner size="xl" />
          <Spinner label="Cargando módulo" />
        </div>
        <div className="grid max-w-md gap-3">
          <LoadingBar label="Progreso de verificación" />
          <LoadingBar variant="primary" label="Progreso de envío" />
          <LoadingBar variant="default" label="Progreso general" />
        </div>
        <LoadingState
          variant="inline"
          title="Subiendo archivo al catálogo…"
          description="Validamos el documento antes de publicarlo."
        />
        <LoadingState
          variant="card"
          eyebrow="Práctica"
          title="Preparando tu práctica…"
          description="Estamos armando la situación para que practiques paso a paso."
          showBar
        />
        <div className="grid gap-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
        </div>
      </Section>

      <Section title="Menú y voz">
        <AppHeader>
          <AppNav items={nav} current="Inicio" placement="top" />
        </AppHeader>
        <AppNav items={nav} current="Mi semana" placement="bottom" className="max-w-sm" />
        <div className="flex items-center gap-4">
          <MicButton listening />
          <p className="flex items-center gap-2 font-extrabold">
            <VoiceWave speaker="person" /> Te escucho
          </p>
        </div>
        <div className="flex items-center gap-4">
          <MicButton listening={false} />
          <p className="flex items-center gap-2 font-extrabold">
            <VoiceWave speaker="citizen" /> Habla doña Gloria
          </p>
        </div>
      </Section>
    </div>
  );
}

export function Showcase() {
  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <Components theme="claro" />
      <div className="dark grid">
        <Components theme="oscuro" />
      </div>
    </main>
  );
}
