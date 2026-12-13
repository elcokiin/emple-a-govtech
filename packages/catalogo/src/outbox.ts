import { EventoCatalogo } from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

const codificar = Schema.encodeSync(EventoCatalogo);

/**
 * Queues an event in the outbox (scope §5.2). Call it inside the transaction of the change it
 * describes: if the change rolls back, so does the event.
 */
export const encolarEvento = (evento: EventoCatalogo) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      INSERT INTO catalogo.outbox (tipo, carga)
      VALUES (${evento._tag}, ${JSON.stringify(codificar(evento))}::jsonb)`;
  });
