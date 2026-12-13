import {
  Competencia,
  EjeTematico,
  PESOS_PIN_SUGERIDOS,
  POBLACION_OBJETIVO_2026,
  ReglaPin,
  Subtema,
  TemaEspecifico,
} from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * Master data of the catalog. Source: "MATRIZ PARA EJE TEMÁTICO 2026" and the 2026 training
 * schedule of the DDCS, as transcribed in the scope document (§3.1), and the 8 competencies of the
 * Manual V3 (Cap. I §1.3). Ids are fixed so seeding is idempotent and content can point to them.
 */

export const EJES: ReadonlyArray<EjeTematico> = [
  new EjeTematico({ codigo: "TEC", nombre: "Habilidades técnicas", orden: 1 }),
  new EjeTematico({ codigo: "SOC", nombre: "Habilidades socioemocionales", orden: 2 }),
  new EjeTematico({ codigo: "EST", nombre: "Habilidades estratégicas", orden: 3 }),
];

const tema = (codigo: string, eje: EjeTematico["codigo"], nombre: string) =>
  new TemaEspecifico({
    codigo,
    eje,
    nombre,
    poblacionObjetivo: POBLACION_OBJETIVO_2026,
    modalidades: ["presencial", "virtual_sincronica", "virtual_asincronica"],
    anioMatriz: 2026,
  });

export const TEMAS: ReadonlyArray<TemaEspecifico> = [
  tema("TEC-OFE", "TEC", "Conociendo la oferta distrital"),
  tema("TEC-PRO", "TEC", "Aplicación de protocolos de servicio"),
  tema("TEC-PET", "TEC", "Gestión de peticiones ciudadanas"),
  tema("TEC-TEN", "TEC", "Tendencias de servicio a la ciudadanía"),
  tema("TEC-COM", "TEC", "Comunicación efectiva y lenguaje claro en el servicio"),
  tema("TEC-VOC", "TEC", "Voces expertas en atención con enfoque diferencial"),
  tema("SOC-SER", "SOC", "Exploración del SER en el servicio"),
  tema("EST-LID", "EST", "Liderazgo en el servicio"),
];

const subtema = (id: string, codigoTema: string, ciclo: Subtema["ciclo"], nombre: string) =>
  new Subtema({ id, tema: codigoTema, ciclo, nombre });

export const SUBTEMAS: ReadonlyArray<Subtema> = [
  subtema(
    "23d38810-3589-4f54-945a-bac959b41191",
    "TEC-OFE",
    1,
    "Requisitos para hacer trámites (polivalente y territorial)",
  ),
  subtema(
    "31c8c62b-f934-4960-a838-3c85cefc242a",
    "TEC-OFE",
    2,
    "Herramientas tecnológicas para consultar y orientar la oferta (Power BI, IA, CRM)",
  ),
  subtema(
    "704bdff6-c43b-40de-8fa5-c212ed2ee066",
    "TEC-OFE",
    3,
    "Manejo de masas en puntos de atención",
  ),
  subtema(
    "62830708-3e8d-4f2f-b282-f7ec3facbe47",
    "TEC-PRO",
    1,
    "Manual V3: aspectos generales y protocolos por canal",
  ),
  subtema(
    "08799b23-01bc-4cf1-b78c-aa4b10ed2bee",
    "TEC-PRO",
    2,
    "Manual V3: enfoques para la atención (protocolos poblacionales)",
  ),
  subtema(
    "9f703a70-63e2-44c3-94b2-155ba1c7ce7e",
    "TEC-PRO",
    3,
    "Manual V3: protocolos ante situaciones específicas",
  ),
  subtema(
    "eb5d6a09-07eb-4c30-b9af-75949de77ba5",
    "TEC-PET",
    1,
    "Generalidades del derecho de petición (normativa, conceptos, términos)",
  ),
  subtema(
    "28e5f0e4-196c-4bba-b931-9697afa228fb",
    "TEC-PET",
    2,
    "Sistema Distrital de Gestión de Peticiones, Bogotá te Escucha",
  ),
  subtema(
    "28a2e330-fd1f-4452-87aa-aeb9ad20383a",
    "TEC-PET",
    3,
    "Respuestas con lenguaje claro y calidad de las respuestas",
  ),
  subtema(
    "822e1ed2-6999-4389-8957-85d48e1a8d1a",
    "TEC-TEN",
    1,
    "Experiencias inspiradoras, CADES con vocación y Modelo de Seguimiento, Acompañamiento y Evaluación (conceptual)",
  ),
  subtema(
    "83b10ba2-c37d-4628-a489-46bd690d37ce",
    "TEC-TEN",
    2,
    "Experiencias inspiradoras, CADES con vocación y Modelo de Seguimiento, Acompañamiento y Evaluación (implementación)",
  ),
  subtema(
    "54acdc90-368b-4421-aa9f-5d370c9adadd",
    "TEC-TEN",
    3,
    "Experiencias inspiradoras, CADES con vocación y Modelo de Seguimiento, Acompañamiento y Evaluación (resultados)",
  ),
  subtema(
    "acf3b2d7-6754-4b8d-822d-6459fee86d03",
    "TEC-COM",
    1,
    "Lenguaje claro: conceptualización",
  ),
  subtema(
    "59467843-6dd0-43ea-8364-70b01455e725",
    "TEC-COM",
    2,
    "Lenguaje claro: uso práctico (escrito, oral, visual)",
  ),
  subtema(
    "2f3bc74a-cb6c-4fd0-bf2b-720e8b52be38",
    "TEC-COM",
    3,
    "Lenguaje claro: experiencias significativas",
  ),
  subtema("8829893e-2419-48da-9c43-75c5d9decb6a", "TEC-VOC", 1, "Expertos en el servicio"),
  subtema("28e0b5c9-f4a9-4ec1-90f4-ee1882b61eef", "TEC-VOC", 2, "Expertos en el servicio"),
  subtema(
    "a8b64536-35cd-4f91-a9a8-9969092033ad",
    "TEC-VOC",
    3,
    "Expertos en el servicio y experimentos destacados",
  ),
  subtema(
    "ffc589ac-ba53-4c31-aae5-09c85fab8a73",
    "SOC-SER",
    1,
    "Dimensiones del SER, autogestión y comprensión del ciudadano y su contexto",
  ),
  subtema(
    "94fd01ab-434a-4c0d-adc7-cc2e7c5e4768",
    "SOC-SER",
    2,
    "Competencias de quienes prestan servicio (Manual Cap. I §1.3)",
  ),
  subtema("6c1d7e0b-5b8f-4a43-9d0e-1f6a2b3c4d5e", "EST-LID", 3, "Liderazgo y vocación de servicio"),
];

export const COMPETENCIAS: ReadonlyArray<Competencia> = [
  new Competencia({ codigo: "orientacion_ciudadania", nombre: "Orientación a la ciudadanía" }),
  new Competencia({ codigo: "empatia", nombre: "Empatía" }),
  new Competencia({ codigo: "resolucion_conflictos", nombre: "Resolución de conflictos" }),
  new Competencia({ codigo: "comunicacion_efectiva", nombre: "Comunicación efectiva" }),
  new Competencia({ codigo: "adaptacion_cambio", nombre: "Adaptación al cambio" }),
  new Competencia({ codigo: "trabajo_equipo", nombre: "Trabajo en equipo" }),
  new Competencia({ codigo: "compromiso", nombre: "Compromiso" }),
  new Competencia({ codigo: "aprendizaje_continuo", nombre: "Aprendizaje continuo" }),
];

/** The PIN rule in force from 2026 with the suggested weights (decision D4). */
export const REGLA_PIN_INICIAL = new ReglaPin({
  id: "b7e4c2a1-3d5f-4e6a-8b9c-0d1e2f3a4b5c",
  ...PESOS_PIN_SUGERIDOS,
  vigenteDesde: "2026-01-01",
  vigenteHasta: null,
});

/**
 * Loads or refreshes the master data. Safe to run again: existing rows are updated in place, and
 * the initial PIN rule is only inserted once.
 */
export const sembrarMaestros = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  yield* sql.withTransaction(
    Effect.gen(function* () {
      for (const eje of EJES) {
        yield* sql`
          INSERT INTO catalogo.eje_tematico (codigo, nombre, orden)
          VALUES (${eje.codigo}, ${eje.nombre}, ${eje.orden})
          ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, orden = EXCLUDED.orden`;
      }
      for (const item of TEMAS) {
        yield* sql`
          INSERT INTO catalogo.tema_especifico
            (codigo, eje_codigo, nombre, poblacion_objetivo, modalidades, anio_matriz)
          VALUES (${item.codigo}, ${item.eje}, ${item.nombre}, ${item.poblacionObjetivo},
                  ${item.modalidades}, ${item.anioMatriz})
          ON CONFLICT (codigo) DO UPDATE SET
            eje_codigo = EXCLUDED.eje_codigo,
            nombre = EXCLUDED.nombre,
            poblacion_objetivo = EXCLUDED.poblacion_objetivo,
            modalidades = EXCLUDED.modalidades,
            anio_matriz = EXCLUDED.anio_matriz`;
      }
      for (const item of SUBTEMAS) {
        yield* sql`
          INSERT INTO catalogo.subtema (id, tema_codigo, ciclo, nombre)
          VALUES (${item.id}, ${item.tema}, ${item.ciclo}, ${item.nombre})
          ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre`;
      }
      for (const competencia of COMPETENCIAS) {
        yield* sql`
          INSERT INTO catalogo.competencia (codigo, nombre)
          VALUES (${competencia.codigo}, ${competencia.nombre})
          ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre`;
      }
      const regla = REGLA_PIN_INICIAL;
      yield* sql`
        INSERT INTO catalogo.regla_pin
          (id, umbral, peso_sesion, peso_microcurso, peso_material, min_sesiones_reales,
           tope_microcursos, vigente_desde, vigente_hasta)
        VALUES (${regla.id}, ${regla.umbral}, ${regla.pesoSesion}, ${regla.pesoMicrocurso},
                ${regla.pesoMaterial}, ${regla.minSesionesReales}, ${regla.topeMicrocursos},
                ${regla.vigenteDesde}, ${regla.vigenteHasta})
        ON CONFLICT (id) DO NOTHING`;
    }),
  );
});
