# Gobernanza

Cómo decidimos, quién aprueba y qué no se negocia. **Vigente desde el 12 de diciembre de 2026 (PR #4).**

## Quién decide

| Tema                                      | Decide               | Consulta a |
| ----------------------------------------- | -------------------- | ---------- |
| Producto, casos, textos y video           | Justine              | Diego      |
| Arquitectura, infraestructura y seguridad | Diego                | Justine    |
| Alcance, privacidad y entrega             | Las dos personas     | —          |
| Contenido oficial y protocolos nuevos     | Equipo de Cuidadores | —          |

Si no hay acuerdo en 10 minutos, se elige la opción más simple que cumpla la historia y se anota.

**Los agentes de IA proponen y ejecutan; no deciden ni aprueban.** Quien encarga el trabajo responde por el resultado.

## Dónde vive la verdad

| Pregunta                             | Manda                                                       |
| ------------------------------------ | ----------------------------------------------------------- |
| Qué se construye y cuándo está listo | [backlog/historias.md](backlog/historias.md)                |
| Qué hacer con un ciudadano           | Manual V3, resumido en [casos](casos/1-casos-del-manual.md) |
| De dónde sale un dato                | [producto/fuentes.md](producto/fuentes.md)                  |
| Cómo se escribe el código            | [conventions.md](conventions.md)                            |
| Por qué se eligió una tecnología     | [adr/](adr/0001-stack.md)                                   |
| Dónde vamos y qué cambió             | [ESTADO.md](ESTADO.md)                                      |
| Cómo trabajar con agentes            | [trabajo-con-agentes.md](trabajo-con-agentes.md)            |

Si dos documentos se contradicen, se avisa y se corrige en el mismo pull request.

## Cómo cambia algo

1. Una historia, una rama, un pull request. Nombres: `feat/hu-02-dona-gloria`, `fix/...`, `docs/...`.
2. Nada directo a `main`.
3. `bun run check` pasa. Si cambia la interfaz, también se prueba en el navegador.
4. Revisa la otra persona. Si tarda más de 30 minutos y el cambio no toca seguridad, datos, contrato ni infraestructura, puede integrarlo quien lo hizo.
5. `main` siempre debe poder mostrarse.

**Alcance:** si entra una historia, sale otra del mismo tamaño. Propuesta: no agregar funciones desde el 13 de diciembre a las 9:00 AM; la entrega es a la 1:00 PM.

## Notas de estado

**Obligatorio para toda persona y todo agente que trabaje en el repositorio.** El estado vive en [ESTADO.md](ESTADO.md).

1. **Al empezar:** trae lo último de `main` y lee el estado.
2. **Al terminar o pausar:** actualiza la fecha, qué sigue y los bloqueos, y agrega una línea en Novedades. Va en el mismo pull request que el cambio.
3. **Corrige lo viejo:** el estado describe el presente. Lo resuelto se quita; queda en Novedades.
4. **Di qué tan seguro es:** separa hecho, probado y sin probar.
5. **Si hay conflicto al integrar**, se conservan las novedades de ambos lados.
6. **Es público:** sin llaves, datos personales ni información interna.

Un pull request sin su nota de estado no está terminado.

## Lo que no se negocia

- **Repositorio público:** sin llaves, datos personales, documentos internos ni fuentes que no sean públicas.
- **Llaves:** solo en variables secretas del servidor. Nunca en el navegador, el chat ni un commit. Si se filtra una, se anula de inmediato; borrar el commit no basta.
- **Gasto de IA:** con tope en la cuenta y límite de uso, porque el enlace es público.
- **Resultado individual:** solo lo ve el servidor.
- **Datos no reales:** dicen "datos de demostración".

## Gobernanza de la IA del producto

| Qué                                       | Regla                                                                                                                                                |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Personajes**                            | Se editan en `casos/usuarios.json`. El ánimo depende de la situación, nunca del grupo poblacional                                                    |
| **Instrucciones de la IA**                | Viven en el repositorio y cambian por pull request, como el código                                                                                   |
| **Antes de cambiarlas**                   | Se repiten las mismas conversaciones de prueba: una respuesta buena, una fría, una con jerga, un "no" bien explicado y los casos borde `E32` a `E37` |
| **Feedback**                              | Cita lo que escribió el servidor y el Manual. Sin evidencia, lo dice                                                                                 |
| **Casos graves**                          | Son decisiones con texto fijo; la IA no actúa                                                                                                        |
| **Contenido nuevo**                       | Lo aprueba una persona antes de publicarse                                                                                                           |
| **Antes de usarlo con servidores reales** | Revisión jurídica, del equipo de Cuidadores y de personas de los grupos representados                                                                |

## Normas que aplican

Lo que pide cada norma sale de [fuentes oficiales](producto/fuentes.md#fuentes-oficiales). Cómo la aplicamos es propuesta nuestra: **falta la validación jurídica.**

| Norma                                | Qué pide                                                                                                 | Cómo la aplicamos                                                                                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **MIPG, versión 7** (agosto de 2026) | Capacitar en servicio y lenguaje claro, tener protocolos, compartir buenas prácticas y hacer seguimiento | Práctica con feedback que cita el Manual, "No supe qué hacer" y panel de avance                     |
| **Ley 1581 de 2012**                 | Permiso previo e informado, uso solo para lo informado, y consulta, corrección y borrado                 | Aviso antes de guardar datos, audio que no se guarda, texto temporal y "Borrar mis datos" (`HU-19`) |
| **CONPES D.C. 42** (2026-2035)       | Medir habilidades técnicas y socioemocionales, con resultados validados por el equipo formador           | El feedback separa las dos. La IA propone; una persona valida lo que cuente para certificar         |

1. **Antes de guardar un dato de una persona**, se le dice qué se guarda, para qué, quién responde y cuáles son sus derechos. La casilla no viene marcada.
2. **La voz es opcional** y se trata como dato sensible. Siempre se puede practicar por texto.
3. **En el chat se avisa:** "Conversas con una IA. No escribas datos reales de ciudadanos".
4. **La demo no pide registro** ni usa datos reales.
5. **No decimos** que cumplimos la Ley 1581, que certificamos servidores ni que certificamos en MIPG.

## Decisiones abiertas

| Decisión                                    | Propuesta                                                                                                        | Estado                 |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Roles de los nuevos integrantes             | Agregarlos a "Quién decide"                                                                                      | Por acordar            |
| Dónde se publica la demo                    | Cloudflare; Azure como propuesta para la Alcaldía                                                                | Por acordar            |
| Quién pone la llave de Claude               | —                                                                                                                | Por acordar            |
| Dónde se guardan los datos de la demo       | En el navegador de cada persona                                                                                  | Por acordar            |
| Permiso para usar datos                     | Agregarlo como historia "Debe", junto a HU-19                                                                    | Por acordar            |
| Quién responde por los datos de la demo     | Una persona del equipo, con un contacto público                                                                  | Por acordar            |
| Alcance de la entrega                       | HU-01, HU-02, HU-03 y HU-19; luego HU-14 y HU-17                                                                 | Por acordar            |
| Grabar o transcribir la atención real       | No; se mide con las encuestas de satisfacción de las entidades                                                   | Decidido el 2026-12-12 |
| Encuestas de satisfacción                   | Usar los resultados agregados de cada entidad; sugerir "¿Te quedó claro qué sigue?"                              | Por acordar            |
| Alcance de WhatsApp                         | Asistente con fuente y avisos para servidores; sin práctica ni atención a ciudadanos                             | Decidido el 2026-12-12 |
| Consumo de la base documental de Cuidadores | Definir ingesta, actualización y consulta antes de prometer el asistente                                         | Por acordar            |
| Historial de WhatsApp                       | Privado del servidor, con retención y borrado por definir                                                        | Por acordar            |
| Proveedor de WhatsApp                       | Kapso en la demo; Azure Communication Services para la Alcaldía                                                  | Por acordar            |
| Base de datos y archivos del catálogo       | Postgres y Blob Storage en Azure, East US ([ADR 0002](adr/0002-catalogo-postgres-azure.md))                      | Por acordar            |
| Numeración de historias del catálogo        | `CAT-01` a `CAT-10`, para no chocar con `HU-02` ([plan](producto/plan-catalogo.md#4-equivalencias-de-historias)) | Por acordar            |

Al cerrar una, se actualiza esta tabla con fecha. Si es técnica y difícil de revertir, se escribe un ADR.
