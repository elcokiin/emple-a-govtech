import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { ChatCopiloto } from "../src/copiloto-chat.ts";

/** For test graphs built by hand that never reach the copilot chat. */
export const ChatCopilotoSinUso = Layer.succeed(ChatCopiloto, {
  preguntar: () => Effect.die("esta prueba no usa el chat del copiloto"),
});
