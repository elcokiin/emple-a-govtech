import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

interface CatarsisDemo {
  readonly indiceServidor: number;
  readonly transcripcion: string;
  readonly estadoConsentimiento: "autorizado" | "rechazado" | "pendiente";
  readonly sentimiento: "positivo" | "neutro" | "negativo" | null;
  readonly sensacion: "bien" | "regular" | "cargado" | "necesito_hablar" | null;
  readonly satisfaccion: "alta" | "media" | "baja" | null;
  readonly puntajeSatisfaccion: number | null;
  readonly confianza: number | null;
  readonly requiereApoyo: boolean;
  readonly diasAtras: number;
}

const TELEFONOS_DEMO = [
  "+573001112201",
  "+573001112202",
  "+573001112203",
  "+573001112204",
  "+573001112205",
] as const;

const REGISTROS_DEMO: ReadonlyArray<CatarsisDemo> = [
  {
    indiceServidor: 0,
    transcripcion:
      "Hoy tuve una mañana exigente en ventanilla, pero logré orientar con calma a una señora mayor y se fue agradecida. Me sentí bien con mi trabajo. (Datos de demostración)",
    estadoConsentimiento: "autorizado",
    sentimiento: "positivo",
    sensacion: "bien",
    satisfaccion: "alta",
    puntajeSatisfaccion: 88,
    confianza: 0.91,
    requiereApoyo: false,
    diasAtras: 1,
  },
  {
    indiceServidor: 0,
    transcripcion:
      "Esta nota la dejo solo para mí: necesitaba soltar el cansancio acumulado del cierre de mes. (Datos de demostración)",
    estadoConsentimiento: "rechazado",
    sentimiento: null,
    sensacion: null,
    satisfaccion: null,
    puntajeSatisfaccion: null,
    confianza: null,
    requiereApoyo: false,
    diasAtras: 2,
  },
  {
    indiceServidor: 1,
    transcripcion:
      "La fila estuvo larguísima y varias personas llegaron molestas por los plazos del trámite; terminé el día bastante agotada. (Datos de demostración)",
    estadoConsentimiento: "autorizado",
    sentimiento: "negativo",
    sensacion: "cargado",
    satisfaccion: "baja",
    puntajeSatisfaccion: 34,
    confianza: 0.88,
    requiereApoyo: false,
    diasAtras: 1,
  },
  {
    indiceServidor: 2,
    transcripcion:
      "Semana con altibajos, algo cansado por el volumen de consultas telefónicas pero manejable con el equipo. (Datos de demostración)",
    estadoConsentimiento: "autorizado",
    sentimiento: "neutro",
    sensacion: "regular",
    satisfaccion: "media",
    puntajeSatisfaccion: 61,
    confianza: 0.84,
    requiereApoyo: false,
    diasAtras: 3,
  },
  {
    indiceServidor: 3,
    transcripcion:
      "Las prácticas del simulador me dieron seguridad para explicar un no con respeto; hoy me sentí muy tranquila y satisfecha. (Datos de demostración)",
    estadoConsentimiento: "autorizado",
    sentimiento: "positivo",
    sensacion: "bien",
    satisfaccion: "alta",
    puntajeSatisfaccion: 90,
    confianza: 0.93,
    requiereApoyo: false,
    diasAtras: 2,
  },
  {
    indiceServidor: 4,
    transcripcion:
      "Tuve dos atenciones muy tensas seguidas y me sentí desbordado, siento que necesito hablar con alguien de bienestar. (Datos de demostración)",
    estadoConsentimiento: "autorizado",
    sentimiento: "negativo",
    sensacion: "necesito_hablar",
    satisfaccion: "baja",
    puntajeSatisfaccion: 22,
    confianza: 0.89,
    requiereApoyo: true,
    diasAtras: 1,
  },
  {
    indiceServidor: 1,
    transcripcion:
      "Hoy el ambiente estuvo más tranquilo y entre compañeros nos turnamos para tomar pausas cortas. (Datos de demostración)",
    estadoConsentimiento: "autorizado",
    sentimiento: "positivo",
    sensacion: "bien",
    satisfaccion: "alta",
    puntajeSatisfaccion: 82,
    confianza: 0.87,
    requiereApoyo: false,
    diasAtras: 4,
  },
];

/**
 * Demo data for WhatsApp voice catharsis (local development only, labeled "Datos de demostración"):
 * links demo phone numbers to the 5 demo `servidor` accounts in Secretaría General (`SG`) and seeds
 * consented and private transcripts so trainer, admin, and server screens work out of the box.
 */
export const sembrarCatarsisDemo = (servidores: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    if (servidores.length === 0) {
      return;
    }
    const sql = yield* SqlClient.SqlClient;
    const [existente] = yield* sql<{ readonly total: number }>`
      SELECT count(*)::int AS total FROM catalogo.catarsis WHERE es_demo = true`;
    if ((existente?.total ?? 0) > 0) {
      return;
    }

    for (const [indice, usuarioId] of servidores.entries()) {
      const telefono = TELEFONOS_DEMO[indice];
      if (telefono === undefined) {
        continue;
      }
      yield* sql`
        INSERT INTO catalogo.telefono_usuario (usuario_id, telefono)
        VALUES (${usuarioId}, ${telefono})
        ON CONFLICT (usuario_id) DO NOTHING`;
    }

    const ahora = Date.now();
    for (const [indice, item] of REGISTROS_DEMO.entries()) {
      const usuarioId = servidores[item.indiceServidor] ?? servidores[0];
      const telefono = TELEFONOS_DEMO[item.indiceServidor] ?? TELEFONOS_DEMO[0];
      if (usuarioId === undefined) {
        continue;
      }
      const entidades = yield* sql<{ readonly entidadCodigo: string }>`
        SELECT entidad_codigo FROM catalogo.miembro_entidad WHERE usuario_id = ${usuarioId} LIMIT 1`;
      const entidadCodigo = entidades[0]?.entidadCodigo ?? "SG";
      const recibidoEn = new Date(
        ahora - item.diasAtras * 86_400_000 - indice * 3_600_000,
      ).toISOString();
      const consentidoEn =
        item.estadoConsentimiento === "pendiente"
          ? null
          : new Date(Date.parse(recibidoEn) + 120_000).toISOString();

      yield* sql`
        INSERT INTO catalogo.catarsis (
          id, mensaje_whatsapp_id, identidad_whatsapp, telefono,
          cuidador_id, entidad_codigo, transcripcion, datos_ocultos,
          estado_consentimiento, sentimiento, sensacion, satisfaccion,
          puntaje_satisfaccion, confianza, requiere_apoyo,
          origen_analisis, modelo_analisis, es_demo, recibido_en, consentido_en
        )
        VALUES (
          ${crypto.randomUUID()}::uuid,
          ${`wamid.demo.catarsis.${String(indice + 1)}`},
          ${telefono},
          ${telefono},
          ${usuarioId},
          ${entidadCodigo},
          ${item.transcripcion},
          0,
          ${item.estadoConsentimiento},
          ${item.sentimiento},
          ${item.sensacion},
          ${item.satisfaccion},
          ${item.puntajeSatisfaccion},
          ${item.confianza},
          ${item.requiereApoyo},
          ${item.sentimiento === null ? null : "jev"},
          ${item.sentimiento === null ? null : "jev-latest"},
          true,
          ${recibidoEn},
          ${consentidoEn}
        )
        ON CONFLICT (mensaje_whatsapp_id) DO NOTHING`;
    }
  });
