# Plan de implementación: Catálogo de contenidos (E02)

**Estado:** hecho y mergeado (2026-12-13). **Alcance:**
[Alcance_Catalogo_MiRuta_RetoDiario.md](Alcance_Catalogo_MiRuta_RetoDiario.md), secciones 3 a 7.
Mi Ruta (E03) y el Reto Diario (E04) van en planes aparte, sobre este catálogo.

## 1. Decisiones de esta parte

| Tema           | Decisión                                                                                                                                                                                                                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Persistencia   | **Postgres y Azure Blob Storage**, como dice el alcance                                                                                                                                                                                                                                                    |
| Acceso a datos | `@effect/sql-pg` en Azure y `@effect/sql-pglite` en local y en pruebas. Las dos usan el mismo `SqlClient` y el mismo SQL de Postgres, y ninguna necesita Docker                                                                                                                                            |
| Blob en local  | Azurite (paquete de npm). En Azure, una cuenta de Storage con contenedores privados                                                                                                                                                                                                                        |
| Azure          | Cuenta gratuita, región **East US**. Base de datos: el clúster HorizonDB `database` (PostgreSQL 17) del grupo `AIFoundryHack`, encendido unas **72 horas** y luego borrado. El resto (Blob, Container Apps) va en `rg-cuidadores-dev` con Bicep. No se crea nada sin revisar antes el `what-if` y su costo |
| Cargador       | TypeScript con Effect Schema. Los esquemas de `packages/domain` validan la semilla, la API y la web                                                                                                                                                                                                        |
| Roles          | Mientras no exista el login de E01: dos usuarios de prueba fijos (autor y revisor), solo cuando está activa la configuración de desarrollo                                                                                                                                                                 |

**Para el equipo:** pasar a Postgres y Azure cambia lo que la [gobernanza](../gobernanza.md#decisiones-abiertas)
propone (Cloudflare) y la [ADR 0001](../adr/0001-stack.md). Se registra en la ADR 0002 y como
decisión en la gobernanza (paso C0). El despliegue en Azure tiene costo: se pide aprobación antes de
crear recursos.

## 2. Arquitectura en el repo

```text
apps/web ──────▶ packages/domain, packages/ui, packages/utils
apps/api ──────▶ packages/domain, packages/catalogo
packages/catalogo (nuevo) ──▶ packages/domain, packages/utils
packages/domain, packages/utils ──▶ nada
```

- **`packages/domain/src/catalogo/`**: esquemas, errores con etiqueta, eventos y los grupos de
  `HttpApi`. Es el contrato con las otras tres personas.
- **`packages/catalogo`** (nuevo): migraciones SQL, repositorios como servicios de Effect, reglas
  (lista de chequeo, flujo de aprobación, permisos) y el cargador. Ofrece las capas `CatalogoPg`
  (Azure) y `CatalogoPglite` (local y pruebas). La API sigue sin depender del entorno donde corre.
- **`apps/api`**: implementa los grupos nuevos con esas capas.
- **Eventos (sección 5.2):** se escriben en una tabla `outbox` dentro de la misma transacción. Un
  publicador los lleva a Service Bus en Azure; en local se leen de la tabla.

## 3. Trabajo por pasos

Cada paso es un PR pequeño sobre `main`, con `bun run check` en verde y nota en [ESTADO](../ESTADO.md).
Las tareas `T` son las de la sección 8 del alcance.

| Paso    | Qué entrega                                                                                                                                                                                                                                                                                                        | Historias                       | Tareas        | Tamaño |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- | ------------- | ------ |
| **C0**  | Documentación: este plan, el alcance, la ADR 0002, decisiones en la gobernanza y equivalencias de historias (ver §4)                                                                                                                                                                                               | —                               | T1            | S      |
| **C1**  | **Contrato** en `packages/domain`: matriz (eje, tema, subtema, ciclo), competencia, `Contenido` como unión por `tipo` (protocolo, caso, tarjeta, recurso, curso), archivo, permiso de uso, revisión, progreso, `ReglaPin`, eventos, errores y reglas puras (flujo de aprobación, estado del permiso, eje heredado) | 02.1                            | T1, T2        | M      |
| **C2**  | `packages/catalogo`: migraciones de las tablas de la sección 4 que son del catálogo, catálogos maestros (matriz 2026, subtemas y las 6 competencias del Manual), repositorios y pruebas con PGlite                                                                                                                 | 02.1                            | T2            | M      |
| **C3**  | Contenido semilla y cargador: extraer los 30 protocolos a JSON, revisar 5 a fondo, unas 24 tarjetas, CLI `bun run catalogo:cargar` y `POST /api/catalogo/importar`. Upsert por `codigo` y `version`; solo se publica lo revisado                                                                                   | 02.2, 02.3                      | T3, T4, T5    | L      |
| **C4**  | Verificador de lenguaje claro (sección 6.4): función pura en `packages/utils`, endpoint y CLI                                                                                                                                                                                                                      | 02.2                            | T5            | S      |
| **C5**  | Grupos de `HttpApi` del catálogo y API de lectura: ejes, contenidos con filtros, detalle, protocolos y casos. Solo lo publicado. Evento `ContenidoPublicado`                                                                                                                                                       | 02.1, 02.3                      | T6            | M      |
| **C6**  | Registro y aprobación: borradores, lista de chequeo, enviar a revisión, devolver, publicar con un revisor distinto del autor, retirar, historial y usuarios de prueba                                                                                                                                              | 02.8, 02.12                     | T13           | M      |
| **C7**  | Permiso de uso: registro de solo inserción con versiones, evidencia y declaración obligatorias, revocar, estado calculado por fechas, retiro automático y `PermisoPorVencer`. El titular de una autorización de imagen va cifrado                                                                                  | 02.15                           | T13           | M      |
| **C8**  | Archivos: URL de carga a Blob (SAS de unos 15 min), confirmación, worker (tipo real, tamaño, SHA-256, páginas, PPT y DOCX a PDF, miniatura) y URL de lectura firmada                                                                                                                                               | 02.9                            | T14           | L      |
| **C9**  | Microcursos (lista ordenada de lecciones), progreso idempotente (`POST /progreso`), `VideoProvider` con el adaptador de YouTube y `GET /config/regla-pin`                                                                                                                                                          | 02.10, 02.11, 03.7              | T14b, T16     | M      |
| **C10** | Pantallas. Consola EHS: portada, explorar, asistente de 5 pasos, armar microcurso, revisión y permisos. Cuidador: explorar temas, ver material, microcurso y protocolo                                                                                                                                             | 02.1, 02.8, 02.10, 02.12, 02.15 | T11, T15, T16 | L      |
| **C11** | Contenido de demo: 2 videos de YouTube con su permiso, 1 presentación, 1 documento y el microcurso de P-2.7. Ensayo del flujo completo                                                                                                                                                                             | —                               | T12, T17      | S      |

**Camino crítico:** C1 → C2 → C5 → C10. C3 y C4 (el contenido) van en paralelo desde C1, y C6 a C9
se intercalan.

### Detalles que fija cada paso

- **C1.** Una tarjeta tiene de 1 a 3 competencias con peso y una explicación de 280 caracteres o
  menos. Un contenido tiene hasta 2 temas relacionados, y su eje se hereda del tema: no se guarda
  aparte. La `Cita` es obligatoria.
- **C2.** Lo que puede ser una restricción en Postgres se pone como restricción, no en el código:
  - `CHECK (revisor_id <> autor_id)`.
  - `permiso_uso` y `revision_contenido` rechazan `UPDATE` y `DELETE` con un trigger.
  - Una sola `regla_pin` vigente por fecha.
  - `client_id` único en `progreso_contenido`.
- **C3.** El PDF del Manual es público ([fuente oficial](https://www.gobiernobogota.gov.co/transparencia/18-servicio-publico-normas-formularios/protocolos-atencion-2026)).
  El Excel de la matriz no se sube: solo la taxonomía, si la DDCS lo permite (regla 8). Las tarjetas
  de TEC-PET y la cita "Ley 1755 de 2025" quedan en revisión hasta que la DDCS las valide (regla 3).
- **C6.** Los usuarios de prueba no pueden activarse en producción: requieren la configuración
  `CATALOGO_USUARIOS_PRUEBA=true`, que solo se pone en local.
- **C8.** En local el antivirus es simulado. La conversión con LibreOffice solo corre en el
  contenedor de Azure; en local se usa la regla de recorte 1 del alcance (descargar el original).
- **C10.** Sin router: la navegación usa parámetros de la URL (`Atom.searchParam`). Agregar un
  router sigue siendo una dependencia nueva y se acuerda aparte.

### Avance de C3

- Hecho: cargador (`bun run catalogo:cargar`), validación de todo el lote antes de escribir, upsert por
  `codigo` y `version`, ids estables (UUID v5) y semilla de la demo en `packages/catalogo/semilla`:
  5 protocolos, 4 casos y 24 tarjetas, con cita y página del Manual V3.
- Hecho también: los otros 25 protocolos en `protocolos-manual.json`, extraídos con un script y
  corregidos a mano después de leer cada sección. Todos quedan "en revisión".
- Revisión: el equipo revisó la semilla completa (2026-12-12) y quedó publicada.
- Pendiente: los casos de los 25 protocolos (sus tablas de dos
  columnas se mezclan al extraer, riesgo R1). `POST /api/catalogo/importar` pasa a C5, con los grupos
  de la API.
- La cita "Ley 1755 de 2025" del P-2.7 no se cargó: el alcance pide confirmarla con la DDCS.

### Avance de C9

- Microcursos: se crean con el flujo de C6 y la lista de chequeo exige que todas sus lecciones
  apunten a contenido publicado. `GET /api/catalogo/cursos/:id` muestra las lecciones con el avance
  del cuidador.
- Progreso: `POST /api/catalogo/progreso` recibe lotes; cada `clientId` se aplica una vez (sincronizar
  después de estar sin conexión no duplica). El porcentaje nunca baja. Reglas de completado de la
  sección 3.7 (`completaContenido`): video y audio al 80 %, documento y presentación en la última
  página o tras la mitad del tiempo estimado, imagen y enlace al abrirse. El curso se completa al
  terminar todas sus lecciones. `ContenidoCompletado` se encola una vez.
- `GET /api/catalogo/config/regla-pin`: la regla vigente (pesos D4). Editarla es de E08.
- Videos de YouTube (D2): `urlYouTube` acepta enlaces de ver, cortos o embebidos y siempre devuelve el
  reproductor de youtube-nocookie.com; un video de YouTube con otro enlace no pasa el contrato.
- Usuario de prueba nuevo: `cuidador`, para el progreso, mientras no exista el login de E01.

### Avance de C8

- Azure: `packages/infra/azure/main.bicep` creó `rg-cuidadores-dev` y la cuenta de almacenamiento
  `stcuidadorhsz3smpnz2aso` (East US, Standard LRS) con los contenedores privados `material` y
  `evidencias`.
- Hecho: `AlmacenArchivos` con Azure Blob Storage (`@azure/storage-blob`) o en memoria, y
  `ArchivosServicio`: pedir la carga (tipo admitido por el material y tamaño máximo), subida directa
  desde el navegador con un enlace firmado de 15 minutos, confirmar y procesar (tipo real por sus
  primeros bytes, tamaño, SHA-256 y páginas de PDF; si falla, se rechaza con motivo y se borra) y
  `GET /api/catalogo/contenidos/:id/ver` con un enlace de lectura firmado. La lista de chequeo exige
  los archivos listos. Probado con Azurite y con la cuenta real.
- Diferencias con el alcance: el procesamiento corre dentro de la petición (no en un worker con
  Service Bus); el antivirus (Defender for Storage) no está activado para no gastar créditos; PPT y
  DOCX conservan el archivo original porque falta el convertidor con LibreOffice (recorte 1 del
  alcance); no hay miniaturas ni video subido (D2: videos por YouTube).

### Avance de C7

- Hecho: `PermisosServicio` y sus endpoints en `/api/catalogo/consola`: subir evidencia (PDF, PNG o
  JPG de 5 MB o menos; el contenido debe coincidir con el tipo declarado), descargarla (revisor o
  autor del contenido), registrar un permiso (declaración obligatoria y evidencia del mismo
  contenido), renovarlo como versión nueva, revocarlo (solo revisores) y listar los permisos con su
  estado del día.
- El titular de una autorización de imagen se guarda cifrado (AES-GCM, `CATALOGO_CLAVE_CIFRADO`);
  solo lo ven quien lo registró y los revisores. Sin clave, en desarrollo se usa una temporal.
- Si el material publicado se queda sin permiso vigente (revocado o vencido), se retira solo, con
  el mismo efecto que un retiro manual. `bun run catalogo:vencimientos` hace la revisión diaria y
  avisa una vez por permiso que vence en 30 días (`PermisoPorVencer`).
- Las evidencias viven en `AlmacenArchivos`, por ahora en memoria. C8 agrega Azure Blob Storage
  detrás del mismo servicio.

### Avance de C10

- Hecho: la app React del catálogo (`apps/web/src/catalogo/`) se sirve en `/` desde
  `apps/web/index.html`. Navegación con parámetros de la URL (`Atom.searchParam`), sin router nuevo.
  - Persona servidora: explorar los 3 ejes y 8 temas, el contenido de un tema (tarjetas con la
    respuesta detrás de "Ver la respuesta") y el protocolo con qué hacer, frases, casos y normas.
  - Consola EHS: lo que está en revisión con su lista de chequeo, aprobar o devolver, cobertura de la
    matriz por tema, selector de usuario de prueba y el asistente de 3 pasos para registrar una
    tarjeta (clasificación, contenido, revisión con el verificador de lenguaje claro).
- Segunda parte (hecho):
  - Persona servidora: ver material (video de YouTube incrustado desde youtube-nocookie.com, PDF e
    imagen con enlace firmado, enlace externo con aviso), transcripción y botón "Ya lo vi"; página
    del microcurso con su avance; el tema lista microcursos y material.
  - Consola: asistente de 4 pasos para registrar material (video, presentación, documento o enlace):
    datos, archivo o enlace, permiso con evidencia y declaración, y envío; la pantalla encadena
    borrador, subida directa a Azure, procesamiento, evidencia, permiso y revisión. Armar microcursos
    con lecciones publicadas (subir, bajar, quitar; 12 como máximo). Bandeja de permisos con estado,
    revocación con motivo y revisión de vencimientos.

### Avance de C4

- Hecho: `verificarLenguajeClaro` en `packages/domain/src/catalogo/lenguaje-claro.ts` (no en
  `packages/utils`: la lista de chequeo del dominio lo usa y el dominio no depende de utils). Reglas
  de la sección 6.4: oraciones de más de 25 palabras, enunciados de más de 280 caracteres, jerga con
  sugerencia (lista configurable), sustantivaciones, legibilidad Fernández-Huerta menor que 60 y
  términos que el Manual pide evitar. Solo estos últimos son error; lo demás es aviso.
- El índice de Fernández-Huerta usa palabras por oración, como la fórmula de Flesch de la que se
  adaptó; con oraciones por cada 100 palabras, las oraciones cortas saldrían peor.
- Se usa en el ítem 3 de la lista de chequeo (título y descripción sin errores), en
  `POST /api/catalogo/lenguaje-claro/verificar` y en `bun run catalogo:verificar-lenguaje`, que revisa
  la semilla.

### Avance de C5

- Hecho: `CatalogoApi` en `packages/domain/src/catalogo/api.ts`, aparte de `GovtechApi` para que el
  Worker de Cloudflare no necesite base de datos. Endpoints de lectura en `/api/catalogo`: `ejes`,
  `competencias`, `contenidos` (filtros de la sección 5.1), `contenidos/:id`, `protocolos/:codigo`
  (con sus casos) y `casos`. Solo se expone contenido publicado.
- `bun run dev` sirve el catálogo con PGlite en memoria y la semilla del repositorio; con
  `CATALOGO_DATABASE_URL`, usa HorizonDB.
- `POST /api/catalogo/importar` pasa a C6: publicar contenido exige roles. Mientras tanto se usa
  `bun run catalogo:cargar`.

### Avance de C6

- Hecho: `FlujoContenido` en `packages/catalogo` y el grupo `CatalogoRegistro` en
  `/api/catalogo/consola`: listar y ver borradores, crear, editar (solo su autor y solo en
  borrador), lista de chequeo (sección 3.7), enviar a revisión, devolver con comentario, publicar
  (revisor distinto del autor), retirar (los cursos que usan el contenido vuelven a revisión),
  historial e importar semilla (solo revisores).
- Cada acción corre en una transacción con la fila bloqueada. Publicar retira la versión publicada
  anterior y encola `ContenidoPublicado` (y `ProtocoloActualizado` si es una versión nueva de un
  protocolo); retirar encola `ContenidoRetirado`.
- Usuarios de prueba, mientras no exista el login de E01: el encabezado `x-usuario-prueba`
  (`autor` o `revisor`) solo se acepta con `CATALOGO_USUARIOS_PRUEBA=true`; sin eso, la consola
  responde 401. El revisor de prueba también es autor, para poder probar que nadie aprueba lo propio.
- Diferencias con el alcance: la edición es `PUT` (reemplaza el borrador) y las rutas de la consola
  van en `/api/catalogo/consola/...`, para no mezclarlas con la lectura pública. El ítem 3 de la lista
  de chequeo (lenguaje claro) se completa con el verificador de C4.

### Diferencias con el modelo del alcance (C2)

- **Cuerpo en `jsonb`.** El alcance dibuja una tabla por tipo (protocolo, caso, tarjeta, recurso,
  curso). Aquí los campos comunes son columnas y el cuerpo de cada tipo es `jsonb`, validado con el
  esquema `Contenido`. Las competencias y las lecciones sí tienen tabla propia, porque otras filas
  las referencian. La vista `catalogo.contenido_documento` devuelve cada versión con la forma del
  contrato.
- **Subtemas.** Los tres subtemas del ciclo 1 de SOC-SER quedaron en uno, y las líneas de TEC-TEN
  en uno por ciclo. Se separan si el equipo EHS lo necesita.
- **Esquema `catalogo`.** Todas las tablas viven en el esquema `catalogo` de Postgres para no
  chocar con otras tablas en el mismo HorizonDB.

## 4. Equivalencias de historias

El alcance usa la numeración de su propio backlog. En [historias](../backlog/historias.md), `HU-02` es
"Conversar con doña Gloria por texto". Para no confundirlas, en el repo se escriben con el prefijo
del catálogo:

| Alcance                                                     | En el repo                        |
| ----------------------------------------------------------- | --------------------------------- |
| HU-02.1, 02.2, 02.3, 02.8, 02.9, 02.10, 02.11, 02.12, 02.15 | `CAT-01` a `CAT-09`, en ese orden |
| HU-03.7 (pesos del PIN)                                     | `CAT-10`                          |

Se agregan a [historias](../backlog/historias.md) como bloque nuevo en C0, si el equipo está de
acuerdo.

## 5. Necesito del equipo

| Qué                                                                | Para       | Si no está                                                                      |
| ------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------- |
| Acuerdo sobre Postgres y Azure (ADR 0002)                          | C0         | Se sigue en local con PGlite                                                    |
| ~~Lista de competencias~~                                          | —          | **Decidido (2026-12-12):** las 6 del Manual V3, Cap. I §1.3                     |
| Formato de `SimulacionEvaluada` y quién es dueño de los casos (Q2) | C5         | El catálogo define y guarda los casos                                           |
| Un revisor del contenido semilla (Q3)                              | C3         | Todo queda como "datos de demostración"                                         |
| ~~Router para la web~~                                             | —          | **Decidido (2026-12-13):** parámetros de URL con `Atom.searchParam`; sin router |
| Suscripción de Azure y aprobación del costo                        | Despliegue | Solo local                                                                      |

## 6. Verificación

- Pruebas unitarias de las reglas: lista de chequeo, flujo de aprobación, permisos, upsert y
  verificador, con 70 % o más de cobertura en esa lógica.
- Pruebas de repositorio contra PGlite, con las mismas migraciones que van a Azure.
- `bun run check` en cada PR y prueba manual en `bun run dev`.
