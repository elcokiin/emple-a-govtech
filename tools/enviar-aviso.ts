/**
 * Sends the practice reminder to one opted-in number through the local API.
 *
 *   AVISOS_TOKEN=... bun run aviso +573001234567
 *
 * The server still owns the Kapso key; this script only carries the shared token.
 */
const telefono = Bun.argv[2];

if (telefono === undefined) {
  console.error("Uso: bun run aviso <telefono-en-formato-e164>");
  process.exit(1);
}

const apiUrl = (process.env.API_URL ?? "http://localhost:3001").replace(/\/$/u, "");
const token = process.env.AVISOS_TOKEN;
const enlace = process.env.PRACTICA_URL ?? "http://localhost:3000/practica";

if (token === undefined || token.length === 0) {
  console.error("Falta AVISOS_TOKEN en el entorno. Copia el valor de .env.");
  process.exit(1);
}

const response = await fetch(`${apiUrl}/api/avisos`, {
  method: "POST",
  headers: { "content-type": "application/json", "x-avisos-token": token },
  body: JSON.stringify({ telefono, enlace }),
});

const cuerpo: unknown = await response.json().catch(() => null);

if (!response.ok) {
  console.error(`La API respondió ${response.status}.`, cuerpo);
  process.exit(1);
}

console.log("Aviso enviado.", cuerpo);
