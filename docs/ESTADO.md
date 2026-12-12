# Estado y novedades

**Actualizado:** 2026-12-12, noche · **Entrega:** 13 de diciembre, 1:00 PM (Bogotá)

## Dónde vamos

| Parte                                    | Estado                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------- |
| Propuesta, historias, casos y gobernanza | Hecho                                                                           |
| Base técnica (web, API, contrato)        | Hecho: ejemplo inicial + cliente ClickHouse y carga `.env` por stage en Alchemy |
| Producto (`HU-01` a `HU-19`)             | Sin empezar en este repositorio                                                 |
| Publicación en Cloudflare                | Pendiente probar con `.env` y credenciales de Cloudflare/ClickHouse             |

## Qué sigue

1. Compartir el `.env` con las credenciales de ClickHouse Cloud (`CLICKHOUSE_URL`, `CLICKHOUSE_DATABASE`, `CLICKHOUSE_USER`, `CLICKHOUSE_PASSWORD`).
2. Ejecutar `bun run db:bootstrap` (y con `CLICKHOUSE_DATABASE=govtech_prod`) para crear `govtech_dev` y `govtech_prod` en ClickHouse Cloud.
3. Cerrar las [decisiones abiertas](gobernanza.md#decisiones-abiertas), incluidas encuestas de satisfacción y proveedor de WhatsApp.
4. Construir [HU-02](backlog/historias.md), doña Gloria por texto.

## Bloqueos

- El servicio `My first service` en ClickHouse Cloud tiene deshabilitado "Allow MCP calls" (`403`) para consultas por MCP.
- Falta acordar quién pone la llave de Claude.
- Falta acordar quién responde por los datos de la demo.

## Novedades

La más reciente arriba. Una línea por cambio.

| Fecha      | Qué cambió                                                                                                                                                                | PR  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| 2026-12-12 | Conexión HTTP tipada a ClickHouse en `@govtech/api`, carga de `.env` / `.env.<stage>` en `@govtech/infra` y bootstrap SQL reproducible (`sql/`, `bun run db:bootstrap`)   | #10 |
| 2026-12-12 | Transcripción en la práctica, encuestas de satisfacción para medir la atención real, HU-08 descartada y avisos por WhatsApp (HU-04, HU-18, HU-20), con contrato y pruebas | —   |
| 2026-12-12 | README del proyecto y normas que aplican (MIPG, Ley 1581, CONPES D.C. 42)                                                                                                 | —   |
| 2026-12-12 | Reglas de negocio en un solo documento y `AGENTS.md` más corto                                                                                                            | #6  |
| 2026-12-12 | Regla de notas de estado para personas y agentes                                                                                                                          | #5  |
| 2026-12-12 | Guías de Kapso (WhatsApp) para agentes; no cambian la aplicación                                                                                                          | #3  |
| 2026-12-12 | Gobernanza, fuentes, guía de agentes y el "no" bien explicado                                                                                                             | #4  |
| 2026-12-12 | Seis comportamientos del feedback y reporte de trámites                                                                                                                   | #2  |
| 2026-12-12 | Propuesta, historias y casos                                                                                                                                              | #1  |
