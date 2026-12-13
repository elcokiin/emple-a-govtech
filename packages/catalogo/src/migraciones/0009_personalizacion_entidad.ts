/**
 * Entity personalization: enriches entities with their service profile and visual identity, and
 * stores personalized adaptations (structured text + exported PDF/PPTX metadata) linked to each
 * session, catalog material and entity. Original catalog files stay untouched.
 */
export const personalizacionEntidad: ReadonlyArray<string> = [
  `ALTER TABLE catalogo.entidad
    ADD COLUMN descripcion text NOT NULL DEFAULT '',
    ADD COLUMN tramites_frecuentes jsonb NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN canales_principales jsonb NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN poblacion_frecuente text NOT NULL DEFAULT '',
    ADD COLUMN color_primario text NOT NULL DEFAULT '#A61C24'
      CHECK (color_primario ~ '^#[0-9A-Fa-f]{6}$')`,

  `UPDATE catalogo.entidad SET
    descripcion = 'Coordina la Red CADE, SuperCADE y el servicio distrital a la ciudadanía en Bogotá. Datos de demostración.',
    tramites_frecuentes = '["Orientación general en Red CADE y SuperCADE", "Radicación y seguimiento de PQRSDF", "Certificaciones y trámites interinstitucionales"]'::jsonb,
    canales_principales = '["presencial", "telefonico", "virtual", "territorial"]'::jsonb,
    poblacion_frecuente = 'Ciudadanía general, personas mayores, víctimas y personas con discapacidad que acuden a puntos presenciales.',
    color_primario = '#A61C24'
  WHERE codigo = 'SG'`,

  `UPDATE catalogo.entidad SET
    descripcion = 'Gestiona trámites de tránsito, transporte, cultura ciudadana vial y comparendos en el distrito. Datos de demostración.',
    tramites_frecuentes = '["Impugnación y pago de comparendos", "Cursos pedagógicos y acuerdos de pago", "Salida de vehículos de patios y pico y placa solidario"]'::jsonb,
    canales_principales = '["presencial", "virtual", "telefonico"]'::jsonb,
    poblacion_frecuente = 'Conductores, ciclistas, peatones y personas que llegan con urgencia o frustración por sanciones o vehículos inmovilizados.',
    color_primario = '#0B4F6C'
  WHERE codigo = 'SDM'`,

  `UPDATE catalogo.entidad SET
    descripcion = 'Orienta y vigila la atención en salud pública, aseguramiento y servicios sanitarios en Bogotá. Datos de demostración.',
    tramites_frecuentes = '["Afiliación y novedades del régimen subsidiado", "Orientación sobre autorizaciones y rutas de salud", "Inspección, vigilancia y control sanitario"]'::jsonb,
    canales_principales = '["presencial", "telefonico", "virtual"]'::jsonb,
    poblacion_frecuente = 'Familias, cuidadores, gestantes, personas mayores y ciudadanía en situaciones sensibles de salud.',
    color_primario = '#1E6B52'
  WHERE codigo = 'SDS'`,

  `UPDATE catalogo.entidad SET
    descripcion = 'Administra los tributos distritales, recaudo, facilidades de pago y orientación fiscal a contribuyentes. Datos de demostración.',
    tramites_frecuentes = '["Declaración y pago de impuesto predial y de vehículos", "Registro y novedades de ICA", "Facilidades de pago, correcciones y devoluciones"]'::jsonb,
    canales_principales = '["virtual", "presencial", "telefonico"]'::jsonb,
    poblacion_frecuente = 'Contribuyentes, propietarios, comerciantes y personas mayores que requieren guía paso a paso en plazos tributarios.',
    color_primario = '#4A3F78'
  WHERE codigo = 'SDH'`,

  `CREATE TABLE catalogo.adaptacion_sesion (
    id uuid PRIMARY KEY,
    sesion_id uuid NOT NULL REFERENCES catalogo.sesion (id) ON DELETE CASCADE,
    contenido_id uuid NOT NULL REFERENCES catalogo.contenido (id),
    entidad_codigo text NOT NULL REFERENCES catalogo.entidad (codigo),
    formato_exportacion text NOT NULL CHECK (formato_exportacion IN ('pdf', 'pptx')),
    titulo_adaptado text NOT NULL CHECK (titulo_adaptado <> ''),
    resumen_contextual text NOT NULL CHECK (resumen_contextual <> ''),
    ejemplos_entidad jsonb NOT NULL DEFAULT '[]'::jsonb,
    notas_practicas jsonb NOT NULL DEFAULT '[]'::jsonb,
    diapositivas jsonb NOT NULL DEFAULT '[]'::jsonb,
    fuente_oficial text NOT NULL CHECK (fuente_oficial <> ''),
    origen text NOT NULL CHECK (origen IN ('ia', 'reglas')),
    blob_path text NOT NULL CHECK (blob_path <> ''),
    mime text NOT NULL CHECK (mime <> ''),
    tamano_bytes integer NOT NULL CHECK (tamano_bytes >= 0),
    paginas integer CHECK (paginas IS NULL OR paginas >= 1),
    creada_por text NOT NULL CHECK (creada_por <> ''),
    creada_en timestamptz NOT NULL DEFAULT now(),
    UNIQUE (sesion_id, contenido_id)
  )`,

  `CREATE INDEX adaptacion_por_sesion ON catalogo.adaptacion_sesion (sesion_id)`,
  `CREATE INDEX adaptacion_por_entidad ON catalogo.adaptacion_sesion (entidad_codigo)`,
];
