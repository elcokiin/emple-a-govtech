import * as Schema from "effect/Schema";

/** Public payload returned by the hello endpoint. */
export class Hello extends Schema.Class<Hello>("Hello")({
  message: Schema.String,
  timestamp: Schema.String,
}) {}

/** Public payload returned by the health endpoint. */
export class Health extends Schema.Class<Health>("Health")({
  status: Schema.Literal("ok"),
  uptimeSeconds: Schema.Number,
}) {}
