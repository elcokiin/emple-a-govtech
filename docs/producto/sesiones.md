# Sesiones: programación e inscripción

El equipo EHS programa sesiones con contenido del catálogo y abre la inscripción. El cuidador se
inscribe, y si asiste, la sesión cuenta para su PIN. Es el módulo "Sesiones" de la consola
(`catalogo.html?vista=sesiones`), que en el [alcance del catálogo](Alcance_Catalogo_MiRuta_RetoDiario.md)
aparece como E09.

**Estado:** construido en la consola con usuarios de prueba. Falta el inicio de sesión (E01), los
nombres de las personas inscritas y los avisos por WhatsApp o correo.

## Modalidades

Son las tres de la Matriz de eje temático 2026.

| Modalidad           | Qué se programa                                | Cupo                    | Cómo se cuenta la asistencia                                                    |
| ------------------- | ---------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------- |
| Presencial          | Fecha, hora de inicio y de fin (Bogotá), lugar | Sí, con lista de espera | El equipo marca "Asistió" o "No asistió" desde que empieza la sesión            |
| Virtual sincrónica  | Fecha, horas y enlace `https://`               | Sí, con lista de espera | Igual que la presencial                                                         |
| Virtual asincrónica | Ventana de fechas, sin hora (autoestudio)      | No                      | Se marca sola cuando la persona completa todo el contenido dentro de las fechas |

## Reglas

1. **Quién programa:** solo el equipo EHS (rol autor o revisor). El cuidador solo se inscribe.
2. **Tema y contenido:** cada sesión tiene un tema de la matriz y hasta 12 contenidos **publicados**
   del catálogo, en orden. El autoestudio necesita al menos uno.
3. **Fechas:** no se programa una sesión que ya empezó ni un autoestudio que ya cerró. Una sesión en
   vivo termina después de empezar.
4. **Inscripción:** abierta hasta que la sesión empieza (el autoestudio, hasta su último día). Una
   persona se inscribe una sola vez; si cancela, puede volver a inscribirse y queda al final.
5. **Lista de espera:** con el cupo lleno, la persona queda en espera con su puesto. Si alguien con
   cupo cancela, el primero en espera pasa a inscrito.
6. **Cancelar la sesión:** el equipo puede cancelarla, con un motivo que ven las personas inscritas,
   hasta que empieza. La inscripción se cierra para todos.
7. **Asistencia y PIN:** marcar "Asistió" emite el evento `AsistenciaRegistrada` con `valida: true`;
   Mi Ruta (E03) lo cuenta como una sesión, con peso 1 en la regla del PIN. Corregir a "No asistió"
   emite el mismo evento con `valida: false`. Solo se marca a quien tiene cupo, no a quien está en
   espera.
8. **Datos personales (Ley 1581):** la inscripción guarda solo el identificador del cuidador y las
   fechas. El nombre y la entidad se mostrarán desde su perfil cuando exista el inicio de sesión;
   hoy la consola muestra "Cuidador de prueba" o los últimos caracteres del identificador.

## Dónde está en el código

| Parte                                                            | Archivo                                                                                                                        |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Contrato y reglas puras                                          | [`packages/domain/src/catalogo/sesion.ts`](../../packages/domain/src/catalogo/sesion.ts)                                       |
| Tablas `sesion`, `sesion_contenido`, `inscripcion`               | [`0005_sesiones.ts`](../../packages/catalogo/src/migraciones/0005_sesiones.ts)                                                 |
| Servicio (cupo, espera, asistencia)                              | [`packages/catalogo/src/sesiones.ts`](../../packages/catalogo/src/sesiones.ts)                                                 |
| API (`/api/catalogo/sesiones`, `/api/catalogo/consola/sesiones`) | [`apps/api/src/catalogo.ts`](../../apps/api/src/catalogo.ts)                                                                   |
| Pantallas                                                        | [`sesiones.tsx`](../../apps/web/src/catalogo/sesiones.tsx), [`nueva-sesion.tsx`](../../apps/web/src/catalogo/nueva-sesion.tsx) |

En `bun run dev` se cargan cuatro sesiones de demostración: una de cada modalidad y una presencial
que ya empezó, con el cuidador de prueba inscrito, para probar la asistencia.

## Deseables si nos da el tiempo

1. **Editar la programación de una sesión.** Hoy no se puede: hay que cancelarla y programar otra,
   y quienes estaban inscritos pierden su cupo. Al editar hay que decidir qué pasa si se reduce el
   cupo por debajo de los inscritos y si se avisa del cambio.
2. **Arreglar los campos de fecha y hora del formulario.** Los campos nativos (`type="date"` y
   `type="time"`) se manejan mal: cuesta moverse entre día, hora, minutos y a. m./p. m., y no deja
   elegir bien minutos en `00`, por ejemplo 4:00 p. m. Propuesta: elegir la hora de una lista en
   pasos de 15 o 30 minutos (de 6:00 a. m. a 9:00 p. m.) y la fecha con un selector que funcione
   con teclado.

## Pendiente

- Avisos de inscripción, lista de espera, cambio de cupo y cancelación (HU-04.3, WhatsApp o correo).
- Exportar la lista de asistencia con nombres, cuando exista el perfil (E01).
- Que Mi Ruta consuma `AsistenciaRegistrada` y calcule el avance hacia el PIN.
