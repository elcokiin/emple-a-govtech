/**
 * Sends the practice reminder to one opted-in number or business-scoped user ID (BSUID).
 *
 *   AVISOS_TOKEN=... bun run aviso +573001234567
 *   AVISOS_TOKEN=... bun run aviso CO.1743254147594953
 *
 * The server still owns the Kapso key; this script only carries the shared token.
 */
const destinatario = Bun.argv[2];

if (destinatario === undefined) {
  console.error("Uso: bun run aviso <telefono-e164 | bsuid>");
  process.exit(1);
}

const apiUrl = (process.env.API_URL ?? "http://localhost:3001").replace(/\/$/u, "");
const token = process.env.AVISOS_TOKEN;
const enlace = process.env.PRACTICA_URL ?? "http://localhost:3000/practica";

if (token === undefined || token.length === 0) {
  console.error("Falta AVISOS_TOKEN en el entorno. Copia el valor de .env.");
  process.exit(1);
}

const esBsuid = /^[A-Z]{2}\./u.test(destinatario);
const cuerpo = esBsuid ? { bsuid: destinatario, enlace } : { telefono: destinatario, enlace };

const response = await fetch(`${apiUrl}/api/avisos`, {
  method: "POST",
  headers: { "content-type": "application/json", "x-avisos-token": token },
  body: JSON.stringify(cuerpo),
});

const respuesta: unknown = await response.json().catch(() => null);

if (!response.ok) {
  console.error(`La API respondió ${response.status}.`, respuesta);
  process.exit(1);
}

console.log("Aviso enviado.", respuesta);
