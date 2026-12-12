import { apiRoutes } from "@govtech/domain/routes";
import { Hello } from "@govtech/domain/hello";
import { joinUrl } from "@govtech/utils";
import * as Effect from "effect/Effect";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";

const apiBaseUrl = import.meta.env.VITE_API_URL ?? "";
const decodeHello = Schema.decodeUnknownEffect(Hello);

const requestHello = Effect.gen(function* () {
  const response = yield* Effect.tryPromise({
    try: () => fetch(joinUrl(apiBaseUrl, apiRoutes.hello)),
    catch: (cause) => new Error("Could not reach the API.", { cause }),
  });

  if (!response.ok) {
    return yield* Effect.fail(new Error(`The API responded with ${response.status}.`));
  }

  const payload = yield* Effect.tryPromise({
    try: () => response.json(),
    catch: (cause) => new Error("The API returned invalid JSON.", { cause }),
  });

  return yield* decodeHello(payload);
});

/** Async API state. Nothing in the component owns request lifecycle or loading state. */
export const helloAtom = Atom.make(requestHello).pipe(Atom.withLabel("hello"), Atom.keepAlive);
