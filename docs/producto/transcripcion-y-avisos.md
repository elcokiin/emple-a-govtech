# Transcripción en la práctica, encuestas y avisos por WhatsApp

**Estado:** propuesta, por aprobar en el PR. Cubre [HU-04](../backlog/historias.md) (voz en la práctica), [HU-18](../backlog/historias.md) (aviso por WhatsApp), [HU-21](../backlog/historias.md) (consulta con fuente por WhatsApp) y [HU-20](../backlog/historias.md) (encuestas de satisfacción), y deja descartada [HU-08](../backlog/historias.md) (analizar una atención hablada).

## Resumen

| Idea                                        | Decisión                                                                                              |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Transcripción en tiempo real en la práctica | **Sí.** Solo con ciudadanos simulados, como doña Gloria                                               |
| Calidad (QA)                                | **Sí, del entrenador, no del servidor.** Se revisa el feedback, no a nadie                            |
| Grabar o transcribir la atención real       | **No.** Ni grabadoras ni el PC del puesto                                                             |
| Medir la atención real                      | **Con las encuestas de satisfacción que las entidades ya hacen hoy**                                  |
| WhatsApp                                    | **Sí, para servidores.** Avisa con un enlace y responde dudas con fuente; la práctica sigue en la web |

## 1. Transcripción en vivo en la práctica (HU-04)

Con doña Gloria no hay ciudadano real, así que no hay datos de terceros. Es el único lugar donde se usa el micrófono.

1. El servidor toca el micrófono y da permiso. Si lo niega, sigue por texto (HU-04, criterio 2).
2. Mientras habla aparece el texto **parcial**, en gris. Cuando hace una pausa, el texto queda **final**, en negro.
3. Antes de enviar a la IA, el texto final pasa por `ocultarDatosPersonales`: correos, teléfonos, documentos y direcciones se cambian por `[correo]`, `[teléfono]`, `[documento]` y `[dirección]`, por si el servidor los dice al practicar.
4. Doña Gloria responde con voz y **subtítulos** (criterio 3).
5. El audio vive en memoria mientras se transcribe y se descarta (regla 2). No se sube ni se guarda.
6. Si el servidor **silencia el micrófono** a mitad de frase, lo dicho no se borra: el texto parcial pasa a final (`pausarTurno`) y queda a la vista. Al reactivarlo, lo nuevo se suma y todo va en un solo turno (`textoDelTurno`). Colgar o pasar a texto sí lo descarta.

**Contrato:** `SegmentoTranscripcion` en `packages/domain`; `fusionarSegmento`, `pausarTurno` y `textoDelTurno` en `packages/utils`. Un segmento parcial se reemplaza por el siguiente con el mismo `id`; nunca se duplica.

**Proveedor:** Azure Speech en tiempo real, que no guarda audio ni texto (ver [Azure y costos](azure-y-costos.md)). El contrato no depende del proveedor.

### Tiempo de respuesta de la voz

Lo que se siente como «está pensando» es la suma de cuatro esperas. Las medimos en un prototipo de la llamada (Claude para el personaje, voz neuronal y transcripción en tiempo real):

| Paso                                          | Antes              | Después      | Cómo                                                                                       |
| --------------------------------------------- | ------------------ | ------------ | ------------------------------------------------------------------------------------------ |
| Saber que el servidor terminó de hablar       | 2 s                | 2 s          | Pausa medida con el nivel del micrófono. Con 1,5 s las pausas para pensar partían la frase |
| Segunda pasada de la transcripción (opcional) | 1,2 s, a veces 4 s | máximo 2,5 s | Con tope: si tarda más, se usa el texto en vivo                                            |
| Respuesta del personaje (IA)                  | 1,3 s              | 1,3 s        | Modelo rápido                                                                              |
| Que empiece a sonar la voz                    | más de 1,2 s       | unos 0,2 s   | Voz **por partes** y voz rápida                                                            |

Reglas para cuando se construya:

1. **La voz se pide por partes** (streaming) y la respuesta del turno no la espera: lleva la dirección del audio y el navegador lo reproduce mientras llega. Azure Speech lo permite con la síntesis por partes. Si la voz falla, el texto y los subtítulos bastan.
2. **Voz neuronal rápida** para el personaje. La más natural tarda casi el doble y en una llamada se nota más la espera que la diferencia de voz.
3. **Todo paso opcional tiene tope** y un respaldo (la segunda pasada cae al texto en vivo). Ningún paso opcional puede alargar la espera más de lo que vale.
4. **Se mide en la nube, no solo en local:** del envío del turno al primer sonido. En el prototipo bajó de unos 6 s a unos 4,5 s desde que el servidor se calla.

## 2. Calidad: del entrenador, no del servidor

El resultado individual es privado (regla 1), así que la calidad no se mide mirando las prácticas de las personas.

- **Cada mejora cita una frase literal** de la práctica (HU-03, criterio 2). Si la IA no encuentra la frase en el texto, el feedback no se muestra.
- **Banco de pruebas con usuarios sintéticos.** Los 26 usuarios de [casos/3](../casos/3-usuarios-sinteticos.md) se pasan por el evaluador cada vez que cambia un prompt o el modelo. El equipo de Cuidadores revisa una muestra y marca si el feedback es justo.
- **Indicador:** porcentaje de feedback que el equipo considera justo. Se mide con datos de demostración, nunca con prácticas reales.

## 3. La atención real no se graba ni se transcribe

Se evaluó grabar con aparatos y transcribir desde el PC de cada puesto. **Las dos opciones quedan descartadas:**

- Cruzan con la política de servicio a la ciudadanía y con nuestras reglas 1 y 2.
- Exigirían la autorización formal de habeas data de cada ciudadano en cada atención (Ley 1581 de 2012).
- Se sienten como vigilancia y bajan el uso.

Por eso HU-08 queda descartada. Lo difícil de una atención se cuenta después, por voz o texto, en ["No supe qué hacer"](mecanismo-de-feedback.md) (HU-12). La IA no se entrena con conversaciones reales.

## 4. Encuestas de satisfacción, como hoy (HU-20)

La atención real se mide con las encuestas de satisfacción que las entidades ya aplican. El entrenador no crea un canal nuevo ni le pide datos al ciudadano.

1. **Se usan los resultados agregados** de los tres canales que ya se encuestan (presencial por QR, telefónico 195 y SMS, virtual), por punto, canal y mes, con al menos 10 respuestas. Las encuestas no identifican al servidor y nunca se cruzan por persona. `ResultadoEncuesta` no acepta grupos más pequeños ni guarda respuestas individuales.
2. **Métricas:** porcentaje de trato bajo (calificación 1 o 2) y porcentaje de solicitud resuelta, contra la línea base sep-dic 2026. En presencial el trato alto ya supera el 97 %, así que se mide el trato bajo; el telefónico tiene 10,4 % de trato bajo frente a 1,2 % presencial.
3. **Sugerencia para la encuesta:** si la entidad puede agregar una pregunta, proponemos "¿Te quedó claro qué sigue?", que conecta con lo que se practica.
4. **La respuesta abierta se queda en la entidad.** Si trae una queja sobre un funcionario, la atienden Talento Humano y Control Interno con sus protocolos. El entrenador no la recibe ni la analiza.
5. **No medimos** negligencia, olvido de protocolos ni la emoción del ciudadano: hoy no hay cómo, más allá de esas encuestas.

**Cómo se conecta:** alimenta el indicador "Cambio en la atención", antes y después, y entre puntos con más y menos servidores certificados (diferencias en diferencias) ([datos e indicadores](datos-e-indicadores.md)).

**Por validar:** qué encuestas tiene cada entidad, en qué formato entrega los resultados y cada cuánto.

## 5. WhatsApp para servidores (HU-18 y HU-21)

WhatsApp avisa y responde; la web entrena. El alcance completo del canal está en
[WhatsApp: asistente y avisos](whatsapp.md).

- **Permiso primero.** El servidor activa los avisos en la app. Sin permiso no llega nada.
- **El aviso es fijo:** saludo, una invitación a practicar y el enlace. `textoDeAviso` no recibe resultados, así que no puede filtrarlos (criterio 3). El esquema `AvisoPractica` descarta cualquier campo extra.
- **El asistente responde con el modelo de Azure.** Cada mensaje entrante lo contesta `packages/asistente`, que oculta datos personales y puede consultar servidores MCP. Cuando consulte el corpus, citará la fuente y la fecha; si no la encuentra, lo dirá y no inventará (regla 3).
- **Preferencia en la web:** el servidor activa o desactiva los recordatorios desde la aplicación, sin palabras clave en el chat.
- **Máximo 1 aviso al día,** en horario laboral.
- **Plantilla de utilidad aprobada por Meta,** porque el aviso sale fuera de la ventana de 24 horas.

### Catarsis por voz, consultas por audio y sentimientos agregados

Cuando un servidor envía una nota de voz por WhatsApp, Kapso entrega la transcripción en el webhook
`whatsapp.message.received` (`message.type === "audio"`, `message.kapso.transcript.text`):

1. **Sin audio guardado y con PII oculta.** Nunca se descarga ni almacena el audio. Antes de guardar
   o enrutar la transcripción, se limpia con `ocultarDatosPersonales`.
2. **Clasificación con Jev (`catarsis` vs `consulta`).** `@govtech/asistente` clasifica primero si la
   nota de voz es una consulta operativa normal (ej. cómo atender un trámite o a una persona sin
   documento) o una catarsis/desahogo emocional. Si hay señales de riesgo o violencia (regla 6),
   siempre pasa por el flujo de catarsis con tarjeta de ayuda urgente.
   - Si es **`consulta`**, responde el asistente normal (con fuentes del catálogo/MCP cuando aplica)
     y no abre flujo de consentimiento de catarsis.
   - Si es **`catarsis`**, se guarda en `catalogo.catarsis`.
3. **Consentimiento recordado por identidad/número.** La primera vez que el servidor envía una
   catarsis, WhatsApp pregunta (con botones interactivos o texto `Sí` / `No`) si autoriza usar esa
   información para medir niveles de satisfacción y acompañarlo mejor. Cuando autoriza (`sí`, `sip`,
   `autorizo` o botón `catarsis_si`), el permiso queda guardado en `catalogo.catarsis_consentimiento`
   (con precarga automática de autorizaciones previas en migración 13) para no volver a preguntárselo
   en notas de voz futuras.
4. **Análisis con Jev solo si autoriza.** Con autorización previa o recién otorgada,
   `@govtech/asistente` clasifica sentimiento (`positivo` / `neutro` / `negativo`), sensación y
   satisfacción con TypeSafe Jev (con respaldo determinista en español si no hay llave) y responde
   con orientación personalizada (o la tarjeta fija de ayuda urgente de la regla 6). Si responde que
   no, la catarsis queda estrictamente privada y fuera de las métricas.
5. **Registro completo de interacciones para indicadores (sin PII).** Todas las transcripciones de
   audio (`consulta` y `catarsis`) y conversaciones de texto por WhatsApp se persisten en
   `catalogo.interaccion_whatsapp` con datos personales ocultos, respuesta del asistente y vínculo
   al servidor y entidad (`cuidador_id`, `entidad_codigo`) para cruzar estadísticas e indicadores
   agregados sin exponer textos individuales.
6. **Relación por teléfono con el servidor y su entidad.** El número de WhatsApp se vincula al
   usuario (`catalogo.telefono_usuario`) desde `Catarsis`, el panel de avisos o el panel de
   administración, asociándolo retroactivamente tanto en `catalogo.catarsis` como en
   `catalogo.interaccion_whatsapp` con su entidad y supervisor (`catalogo.miembro_entidad`).
7. **Solo agregados para entrenadores y administradores.** El servidor puede leer y borrar sus
   propias transcripciones en `Catarsis`. Entrenadores y administradores solo ven conteos agregados
   de sentimientos y satisfacción a partir de 5 respuestas autorizadas (`MINIMO_PARA_SENTIMIENTOS`),
   nunca transcripciones ni nombres individuales (regla 1).

**Proveedor:** para la demo, el sandbox de Kapso (sus guías ya están en el repo, PR #3). Para la Alcaldía, Azure Communication Services. Queda como [decisión abierta](../gobernanza.md#decisiones-abiertas).

La parte construida (paquetes `packages/whatsapp` y `packages/asistente`, rutas, webhook firmado,
conexión con Azure Foundry y soporte MCP) está en [avisos por WhatsApp con Kapso](avisos-whatsapp.md).
Para que [HU-21](../backlog/historias.md) cite el corpus completo de Cuidadores de la Confianza
falta definir su ingesta y exponerlo como servidor MCP.

## Qué trae este PR

- Este documento, HU-08 descartada, HU-20 nueva y ajustes en la propuesta, las reglas, los indicadores, la épica y la [gobernanza](../gobernanza.md).
- `packages/domain`: `SegmentoTranscripcion`, `ResultadoEncuesta` y `CanalEncuesta`, `PreferenciaAvisos` y `AvisoPractica`, con pruebas.
- `packages/utils`: `ocultarDatosPersonales`, `fusionarSegmento` y `textoDeAviso`, con pruebas.

## Qué no trae

- Pantallas ni conexión con Azure Speech: esperan a HU-02. Los avisos de Kapso ya están construidos ([avisos-whatsapp.md](avisos-whatsapp.md)).
- El asistente de WhatsApp ([HU-21](../backlog/historias.md)): espera a definir la base consultable.
- La carga de resultados de encuestas: espera a conocer el formato de cada entidad.
- Detección de nombres propios: una expresión regular no los reconoce con seguridad. Se propone Azure Language para eso (ver [Azure y costos](azure-y-costos.md)).
- Recalcular [Azure y costos](azure-y-costos.md): aún supone 4 atenciones analizadas al mes por servidor.
