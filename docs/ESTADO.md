# Estado y novedades

**Actualizado:** 2026-12-12, noche (rama de WhatsApp con `main` al día) · **Entrega:** 13 de diciembre, 1:00 PM (Bogotá)

## Dónde vamos

| Parte                                    | Estado                                                                                                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Propuesta, historias, casos y gobernanza | Hecho                                                                                                                                                          |
| Base técnica (web, API, contrato)        | Hecho: solo el ejemplo inicial                                                                                                                                 |
| Sistema de diseño (tema y componentes)   | Hecho: por revisar con el equipo                                                                                                                               |
| Catálogo de contenidos                   | C1 a C10 hechos: contrato, base, semilla, API, consola, permisos, archivos en Azure, microcursos y pantallas en `catalogo.html`; falta C11 (contenido de demo) |
| Producto (`HU-01` a `HU-21`)             | HU-18 y base de HU-21 en paquetes propios (`@govtech/whatsapp`, `@govtech/asistente`) con Azure Foundry y soporte MCP; falta conectar MCP de corpus            |
| Publicación en Cloudflare                | Hecho: API y web publicadas en `live_cokiin`                                                                                                                   |

## Qué sigue

1. Cerrar las [decisiones abiertas](gobernanza.md#decisiones-abiertas), incluidas las nuevas:
   alcance de WhatsApp, consumo de la base documental, historial y proveedor.
2. Terminar HU-18: esperar la aprobación de la plantilla `recordatorio_practica` y probar el aviso
   real con un servidor. El webhook ya está registrado contra la URL publicada.
3. Definir cómo se ingiere y se consulta el corpus de Cuidadores de la Confianza (`../govtech-docs`)
   para que [HU-21](backlog/historias.md) pueda responder con fuente. El alcance está en
   [`producto/whatsapp.md`](producto/whatsapp.md).
4. Construir [HU-02](backlog/historias.md), doña Gloria por texto.
5. Conectar el asistente a la base documental: hoy responde sin fuente y puede inventar plazos.
   Ver [`producto/azure-y-costos.md`](producto/azure-y-costos.md#verificado-con-la-cli-2026-12-12).
6. Conectar `@govtech/juez` al recorrido real de práctica cuando exista HU-02 (hoy solo API y pantalla de muestra).
7. Revisar los textos del resultado con una persona con experiencia en servicio.
8. Abrir el PR de `feat/hu-03-resultado` (la rama es local y no está publicada).

## Bloqueos

- **DeepSeek en Foundry tiene cuota 0** en la suscripción de estudiante: no se puede desplegar con
  `Azure for Students`. Se necesita una suscripción de pago o una aprobación de cuota.
  Detalle y evidencia en [`producto/azure-y-costos.md`](producto/azure-y-costos.md#verificado-con-la-cli-2026-12-12).
- Falta acordar quién pone la llave de Claude.
- Falta acordar quién responde por los datos de la demo.
- HU-18: la plantilla de Meta sigue en revisión (`PENDING`) y falta enviar el aviso real de prueba.
- HU-21: sin definir la ingesta y la consulta del corpus, el asistente no puede responder con fuente.
  La base documental existe en `../govtech-docs`, pero no está conectada.
- Avisos a BSUID: se rechazan sin una preferencia guardada. Falta definir cómo se registra el
  consentimiento de quien solo tiene nombre de usuario.
- Catálogo: falta que Diego apruebe Postgres y Azure ([ADR 0002](adr/0002-catalogo-postgres-azure.md)).
- Catálogo: los créditos de Azure de la cuenta gratuita vencen a los 30 días de creada.

## Novedades

La más reciente arriba. Una línea por cambio.

| Fecha      | Qué cambió                                                                                                                                                                                                                                       | PR  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- |
| 2026-12-13 | Paquete `@govtech/juez` (HU-03): resultado del servidor, 63 pruebas; ya conectado a `POST /api/resultado` y a la pantalla de muestra «Resultado de la práctica» en `/muestra.html` (datos de demostración), aún no al recorrido real de práctica | —   |
| 2026-12-12 | WhatsApp y asistente en paquetes propios (`@govtech/whatsapp`, `@govtech/asistente`): el asistente usa Azure Foundry y servidores MCP (`MCP_SERVERS`); los avisos se desactivan desde la web                                                     | —   |
| 2026-12-12 | La rama de WhatsApp se pone al día con `main`: un solo servidor sirve la API del sistema y la del catálogo, y `bun run dev` levanta ambas                                                                                                        | —   |
| 2026-12-12 | Asistente con modelo desplegado en Foundry: `POST /api/asistente` con la llave solo en el servidor; hoy usa `gpt-oss-120b` porque DeepSeek tiene cuota 0                                                                                         | —   |
| 2026-12-12 | Alcance de WhatsApp ampliado: asistente con fuente + avisos para servidores, práctica en la web y hueco de ingesta del corpus documentado en [`producto/whatsapp.md`](producto/whatsapp.md)                                                      | —   |
| 2026-12-12 | HU-18 publicada en Cloudflare: API y web en Workers, opt-in durable en KV y webhook de Kapso firmado y entregando `200`                                                                                                                          | —   |
| 2026-12-12 | HU-18 con soporte de BSUID (usuarios con nombre de usuario de WhatsApp): baja y envío por `business_scoped_user_id`                                                                                                                              | —   |
| 2026-12-12 | HU-18 responde automáticamente el enlace de la práctica a cualquier mensaje entrante; después de SALIR no envía nada                                                                                                                             | —   |
| 2026-12-12 | HU-18: avisos por WhatsApp con Kapso (contrato, API, webhook firmado, plantilla y pruebas) según [`docs/producto/avisos-whatsapp.md`](producto/avisos-whatsapp.md)                                                                               | —   |
| 2026-12-12 | Tiempo de respuesta de la voz: meta de menos de 2 s hasta que suena doña Gloria (HU-04, criterio 6) y reglas para lograrlo                                                                                                                       | #16 |
| 2026-12-12 | Silenciar el micrófono a mitad de frase ya no borra lo dicho: se suma a lo que se diga al reactivarlo (HU-04, criterio 5)                                                                                                                        | #15 |
| 2026-12-12 | Personaje animado para la práctica por voz (HU-04): cara ilustrada que habla, escucha, piensa y parpadea, en la página de muestra                                                                                                                | #14 |
| 2026-12-12 | Se descarta ClickHouse/Postgres: la demo queda con los manuales y la configuración del despliegue en Workers                                                                                                                                     | #13 |
| 2026-12-12 | Demo desplegada en Cloudflare (`*.workers.dev`) con store de estado propio `govtech-state`                                                                                                                                                       | #13 |
| 2026-12-12 | Catálogo: navegación como el prototipo: inicio con 4 tareas y "Ver como", migas de pan en cada pantalla, matriz como menú lateral en Explorar, "Revisión y permisos" y "Registrar contenido" en pantallas propias                                | —   |
| 2026-12-12 | Catálogo: pantallas para ver material y microcursos con avance, registrar material con archivo y permiso, armar microcursos y bandeja de permisos                                                                                                | —   |
| 2026-12-12 | Catálogo: microcursos con lecciones publicadas, progreso del cuidador sin duplicados y con reglas de completado, regla del PIN vigente y videos de YouTube validados                                                                             | —   |
| 2026-12-12 | Catálogo: archivos de material con carga directa a Azure Blob por enlace firmado, procesamiento (tipo real, tamaño, SHA-256, páginas) y lectura firmada; cuenta de almacenamiento creada en East US                                              | —   |
| 2026-12-12 | Catálogo: permisos de uso con evidencia, renovación y revocación como versiones, titular de autorización de imagen cifrado y revisión diaria de vencimientos                                                                                     | —   |
| 2026-12-12 | Catálogo: pantallas en `/catalogo.html` para explorar temas y protocolos, revisar en la consola y registrar tarjetas con un asistente de 3 pasos                                                                                                 | —   |
| 2026-12-12 | Catálogo: verificador de lenguaje claro (sección 6.4) en la lista de chequeo, en `POST /api/catalogo/lenguaje-claro/verificar` y en `bun run catalogo:verificar-lenguaje`                                                                        | —   |
| 2026-12-12 | Catálogo: consola con borradores, lista de chequeo, revisión, publicación, retiro, historial e importación; usuarios de prueba solo con `CATALOGO_USUARIOS_PRUEBA=true`                                                                          | —   |
| 2026-12-12 | Catálogo: API de lectura (`CatalogoApi`): ejes, competencias, contenidos con filtros, detalle, protocolo con casos y casos; `bun run dev` la sirve con la semilla                                                                                | —   |
| 2026-12-12 | Catálogo: el equipo revisó la semilla completa; las 58 entradas quedan publicadas                                                                                                                                                                | —   |
| 2026-12-12 | Catálogo: los otros 25 protocolos del Manual V3 como borradores en revisión (extracción semiautomática corregida a mano)                                                                                                                         | —   |
| 2026-12-12 | Catálogo: las 6 competencias del Manual V3 (no 8), cargador `bun run catalogo:cargar` y semilla de la demo extraída del PDF, pendiente de revisión                                                                                               | —   |
| 2026-12-12 | Base de datos del catálogo en `packages/catalogo`: migraciones, matriz 2026, reglas como restricciones de Postgres y repositorios, con 19 pruebas                                                                                                | —   |
| 2026-12-12 | Contrato del catálogo en `packages/domain/catalogo`: matriz, contenido, permisos de uso, flujo de aprobación, regla del PIN y eventos, con 37 pruebas                                                                                            | —   |
| 2026-12-12 | Alcance y plan del catálogo de contenidos, y ADR 0002 propuesta (Postgres y Azure)                                                                                                                                                               | —   |
| 2026-12-12 | Sistema de diseño: colores de Bogotá, Figtree, los 4 componentes con estilo propio, 19 nuevos y una página de muestra                                                                                                                            | —   |
| 2026-12-12 | Resumen del Manual de Servicio a la Ciudadanía V3 como referencia de investigación                                                                                                                                                               | #11 |
| 2026-12-12 | Transcripción en la práctica, encuestas de satisfacción para medir la atención real, HU-08 descartada y avisos por WhatsApp (HU-04, HU-18, HU-20), con contrato y pruebas                                                                        | —   |
| 2026-12-12 | README del proyecto y normas que aplican (MIPG, Ley 1581, CONPES D.C. 42)                                                                                                                                                                        | —   |
| 2026-12-12 | Reglas de negocio en un solo documento y `AGENTS.md` más corto                                                                                                                                                                                   | #6  |
| 2026-12-12 | Regla de notas de estado para personas y agentes                                                                                                                                                                                                 | #5  |
| 2026-12-12 | Guías de Kapso (WhatsApp) para agentes; no cambian la aplicación                                                                                                                                                                                 | #3  |
| 2026-12-12 | Gobernanza, fuentes, guía de agentes y el "no" bien explicado                                                                                                                                                                                    | #4  |
| 2026-12-12 | Seis comportamientos del feedback y reporte de trámites                                                                                                                                                                                          | #2  |
| 2026-12-12 | Propuesta, historias y casos                                                                                                                                                                                                                     | #1  |
