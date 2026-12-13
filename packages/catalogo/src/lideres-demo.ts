import { DatosSesion, UsuarioCatalogo } from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { LiderServicio } from "./lider.ts";
import { SesionesServicio } from "./sesiones.ts";

/** Content the EHS team enables for leaders in the demo, by code. */
const HABILITADOS = [
  "C-2",
  "C-3",
  "P-1.3",
  "P-1.9",
  "P-2.7",
  "CASO-1.9",
  "T-0001",
  "T-0002",
  "T-0009",
  "T-0013",
  "T-0014",
  "T-0019",
];

const EQUIPO = new UsuarioCatalogo({
  id: "c0de0000-0000-4000-8000-00000000a002",
  roles: ["autor", "revisor"],
});

const enDias = (dias: number, hora: number) => {
  const fecha = new Date(Date.now() + dias * 86_400_000);
  fecha.setUTCHours(hora + 5, 0, 0, 0);
  return fecha.toISOString();
};

/**
 * Demo data for entity leaders ("datos de demostración"): the leader and the servers in the
 * Secretaría General, content enabled for leaders, and one in-person session of the leader waiting
 * for approval. Does nothing if any entity already has members. `conPendiente: false` skips that
 * session, for a shared database where older versions of the app cannot read a pending session.
 */
export const sembrarLideresDemo = (
  liderId: string,
  servidores: ReadonlyArray<string>,
  conPendiente = true,
) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const lider = yield* LiderServicio;
    const sesiones = yield* SesionesServicio;
    const yaHay = yield* sql`SELECT 1 FROM catalogo.miembro_entidad LIMIT 1`;
    if (yaHay.length > 0) {
      return false;
    }
    for (const id of [liderId, ...servidores]) {
      yield* lider.asignar(id, "SG");
    }
    const filas = yield* sql<{ readonly id: string; readonly codigo: string }>`
      SELECT id, codigo FROM catalogo.contenido WHERE estado = 'publicado'`;
    const ids = (codigos: ReadonlyArray<string>) =>
      codigos.flatMap((codigo) =>
        filas.filter((fila) => fila.codigo === codigo).map((fila) => fila.id),
      );
    for (const id of ids(HABILITADOS)) {
      yield* lider.habilitar(id, true, EQUIPO);
    }
    if (!conPendiente) {
      return true;
    }
    const comoLider = new UsuarioCatalogo({ id: liderId, roles: ["lider"] });
    yield* sesiones.programar(
      Schema.decodeUnknownSync(DatosSesion)({
        titulo: "Encuentro de equipo: atención a personas mayores",
        descripcion: "Repaso del protocolo y práctica del caso en parejas. Datos de demostración.",
        tema: "TEC-PRO",
        agenda: {
          modalidad: "presencial",
          inicio: enDias(4, 8),
          fin: enDias(4, 10),
          lugar: "Secretaría General, sala de juntas del piso 3",
          cupo: 15,
        },
        contenidoIds: ids(["P-1.9", "CASO-1.9"]),
      }),
      comoLider,
      "SG",
    );
    return true;
  });
