# Estado y novedades

**Actualizado:** 2026-12-12, noche · **Entrega:** 13 de diciembre, 1:00 PM (Bogotá)

## Dónde vamos

| Parte                                    | Estado                           |
| ---------------------------------------- | -------------------------------- |
| Propuesta, historias, casos y gobernanza | Hecho                            |
| Base técnica (web, API, contrato)        | Hecho: solo el ejemplo inicial   |
| Sistema de diseño (tema y componentes)   | Hecho: por revisar con el equipo |
| Producto (`HU-01` a `HU-19`)             | Sin empezar en este repositorio  |
| Publicación en Cloudflare                | Hecho: demo en `workers.dev`     |

## Qué sigue

1. Cerrar las [decisiones abiertas](gobernanza.md#decisiones-abiertas), incluidas las nuevas: encuestas de satisfacción y proveedor de WhatsApp.
2. Construir [HU-02](backlog/historias.md), doña Gloria por texto.
3. Conectar `@govtech/juez` a la pantalla de Resultado cuando exista el recorrido principal.
4. Revisar los textos del resultado con una persona con experiencia en servicio.
5. Abrir el PR de `feat/hu-03-resultado` (la rama es local y no está publicada).

## Bloqueos

- Falta acordar quién pone la llave de Claude.
- Falta acordar quién responde por los datos de la demo.

## Novedades

La más reciente arriba. Una línea por cambio.

| Fecha      | Qué cambió                                                                                                                                                                                   | PR  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| 2026-12-12 | Paquete `@govtech/juez` (HU-03): convierte el juicio interno en el resultado del servidor (una fortaleza, hasta dos mejoras). 56 pruebas; sin conectar a pantalla ni API; textos en borrador | —   |
| 2026-12-12 | Tiempo de respuesta de la voz: meta de menos de 2 s hasta que suena doña Gloria (HU-04, criterio 6) y reglas para lograrlo                                                                   | #16 |
| 2026-12-12 | Silenciar el micrófono a mitad de frase ya no borra lo dicho: se suma a lo que se diga al reactivarlo (HU-04, criterio 5)                                                                    | #15 |
| 2026-12-12 | Personaje animado para la práctica por voz (HU-04): cara ilustrada que habla, escucha, piensa y parpadea, en la página de muestra                                                            | #14 |
| 2026-12-12 | Se descarta ClickHouse/Postgres: la demo queda con los manuales y la configuración del despliegue en Workers                                                                                 | #13 |
| 2026-12-12 | Demo desplegada en Cloudflare (`*.workers.dev`) con store de estado propio `govtech-state`                                                                                                   | #13 |
| 2026-12-12 | Sistema de diseño: colores de Bogotá, Figtree, los 4 componentes con estilo propio, 19 nuevos y una página de muestra                                                                        | —   |
| 2026-12-12 | Resumen del Manual de Servicio a la Ciudadanía V3 como referencia de investigación                                                                                                           | #11 |
| 2026-12-12 | Transcripción en la práctica, encuestas de satisfacción para medir la atención real, HU-08 descartada y avisos por WhatsApp (HU-04, HU-18, HU-20), con contrato y pruebas                    | —   |
| 2026-12-12 | README del proyecto y normas que aplican (MIPG, Ley 1581, CONPES D.C. 42)                                                                                                                    | —   |
| 2026-12-12 | Reglas de negocio en un solo documento y `AGENTS.md` más corto                                                                                                                               | #6  |
| 2026-12-12 | Regla de notas de estado para personas y agentes                                                                                                                                             | #5  |
| 2026-12-12 | Guías de Kapso (WhatsApp) para agentes; no cambian la aplicación                                                                                                                             | #3  |
| 2026-12-12 | Gobernanza, fuentes, guía de agentes y el "no" bien explicado                                                                                                                                | #4  |
| 2026-12-12 | Seis comportamientos del feedback y reporte de trámites                                                                                                                                      | #2  |
| 2026-12-12 | Propuesta, historias y casos                                                                                                                                                                 | #1  |
