# Líderes de entidad

El **líder de entidad** acompaña a los servidores de su entidad: ve cómo va la entidad en totales y
crea sesiones y cursos para su equipo con contenido ya aprobado, con ayuda de una recomendación por
IA. Es un rol nuevo (`lider`), junto a servidor, entrenador y administrador.

**Estado:** construido con datos de demostración. Cuenta de prueba: `lider@bogota.gov.co`, en la
Secretaría General, con cinco servidores de prueba en la misma entidad.

## Reglas

1. **Entidad:** el administrador asigna cada persona a su entidad en **Gestión de usuarios**. Un
   líder sin entidad no puede crear nada.
2. **Qué ve el líder (regla 1 de [reglas.md](reglas.md)):**
   - Totales de su entidad: quiénes practicaron en 30 días, contenidos completados, asistencias e
     insignias, y los temas por reforzar. **Solo desde 5 servidores**; con menos no se muestran.
   - En las sesiones y cursos que él creó: nombre de cada persona y su participación (inscrita,
     en espera, asistió, no asistió).
   - **Nunca** resultados del simulador, Cuéntame, racha ni avance individual en la ruta.
3. **Contenido:** solo el publicado que el equipo EHS habilita para líderes en **Contenido para
   líderes**. Si un contenido se retira del catálogo, deja de estar disponible.
4. **Qué crea:** sesiones presenciales, sesiones virtuales en vivo y **cursos de autoestudio**. Un
   curso es una sesión de autoestudio con contenidos en orden: se completa al terminarlos dentro de
   las fechas y cuenta para el PIN como sesión.
5. **Aprobación:** las sesiones **presenciales** quedan "Espera aprobación" hasta que un entrenador o
   administrador las apruebe en **Programar sesiones**. Si no se aprueban, el líder ve el motivo.
   Los cursos y las sesiones virtuales se abren de inmediato, porque usan contenido ya aprobado.
6. **Alcance:** lo que crea el líder solo lo ven y lo toman los servidores de su entidad. Un líder no
   ve ni gestiona sesiones de otras entidades.

## Recomendación por IA

El líder escribe qué quiere fortalecer y qué quiere crear. Recibe un título, un tema y los
contenidos, que puede ajustar antes de programar.

- Con `AZURE_FOUNDRY_API_KEY` configurada, la propuesta la arma el modelo de Azure Foundry. Recibe
  solo el objetivo (con los datos personales ocultos), los temas por reforzar de la entidad y la
  lista de contenidos habilitados; nunca datos de personas.
- Todo id que el modelo devuelva se valida contra la lista habilitada: lo que no esté se descarta
  (regla 3: no se inventa contenido).
- Sin llave, o si el modelo no responde, se usan **reglas**: el tema cuyo contenido se relaciona más
  con el objetivo; si no hay relación, el tema menos practicado con al menos dos contenidos. La
  pantalla dice si la propuesta viene de la IA o de las reglas.

## Dónde está en el código

| Parte                                        | Archivo                                                                                |
| -------------------------------------------- | -------------------------------------------------------------------------------------- |
| Rol `lider`                                  | [`packages/domain/src/auth.ts`](../../packages/domain/src/auth.ts)                     |
| Contrato del líder                           | [`packages/domain/src/catalogo/lider.ts`](../../packages/domain/src/catalogo/lider.ts) |
| Entidades, contenido habilitado y aprobación | [`0007_lideres.ts`](../../packages/catalogo/src/migraciones/0007_lideres.ts)           |
| Servicio (totales, reglas de recomendación)  | [`packages/catalogo/src/lider.ts`](../../packages/catalogo/src/lider.ts)               |
| Recomendación con IA                         | [`apps/api/src/recomendador.ts`](../../apps/api/src/recomendador.ts)                   |
| Panel del líder                              | [`apps/web/src/lider/panel-lider.tsx`](../../apps/web/src/lider/panel-lider.tsx)       |
| Contenido para líderes (equipo EHS)          | [`contenido-lideres.tsx`](../../apps/web/src/catalogo/contenido-lideres.tsx)           |

## Pendiente

- Que el líder edite una sesión ya creada (hoy la cancela y crea otra).
- Avisar al líder cuando aprueban o rechazan su sesión.
- Entidades reales: hoy hay cuatro de ejemplo en la migración 7.
