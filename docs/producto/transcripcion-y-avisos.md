# Transcripción en vivo, calidad y avisos por WhatsApp

**Estado:** propuesta, por aprobar en el PR. Cubre [HU-04](../backlog/historias.md) (voz) y [HU-18](../backlog/historias.md) (aviso por WhatsApp), y responde a una idea del equipo: que los servidores lleven grabadoras para alimentar el modelo.

## Resumen

| Idea                                        | Propuesta                                                                  |
| ------------------------------------------- | -------------------------------------------------------------------------- |
| Transcripción en tiempo real en la práctica | **Sí.** El servidor ve lo que la IA entendió mientras habla                |
| Calidad (QA)                                | **Sí, del entrenador, no del servidor.** Se revisa el feedback, no a nadie |
| Grabadoras para alimentar el modelo         | **No.** Se reemplaza por contar lo que pasó, después de la atención        |
| WhatsApp                                    | **Sí, para servidores.** Avisa con un enlace; la práctica sigue en la web  |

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

## 3. Grabadoras para alimentar el modelo: no

La idea busca algo valioso: que el entrenador aprenda de lo que de verdad pasa en las ventanillas. Grabar no es la forma:

- **Graba al ciudadano**, que tendría que autorizar cada atención (Ley 1581 de 2012).
- **Contradice nuestras reglas:** el audio no se guarda (regla 2) y el texto se borra al entregar el feedback ([datos e indicadores](datos-e-indicadores.md)).
- **Se siente como vigilancia** aunque no lo sea, y eso baja el uso.

**En su lugar, lo que el servidor cuenta:**

1. Después de la atención, el servidor cuenta lo que pasó, por voz o texto, en ["No supe qué hacer"](mecanismo-de-feedback.md) (HU-12). Se transcribe con el mismo contrato y se ocultan los datos personales.
2. El equipo de Cuidadores lo revisa y lo aprueba (HU-10).
3. Ya aprobado, entra al [cerebro](cerebro-de-conocimiento.md) y se vuelve práctica para todos.

"Alimentar el modelo" significa alimentar el cerebro con casos aprobados por personas, no entrenar la IA con conversaciones. [HU-08](../backlog/historias.md) sigue igual: permiso del ciudadano, nada se guarda, y en el hackathon solo atenciones actuadas.

## 4. WhatsApp para servidores (HU-18)

WhatsApp avisa y la web entrena, como ya se decidió en [Azure y costos](azure-y-costos.md).

- **Permiso primero.** El servidor activa los avisos en la app. Sin permiso no llega nada.
- **El mensaje es fijo:** saludo, una invitación a practicar y el enlace. `textoDeAviso` no recibe resultados, así que no puede filtrarlos (criterio 3). El esquema `AvisoPractica` descarta cualquier campo extra.
- **Baja con una palabra:** "SALIR", "BAJA", "STOP" o "no más avisos" apagan los avisos (`esPedidoDeBaja`, criterio 2).
- **Máximo 1 aviso al día,** en horario laboral.
- **Plantilla de utilidad aprobada por Meta,** porque el aviso sale fuera de la ventana de 24 horas.

**Proveedor:** para la demo, el sandbox de Kapso (sus guías ya están en el repo, PR #3). Para la Alcaldía, Azure Communication Services. Queda como [decisión abierta](../gobernanza.md#decisiones-abiertas).

## Qué trae este PR

- Este documento y dos decisiones abiertas en [gobernanza](../gobernanza.md).
- `packages/domain`: `SegmentoTranscripcion`, `PreferenciaAvisos` y `AvisoPractica`, con pruebas.
- `packages/utils`: `ocultarDatosPersonales`, `fusionarSegmento`, `textoDeAviso` y `esPedidoDeBaja`, con pruebas.

## Qué no trae

- Pantallas ni conexión con Azure Speech o Kapso: esperan a HU-02.
- Detección de nombres propios: una expresión regular no los reconoce con seguridad. Se propone Azure Language para eso (ver [Azure y costos](azure-y-costos.md)).
