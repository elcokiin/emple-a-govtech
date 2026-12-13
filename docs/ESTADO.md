# Estado y novedades

**Actualizado:** 2026-12-13, mañana · **Entrega:** 13 de diciembre, 1:00 PM (Bogotá)

## Dónde vamos

| Parte                                    | Estado                                                                                                                                                                                   |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Propuesta, historias, casos y gobernanza | Hecho                                                                                                                                                                                    |
| Base técnica (web, API, contrato)        | Hecho: app React del catálogo, API y contrato                                                                                                                                            |
| Sistema de diseño (tema y componentes)   | Hecho: por revisar con el equipo                                                                                                                                                         |
| Catálogo de contenidos                   | C1 a C10 hechos: contrato, base, semilla, API, consola, permisos, archivos en Azure, microcursos y la app React servida en `/` (`apps/web/src/catalogo/`); falta C11 (contenido de demo) |
| Producto (`HU-01` a `HU-19`)             | Sin empezar en este repositorio                                                                                                                                                          |
| Publicación en Cloudflare                | Hecho: demo en `workers.dev`                                                                                                                                                             |

## Qué sigue

1. Cerrar las [decisiones abiertas](gobernanza.md#decisiones-abiertas), incluidas las nuevas: encuestas de satisfacción y proveedor de WhatsApp.
2. Construir [HU-02](backlog/historias.md), doña Gloria por texto.

## Bloqueos

- Falta acordar quién pone la llave de Claude.
- Falta acordar quién responde por los datos de la demo.
- Catálogo: falta que Diego apruebe Postgres y Azure ([ADR 0002](adr/0002-catalogo-postgres-azure.md)).
- Catálogo: los créditos de Azure de la cuenta gratuita vencen a los 30 días de creada.

## Novedades

La más reciente arriba. Una línea por cambio.

| Fecha      | Qué cambió                                                                                                                                                                                                        | PR  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| 2026-12-13 | Web: el catálogo se sirve en `/`; el ejemplo inicial en inglés sale del proyecto y `catalogo.html` deja de existir. Docs alineados con la app React real                                                          | —   |
| 2026-12-12 | Tiempo de respuesta de la voz: meta de menos de 2 s hasta que suena doña Gloria (HU-04, criterio 6) y reglas para lograrlo                                                                                        | #16 |
| 2026-12-12 | Silenciar el micrófono a mitad de frase ya no borra lo dicho: se suma a lo que se diga al reactivarlo (HU-04, criterio 5)                                                                                         | #15 |
| 2026-12-12 | Personaje animado para la práctica por voz (HU-04): cara ilustrada que habla, escucha, piensa y parpadea, en la página de muestra                                                                                 | #14 |
| 2026-12-12 | Se descarta ClickHouse/Postgres: la demo queda con los manuales y la configuración del despliegue en Workers                                                                                                      | #13 |
| 2026-12-12 | Demo desplegada en Cloudflare (`*.workers.dev`) con store de estado propio `govtech-state`                                                                                                                        | #13 |
| 2026-12-12 | Catálogo: navegación como el prototipo: inicio con 4 tareas y "Ver como", migas de pan en cada pantalla, matriz como menú lateral en Explorar, "Revisión y permisos" y "Registrar contenido" en pantallas propias | —   |
| 2026-12-12 | Catálogo: pantallas para ver material y microcursos con avance, registrar material con archivo y permiso, armar microcursos y bandeja de permisos                                                                 | —   |
| 2026-12-12 | Catálogo: microcursos con lecciones publicadas, progreso del cuidador sin duplicados y con reglas de completado, regla del PIN vigente y videos de YouTube validados                                              | —   |
| 2026-12-12 | Catálogo: archivos de material con carga directa a Azure Blob por enlace firmado, procesamiento (tipo real, tamaño, SHA-256, páginas) y lectura firmada; cuenta de almacenamiento creada en East US               | —   |
| 2026-12-12 | Catálogo: permisos de uso con evidencia, renovación y revocación como versiones, titular de autorización de imagen cifrado y revisión diaria de vencimientos                                                      | —   |
| 2026-12-12 | Catálogo: pantallas para explorar temas y protocolos, revisar en la consola y registrar tarjetas con un asistente de 3 pasos                                                                                      | —   |
| 2026-12-12 | Catálogo: verificador de lenguaje claro (sección 6.4) en la lista de chequeo, en `POST /api/catalogo/lenguaje-claro/verificar` y en `bun run catalogo:verificar-lenguaje`                                         | —   |
| 2026-12-12 | Catálogo: consola con borradores, lista de chequeo, revisión, publicación, retiro, historial e importación; usuarios de prueba solo con `CATALOGO_USUARIOS_PRUEBA=true`                                           | —   |
| 2026-12-12 | Catálogo: API de lectura (`CatalogoApi`): ejes, competencias, contenidos con filtros, detalle, protocolo con casos y casos; `bun run dev` la sirve con la semilla                                                 | —   |
| 2026-12-12 | Catálogo: el equipo revisó la semilla completa; las 58 entradas quedan publicadas                                                                                                                                 | —   |
| 2026-12-12 | Catálogo: los otros 25 protocolos del Manual V3 como borradores en revisión (extracción semiautomática corregida a mano)                                                                                          | —   |
| 2026-12-12 | Catálogo: las 6 competencias del Manual V3 (no 8), cargador `bun run catalogo:cargar` y semilla de la demo extraída del PDF, pendiente de revisión                                                                | —   |
| 2026-12-12 | Base de datos del catálogo en `packages/catalogo`: migraciones, matriz 2026, reglas como restricciones de Postgres y repositorios, con 19 pruebas                                                                 | —   |
| 2026-12-12 | Contrato del catálogo en `packages/domain/catalogo`: matriz, contenido, permisos de uso, flujo de aprobación, regla del PIN y eventos, con 37 pruebas                                                             | —   |
| 2026-12-12 | Alcance y plan del catálogo de contenidos, y ADR 0002 propuesta (Postgres y Azure)                                                                                                                                | —   |
| 2026-12-12 | Sistema de diseño: colores de Bogotá, Figtree, los 4 componentes con estilo propio, 19 nuevos y una página de muestra                                                                                             | —   |
| 2026-12-12 | Resumen del Manual de Servicio a la Ciudadanía V3 como referencia de investigación                                                                                                                                | #11 |
| 2026-12-12 | Transcripción en la práctica, encuestas de satisfacción para medir la atención real, HU-08 descartada y avisos por WhatsApp (HU-04, HU-18, HU-20), con contrato y pruebas                                         | —   |
| 2026-12-12 | README del proyecto y normas que aplican (MIPG, Ley 1581, CONPES D.C. 42)                                                                                                                                         | —   |
| 2026-12-12 | Reglas de negocio en un solo documento y `AGENTS.md` más corto                                                                                                                                                    | #6  |
| 2026-12-12 | Regla de notas de estado para personas y agentes                                                                                                                                                                  | #5  |
| 2026-12-12 | Guías de Kapso (WhatsApp) para agentes; no cambian la aplicación                                                                                                                                                  | #3  |
| 2026-12-12 | Gobernanza, fuentes, guía de agentes y el "no" bien explicado                                                                                                                                                     | #4  |
| 2026-12-12 | Seis comportamientos del feedback y reporte de trámites                                                                                                                                                           | #2  |
| 2026-12-12 | Propuesta, historias y casos                                                                                                                                                                                      | #1  |
