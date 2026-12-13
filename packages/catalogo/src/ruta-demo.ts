import { esDescanso } from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** The console's test caregiver (same id as the API's test user). */
const CUIDADOR_PRUEBA = "c0de0000-0000-4000-8000-00000000c001";

/** Finished by the test caregiver: cycle 1 of protocols and of SER complete, communication started. */
const COMPLETADOS = ["C-3", "T-0009", "T-0010", "T-0019", "T-0020", "T-0013"];

/** Other made-up caregivers, so the team sees totals of feelings (they need 5 answers). */
const SENSACIONES = ["bien", "bien", "regular", "cargado", "bien", "cargado", "bien"] as const;

const MEJORAS = [
  "Me gustaría ver más casos de atención telefónica, con ejemplos de la Línea 195. (Datos de demostración)",
  "Las tarjetas de personas mayores son muy útiles; quisiera una sesión presencial sobre ese tema. (Datos de demostración)",
];

const SITUACIONES = [
  {
    quePaso:
      "Una persona llegó muy alterada porque llevaba tres visitas sin respuesta a su petición. Empezó a grabarme con el celular. (Datos de demostración)",
    comoLaGestione:
      "Respiré, la escuché sin interrumpir y le dije que entendía su molestia. Revisé el estado de la petición con ella y le di el número de radicado y el plazo. Se fue más tranquila.",
    tema: "TEC-PRO",
    autorizaCompartir: true,
  },
  {
    quePaso:
      "Un señor que no lee bien no entendía el formulario y le daba pena decirlo. (Datos de demostración)",
    comoLaGestione:
      "Le propuse llenarlo juntos, leyendo en voz baja cada pregunta, sin apurarlo. Usé palabras sencillas.",
    tema: "TEC-COM",
    autorizaCompartir: false,
  },
];

const restarDias = (fecha: string, dias: number) =>
  new Date(Date.parse(`${fecha}T00:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);

/** The last `cantidad` workdays before today in Bogotá, newest first, skipping the third one. */
const diasDeRacha = (cantidad: number) => {
  const hoy = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);
  const laborables: Array<string> = [];
  for (let atras = 1; laborables.length < cantidad + 1; atras += 1) {
    const fecha = restarDias(hoy, atras);
    if (!esDescanso(fecha)) {
      laborables.push(fecha);
    }
  }
  // One missed workday in the middle, covered by a wildcard.
  return laborables.filter((_, indice) => indice !== 2);
};

/**
 * Demo data for the learning route, local development only ("datos de demostración"): progress and
 * streak days for the test caregiver, and anonymous Cuéntame entries from made-up caregivers.
 */
export const sembrarRutaDemo = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const contenidos = yield* sql<{ readonly id: string; readonly codigo: string }>`
    SELECT id, codigo FROM catalogo.contenido WHERE estado = 'publicado'`;
  const idDe = (codigo: string) => contenidos.find((fila) => fila.codigo === codigo)?.id;
  const dias = diasDeRacha(7);

  for (const [indice, fecha] of dias.entries()) {
    const codigo = COMPLETADOS[indice];
    const contenidoId = idDe(codigo ?? "T-0014");
    if (contenidoId === undefined) {
      continue;
    }
    const instante = `${fecha}T20:00:00.000Z`;
    yield* sql`
      INSERT INTO catalogo.avance_recibido (client_id, cuidador_id, contenido_id, recibido_en)
      VALUES (${crypto.randomUUID()}, ${CUIDADOR_PRUEBA}, ${contenidoId}, ${instante})`;
    if (codigo !== undefined) {
      yield* sql`
        INSERT INTO catalogo.progreso_contenido
          (cuidador_id, contenido_id, porcentaje, estado, completado_en, actualizado_en)
        VALUES (${CUIDADOR_PRUEBA}, ${contenidoId}, 100, 'completado', ${instante}, ${instante})
        ON CONFLICT DO NOTHING`;
    }
  }

  const otro = () => crypto.randomUUID();
  for (const sensacion of SENSACIONES) {
    yield* sql`
      INSERT INTO catalogo.cuentame (id, cuidador_id, tipo, entrada)
      VALUES (${crypto.randomUUID()}, ${otro()}, 'sensacion', ${JSON.stringify({
        tipo: "sensacion",
        sensacion,
        sobre: "practica",
        comentario: "",
      })}::jsonb)`;
  }
  for (const comentario of MEJORAS) {
    yield* sql`
      INSERT INTO catalogo.cuentame (id, cuidador_id, tipo, entrada)
      VALUES (${crypto.randomUUID()}, ${otro()}, 'mejora', ${JSON.stringify({
        tipo: "mejora",
        contenidoId: null,
        comentario,
      })}::jsonb)`;
  }
  for (const situacion of SITUACIONES) {
    yield* sql`
      INSERT INTO catalogo.cuentame (id, cuidador_id, tipo, entrada)
      VALUES (${crypto.randomUUID()}, ${otro()}, 'situacion', ${JSON.stringify({
        tipo: "situacion",
        ...situacion,
      })}::jsonb)`;
  }
});
