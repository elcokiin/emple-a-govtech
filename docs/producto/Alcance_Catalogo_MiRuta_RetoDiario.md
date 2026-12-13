# Alcance detallado: Catálogo de contenidos (E02), Mi Ruta (E03) y Reto Diario (E04)

> **Proyecto:** Ruta del Cuidador, reto Cuidadores de la Confianza (Campus de Innovación 2026).
> **Documentos base:** [Backlog_y_Arquitectura_Cuidadores_de_la_Confianza.md](Backlog_y_Arquitectura_Cuidadores_de_la_Confianza.md) (historias HU-02.x, 03.x y 04.x) y `Manual_de_servicio_V3.pdf` (115 páginas, capítulos I a III).
> **Para:** el equipo de 4 personas. Este documento fija qué construye esta parte, qué contratos ofrece a las demás y qué recibe de ellas.
> **Estado:** borrador para acordar en equipo (12-dic-2026). **Revisión 4 (decisiones del equipo):** D1 el microcurso pesa en el PIN con un peso parametrizable; D2 en la demo los videos se simulan con enlaces a YouTube; D3 cada material lleva un registro auditable de su permiso de uso; D4 los pesos del PIN arrancan con los valores sugeridos; D5 el permiso se respalda con una evidencia que sube quien configura el material o curso, bajo su responsabilidad. **Revisión 2:** el catálogo se clasifica con la **Matriz de eje temático 2026** (sección 3.1). **Revisión 3:** el catálogo permite **crear y registrar contenido nuevo**: microcursos y material didáctico (video, presentación, documento, imagen, audio o enlace) (sección 3.7).

---

## 1. En una frase

**El catálogo** convierte el Manual V3 en contenido estructurado (protocolos, casos y tarjetas) y permite al equipo EHS **registrar contenido nuevo**: microcursos, videos, presentaciones y otro material didáctico. **El Reto Diario** lo hace practicar 5 minutos al día con repetición espaciada. **Mi Ruta** le muestra a cada cuidador dónde está: trayectoria, radar de competencias, avance por eje temático, avance hacia el PIN y qué hacer hoy.

Todo contenido se clasifica con la **Matriz de eje temático 2026** de la DDCS: **3 ejes temáticos → 8 temas específicos → subtemas por ciclo**, para una población objetivo y unas modalidades. Las **8 competencias del Manual** son otra dimensión, transversal: el eje temático dice **qué se enseña**; las competencias, **qué se desarrolla** (radar).

```mermaid
flowchart LR
    M[Manual V3<br/>Cap. I, II y III] --> C[(Catálogo<br/>protocolos, casos, tarjetas,<br/>microcursos y material)]
    N[Equipo EHS registra<br/>videos, presentaciones,<br/>documentos y cursos] -->|carga, revisión<br/>y publicación| C
    C --> R[Reto Diario<br/>3-5 tarjetas + FSRS]
    C --> S[Simulador E05]
    C --> P[Pausa / RAG E06]
    R -->|TarjetaRespondida<br/>RetoCompletado| G[Gamificación E07]
    R --> MR[Mi Ruta<br/>radar, trayectoria, PIN]
    S -->|SimulacionEvaluada| MR
    H[Histórico Power BI<br/>y formularios E14] -->|ActividadImportada| MR
    MR -->|recomendaciones| R
```

---

## 2. Alcance por entrega

### 2.1 Demo del hackathon (MVP-H): lo que sí se construye

| Historia                                             | Alcance MVP (recortado)                                                                                                                                                                                                                              | Puntos backlog → MVP            |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| HU-02.1 Modelo del catálogo                          | Tablas de eje temático, tema específico, subtema, competencia, contenido, protocolo, caso y tarjeta, con jerarquía **eje temático → tema específico → subtema (ciclo) → contenido**, población objetivo, modalidad y versiones (sección 3.1)         | 5 → 5                           |
| HU-02.2 Tarjetas                                     | **Sin editor web:** carga desde JSON con validación, más un **verificador de lenguaje claro** por línea de comandos y endpoint                                                                                                                       | 8 → 3                           |
| HU-02.3 Protocolos                                   | Los **25 protocolos del Cap. III** y los **5 por canal del Cap. II** cargados. **5 revisados a fondo** para la demo; el resto extraídos semi-automáticamente y marcados "en revisión"                                                                | 8 → 5                           |
| HU-03.1 Trayectoria                                  | Línea de tiempo por año con sesiones, retos, simulaciones e histórico importado, **agrupable por eje temático y tema**, con un resumen "avance por eje" (sección 6.7). **Sin PDF de certificado** (lo genera E08 en R1)                              | 5 → 3                           |
| HU-03.2 Radar                                        | Las 8 competencias del Manual con **fórmula simple** (sección 6.2) y la explicación del dato en cada punto                                                                                                                                           | 8 → 5                           |
| HU-03.3 Recomendaciones                              | **Reglas fijas** (sección 6.3), máximo 3 recomendaciones                                                                                                                                                                                             | 8 → 3                           |
| HU-03.5 Avance hacia el PIN                          | Avance ponderado del año sobre el umbral (3 por defecto), con el desglose por tipo de actividad, y fecha de recertificación                                                                                                                          | 3 → 3                           |
| HU-04.1 Reto Diario                                  | De 3 a 5 tarjetas al día, retroalimentación inmediata con cita al Manual, **funciona sin conexión**                                                                                                                                                  | 8 → 8                           |
| HU-04.2 Repetición espaciada                         | **FSRS con la librería `fsrs`** (Python) en lugar de implementarlo                                                                                                                                                                                   | 8 → 5                           |
| **HU-02.8** Registro de material didáctico _(nueva)_ | Formulario web para registrar **video, presentación, documento, imagen, audio o enlace externo**: carga del archivo, clasificación en la matriz, competencias, fuente y lista de chequeo (sección 3.7). **Videos de la demo: enlace a YouTube** (D2) | nueva → 5                       |
| **HU-02.15** Registro del permiso de uso _(nueva)_   | Permisos por material (tipo, titular, alcance, licencia, soporte y vigencia), historial auditable, autorizaciones de imagen protegidas y retiro automático al vencer (sección 3.8, D3)                                                               | nueva → 2                       |
| **HU-03.7** Pesos del PIN parametrizables _(nueva)_  | Tabla de pesos por tipo de actividad (sesión, microcurso, material) con vigencia, y cálculo del avance hacia el PIN con esos pesos (sección 6.6, D1). En el MVP los pesos se cargan por configuración; su edición en la consola es de E08 en R1      | nueva → 2                       |
| **HU-02.9** Procesamiento de archivos _(nueva)_      | Análisis antivirus, **conversión de PPT/PPTX a PDF** para verlo en el celular, miniatura, duración o páginas (sección 6.8)                                                                                                                           | nueva → 3                       |
| **HU-02.10** Microcursos _(nueva, versión simple)_   | Curso = **lista ordenada de lecciones** (material, casos o tarjetas) con objetivo y duración; se completa al terminar todas las lecciones                                                                                                            | nueva → 3                       |
| **HU-02.11** Progreso en el contenido _(nueva)_      | Avance y finalización de cada material o curso por cuidador; alimenta la trayectoria y las horas                                                                                                                                                     | nueva → 3                       |
| **HU-02.12** Flujo de aprobación _(nueva)_           | Estados borrador → en revisión → publicado → retirado, con autor y revisor distintos                                                                                                                                                                 | nueva → 2                       |
| **Total**                                            |                                                                                                                                                                                                                                                      | **61 → 40, más 20 nuevos = 60** |

### 2.2 Piloto (R1)

| Historia            | Alcance                                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| HU-02.2 (completa)  | Editor web de tarjetas con vista previa móvil y verificador de lenguaje claro en vivo                                                              |
| HU-02.4             | Borradores de tarjetas y casos con el agente Autor (servicio de IA, E06), en estado "en revisión"                                                  |
| HU-02.6             | Horas equivalentes por contenido, agregadas por persona, eje temático, tema y año                                                                  |
| HU-02.7             | Grabaciones de los Miércoles de Servicio: se registran como video (HU-02.8), vinculadas a la sesión de origen, con quiz                            |
| HU-02.9 (completa)  | **Subtítulos automáticos** (Azure AI Speech) con revisión humana; video en **streaming adaptativo (HLS)**; descarga sin conexión de PDF e imágenes |
| HU-02.10 (completa) | Microcursos con **módulos**, **evaluación con tarjetas** (aprobar con 80 % o más), prerrequisitos y certificado de finalización interno            |
| HU-02.13 _(nueva)_  | Los **enlaces de entidad** proponen contenido propio (por ejemplo, un video de su punto); el equipo EHS lo revisa antes de publicarlo              |
| HU-02.14 _(nueva)_  | **Estadísticas de uso** por contenido: vistas, finalización, abandono por lección y aciertos de su evaluación                                      |
| HU-03.4             | Ruta de bienvenida con diagnóstico de 5 minutos                                                                                                    |
| HU-03.6             | Rutas sugeridas por combinación y reglas opcionales de composición del certificado (desactivadas por defecto)                                      |
| HU-04.3             | Recordatorios por push, Teams o correo, e invitaciones de calendario vía Graph (con E09 y E14)                                                     |
| HU-04.4             | Retos relámpago segmentados por entidad o rol                                                                                                      |

### 2.3 Fuera de alcance de estas épicas

- Generar certificados y PIN (E08). Mi Ruta solo **muestra** el avance.
- XP, rachas, insignias y ligas (E07). El Reto **emite eventos** y gamificación los consume.
- Ejecutar el simulador y evaluar con rúbrica (E05). Aquí solo se **define y guarda** el caso.
- Búsqueda RAG e indexación de vectores (servicio de IA). Aquí se **publica** el contenido y se emite `ContenidoPublicado`.
- Importar el histórico y los formularios (E14). Mi Ruta **consume** `ActividadImportada`.
- Contenido especializado de aliados (HU-02.5, R2).
- **Cursos largos y su certificación** (por ejemplo, el curso de 48 h de servicio a la ciudadanía): siguen en el **Aula del Saber**. En el catálogo se registran solo como **enlace externo** (sección 3.7).
- Edición de video, autoría de presentaciones e importación de paquetes **SCORM o xAPI** (posible en R2).

---

## 3. Clasificación y contenido semilla

### 3.1 Clasificación: Matriz de eje temático 2026

**Fuente:** hoja _MATRIZ PARA EJE TEMÁTICO 2026_ del archivo `Diagnostico y cronograma de Entrenamiento 2026 (1).xlsx`. Los subtemas por ciclo salen de las hojas _TEMÁTICAS POR CICLO_ y _AGENDAMIENTO POR CICLOS_ del mismo archivo.

**Jerarquía:** **Eje temático** (3) → **Tema específico** (8) → **Subtema** (uno o varios por ciclo) → **Contenido** (protocolo, caso, tarjeta, recurso).

| Eje temático                     | Código  | Tema específico                                       | Ciclo 1: Sensibilización y comprensión                                                                                                                                                                                                                   | Ciclo 2: Uso práctico                                                             | Ciclo 3: Profundización aplicada                          |
| -------------------------------- | ------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------- |
| **Habilidades técnicas**         | TEC-OFE | Conociendo la oferta distrital                        | Requisitos para hacer trámites (polivalente y territorial)                                                                                                                                                                                               | Herramientas tecnológicas para consultar y orientar la oferta (Power BI, IA, CRM) | Manejo de masas en puntos de atención                     |
|                                  | TEC-PRO | Aplicación de protocolos de servicio                  | Manual V3: aspectos generales y protocolos por canal                                                                                                                                                                                                     | Manual V3: enfoques para la atención (protocolos poblacionales)                   | Manual V3: protocolos ante situaciones específicas        |
|                                  | TEC-PET | Gestión de peticiones ciudadanas                      | Generalidades del derecho de petición (normativa, conceptos, términos)                                                                                                                                                                                   | Sistema Distrital de Gestión de Peticiones, Bogotá te Escucha                     | Respuestas con lenguaje claro y calidad de las respuestas |
|                                  | TEC-TEN | Tendencias de servicio a la ciudadanía                | Experiencias inspiradoras · CADES con vocación · Modelo de Seguimiento, Acompañamiento y Evaluación (conceptual)                                                                                                                                         | Las mismas líneas, en implementación                                              | Las mismas líneas, con resultados                         |
|                                  | TEC-COM | Comunicación efectiva y lenguaje claro en el servicio | Lenguaje claro: conceptualización                                                                                                                                                                                                                        | Lenguaje claro: uso práctico (escrito, oral, visual)                              | Lenguaje claro: experiencias significativas               |
|                                  | TEC-VOC | Voces expertas en atención con enfoque diferencial    | Expertos en el servicio                                                                                                                                                                                                                                  | Expertos en el servicio                                                           | Expertos en el servicio y experimentos destacados         |
| **Habilidades socioemocionales** | SOC-SER | Exploración del SER en el servicio                    | Dimensiones del SER · Autogestión (emociones, incertidumbre y alta demanda, primeros auxilios psicológicos, autocuidado) · Comprensión del ciudadano y su contexto (escucha activa, enfoque diferencial, manejo de conflictos, realidades territoriales) | Competencias de quienes prestan servicio (Manual Cap. I §1.3)                     | —                                                         |
| **Habilidades estratégicas**     | EST-LID | Liderazgo en el servicio                              | —                                                                                                                                                                                                                                                        | —                                                                                 | Liderazgo y vocación de servicio                          |

**Atributos transversales (de la matriz)**

| Atributo               | Valor en la matriz 2026                                                      | Cómo se modela                                                                                                                                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Población objetivo** | Servidores y colaboradores públicos del distrito (para todos los temas)      | Campo `poblacion_objetivo` en el tema y en el contenido, con ese valor por defecto. La segmentación fina va en `roles` y `canales` (por ejemplo, agentes telefónicos o gestores territoriales)                         |
| **Modalidad**          | Presencial · Virtual sincrónica · Virtual asincrónica (para todos los temas) | Campo `modalidades[]`. El contenido de la app (tarjetas, casos, lectura de protocolos) es **virtual asincrónico**; las sesiones (E09) son presenciales o sincrónicas; los kits del Planificador (E11) son presenciales |

**Reglas de clasificación**

1. Cada contenido tiene **un tema específico principal**, y su **eje temático se hereda** del tema: no se guarda aparte, para que no se contradigan. Puede tener **hasta 2 temas relacionados**.
2. El **ciclo** y el **subtema** salen del cronograma 2026. Un contenido nuevo sin subtema va al ciclo 1 del tema.
3. Las **competencias** (8 del Manual, con peso) se asignan aparte y alimentan el radar. Ejemplo: _P-2.7 Personas alteradas_ → tema **TEC-PRO** (eje técnico), ciclo 3, con competencias _resolución de conflictos_ y _empatía_; tema relacionado **SOC-SER**.
4. **PreFerias / Ferias a tu Servicio** y **Comunidad de práctica** aparecen en el cronograma pero **no en la matriz**: se tratan como **espacios o formatos de sesión** (E09), clasificados por el tema que trabajan, no como temas del catálogo.

**Del Manual V3 a los temas**

| Parte del Manual                                                | Tema principal · ciclo | Temas relacionados                                                                    |
| --------------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------- |
| Cap. I §1.2, §1.4, §1.5: principios, derechos y deberes, normas | TEC-PRO · 1            | —                                                                                     |
| Cap. I §1.3: las 8 competencias                                 | SOC-SER · 2            | —                                                                                     |
| Cap. I §2.1: accesibilidad                                      | TEC-PRO · 1            | TEC-VOC                                                                               |
| Cap. I §2.2: lenguaje claro e incluyente                        | TEC-COM · 1 y 2        | —                                                                                     |
| Cap. I §3 y §4: enfoques e interseccionalidad                   | TEC-PRO · 2            | TEC-VOC                                                                               |
| Cap. II: 5 protocolos por canal (C-2 a C-5)                     | TEC-PRO · 1            | C-3 telefónico: TEC-COM                                                               |
| Cap. III §1: 15 protocolos poblacionales                        | TEC-PRO · 2            | TEC-VOC (enfoque diferencial)                                                         |
| Cap. III §2: 10 protocolos ante situaciones específicas         | TEC-PRO · 3            | P-2.5, P-2.6 y P-2.7: SOC-SER · P-2.4 Congestión: TEC-OFE (manejo de masas) y EST-LID |

**Cobertura del contenido y vacíos**

| Tema    | ¿Hay contenido en el Manual V3?                                         | Para la demo                                                    |
| ------- | ----------------------------------------------------------------------- | --------------------------------------------------------------- |
| TEC-PRO | Sí, completo (30 protocolos y 26 casos)                                 | 5 protocolos revisados y 12 tarjetas                            |
| TEC-COM | Sí (Cap. I §2.2)                                                        | 4 tarjetas                                                      |
| SOC-SER | Parcial (competencias; primeros auxilios psicológicos en P-2.5 y P-2.6) | 4 tarjetas                                                      |
| TEC-VOC | Parcial (enfoques y protocolos poblacionales)                           | 1 tarjeta                                                       |
| TEC-PET | Casi nada (solo normas citadas)                                         | 2 tarjetas sobre derecho de petición, **a validar con la DDCS** |
| EST-LID | Indirecto (P-2.4 Congestión de usuarios: decisiones del coordinador)    | 1 tarjeta                                                       |
| TEC-OFE | No                                                                      | Ninguna: pedir material a la DDCS                               |
| TEC-TEN | No                                                                      | Ninguna: pedir material a la DDCS                               |

### 3.2 Inventario del Manual V3

| Fuente                             | Qué hay                                                                                                                                                                                             | Cómo se carga                                            |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Cap. I** (p. 1-23)               | Principios del servicio, **8 competencias**, derechos y deberes, accesibilidad, lenguaje claro e incluyente, enfoques (derechos, poblacional-diferencial, territorial, género) e interseccionalidad | Competencias como catálogo maestro; tarjetas de concepto |
| **Cap. II** (p. 24-46)             | Protocolos por canal: **presencial**, **SuperCADE Móvil / Ferias**, **telefónico**, **virtual** y **redes sociales** (uno con caso práctico)                                                        | 5 protocolos tipo `canal`                                |
| **Cap. III §1** (p. 50-95 aprox.)  | **15 protocolos poblacionales**, cada uno con caso práctico (el de comunidad étnica tiene dos)                                                                                                      | 15 protocolos tipo `poblacional`                         |
| **Cap. III §2** (p. 96-115 aprox.) | **10 protocolos ante situaciones específicas**                                                                                                                                                      | 10 protocolos tipo `situacional`                         |
| **Total**                          | **30 protocolos y 26 casos prácticos**                                                                                                                                                              |                                                          |

**Lista de los 25 protocolos del Cap. III**

| Código | Protocolo                                                             | Tipo        |
| ------ | --------------------------------------------------------------------- | ----------- |
| P-1.1  | Personas gestantes, lactantes o con niñas o niños de primera infancia | Poblacional |
| P-1.2  | Niñas, niños y adolescentes                                           | Poblacional |
| P-1.3  | Persona habitante de calle                                            | Poblacional |
| P-1.4  | Fuerza Pública                                                        | Poblacional |
| P-1.5  | Veterano de la Fuerza Pública                                         | Poblacional |
| P-1.6  | Personas con protección personal (escoltas)                           | Poblacional |
| P-1.7  | Personas con animales de compañía, de apoyo o asistencia              | Poblacional |
| P-1.8  | Población migrante, refugiada y retornada                             | Poblacional |
| P-1.9  | Personas mayores                                                      | Poblacional |
| P-1.10 | Personas con discapacidad                                             | Poblacional |
| P-1.11 | Personas de comunidades étnicas                                       | Poblacional |
| P-1.12 | Víctimas del conflicto armado                                         | Poblacional |
| P-1.13 | Personas campesinas                                                   | Poblacional |
| P-1.14 | Sectores sociales LGBTI                                               | Poblacional |
| P-1.15 | Enfoque de género                                                     | Poblacional |
| P-2.1  | Violencia contra la mujer y NNAJ                                      | Situacional |
| P-2.2  | Caída de canales tecnológicos                                         | Situacional |
| P-2.3  | Emergencias internas (apagón, evacuación, alerta de seguridad)        | Situacional |
| P-2.4  | Congestión de usuarios                                                | Situacional |
| P-2.5  | Crisis emocional de la ciudadanía                                     | Situacional |
| P-2.6  | Sobrecarga emocional del servidor                                     | Situacional |
| P-2.7  | Personas alteradas                                                    | Situacional |
| P-2.8  | Fallecimiento en el punto de atención                                 | Situacional |
| P-2.9  | Enfermedades de aparición súbita                                      | Situacional |
| P-2.10 | Personas en estado de embriaguez                                      | Situacional |

Los del Cap. II se codifican como **C-2** (presencial), **C-2.1** (SuperCADE Móvil / Ferias), **C-3** (telefónico), **C-4** (virtual) y **C-5** (redes sociales).

### 3.3 Estructura común de un protocolo (así está en el Manual)

1. **Definición o contexto** (con norma de referencia).
2. **"¿Qué hacer?"**: viñetas de acción, muchas con **frases textuales sugeridas** (✓) y **frases a evitar**. Por ejemplo, en P-2.7: decir "Le estoy escuchando atentamente" y no decir "cálmese".
3. **Caso práctico**: tabla **situación → acción**, con interseccionalidad. Por ejemplo, Rey, habitante de calle de 60 años al que le robaron la cédula; o Esther, víctima del conflicto que llora y graba la atención.
4. **Marco normativo**: normas con enlace.

### 3.4 Los 5 protocolos de la demo (revisión a fondo)

| Protocolo                                   | Tema · ciclo                      | Por qué                                                                      |
| ------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------- |
| **P-2.7 Personas alteradas**                | TEC-PRO · 3 (relacionado SOC-SER) | El caso más pedido; alimenta el simulador y la Pausa                         |
| **P-1.3 Habitante de calle**                | TEC-PRO · 2 (relacionado TEC-VOC) | Ejemplo citado por el equipo de la DDCS ("saludar de puño")                  |
| **P-1.9 Personas mayores**                  | TEC-PRO · 2 (relacionado TEC-VOC) | Caso del ejemplo de la demo                                                  |
| **P-2.6 Sobrecarga emocional del servidor** | TEC-PRO · 3 (relacionado SOC-SER) | Conecta con la Pausa del Cuidador y la bitácora                              |
| **C-3 Canal telefónico**                    | TEC-PRO · 1 (relacionado TEC-COM) | Prioridad por la brecha de trato telefónico (10,4 % de calificaciones bajas) |

### 3.5 Tarjetas semilla para la demo

Unas **24 tarjetas**, repartidas para que **los 3 ejes temáticos** aparezcan en la demo:

| Tema    | Tarjetas | Origen                                                                                               |
| ------- | -------- | ---------------------------------------------------------------------------------------------------- |
| TEC-PRO | 12       | 2 por cada protocolo de la demo y 2 de Cap. I §1.2 y §1.4                                            |
| TEC-COM | 4        | Cap. I §2.2 (lenguaje claro e incluyente)                                                            |
| SOC-SER | 4        | Cap. I §1.3 (competencias) y primeros auxilios psicológicos de P-2.5 y P-2.6                         |
| TEC-PET | 2        | Derecho de petición: tipos de petición y plazos generales. **Validar con la DDCS** antes de publicar |
| TEC-VOC | 1        | Cap. I §3 (enfoque poblacional-diferencial e interseccionalidad)                                     |
| EST-LID | 1        | P-2.4 Congestión de usuarios: qué decide el coordinador                                              |

| Formato            | Ejemplo (del Manual)                                                                                                                                               | Tema        | Competencia                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | --------------------------- |
| Frase correcta     | Un ciudadano grita por la demora. ¿Qué dices? a) "Cálmese, por favor" b) "Le estoy escuchando atentamente" ✔ c) "No grite"                                         | TEC-PRO · 3 | Resolución de conflictos    |
| Verdadero o falso  | "Si una persona habitante de calle extiende la mano, se recomienda evitar el contacto". **Falso**: saludar de puño contra puño o puño contra palma (Cap. III §1.3) | TEC-PRO · 2 | Empatía                     |
| Opción múltiple    | Esther graba la atención con su celular. ¿Qué haces? **No impedirlo**: está amparado en la Ley 1801 de 2016, art. 21 (Cap. III §2.7)                               | TEC-PRO · 3 | Orientación a la ciudadanía |
| Situación → acción | El trámite no es competencia de tu entidad. ¿Qué haces? **Orientar a la entidad correspondiente con coordinación interinstitucional** (Cap. III §1.3)              | TEC-PRO · 2 | Trabajo en equipo           |
| Lenguaje claro     | ¿Cuál frase está en lenguaje claro? (pares del Cap. I §2.2)                                                                                                        | TEC-COM · 1 | Comunicación efectiva       |
| Opción múltiple    | ¿Cuál de estas es una competencia de quien presta servicio a la ciudadanía según el Manual? (Cap. I §1.3)                                                          | SOC-SER · 2 | Aprendizaje continuo        |

Cada tarjeta lleva su **tema y subtema**, su **cita** (por ejemplo, "Manual V3, Cap. III §2.7, p. 59"), una **explicación de 280 caracteres o menos** y entre 1 y 3 competencias con peso.

> **Validar con la DDCS:** en el marco normativo del protocolo P-2.7 aparece "Ley 1755 de 2025". Probablemente es la **Ley 1755 de 2015** (derecho de petición). No usarla en tarjetas hasta confirmarla.

### 3.6 Proceso de carga

1. **Extracción semi-automática** del texto del PDF a borradores JSON por protocolo: definición, qué hacer, frases sugeridas y a evitar, caso, normas y página. El tema y el ciclo se proponen con la tabla "Del Manual V3 a los temas" (sección 3.1).
2. **Revisión humana** de cada borrador, incluida su clasificación; en la demo, al menos los 5 de la sección 3.4.
3. **Carga** con `python -m catalogo.cargar seed/`: valida con Pydantic, hace upsert por `codigo` + `version` y pasa a "publicado" solo lo marcado como revisado.

### 3.7 Registro de contenido nuevo: microcursos y material didáctico

Además del contenido semilla del Manual, el equipo EHS (y en R1 los enlaces de entidad) **crea y registra contenido nuevo** desde la consola. Todo contenido nuevo usa la misma clasificación (sección 3.1), el mismo flujo de aprobación y el mismo seguimiento de progreso.

**Tipos de contenido**

| Tipo                           | Qué es                                                                               | Formatos aceptados                                                                           | Límite sugerido                            | Cómo lo ve el cuidador                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `protocolo`, `caso`, `tarjeta` | Contenido estructurado (secciones 3.2 a 3.5)                                         | JSON o formulario                                                                            | —                                          | Lectura, simulador y Reto Diario                                                         |
| `video`                        | Cápsula, grabación de un Miércoles de Servicio, testimonio                           | Final: MP4 (H.264 y AAC) en Blob o enlace a Stream. **Demo: enlace a YouTube** (decisión D2) | 500 MB; **10 minutos o menos** recomendado | Reproductor con subtítulos                                                               |
| `presentacion`                 | Diapositivas de una sesión o de un experto                                           | PPTX, PPT o PDF                                                                              | 50 MB                                      | Visor de diapositivas (se convierte a PDF); descarga del original si el autor lo permite |
| `documento`                    | Guía, ficha, lectura, protocolo de una entidad                                       | PDF, DOCX                                                                                    | 30 MB                                      | Visor PDF (DOCX se convierte)                                                            |
| `imagen`                       | Infografía, pieza gráfica, afiche                                                    | PNG, JPG, WebP                                                                               | 10 MB                                      | Imagen ampliable con texto alternativo                                                   |
| `audio`                        | Pódcast, ejercicio guiado (por ejemplo, respiración)                                 | MP3, M4A                                                                                     | 50 MB                                      | Reproductor con transcripción                                                            |
| `enlace`                       | Recurso externo: curso del Aula del Saber, página de la oferta distrital, norma      | URL https                                                                                    | —                                          | Abre fuera de la app, con aviso                                                          |
| `curso`                        | **Microcurso**: secuencia ordenada de lecciones (cualquiera de los tipos anteriores) | Se arma en la consola                                                                        | **2 horas o menos y 12 lecciones o menos** | Lista de lecciones con avance                                                            |

**Videos: arquitectura final y demo (decisión D2)**

|                                            | Arquitectura final                                                                 | Demo del hackathon                                                                              |
| ------------------------------------------ | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Cápsulas cortas (10 minutos o menos)       | Archivo MP4 en **Blob Storage**, procesado (sección 6.8) y servido con URL firmada | **Enlace a YouTube** (video público o no listado, con su permiso registrado)                    |
| Grabaciones largas (Miércoles de Servicio) | **Enlace a Microsoft Stream** con acceso por Entra ID                              | Enlace a YouTube                                                                                |
| Reproducción en la app                     | Reproductor propio (HLS en R1)                                                     | Reproductor embebido de YouTube (`youtube-nocookie.com`)                                        |
| Avance (80 % para completar)               | Eventos del reproductor propio                                                     | **API del reproductor de YouTube** (tiempo actual y duración); si no responde, botón "Ya lo vi" |

- El código usa una interfaz **`VideoProvider`** con tres adaptadores: `BlobVideoProvider` y `StreamVideoProvider` (final) y `YouTubeVideoProvider` (demo). Cambiar de uno a otro es configuración, como con el puerto del Aula del Saber.
- Para la demo, la política de contenido de la PWA permite `youtube-nocookie.com` solo en el reproductor de video.
- En la demo no se suben archivos de video: la carga y el procesamiento de archivos se prueban con presentaciones, documentos e imágenes.

**Microcursos y su frontera con el Aula del Saber**

- Un **microcurso** de la Ruta es corto (2 horas o menos), práctico y ligado a un tema y ciclo de la matriz. Ejemplo: "Atender a una persona alterada en 4 lecciones": video del Miércoles de Servicio, lectura del protocolo P-2.7, caso de Esther y 5 tarjetas.
- Los **cursos largos y certificables** (como el de 48 h) siguen en el **Aula del Saber**: aquí solo se registran como `enlace`. Así no se duplica un LMS (ver `Analisis_Solapamiento_Aula_del_Saber.md` y la opción OPC-AULA).
- **Las preguntas de evaluación de un curso son tarjetas del catálogo:** cuando el cuidador termina el curso, esas tarjetas pasan a su **Reto Diario** con repetición espaciada. Esto da continuidad a lo aprendido, que es el centro del reto.

**Estructura de un microcurso**

| Elemento           | MVP (versión simple)                                                                               | R1 (completa)                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Datos              | Título, objetivo de aprendizaje, tema, subtema, ciclo, competencias, duración y horas equivalentes | Igual                                                                                                 |
| Lecciones          | Lista ordenada; cada lección apunta a un contenido publicado                                       | Agrupadas en **módulos**; lecciones obligatorias u opcionales                                         |
| Evaluación         | —                                                                                                  | Selección de tarjetas del catálogo; aprobar con **80 % o más** (el umbral de dominio de E08)          |
| Finalización       | Todas las lecciones completadas                                                                    | Lecciones obligatorias completadas **y** evaluación aprobada                                          |
| Requisitos previos | —                                                                                                  | Otro curso o un ciclo anterior del mismo tema                                                         |
| Al terminar        | `ContenidoCompletado`: trayectoria y horas equivalentes                                            | Además, constancia interna de finalización (no reemplaza la certificación de Cuidador, que es de E08) |

**Cuándo se considera "completado" cada tipo**

| Tipo                     | Regla                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------- |
| Video y audio            | Reproducido el 80 % o más de la duración                                               |
| Presentación y documento | Llegó a la última página, o pasó en él al menos el 50 % del tiempo estimado de lectura |
| Imagen y enlace          | Abierto                                                                                |
| Curso                    | Según la tabla anterior                                                                |

**Flujo de registro y aprobación**

```mermaid
stateDiagram-v2
    [*] --> Borrador: autor crea el registro
    Borrador --> Procesando: sube archivo
    Procesando --> Borrador: listo (o rechazado, con motivo)
    Borrador --> EnRevision: autor envía a revisión (lista de chequeo completa)
    EnRevision --> Borrador: revisor devuelve con comentarios
    EnRevision --> Publicado: revisor aprueba (distinto del autor)
    Publicado --> Borrador: nueva versión (la publicada sigue visible)
    Publicado --> Retirado: deja de estar vigente
    Retirado --> [*]
```

**Roles**

| Rol                                                  | Puede                                                                      |
| ---------------------------------------------------- | -------------------------------------------------------------------------- |
| Autor (equipo EHS; en R1 también enlaces de entidad) | Crear, subir, editar sus borradores y enviarlos a revisión                 |
| Revisor (equipo EHS)                                 | Devolver, aprobar y publicar, retirar. **No aprueba lo que él mismo creó** |
| Cuidador                                             | Ver lo publicado que corresponde a su rol y canal, y registrar su avance   |

**Lista de chequeo para enviar a revisión** (la consola no deja enviar si falta algo obligatorio)

| #   | Ítem                                                                                                                                                                                                                      | Obligatorio                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 1   | Tema específico, subtema, ciclo y modalidad de la matriz                                                                                                                                                                  | Sí                                               |
| 2   | Al menos una competencia con peso                                                                                                                                                                                         | Sí                                               |
| 3   | Título y descripción en lenguaje claro (pasan el verificador sin errores)                                                                                                                                                 | Sí                                               |
| 4   | Fuente o autor, y **permiso de uso registrado y vigente** (sección 3.8)                                                                                                                                                   | Sí                                               |
| 5   | **Accesibilidad:** subtítulos o transcripción en video y audio; texto alternativo en imágenes; presentaciones y documentos con texto seleccionable                                                                        | Sí (en el MVP la transcripción puede ser manual) |
| 6   | **Datos personales:** si aparecen personas identificables (por ejemplo, ciudadanos en una grabación), hay una **autorización de imagen registrada** por persona (sección 3.8); si no, se recorta o se descarta (Ley 1581) | Sí                                               |
| 7   | Duración estimada y horas equivalentes                                                                                                                                                                                    | Sí                                               |
| 8   | Peso adecuado para el celular (video de 10 minutos o menos, o con aviso de duración)                                                                                                                                      | Recomendado                                      |
| 9   | Vigencia o fecha de revisión (por ejemplo, normas que cambian)                                                                                                                                                            | Recomendado                                      |

### 3.8 Registro del permiso de uso (decisión D3)

Cada material registrado (video, presentación, documento, imagen, audio y enlace) tiene **uno o más permisos de uso registrados**. Sin al menos un permiso vigente no se puede enviar a revisión ni publicar.

**Qué se registra**

| Campo                               | Ejemplo                                                                                                                                                                                                                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tipo de permiso                     | `propio_ddcs` (material producido por la DDCS) · `aliado_autorizado` (experto o entidad que autoriza) · `licencia_abierta` (por ejemplo, Creative Commons) · `plataforma_externa` (enlace a YouTube o Stream, sujeto a sus términos) · `autorizacion_imagen` (persona que aparece en el material) |
| Titular                             | DDCS · Subred Norte · nombre del experto · persona que aparece (en autorización de imagen)                                                                                                                                                                                                        |
| Quién lo otorga y quién lo registra | Cargo de quien autoriza · usuario de la consola que configuró el material o curso (**responsable**, decisión D5)                                                                                                                                                                                  |
| Declaración del responsable         | Casilla obligatoria: "Declaro que cuento con el permiso de uso descrito y que la evidencia adjunta lo respalda". Queda con usuario, fecha y hora                                                                                                                                                  |
| Alcance                             | Mostrar en la app · permitir descarga · modificar o recortar · usar en kits de entidades (E11) · usar como fuente para la IA (E06)                                                                                                                                                                |
| Licencia o condiciones              | "CC BY 4.0" · "uso interno del Distrito, sin fines comerciales"                                                                                                                                                                                                                                   |
| Evidencia                           | **Obligatoria.** Archivo que sube el responsable: PDF de la autorización firmada, correo, captura de la licencia o de los términos de la plataforma (archivo privado)                                                                                                                             |
| Fecha de otorgamiento y vigencia    | 12-dic-2026 · hasta 31-dic-2027 o sin vencimiento                                                                                                                                                                                                                                                 |
| Estado                              | `vigente` · `por_vencer` (30 días antes) · `vencido` · `revocado`                                                                                                                                                                                                                                 |

**Reglas**

- **Responsabilidad (decisión D5):** la plataforma no gestiona firmas ni custodia aparte. Quien configura el material o el curso **sube la evidencia, marca la declaración y responde por ella**. El revisor solo verifica que la evidencia exista y corresponda al material; no valida su vigencia jurídica.
- El registro es **auditable y no se borra**: un cambio crea una nueva versión del permiso, con quién y cuándo. Revocar un permiso deja constancia del motivo.
- **Alcance coherente con el uso:** si el permiso no incluye descarga, la app no ofrece descargar; si no incluye "fuente para la IA", el texto del material no se entrega al servicio de IA.
- **Vencimiento:** 30 días antes, el autor y el revisor reciben un aviso. Al vencer o revocarse, el material se **retira automáticamente** y se emite `ContenidoRetirado`; los cursos que lo usan pasan a revisión.
- **Autorización de imagen:** es un dato personal (Ley 1581). El nombre de la persona y su evidencia quedan cifrados y solo los ven el responsable que la subió, el revisor y el administrador de la consola; en la app y en los informes solo aparece "autorización de imagen registrada".
- **Demo:** cada video de YouTube usado se registra con tipo `plataforma_externa` y, si es de un tercero, con su licencia (por ejemplo, Creative Commons) o la autorización de su titular.

---

## 4. Modelo de datos

```mermaid
erDiagram
    EJE_TEMATICO ||--o{ TEMA_ESPECIFICO : agrupa
    TEMA_ESPECIFICO ||--o{ SUBTEMA : "por ciclo"
    TEMA_ESPECIFICO ||--o{ CONTENIDO : "tema principal"
    SUBTEMA ||--o{ CONTENIDO : clasifica
    CONTENIDO }o--o{ COMPETENCIA : "desarrolla (peso)"
    CONTENIDO ||--o| PROTOCOLO : "es un"
    CONTENIDO ||--o| CASO : "es un"
    CONTENIDO ||--o| TARJETA : "es una"
    CONTENIDO ||--o| RECURSO : "es un material"
    CONTENIDO ||--o| CURSO : "es un microcurso"
    RECURSO ||--o{ ARCHIVO : "original y derivados"
    RECURSO ||--o{ PERMISO_USO : "respaldado por"
    PERMISO_USO ||--o{ PERMISO_USO : "versión anterior"
    REGLA_PIN ||--o{ ACTIVIDAD_TRAYECTORIA : "pesa (vigente)"
    CURSO ||--o{ CURSO_LECCION : "ordena"
    CURSO_LECCION }o--|| CONTENIDO : "apunta a"
    CURSO }o--o{ TARJETA : "evalúa con (R1)"
    CONTENIDO ||--o{ REVISION_CONTENIDO : "historial"
    CUIDADOR ||--o{ PROGRESO_CONTENIDO : avanza
    CONTENIDO ||--o{ PROGRESO_CONTENIDO : "es visto"
    PROTOCOLO ||--o{ CASO : origina
    PROTOCOLO ||--o{ TARJETA : origina
    TARJETA ||--o{ ESTADO_MEMORIA : "por cuidador"
    TARJETA ||--o{ RESPUESTA_TARJETA : recibe
    RETO_DIARIO ||--o{ RESPUESTA_TARJETA : agrupa
    CUIDADOR ||--o{ RETO_DIARIO : tiene
    CUIDADOR ||--o{ ACTIVIDAD_TRAYECTORIA : acumula
    CUIDADOR ||--o{ DOMINIO_COMPETENCIA : tiene

    EJE_TEMATICO {
      string codigo PK "TEC|SOC|EST"
      string nombre "Habilidades técnicas..."
      int orden
    }
    TEMA_ESPECIFICO {
      string codigo PK "TEC-PRO, SOC-SER..."
      string eje_codigo FK
      string nombre
      string poblacion_objetivo "Servidores y colaboradores públicos del distrito"
      string[] modalidades "presencial|virtual_sincronica|virtual_asincronica"
      int anio_matriz "2026"
    }
    SUBTEMA {
      uuid id PK
      string tema_codigo FK
      int ciclo "1|2|3"
      string nombre
    }
    CONTENIDO {
      uuid id PK
      string codigo UK "P-2.7, T-0012"
      string tipo "protocolo|caso|tarjeta|video|presentacion|documento|imagen|audio|enlace|curso"
      string tema_codigo FK "principal; el eje se hereda"
      uuid subtema_id FK
      string[] temas_relacionados "hasta 2"
      int ciclo "1|2|3"
      string titulo
      jsonb cuerpo
      string fuente_ref "Manual V3, Cap. III §2.7, p. 59"
      string poblacion_objetivo
      string[] modalidades "por defecto virtual_asincronica"
      string[] canales "presencial|telefonico|virtual|territorial"
      string[] roles
      numeric horas_equivalentes "R1"
      int version
      string estado "borrador|revision|publicado|retirado"
      int duracion_min
      uuid autor_id FK
      uuid revisor_id FK "distinto del autor"
      date revisar_antes_de "vigencia"
      string fuente_externa "RUTA|AULA (OPC-AULA)"
      string id_externo
    }
    RECURSO {
      uuid contenido_id PK
      string formato "mp4|pptx|pdf|docx|png|mp3|url..."
      string proveedor_video "blob|stream|youtube (demo)"
      string url_externa "enlace, Stream o YouTube"
      string autor_fuente
      bool permite_descarga "solo si el permiso lo incluye"
      text transcripcion
      string texto_alternativo
      bool personas_identificables
    }
    PERMISO_USO {
      uuid id PK
      uuid contenido_id FK
      int version
      uuid version_anterior_id FK
      string tipo "propio_ddcs|aliado_autorizado|licencia_abierta|plataforma_externa|autorizacion_imagen"
      string titular "cifrado si es autorizacion_imagen"
      string otorgado_por "cargo"
      string[] alcance "mostrar|descargar|modificar|kits|fuente_ia"
      string licencia_condiciones
      uuid evidencia_archivo_id FK "obligatoria, privada"
      bool declaracion_aceptada "responsable, D5"
      date otorgado_en
      date vigente_hasta "nulo = sin vencimiento"
      string estado "vigente|por_vencer|vencido|revocado"
      string motivo_revocacion
      uuid registrado_por FK "responsable"
      timestamptz registrado_en
    }
    REGLA_PIN {
      uuid id PK
      numeric umbral "3"
      numeric peso_sesion "1"
      numeric peso_microcurso "0.5"
      numeric peso_material "0"
      int min_sesiones_reales "1"
      numeric tope_microcursos "nulo = sin tope"
      date vigente_desde
      date vigente_hasta
      uuid aprobado_por FK
    }
    ARCHIVO {
      uuid id PK
      uuid contenido_id FK
      string rol "original|pdf|miniatura|vtt|hls (R1)"
      string blob_path
      string mime
      bigint tamano_bytes
      string sha256
      int duracion_s
      int paginas
      string estado "subido|analizado|convertido|listo|rechazado"
      string motivo_rechazo
    }
    CURSO {
      uuid contenido_id PK
      text objetivo_aprendizaje
      string criterio_finalizacion "todas_las_lecciones|lecciones_y_evaluacion (R1)"
      int nota_minima "80 (R1)"
      uuid requisito_contenido_id FK "R1"
      numeric peso_pin "nulo = el de REGLA_PIN"
    }
    CURSO_LECCION {
      uuid curso_id FK
      int orden
      string modulo "R1"
      string titulo
      uuid contenido_id FK
      bool obligatoria
    }
    PROGRESO_CONTENIDO {
      uuid cuidador_id FK
      uuid contenido_id FK
      int porcentaje
      string estado "iniciado|completado"
      int segundos_vistos
      int ultima_posicion "segundo o página"
      numeric puntaje "evaluación de curso (R1)"
      timestamptz completado_en
      uuid client_id UK "idempotencia offline"
    }
    REVISION_CONTENIDO {
      uuid id PK
      uuid contenido_id FK
      int version
      string accion "enviar|devolver|aprobar|retirar"
      uuid usuario_id FK
      text comentario
      jsonb checklist
      timestamptz fecha
    }
    PROTOCOLO {
      uuid contenido_id PK
      string tipo "poblacional|situacional|canal"
      string capitulo
      int pagina
      text definicion
      jsonb que_hacer
      jsonb frases_sugeridas
      jsonb frases_evitar
      jsonb marco_normativo
      int vigencia_meses
    }
    CASO {
      uuid contenido_id PK
      uuid protocolo_id FK
      text situacion
      text accion_esperada
      jsonb errores_comunes
      string persona_ciudadano
      string dificultad "tranquilo|predispuesto|exaltado"
      string canal
    }
    TARJETA {
      uuid contenido_id PK
      uuid protocolo_id FK "nullable"
      string formato "opcion|vf|frase|situacion"
      text enunciado
      jsonb opciones
      jsonb correctas
      text explicacion
      string media_url
    }
    ESTADO_MEMORIA {
      uuid cuidador_id FK
      uuid tarjeta_id FK
      float estabilidad
      float dificultad
      timestamptz ultimo_repaso
      timestamptz proximo_repaso
      int repeticiones
      int lapsos
      string estado "nuevo|aprendiendo|repaso|reaprendiendo"
    }
    RESPUESTA_TARJETA {
      uuid id PK
      uuid client_id UK "idempotencia offline"
      uuid cuidador_id FK
      uuid tarjeta_id FK
      uuid reto_id FK
      bool correcta
      int calificacion "FSRS 1-4"
      int tiempo_ms
      timestamptz respondida_en
    }
    RETO_DIARIO {
      uuid id PK
      uuid cuidador_id FK
      date fecha
      jsonb tarjetas
      timestamptz completado_en
    }
    ACTIVIDAD_TRAYECTORIA {
      uuid id PK
      uuid cuidador_id FK
      string tipo "sesion|curso|material|reto|simulacion|certificacion"
      date fecha
      numeric horas
      string tema_codigo FK
      string modalidad "presencial|virtual_sincronica|virtual_asincronica"
      string fuente "RUTA|POWERBI_HIST|FORMS|AULA"
      string id_externo
      bool valida_certificacion
      numeric peso_pin_aplicado "congelado al registrar"
      uuid regla_pin_id FK
    }
    DOMINIO_COMPETENCIA {
      uuid cuidador_id FK
      string competencia FK
      numeric valor "0-100"
      int n_evidencias
      jsonb detalle "aportes por fuente"
      timestamptz actualizado_en
    }
```

**Catálogos maestros**

| Tabla                                 | Valores iniciales                                                                                                                                                                                     |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EJE_TEMATICO` (matriz 2026)          | TEC Habilidades técnicas · SOC Habilidades socioemocionales · EST Habilidades estratégicas                                                                                                            |
| `TEMA_ESPECIFICO` (matriz 2026)       | Los 8 temas de la sección 3.1, con población objetivo y modalidades                                                                                                                                   |
| `SUBTEMA` (cronograma 2026)           | Los subtemas por ciclo de la sección 3.1                                                                                                                                                              |
| `COMPETENCIA` (8, Manual Cap. I §1.3) | Orientación a la ciudadanía, Empatía, Resolución de conflictos, Comunicación efectiva, Adaptación al cambio, Trabajo en equipo, Compromiso, Aprendizaje continuo. **Independientes del eje temático** |
| Ciclos                                | 1 Sensibilización y comprensión · 2 Uso práctico · 3 Profundización aplicada                                                                                                                          |

La matriz cambia cada año: `TEMA_ESPECIFICO.anio_matriz` permite cargar la de 2027 sin perder la clasificación histórica de la trayectoria.

**Reglas de datos**

- Todo contenido es **versionado**: publicar una versión nueva de un protocolo no borra la anterior y emite `ProtocoloActualizado`.
- `RESPUESTA_TARJETA.client_id` y `PROGRESO_CONTENIDO.client_id` los genera la PWA y garantizan que sincronizar sin conexión no duplique.
- Los archivos viven en **Blob Storage** (contenedor privado). El cuidador los ve con **URL firmadas de corta duración** (unos 15 minutos), nunca con enlaces públicos.
- Un contenido solo se publica si todos sus archivos están en estado `listo`, la lista de chequeo está completa (sección 3.7) y tiene al menos un **permiso de uso vigente** (sección 3.8).
- `PERMISO_USO` es de **solo inserción**: no se actualiza ni se borra; cada cambio es una versión nueva. Las evidencias van en un contenedor privado aparte, con acceso solo para quien las subió, el revisor y el administrador de la consola.
- Solo puede haber una `REGLA_PIN` vigente por fecha.
- Una lección de curso solo puede apuntar a contenido **publicado**; si ese contenido se retira, el curso pasa a "en revisión".
- Seguridad por fila por entidad en las tablas del cuidador (lo define E01).

---

## 5. Contratos con el resto del equipo

### 5.1 API REST (`/api/v1`, OpenAPI 3.1)

**Catálogo**

| Método | Ruta                                                                                   | Quién la usa            | Descripción                                                                                                                                           |
| ------ | -------------------------------------------------------------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/catalogo/ejes`                                                                       | PWA, portales, E09, E11 | Árbol de la matriz: ejes → temas → subtemas por ciclo, con población y modalidades                                                                    |
| GET    | `/catalogo/contenidos?tipo=&eje=&tema=&subtema=&ciclo=&modalidad=&competencia=&canal=` | PWA, E05, E06           | Solo contenido **publicado**; `tema` incluye los temas relacionados si se pide `incluir_relacionados=true`                                            |
| GET    | `/catalogo/contenidos/{id}`                                                            | Todos                   | Detalle con su versión                                                                                                                                |
| GET    | `/catalogo/protocolos/{codigo}`                                                        | PWA (lectura), E05, E06 | Protocolo completo con frases y caso                                                                                                                  |
| GET    | `/catalogo/casos?protocolo=&canal=&dificultad=`                                        | E05 Simulador           | Casos para simular                                                                                                                                    |
| POST   | `/catalogo/importar`                                                                   | Equipo EHS, CLI         | Carga en lote desde JSON, con validación                                                                                                              |
| POST   | `/catalogo/contenidos`                                                                 | Autor                   | Crea un registro en borrador (tipo, título y clasificación)                                                                                           |
| PATCH  | `/catalogo/contenidos/{id}`                                                            | Autor                   | Edita un borrador                                                                                                                                     |
| POST   | `/catalogo/contenidos/{id}/archivos`                                                   | Autor                   | Pide una **URL de carga** (SAS de escritura, unos 15 min) para subir el archivo directo a Blob Storage                                                |
| POST   | `/catalogo/archivos/{id}/confirmar`                                                    | Autor                   | Avisa que terminó la carga; arranca el procesamiento (sección 6.8)                                                                                    |
| GET    | `/catalogo/archivos/{id}`                                                              | Autor                   | Estado del procesamiento y motivo si se rechazó                                                                                                       |
| PUT    | `/catalogo/cursos/{id}/lecciones`                                                      | Autor                   | Guarda la lista ordenada de lecciones del microcurso                                                                                                  |
| POST   | `/catalogo/contenidos/{id}/permisos`                                                   | Autor (responsable)     | Registra un permiso de uso con su **evidencia obligatoria** (subida por la URL de carga privada) y la declaración aceptada; sin ambas, responde error |
| GET    | `/catalogo/contenidos/{id}/permisos`                                                   | Autor, revisor          | Historial de permisos y su estado; el titular de una autorización de imagen solo aparece para roles autorizados                                       |
| POST   | `/catalogo/permisos/{id}/revocar`                                                      | Revisor                 | Revoca con motivo; retira el material si no queda otro permiso vigente                                                                                |
| GET    | `/config/regla-pin`                                                                    | Mi Ruta, E08, consola   | Regla del PIN vigente (umbral, pesos, mínimos)                                                                                                        |
| PUT    | `/config/regla-pin`                                                                    | E08, en R1 (DDCS)       | Crea una nueva regla con fecha de vigencia; no modifica la anterior                                                                                   |
| POST   | `/catalogo/contenidos/{id}/enviar-revision`                                            | Autor                   | Valida la lista de chequeo y pasa a "en revisión"                                                                                                     |
| POST   | `/catalogo/contenidos/{id}/devolver`                                                   | Revisor                 | Vuelve a borrador con comentarios                                                                                                                     |
| POST   | `/catalogo/contenidos/{id}/publicar`                                                   | Revisor                 | Publica (revisor distinto del autor) y emite el evento                                                                                                |
| POST   | `/catalogo/contenidos/{id}/retirar`                                                    | Revisor                 | Retira de la app; los cursos que lo usan pasan a revisión                                                                                             |
| POST   | `/catalogo/lenguaje-claro/verificar`                                                   | Editor y CLI            | Devuelve hallazgos (sección 6.4)                                                                                                                      |
| POST   | `/catalogo/matriz`                                                                     | Equipo EHS, CLI         | Carga o actualiza la matriz anual (ejes, temas y subtemas)                                                                                            |

**Ver contenido y registrar avance (cuidador)**

| Método | Ruta                   | Descripción                                                                                                                                        |
| ------ | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/contenidos/{id}/ver` | Datos para mostrarlo y **URL firmada** de corta duración del archivo o su derivado (PDF, subtítulos)                                               |
| GET    | `/cursos/{id}`         | Lecciones con el avance del cuidador                                                                                                               |
| POST   | `/progreso`            | Lote de avances `[{client_id, contenido_id, porcentaje, ultima_posicion, segundos_vistos}]`; idempotente; al completar emite `ContenidoCompletado` |

**Reto Diario**

| Método | Ruta                         | Descripción                                                                                     |
| ------ | ---------------------------- | ----------------------------------------------------------------------------------------------- |
| GET    | `/reto/hoy`                  | Arma o devuelve el reto del día: `{reto_id, fecha, tarjetas[3-5], extras_offline[10]}`          |
| POST   | `/reto/{reto_id}/respuestas` | Lote de respuestas `[{client_id, tarjeta_id, correcta, tiempo_ms, respondida_en}]`; idempotente |
| POST   | `/reto/{reto_id}/completar`  | Cierra el reto y emite `RetoCompletado`                                                         |

**Mi Ruta**

| Método | Ruta                              | Descripción                                                                                                         |
| ------ | --------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| GET    | `/mi-ruta/trayectoria?anio=`      | Línea de tiempo de actividades                                                                                      |
| GET    | `/mi-ruta/radar`                  | 8 competencias: valor, número de evidencias y detalle por fuente                                                    |
| GET    | `/mi-ruta/avance-ejes`            | Por eje temático y tema: actividades, temas tocados de 8 y ciclo más alto alcanzado (sección 6.7)                   |
| GET    | `/mi-ruta/recomendaciones`        | Hasta 3 recomendaciones con motivo y enlace                                                                         |
| GET    | `/mi-ruta/progreso-certificacion` | `{avance, umbral, desglose: [{tipo, cantidad, peso, aporte}], sesiones_reales, min_sesiones_reales, vigente_hasta}` |

### 5.2 Eventos (outbox → Service Bus)

| Evento                 | Lo emite                | Lo consume                                               | Campos                                                                                                                                                                                        |
| ---------------------- | ----------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ContenidoPublicado`   | Catálogo                | IA (reindexa RAG), E07, E11                              | `contenido_id, codigo, tipo, version, eje, tema, subtema, ciclo, competencias[]`                                                                                                              |
| `ProtocoloActualizado` | Catálogo                | E08 (recertificación), IA                                | `codigo, version_anterior, version_nueva, cambio_relevante`                                                                                                                                   |
| `ArchivoProcesado`     | Catálogo (worker)       | Consola (avisa al autor)                                 | `archivo_id, contenido_id, estado, motivo_rechazo`                                                                                                                                            |
| `ContenidoRetirado`    | Catálogo                | IA (saca del índice), Reto (deja de servir sus tarjetas) | `contenido_id, codigo, motivo` (incluye "permiso vencido o revocado")                                                                                                                         |
| `PermisoPorVencer`     | Catálogo (tarea diaria) | Notificaciones (autor y revisor)                         | `contenido_id, permiso_id, vigente_hasta`                                                                                                                                                     |
| `ReglaPinCambiada`     | Configuración           | Mi Ruta, E08                                             | `regla_id, vigente_desde`                                                                                                                                                                     |
| `ContenidoCompletado`  | Catálogo (progreso)     | Mi Ruta (trayectoria y avance por eje), E07 (XP), E13    | `cuidador_id, contenido_id, tipo, eje, tema, horas_equivalentes, puntaje, completado_en`                                                                                                      |
| `TarjetaRespondida`    | Reto                    | E07 (XP), E13                                            | `cuidador_id, tarjeta_id, correcta, eje, tema, competencias[], respondida_en`                                                                                                                 |
| `RetoCompletado`       | Reto                    | E07 (rachas), E13 (uso activo)                           | `cuidador_id, fecha, n_tarjetas, aciertos`                                                                                                                                                    |
| `DominioActualizado`   | Mi Ruta                 | E08 (validador del 80 %, R1), E13 (indicador 3.2)        | `cuidador_id, competencia, valor, n_evidencias`                                                                                                                                               |
| `SimulacionEvaluada`   | E05                     | Mi Ruta (radar)                                          | `cuidador_id, caso_id, puntaje, competencias[]`                                                                                                                                               |
| `AsistenciaRegistrada` | E09                     | Mi Ruta (trayectoria y PIN)                              | `cuidador_id, sesion_id, tema, subtema, modalidad, fecha, valida`                                                                                                                             |
| `ActividadImportada`   | E14                     | Mi Ruta (trayectoria)                                    | `cuidador_id, tipo, fecha, horas, tema, modalidad, fuente, id_externo`. El histórico 2025-2026 trae la temática como texto: E14 la mapea a un tema de la matriz o la deja en "sin clasificar" |

### 5.3 Lo que esta parte necesita de los demás

| Necesito                                                                                                    | De               | Para cuándo         | Si no está                                                     |
| ----------------------------------------------------------------------------------------------------------- | ---------------- | ------------------- | -------------------------------------------------------------- |
| Perfil con `entidad, rol, canal, punto`                                                                     | E01              | Día 1               | Usuario de prueba fijo                                         |
| Formato y puntaje de `SimulacionEvaluada`                                                                   | E05              | Antes del radar     | El radar usa solo tarjetas                                     |
| Nombres de eventos de XP y rachas                                                                           | E07              | Antes del Reto      | Se emiten igual; gamificación se conecta después               |
| Histórico importado (`ActividadImportada`)                                                                  | E14              | Para la trayectoria | Datos de ejemplo marcados como tales                           |
| Sesiones del calendario                                                                                     | E09              | R1                  | La recomendación "próxima sesión" se oculta                    |
| Que las sesiones y el histórico usen los **códigos de tema** de la matriz                                   | E09, E14         | Día 1               | El avance por eje (sección 6.7) solo cuenta lo hecho en la app |
| Roles **autor** y **revisor** del catálogo                                                                  | E01              | Día 2               | Roles fijos para dos usuarios de prueba                        |
| Contenedor privado en **Blob Storage**, worker de procesamiento y análisis antivirus (Defender for Storage) | E18 (plataforma) | Día 2               | En local: Azurite y un análisis simulado; el resto igual       |

---

## 6. Lógica de negocio

### 6.1 Armado del Reto Diario (`GET /reto/hoy`)

1. Si ya existe un reto para hoy, se devuelve el mismo, sin rearmarlo.
2. **Tamaño:** N = 5 (configurable entre 3 y 5).
3. **Repasos vencidos:** tarjetas con `proximo_repaso ≤ hoy`, ordenadas por más atrasadas. Máximo 3.
4. **Tarjetas nuevas:** completar hasta N con tarjetas nunca vistas de la **competencia más baja** del radar, filtradas por **canal y rol** del cuidador. Si no hay radar, se usan las de ciclo 1.
5. **Tarjetas de cursos terminados:** las tarjetas de evaluación de un microcurso que el cuidador completó entran a su repetición espaciada, con prioridad sobre las tarjetas nuevas de otros temas durante los 7 días siguientes.
6. **Equilibrio por eje temático:** máximo 3 tarjetas del mismo tema en un reto, y en cada semana al menos una tarjeta de cada eje que tenga contenido publicado. Las tarjetas de ciclo 2 o 3 de un tema se habilitan cuando el cuidador respondió al menos 3 del ciclo anterior de ese tema.
7. _(R1)_ Si hay un **reto relámpago** activo para su entidad o rol, va primero.
8. **Sin conexión:** además de las N tarjetas, se envían 10 extra para los próximos días. Las respuestas se guardan en IndexedDB con `client_id` y se sincronizan al volver la conexión.

### 6.2 Radar de competencias (MVP)

Para cada una de las 8 competencias, de 0 a 100:

```
valor = 0,5 × aciertos_tarjetas(60 días, ponderado por peso)
      + 0,3 × puntaje_promedio_simulador
      + 0,2 × autoevaluación (diagnóstico, R1)
```

- Si falta una fuente, los pesos de las demás se re-normalizan.
- Con menos de 3 evidencias se muestra **"sin datos suficientes"**, no un número.
- Cada punto explica de dónde sale el dato, por ejemplo: "12 tarjetas (75 %) y 2 simulaciones (68)".
- Al recalcular se emite `DominioActualizado`. El umbral del 80 % para dar una competencia por dominada lo aplica E08 en R1.

### 6.3 Recomendaciones (reglas MVP, máximo 3)

| Prioridad         | Regla                                                   | Texto ejemplo                                                                         |
| ----------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1                 | Hay repasos vencidos                                    | "Tienes 4 tarjetas para repasar hoy (3 min)"                                          |
| 2                 | Competencia más baja con datos                          | "Fortalece _resolución de conflictos_: practica el caso de persona alterada"          |
| 3                 | Le faltan sesiones para el PIN                          | "Te falta 1 sesión para tu PIN"                                                       |
| 3b                | Un eje temático sin actividad en 60 días                | "Aún no has practicado _Habilidades estratégicas_: prueba _Liderazgo en el servicio_" |
| 4 _(R1)_          | Próxima sesión del calendario relacionada con su brecha | "Miércoles de Servicio: lenguaje claro"                                               |
| 5 _(R1, HU-03.6)_ | Combinaciones ("cursaste protocolos y emociones → …")   | Configurable por el equipo EHS                                                        |

Las recomendaciones respetan el **canal**: a un agente telefónico se le recomiendan casos y tarjetas del canal telefónico (C-3) primero.

### 6.4 Verificador de lenguaje claro

Basado en el Cap. I §2.2 del Manual. Devuelve hallazgos, no bloquea.

| Regla                  | Umbral                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------ |
| Oración larga          | Más de 25 palabras                                                                         |
| Texto de tarjeta largo | Enunciado de más de 280 caracteres                                                         |
| Jerga o legalismos     | Lista configurable ("en virtud de", "so pena", "dar inicio a"…) con sugerencia ("iniciar") |
| Sustantivación         | Patrones "realizar la + sustantivo" → verbo                                                |
| Legibilidad            | Índice Fernández-Huerta por debajo de 60 → advertencia                                     |
| Lenguaje no incluyente | Lista de términos despectivos del Manual ("indigente", "desechable", "gamín"…) → error     |

### 6.5 Repetición espaciada (FSRS)

- Librería `fsrs` (Python), con parámetros por defecto en la demo.
- Mapeo de la respuesta a la calificación de FSRS: **incorrecta → 1 (Again)**; **correcta → 3 (Good)**. En R1 se puede sumar "¿te costó?" para usar 2 (Hard) y 4 (Easy).
- **Retención por tema específico** = % de aciertos en repasos (no en tarjetas nuevas), agregable por eje temático. Alimenta el indicador "recuerdan lo aprendido" (E13).

### 6.6 Avance hacia el PIN (pesos parametrizables, decisión D1)

```
avance = Σ peso(tipo de actividad) de las actividades válidas del año
PIN cuando: avance ≥ umbral  Y  sesiones reales ≥ mínimo de sesiones reales
```

**Parámetros** (tabla `REGLA_PIN`, con vigencia; la DDCS los ajusta sin cambiar código)

| Parámetro                                                                                       | Valor inicial (decisión D4: valores sugeridos)         |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Umbral                                                                                          | 3 (equivale a la regla actual de 3 sesiones)           |
| Peso de una **sesión** (presencial, sincrónica o asincrónica registrada por E09 o el histórico) | 1                                                      |
| Peso de un **microcurso** completado                                                            | 0,5                                                    |
| Peso de un **material** suelto completado                                                       | 0 (suma horas, no PIN)                                 |
| Peso de un reto o una simulación                                                                | 0                                                      |
| **Mínimo de sesiones reales**                                                                   | 1 (para que el PIN no se obtenga solo con microcursos) |
| Tope de aporte de microcursos                                                                   | 1,5 (opcional)                                         |

- Un microcurso puede tener un **peso propio** (`CURSO.peso_pin`) que reemplaza el del tipo, por ejemplo para uno más largo.
- Cambiar los pesos **no recalcula PIN ya otorgados**: cada actividad guarda la regla vigente cuando ocurrió.
- La pantalla muestra el desglose, por ejemplo: "2 de 3: 1 sesión (1) + 2 microcursos (1)". Si falta la sesión real: "Te falta participar en al menos 1 sesión".
- **Responsabilidades:** Mi Ruta calcula y muestra el avance con estos parámetros desde el MVP; el **motor de certificación** que otorga el PIN y la pantalla para editar los parámetros son de **E08** (R1), con la misma tabla. Las reglas opcionales de composición (HU-03.6) se expresan con la matriz, por ejemplo "al menos una sesión de _Habilidades socioemocionales_".

### 6.7 Avance por eje temático

Para cada eje y cada tema, con datos de la app, de las sesiones (E09) y del histórico (E14):

| Dato            | Cálculo                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------ |
| Actividades     | Número de sesiones, retos, simulaciones, materiales y microcursos completados del tema en el año |
| Temas tocados   | Temas con al menos una actividad, sobre 8                                                        |
| Ciclo alcanzado | Ciclo más alto del tema con al menos 3 actividades                                               |
| Retención       | La de la sección 6.5, por tema                                                                   |

Es un **conteo de avance**, no una calificación: la calificación de habilidades es el radar de competencias. Actividades "sin clasificar" del histórico se muestran aparte.

### 6.8 Procesamiento de archivos (worker asíncrono)

Al confirmar una carga, un worker procesa el archivo y emite `ArchivoProcesado`:

| Paso                 | MVP                                                                                                                                  | R1                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| 1. Validar           | Tipo real del archivo (no solo la extensión), tamaño y límite por tipo (sección 3.7)                                                 | Igual                                                                                       |
| 2. Antivirus         | **Defender for Storage**; si encuentra algo, el archivo se rechaza y se borra                                                        | Igual                                                                                       |
| 3. Metadatos         | Duración (ffprobe), número de páginas, hash SHA-256 (detecta duplicados)                                                             | Igual                                                                                       |
| 4. Derivados         | **PPT/PPTX y DOCX → PDF** (LibreOffice sin interfaz, en un contenedor); **miniatura** de la primera página o del segundo 3 del video | **HLS** para video adaptativo (ffmpeg); versión liviana para descargar sin conexión         |
| 5. Accesibilidad     | La transcripción o los subtítulos los sube el autor (archivo VTT)                                                                    | **Subtítulos automáticos** con Azure AI Speech (es-CO), que el autor revisa antes de enviar |
| 6. Texto para buscar | Texto extraído del PDF y de la transcripción, que se entrega al servicio de IA al publicar                                           | Igual                                                                                       |

- Si un paso falla, el archivo queda `rechazado` con su motivo, y el autor puede volver a subirlo.
- El procesamiento corre fuera del pedido web (cola de Service Bus y KEDA): la consola muestra el estado en vivo.

### 6.9 Finalización de material y microcursos

- La PWA envía el avance cada 15 segundos de reproducción o en cada cambio de página, y al salir. Sin conexión lo guarda y lo sincroniza después.
- Al cumplir la regla de completado de su tipo (sección 3.7) se emite `ContenidoCompletado`. Mi Ruta crea la actividad en la trayectoria con sus horas equivalentes, y E07 da los XP.
- Un microcurso se completa cuando se completan todas sus lecciones (MVP) o las obligatorias más la evaluación con 80 % o más (R1).
- Completar un microcurso o un material **aporta al PIN según su peso** (sección 6.6); con los valores iniciales, el microcurso suma 0,5 y el material suelto solo suma horas.

---

## 7. Pantallas (PWA, móvil primero)

| Pantalla                                                    | Contenido                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Historias                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **Inicio / Mi Ruta**                                        | Saludo; tarjeta "Tu reto de hoy (4 min)"; barra hacia el PIN con su desglose ("2 de 3: 1 sesión + 2 microcursos"); radar de competencias; **avance por los 3 ejes temáticos**; "Te recomendamos hoy"; acceso a la trayectoria                                                                                                                                                                                                                                   | 03.1, 03.2, 03.3, 03.5, 04.1    |
| **Reto**                                                    | Una tarjeta por pantalla con su eje y tema; retroalimentación inmediata con explicación y cita; resumen final (aciertos y lo que ganó, según E07)                                                                                                                                                                                                                                                                                                               | 04.1, 04.2                      |
| **Trayectoria**                                             | Línea de tiempo por año, filtros por tipo, **eje, tema y modalidad**, y origen del dato (Ruta, histórico, formularios)                                                                                                                                                                                                                                                                                                                                          | 03.1                            |
| **Explorar temas**                                          | Los 3 ejes con sus temas y subtemas por ciclo; en cada tema, sus microcursos, materiales, protocolos y casos publicados, con duración y avance                                                                                                                                                                                                                                                                                                                  | 02.1, 02.10                     |
| **Ver material**                                            | Reproductor de video y audio con subtítulos y transcripción; visor de presentaciones y documentos (PDF); imagen ampliable con texto alternativo; enlaces externos con aviso. Retoma donde quedó                                                                                                                                                                                                                                                                 | 02.8, 02.11                     |
| **Microcurso**                                              | Objetivo, duración, lista de lecciones con su estado y avance total; al terminar, resumen y "estas preguntas llegarán a tu Reto Diario"                                                                                                                                                                                                                                                                                                                         | 02.10, 02.11                    |
| **Protocolo** (lectura)                                     | Eje, tema y ciclo; qué hacer, frases sugeridas y a evitar, caso práctico, normas y cita. También la abre la Pausa (E06)                                                                                                                                                                                                                                                                                                                                         | 02.3                            |
| **Consola EHS: inicio del catálogo** _(portada del módulo)_ | Buscador; franja **"Por atender"** según el rol (revisor: contenidos para aprobar y permisos por vencer; autor: borradores sin enviar, contenidos devueltos y evidencias por renovar); **4 accesos**: Explorar el catálogo, Registrar contenido, Armar un microcurso, Revisión y permisos; **cobertura de la matriz** con barras por tema y los temas sin contenido destacados                                                                                  | 02.1, 02.8, 02.10, 02.12, 02.15 |
| **Consola EHS: explorar el catálogo**                       | Navegación **eje → tema**, filtros por ciclo y tipo, buscador y tabla con tipo, ciclo, permiso de uso y estado. **Sin bandejas laterales**: los pendientes viven en la portada y en "Revisión y permisos"                                                                                                                                                                                                                                                       | 02.1                            |
| **Consola EHS: nuevo contenido**                            | Asistente en 5 pasos: (1) tipo; (2) archivo o enlace (en la demo, los videos como enlace a YouTube), con barra de carga y estado del procesamiento; (3) clasificación (eje, tema, subtema, ciclo, modalidad, población) y competencias; (4) **registro del permiso de uso** (tipo, titular, alcance, vigencia, **evidencia subida** y declaración del responsable), autorizaciones de imagen y accesibilidad; (5) vista previa en el celular y envío a revisión | 02.8, 02.9, 02.15               |
| **Consola EHS: armar microcurso**                           | Datos del curso y lista de lecciones que se ordena arrastrando, buscando contenido publicado; en R1, módulos y evaluación con tarjetas                                                                                                                                                                                                                                                                                                                          | 02.10                           |
| **Consola EHS: revisión y permisos**                        | Una sola bandeja con dos partes: (1) **para revisar**, con tipo, tema, ciclo, quién lo envió y acceso a la revisión (vista previa, lista de chequeo, permisos con evidencia y declaración, historial; devolver o aprobar y publicar); (2) **permisos de uso** con su estado (vigente, por vencer, vencido) y acciones de renovar con nueva evidencia, ver historial o revocar                                                                                   | 02.12, 02.15                    |
| _(Tarjetas)_                                                | Las tarjetas se siguen cargando por JSON en el MVP; su editor web llega en R1 (HU-02.2 completa)                                                                                                                                                                                                                                                                                                                                                                | 02.2                            |

**Requisitos no funcionales de esta parte**

- El reto carga en 2 s o menos con 3G y funciona sin conexión (service worker).
- WCAG 2.1 AA: tarjetas navegables con teclado y lector de pantalla, con contraste suficiente.
- Todos los textos en lenguaje claro: los propios de la app también pasan por el verificador.
- Tamaño de toque de 44 px o más, para uso con una mano en el puesto o en calle.

---

## 8. Plan de trabajo para la demo

| #    | Tarea                                                                                                                                                    | Depende de | Estimado                   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------- |
| T1   | Acordar con el equipo el formato de contenido, los eventos y los perfiles (sección 5)                                                                    | —          | 0,5 día                    |
| T2   | Migraciones del modelo (sección 4) y catálogos maestros: matriz de eje temático 2026, subtemas del cronograma y competencias                             | T1         | 0,5 día                    |
| T3   | Extracción semi-automática de los 30 protocolos del PDF a JSON                                                                                           | —          | 0,5 día                    |
| T4   | Revisión humana de los 5 protocolos de la demo, clasificación de los 30 protocolos en la matriz y redacción de unas 24 tarjetas repartidas en los 3 ejes | T3         | 1 día                      |
| T5   | Cargador (CLI y `/catalogo/importar`) y verificador de lenguaje claro                                                                                    | T2         | 0,5 día                    |
| T6   | Endpoints de catálogo y eventos `ContenidoPublicado`                                                                                                     | T2, T5     | 0,5 día                    |
| T7   | Reto: armado, FSRS, respuestas idempotentes y eventos                                                                                                    | T2, T6     | 1 día                      |
| T8   | PWA: pantalla del Reto con modo sin conexión                                                                                                             | T7         | 1 día                      |
| T9   | Mi Ruta: radar, recomendaciones, PIN y trayectoria (API)                                                                                                 | T7         | 1 día                      |
| T10  | PWA: Inicio / Mi Ruta y trayectoria                                                                                                                      | T9         | 1 día                      |
| T11  | Pantalla de lectura de protocolo                                                                                                                         | T6         | 0,5 día                    |
| T12  | Pruebas, datos de demo y ensayo del flujo                                                                                                                | Todo       | 0,5 día                    |
| T13  | API de registro: borradores, URL de carga, confirmación, flujo de aprobación, lista de chequeo y **registro de permisos**                                | T2         | 1,5 días                   |
| T14  | Worker de procesamiento: validación, antivirus, metadatos, PPT/DOCX → PDF y miniatura (sin video en la demo)                                             | T13        | 1 día                      |
| T14b | `VideoProvider` con el adaptador de YouTube y avance por la API del reproductor; tabla `REGLA_PIN` y cálculo ponderado del PIN                           | T6         | 0,5 día                    |
| T15  | Consola: portada del catálogo, asistente de nuevo contenido, bandeja de revisión y permisos, y armado de microcurso                                      | T13        | 1,5 días                   |
| T16  | PWA: visor de material, pantalla de microcurso y envío de avance (`/progreso`)                                                                           | T6, T13    | 1 día                      |
| T17  | Contenido de demo: 2 videos (enlaces a YouTube con su permiso registrado), 1 presentación, 1 documento y 1 microcurso de 4 lecciones (P-2.7)             | T15        | 0,5 día                    |
|      | **Total**                                                                                                                                                |            | **unos 14,5 días-persona** |

**Responsable:** todas las tareas T1 a T17 quedan con la misma persona (decisión D6).

**Camino crítico:** T1 → T2 → T7 → T9 → T10. El registro (T13 → T15) se intercala cuando haya esperas del camino crítico (por ejemplo, mientras se revisa el contenido). T3, T4 y T17 (contenido) pueden ir en paralelo desde el primer día.

**Si no alcanza el tiempo**, en este orden se simplifica: (1) la conversión de PPT a PDF se cambia por descarga del original; (2) el armado del microcurso se hace por JSON en lugar de la consola; (3) la trayectoria detallada (T10) queda parcial.

---

## 9. Definición de terminado

- Criterios de aceptación de cada historia cumplidos (backlog, sección 6.3).
- Pruebas unitarias de las reglas de los apartados 6.1 a 6.9, con 70 % o más de cobertura en esa lógica.
- Todo contenido tiene tema específico, subtema y ciclo de la matriz vigente.
- Todo contenido publicado pasó por un revisor distinto del autor y tiene completa la lista de chequeo (permiso de uso, accesibilidad y datos personales).
- Todo material publicado tiene al menos un permiso de uso vigente registrado, con evidencia y declaración del responsable; ningún permiso se puede editar o borrar sin dejar versión.
- El avance hacia el PIN usa la `REGLA_PIN` vigente y muestra el desglose por tipo de actividad.
- Ningún archivo se sirve sin pasar el análisis antivirus ni por un enlace público.
- Endpoints documentados en OpenAPI y eventos publicados con su esquema.
- Todo contenido visible está en estado "publicado" y cita su fuente (sección del Manual, sesión de origen o autor del material).
- Pantallas probadas en un celular Android de gama media y con lector de pantalla (TalkBack).
- Nada de datos personales en logs; las respuestas del Reto se asocian solo al `cuidador_id`.

---

## 10. Riesgos y preguntas abiertas

| #       | Tema                                                                                                                                                                                  | Acción                                                                                                                                                          |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1      | **Liderazgo en el servicio**: la matriz lo pone como tema del eje estratégico; el cronograma, como ciclo 3 de _Exploración del SER_                                                   | Propuesta: manda la matriz (tema EST-LID). Validar con la DDCS                                                                                                  |
| Q1b     | **Temas sin contenido en el Manual**: oferta distrital, tendencias, gestión de peticiones y liderazgo                                                                                 | Pedir a la DDCS los materiales de los Miércoles de Servicio de esos temas                                                                                       |
| Q1c     | **Población objetivo** única en la matriz 2026                                                                                                                                        | ¿Habrá segmentos (gestores territoriales, alcaldías locales, coordinadores) en la matriz 2027? Hoy se cubre con `roles` y `canales`                             |
| Q1d     | El eje socioemocional tiene **un solo tema**, aunque varios protocolos son muy socioemocionales (P-2.5, P-2.6, P-2.7)                                                                 | Se resuelve con temas relacionados; las competencias del radar reflejan lo socioemocional                                                                       |
| Q2      | ¿Quién es dueño de los **casos**: catálogo (datos) o simulador (ejecución)?                                                                                                           | Propuesta: el catálogo define y guarda; E05 consume. Acordarlo en T1                                                                                            |
| Q3      | ¿Quién **aprueba el contenido** durante el hackathon?                                                                                                                                 | Definir un revisor del equipo; en el piloto, el equipo EHS                                                                                                      |
| Q4      | Posible error "Ley 1755 de 2025" en P-2.7                                                                                                                                             | Confirmar con la DDCS antes de citarla                                                                                                                          |
| Q5      | Asignación de **ciclo** (1, 2 o 3) a cada protocolo y tarjeta                                                                                                                         | Propuesta según el cronograma: canal y aspectos generales en ciclo 1, poblacionales en ciclo 2 y situaciones específicas en ciclo 3 (sección 3.1)               |
| ~~Q6~~  | Microcurso y PIN                                                                                                                                                                      | **Decidido (D1):** el microcurso cuenta para el PIN con un **peso distinto al de una sesión, parametrizable** (sección 6.6)                                     |
| ~~Q7~~  | Dónde se alojan los videos                                                                                                                                                            | **Decidido (D2):** arquitectura final con cápsulas en Blob y grabaciones largas en Stream; **en la demo se simula con un enlace a YouTube** (sección 3.7)       |
| ~~Q8~~  | Permiso de uso                                                                                                                                                                        | **Decidido (D3):** queda un **registro auditable del permiso de uso** de cada material (sección 3.8)                                                            |
| ~~Q9~~  | Valores iniciales de los pesos del PIN                                                                                                                                                | **Decidido (D4):** se usan los valores sugeridos (sesión 1, microcurso 0,5, material 0, al menos 1 sesión real, umbral 3); se ajustan después por configuración |
| ~~Q10~~ | Quién respalda el permiso de uso                                                                                                                                                      | **Decidido (D5):** quien configura el material o el curso sube una evidencia y declara que tiene el permiso; la responsabilidad es suya (sección 3.8)           |
| R1      | La extracción automática del PDF mezcla columnas en las tablas de los casos (situación y acción)                                                                                      | Revisión humana obligatoria antes de publicar                                                                                                                   |
| R2      | **60 puntos** para una persona en el hackathon (40 más 20 nuevos). **Decisión D6:** el registro de contenido (T13 a T17) queda con la misma responsable de esta parte, sin repartirlo | Seguir el camino crítico y, si el tiempo no alcanza, aplicar el orden de simplificación de la sección 8                                                         |
| R3      | Que la Ruta se convierta en un segundo LMS que compita con el Aula del Saber                                                                                                          | Límite de microcurso (2 h y 12 lecciones); los cursos largos solo como enlace (sección 3.7)                                                                     |
| R4      | Costo y peso de los videos en datos móviles                                                                                                                                           | Límite de 10 minutos recomendado; miniatura y aviso de duración; HLS adaptativo en R1                                                                           |
