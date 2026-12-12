# Transcripción en vivo, calidad y avisos por WhatsApp

**Estado:** propuesta, por aprobar en el PR. Cubre [HU-04](../backlog/historias.md) (voz) y [HU-18](../backlog/historias.md) (aviso por WhatsApp), y [HU-08](../backlog/historias.md) (atención hablada). Responde a dos ideas del equipo: grabadoras para alimentar el modelo y usar el PC que cada servidor ya tiene en su puesto.

## Resumen

| Idea                                        | Propuesta                                                                  |
| ------------------------------------------- | -------------------------------------------------------------------------- |
| Transcripción en tiempo real en la práctica | **Sí.** El servidor ve lo que la IA entendió mientras habla                |
| Calidad (QA)                                | **Sí, del entrenador, no del servidor.** Se revisa el feedback, no a nadie |
| PC del puesto en la atención presencial     | **Sí, es la entrada principal.** Transcribe solo con permiso del ciudadano |
| Grabadoras aparte para alimentar el modelo  | **No.** Graban todo, a todos y guardan el audio                            |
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

## 3. El PC del puesto, entrada de la atención real (HU-08)

Cada servidor que atiende en persona ya tiene un PC en su puesto. Con un micrófono, ese PC es la entrada natural del texto hablado: no hay que comprar grabadoras ni instalar programas, porque la app corre en el navegador.

1. **Permiso primero.** El servidor le pregunta al ciudadano si acepta y toca "Transcribir esta atención". Sin el sí, el micrófono no se activa (HU-08, criterio 1). En el puesto hay un aviso fijo: "Esta atención se transcribe para mejorar el servicio. No se graba".
2. **Siempre visible.** Mientras transcribe se ve "Transcribiendo" y un botón "Parar". Si el ciudadano pide parar, se para.
3. **Dos voces.** Cada línea dice si habló el servidor o el ciudadano. Usa el mismo `SegmentoTranscripcion` de la práctica.
4. **Al terminar,** se ocultan los datos personales y la IA saca el motivo, la sensación estimada y el feedback. Solo los ve el servidor (HU-08, criterios 2 y 3).
5. **Nada queda.** El audio no sale de la memoria. El texto se borra al entregar el feedback, salvo que el servidor lo guarde para sí ([datos e indicadores](datos-e-indicadores.md)).
6. **Al panel llega un `EventoAtencion` sin texto:** si la atención cerró diciendo qué sigue y cuánto duró, con seudónimo. Con eso se mide el indicador "Cambio en la atención" sin mirar a nadie.

**Qué alimenta y qué no**

- **Sí:** el feedback privado del servidor, el indicador agregado y, si el servidor lo elige, un caso que comparte. Ese caso se publica sin datos personales y solo después de que el equipo de Cuidadores lo aprueba (HU-10). Ya aprobado, entra al [cerebro](cerebro-de-conocimiento.md) y se vuelve práctica para todos.
- **No:** la IA no se entrena con conversaciones reales, no se guardan grabaciones y el jefe no ve nada individual.

**Por qué no grabadoras aparte:** un aparato que graba toda la jornada graba a ciudadanos que no dieron permiso (Ley 1581 de 2012), guarda el audio (contra la regla 2) y se siente como vigilancia. El PC solo transcribe cuando el servidor lo activa, con el permiso de esa persona.

**Si no se puede transcribir** (sin micrófono, sin permiso o en mucho ruido), el servidor cuenta lo que pasó después, por voz o texto, en ["No supe qué hacer"](mecanismo-de-feedback.md) (HU-12).

**Por verificar antes de un piloto**

- Cuántos puestos tienen micrófono. Donde falte, basta una diadema USB.
- Ruido de la sala y separación de las dos voces: probar con atenciones actuadas en un puesto real.
- Que las políticas de TI de cada entidad dejen usar el micrófono desde el navegador.
- Aval jurídico: aviso de privacidad en el puesto y autorización del ciudadano. Piloto en una sola entidad antes de ampliar.
- En el hackathon, solo una atención actuada y rotulada (HU-08, criterio 4).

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
- `packages/domain`: `SegmentoTranscripcion`, `EventoAtencion`, `PreferenciaAvisos` y `AvisoPractica`, con pruebas.
- `packages/utils`: `ocultarDatosPersonales`, `fusionarSegmento`, `textoDeAviso` y `esPedidoDeBaja`, con pruebas.

## Qué no trae

- Pantallas ni conexión con Azure Speech o Kapso: esperan a HU-02 y HU-08.
- Detección de nombres propios: una expresión regular no los reconoce con seguridad. Se propone Azure Language para eso (ver [Azure y costos](azure-y-costos.md)).
