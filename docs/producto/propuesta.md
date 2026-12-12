# Propuesta elegida: copiloto de voz y texto + simulador + WhatsApp

**En una frase:** cada servidor tiene un entrenador de Cuidadores en su puesto y en su celular: el copiloto detecta en su trabajo real qué le falla, WhatsApp lo pone a practicar con un ciudadano difícil simulado, y la Alcaldía ve cómo sube cada competencia.

## El ciclo

1. **Copiloto, en el trabajo.** Tiene dos entradas:
   - **Por escrito:** el servidor pega o escribe su respuesta a una petición. Antes de enviarla, el copiloto marca qué punto no contestó, qué jerga cambiar y si dijo qué sigue. No reescribe por él: explica con el lenguaje de Cuidadores y sugiere, para que aprenda.
   - **Por voz:** con permiso del ciudadano, el servidor activa el micrófono. La IA transcribe, tapa los datos personales y borra el audio. Del texto saca el motivo, la sensación (cómo empezó y terminó la persona) y el feedback, que el servidor recibe en privado al terminar.
2. **WhatsApp + simulador, la práctica.** Lo que el copiloto detecta se vuelve práctica personal. Al día siguiente: "Ayer en 3 respuestas no dijiste qué sigue. Practiquemos 2 minutos", con una nota de voz de un ciudadano simulado (ej. doña Gloria, molesta porque le rechazaron un trámite). El servidor responde por voz o texto; el ciudadano reacciona a lo que dice; al final recibe retroalimentación por competencia.
3. **Coordinador de la entidad.** Cada semana recibe un resumen anónimo de su equipo con la competencia más floja y una mini charla de 10 minutos lista para dar. Puede asignar escenarios.
4. **Subsecretaría.** Panel con motivos frecuentes, sensaciones y avance por competencia en el Distrito, sin nombres; certificados frente a no certificados, sin esperar a 2027.

## Competencias que evalúa

Orientación a la ciudadanía, empatía, resolución de conflictos y comunicación efectiva, del Manual de Servicio a la Ciudadanía V3 ([fuente oficial](https://www.gobiernobogota.gov.co/transparencia/18-servicio-publico-normas-formularios/protocolos-atencion-2026)).

Se agrupan en los tres tipos de habilidades de Cuidadores (cruce nuestro, por validar): **técnicas** (comunicación efectiva), **socioemocionales** (empatía y resolución de conflictos) y **estratégicas** (orientación a la ciudadanía).

## Cerebro de conocimiento

Una base común con el Manual, la información de cada entidad y casos aprobados. El copiloto la cita, el simulador saca casos de ahí y quien llega nuevo no empieza de cero (ver [cerebro de conocimiento](cerebro-de-conocimiento.md)).

## Casos y ciudadanos simulados

Los 25 protocolos del capítulo III del Manual, 37 casos borde y 26 usuarios sintéticos que cambian en cada práctica (ver [casos](../casos/README.md)).

## Personas nuevas

Quien llega nuevo empieza a practicar ese mismo día, sin esperar el siguiente ciclo de entrenamiento.

## Feedback de los Cuidadores

Botón "No supe qué hacer": el servidor cuenta una situación sin proceso definido, recibe orientación inicial y el equipo de Cuidadores la convierte en respuesta y práctica para todos (ver [mecanismo de feedback](mecanismo-de-feedback.md)).

## Apoyo en situaciones estresantes

Antes: conocer y practicar lo difícil del puesto. Durante: tarjeta de ayuda inmediata. Después: una pausa y contacto con una persona, en privado (ver [apoyo situaciones estresantes](apoyo-situaciones-estresantes.md)).

## Capacitación de uso

Se aprende usándola: el primer caso es el tutorial y toma menos de 3 minutos (ver [capacitación de uso](capacitacion-de-uso.md)).

## Gamificación

Practicar como un reto corto: calmar al ciudadano, racha semanal, niveles y meta de equipo, sin ranking de personas (ver [gamificación](gamificacion.md)).

## Infraestructura

Azure (ver [Azure y costos](azure-y-costos.md)). El despliegue se documenta, como pide el reto.

## Indicadores

Uso activo mensual, cuidadores recurrentes, satisfacción laboral, mejora por competencia y cambio en la atención. Definiciones y reglas de datos en [datos e indicadores](datos-e-indicadores.md).

## Cómo responde al reto

| Frase del reto                               | Cómo la cubre                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------ |
| Practicar y reforzar en el día a día         | Copiloto en la atención escrita y hablada + práctica diaria por WhatsApp |
| Entidades siguen solas, sin el equipo de 6   | El coordinador recibe la charla semanal lista y asigna escenarios        |
| Medir si el entrenamiento mejora la atención | Puntaje por competencia en prácticas y atenciones, antes y después       |

## Principios

- **No es vigilancia:** la retroalimentación es privada para el servidor; la entidad y la Alcaldía solo ven datos agregados. El micrófono lo activa el servidor, no su jefe.
- **Viable:** no necesita acceso a sistemas del Distrito; funciona con lo que el servidor escribe, lo que practica y las atenciones que decide analizar.
- **Escala:** el entrenador está en el celular de cada uno de los 1.600 certificados.
- **Se presenta como multiplicador del equipo de 6, no como su reemplazo.**

## Riesgos y respuestas

- **"Es un corrector de texto":** mostrar que evalúa competencias de Cuidadores (orientación a la ciudadanía, empatía, resolución de conflictos, comunicación efectiva), no ortografía.
- **Micrófono y datos personales:** se graba a dos personas. Requiere permiso del ciudadano, borrar el audio y validar la parte jurídica (Ley 1581) antes de usarlo con ciudadanos reales. En el hackathon, solo atenciones actuadas.
- **Sensación:** es una estimación a partir de las palabras, no del tono de voz, y nunca califica al servidor.
- **WhatsApp en 24 horas:** probar temprano el sandbox de Twilio. Si se traba, simular la conversación en una página con cara de WhatsApp.
- **Latencia de voz:** la respuesta del ciudadano simulado debe llegar en menos de 5 segundos. Probar temprano voz a texto, IA y texto a voz.
- **Datos de demo:** todo dato que no sea real se rotula en pantalla como "datos de demostración".

## Alcance para 24 horas (borrador)

**Dentro:**

1. Copiloto web: pegar petición + respuesta → análisis por competencia con citas.
2. Simulador (página web con cara de WhatsApp), por voz o texto, sin registro, con retroalimentación. Primero doña Gloria; si alcanza, una persona con discapacidad y una persona mayor o migrante.
3. Copiloto de voz con una atención actuada de 1 minuto: transcripción, motivo, sensación y feedback.
4. Mensaje real de WhatsApp de la mañana (si el sandbox funciona).
5. Panel con contador de prácticas en vivo y avance por competencia (datos de demo rotulados).

Si el tiempo aprieta, primero va el simulador con doña Gloria.

**Fuera (al documento):** conexión a Bogotá Te Escucha, atenciones y llamadas reales, Docker/Kubernetes/Azure.
