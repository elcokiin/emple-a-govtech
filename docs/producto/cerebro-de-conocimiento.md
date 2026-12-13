# El cerebro de Cuidadores

**Problema:** cuando alguien se va, se lleva lo que sabe. Quien llega nuevo empieza de cero.

**Idea:** una base de conocimiento común que alimenta al copiloto, al simulador y al coordinador. La persona cambia; lo aprendido se queda.

## Qué guarda

| Tipo                  | Ejemplos                                                                   | Quién lo aprueba                                             |
| --------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------ |
| **Oficial**           | Manual V3, protocolos, criterios de lenguaje claro, sesiones de Cuidadores | Ya es oficial; se guarda con versión y fecha                 |
| **De la entidad**     | Requisitos de sus trámites, rutas, preguntas frecuentes                    | Coordinador                                                  |
| **De la experiencia** | "Esto me funcionó con un trámite rechazado dos veces"                      | El servidor lo comparte y el equipo de Cuidadores lo aprueba |

## Cómo lo usa cada parte

- **Copiloto:** responde y sugiere citando la fuente. Si no encuentra respaldo, lo dice.
- **Asistente en WhatsApp:** responde las mismas consultas, con la misma fuente y fecha, cuando el servidor pregunta desde el celular ([WhatsApp](whatsapp.md)).
- **Simulador:** convierte los casos aprobados en nuevos personajes.
- **Persona nueva:** recibe una ruta de ingreso con los casos más frecuentes de su puesto, desde el primer día.
- **Coordinador:** ve qué preguntas no tienen respuesta, para completar el cerebro.

## Reglas

- Ninguna atención entra sola. Solo entra lo que el servidor decide compartir, sin datos personales y con aprobación humana.
- Cada respuesta muestra fuente y fecha, también en WhatsApp.
- Lo vencido se retira: un requisito viejo hace más daño que no tener respuesta.
- El contenido se organiza por los principios del servicio y por las competencias de Cuidadores, para que todas las partes respondan con el mismo marco.

## Lo que falta para conectar WhatsApp

El corpus completo no vive en este repositorio. `../govtech-docs` reúne el Manual V3 completo, el
diagnóstico 2025, el plan de cualificación 2026, las encuestas de satisfacción, el programa Cuidadores
de la Confianza, CONPES 42 y el tablero de seguimiento.

Para que el asistente lo consulte falta definir la ingesta, la actualización y la consulta. Ese
hueco se documenta una sola vez en [WhatsApp](whatsapp.md#hueco-datos-de-cuidadores-de-la-confianza),
junto con las [decisiones abiertas](../gobernanza.md#decisiones-abiertas). Mientras no exista esa
base, el asistente solo puede usar el conocimiento ya cargado.

## Indicadores

- Días hasta que una persona nueva completa sus primeros casos con buen resultado.
- Porcentaje de consultas respondidas con fuente.
- Casos compartidos y aprobados al mes.

## Para el hackathon

- Cargar la sección de competencias y la de lenguaje claro del Manual, y mostrar el feedback con su cita.
- Guardarlo en el mismo PostgreSQL. Con tan poco texto no hace falta un servicio de búsqueda aparte.
- Construirlo desde cero: las reglas no permiten traer código hecho antes.
