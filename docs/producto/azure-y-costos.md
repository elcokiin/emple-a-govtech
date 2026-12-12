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

- **WhatsApp avisa, la web entrena.** Un aviso con enlace cuesta 67 al mes en el despliegue; toda la práctica por WhatsApp, 739. En ambos casos se suma Meta.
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
