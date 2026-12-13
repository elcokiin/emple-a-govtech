# Ruta de aprendizaje

Cada servidor ve su ruta sugerida como un **mapa**: avanza por paradas, alcanza hitos, gana
**insignias** y lleva sus **días de racha**. En **Catarsis** dice cómo se ha sentido, qué mejoraría
de los cursos y una situación retadora que vivió. Es la base de Mi Ruta (E03) en el
[alcance del catálogo](Alcance_Catalogo_MiRuta_RetoDiario.md).

**Dónde:** en el menú de quien entra como **servidor** (`?vista=ruta`, `insignias`, `catarsis`). El
entrenador y el administrador leen Catarsis en `?vista=catarsis-equipo`. **Estado:** construido con
las cuentas de prueba del inicio de sesión; faltan las rutas diseñadas por el equipo.

## El mapa

- **Tres niveles**, uno por ciclo del cronograma 2026: Sensibilización, Uso práctico y
  Profundización. Cada nivel tiene una **parada por tema** de la matriz (8).
- Una parada se completa con **3 actividades** del tema en ese ciclo, o con menos si el tema tiene
  menos contenido publicado. Cuentan el contenido terminado, los microcursos y la asistencia a
  sesiones. Una sesión suma a la primera parada de su tema que no esté completa.
- **Siguiente paso:** la primera parada empezada y sin terminar; si no hay, la primera pendiente con
  contenido, en orden de ciclo y de la matriz. Las paradas sin contenido se muestran con candado
  ("todavía sin contenido") y no se sugieren.
- Cada nivel termina en un **hito** con su insignia "Ciclo N completo".
- La ruta es **automática**. El contrato (`origen: "matriz"`) deja lugar a rutas que diseñe el
  equipo EHS más adelante.

## Días de racha

- Cuenta días seguidos con práctica: un avance en un contenido, un contenido terminado o una sesión
  a la que asistió. Los días se cuentan en hora de Bogotá.
- **Sábados, domingos y festivos de Colombia no la cortan.** Los festivos de 2026 y 2027 están
  calculados con la Ley 51 de 1983; falta validarlos con el calendario oficial.
- **2 comodines al mes:** si un día laboral no hubo práctica, se cubre solo con un comodín. Solo se
  gastan comodines entre dos días con práctica.
- Hoy no corta la racha mientras el día no termine. Se guarda la **mejor racha**.

## Insignias

Doce insignias: Primer paso, Explorador (3 temas), Habilidad técnica, socioemocional y estratégica
(una parada completa del eje), Presente (asistir a una sesión), Microcurso terminado, Ciclo 1, 2 y
3 completo, y 5 y 15 días de racha.

- Se guardan la primera vez que se alcanzan, con su fecha, y **no se pierden**.
- Al ganarla se emite `InsigniaObtenida` (para gamificación, E07) y la pantalla la celebra una vez.
- **Sin rankings:** nadie más ve las insignias ni el avance (reglas de [gamificación](gamificacion.md)).

## Catarsis

| Pregunta                       | Qué se guarda                                                                              | Qué ve el equipo EHS                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| ¿Cómo te has sentido?          | Bien, regular, cargado o "necesito hablar con alguien", sobre qué y un comentario opcional | Solo totales, y solo desde 5 respuestas. Nunca el comentario |
| ¿Qué mejorarías de los cursos? | La idea                                                                                    | El texto, sin identidad                                      |
| Una situación retadora         | Qué pasó, cómo la gestionó, tema opcional y si autoriza usarla                             | El texto, sin identidad, con la autorización                 |

- Antes de guardar se **ocultan correos, números largos (cédulas, teléfonos) y direcciones**. Los
  nombres no se detectan: el formulario pide no escribirlos.
- Se guarda el identificador del servidor solo para que vea "Mis registros de catarsis". Las vistas del
  equipo nunca lo devuelven.
- "Necesito hablar con alguien" muestra una **tarjeta fija de apoyo** (regla 6): seguridad y 123,
  respiración del Manual, relevo y bienestar o ARL.
- Una situación solo puede volverse caso o práctica si el servidor lo autoriza, y siempre sin datos
  de nadie.

## Dónde está en el código

| Parte                                            | Archivo                                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Contrato y reglas puras (mapa, racha, insignias) | [`ruta.ts`](../../packages/domain/src/catalogo/ruta.ts)                                          |
| Contrato de Catarsis y ocultación de datos       | [`catarsis.ts`](../../packages/domain/src/catalogo/catarsis.ts)                                  |
| Tablas `insignia_obtenida` y `catarsis_entrada`  | [`0012_catarsis_entradas.ts`](../../packages/catalogo/src/migraciones/0012_catarsis_entradas.ts) |
| Servicio                                         | [`packages/catalogo/src/ruta.ts`](../../packages/catalogo/src/ruta.ts)                           |
| Pantallas del cuidador                           | [`apps/web/src/ruta/`](../../apps/web/src/ruta/)                                                 |
| Catarsis en la consola                           | [`catarsis-consola.tsx`](../../apps/web/src/catalogo/catarsis-consola.tsx)                       |

En `bun run dev` la cuenta `servidor@bogota.gov.co` trae 7 días de racha (con un comodín), dos
paradas del ciclo 1 completas y sus insignias, y Catarsis trae entradas de demostración de otras
personas.

## Pendiente

- Rutas diseñadas por el equipo EHS en la consola, asignadas por rol o canal.
- Que las tarjetas y protocolos se puedan completar desde la app (Reto Diario, simulador): hoy solo
  el material, los microcursos y las sesiones mueven la ruta desde la pantalla.
- "Borrar mis datos" para Catarsis y retención de los textos (por validar con la parte jurídica).
- Validar los festivos con el calendario oficial.
