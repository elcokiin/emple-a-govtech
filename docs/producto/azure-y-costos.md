# Arquitectura en Azure y costos

Esta es la **propuesta de despliegue para la Alcaldía**. La demo puede publicarse con la configuración de Cloudflare que ya trae el repositorio (ver [infraestructura](../infrastructure.md)).

Precios de lista consultados el 12 de diciembre de 2026 en la [API pública de Azure](https://prices.azure.com/api/retail/prices), región East US 2, en USD. No incluyen impuestos, soporte, descuentos ni la tarifa de Meta por WhatsApp. Para recalcular: `python costos.py`.

## Servicios

| Pieza                       | Servicio de Azure                               | Precio de lista                                        |
| --------------------------- | ----------------------------------------------- | ------------------------------------------------------ |
| Página web                  | Static Web Apps Standard                        | 9 al mes                                               |
| API en Node.js              | Container Apps + Container Registry             | según uso; registro ~5 al mes                          |
| Base de datos y panel       | PostgreSQL Flexible Server                      | B1ms 0,017/hora; B2s 0,068/hora; disco 0,115/GB al mes |
| Voz a texto                 | Azure Speech, transcripción rápida              | 0,36 por hora de audio (tiempo real: 1,00)             |
| Voz de doña Gloria          | Azure Speech, voz neuronal `es-CO-SalomeNeural` | 15 por millón de caracteres                            |
| Ocultar datos personales    | Azure Language                                  | 1 por cada 1.000 registros                             |
| IA                          | Claude en Microsoft Foundry, alojado en Azure   | por tokens, según modelo                               |
| WhatsApp                    | Azure Communication Services                    | 0,005 por mensaje + tarifa de Meta                     |
| Llaves y registros técnicos | Key Vault y Log Analytics                       | ~1 y 0 a 14 al mes                                     |

## Costo mensual estimado

| Modelo de Claude | Piloto: 100 servidores | Despliegue: 1.600 certificados | Por certificado |
| ---------------- | ---------------------- | ------------------------------ | --------------- |
| Opus 5.5         | 234                    | 2.079                          | 1,30            |
| Sonnet 5.5       | 171                    | 1.371                          | 0,86            |
| Haiku 5.5        | 111                    | 699                            | 0,44            |

**Supuestos nuestros:** los 100 del piloto están activos; en el despliegue, 1.120 de 1.600 (70 %). Cada activo hace 12 prácticas y analiza 4 atenciones de 5 minutos al mes. Cada práctica usa 1 minuto de voz del servidor, 600 caracteres de doña Gloria, 15.000 tokens de entrada y 1.500 de salida. Hay que medirlos con el prototipo.

## Decisiones

- **WhatsApp avisa y responde; la web entrena.** Un aviso con enlace cuesta 67 al mes en el despliegue. El asistente con fuente agrega consultas y cambia el volumen: falta recalcularlo. El escenario de toda la práctica por WhatsApp (739) queda descartado. En todos los casos se suma Meta.
- **Sin ClickHouse por ahora.** Unos 18.000 eventos al mes los maneja PostgreSQL. ClickHouse queda como opción de crecimiento.
- **Modelo:** comparar los tres con las mismas conversaciones antes de elegir. Es lo que más mueve el costo.

## Datos

- Azure Speech no guarda el audio ni el texto en tiempo real ni en transcripción rápida ([Microsoft](https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/speech-service/speech-to-text/data-privacy-security)).
- Con Claude "Hosted on Azure", los textos no salen de Azure. Anthropic sigue siendo el operador y quien procesa los datos ([Microsoft](https://learn.microsoft.com/en-us/azure/foundry/foundry-models/concepts/claude-models-hosting-comparison)).
- El procesamiento de Claude sería global o en Estados Unidos, no en Colombia. Falta validarlo con la parte jurídica.

## Por verificar

- **Suscripción de la Alcaldía.** Claude en Foundry no admite suscripciones gratuitas, de estudiante, con créditos ni compradas por un revendedor (CSP).
- Que Anthropic venda Claude en Foundry a cuentas de Colombia.
- Tarifa de Meta para Colombia. Meta anuncia un alza desde el 1 de enero de 2027.
- Región que exige la Alcaldía. En Brazil South, el cómputo de PostgreSQL cuesta el doble.

## Verificado con la CLI (2026-12-12)

Probamos desplegar un modelo en la suscripción `Azure for Students` del equipo, con recurso
`govtech-ai-foundry` (AIServices S0, `eastus`).

- **Regiones.** La suscripción de estudiante solo admite algunas regiones: `eastus2` se rechaza por
  política y `eastus` funciona. No es lo que asume la tabla de arriba.
- **DeepSeek no se puede desplegar aquí.** `DeepSeek-V4.1-Flash-1017` aparece en el catálogo
  (`GlobalStandard`, Preview, versión `2026-10-17`), pero la cuota es `0 / 0` para todos los
  DeepSeek en todas las regiones probadas. Los créditos no son el problema: falta la cuota por
  modelo, que es un permiso aparte.
- **Sí hay cuota para otros modelos.** `gpt-oss-120b` (15000 RPM), `gpt-4o-mini` (2000),
  `gpt4.1-mini` y `gpt-5-nano` (5000), `claude-sonnet-5` (80) y `claude-opus-5-5` (40). Esto
  contradice el punto sobre Claude y suscripciones de estudiante: conviene probarlo antes de
  descartarlo.
- **Precio de DeepSeek.** V4.1 Flash Global: 0,30 por millón de tokens de entrada y 1,20 de salida;
  caché 0,006. Más barato que cualquier Claude de la tabla.
- **Idioma.** La ficha oficial del modelo declara `en` y `zh`. El producto es en español: hay que
  medirlo con las conversaciones del piloto antes de elegir.

Mientras se consigue cuota de DeepSeek, la app usa `gpt-oss-120b` desplegado con el nombre
`asistente`. Cambiar de modelo es cambiar el deployment, no el código.
