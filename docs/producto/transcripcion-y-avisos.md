# Transcripción en vivo, calidad, encuesta al ciudadano y avisos por WhatsApp

**Estado:** propuesta, por aprobar en el PR. Cubre [HU-04](../backlog/historias.md) (voz) y [HU-18](../backlog/historias.md) (aviso por WhatsApp), [HU-08](../backlog/historias.md) (atención hablada) y propone [HU-20](../backlog/historias.md) (encuesta al ciudadano). Responde a tres ideas del equipo: grabadoras para alimentar el modelo, usar el PC que cada servidor ya tiene en su puesto y medir la atención real con encuestas de satisfacción.

## Resumen

| Idea                                        | Propuesta                                                                                                                        |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Transcripción en tiempo real en la práctica | **Sí.** El servidor ve lo que la IA entendió mientras habla                                                                      |
| Calidad (QA)                                | **Sí, del entrenador, no del servidor.** Se revisa el feedback, no a nadie                                                       |
| PC del puesto en la atención presencial     | **Solo si se aprueba; probablemente no.** Puede chocar con la política de servicio y nuestras reglas, y exige habeas data formal |
| Encuesta de satisfacción del ciudadano      | **Sí, es la señal clave** de la atención real, sin grabar a nadie                                                                |
| Grabadoras aparte para alimentar el modelo  | **No.** Graban todo, a todos y guardan el audio                                                                                  |
| WhatsApp                                    | **Sí, para servidores.** Avisa con un enlace; la práctica sigue en la web                                                        |

## 1. Transcripción en vivo en la práctica (HU-04)

Con doña Gloria no hay ciudadano real, así que no hay datos de terceros: es el lugar seguro para estrenar la voz.

1. El servidor toca el micrófono y da permiso. Si lo niega, sigue por texto (HU-04, criterio 2).
2. Mientras habla aparece el texto **parcial**, en gris. Cuando hace una pausa, el texto queda **final**, en negro.
3. Antes de enviar a la IA, el texto final pasa por `ocultarDatosPersonales`: correos, teléfonos, documentos y direcciones se cambian por `[correo]`, `[teléfono]`, `[documento]` y `[dirección]`.
4. Doña Gloria responde con voz y **subtítulos** (criterio 3).
5. El audio vive en memoria mientras se transcribe y se descarta (regla 2). No se sube ni se guarda.

**Contrato:** `SegmentoTranscripcion` en `packages/domain` y `fusionarSegmento` en `packages/utils`. Un segmento parcial se reemplaza por el siguiente con el mismo `id`; nunca se duplica.

**Proveedor:** Azure Speech en tiempo real, que no guarda audio ni texto (ver [Azure y costos](azure-y-costos.md)). El contrato no depende del proveedor.

## 2. Calidad: del entrenador, no del servidor

El resultado individual es privado (regla 1), así que la calidad no se mide mirando las prácticas de las personas.

- **Cada mejora cita una frase literal** de la transcripción (HU-03, criterio 2). Si la IA no encuentra la frase en el texto, el feedback no se muestra.
- **Banco de pruebas con usuarios sintéticos.** Los 26 usuarios de [casos/3](../casos/3-usuarios-sinteticos.md) se pasan por el evaluador cada vez que cambia un prompt o el modelo. El equipo de Cuidadores revisa una muestra y marca si el feedback es justo.
- **Indicador:** porcentaje de feedback que el equipo considera justo. Se mide con datos de demostración, nunca con prácticas reales.

## 3. El PC del puesto (HU-08): solo si se aprueba

Cada servidor que atiende en persona ya tiene un PC en su puesto. Con un micrófono, ese PC sería la entrada natural del texto hablado, sin comprar grabadoras ni instalar programas.

**Probablemente no se pueda.** Transcribir en el punto de atención puede cruzarse con la política de servicio a la ciudadanía del Distrito y con nuestras reglas 1 (el resultado es privado) y 2 (el audio no se guarda y hace falta la autorización del ciudadano). Si no se aprueba, la atención real se mide con la encuesta al ciudadano (sección 4). Si se aprueba, funciona así:

1. **Autorización de habeas data, formal y antes de todo.** Es un bloqueo: sin ella, el botón "Transcribir esta atención" no existe (ver abajo).
2. **Siempre visible.** Mientras transcribe se ve "Transcribiendo" y un botón "Parar". Si el ciudadano pide parar, se para: es su derecho a revocar la autorización.
3. **Dos voces.** Cada línea dice si habló el servidor o el ciudadano. Usa el mismo `SegmentoTranscripcion` de la práctica.
4. **Al terminar,** se ocultan los datos personales y la IA saca el motivo, la sensación estimada y el feedback. Solo los ve el servidor (HU-08, criterios 4 y 5).
5. **Nada queda.** El audio no sale de la memoria. El texto se borra al entregar el feedback, salvo que el servidor lo guarde para sí ([datos e indicadores](datos-e-indicadores.md)).
6. **Al panel llega un `EventoAtencion` sin texto:** si la atención cerró diciendo qué sigue y cuánto duró, con seudónimo. Con eso se mide el indicador "Cambio en la atención" sin mirar a nadie.

### La autorización de habeas data es un bloqueo

El ciudadano debe **aceptar formalmente** el tratamiento de sus datos antes de que se active el micrófono. Un "sí" dicho al aire no basta. Lo que pide la ley:

- **Previa, expresa e informada,** obtenida por un medio que se pueda consultar después (Ley 1581 de 2012, artículo 9; Decreto 1377 de 2013, artículo 7).
- **La voz puede ser un dato sensible** (biométrico, artículo 5). Por eso la autorización es explícita y se le informa que no está obligado a darla (artículo 6 de la ley y del decreto).
- **Se le informa** quién es el responsable, para qué se usan los datos y cuáles son sus derechos (artículo 12).
- **Se conserva la prueba** de la autorización (artículo 17, literal b; Decreto 1377, artículo 8).
- **Puede revocarla** cuando quiera (artículo 8, literal e).

**Cómo se ve en el puesto**

1. El servidor toca "Pedir autorización". La pantalla muestra el aviso completo, en letra grande, para que el ciudadano lo lea: qué se transcribe, para qué, que no se graba el audio, que el texto se borra, quién responde y cómo ejercer sus derechos.
2. **El ciudadano mismo marca "Acepto"** en la pantalla girada hacia él o en una tableta. Si el puesto no lo permite, firma el formato físico de la entidad y el servidor registra que lo firmó.
3. Si no acepta, **la atención sigue exactamente igual**, sin transcripción y sin preguntas.
4. Solo después de aceptar aparece "Transcribir esta atención".

**Por contrato:** `IniciarTranscripcion` exige una `AutorizacionTratamiento` con `aceptada: true`, la versión del aviso, el medio y la fecha. Un pedido sin autorización, o con una rechazada, no pasa la validación, así que la API no puede abrir el micrófono por error.

**Por validar con la parte jurídica (bloquea el piloto, no la demo):**

- El texto del aviso de privacidad y quién es el responsable: la entidad o la Secretaría General.
- Cómo se prueba quién autorizó sin que el entrenador guarde los datos del ciudadano. Propuesta: el entrenador guarda solo el registro (versión, medio y fecha) y la entidad lo asocia al turno en su propio sistema, como ya hace con sus formatos.

**Qué alimenta y qué no**

- **Sí:** el feedback privado del servidor, el indicador agregado y, si el servidor lo elige, un caso que comparte. Ese caso se publica sin datos personales y solo después de que el equipo de Cuidadores lo aprueba (HU-10). Ya aprobado, entra al [cerebro](cerebro-de-conocimiento.md) y se vuelve práctica para todos.
- **No:** la IA no se entrena con conversaciones reales, no se guardan grabaciones y el jefe no ve nada individual.

**Por qué no grabadoras aparte:** un aparato que graba toda la jornada graba a ciudadanos que no dieron permiso (Ley 1581 de 2012), guarda el audio (contra la regla 2) y se siente como vigilancia. El PC solo transcribe cuando el servidor lo activa, con el permiso de esa persona.

**Si no se puede transcribir** (no se aprueba, no hay micrófono, el ciudadano no autoriza o hay mucho ruido), la atención se mide con la encuesta de la sección 4 y lo difícil se cuenta después, por voz o texto, en ["No supe qué hacer"](mecanismo-de-feedback.md) (HU-12).

**Por verificar antes de un piloto**

- Cuántos puestos tienen micrófono. Donde falte, basta una diadema USB.
- Ruido de la sala y separación de las dos voces: probar con atenciones actuadas en un puesto real.
- Que las políticas de TI de cada entidad dejen usar el micrófono desde el navegador.
- Aval jurídico del aviso de privacidad y de la prueba de autorización (ver arriba). Sin ese aval no se transcribe ninguna atención real. Piloto en una sola entidad antes de ampliar.
- En el hackathon, solo una atención actuada y rotulada (HU-08, criterio 6), mostrando también la pantalla de autorización.

## 4. Encuesta de satisfacción del ciudadano: la señal clave (HU-20)

Es la forma de saber si la atención mejora sin grabar a nadie: se le pregunta al ciudadano, no se le observa.

1. Al cerrar la atención, el ciudadano escanea un código QR que muestra la app del servidor, o responde en una tableta. Toma menos de 30 segundos. Es voluntaria y anónima.
2. Tres preguntas, cada una ligada a una competencia del Manual:

| Pregunta                   | Respuesta                       | Competencia                 |
| -------------------------- | ------------------------------- | --------------------------- |
| ¿Cómo te atendimos?        | 1 a 5 caritas                   | Empatía                     |
| ¿Te quedó claro qué sigue? | Sí o No                         | Comunicación efectiva       |
| ¿Resolvieron tu necesidad? | Sí, Me dijeron a dónde ir, o No | Orientación a la ciudadanía |

3. No pide nombre, documento ni comentarios abiertos, así que no recoge datos del ciudadano. `RespuestaEncuesta` descarta cualquier campo extra.
4. La respuesta queda asociada al seudónimo del servidor que atendió, nunca a su nombre.

**Quién ve qué (regla 1)**

- **El servidor** ve su propio resumen, solo cuando tiene 5 respuestas o más, para que no se adivine quién respondió. `resumenEncuestas` no da cifras por debajo de ese mínimo.
- **El coordinador y la Alcaldía** ven totales por equipo o entidad, sin grupos de menos de 5 y sin ranking.
- **Nunca se usa para evaluar desempeño.**

**Cómo se conecta**

- Alimenta el indicador "Cambio en la atención": porcentaje de ciudadanos a quienes les quedó claro qué sigue, antes y después, certificados frente a no certificados ([datos e indicadores](datos-e-indicadores.md)).
- La competencia más baja de un equipo se vuelve práctica sugerida y tema de la charla semanal (HU-16).
- Si la entidad ya tiene su propia encuesta, se usa su resultado agregado en lugar de crear otra.

**Por validar:** que la política de servicio permita el código QR en el puesto, si ya existe una encuesta oficial que se pueda reutilizar, y el texto final de las preguntas con el equipo de Cuidadores.

## 5. WhatsApp para servidores (HU-18)

WhatsApp avisa y la web entrena, como ya se decidió en [Azure y costos](azure-y-costos.md).

- **Permiso primero.** El servidor activa los avisos en la app. Sin permiso no llega nada.
- **El mensaje es fijo:** saludo, una invitación a practicar y el enlace. `textoDeAviso` no recibe resultados, así que no puede filtrarlos (criterio 3). El esquema `AvisoPractica` descarta cualquier campo extra.
- **Baja con una palabra:** "SALIR", "BAJA", "STOP" o "no más avisos" apagan los avisos (`esPedidoDeBaja`, criterio 2).
- **Máximo 1 aviso al día,** en horario laboral.
- **Plantilla de utilidad aprobada por Meta,** porque el aviso sale fuera de la ventana de 24 horas.

**Proveedor:** para la demo, el sandbox de Kapso (sus guías ya están en el repo, PR #3). Para la Alcaldía, Azure Communication Services. Queda como [decisión abierta](../gobernanza.md#decisiones-abiertas).

## Qué trae este PR

- Este documento y dos decisiones abiertas en [gobernanza](../gobernanza.md).
- `packages/domain`: `SegmentoTranscripcion`, `AutorizacionTratamiento`, `IniciarTranscripcion`, `EventoAtencion`, `RespuestaEncuesta`, `PreferenciaAvisos` y `AvisoPractica`, con pruebas.
- `packages/utils`: `ocultarDatosPersonales`, `fusionarSegmento`, `resumenEncuestas`, `textoDeAviso` y `esPedidoDeBaja`, con pruebas.

## Qué no trae

- Pantallas ni conexión con Azure Speech o Kapso: esperan a HU-02, HU-08 y HU-20.
- Detección de nombres propios: una expresión regular no los reconoce con seguridad. Se propone Azure Language para eso (ver [Azure y costos](azure-y-costos.md)).
