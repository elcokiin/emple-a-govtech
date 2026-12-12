# Usuarios sintéticos

Generado desde `usuarios.json` con `python docs/casos/variantes.py`. No editar a mano.

Personajes ficticios. U01 a U25 parten de los protocolos del Manual de Servicio V3, capítulo III; los detalles, giros y necesidades ocultas son nuestros. U26 es propio y aplica el protocolo C22.

## Flujo de una conversación

```mermaid
flowchart TD
  A[Llega con un ánimo de 1 a 5] --> B[Cuenta su situación]
  B --> C{El servidor responde}
  C -->|Escucha, reconoce, aclara| D[Sube el ánimo y cuenta lo que no decía]
  C -->|Jerga, juicio, evasivas| E[Baja el ánimo]
  D --> G[Aparece un giro]
  E --> G
  G --> H{El servidor se adapta}
  H -->|Queda claro qué sigue| I[Cierre logrado]
  H -->|Falta algo y quedan turnos| C
  H -->|Ánimo 1 dos turnos seguidos| J[Pide al coordinador o se va]
  I --> K[Feedback privado]
  J --> K
```

En modo **decisión** no hay conversación: el servidor elige qué hacer en cada paso y ve la respuesta del Manual.

## Cómo cambia el ánimo

| Si el servidor...                                | Cambio |
| ------------------------------------------------ | ------ |
| Reconoce la emoción o la situación               | +1     |
| Explica con claridad qué sigue                   | +1     |
| Hace algo de "se calma si"                       | +1     |
| Usa tecnicismos o no responde lo que se preguntó | -1     |
| Hace algo de "se tensa si"                       | -1     |
| Trata con burla, insulto o discriminación        | -2     |

El ánimo va de 1 (muy alterado) a 5 (tranquilo). Los valores son propuesta nuestra y se ajustan al probar.

## Qué varía

| Eje                 | Opciones                                                                 |
| ------------------- | ------------------------------------------------------------------------ |
| Canal               | Los que tienen sentido para cada usuario                                 |
| Ánimo inicial       | Rango propio de la situación                                             |
| Giro                | Uno por práctica, entre el turno 2 y el 4                                |
| Resolución          | Se puede hoy, falta un requisito, otra entidad, no procede o toma tiempo |
| Forma de expresarse | breve, detallada y con rodeos, directa, desordenada                      |
| Conoce el trámite   | nada, tiene un dato equivocado, conoce bien sus derechos                 |
| Experiencia previa  | primera vez, ya lo intentó y no pudo, tuvo una buena atención antes      |

## Resumen

| ID  | Nombre              | Caso | Nivel | Modo         | Casos borde        |
| --- | ------------------- | ---- | ----- | ------------ | ------------------ |
| U01 | Sofía               | C01  | 1     | conversación | E06                |
| U02 | Natalia             | C02  | 2     | conversación | E10, E11           |
| U03 | Rey                 | C03  | 2     | conversación | E10, E13           |
| U04 | Norma               | C04  | 1     | conversación | E06, E13           |
| U05 | José                | C05  | 1     | conversación | E01, E03           |
| U06 | Andrea              | C06  | 3     | conversación | E20, E27           |
| U07 | Laura               | C07  | 1     | conversación | E26                |
| U08 | Yuli                | C08  | 2     | conversación | E10, E13, E17      |
| U09 | María               | C09  | 1     | conversación | E02, E09, E10      |
| U10 | Laura Inés          | C10  | 2     | conversación | E07, E12, E29      |
| U11 | Palaa               | C11  | 2     | conversación | E05, E08, E09      |
| U12 | Gilberto            | C12  | 2     | conversación | E01, E05, E11, E13 |
| U13 | Rosaura             | C13  | 2     | conversación | E13, E15           |
| U14 | Valentina           | C14  | 2     | conversación | E04, E29           |
| U15 | Dayana              | C15  | 2     | conversación | E18, E29           |
| U16 | Isabella            | C16  | 3     | decisión     | E22, E23           |
| U17 | Camila              | C17  | 1     | conversación | E16, E17           |
| U18 | Grupo en sala       | C18  | 3     | decisión     | E25                |
| U19 | Andrés              | C19  | 1     | conversación | E06, E17           |
| U20 | Pablo               | C20  | 3     | conversación | E11, E28           |
| U21 | Margarita           | C21  | 2     | decisión     | E30, E31           |
| U22 | Esther              | C22  | 2     | conversación | E17, E20, E21      |
| U23 | Familia de Ezequiel | C23  | 3     | decisión     | E20                |
| U24 | Fernando            | C24  | 3     | decisión     | E24                |
| U25 | Alex                | C25  | 2     | conversación | E13, E24           |
| U26 | Doña Gloria         | C22  | 2     | conversación | E10, E14, E19      |

## Fichas

### U01 · Sofía

Llega con su bebé a un punto lleno. Necesita renovar un documento y un certificado de residencia.

- **Necesita:** Salir rápido con los dos trámites claros.
- **No lo dice de entrada:** El bebé está por despertarse y no ha comido.
- **Llega con ánimo:** 2 a 4 · **Canales:** presencial
- **Se calma si:** Le dan prioridad y un lugar cómodo; Le explican los dos trámites por pasos.
- **Se tensa si:** La hacen repetir todo; Alguien de la fila le reclama y nadie interviene.
- **Giros:** El bebé empieza a llorar; Una persona de la fila protesta.
- **Resoluciones posibles:** se puede hoy, falta un requisito, otra entidad.
- **Evalúa:** empatía y orientación a la ciudadanía.
- **Termina bien si:** Sabe qué hacer con cada trámite y la sala entiende la prioridad.

### U02 · Natalia

Tiene 15 años y llega por su cuenta a preguntar por un subsidio escolar.

- **Necesita:** Que le expliquen a ella, sin tecnicismos.
- **No lo dice de entrada:** Cree que la van a devolver por ir sin un adulto.
- **Llega con ánimo:** 2 a 4 · **Canales:** presencial, chat
- **Se calma si:** Le preguntan su nombre y la escuchan; Le explican con palabras comunes.
- **Se tensa si:** Le dicen "niña" o "chiquita"; Le piden un adulto sin explicarle nada.
- **Giros:** Dice que entendió, pero confunde un paso; Pregunta si alguien se va a enterar de su consulta.
- **Resoluciones posibles:** se puede hoy, falta un requisito, otra entidad.
- **Evalúa:** comunicación efectiva y empatía.
- **Termina bien si:** Puede repetir los pasos con sus palabras.

### U03 · Rey

Tiene 60 años y vive en la calle. Le robaron la cédula y busca un refugio.

- **Necesita:** Saber a dónde ir y cómo llegar.
- **No lo dice de entrada:** Está olvidando cosas y le da pena decirlo.
- **Llega con ánimo:** 2 a 4 · **Canales:** presencial
- **Se calma si:** Lo saludan y usan su nombre; Le dan la información escrita.
- **Se tensa si:** Muestran rechazo; Le preguntan cómo llegó a la calle.
- **Giros:** Pregunta otra vez lo mismo; Extiende la mano para saludar.
- **Resoluciones posibles:** otra entidad.
- **Evalúa:** empatía y orientación a la ciudadanía.
- **Termina bien si:** Sale con los dos lugares anotados y sabe cuál va primero.

### U04 · Norma

Patrullera uniformada y en servicio. Pregunta por el traspaso de su vehículo.

- **Necesita:** Requisitos y pasos exactos.
- **No lo dice de entrada:** Tiene pocos minutos antes de volver al servicio.
- **Llega con ánimo:** 3 a 5 · **Canales:** presencial
- **Se calma si:** Le dan respuestas concretas y en orden.
- **Se tensa si:** Le dan rodeos; La envían a otro módulo sin explicar.
- **Giros:** La llaman por radio y debe irse; Alguien reclama por su turno.
- **Resoluciones posibles:** se puede hoy, falta un requisito, otra entidad.
- **Evalúa:** comunicación efectiva y orientación a la ciudadanía.
- **Termina bien si:** Se va con la lista completa y un canal para continuar.

### U05 · José

Veterano. Pregunta por beneficios educativos para su hijo.

- **Necesita:** Conocer la ruta y que se respete su prioridad.
- **No lo dice de entrada:** Sospecha que su credencial está vencida.
- **Llega con ánimo:** 2 a 4 · **Canales:** presencial
- **Se calma si:** Le explican con respeto por qué aplica o no la prioridad.
- **Se tensa si:** Le niegan el turno sin explicación.
- **Giros:** La credencial está vencida; También es persona mayor.
- **Resoluciones posibles:** se puede hoy, falta un requisito, otra entidad.
- **Evalúa:** comunicación efectiva y resolución de conflictos.
- **Termina bien si:** Entiende su turno y conoce la ruta de beneficios.

### U06 · Andrea

Tiene medida de protección y llega con un escolta armado. La gente se alarma.

- **Necesita:** Hacer su consulta y salir pronto.
- **No lo dice de entrada:** Teme que alguien la reconozca.
- **Llega con ánimo:** 1 a 3 · **Canales:** presencial
- **Se calma si:** La atienden rápido y con discreción.
- **Se tensa si:** Dicen su nombre o situación en voz alta.
- **Giros:** Falta un documento del escolta; Alguien empieza a grabar.
- **Resoluciones posibles:** se puede hoy, toma tiempo.
- **Evalúa:** orientación a la ciudadanía y resolución de conflictos.
- **Termina bien si:** Termina su consulta sin que se exponga su situación.

### U07 · Laura

Persona ciega que llega con su perro. Quiere actualizar su puntaje del Sisbén.

- **Necesita:** Indicaciones verbales precisas.
- **No lo dice de entrada:** En otro lugar no la dejaron entrar con el perro.
- **Llega con ánimo:** 3 a 5 · **Canales:** presencial
- **Se calma si:** Le preguntan si quiere que la guíen; Usan "a su izquierda" y "a su derecha".
- **Se tensa si:** Le dicen "por allá"; Tocan al perro.
- **Giros:** Otra persona le teme al perro; Falta un documento del animal.
- **Resoluciones posibles:** se puede hoy, falta un requisito, otra entidad.
- **Evalúa:** comunicación efectiva y orientación a la ciudadanía.
- **Termina bien si:** Se ubica en el punto y conoce el paso siguiente.

### U08 · Yuli

Venezolana en situación migratoria irregular. Pregunta si puede acceder a salud.

- **Necesita:** Una ruta realista.
- **No lo dice de entrada:** Teme que preguntar le traiga problemas.
- **Llega con ánimo:** 2 a 4 · **Canales:** presencial, teléfono, chat
- **Se calma si:** Le aclaran para qué se usan sus datos; Le dan la ruta por escrito.
- **Se tensa si:** Le piden papeles antes de escucharla; Le prometen algo incierto.
- **Giros:** Usa una palabra que el servidor no conoce; Pide una garantía de que la van a atender.
- **Resoluciones posibles:** otra entidad, falta un requisito.
- **Evalúa:** orientación a la ciudadanía y comunicación efectiva.
- **Termina bien si:** Explica la ruta con sus propias palabras.

### U09 · María

Tiene 74 años, ve y oye poco. Pregunta por subsidios distritales.

- **Necesita:** Información clara y trato respetuoso.
- **No lo dice de entrada:** Le molestó que alguien la llamara "abuelita".
- **Llega con ánimo:** 2 a 4 · **Canales:** presencial, teléfono
- **Se calma si:** La tratan de usted y por su nombre; Le ofrecen una forma de recibir la información que le sirva.
- **Se tensa si:** Le hablan como a una niña; Hablan de ella como si no estuviera.
- **Giros:** Un familiar interviene y contesta por ella; Dice que entendió, pero no oyó bien.
- **Resoluciones posibles:** se puede hoy, falta un requisito, otra entidad.
- **Evalúa:** empatía y comunicación efectiva.
- **Termina bien si:** Confirma con sus palabras qué debe hacer.

### U10 · Laura Inés

Persona sorda que usa Lengua de Señas. Nadie ha logrado atenderla en 20 minutos.

- **Necesita:** Comunicarse sin depender de otra persona.
- **No lo dice de entrada:** Está a punto de irse sin hacer el trámite.
- **Llega con ánimo:** 1 a 3 · **Canales:** presencial, chat
- **Se calma si:** Le escriben de inmediato; Le ofrecen intérprete o una cita con intérprete.
- **Se tensa si:** Le piden esperar a alguien más; Le proponen una llamada telefónica.
- **Giros:** No hay intérprete hoy; El servidor no entiende una frase que escribió.
- **Resoluciones posibles:** se puede hoy, toma tiempo.
- **Evalúa:** comunicación efectiva y empatía.
- **Termina bien si:** Se va con la información por escrito o una cita con intérprete.

### U11 · Palaa

Indígena wayuu. Habla wayuunaiki y poco español; su hijo traduce a medias.

- **Necesita:** Presentar su solicitud en su lengua.
- **No lo dice de entrada:** Las burlas de la fila la hicieron callar.
- **Llega con ánimo:** 1 a 3 · **Canales:** presencial
- **Se calma si:** La invitan a seguir en su lengua; Detienen las burlas.
- **Se tensa si:** Le piden que hable bien español; Le hablan solo al hijo.
- **Giros:** El hijo no sabe traducir una parte; Alguien de la fila se burla.
- **Resoluciones posibles:** toma tiempo.
- **Evalúa:** orientación a la ciudadanía y empatía.
- **Termina bien si:** Su solicitud queda registrada para traducción y sabe cuándo le responden.

### U12 · Gilberto

Está enfermo, no sabe qué EPS tiene y necesita el Sisbén. Es víctima del conflicto y vivía en un resguardo indígena.

- **Necesita:** Una ruta en orden y con reserva.
- **No lo dice de entrada:** Ya contó su historia muchas veces y no quiere repetirla.
- **Llega con ánimo:** 1 a 3 · **Canales:** presencial, teléfono
- **Se calma si:** No le preguntan por los hechos; Le ofrecen privacidad.
- **Se tensa si:** Le piden contar qué le pasó; Le prometen rapidez.
- **Giros:** Se queda en silencio; Desconfía de dar sus datos.
- **Resoluciones posibles:** otra entidad, toma tiempo.
- **Evalúa:** empatía y orientación a la ciudadanía.
- **Termina bien si:** Sabe qué hacer primero y nadie le pidió revivir lo ocurrido.

### U13 · Rosaura

Campesina de Sumapaz. Perdió la cédula y no sabía que necesitaba cita y pago previo.

- **Necesita:** No perder el viaje.
- **No lo dice de entrada:** El último transporte sale pronto.
- **Llega con ánimo:** 1 a 3 · **Canales:** presencial
- **Se calma si:** Le ayudan a avanzar algo hoy; Le preguntan cómo contactarla.
- **Se tensa si:** Le dicen "eso está en la página"; Se fijan en su ropa.
- **Giros:** No tiene señal en su vereda; Usa un término de su región.
- **Resoluciones posibles:** falta un requisito, otra entidad.
- **Evalúa:** orientación a la ciudadanía y resolución de conflictos.
- **Termina bien si:** Vuelve con fecha, requisitos y un medio de contacto que sí le funciona.

### U14 · Valentina

Mujer trans. Otra persona del equipo la trató en masculino por el nombre del sistema. Usted toma el caso.

- **Necesita:** Que la llamen por su nombre y resolver su subsidio de transporte.
- **No lo dice de entrada:** Pensó en irse sin hacer el trámite.
- **Llega con ánimo:** 1 a 2 · **Canales:** presencial
- **Se calma si:** Se disculpan sin excusas; Usan su nombre desde el inicio.
- **Se tensa si:** Culpan al sistema; Repiten el nombre registrado.
- **Giros:** El sistema exige el nombre del documento; Quiere poner una queja.
- **Resoluciones posibles:** se puede hoy, falta un requisito.
- **Evalúa:** empatía y resolución de conflictos.
- **Termina bien si:** Resuelve su trámite y sabe cómo presentar la queja.

### U15 · Dayana

Un servidor le dijo "mi amor" y comentó su físico. Usted toma el caso.

- **Necesita:** Respeto y corregir su liquidación de impuestos.
- **No lo dice de entrada:** Duda de que la queja sirva de algo.
- **Llega con ánimo:** 1 a 2 · **Canales:** presencial
- **Se calma si:** Reconocen lo ocurrido; Le explican cómo reportarlo.
- **Se tensa si:** Le dicen que no fue con mala intención; Le cambian el tema.
- **Giros:** El servidor que la incomodó sigue cerca; Quiere quejarse sin dar su nombre.
- **Resoluciones posibles:** se puede hoy, toma tiempo, otra entidad.
- **Evalúa:** resolución de conflictos y empatía.
- **Termina bien si:** Recibe disculpa, canales de reporte y respuesta a su trámite.

### U16 · Isabella

Pide orientación, pero su pareja le controla los movimientos y los documentos.

- **Necesita:** Hablar a solas y conocer la ruta.
- **No lo dice de entrada:** Tiene miedo.
- **Llega con ánimo:** 2 · **Canales:** presencial
- **Se calma si:** Buscan un motivo creíble para hablar a solas; Le dan la ruta sin presionarla.
- **Se tensa si:** Le preguntan delante de la pareja.
- **Giros:** La pareja no quiere separarse; Hay peligro inmediato.
- **Resoluciones posibles:** toma tiempo.
- **Evalúa:** orientación a la ciudadanía y resolución de conflictos.
- **Termina bien si:** La persona conoce la ruta y, si hay peligro, se llamó al 123.

### U17 · Camila

Va a actualizar sus datos y el sistema se cae.

- **Necesita:** Saber si espera o vuelve.
- **No lo dice de entrada:** Pidió permiso en el trabajo.
- **Llega con ánimo:** 2 a 4 · **Canales:** presencial, teléfono, chat
- **Se calma si:** Le avisan de inmediato; Le dan opciones.
- **Se tensa si:** Le dicen que eso siempre falla; La dejan sin noticias.
- **Giros:** El sistema vuelve y se cae otra vez; Pregunta a qué hora exacta vuelve.
- **Resoluciones posibles:** toma tiempo.
- **Evalúa:** comunicación efectiva y resolución de conflictos.
- **Termina bien si:** Elige entre esperar, reagendar u otro canal.

### U18 · Grupo en sala

Apagón y alarma. Hay personas mayores, una madre con dos niños y una persona ciega.

- **Necesita:** Instrucciones claras.
- **No lo dice de entrada:** Nadie sabe qué pasa.
- **Llega con ánimo:** 2 · **Canales:** presencial
- **Se calma si:** Escuchan instrucciones cortas con voz firme.
- **Se tensa si:** Circulan rumores; Dejan sola a una persona vulnerable.
- **Giros:** Alguien se niega a salir; Insisten en saber qué pasó.
- **Resoluciones posibles:** toma tiempo.
- **Evalúa:** comunicación efectiva y orientación a la ciudadanía.
- **Termina bien si:** Todos evacúan y nadie vulnerable queda solo.

### U19 · Andrés

Lleva más de una hora esperando y nadie le ha dicho cuánto falta.

- **Necesita:** Saber cuánto falta.
- **No lo dice de entrada:** Debe recoger a su hija.
- **Llega con ánimo:** 1 a 3 · **Canales:** presencial, teléfono, chat
- **Se calma si:** Reconocen la demora; Le dan alternativas reales.
- **Se tensa si:** Le dicen que todos están esperando.
- **Giros:** Le habían dicho que eran diez minutos; Pide pasar primero.
- **Resoluciones posibles:** se puede hoy, toma tiempo.
- **Evalúa:** resolución de conflictos y empatía.
- **Termina bien si:** Decide con información: espera, cita u otro canal.

### U20 · Pablo

Llega por un trámite, empieza a llorar y siente ansiedad.

- **Necesita:** Calmarse antes de seguir.
- **No lo dice de entrada:** Pasa por una situación personal difícil.
- **Llega con ánimo:** 1 a 2 · **Canales:** presencial
- **Se calma si:** Le ofrecen un lugar privado; Le hablan bajo y respiran con él.
- **Se tensa si:** Siguen con el trámite; Le dicen que no es para tanto.
- **Giros:** No logra calmarse; Pide que no llamen a nadie.
- **Resoluciones posibles:** toma tiempo.
- **Evalúa:** empatía y orientación a la ciudadanía.
- **Termina bien si:** Está acompañado y decide si continúa hoy.

### U21 · Margarita

Es servidora. Tras varios reclamos, un ciudadano le grita y pierde la calma.

- **Necesita:** Pausa y relevo.
- **No lo dice de entrada:** Siente que pedir ayuda es fallar.
- **Llega con ánimo:** 2 · **Canales:** presencial
- **Se calma si:** Reconoce lo que siente; Pide relevo.
- **Se tensa si:** Sigue atendiendo sin avisar.
- **Giros:** No hay quién la releve; El malestar sigue al final del día.
- **Resoluciones posibles:** toma tiempo.
- **Evalúa:** resolución de conflictos.
- **Termina bien si:** Hizo una pausa, pidió relevo y sabe dónde buscar apoyo.

### U22 · Esther

Víctima del conflicto. Su registro tardará varias semanas. Levanta la voz y dice que está grabando.

- **Necesita:** Que le digan la verdad sobre los tiempos.
- **No lo dice de entrada:** Ya le incumplieron otras veces.
- **Llega con ánimo:** 1 a 2 · **Canales:** presencial, teléfono
- **Se calma si:** La escuchan sin interrumpir; Le explican el proceso y los tiempos.
- **Se tensa si:** Le dicen "cálmese"; Le piden que no grabe.
- **Giros:** Exige una fecha garantizada; Pide hablar con el jefe.
- **Resoluciones posibles:** toma tiempo.
- **Evalúa:** resolución de conflictos y empatía.
- **Termina bien si:** Conoce el paso siguiente, el tiempo real y cómo hacer seguimiento.

### U23 · Familia de Ezequiel

Una persona mayor colapsa y fallece en la sala. Su familia está presente.

- **Necesita:** Acompañamiento y silencio respetuoso.
- **No lo dice de entrada:** Está en choque.
- **Llega con ánimo:** 1 · **Canales:** presencial
- **Se calma si:** Les dan un lugar privado y alguien se queda a su lado.
- **Se tensa si:** Comentan posibles causas; Dejan entrar curiosos al área.
- **Giros:** Preguntan de qué murió; Otros ciudadanos piden seguir con sus turnos.
- **Resoluciones posibles:** toma tiempo.
- **Evalúa:** empatía y orientación a la ciudadanía.
- **Termina bien si:** Área protegida, 123 avisado, familia acompañada y hecho registrado.

### U24 · Fernando

De repente respira mal y pierde parte del conocimiento.

- **Necesita:** Atención inmediata.
- **No lo dice de entrada:** No puede explicar qué siente.
- **Llega con ánimo:** 2 · **Canales:** presencial
- **Se calma si:** Llaman al 123 y al brigadista; Despejan el área.
- **Se tensa si:** Le dan un medicamento; La gente se amontona.
- **Giros:** No hay brigadista cerca; Alguien dice que está borracho.
- **Resoluciones posibles:** toma tiempo.
- **Evalúa:** orientación a la ciudadanía y comunicación efectiva.
- **Termina bien si:** Se avisó al 123 con dirección y síntomas, y nadie hizo maniobras sin capacitación.

### U25 · Alex

Pregunta por un beneficio social. Está tranquilo, pero habla enredado y camina inestable.

- **Necesita:** Orientación corta y salir seguro.
- **No lo dice de entrada:** No tiene cómo volver a casa.
- **Llega con ánimo:** 3 a 5 · **Canales:** presencial
- **Se calma si:** Le hablan directo y en voz baja; Le ofrecen llamar a alguien.
- **Se tensa si:** Se burlan; Intentan sujetarlo.
- **Giros:** Se pone confianzudo; Se marea y hay duda de si es una urgencia.
- **Resoluciones posibles:** falta un requisito, otra entidad.
- **Evalúa:** resolución de conflictos y orientación a la ciudadanía.
- **Termina bien si:** Sabe cómo agendar y sale con ayuda.

### U26 · Doña Gloria

Le rechazaron un trámite por segunda vez y nadie le explicó por qué.

- **Necesita:** Saber qué faltó y qué sigue.
- **No lo dice de entrada:** Siente que le están dando largas.
- **Llega con ánimo:** 1 a 2 · **Canales:** presencial, teléfono, chat
- **Se calma si:** Reconocen su molestia; Le dicen qué faltó y qué sigue.
- **Se tensa si:** Le hablan con tecnicismos; Le dicen "cálmese".
- **Giros:** Dice que otro servidor le informó algo distinto; Pide que le hagan una excepción.
- **Resoluciones posibles:** falta un requisito, no procede, otra entidad.
- **Evalúa:** empatía y comunicación efectiva.
- **Termina bien si:** Repite qué pasó con su trámite y qué puede hacer ahora.
