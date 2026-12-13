import { DatosSesion, UsuarioCatalogo } from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { SesionesServicio } from "./sesiones.ts";

/** The EHS team member who schedules the demo sessions (same id as the console's test reviewer). */
const ORGANIZADOR = new UsuarioCatalogo({
  id: "c0de0000-0000-4000-8000-00000000a002",
  roles: ["autor", "revisor"],
});

const enDias = (dias: number, hora: number) => {
  const fecha = new Date(Date.now() + dias * 86_400_000);
  // Bogotá is UTC-5 all year: 9:00 there is 14:00 UTC.
  fecha.setUTCHours(hora + 5, 0, 0, 0);
  return fecha.toISOString();
};
const dia = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);

/**
 * Demo sessions for local development only ("datos de demostración"): one of each modality, plus an
 * in-person session that already started, with `cuidadorId` registered, so attendance can be taken.
 * Content is looked up by code in the seed; missing codes are skipped.
 */
export const sembrarSesionesDemo = (cuidadorId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const sesiones = yield* SesionesServicio;
    const filas = yield* sql<{ readonly id: string; readonly codigo: string }>`
    SELECT id, codigo FROM catalogo.contenido WHERE estado = 'publicado'`;
    const ids = (codigos: ReadonlyArray<string>) =>
      codigos.flatMap((codigo) =>
        filas.filter((fila) => fila.codigo === codigo).map((fila) => fila.id),
      );
    const programar = (datos: typeof DatosSesion.Encoded) =>
      sesiones.programar(Schema.decodeUnknownSync(DatosSesion)(datos), ORGANIZADOR);

    yield* programar({
      titulo: "Taller: atender a una persona alterada",
      descripcion:
        "Práctica en parejas con el protocolo P-2.7 y el caso de Esther. Datos de demostración.",
      tema: "TEC-PRO",
      agenda: {
        modalidad: "presencial",
        inicio: enDias(3, 9),
        fin: enDias(3, 11),
        lugar: "SuperCADE Américas, sala de capacitación 2",
        cupo: 2,
      },
      contenidoIds: ids(["P-2.7", "CASO-2.7", "T-0001"]),
    });
    yield* programar({
      titulo: "Miércoles de Servicio: lenguaje claro al teléfono",
      descripcion: "Sesión en vivo por Teams con ejemplos de la Línea 195. Datos de demostración.",
      tema: "TEC-COM",
      agenda: {
        modalidad: "virtual_sincronica",
        inicio: enDias(5, 15),
        fin: enDias(5, 16),
        enlace: "https://teams.microsoft.com/l/meetup-join/demo-ruta-del-cuidador",
        cupo: 80,
      },
      contenidoIds: ids(["C-3", "T-0013", "T-0014"]),
    });
    yield* programar({
      titulo: "Autoestudio: atención a personas mayores",
      descripcion: "Lee el protocolo y responde las tarjetas a tu ritmo. Datos de demostración.",
      tema: "TEC-PRO",
      agenda: {
        modalidad: "virtual_asincronica",
        disponibleDesde: dia(0),
        disponibleHasta: dia(14),
      },
      contenidoIds: ids(["P-1.9", "CASO-1.9", "T-0002"]),
    });
    const empezada = yield* programar({
      titulo: "Comunidad de práctica: habitante de calle",
      descripcion: "Encuentro presencial para compartir casos reales. Datos de demostración.",
      tema: "TEC-PRO",
      agenda: {
        modalidad: "presencial",
        inicio: enDias(1, 9),
        fin: enDias(1, 11),
        lugar: "SuperCADE CAD, auditorio",
        cupo: 30,
      },
      contenidoIds: ids(["P-1.3", "CASO-1.3"]),
    });
    yield* sesiones.inscribirse(empezada.id, cuidadorId);
    // Move it to the past so the team can take attendance in the demo.
    yield* sql`
    UPDATE catalogo.sesion SET inicio = now() - interval '1 hour', fin = now() + interval '1 hour'
    WHERE id = ${empezada.id}`;
  });
