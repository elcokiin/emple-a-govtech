# Historias de usuario

Pertenecen a la [épica](epica.md). Prioridades y tamaños son una propuesta del equipo.

**Prioridad para la entrega:** Debe (sin esto no hay prototipo), Debería (si lo anterior funciona), Podría (si sobra tiempo), Después (se documenta, no se construye).  
**Tamaño relativo:** S, M, L.  
**Estado:** todas pendientes.

## Resumen

| ID    | Historia                                | Bloque                   | Prioridad  | Tamaño |
| ----- | --------------------------------------- | ------------------------ | ---------- | ------ |
| HU-01 | Primera práctica guiada                 | A. Practicar             | Debe       | S      |
| HU-02 | Conversar con doña Gloria por texto     | A. Practicar             | Debe       | L      |
| HU-03 | Feedback por competencia con cita       | A. Practicar             | Debe       | M      |
| HU-04 | Practicar por voz                       | A. Practicar             | Debería    | L      |
| HU-05 | Elegir personaje e intensidad           | A. Practicar             | Podría     | M      |
| HU-06 | Racha semanal y niveles                 | A. Practicar             | Podría     | S      |
| HU-07 | Revisar una respuesta escrita           | B. Copiloto              | Debería    | M      |
| HU-08 | Analizar una atención hablada           | B. Copiloto              | Descartada | —      |
| HU-09 | Consultar con fuente                    | C. Cerebro               | Podría     | M      |
| HU-10 | Compartir y aprobar un caso             | C. Cerebro               | Después    | M      |
| HU-11 | Ruta para quien llega nuevo             | C. Cerebro               | Después    | M      |
| HU-12 | Reportar "No supe qué hacer"            | D. Situaciones difíciles | Debería    | M      |
| HU-13 | Responder los reportes                  | D. Situaciones difíciles | Después    | L      |
| HU-14 | Necesito ayuda ahora                    | D. Situaciones difíciles | Debería    | S      |
| HU-15 | ¿Cómo quedaste?                         | D. Situaciones difíciles | Podría     | S      |
| HU-16 | Resumen y charla semanal                | E. Acompañar y medir     | Después    | M      |
| HU-17 | Panel de avance                         | E. Acompañar y medir     | Debería    | M      |
| HU-18 | Aviso por WhatsApp                      | E. Acompañar y medir     | Podría     | M      |
| HU-19 | Control de mis datos                    | F. Privacidad            | Debe       | M      |
| HU-20 | Medir con las encuestas de satisfacción | E. Acompañar y medir     | Debería    | M      |
| HU-21 | Consultar por WhatsApp con fuente       | E. Acompañar y medir     | Debería    | M      |

## Orden sugerido de construcción

HU-02 → HU-03 → HU-01 → HU-19 → HU-17 → HU-14 → HU-12 → HU-07 → HU-04. Las demás, solo si sobra tiempo.

## Terminada significa

- Cumple sus criterios en un celular y en un computador ajenos.
- Funciona sin explicación.
- Se puede usar con teclado y tiene buen contraste.
- No muestra datos personales; lo inventado dice "datos de demostración".

## Bloque A. Practicar

### HU-01 · Primera práctica guiada

**Prioridad:** Debe · **Tamaño:** S · **Diseño:** [capacitación de uso](../producto/capacitacion-de-uso.md)

Como **servidor**, quiero empezar a practicar desde un enlace, para aprender a usar la herramienta sin un curso.

**Criterios de aceptación**

1. Dado que abro el enlace, cuando carga, entonces veo una acción principal y no me pide registro ni instalación.
2. Dado que es mi primera vez, cuando empiezo, entonces leo "Solo tú ves tu resultado" y tengo una pista visible.
3. Dado que termino, cuando veo el cierre, entonces me invita a repetir o probar otro caso.

### HU-02 · Conversar con doña Gloria por texto

**Prioridad:** Debe · **Tamaño:** L · **Diseño:** [propuesta](../producto/propuesta.md) y [el "no" bien explicado](../producto/el-no-bien-explicado.md)

Como **servidor**, quiero responderle a una ciudadana molesta que reacciona a lo que digo, para practicar antes de vivirlo en la ventanilla.

**Criterios de aceptación**

1. Dado que reconozco su molestia y explico qué sigue, cuando respondo, entonces su ánimo mejora.
2. Dado que la ignoro o uso jerga, cuando respondo, entonces su ánimo empeora.
3. Dado que envío un mensaje, cuando la IA responde, entonces tarda menos de 5 segundos.
4. Dado que la IA falla, cuando envío un mensaje, entonces veo un aviso claro y no pierdo lo escrito.
5. Dado que intento sacarla del papel, cuando responde, entonces sigue siendo doña Gloria.
6. Dado que repito la práctica, cuando empieza otra vez, entonces cambia al menos el giro, el ánimo o la resolución ([U26](../casos/3-usuarios-sinteticos.md)).

### HU-03 · Feedback por competencia con cita

**Prioridad:** Debe · **Tamaño:** M · **Diseño:** [datos e indicadores](../producto/datos-e-indicadores.md)

Como **servidor**, quiero saber qué hice bien y qué mejorar, para hacerlo mejor la próxima vez.

**Criterios de aceptación**

1. Dado que termino, cuando veo el resultado, entonces aparece una fortaleza, una mejora y una frase sugerida.
2. Dado que recibo una mejora, cuando la leo, entonces cita lo que escribí y la sección del Manual.
3. Dado que no hay información suficiente sobre una competencia, cuando veo el resultado, entonces dice "sin evidencia" y no inventa un puntaje.
4. Dado que la respuesta al trámite era "no", cuando la explico con respeto y digo por qué, entonces cuenta como logro aunque el trámite no proceda.
5. Dado que se evalúa la conversación, cuando se genera el feedback, entonces usa los [seis comportamientos](../producto/criterios-de-feedback.md).

### HU-04 · Practicar por voz

**Prioridad:** Debería · **Tamaño:** L · **Diseño:** [transcripción y encuestas](../producto/transcripcion-y-avisos.md), [Azure y costos](../producto/azure-y-costos.md)

Como **servidor**, quiero hablarle a doña Gloria y escucharla, para practicar como en una atención real.

**Criterios de aceptación**

1. Dado que doy permiso al micrófono, cuando hablo, entonces veo la transcripción antes o al recibir la respuesta.
2. Dado que niego el permiso, cuando practico, entonces puedo seguir por texto.
3. Dado que doña Gloria habla, cuando suena el audio, entonces hay subtítulos.
4. Dado que termina la transcripción, cuando se procesa, entonces el audio no queda guardado.
5. Dado que silencio el micrófono a mitad de frase, cuando lo vuelvo a activar, entonces lo que ya dije sigue en pantalla y se envía junto con lo que diga después.
6. Dado que termino de hablar, cuando se envía mi turno, entonces la voz de doña Gloria empieza a sonar en menos de 2 segundos, sin contar la pausa que marca el fin del turno ([tiempo de respuesta](../producto/transcripcion-y-avisos.md#tiempo-de-respuesta-de-la-voz)).

### HU-05 · Elegir personaje e intensidad

**Prioridad:** Podría · **Tamaño:** M · **Diseño:** [apoyo situaciones estresantes](../producto/apoyo-situaciones-estresantes.md)

Como **servidor**, quiero escoger el caso y qué tan difícil es, para avanzar a mi ritmo.

**Criterios de aceptación**

1. Dado que resuelvo un caso, cuando termino, entonces se abre otro personaje.
2. Dado que elijo una intensidad, cuando converso, entonces el personaje empieza en ese nivel.
3. Dado que me siento incómodo, cuando toco "Parar", entonces termina sin penalización.
4. Dado que el caso es de violencia, emergencia o fallecimiento, cuando lo abro, entonces es un ejercicio de decisión y la IA no actúa ([casos](../casos/README.md)).

### HU-06 · Racha semanal y niveles

**Prioridad:** Podría · **Tamaño:** S · **Diseño:** [gamificación](../producto/gamificacion.md)

Como **servidor**, quiero ver mi avance como un reto, para mantener el hábito.

**Criterios de aceptación**

1. Dado que hago 3 prácticas en una semana, cuando termino la tercera, entonces sumo una semana a mi racha.
2. Dado que veo mi avance, cuando lo abro, entonces no aparece ninguna comparación con otras personas.

## Bloque B. Copiloto

### HU-07 · Revisar una respuesta escrita

**Prioridad:** Debería · **Tamaño:** M · **Diseño:** [propuesta](../producto/propuesta.md)

Como **servidor**, quiero revisar mi respuesta antes de enviarla, para que la persona entienda qué pasa y qué sigue.

**Criterios de aceptación**

1. Dado que pego la petición y mi respuesta, cuando la reviso, entonces veo qué no contesté, qué jerga cambiar y si dije qué sigue.
2. Dado que recibo sugerencias, cuando las leo, entonces explican el porqué y no reemplazan mi texto.
3. Dado que el texto trae datos personales, cuando lo envío, entonces se ocultan antes del análisis.

### HU-08 · Analizar una atención hablada

**Prioridad:** Descartada · **Diseño:** [transcripción y encuestas](../producto/transcripcion-y-avisos.md)

La atención real no se graba ni se transcribe: cruza con la política de servicio a la ciudadanía, con las reglas 1 y 2 y exigiría la autorización de habeas data en cada atención. La atención real se mide con las encuestas de satisfacción (HU-20) y lo difícil se cuenta en "No supe qué hacer" (HU-12).

## Bloque C. Cerebro

### HU-09 · Consultar con fuente

**Prioridad:** Podría · **Tamaño:** M · **Diseño:** [cerebro de conocimiento](../producto/cerebro-de-conocimiento.md)

Como **servidor**, quiero preguntar cómo actuar y recibir una respuesta con fuente, para orientar sin adivinar.

**Criterios de aceptación**

1. Dado que existe contenido aprobado, cuando pregunto, entonces la respuesta muestra fuente y fecha.
2. Dado que no existe, cuando pregunto, entonces dice que no encontró y a quién acudir.

### HU-10 · Compartir y aprobar un caso

**Prioridad:** Después · **Tamaño:** M · **Diseño:** [cerebro de conocimiento](../producto/cerebro-de-conocimiento.md)

Como **servidor**, quiero compartir lo que me funcionó, para que le sirva a otra persona cuando yo no esté.

**Criterios de aceptación**

1. Dado que comparto un caso, cuando lo envío, entonces no se publica hasta que alguien autorizado lo aprueba.
2. Dado que el caso trae datos personales, cuando se procesa, entonces se ocultan y quien aprueba lo verifica.
3. Dado que se aprueba, cuando entra al cerebro, entonces puede volverse práctica.

### HU-11 · Ruta para quien llega nuevo

**Prioridad:** Después · **Tamaño:** M

Como **servidor nuevo**, quiero una ruta corta según mi puesto, para estar preparado sin esperar el siguiente ciclo.

**Criterios de aceptación**

1. Dado que ingreso en cualquier mes, cuando entro por primera vez, entonces puedo practicar ese mismo día.
2. Dado que termino el caso inicial, cuando veo mi ruta, entonces tengo 3 prácticas del ciclo 1 para la primera semana.
3. Dado que completo prácticas, cuando veo mi avance, entonces queda claro que no reemplazan las 3 sesiones de la certificación.

## Bloque D. Situaciones difíciles

### HU-12 · Reportar "No supe qué hacer"

**Prioridad:** Debería · **Tamaño:** M · **Diseño:** [mecanismo de feedback](../producto/mecanismo-de-feedback.md)

Como **servidor**, quiero contar una situación sin proceso definido, para recibir orientación y ayudar a resolver el vacío.

**Criterios de aceptación**

1. Dado que cuento qué pasó, cuando envío, entonces recibo orientación con fuente o el aviso de que no hay un proceso definido.
2. Dado que envié un reporte, cuando vuelvo, entonces veo su estado.
3. Dado que no quiero identificarme, cuando envío, entonces recibo un código para consultarlo.
4. Dado que hay peligro, cuando abro el formulario, entonces veo primero cómo pedir ayuda urgente.
5. Dado que el problema es el trámite y no la falta de un proceso, cuando reporto, entonces puedo marcar "El trámite está mal diseñado" y decir qué lo complica.

### HU-13 · Responder los reportes

**Prioridad:** Después · **Tamaño:** L · **Diseño:** [mecanismo de feedback](../producto/mecanismo-de-feedback.md)

Como **integrante del equipo de Cuidadores**, quiero ver los reportes agrupados y responderlos, para cerrar los vacíos que más se repiten.

**Criterios de aceptación**

1. Dado que hay reportes parecidos, cuando abro la bandeja, entonces los veo agrupados por tema y urgencia.
2. Dado que respondo, cuando guardo, entonces quien reportó recibe el aviso.
3. Dado que propongo un proceso nuevo, cuando lo guardo, entonces necesita aprobación humana para publicarse.

### HU-14 · Necesito ayuda ahora

**Prioridad:** Debería · **Tamaño:** S · **Diseño:** [apoyo situaciones estresantes](../producto/apoyo-situaciones-estresantes.md)

Como **servidor**, quiero una guía inmediata en un momento difícil, para ponerme a salvo y saber a quién llamar.

**Criterios de aceptación**

1. Dado que toco el botón, cuando abre la tarjeta, entonces veo seguridad, una frase para bajar la tensión y contactos.
2. Dado que la IA no responde, cuando toco el botón, entonces la tarjeta abre igual.
3. Dado que leo la tarjeta, cuando la reviso, entonces su texto es fijo y aprobado, o dice "demostración".

### HU-15 · ¿Cómo quedaste?

**Prioridad:** Podría · **Tamaño:** S · **Diseño:** [apoyo situaciones estresantes](../producto/apoyo-situaciones-estresantes.md)

Como **servidor**, quiero hacer una pausa después de algo difícil, para recuperarme y pedir apoyo si lo necesito.

**Criterios de aceptación**

1. Dado que respondo "cargado", cuando continúo, entonces puedo hacer una pausa de 2 minutos.
2. Dado que pido hablar con alguien, cuando confirmo, entonces veo el contacto de apoyo; no se avisa a nadie sin mi permiso.
3. Dado que respondo, cuando se guarda, entonces no llega a mi jefe ni suma puntos.

## Bloque E. Acompañar y medir

### HU-16 · Resumen y charla semanal

**Prioridad:** Después · **Tamaño:** M · **Diseño:** [propuesta](../producto/propuesta.md)

Como **coordinador**, quiero un resumen anónimo y una charla de 10 minutos, para reforzar a mi equipo sin preparar material.

**Criterios de aceptación**

1. Dado que termina la semana, cuando abro el resumen, entonces veo la competencia por reforzar y una charla lista.
2. Dado que hay menos de 5 personas, cuando abro el resumen, entonces no se muestran resultados del grupo.
3. Dado que asigno una práctica, cuando confirmo, entonces llega a todo el equipo sin mostrarme quién falló.

### HU-17 · Panel de avance

**Prioridad:** Debería · **Tamaño:** M · **Diseño:** [datos e indicadores](../producto/datos-e-indicadores.md)

Como **Alcaldía**, quiero ver uso y avance por competencia, para saber si el entrenamiento mejora la atención.

**Criterios de aceptación**

1. Dado que alguien termina una práctica, cuando abro el panel, entonces el contador aumenta.
2. Dado que veo el panel, cuando lo reviso, entonces no hay nombres ni grupos de menos de 5 personas.
3. Dado que hay datos inventados, cuando se muestran, entonces dicen "datos de demostración".

### HU-18 · Aviso por WhatsApp

**Prioridad:** Podría · **Tamaño:** M · **Diseño:** [WhatsApp: asistente y avisos](../producto/whatsapp.md), [transcripción y encuestas](../producto/transcripcion-y-avisos.md), [Azure y costos](../producto/azure-y-costos.md)

Como **servidor**, quiero recibir un aviso con enlace a mi práctica, para acordarme sin instalar otra aplicación.

**Criterios de aceptación**

1. Dado que acepté recibir avisos, cuando toca practicar, entonces llega un mensaje con enlace.
2. Dado que no quiero más avisos, cuando lo indico, entonces dejan de llegar.
3. Dado que se envía el mensaje, cuando lo leo, entonces no incluye resultados ni detalles de mi atención.

### HU-20 · Medir con las encuestas de satisfacción

**Prioridad:** Debería · **Tamaño:** M · **Diseño:** [transcripción y encuestas](../producto/transcripcion-y-avisos.md)

Como **Alcaldía**, quiero ver los resultados de las encuestas de satisfacción que ya hacen las entidades junto al avance del entrenamiento, para saber si la atención mejora sin grabar a nadie.

**Criterios de aceptación**

1. Dado que una entidad entrega sus resultados del mes, cuando se cargan, entonces solo entran cifras agregadas por punto, canal y mes (trato bajo y solicitud resuelta), sin respuestas individuales, datos del ciudadano ni del servidor.
2. Dado que un resultado tiene menos de 10 respuestas, cuando se carga, entonces se rechaza.
3. Dado que veo el panel, cuando comparo, entonces veo la satisfacción antes y después, sin nombres de servidores ni ranking.
4. Dado que la encuesta trae respuestas abiertas o quejas sobre un funcionario, cuando la entidad entrega resultados, entonces no entran al entrenador: siguen con Talento Humano y Control Interno.
5. Dado que hay datos inventados, cuando se muestran, entonces dicen "datos de demostración".

### HU-21 · Consultar por WhatsApp con fuente

**Prioridad:** Debería · **Tamaño:** M · **Diseño:** [WhatsApp: asistente y avisos](../producto/whatsapp.md), [cerebro de conocimiento](../producto/cerebro-de-conocimiento.md)

Como **servidor**, quiero preguntar por WhatsApp cómo actuar o qué dice el Manual, para resolver una duda en mi puesto sin buscar en varios documentos.

**Criterios de aceptación**

1. Dado que pregunto por un trámite, un protocolo o un principio, cuando el asistente responde, entonces cita la fuente y la fecha.
2. Dado que no hay fuente cargada, cuando pregunto, entonces lo dice y me da a quién acudir; no inventa el procedimiento.
3. Dado que mi pregunta trae datos de un ciudadano, cuando la envío, entonces el asistente avisa que no comparta datos reales y los oculta antes de guardar.
4. Dado que pido la baja, cuando la envío, entonces dejan de llegar avisos y puedo seguir consultando si quiero.
5. Dado que hay historial de la conversación, cuando lo reviso, entonces solo lo veo yo y puedo pedir que se borre.

## Bloque F. Privacidad

### HU-19 · Control de mis datos

**Prioridad:** Debe · **Tamaño:** M · **Diseño:** [datos e indicadores](../producto/datos-e-indicadores.md)

Como **servidor**, quiero que mi resultado sea solo mío y poder borrarlo, para practicar con confianza.

**Criterios de aceptación**

1. Dado que tengo resultados, cuando el coordinador o la Alcaldía usan sus vistas, entonces no pueden ver los míos.
2. Dado que toco "Borrar mis datos", cuando confirmo, entonces mi progreso se elimina.
3. Dado que se guardan eventos para el panel, cuando se registran, entonces no incluyen mi nombre ni el texto de la conversación.
