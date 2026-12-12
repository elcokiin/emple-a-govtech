# Casos y ciudadanos simulados

El [capítulo III del Manual de Servicio V3](https://www.gobiernobogota.gov.co/sites/default/files/2026-07/Manual%20de%20Servicio%20a%20la%20Ciudadan%C3%ADa%20del%20Distrito%20Capital%20Versi%C3%B3n%203_cap_3_protocolos_casos.pdf) (noviembre de 2025) trae **25 protocolos: 15 por tipo de ciudadano y 10 ante situaciones específicas**, con 25 casos prácticos (el de comunidades étnicas trae dos y el de congestión, ninguno). Son la base del simulador.

| Archivo                                              | Contenido                                                               |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| [1-casos-del-manual.md](1-casos-del-manual.md)       | C01 a C25: quién llega, qué pide el Manual y qué error evitar           |
| [2-casos-borde.md](2-casos-borde.md)                 | E01 a E37: lo que se sale del libreto                                   |
| [3-usuarios-sinteticos.md](3-usuarios-sinteticos.md) | U01 a U26: perfil, flujo y variaciones de cada ciudadano                |
| `usuarios.json`                                      | Los mismos usuarios, para el simulador. **Es la fuente: se edita aquí** |
| `variantes.py`                                       | Revisa los datos, regenera el archivo 3 y crea variantes                |

## Dos formas de practicar

- **Conversación:** la IA hace de ciudadano.
- **Decisión:** tarjetas con opciones y texto fijo, sin IA actuando. Se usa en violencia, emergencias, fallecimiento, enfermedad súbita y sobrecarga del servidor.

## Reglas de la simulación

1. **El grupo no define el carácter.** El ánimo depende de la situación; la forma de hablar varía al azar. Ninguno se asigna por el grupo poblacional.
2. **Sin caricaturas.** No se imitan acentos ni se exageran discapacidades.
3. **El personaje no anuncia su condición** si no viene al caso. El servidor pregunta, no supone.
4. **No se inventan requisitos.** Si el dato del trámite no está en el cerebro, se rotula "dato de demostración".
5. **No se representa** a menores víctimas, agresiones sexuales ni autolesión.
6. **Siempre se puede parar,** sin penalización.
7. Antes de usarlo con servidores reales, los perfiles los revisan personas de cada grupo y el equipo de Cuidadores.
