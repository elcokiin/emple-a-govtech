# Indicadores, gestión de datos y patrocinadores

## Indicadores

| Indicador                  | Qué responde                 | Cómo se mide                                                                                                                                      |
| -------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Uso activo mensual**     | ¿Lo usan?                    | Servidores con al menos 1 práctica en el mes ÷ servidores con acceso                                                                              |
| **Cuidadores recurrentes** | ¿Se vuelve hábito?           | Servidores que practican en 3 o más semanas del mes ÷ activos del mes                                                                             |
| **Satisfacción laboral**   | ¿Les ayuda a trabajar mejor? | Pregunta mensual, anónima y voluntaria, de 1 a 5: "Me siento preparado y tranquilo para atender casos difíciles"                                  |
| **Mejora por competencia** | ¿Aprenden?                   | Puntaje de la primera práctica frente al del último mes                                                                                           |
| **Cambio en la atención**  | ¿Atienden mejor?             | Resultados de las encuestas de satisfacción que ya aplican las entidades (HU-20), antes y después, y entre entidades con más y menos certificados |

El umbral de 3 semanas y la pregunta son propuestas del equipo. No hay línea base: se fijaría en el primer mes de un piloto.

## Reglas de datos (propuesta, por validar con la parte jurídica)

1. **La atención real no se graba.** El micrófono solo se usa para practicar con ciudadanos simulados.
2. **El audio no se guarda.** Se procesa y se descarta. Vale también para el proveedor de voz: hay que elegir uno que no lo conserve.
3. **Se ocultan los datos personales** (nombre, cédula, teléfono, dirección) antes de analizar o guardar el texto.
4. **El texto es temporal.** Se borra al entregar el feedback, salvo que el servidor decida conservarlo para sí.
5. **El resultado individual es del servidor.** Ni el coordinador ni la Alcaldía lo ven.
6. **El panel solo recibe eventos con seudónimo,** sin texto ni nombres, y no muestra grupos de menos de 5 personas.
7. **No se usa para evaluar desempeño.**
8. **El historial de WhatsApp es privado.** Sirve para dar continuidad a la conversación; no se usa para evaluar desempeño y se borra con "Borrar mis datos".

| Dato                       | Dónde vive                      | Quién lo ve                                   | Cuánto dura                                 |
| -------------------------- | ------------------------------- | --------------------------------------------- | ------------------------------------------- |
| Audio                      | Memoria, mientras se transcribe | Nadie                                         | Se descarta                                 |
| Texto sin datos personales | Servidor de la aplicación       | Servidor                                      | Hasta entregar el feedback                  |
| Resultado y progreso       | PostgreSQL                      | Servidor                                      | Mientras use la herramienta; puede borrarlo |
| Historial de WhatsApp      | Por definir                     | Solo el servidor                              | Mientras use el asistente; puede borrarlo   |
| Eventos con seudónimo      | PostgreSQL                      | Solo cifras agregadas: coordinador y Alcaldía | 12 meses (por validar)                      |

En el hackathon: solo datos de demostración.

## Dónde encaja cada patrocinador

| Patrocinador          | Para qué                                                                                                 | Prioridad                            |
| --------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **Claude**            | Da vida a doña Gloria, escribe el feedback y arma la charla del coordinador                              | Imprescindible                       |
| **ClickHouse**        | Indicadores del panel cuando haya mucho volumen. Al inicio basta PostgreSQL en Azure                     | Más adelante                         |
| **Firecrawl**         | Convierte el Manual y la página de Cuidadores en texto limpio, para que el feedback cite la guía oficial | Sí, una sola vez                     |
| **TypeSafe AI (Jev)** | Decisiones cerradas con probabilidad: motivo, sensación y si dijo qué sigue                              | Si hay acceso; si no, lo hace Claude |
| **MotherDuck**        | Analizar las 75.613 peticiones de datos abiertos para elegir casos frecuentes                            | Opcional; se cruza con ClickHouse    |
| **Croma**             | Datos oficiales de gobierno por API                                                                      | No lo necesitamos por ahora          |

**Voz:** la cubre Azure Speech, que no guarda el audio ni el texto en tiempo real ni en transcripción rápida (ver [Azure y costos](azure-y-costos.md)).

## Por verificar

- Si hay créditos para usar durante el evento. La página solo los menciona como premio.
- Que no haya obligación de usarlos: la página no menciona ninguna.
- Retención de cada proveedor. En la API directa de Claude es de 30 días por defecto, con opción de cero retención a solicitud; en Foundry rigen los términos de Anthropic. Por eso los datos personales se ocultan antes.
- Si la Alcaldía permite procesar datos en la nube fuera del país.
