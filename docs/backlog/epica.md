# Épica: Entrenador de Cuidadores

**Como** Alcaldía de Bogotá, **queremos** que cada servidor practique en su puesto las situaciones que enfrenta, **para que** lo aprendido en Cuidadores llegue a la atención y no se pierda cuando la gente cambia.

## Problema

Cuidadores llega a miles de servidores, pero después no hay refuerzo ni dónde practicar. La rotación corta la continuidad y lo que más cuesta son las situaciones difíciles.

## Personas

| Persona                  | Qué necesita                                    |
| ------------------------ | ----------------------------------------------- |
| **Servidor**             | Practicar en poco tiempo, sin sentirse vigilado |
| **Servidor nuevo**       | Prepararse desde el primer día                  |
| **Coordinador**          | Reforzar a su equipo sin preparar material      |
| **Equipo de Cuidadores** | Multiplicar su alcance y conocer los vacíos     |
| **Alcaldía**             | Saber si el entrenamiento mejora la atención    |

## Bloques

| Bloque                   | Historias                |
| ------------------------ | ------------------------ |
| A. Practicar             | HU-01 a HU-06            |
| B. Copiloto              | HU-07 (HU-08 descartada) |
| C. Cerebro               | HU-09 a HU-11            |
| D. Situaciones difíciles | HU-12 a HU-15            |
| E. Acompañar y medir     | HU-16 a HU-18 y HU-21    |
| F. Privacidad            | HU-19                    |

## La épica está cumplida cuando

- Una persona nueva completa su primera práctica sin ayuda, en menos de 3 minutos.
- El feedback cita el Manual y solo lo ve el servidor.
- Los 25 protocolos del Manual tienen al menos un caso para practicar ([casos](../casos/README.md)).
- Una situación sin proceso puede reportarse, responderse y volverse práctica.
- El servidor puede preguntar por WhatsApp y recibir una respuesta con fuente o una derivación a una persona.
- La Alcaldía ve el avance por competencia sin nombres.

Se mide con los indicadores de [datos e indicadores](../producto/datos-e-indicadores.md).

## Fuera de esta épica

Conexión a Bogotá Te Escucha, llamadas de la Línea 195, evaluación de desempeño y certificación automática.

## Dependencias

- Resultados de las encuestas de satisfacción de cada entidad: condicionan HU-20.
- Canal de apoyo psicosocial por entidad: bloquea el contacto en HU-15.
- Persona que aprueba protocolos: bloquea HU-10 y HU-13.
- Suscripción de Azure compatible: condiciona el despliegue (ver [Azure y costos](../producto/azure-y-costos.md)).
