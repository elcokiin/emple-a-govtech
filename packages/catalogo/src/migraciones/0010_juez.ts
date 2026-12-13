/**
 * What the practice judge (`@govtech/juez`) produces: the judgment, the result shown to the
 * servant, the mentor review queue and calibration labels. No conversation text and no personal
 * data live here, only the judgment fields and the result.
 *
 * `intento_id` has no foreign key on purpose: practice attempts still live in memory in the
 * simulator and there is no attempts table. Add the FK when attempts are persisted.
 *
 * The judge never approves: only a person closes a mentor review (`cola_mentora`).
 */
const RESPUESTA = `('si', 'no', 'dudoso')`;

export const juez: ReadonlyArray<string> = [
  `CREATE TABLE catalogo.juicio_practica (
    id uuid PRIMARY KEY,
    intento_id uuid NOT NULL,
    usuario_id text NOT NULL CHECK (usuario_id <> ''),
    origen text NOT NULL CHECK (origen IN ('jev', 'demo', 'humano')),
    modelo text CHECK (modelo <> ''),
    version_preguntas text NOT NULL CHECK (version_preguntas <> ''),
    reconoce text NOT NULL CHECK (reconoce IN ${RESPUESTA}),
    responde text NOT NULL CHECK (responde IN ${RESPUESTA}),
    explica_motivo text NOT NULL CHECK (explica_motivo IN ${RESPUESTA}),
    da_opcion text NOT NULL CHECK (da_opcion IN ${RESPUESTA}),
    siguiente_paso integer NOT NULL CHECK (siguiente_paso BETWEEN 0 AND 3),
    termino_sin_explicar text NOT NULL CHECK (termino_sin_explicar IN ${RESPUESTA}),
    reaccion_tenso text CHECK (reaccion_tenso IN (
      'acoge', 'sigueConElTramite', 'discute', 'leOrdenaCalmarse'
    )),
    comprueba_dudas text NOT NULL CHECK (comprueba_dudas IN ${RESPUESTA}),
    irrespeto text NOT NULL CHECK (irrespeto IN ${RESPUESTA}),
    dato_sin_respaldo text NOT NULL CHECK (dato_sin_respaldo IN ${RESPUESTA}),
    cumplio_protocolo text NOT NULL CHECK (cumplio_protocolo IN ${RESPUESTA}),
    cometio_error text NOT NULL CHECK (cometio_error IN ${RESPUESTA}),
    hubo_negativa boolean NOT NULL,
    hubo_tenso boolean NOT NULL,
    protocolo_id text CHECK (protocolo_id <> ''),
    alertas jsonb NOT NULL DEFAULT '[]' CHECK (
      jsonb_typeof(alertas) = 'array'
      AND NOT jsonb_path_exists(alertas, '$[*] ? (@ != "practicaCorta" && @ != "juezNoDisponible" && @ != "manipulacion" && @ != "datosPersonales")')
    ),
    creado_en timestamptz NOT NULL DEFAULT now()
  )`,

  `CREATE INDEX juicio_practica_por_intento ON catalogo.juicio_practica (intento_id, creado_en DESC)`,

  `CREATE INDEX juicio_practica_por_usuario ON catalogo.juicio_practica (usuario_id, creado_en DESC)`,

  `CREATE TABLE catalogo.resultado_practica (
    id uuid PRIMARY KEY,
    intento_id uuid NOT NULL,
    usuario_id text NOT NULL CHECK (usuario_id <> ''),
    juicio_id uuid REFERENCES catalogo.juicio_practica (id),
    modo text NOT NULL CHECK (modo IN (
      'textoFijo', 'juezNoDisponible', 'practicaCorta', 'revisionDudosa', 'normal'
    )),
    fortaleza text CHECK (fortaleza IN (
      'reconoce', 'escucha', 'explicaNo', 'dicesQueSigue', 'palabrasClaras', 'calmaYCierre'
    )),
    mejoras jsonb NOT NULL DEFAULT '[]' CHECK (
      jsonb_typeof(mejoras) = 'array' AND jsonb_array_length(mejoras) <= 2
    ),
    avisos jsonb NOT NULL DEFAULT '[]' CHECK (
      jsonb_typeof(avisos) = 'array'
      AND NOT jsonb_path_exists(avisos, '$[*] ? (@ != "manipulacion" && @ != "datosPersonales")')
    ),
    version_textos text NOT NULL CHECK (version_textos <> ''),
    creado_en timestamptz NOT NULL DEFAULT now(),
    UNIQUE (intento_id, version_textos),
    CHECK (modo = 'juezNoDisponible' OR juicio_id IS NOT NULL),
    CHECK (modo = 'normal' OR (fortaleza IS NULL AND mejoras = '[]'::jsonb)),
    CHECK (modo <> 'textoFijo' OR avisos = '[]'::jsonb)
  )`,

  `CREATE TABLE catalogo.cola_mentora (
    id uuid PRIMARY KEY,
    resultado_id uuid NOT NULL UNIQUE REFERENCES catalogo.resultado_practica (id),
    intento_id uuid NOT NULL,
    entidad_codigo text REFERENCES catalogo.entidad (codigo),
    prioridad_sugerida text NOT NULL CHECK (prioridad_sugerida IN ('alta', 'media', 'baja')),
    motivo_prioridad text CHECK (motivo_prioridad <> ''),
    estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'revisada')),
    revisada_por text CHECK (revisada_por <> ''),
    comentario_mentora text,
    revisada_en timestamptz,
    creado_en timestamptz NOT NULL DEFAULT now(),
    CHECK ((estado = 'revisada') = (revisada_por IS NOT NULL AND revisada_en IS NOT NULL)),
    CHECK (estado = 'revisada' OR (revisada_por IS NULL AND revisada_en IS NULL))
  )`,

  `CREATE INDEX cola_mentora_pendientes
    ON catalogo.cola_mentora (entidad_codigo, creado_en) WHERE estado = 'pendiente'`,

  `CREATE FUNCTION catalogo.cola_mentora_solo_revision() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'catalogo.cola_mentora: no se borran elementos de la cola'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.resultado_id IS DISTINCT FROM OLD.resultado_id
      OR NEW.intento_id IS DISTINCT FROM OLD.intento_id
      OR NEW.entidad_codigo IS DISTINCT FROM OLD.entidad_codigo
      OR NEW.prioridad_sugerida IS DISTINCT FROM OLD.prioridad_sugerida
      OR NEW.motivo_prioridad IS DISTINCT FROM OLD.motivo_prioridad
      OR NEW.creado_en IS DISTINCT FROM OLD.creado_en THEN
      RAISE EXCEPTION 'catalogo.cola_mentora: solo cambian estado, revisada_por, comentario_mentora y revisada_en'
        USING ERRCODE = 'check_violation';
    END IF;
    IF OLD.estado = 'revisada' AND NEW.estado <> 'revisada' THEN
      RAISE EXCEPTION 'catalogo.cola_mentora: una revisión cerrada no se reabre'
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END
  $$`,

  `CREATE TRIGGER cola_mentora_solo_revision
    BEFORE UPDATE OR DELETE ON catalogo.cola_mentora
    FOR EACH ROW EXECUTE FUNCTION catalogo.cola_mentora_solo_revision()`,

  `CREATE TRIGGER cola_mentora_sin_truncate
    BEFORE TRUNCATE ON catalogo.cola_mentora
    FOR EACH STATEMENT EXECUTE FUNCTION catalogo.solo_insercion()`,

  `CREATE TABLE catalogo.etiqueta_calibracion (
    id uuid PRIMARY KEY,
    juicio_id uuid NOT NULL REFERENCES catalogo.juicio_practica (id),
    campo text NOT NULL CHECK (campo IN (
      'reconoce', 'responde', 'explicaMotivo', 'daOpcion', 'siguientePaso', 'terminoSinExplicar',
      'reaccionTenso', 'compruebaDudas', 'irrespeto', 'datoSinRespaldo', 'cumplioProtocolo',
      'cometioError'
    )),
    valor text NOT NULL CHECK (valor <> ''),
    etiquetado_por text NOT NULL CHECK (etiquetado_por <> ''),
    creado_en timestamptz NOT NULL DEFAULT now(),
    UNIQUE (juicio_id, campo, etiquetado_por)
  )`,

  ...["juicio_practica", "resultado_practica", "etiqueta_calibracion"].flatMap((tabla) => [
    `CREATE TRIGGER ${tabla}_solo_insercion
      BEFORE UPDATE OR DELETE ON catalogo.${tabla}
      FOR EACH ROW EXECUTE FUNCTION catalogo.solo_insercion()`,
    `CREATE TRIGGER ${tabla}_sin_truncate
      BEFORE TRUNCATE ON catalogo.${tabla}
      FOR EACH STATEMENT EXECUTE FUNCTION catalogo.solo_insercion()`,
  ]),
];
