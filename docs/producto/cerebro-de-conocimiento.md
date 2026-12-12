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
- **Simulador:** convierte los casos aprobados en nuevos personajes.
- **Persona nueva:** recibe una ruta de ingreso con los casos más frecuentes de su puesto, desde el primer día.
- **Coordinador:** ve qué preguntas no tienen respuesta, para completar el cerebro.

## Reglas

- Ninguna atención entra sola. Solo entra lo que el servidor decide compartir, sin datos personales y con aprobación humana.
- Cada respuesta muestra fuente y fecha.
- Lo vencido se retira: un requisito viejo hace más daño que no tener respuesta.

## Indicadores

- Días hasta que una persona nueva completa sus primeros casos con buen resultado.
- Porcentaje de consultas respondidas con fuente.
- Casos compartidos y aprobados al mes.

## Para el hackathon

- Cargar la sección de competencias y la de lenguaje claro del Manual, y mostrar el feedback con su cita.
- Guardarlo en el mismo PostgreSQL. Con tan poco texto no hace falta un servicio de búsqueda aparte.
- Construirlo desde cero: las reglas no permiten traer código hecho antes.
