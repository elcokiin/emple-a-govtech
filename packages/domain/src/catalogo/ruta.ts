import * as Schema from "effect/Schema";
import { Fecha, Instante } from "./comunes.ts";
import { Contenido } from "./contenido.ts";
import { Ciclo, CodigoEje, CodigoTema } from "./matriz.ts";
import { AvancePin } from "./regla-pin.ts";
import { SesionConCupo } from "./sesion.ts";

/** Activities that fill one stop of the map (a topic in one cycle), as in the prototype of Mi Ruta. */
export const ACTIVIDADES_POR_PARADA = 3;

/** Workdays a month that may pass without activity and still keep the streak. */
export const COMODINES_POR_MES = 2;

/**
 * Colombian public holidays (Ley 51 de 1983, moved to Monday where it applies). A holiday never
 * breaks the streak. Computed for 2026 and 2027; to be checked against the official calendar.
 */
export const FESTIVOS_COLOMBIA: ReadonlySet<string> = new Set([
  "2026-01-01",
  "2026-01-12",
  "2026-03-23",
  "2026-04-02",
  "2026-04-03",
  "2026-05-01",
  "2026-05-18",
  "2026-06-08",
  "2026-06-15",
  "2026-06-29",
  "2026-07-20",
  "2026-08-07",
  "2026-08-17",
  "2026-10-12",
  "2026-11-02",
  "2026-11-16",
  "2026-12-08",
  "2026-12-25",
  "2027-01-01",
  "2027-01-11",
  "2027-03-22",
  "2027-03-25",
  "2027-03-26",
  "2027-05-01",
  "2027-05-10",
  "2027-05-31",
  "2027-06-07",
  "2027-07-05",
  "2027-07-20",
  "2027-08-07",
  "2027-08-16",
  "2027-10-18",
  "2027-11-01",
  "2027-11-15",
  "2027-12-08",
  "2027-12-25",
]);

/** Something the caregiver did that moves the route: finished content, a course or a session. */
export interface Actividad {
  readonly tema: string;
  /** Null for sessions, which belong to a topic but not to a cycle. */
  readonly ciclo: Ciclo | null;
  readonly fecha: string;
  readonly tipo: "contenido" | "curso" | "sesion";
}

export const EstadoParada = Schema.Literals([
  "completada",
  "en_curso",
  "pendiente",
  "sin_contenido",
]);
export type EstadoParada = typeof EstadoParada.Type;

/** One stop of the map: a topic of the matrix in one cycle. */
export class Parada extends Schema.Class<Parada>("Parada")({
  tema: CodigoTema,
  eje: CodigoEje,
  ciclo: Ciclo,
  actividades: Schema.Int,
  /** Activities that complete the stop: 3, or fewer when the topic has less content. */
  meta: Schema.Int,
  contenidosDisponibles: Schema.Int,
  estado: EstadoParada,
  /** The one stop the route suggests next. */
  sugerida: Schema.Boolean,
}) {}

/** One level of the map: a cycle of the program, with a stop per topic. */
export class NivelRuta extends Schema.Class<NivelRuta>("NivelRuta")({
  ciclo: Ciclo,
  paradas: Schema.Array(Parada),
  completadas: Schema.Int,
  /** Stops that have content and can be completed today. */
  disponibles: Schema.Int,
}) {}

export const EstadoDia = Schema.Literals(["activo", "descanso", "comodin", "sin_actividad", "hoy"]);

export class DiaRacha extends Schema.Class<DiaRacha>("DiaRacha")({
  fecha: Fecha,
  estado: EstadoDia,
}) {}

/**
 * Days of streak with protected rest: weekends and holidays never break it, and up to
 * `COMODINES_POR_MES` workdays a month without activity are covered automatically.
 */
export class Racha extends Schema.Class<Racha>("Racha")({
  dias: Schema.Int,
  mejor: Schema.Int,
  activaHoy: Schema.Boolean,
  comodinesRestantes: Schema.Int,
  /** The last 14 days, oldest first, for the streak strip. */
  recientes: Schema.Array(DiaRacha),
}) {}

export const CategoriaInsignia = Schema.Literals(["inicio", "habilidad", "constancia", "logro"]);

/** A digital badge: earned with its date, or locked with how far the caregiver is. */
export class Insignia extends Schema.Class<Insignia>("Insignia")({
  codigo: Schema.NonEmptyString,
  nombre: Schema.NonEmptyString,
  descripcion: Schema.NonEmptyString,
  categoria: CategoriaInsignia,
  obtenidaEn: Schema.NullOr(Instante),
  actual: Schema.Int,
  meta: Schema.Int,
  /** Earned in this visit: the screen celebrates it once. */
  nueva: Schema.Boolean,
}) {}

/** The caregiver's learning route. `origen` leaves room for routes designed by the EHS team. */
export class RutaAprendizaje extends Schema.Class<RutaAprendizaje>("RutaAprendizaje")({
  origen: Schema.Literal("matriz"),
  niveles: Schema.Array(NivelRuta),
  racha: Racha,
  insignias: Schema.Array(Insignia),
  siguiente: Schema.NullOr(Parada),
  actividades: Schema.Int,
  pin: AvancePin,
}) {}

/** One stop with what to do there: its published content and open sessions of the topic. */
export class ParadaDetalle extends Schema.Class<ParadaDetalle>("ParadaDetalle")({
  parada: Parada,
  contenidos: Schema.Array(Schema.Struct({ contenido: Contenido, completado: Schema.Boolean })),
  sesiones: Schema.Array(SesionConCupo),
}) {}

const clave = (tema: string, ciclo: number) => `${tema}|${ciclo}`;

const estadoDeParada = (hechas: number, meta: number, conContenido: number): EstadoParada => {
  if (hechas >= meta && hechas > 0) {
    return "completada";
  }
  if (hechas > 0) {
    return "en_curso";
  }
  return conContenido === 0 ? "sin_contenido" : "pendiente";
};
const CICLOS = [1, 2, 3] as const;

/**
 * Builds the map: three levels (cycles) with a stop per topic. Content activities fill their own
 * stop; a session fills the first stop of its topic that is not complete yet. The suggested stop is
 * the first one started and not finished, otherwise the first pending one with content, in the order
 * cycle 1 → 3 and the matrix's topic order.
 */
export const armarNiveles = (
  temas: ReadonlyArray<{ readonly codigo: string; readonly eje: typeof CodigoEje.Type }>,
  disponibles: ReadonlyMap<string, number>,
  actividades: ReadonlyArray<Actividad>,
): ReadonlyArray<NivelRuta> => {
  const meta = (tema: string, ciclo: number) =>
    Math.min(ACTIVIDADES_POR_PARADA, Math.max(1, disponibles.get(clave(tema, ciclo)) ?? 0));
  const cuenta = new Map<string, number>();
  const ordenadas = [...actividades].toSorted((a, b) => a.fecha.localeCompare(b.fecha));
  for (const actividad of ordenadas) {
    const ciclo =
      actividad.ciclo ??
      CICLOS.find(
        (posible) =>
          (cuenta.get(clave(actividad.tema, posible)) ?? 0) < meta(actividad.tema, posible),
      ) ??
      3;
    const llave = clave(actividad.tema, ciclo);
    cuenta.set(llave, (cuenta.get(llave) ?? 0) + 1);
  }
  const paradas = CICLOS.flatMap((ciclo) =>
    temas.map((tema) => {
      const hechas = cuenta.get(clave(tema.codigo, ciclo)) ?? 0;
      const conContenido = disponibles.get(clave(tema.codigo, ciclo)) ?? 0;
      const objetivo = meta(tema.codigo, ciclo);
      const estado = estadoDeParada(hechas, objetivo, conContenido);
      return {
        tema: tema.codigo,
        eje: tema.eje,
        ciclo,
        actividades: hechas,
        meta: objetivo,
        contenidosDisponibles: conContenido,
        estado,
      };
    }),
  );
  const sugerida =
    paradas.find((parada) => parada.estado === "en_curso") ??
    paradas.find((parada) => parada.estado === "pendiente");
  return CICLOS.map((ciclo) => {
    const delNivel = paradas
      .filter((parada) => parada.ciclo === ciclo)
      .map(
        (parada) =>
          new Parada({
            ...parada,
            sugerida: parada === sugerida,
          }),
      );
    return new NivelRuta({
      ciclo,
      paradas: delNivel,
      completadas: delNivel.filter((parada) => parada.estado === "completada").length,
      disponibles: delNivel.filter((parada) => parada.estado !== "sin_contenido").length,
    });
  });
};

const MS_POR_DIA = 86_400_000;
const sumarDias = (fecha: string, dias: number) =>
  new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * MS_POR_DIA).toISOString().slice(0, 10);

/** Saturday, Sunday or a Colombian holiday: a day off never breaks the streak. */
export const esDescanso = (fecha: string): boolean => {
  const dia = new Date(`${fecha}T00:00:00Z`).getUTCDay();
  return dia === 0 || dia === 6 || FESTIVOS_COLOMBIA.has(fecha);
};

/**
 * Streak from the days with activity, looking back from `hoy` (today does not break it while the
 * day is not over). Days off are skipped; a missed workday uses one of the month's wildcards; the
 * streak ends at the first missed workday without a wildcard. `mejor` is the longest streak ever.
 */
export const calcularRacha = (diasConActividad: ReadonlyArray<string>, hoy: string): Racha => {
  const activos = new Set(diasConActividad);
  const recorrer = (desde: string, limite: string | undefined) => {
    const usados = new Map<string, number>();
    const estados = new Map<string, "activo" | "descanso" | "comodin">();
    let dias = 0;
    // Wildcards count only when an earlier active day confirms the streak goes on past them.
    let pendientes: Array<string> = [];
    for (let fecha = desde; limite === undefined || fecha >= limite; fecha = sumarDias(fecha, -1)) {
      if (activos.has(fecha)) {
        dias += 1;
        estados.set(fecha, "activo");
        pendientes = [];
        continue;
      }
      if (esDescanso(fecha)) {
        estados.set(fecha, "descanso");
        continue;
      }
      const mes = fecha.slice(0, 7);
      const yaUsados = usados.get(mes) ?? 0;
      if (dias > 0 && yaUsados < COMODINES_POR_MES) {
        usados.set(mes, yaUsados + 1);
        estados.set(fecha, "comodin");
        pendientes.push(fecha);
        continue;
      }
      break;
    }
    for (const fecha of pendientes) {
      const mes = fecha.slice(0, 7);
      usados.set(mes, (usados.get(mes) ?? 1) - 1);
      estados.delete(fecha);
    }
    return { dias, usados, estados };
  };

  const activaHoy = activos.has(hoy);
  const actual = recorrer(activaHoy ? hoy : sumarDias(hoy, -1), undefined);
  const ordenados = [...activos].toSorted();
  const mejor = Math.max(
    actual.dias,
    ...ordenados.map((fecha) => recorrer(fecha, ordenados[0]).dias),
  );
  const mesActual = hoy.slice(0, 7);
  const estadoDelDia = (fecha: string): typeof EstadoDia.Type => {
    if (activos.has(fecha)) {
      return "activo";
    }
    if (fecha === hoy) {
      return "hoy";
    }
    return actual.estados.get(fecha) ?? (esDescanso(fecha) ? "descanso" : "sin_actividad");
  };
  const recientes = Array.from({ length: 14 }, (_, indice) => {
    const fecha = sumarDias(hoy, indice - 13);
    return new DiaRacha({ fecha, estado: estadoDelDia(fecha) });
  });
  return new Racha({
    dias: actual.dias,
    mejor,
    activaHoy,
    comodinesRestantes: COMODINES_POR_MES - (actual.usados.get(mesActual) ?? 0),
    recientes,
  });
};

interface DefinicionInsignia {
  readonly codigo: string;
  readonly nombre: string;
  readonly descripcion: string;
  readonly categoria: typeof CategoriaInsignia.Type;
  readonly progreso: (datos: DatosInsignias) => { readonly actual: number; readonly meta: number };
}

export interface DatosInsignias {
  readonly niveles: ReadonlyArray<NivelRuta>;
  readonly actividades: ReadonlyArray<Actividad>;
  readonly mejorRacha: number;
}

/** Names of the map's levels: the three cycles of the 2026 schedule. */
export const NOMBRE_NIVEL = {
  1: "ciclo 1 · Sensibilización",
  2: "ciclo 2 · Uso práctico",
  3: "ciclo 3 · Profundización",
} as const;

const paradasCompletasDelEje = (datos: DatosInsignias, eje: string) =>
  datos.niveles
    .flatMap((nivel) => nivel.paradas)
    .filter((parada) => parada.eje === eje && parada.estado === "completada").length;

/** The badges of the route, in the order they are shown. Rewards coming back, never a ranking. */
export const INSIGNIAS: ReadonlyArray<DefinicionInsignia> = [
  {
    codigo: "primer-paso",
    nombre: "Primer paso",
    descripcion: "Completaste tu primera actividad de la ruta.",
    categoria: "inicio",
    progreso: (datos) => ({ actual: Math.min(1, datos.actividades.length), meta: 1 }),
  },
  {
    codigo: "explorador",
    nombre: "Explorador",
    descripcion: "Hiciste actividades de 3 temas distintos.",
    categoria: "inicio",
    progreso: (datos) => ({
      actual: Math.min(3, new Set(datos.actividades.map((actividad) => actividad.tema)).size),
      meta: 3,
    }),
  },
  {
    codigo: "habilidad-tecnica",
    nombre: "Habilidad técnica",
    descripcion: "Completaste una parada de Habilidades técnicas.",
    categoria: "habilidad",
    progreso: (datos) => ({ actual: Math.min(1, paradasCompletasDelEje(datos, "TEC")), meta: 1 }),
  },
  {
    codigo: "habilidad-socioemocional",
    nombre: "Habilidad socioemocional",
    descripcion: "Completaste una parada de Habilidades socioemocionales.",
    categoria: "habilidad",
    progreso: (datos) => ({ actual: Math.min(1, paradasCompletasDelEje(datos, "SOC")), meta: 1 }),
  },
  {
    codigo: "habilidad-estrategica",
    nombre: "Habilidad estratégica",
    descripcion: "Completaste una parada de Habilidades estratégicas.",
    categoria: "habilidad",
    progreso: (datos) => ({ actual: Math.min(1, paradasCompletasDelEje(datos, "EST")), meta: 1 }),
  },
  {
    codigo: "presente",
    nombre: "Presente",
    descripcion: "Asististe a una sesión presencial, en vivo o completaste un autoestudio.",
    categoria: "logro",
    progreso: (datos) => ({
      actual: Math.min(1, datos.actividades.filter((a) => a.tipo === "sesion").length),
      meta: 1,
    }),
  },
  {
    codigo: "microcurso",
    nombre: "Microcurso terminado",
    descripcion: "Terminaste todas las lecciones de un microcurso.",
    categoria: "logro",
    progreso: (datos) => ({
      actual: Math.min(1, datos.actividades.filter((a) => a.tipo === "curso").length),
      meta: 1,
    }),
  },
  ...([1, 2, 3] as const).map((ciclo) => ({
    codigo: `ciclo-${ciclo}`,
    nombre: `Ciclo ${ciclo} completo`,
    descripcion: `Completaste todas las paradas con contenido del ${NOMBRE_NIVEL[ciclo]}.`,
    categoria: "logro" as const,
    progreso: (datos: DatosInsignias) => {
      const nivel = datos.niveles.find((item) => item.ciclo === ciclo);
      return { actual: nivel?.completadas ?? 0, meta: Math.max(1, nivel?.disponibles ?? 1) };
    },
  })),
  {
    codigo: "racha-5",
    nombre: "5 días de racha",
    descripcion: "Practicaste 5 días seguidos, sin contar descansos.",
    categoria: "constancia",
    progreso: (datos) => ({ actual: Math.min(5, datos.mejorRacha), meta: 5 }),
  },
  {
    codigo: "racha-15",
    nombre: "15 días de racha",
    descripcion: "Practicaste 15 días seguidos, sin contar descansos.",
    categoria: "constancia",
    progreso: (datos) => ({ actual: Math.min(15, datos.mejorRacha), meta: 15 }),
  },
];

/**
 * Badges with their progress. `obtenidas` are the ones already stored (code → instant); a badge
 * reached now and not stored yet comes back with `nueva: true` and `ahora` as its date. A stored
 * badge is never lost.
 */
export const evaluarInsignias = (
  datos: DatosInsignias,
  obtenidas: ReadonlyMap<string, string>,
  ahora: string,
): ReadonlyArray<Insignia> =>
  INSIGNIAS.map((definicion) => {
    const { actual, meta } = definicion.progreso(datos);
    const guardada = obtenidas.get(definicion.codigo);
    const lograda = actual >= meta;
    return new Insignia({
      codigo: definicion.codigo,
      nombre: definicion.nombre,
      descripcion: definicion.descripcion,
      categoria: definicion.categoria,
      obtenidaEn: guardada ?? (lograda ? ahora : null),
      actual: guardada === undefined ? actual : meta,
      meta,
      nueva: guardada === undefined && lograda,
    });
  });
