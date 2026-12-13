# WhatsApp: asistente y avisos para servidores

Cubre [HU-18](../backlog/historias.md) (aviso) y [HU-21](../backlog/historias.md) (consulta con
fuente). WhatsApp tiene dos trabajos: **recordar la práctica** y **responder las dudas del servidor
con una fuente**. La práctica sigue en la web.

**Estado:** avisos y respuestas con IA construidos. El asistente ya cita bases oficiales por Croma;
todavía no cita el corpus de Cuidadores porque no está conectado. Ver
[hueco de datos](#hueco-datos-de-cuidadores-de-la-confianza).

## Resumen

| Idea              | Decisión                                                       |
| ----------------- | -------------------------------------------------------------- |
| Para quién        | Servidores de Bogotá. No atiende a la ciudadanía               |
| Qué hace          | Responde consultas con fuente y envía avisos de práctica       |
| Qué no hace       | No reemplaza la práctica ni inventa procedimientos             |
| Dónde se practica | En la web                                                      |
| Si no hay fuente  | Lo dice y deriva a una persona; no completa con una suposición |
| Identidad         | Número de WhatsApp o BSUID vinculado, con consentimiento       |
| Historial         | Privado del servidor, con retención por definir                |

## Qué responde

El servidor escribe como escribe en el trabajo. El asistente contesta con el lenguaje de
Cuidadores y cierra con la fuente y la fecha.

| Pregunta del servidor                             | Respuesta esperada                                               |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| "¿Qué hago si la persona llega sin cita?"         | El protocolo del Manual, con la sección y la fecha               |
| "¿Cuál es el plazo para responder esta petición?" | El dato de la entidad, con la fuente y la fecha                  |
| "¿Qué principio del servicio aplica aquí?"        | El principio del Manual y cómo se traduce en la atención         |
| "No sé qué hacer con este caso"                   | Orientación con fuente o el aviso de que no hay proceso definido |
| "¿Cómo le explico esto sin jerga?"                | Una versión en lenguaje claro, con la fuente del criterio        |

Cada respuesta cumple la regla 3: **cita una fuente oficial o dice que no encontró ninguna**. Si la
persona necesita más, el asistente ofrece escalar al equipo de Cuidadores o al área responsable.

## Con qué conocimiento

El contenido se organiza en dos ejes que ya existen en Cuidadores: los **principios del servicio**
(accesibilidad, calidad, confianza institucional, corresponsabilidad, eficiencia, innovación,
transformación digital, transparencia, inclusión, proactividad y pertinencia) y las **competencias**
del servidor. Así el asistente responde con el mismo marco del Manual y no con uno propio.

| Capa                  | Qué aporta                                                      | Quién lo aprueba                                               |
| --------------------- | --------------------------------------------------------------- | -------------------------------------------------------------- |
| **Oficial**           | Manual V3, protocolos, principios y criterios de lenguaje claro | Ya es oficial; se guarda con versión y fecha                   |
| **De la entidad**     | Trámites, requisitos, plazos, rutas y preguntas frecuentes      | Coordinador                                                    |
| **De la experiencia** | Casos que funcionaron y fueron aprobados                        | El servidor los comparte y el equipo de Cuidadores los aprueba |

Reglas del conocimiento:

- Toda respuesta muestra fuente y fecha.
- Lo vencido se retira: un requisito viejo hace más daño que no tener respuesta.
- Lo que no está cargado no se inventa; se dice y se deriva.
- El asistente usa la misma base que el copiloto y el simulador ([cerebro de conocimiento](cerebro-de-conocimiento.md)).

## Límites y privacidad

- **El resultado individual no viaja por WhatsApp.** La práctica y su feedback siguen en la web y
  solo los ve el servidor (regla 1).
- **No se piden datos de ciudadanos.** El chat avisa: "Conversas con una IA. No escribas datos
  reales de ciudadanos". Si llegan, se ocultan antes de llegar al modelo.
- **La atención real no se graba ni se transcribe.** WhatsApp es para consultar y recordar, no para
  escuchar al ciudadano (regla 2).
- **El historial es privado.** Cuando se guarde, servirá para dar continuidad a la conversación y
  para que el servidor consulte lo que preguntó. No se usa para evaluar desempeño ni para rankings.
- **Desactivación de avisos.** El servidor activa o desactiva los recordatorios desde su preferencia
  en la web, y puede pedir que se borre su historial.

## Qué está construido y qué falta

| Parte                                 | Estado                                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Aviso con enlace y preferencias       | Construido y desplegado ([integración con Kapso](avisos-whatsapp.md))                            |
| Respuesta con IA (Azure) + MCP        | Construido en `packages/asistente` y conectado en `packages/whatsapp`                            |
| Enrutador Jev (`@effect/ai-typesafe`) | Construido: `TYPESAFE_API_KEY` clasifica ruta del servidor, fuentes requeridas y segundo mensaje |
| Croma en Code Mode                    | Construido: `CROMA_API_KEY` activa `croma_buscar` + `croma_ejecutar`                             |
| Base consultable del corpus (MCP)     | Hueco aparte; ver abajo                                                                          |

El webhook manda cada mensaje de texto al asistente de `packages/asistente`, que oculta datos
personales antes de pasarlo al enrutador Jev (`@effect/ai-typesafe`) y al modelo generativo.

## Enrutador de intención y fuentes con Jev

Antes de llamar al modelo de lenguaje, cada pregunta (ya sin datos personales) pasa por una sola
llamada a Jev (`DecisionModel` de Effect con `@effect/ai-typesafe`, modelo `jev-latest`):

1. **Ruta del rol servidor:** decide a qué pantalla apunta el mensaje: `practicar` (simulador en
   caliente), `cuentame` (sentirse escuchado, carga emocional o situación retadora), `temas`
   (catálogo), `ruta`, `sesiones`, `insignias`, `historial`, `avisos` o `ninguna` (consulta
   directa).
2. **Fuentes de datos requeridas:** estima probabilidades independientes para `catalogo` (servidores
   MCP institucionales), `datos_oficiales` (bases oficiales colombianas en Croma) y `web`
   (búsqueda o extracción web en Croma). Si no hace falta ninguna fuente externa, el turno corre sin
   abrir conexiones MCP. Si solo hace falta web o solo datos oficiales, Croma filtra el
   descubrimiento en consecuencia.
3. **Segundo mensaje en WhatsApp:** cuando Jev detecta una pantalla accionable del rol servidor,
   sobre todo practicar en caliente en el simulador (`?vista=practicar`) o sentirse escuchado en
   Cuéntame (`?vista=cuentame`), el webhook envía un segundo mensaje con la invitación a entrar.
   Si `APP_WEB_URL` está definida, incluye el enlace directo. Si no, nombra la sección y no inventa
   URLs.

Si `TYPESAFE_API_KEY` no está configurada, o TypeSafe no responde a tiempo, el enrutador usa un
clasificador local de respaldo. La atención por WhatsApp no se interrumpe.

## Croma en Code Mode

Croma expone más de 500 herramientas, una por endpoint oficial. Si el modelo recibiera todas en
cada turno, no quedaría espacio para la conversación. Por eso el asistente le da **dos**
herramientas.

| Herramienta      | Qué hace                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------ |
| `croma_buscar`   | Busca en el catálogo completo y devuelve nombre, base oficial y firma TypeScript           |
| `croma_ejecutar` | Ejecuta código que consulta una o varias de esas herramientas y devuelve solo lo necesario |

El modelo escribe código en vez de recibir cientos de esquemas, la misma idea que Cloudflare usa en
su propio MCP. Cada ejecución permite hasta 8 consultas y el resultado se trunca a 24 000
caracteres.

Para activarlo basta `CROMA_API_KEY`, la llave de organización de `platform.usecroma.com`. La llave
vive solo en `@govtech/asistente`; ni la web ni Kapso la ven. `MCP_SERVERS` sigue disponible para
otros servidores MCP.

Ejecución según el entorno:

- **Bun y Node:** JavaScript asíncrono confinado. Los globales que el código no necesita (`fetch`,
  `process`, `globalThis`…) quedan en `undefined` y solo el proxy `croma` llega a la red. Es
  contención, no una frontera de seguridad.
- **Cloudflare Workers sin Dynamic Worker Loader:** cambia a ejecución por lotes
  (`croma_ejecutar({ llamadas: [...] })`), sin `eval`.
- **Aislamiento estricto (pendiente):** montar el ejecutor en un Dynamic Worker de Cloudflare y
  pasar el proxy por RPC.

## Estadísticas por base oficial

Cada consulta deja un evento sin datos personales: servidor, base oficial, herramienta, si falló,
cuánto tardó y cuándo. Nada de teléfonos, cédulas ni argumentos de la consulta. El resumen se lleva
en `RegistroConsultasMcp`; `GET /api/asistente/fuentes` devuelve totales por base y por herramienta
para las gráficas del panel de administración.

El registro vive en memoria del proceso, así que en Cloudflare cada isolate arranca en cero. Para
conservar el histórico entre despliegues hay que persistirlo en KV, D1 o el Postgres del catálogo.
Mientras no se persista, no hay series largas que mostrar.

## Hueco: datos de Cuidadores de la Confianza

La información completa no vive en este repositorio. `../govtech-docs` reúne el Manual V3 completo,
el diagnóstico 2025, el plan de cualificación 2026, las encuestas de satisfacción, el programa
Cuidadores de la Confianza, la política CONPES 42 y el tablero de seguimiento.

Para que el asistente responda con datos reales hace falta un trabajo aparte que defina:

1. Qué se ingiere y qué se deja fuera.
2. Cada cuánto se actualiza y cómo se retira lo vencido.
3. Cómo se indexa y cómo se consulta.
4. Cómo se cita la fuente y la fecha en cada respuesta.
5. Cómo se evitan datos personales y documentos internos en un repositorio público.

**Este documento no decide la implementación.** La forma de consumir el corpus queda como decisión
abierta en [gobernanza](../gobernanza.md#decisiones-abiertas). Mientras no exista, el asistente no
se promete para la entrega y solo puede usar el conocimiento ya cargado.

## Decisiones abiertas

| Decisión                                        | Estado      |
| ----------------------------------------------- | ----------- |
| Ingesta y consulta del corpus documental        | Por definir |
| Identidad: teléfono, BSUID o ambos              | Por definir |
| Retención del historial                         | Por definir |
| Primera versión: solo texto o también voz       | Por definir |
| Proveedor: Kapso en la demo, ACS en la Alcaldía | Por acordar |

## Relación con otros documentos

- [Avisos por WhatsApp con Kapso](avisos-whatsapp.md): la parte construida.
- [Transcripción en la práctica, encuestas y avisos](transcripcion-y-avisos.md): la decisión de que
  la práctica siga en la web.
- [Cerebro de conocimiento](cerebro-de-conocimiento.md): qué guarda y cómo se aprueba.
- [Reglas de negocio](reglas.md): privacidad, fuente obligatoria y datos de demostración.
