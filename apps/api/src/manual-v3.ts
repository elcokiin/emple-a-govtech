/**
 * Structured, sourced reference of the Manual de Servicio a la Ciudadanía del Distrito Capital
 * (V3, nov. 2025) — Chapter I (general framework, 11 service principles, 6 competencies, citizen
 * rights & duties, accessibility, clear & inclusive language, care approaches) and Chapter II
 * (service cycle across channels).
 *
 * Mirrors `docs/research/manual-servicio-v3.md` so the MCP server can cite exact section and
 * publication date whenever a public servant asks about principles or general Manual rules that
 * sit above individual protocols in PostgreSQL.
 */

export const URL_MANUAL_V3 =
  "https://www.gobiernobogota.gov.co/transparencia/18-servicio-publico-normas-formularios/protocolos-atencion-2026";
export const FECHA_MANUAL_V3 = "2025-11";
export const VERSION_MANUAL_V3 = "V3";

export interface PrincipioServicio {
  readonly id: string;
  readonly nombre: string;
  readonly seccion: string;
  readonly fuente: string;
  readonly fecha: string;
  readonly aplicacion: string;
}

export interface CompetenciaManual {
  readonly codigo: string;
  readonly nombre: string;
  readonly seccion: string;
  readonly fuente: string;
  readonly fecha: string;
  readonly descripcion: string;
}

export type ClaveSeccionManual =
  | "derechos"
  | "deberes"
  | "atencion_prioritaria"
  | "accesibilidad"
  | "lenguaje_claro"
  | "enfoques"
  | "ciclo_servicio";

export interface SeccionManualV3 {
  readonly clave: ClaveSeccionManual;
  readonly titulo: string;
  readonly seccion: string;
  readonly fuente: string;
  readonly fecha: string;
  readonly resumen: string;
  readonly puntos: ReadonlyArray<string>;
}

const FUENTE_PRINCIPIOS = "Manual de Servicio a la Ciudadanía V3, Cap. I §1.2 (Principios)";
const FUENTE_COMPETENCIAS = "Manual de Servicio a la Ciudadanía V3, Cap. I §1.3 (Competencias)";

/** The 11 official service principles of Bogotá's Manual V3 (Cap. I §1.2). */
export const PRINCIPIOS_SERVICIO: ReadonlyArray<PrincipioServicio> = [
  {
    id: "accesibilidad-universal",
    nombre: "Accesibilidad universal",
    seccion: "Cap. I §1.2",
    fuente: FUENTE_PRINCIPIOS,
    fecha: FECHA_MANUAL_V3,
    aplicacion:
      "Garantizar condiciones y ajustes razonables para que toda persona acceda al servicio sin barreras físicas, comunicativas ni actitudinales.",
  },
  {
    id: "calidad",
    nombre: "Calidad",
    seccion: "Cap. I §1.2",
    fuente: FUENTE_PRINCIPIOS,
    fecha: FECHA_MANUAL_V3,
    aplicacion:
      "Brindar respuestas oportunas, completas, verificables y en lenguaje claro que resuelvan de fondo la necesidad de la ciudadanía.",
  },
  {
    id: "confianza-institucional",
    nombre: "Confianza institucional",
    seccion: "Cap. I §1.2",
    fuente: FUENTE_PRINCIPIOS,
    fecha: FECHA_MANUAL_V3,
    aplicacion:
      "Actuar con veracidad, respeto y cumplimiento de lo informado; no prometer lo que no corresponde y explicar el porqué cuando algo no procede.",
  },
  {
    id: "corresponsabilidad",
    nombre: "Corresponsabilidad",
    seccion: "Cap. I §1.2",
    fuente: FUENTE_PRINCIPIOS,
    fecha: FECHA_MANUAL_V3,
    aplicacion:
      "Reconocer que el buen servicio se construye en doble vía, respetando los derechos y recordando con amabilidad los deberes de la ciudadanía.",
  },
  {
    id: "eficiencia",
    nombre: "Eficiencia",
    seccion: "Cap. I §1.2",
    fuente: FUENTE_PRINCIPIOS,
    fecha: FECHA_MANUAL_V3,
    aplicacion:
      "Aprovechar bien el tiempo y los recursos públicos, evitar reprocesos y no pedir dos veces datos que la persona ya entregó.",
  },
  {
    id: "innovacion",
    nombre: "Innovación",
    seccion: "Cap. I §1.2",
    fuente: FUENTE_PRINCIPIOS,
    fecha: FECHA_MANUAL_V3,
    aplicacion:
      "Mejorar de forma continua la atención incorporando aprendizajes, retroalimentación ciudadana y mejores prácticas de servicio.",
  },
  {
    id: "transformacion-digital",
    nombre: "Transformación digital",
    seccion: "Cap. I §1.2",
    fuente: FUENTE_PRINCIPIOS,
    fecha: FECHA_MANUAL_V3,
    aplicacion:
      "Facilitar el uso de canales virtuales y herramientas digitales sin excluir a quienes necesitan apoyo presencial o acompañamiento.",
  },
  {
    id: "transparencia",
    nombre: "Transparencia",
    seccion: "Cap. I §1.2",
    fuente: FUENTE_PRINCIPIOS,
    fecha: FECHA_MANUAL_V3,
    aplicacion:
      "Informar con claridad requisitos, costos, plazos, número de radicado, dependencia responsable y tratamiento de datos personales.",
  },
  {
    id: "inclusion",
    nombre: "Inclusión",
    seccion: "Cap. I §1.2",
    fuente: FUENTE_PRINCIPIOS,
    fecha: FECHA_MANUAL_V3,
    aplicacion:
      "Atender sin discriminación, estereotipos ni prejuicios, aplicando los enfoques poblacional diferencial, de género, territorial e interseccional.",
  },
  {
    id: "proactividad",
    nombre: "Proactividad",
    seccion: "Cap. I §1.2",
    fuente: FUENTE_PRINCIPIOS,
    fecha: FECHA_MANUAL_V3,
    aplicacion:
      "Anticipar dudas, orientar al ciudadano hacia la entidad o canal correcto cuando algo no es competencia propia y confirmar que comprendió el siguiente paso.",
  },
  {
    id: "pertinencia",
    nombre: "Pertinencia",
    seccion: "Cap. I §1.2",
    fuente: FUENTE_PRINCIPIOS,
    fecha: FECHA_MANUAL_V3,
    aplicacion:
      "Adaptar la orientación, el tono y el canal a la situación y contexto particular de cada persona para ofrecer una solución útil y realista.",
  },
];

/** The 6 official competencies of public servants in Manual V3 (Cap. I §1.3). */
export const COMPETENCIAS_MANUAL: ReadonlyArray<CompetenciaManual> = [
  {
    codigo: "orientacion_ciudadania",
    nombre: "Orientación a la ciudadanía",
    seccion: "Cap. I §1.3",
    fuente: FUENTE_COMPETENCIAS,
    fecha: FECHA_MANUAL_V3,
    descripcion: "Decisiones y acciones centradas en la persona, con respeto y dignidad.",
  },
  {
    codigo: "empatia",
    nombre: "Empatía",
    seccion: "Cap. I §1.3",
    fuente: FUENTE_COMPETENCIAS,
    fecha: FECHA_MANUAL_V3,
    descripcion: "Reconocer emociones y necesidades de la persona atendida sin juzgar.",
  },
  {
    codigo: "resolucion_conflictos",
    nombre: "Resolución de conflictos",
    seccion: "Cap. I §1.3",
    fuente: FUENTE_COMPETENCIAS,
    fecha: FECHA_MANUAL_V3,
    descripcion: "Prevenir o afrontar situaciones conflictivas con calma y alternativas claras.",
  },
  {
    codigo: "comunicacion_efectiva",
    nombre: "Comunicación efectiva",
    seccion: "Cap. I §1.3",
    fuente: FUENTE_COMPETENCIAS,
    fecha: FECHA_MANUAL_V3,
    descripcion: "Entregar mensajes claros, sencillos y verificados que no generen dudas.",
  },
  {
    codigo: "colaboracion",
    nombre: "Colaboración",
    seccion: "Cap. I §1.3",
    fuente: FUENTE_COMPETENCIAS,
    fecha: FECHA_MANUAL_V3,
    descripcion: "Articular con otras áreas y entidades poniendo a la ciudadanía en el centro.",
  },
  {
    codigo: "efectividad",
    nombre: "Efectividad",
    seccion: "Cap. I §1.3",
    fuente: FUENTE_COMPETENCIAS,
    fecha: FECHA_MANUAL_V3,
    descripcion: "Ofrecer soluciones oportunas, completas y de calidad.",
  },
];

/** Foundational sections of Manual V3 (Cap. I and Cap. II). */
export const SECCIONES_MANUAL_V3: ReadonlyArray<SeccionManualV3> = [
  {
    clave: "derechos",
    titulo: "Derechos de la ciudadanía",
    seccion: "Cap. I §3",
    fuente: "Manual de Servicio a la Ciudadanía V3, Cap. I §3",
    fecha: FECHA_MANUAL_V3,
    resumen:
      "Garantías de toda persona en los canales presencial, virtual y telefónico de las entidades distritales.",
    puntos: [
      "Trato amable, respetuoso, igualitario e incluyente, sin estereotipos.",
      "Información oportuna sobre ubicación, horarios y servicios, en lenguaje claro e inclusivo.",
      "Atención prioritaria cuando pertenece a un grupo priorizado por ley.",
      "Presentar peticiones de forma verbal, escrita o virtual, sin necesidad de apoderado (incluso de forma anónima).",
      "Obtener el número de radicado de la petición y recibir respuesta de fondo dentro de los plazos legales.",
      "Acceso a información pública (salvo la reservada) y a copias asumiendo su costo.",
      "Protección y confidencialidad de sus datos personales (Ley 1581 de 2012).",
    ],
  },
  {
    clave: "deberes",
    titulo: "Deberes de la ciudadanía",
    seccion: "Cap. I §4",
    fuente: "Manual de Servicio a la Ciudadanía V3, Cap. I §4",
    fecha: FECHA_MANUAL_V3,
    resumen: "Responsabilidades ciudadanas durante la interacción con las entidades distritales.",
    puntos: [
      "Acatar la Constitución, leyes, reglamentos y protocolos de seguridad y acceso.",
      "Actuar de buena fe y entregar información veraz.",
      "Mantener comportamiento respetuoso y hacer buen uso de las instalaciones.",
      "Usar adecuadamente los canales y no reiterar solicitudes improcedentes.",
      "Cumplir con las obligaciones tributarias.",
    ],
  },
  {
    clave: "atencion_prioritaria",
    titulo: "Grupos con atención prioritaria (Ley 1437, art. 5)",
    seccion: "Cap. I §3 y Cap. II §1",
    fuente: "Manual de Servicio a la Ciudadanía V3, Cap. I §3 y Cap. II §1",
    fecha: FECHA_MANUAL_V3,
    resumen:
      "Personas con derecho a turno prioritario, fila prioritaria y silla prioritaria en puntos de atención.",
    puntos: [
      "Mujeres gestantes, lactantes y personas con niñas o niños en brazos o de primera infancia (hasta 5 años).",
      "Niñas, niños y adolescentes.",
      "Personas mayores (60+) y personas con discapacidad.",
      "Cuidadores y cuidadoras de personas mayores o con discapacidad.",
      "Personas habitantes de calle, víctimas del conflicto armado y migrantes, refugiados o retornados.",
      "Integrantes de la Fuerza Pública uniformados en ejercicio (Decreto 428 de 2018) y veteranos con certificado vigente.",
      "Personas con protección personal (escoltas), con animal de asistencia o apoyo emocional, con enfermedades terminales o en estado de indefensión.",
    ],
  },
  {
    clave: "accesibilidad",
    titulo: "Accesibilidad y ajustes razonables",
    seccion: "Cap. I §5",
    fuente: "Manual de Servicio a la Ciudadanía V3, Cap. I §5",
    fecha: FECHA_MANUAL_V3,
    resumen:
      "Eliminación de barreras actitudinales, comunicativas y físicas en todos los canales de atención.",
    puntos: [
      "Espacios físicos (NTC 6047 y NTC 5610): rampas y baños accesibles, pasillos sin obstáculos, mostradores con diseño universal, señalización con relieve/braille y podotáctil, alarmas auditivas y visuales, sillas prioritarias de color distinto.",
      "Permitir siempre el ingreso de perros guía o animales de apoyo emocional y de familiares o cuidadores.",
      "Medios electrónicos y web: cumplir estándar AA de accesibilidad web (Resolución 1519 de 2020, NTC 5854).",
      "Canal telefónico: IVR corto y claro; usar el Centro de Relevo de MinTIC para personas sordas.",
    ],
  },
  {
    clave: "lenguaje_claro",
    titulo: "Lenguaje claro e incluyente",
    seccion: "Cap. I §6",
    fuente: "Manual de Servicio a la Ciudadanía V3, Cap. I §6",
    fecha: FECHA_MANUAL_V3,
    resumen:
      "Comunicación precisa, sencilla, útil, libre de tecnicismos innecesarios, prejuicios o estereotipos.",
    puntos: [
      "Usar oraciones cortas, voz activa y palabras cotidianas; si se usa una sigla o norma, explicarla en palabras sencillas.",
      "Confirmar con la persona que entendió el mensaje y cuál es el siguiente paso.",
      "Reconocer identidades de género: usar el nombre identitario y los pronombres que la persona indique.",
      "Tratar de usted en el servicio; evitar diminutivos o apelativos ('mamita', 'abuelita', 'mi amor', 'princesa').",
    ],
  },
  {
    clave: "enfoques",
    titulo: "Enfoques de atención",
    seccion: "Cap. I §7",
    fuente: "Manual de Servicio a la Ciudadanía V3, Cap. I §7",
    fecha: FECHA_MANUAL_V3,
    resumen:
      "Cinco enfoques transversales que orientan la atención ciudadana en el Distrito Capital.",
    puntos: [
      "Enfoque de derechos: las personas son titulares de derechos, con énfasis en grupos más vulnerables.",
      "Enfoque poblacional diferencial: visibilizar necesidades particulares para superar exclusión y discriminación.",
      "Enfoque territorial: considerar las particularidades de cada localidad.",
      "Enfoque de género: comprender y superar desigualdades entre mujeres y hombres.",
      "Interseccionalidad: reconocer cómo varias características (edad, género, discapacidad, etnia) se combinan y pueden aumentar la vulnerabilidad.",
    ],
  },
  {
    clave: "ciclo_servicio",
    titulo: "Ciclo de servicio y recomendaciones generales por canal",
    seccion: "Cap. II §1-3",
    fuente: "Manual de Servicio a la Ciudadanía V3, Cap. II §1-3",
    fecha: FECHA_MANUAL_V3,
    resumen:
      "Pautas transversales de atención presencial, telefónica (Línea 195) y virtual (chat, videollamada, Bogotá te Escucha).",
    puntos: [
      "Alistamiento presencial: llegar 15 minutos antes al módulo, verificar filas 30 minutos antes de abrir, portar carné visible y mantener el puesto ordenado.",
      "Guion de bienvenida: saludo, bienvenida a la entidad, presentarse con nombre y apellido, tratar de usted y preguntar en qué se puede servir; no usar celular ni audífonos.",
      "No interrumpir, informar la Política de Tratamiento de Datos (Ley 1581 de 2012) y entregar el número de radicado cuando aplique.",
      "Si el trámite no es competencia de la entidad, explicar por qué con claridad e indicar a qué entidad acudir, su contacto y horario.",
      "En canal virtual y chat: responder con frases cortas, buena ortografía, sin mayúsculas sostenidas, dividir respuestas largas en párrafos y cerrar invitando a la encuesta de satisfacción.",
    ],
  },
];
