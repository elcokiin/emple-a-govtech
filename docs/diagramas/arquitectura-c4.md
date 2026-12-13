# Arquitectura C4

**Estado:** redactado el 13 de diciembre de 2026 leyendo el código de `main` de este repo. Los diagramas muestran el entorno `dev` de Azure. Las imágenes ya renderizadas están en [`docs/diagramas/c4/`](c4/) (`c4-1` contexto, `c4-2` contenedores, `c4-3` componentes, `c4-4` flujo de `terminar`).

Se dibujan tres niveles de C4 (contexto, contenedores y componentes). No hay nivel 4.

## Leyenda (vale para todos los diagramas)

| Marca          | Color                                                                       | Significa                                                                                                                        |
| -------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **CONSTRUIDO** | verde                                                                       | Existe en el código de `main` y corre en el despliegue de Azure `dev`.                                                           |
| **DEMO**       | azul en el diagrama de contenedores; verde con la palabra DEMO en los demás | Construido, pero entrega datos de demostración, no reales (juez de demostración con `JUEZ_DEMO=1`, usuarios y datos sintéticos). |
| **DISEÑADO**   | amarillo                                                                    | Está en los documentos de diseño del hackathon o como contrato en el código, pero no está construido.                            |
| **ABIERTO**    | gris                                                                        | Hay una decisión pendiente del equipo, de la Alcaldía o de un tercero.                                                           |

En los diagramas C4 el color nunca va solo: cada pieza lleva la palabra de su estado en el nombre. El diagrama de contenedores es un `flowchart` y ahí el estado se lee por el color: verde construido, azul demo, amarillo diseñado.

**Límites del producto que el diagrama respeta:**

1. El resultado individual de una práctica solo lo ve el servidor que la hizo.
2. El coordinador y la Alcaldía ven solo totales (en el código, totales por entidad y solo desde 5 personas).
3. El audio no se guarda.
4. No hay ranking de personas.

**Descartado:** ClickHouse. El equipo decidió no usarlo, así que no aparece en ningún diagrama. Postgres cubre el volumen previsto.

---

## Nivel 1 · Contexto

```mermaid
C4Context
  title Nivel 1 - Contexto del entrenador de atención al ciudadano

  Person(c1_servidor, "Servidor público CONSTRUIDO", "Practica con ciudadanos simulados, ve su propio resultado y consulta el copiloto")
  Person_Ext(c1_ciudadano, "Ciudadano simulado IA CONSTRUIDO", "No es una persona real. Lo interpreta un modelo de lenguaje")
  Person(c1_lider, "Coordinador o líder de punto CONSTRUIDO", "Ve totales por entidad, nunca resultados individuales")
  Person_Ext(c1_alcaldia, "Alcaldía ABIERTO", "Vería solo totales. Si se pueden publicar los totales lo decide la Alcaldía")
  Person_Ext(c1_mentora, "Mentora o entrenador ABIERTO", "El rol existe en el código. Qué ve de cada práctica sigue sin decidirse")

  System(c1_sistema, "Entrenador de atención CONSTRUIDO", "Web, API y base de datos. Corre en Azure. Resultados del juez en DEMO")

  System_Ext(c1_anthropic, "API de Anthropic CONSTRUIDO", "Claude: ciudadano simulado, evaluador y copiloto")
  System_Ext(c1_eleven, "ElevenLabs CONSTRUIDO", "Voz: transcripción en vivo y voz del ciudadano")
  System_Ext(c1_foundry, "Azure AI Foundry CONSTRUIDO", "Modelo del asistente con endpoint compatible con OpenAI")
  System_Ext(c1_jev, "Jev de TypeSafe AI CONSTRUIDO en copiloto y catarsis, DISEÑADO como juez", "Clasifica situaciones y emociones. Como juez de preguntas cerradas todavía no está conectado")
  System_Ext(c1_kapso, "Kapso y WhatsApp CONSTRUIDO DEMO", "Avisos y notas de voz por WhatsApp")
  System_Ext(c1_acs, "Azure Communication Services DISEÑADO", "Reemplazaría a Kapso para WhatsApp")
  System_Ext(c1_croma, "Croma por MCP CONSTRUIDO", "Fuente de consulta que usa el asistente")

  Rel(c1_servidor, c1_sistema, "Practica, pide ayuda, recibe su resultado")
  Rel(c1_sistema, c1_ciudadano, "Genera sus respuestas")
  Rel(c1_ciudadano, c1_servidor, "Conversa con")
  Rel(c1_lider, c1_sistema, "Consulta totales de su entidad")
  Rel(c1_alcaldia, c1_sistema, "Vería solo totales")
  Rel(c1_mentora, c1_sistema, "Revisaría casos dudosos")

  Rel(c1_sistema, c1_anthropic, "Texto de la conversación")
  Rel(c1_sistema, c1_eleven, "Audio del servidor y voz sintética")
  Rel(c1_sistema, c1_foundry, "Preguntas del asistente sin datos personales")
  Rel(c1_sistema, c1_jev, "Texto sin datos personales")
  Rel(c1_sistema, c1_kapso, "Avisos y notas de voz")
  Rel(c1_sistema, c1_acs, "Diseño, no construido")
  Rel(c1_sistema, c1_croma, "Consultas del asistente")

  UpdateElementStyle(c1_servidor, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c1_ciudadano, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c1_lider, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c1_alcaldia, $bgColor="#757575", $fontColor="#FFFFFF", $borderColor="#424242")
  UpdateElementStyle(c1_mentora, $bgColor="#757575", $fontColor="#FFFFFF", $borderColor="#424242")
  UpdateElementStyle(c1_sistema, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c1_anthropic, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c1_eleven, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c1_foundry, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c1_jev, $bgColor="#F9A825", $fontColor="#000000", $borderColor="#F57F17")
  UpdateElementStyle(c1_kapso, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c1_acs, $bgColor="#F9A825", $fontColor="#000000", $borderColor="#F57F17")
  UpdateElementStyle(c1_croma, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
```

**Cómo leerlo**

- El servidor público es quien usa el sistema. Practica con un ciudadano que no existe: lo escribe y lo habla un modelo de Claude.
- El coordinador y la Alcaldía no ven personas. El código calcula totales por entidad y devuelve vacío si hay menos de 5 servidores.
- La mentora existe como rol en la autenticación, pero qué puede ver de cada práctica está sin decidir. Por eso va en gris.
- Jev está partido: ya clasifica la situación del copiloto y el sentimiento de las notas de voz (catarsis); como juez de la práctica solo está diseñado en los documentos de investigación del hackathon. En el diagrama va en amarillo por esa parte.
- WhatsApp funciona hoy con Kapso en modo demostración. Azure Communication Services es solo el reemplazo previsto.

---

## Nivel 2 · Contenedores

```mermaid
flowchart LR
  servidor(["Servidor público<br/>celular o computador"])
  lider(["Coordinador o líder<br/>solo totales"])

  subgraph azure["Azure · suscripción del equipo · entorno dev"]
    direction TB
    web["Aplicación web<br/>React en Static Web Apps"]
    api["API<br/>Bun en Container Apps, una réplica<br/>intentos de práctica en memoria"]
    db[("PostgreSQL HorizonDB<br/>catálogo, usuarios, progreso")]
    blob[("Blob Storage privado<br/>enlaces de 15 min")]
    kv["Key Vault<br/>llaves y cadenas"]
    acr["Container Registry<br/>imagen de la API"]
    job["Tarea de vencimientos<br/>apagada en dev"]
  end

  subgraph ia["IA y voz"]
    direction TB
    anthropic["API de Anthropic<br/>ciudadano, evaluador, copiloto"]
    eleven["ElevenLabs<br/>voz"]
    foundry["Azure AI Foundry<br/>asistente, gpt-4.1-mini"]
    jev["Jev de TypeSafe AI<br/>copiloto y catarsis"]
    croma["Croma MCP<br/>consultas del asistente"]
  end

  subgraph msj["Mensajería"]
    direction TB
    kapso["Kapso y WhatsApp<br/>avisos y notas de voz"]
    acs["Azure Communication Services<br/>reemplazo previsto"]
  end

  github["GitHub Actions<br/>compila y despliega"]
  speech["Azure Speech y Language<br/>diseño del hackathon"]
  juezjev["Jev como juez de la práctica<br/>diseño del hackathon"]

  servidor -->|"HTTPS"| web
  lider -->|"consulta totales"| web
  web -->|"/api, cookie de sesión"| api
  web -.->|"token de un solo uso<br/>el audio no se guarda"| eleven
  api -->|"SQL"| db
  api -->|"SAS"| blob
  api -->|"identidad administrada"| kv
  acr -->|"imagen"| api
  github -->|"publica"| acr
  job -->|"revisa vencimientos"| db
  api --> anthropic
  api --> eleven
  api --> foundry
  api --> jev
  api --> croma
  api --> kapso
  api -.-> acs
  api -.-> speech
  api -.-> juezjev

  classDef construido fill:#2E7D32,stroke:#1B5E20,color:#FFFFFF
  classDef demo fill:#1565C0,stroke:#0D47A1,color:#FFFFFF
  classDef disenado fill:#F9A825,stroke:#F57F17,color:#000000
  classDef persona fill:#E8F5E9,stroke:#2E7D32,color:#1B5E20
  class web,api,db,blob,kv,acr,job,anthropic,eleven,foundry,croma,github construido
  class kapso demo
  class jev construido
  class acs,speech,juezjev disenado
  class servidor,lider persona
```

**Cómo leerlo**

- Todo lo del cuadro "Azure" está declarado en Bicep y lo despliega GitHub Actions al hacer push a `main`. Static Web Apps entrega la web y reenvía `/api/*` a la API en el mismo origen, así la cookie de sesión es de primera parte.
- La API es un solo proceso Bun con **una réplica fija**. La razón: los intentos de práctica (la conversación y su resultado) están **en memoria**, no en la base. Si el proceso se reinicia, se pierden. Es lo que protege la privacidad hoy, y también el motivo por el que no hay historial duradero ni juicios guardados.
- La base es PostgreSQL (clúster HorizonDB, no PostgreSQL Flexible Server como dice el diseño del hackathon). Guarda catálogo, cuentas, progreso, catarsis y preferencias de avisos. Las tablas del juez (`juicio_practica`, `resultado_practica`, `cola_mentora`, `etiqueta_calibracion`) están creadas pero nadie las usa aún.
- Claude se llama directo a la API de Anthropic, no a través de Foundry. El modelo del asistente en Foundry es `gpt-4.1-mini`, no Claude.
- La voz tiene dos caminos: el navegador transcribe hablando con ElevenLabs con un token que emite la API, y la API pide el audio del ciudadano. El audio queda en memoria unos 10 minutos y no se guarda.
- Azure Speech, Azure Language y Azure Communication Services salen del diseño del hackathon y no están en el código; van en amarillo.

---

## Nivel 3 · Componentes de la API

```mermaid
C4Component
  title Nivel 3 - Componentes de la API (apps/api y paquetes)

  Container_Ext(c3_web, "Aplicación web", "React")
  ContainerDb_Ext(c3_db, "PostgreSQL HorizonDB", "Datos persistentes")
  System_Ext(c3_anthropic, "API de Anthropic", "Claude")
  System_Ext(c3_eleven, "ElevenLabs", "Voz")
  System_Ext(c3_foundry, "Azure AI Foundry", "gpt-4.1-mini")
  System_Ext(c3_jev, "Jev de TypeSafe AI", "Preguntas cerradas")
  System_Ext(c3_kapso, "Kapso WhatsApp", "Demo")

  Container_Boundary(c3_api, "API en Bun") {
    Component(c3_auth, "auth CONSTRUIDO", "Better Auth", "Sesión por cookie. Roles servidor, lider, entrenador y admin. Cuentas sintéticas solo con SEMBRAR_CUENTAS_DEMO")
    Component(c3_domain, "domain CONSTRUIDO", "Esquemas y contrato HttpApi", "Formas de los datos y rutas compartidas por web y API")
    Component(c3_simulador, "simulador CONSTRUIDO", "Servicio de práctica", "Inicia, responde turnos y termina. Los intentos están en memoria y cada uno es de su dueño")
    Component(c3_ciudadano, "Ciudadano y evaluador CONSTRUIDO", "Cliente de Claude", "Ciudadano con claude-haiku-4-5 y evaluador con claude-haiku-5-5 en dev (configurable con ANTHROPIC_MODELO_EVALUADOR). Sin llave usa simuladores deterministas")
    Component(c3_voz, "Voz CONSTRUIDO", "Cliente de ElevenLabs", "Token de un solo uso y síntesis. Audio en memoria 10 minutos, no se guarda")
    Component(c3_juez, "juez CONSTRUIDO", "Paquete puro", "Reglas que arman el resultado del servidor: fortaleza, mejoras, estados y textos. No califica ni aprueba")
    Component(c3_juezdemo, "Juez de demostración DEMO", "JUEZ_DEMO=1", "Deriva un juicio plausible de palabras clave. Datos de demostración. En prod está apagado y el resultado sale como revisión no disponible")
    Component(c3_juezjev, "Juez con Jev DISEÑADO", "Diseño del hackathon", "12 preguntas cerradas en una solicitud. No existe en main. ABIERTO: aprobar enviar transcripciones a un tercero")
    Component(c3_asistente, "asistente CONSTRUIDO", "Foundry y Jev", "Asistente con enrutador Jev, consulta a Croma y a Foundry. Sentimiento de catarsis con Jev y respaldo local")
    Component(c3_copiloto, "Copiloto de chat CONSTRUIDO", "Reglas, Jev y Haiku", "Reglas fijas primero. Jev clasifica la situación y, si no responde, claude-haiku-5-5. Las fuentes las arma el servidor desde el Manual")
    Component(c3_catalogo, "catalogo CONSTRUIDO", "Repositorios y migraciones", "Contenido del Manual, progreso, sesiones, catarsis, líderes y totales con mínimo de 5 personas")
    Component(c3_whatsapp, "whatsapp CONSTRUIDO DEMO", "Kapso", "Webhook con firma, avisos y notas de voz. El transporte es una capa que ACS reemplazaría")
    Component(c3_utils, "Ocultar datos personales CONSTRUIDO", "packages/utils", "Tapa teléfonos, correos y cédulas antes de enviar texto a un modelo")
    Component(c3_mcp, "Endpoint MCP del catálogo CONSTRUIDO", "/mcp", "Expone el catálogo a clientes MCP")
  }

  Rel(c3_web, c3_auth, "Cookie de sesión")
  Rel(c3_web, c3_simulador, "iniciar, turno, terminar")
  Rel(c3_web, c3_asistente, "Preguntas")
  Rel(c3_web, c3_copiloto, "Chat del copiloto")
  Rel(c3_web, c3_catalogo, "Contenido, ruta, panel del líder")
  Rel(c3_simulador, c3_auth, "Quién es el dueño")
  Rel(c3_simulador, c3_ciudadano, "Respuesta del ciudadano y evaluación")
  Rel(c3_ciudadano, c3_anthropic, "HTTPS")
  Rel(c3_simulador, c3_voz, "Sesión de voz")
  Rel(c3_voz, c3_eleven, "HTTPS")
  Rel(c3_simulador, c3_juez, "Arma el resultado")
  Rel(c3_simulador, c3_juezdemo, "Pide el juicio")
  Rel(c3_simulador, c3_juezjev, "Pediría el juicio")
  Rel(c3_juezjev, c3_jev, "Diseño")
  Rel(c3_asistente, c3_foundry, "HTTPS")
  Rel(c3_asistente, c3_jev, "Ruta y sentimiento")
  Rel(c3_copiloto, c3_jev, "Situación")
  Rel(c3_copiloto, c3_anthropic, "Respaldo con Haiku y redacción")
  Rel(c3_asistente, c3_utils, "Texto sin datos personales")
  Rel(c3_copiloto, c3_utils, "Texto sin datos personales")
  Rel(c3_whatsapp, c3_asistente, "Nota de voz a catarsis")
  Rel(c3_kapso, c3_whatsapp, "Webhook firmado")
  Rel(c3_catalogo, c3_db, "SQL")
  Rel(c3_auth, c3_db, "SQL")
  Rel(c3_whatsapp, c3_catalogo, "Guarda preferencias y catarsis")
  Rel(c3_mcp, c3_catalogo, "Lee")
  Rel(c3_domain, c3_web, "Contrato compartido")

  UpdateElementStyle(c3_auth, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_domain, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_simulador, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_ciudadano, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_voz, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_juez, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_juezdemo, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_juezjev, $bgColor="#F9A825", $fontColor="#000000", $borderColor="#F57F17")
  UpdateElementStyle(c3_asistente, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_copiloto, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_catalogo, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_whatsapp, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_utils, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
  UpdateElementStyle(c3_mcp, $bgColor="#2E7D32", $fontColor="#FFFFFF", $borderColor="#1B5E20")
```

**Cómo leerlo**

- `simulador` es el centro: guarda cada intento bajo el id de su dueño, así que buscar el intento de otra persona responde "no encontrado". Esa es la regla de que el resultado individual solo lo ve el servidor.
- El juez es una **interfaz** (`JuezDePractica`) con tres posibles proveedores: ninguno (por defecto, resultado "revisión no disponible"), el de demostración (`JUEZ_DEMO=1`, activo en `dev`, apagado en `prod`) y Jev (diseñado, sin construir). El paquete `juez` solo arma el resultado a partir del juicio; nunca califica.
- Jev ya corre en dos lugares: el copiloto de chat (clasifica la situación; si no responde, Haiku) y el análisis de sentimiento de las notas de voz de catarsis (con respaldo local). Si no hay `TYPESAFE_API_KEY`, esas piezas caen al respaldo.
- Antes de que cualquier texto llegue a Foundry, Jev o Haiku, el código tapa datos personales con su propia función (`ocultarDatosPersonales`), no con Azure Language.
- No hay componente de ranking ni de comparación entre personas.

### Flujo de `terminar`

```mermaid
sequenceDiagram
  autonumber
  participant t_servidor as Servidor público
  participant t_web as Web
  participant t_api as API simulador
  participant t_mem as Intentos en memoria
  participant t_eval as Evaluador Claude
  participant t_juez as Juez
  participant t_arma as Paquete juez

  t_servidor->>t_web: Terminar y ver devolución
  t_web->>t_api: POST terminar con cookie de sesión
  t_api->>t_api: Resuelve el dueño con Better Auth
  t_api->>t_mem: Busca el intento de ese dueño
  Note over t_api,t_mem: Si el intento es de otra persona responde no encontrado
  t_api->>t_api: Verifica que siga en curso y que el servidor haya hablado
  t_api->>t_eval: Evalúa la transcripción, claude-haiku-5-5 en dev, máximo 10 s
  t_eval-->>t_api: Propuesta numérica validada o evaluación inválida
  Note over t_eval,t_api: Una propuesta inválida nunca se guarda como nota
  t_api->>t_juez: Juzga la conversación
  Note over t_juez: CONSTRUIDO como interfaz. DEMO con JUEZ_DEMO=1. DISEÑADO con Jev. Sin juez devuelve revisión no disponible
  t_juez-->>t_api: Juicio y contexto, o juez no disponible
  t_api->>t_arma: Arma el resultado del servidor
  t_arma-->>t_api: Fortaleza, mejoras y alertas, sin nota total
  t_api->>t_mem: Guarda evaluación y resultado, solo en memoria
  t_api-->>t_web: Resultado del servidor, evaluación y banderas
  t_web-->>t_servidor: Muestra solo su propio resultado
```

**Cómo leerlo**

- Los pasos 7 a 9 son los que cambiarían al conectar Jev: el juez de demostración se reemplazaría por uno que contesta 12 preguntas cerradas (diseño del hackathon). Hoy ese reemplazo no existe.
- La respuesta incluye la `evaluacion` numérica además del `resultadoServidor`. La pantalla del servidor ya no muestra nota ni barras; la nota numérica se reserva para la mentora, cuyo acceso está por decidir.
- Nada del resultado se escribe en PostgreSQL: se guarda en el proceso. Cuando los intentos se persistan hará falta el repositorio de las tablas del juez.
- Si falla la evaluación o el juez, el resultado sale con la alerta `juezNoDisponible` y nunca cuenta como "no lo hizo".
- Los pasos con audio no existen aquí: el audio de voz no pasa por `terminar` ni se guarda.

---

## Resumen de estado por pieza

| Pieza                                                                    | Estado                           | Dónde se verificó                                                        |
| ------------------------------------------------------------------------ | -------------------------------- | ------------------------------------------------------------------------ |
| Web en Static Web Apps, API en Container Apps, Key Vault, Registro, Blob | Construido                       | `docs/infrastructure.md`, `packages/infra/azure/*.bicep`                 |
| PostgreSQL HorizonDB (catálogo, auth, catarsis, avisos)                  | Construido                       | `apps/api/src/produccion.ts`, `packages/catalogo/src/base-datos.ts`      |
| Intentos de práctica en memoria                                          | Construido, volátil              | `packages/simulador/src/capa.ts`                                         |
| Claude por API de Anthropic (ciudadano y evaluador)                      | Construido                       | `packages/simulador/src/claude.ts`                                       |
| Voz con ElevenLabs                                                       | Construido                       | `packages/simulador/src/voz.ts`                                          |
| Asistente en Foundry (`gpt-4.1-mini`)                                    | Construido                       | `packages/asistente/src/modelo.ts`, `docs/ESTADO.md`                     |
| Jev en copiloto y en sentimiento de catarsis                             | Construido (llave por confirmar) | `apps/api/src/copiloto-chat.ts`, `packages/asistente/src/sentimiento.ts` |
| Juez de demostración                                                     | DEMO, solo en `dev`              | `packages/simulador/src/juez.ts`, `api.bicep`                            |
| Paquete `@govtech/juez` y resultado del servidor                         | Construido                       | `packages/juez/src`, `packages/simulador/src/motor.ts`                   |
| Jev como juez de 12 preguntas                                            | Diseñado                         | diseño del hackathon                                                     |
| Tablas del juez en Postgres                                              | Creadas, sin repositorio         | `packages/catalogo/src/migraciones/0010_juez.ts`                         |
| WhatsApp con Kapso                                                       | Construido, demo                 | `packages/whatsapp/src`                                                  |
| Azure Communication Services, Azure Speech, Azure Language               | Diseñado                         | diseño del hackathon                                                     |
| Qué ve la mentora, publicar totales a la Alcaldía                        | Abierto                          | `docs/ESTADO.md`, decisiones abiertas                                    |

## Por confirmar

- Si `TYPESAFE_API_KEY` está cargada hoy en el Key Vault del despliegue. El código la prevé (`api.bicep`), pero no se comprobó, ni se consultó Azure.
- Si la tarea de vencimientos está activa en el entorno real. En Bicep está apagada en `dev` y encendida en `prod`.
- Si hay un entorno `prod` desplegado distinto de `dev`. Aquí se dibujó `dev`, que es el que describe `docs/ESTADO.md`.
- Dónde y cómo se guardan las transcripciones de catarsis (tabla en PostgreSQL; no se verificó si van cifradas).
- Cuándo se persisten los intentos de práctica y quién escribirá el repositorio del juez.
- Qué ve la mentora y si el coordinador y la Alcaldía comparten el mismo nivel de totales.
- Si Jev se ofrece para el juez con las condiciones de datos que describe el diseño del hackathon (región, retención, español).
