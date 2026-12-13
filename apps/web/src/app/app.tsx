import { useAtomValue } from "@effect/atom-react";
import { apiRoutes } from "@govtech/domain/routes";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@govtech/ui";
import { formatTimestamp } from "@govtech/utils";
import { useMachine } from "@xstate/react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  ArrowUpRight,
  Boxes,
  Braces,
  Minus,
  Plus,
  RotateCcw,
  Server,
  Sparkles,
  Workflow,
} from "lucide-react";
import { counterMachine } from "./counter-machine.ts";
import { AvisosPanel } from "./avisos-panel.tsx";
import { helloAtom } from "./hello-atom.ts";

const stack = [
  { icon: Braces, label: "Effect" },
  { icon: Sparkles, label: "React 19" },
  { icon: Workflow, label: "XState" },
  { icon: Boxes, label: "shadcn/ui" },
  { icon: Server, label: "Alchemy" },
];

function HelloPanel() {
  const hello = useAtomValue(helloAtom);

  return AsyncResult.match(hello, {
    onInitial: () => <p className="text-sm text-muted-foreground">Contacting the API…</p>,
    onFailure: () => (
      <p className="text-sm text-destructive">
        The API did not answer. Start it with <code>bun run dev:api</code>.
      </p>
    ),
    onSuccess: ({ value }) => (
      <div className="space-y-2">
        <p className="text-lg font-medium">{value.message}</p>
        <p className="text-sm text-muted-foreground">
          Response received {formatTimestamp(value.timestamp)}. This value is validated with the
          shared Effect Schema before React renders it.
        </p>
      </div>
    ),
  });
}

function CounterPanel() {
  const [snapshot, send] = useMachine(counterMachine);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-5xl font-semibold tabular-nums">
          {snapshot.context.count}
        </span>
        <span className="text-sm text-muted-foreground">events handled by XState</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => send({ type: "increment" })}>
          <Plus data-icon="inline-start" />
          Increment
        </Button>
        <Button
          variant="outline"
          onClick={() => send({ type: "decrement" })}
          disabled={snapshot.context.count === 0}
        >
          <Minus data-icon="inline-start" />
          Decrement
        </Button>
        <Button variant="ghost" onClick={() => send({ type: "reset" })}>
          <RotateCcw data-icon="inline-start" />
          Reset
        </Button>
      </div>
    </div>
  );
}

export function App() {
  return (
    <main className="relative min-h-svh overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,var(--color-muted),transparent_45%)]"
      />
      <div className="relative mx-auto flex min-h-svh w-full max-w-5xl flex-col gap-10 px-6 py-12">
        <header className="flex flex-col gap-4">
          <Badge variant="outline" className="w-fit">
            <Sparkles data-icon="inline-start" />
            Govtech starter
          </Badge>
          <div className="space-y-3">
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Hello world, without the accidental complexity.
            </h1>
            <p className="max-w-2xl text-lg text-muted-foreground">
              A typed monorepo with Effect at the core, React on top, XState for flows, UI SDK
              components and infrastructure as code. No <code>useState</code>, no{" "}
              <code>useEffect</code>, no hand-written API types.
            </p>
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <AvisosPanel />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Hello from the backend</CardTitle>
              <CardDescription>
                The web app reads an Effect Atom backed by the shared API contract.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <HelloPanel />
            </CardContent>
            <CardFooter className="justify-between text-xs text-muted-foreground">
              <span>GET {apiRoutes.hello}</span>
              <span>Effect Schema validated</span>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>UI flow with XState</CardTitle>
              <CardDescription>
                A state machine owns the interaction. React only renders snapshots.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CounterPanel />
            </CardContent>
            <CardFooter className="justify-between text-xs text-muted-foreground">
              <span>counterMachine</span>
              <span>@xstate/react</span>
            </CardFooter>
          </Card>
        </section>

        <section className="flex flex-wrap items-center gap-2">
          {stack.map(({ icon: Icon, label }) => (
            <span
              key={label}
              className="inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1.5 text-sm text-muted-foreground shadow-xs backdrop-blur"
            >
              <Icon aria-hidden className="size-4" />
              {label}
            </span>
          ))}
        </section>

        <footer className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t pt-6 text-sm text-muted-foreground">
          <span>packages/domain owns the contract. apps/api implements it.</span>
          <a
            className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
            href="https://effect.website"
            target="_blank"
            rel="noreferrer"
          >
            Read the Effect docs
            <ArrowUpRight className="size-4" />
          </a>
        </footer>
      </div>
    </main>
  );
}
