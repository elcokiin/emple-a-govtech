import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Canonical mapping between Azure Key Vault secret names (kebab-case, matching `api.bicep`)
 * and the environment variables consumed by the API and scripts.
 */
export const MAPA_SECRETOS = {
  "catalogo-database-url": "CATALOGO_DATABASE_URL",
  "catalogo-clave-cifrado": "CATALOGO_CLAVE_CIFRADO",
  "catalogo-storage-connection-string": "CATALOGO_STORAGE_CONNECTION_STRING",
  "better-auth-secret": "BETTER_AUTH_SECRET",
  "azure-foundry-api-key": "AZURE_FOUNDRY_API_KEY",
  "anthropic-api-key": "ANTHROPIC_API_KEY",
  "elevenlabs-api-key": "ELEVENLABS_API_KEY",
  "croma-api-key": "CROMA_API_KEY",
  "typesafe-api-key": "TYPESAFE_API_KEY",
  "kapso-api-key": "KAPSO_API_KEY",
  "kapso-webhook-secret": "KAPSO_WEBHOOK_SECRET",
  "avisos-token": "AVISOS_TOKEN",
  "catalogo-mcp-token": "CATALOGO_MCP_TOKEN",
} as const satisfies Record<string, string>;

const ENTRADAS_SECRETOS = Object.entries(MAPA_SECRETOS);

/** Parses KEY=VALUE lines from an env file without logging or mutating `process.env`. */
export function parsearArchivoEnv(contenido: string): Map<string, string> {
  const resultado = new Map<string, string>();
  for (const lineaCruda of contenido.split(/\r?\n/u)) {
    const linea = lineaCruda.trim();
    if (linea === "" || linea.startsWith("#")) {
      continue;
    }
    const separador = linea.indexOf("=");
    if (separador <= 0) {
      continue;
    }
    const clave = linea.slice(0, separador).trim();
    let valor = linea.slice(separador + 1).trim();
    if (
      (valor.startsWith('"') && valor.endsWith('"')) ||
      (valor.startsWith("'") && valor.endsWith("'"))
    ) {
      valor = valor.slice(1, -1);
    }
    if (clave !== "" && valor !== "") {
      resultado.set(clave, valor);
    }
  }
  return resultado;
}

const binarioAz = (): string => Bun.which("az") ?? (process.platform === "win32" ? "az.cmd" : "az");

const ejecutarAz = async (args: ReadonlyArray<string>): Promise<string> => {
  const proc = Bun.spawn([binarioAz(), ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (exitCode !== 0) {
    throw new Error(
      `Azure CLI falló (${exitCode}): ${stderr.trim() || "verifica haber ejecutado `az login` y tener el rol Key Vault Secrets User."}`,
    );
  }
  return stdout.trim();
};

const listarSecretosHabilitados = async (vault: string): Promise<Array<string>> => {
  const salida = await ejecutarAz([
    "keyvault",
    "secret",
    "list",
    "--vault-name",
    vault,
    "--query",
    "[?attributes.enabled].name",
    "-o",
    "tsv",
  ]);
  if (salida === "") {
    return [];
  }
  return salida
    .split(/\r?\n/u)
    .map((nombre) => nombre.trim())
    .filter((nombre) => nombre !== "");
};

const leerSecreto = async (vault: string, nombre: string): Promise<string> =>
  ejecutarAz([
    "keyvault",
    "secret",
    "show",
    "--vault-name",
    vault,
    "--name",
    nombre,
    "--query",
    "value",
    "-o",
    "tsv",
  ]);

const guardarSecreto = async (vault: string, nombre: string, valor: string): Promise<void> => {
  await ejecutarAz([
    "keyvault",
    "secret",
    "set",
    "--vault-name",
    vault,
    "--name",
    nombre,
    "--value",
    valor,
    "--output",
    "none",
  ]);
};

export interface OpcionesCli {
  readonly subcomando: "ejecutar" | "listar" | "subir" | "ayuda";
  readonly vault: string | undefined;
  readonly archivo: string;
  readonly soloJson: boolean;
  readonly comando: ReadonlyArray<string>;
}

export function parsearArgumentos(
  args: ReadonlyArray<string>,
  entorno: Readonly<Record<string, string | undefined>> = process.env,
): OpcionesCli {
  const primero = args[0];
  const subcomando: OpcionesCli["subcomando"] =
    primero === "ejecutar" || primero === "listar" || primero === "subir" ? primero : "ayuda";

  let vault = entorno["AZURE_KEY_VAULT_NAME"]?.trim() || undefined;
  let archivo = ".env";
  let soloJson = false;
  const comando: Array<string> = [];

  for (let i = 1; i < args.length; i += 1) {
    const actual = args[i];
    if (actual === "--") {
      comando.push(...args.slice(i + 1));
      break;
    }
    if (actual === "--json") {
      soloJson = true;
      continue;
    }
    if (actual === "--vault" && args[i + 1] !== undefined) {
      vault = args[i + 1];
      i += 1;
      continue;
    }
    if (actual === "--archivo" && args[i + 1] !== undefined) {
      archivo = args[i + 1] ?? ".env";
      i += 1;
    }
  }

  return { subcomando, vault, archivo, soloJson, comando };
}

const imprimirAyuda = (): void => {
  console.log(`Uso: bun run packages/infra/src/secretos-azure.ts <subcomando> [opciones]

Subcomandos:
  listar   [--vault <nombre>]                      Lista los secretos configurados en Key Vault (sin valores)
  subir    [--vault <nombre>] [--archivo .env]     Migra las llaves de un .env a Azure Key Vault
  ejecutar [--vault <nombre>] -- <cmd> [args...]   Carga secretos en memoria y ejecuta el comando sin escribir .env

Variable de entorno opcional:
  AZURE_KEY_VAULT_NAME   Nombre del Key Vault si no se pasa --vault.`);
};

const exigirVault = (vault: string | undefined): string => {
  if (vault === undefined || vault === "") {
    throw new Error(
      "Falta el nombre del Key Vault. Define AZURE_KEY_VAULT_NAME o pasa --vault <nombre>.",
    );
  }
  return vault;
};

const main = async (): Promise<void> => {
  const opciones = parsearArgumentos(process.argv.slice(2));
  if (opciones.subcomando === "ayuda") {
    imprimirAyuda();
    return;
  }

  const vault = exigirVault(opciones.vault);

  if (opciones.subcomando === "listar") {
    const presentes = new Set(await listarSecretosHabilitados(vault));
    const configurados = ENTRADAS_SECRETOS.filter(([clave]) => presentes.has(clave));
    const nombresJson = JSON.stringify(configurados.map(([nombre]) => nombre));
    if (opciones.soloJson) {
      console.log(nombresJson);
      return;
    }
    console.log(`Key Vault: ${vault}`);
    console.log(`Secretos presentes (${configurados.length}/${ENTRADAS_SECRETOS.length}):`);
    for (const [nombre, variable] of configurados) {
      console.log(`  - ${nombre} -> ${variable}`);
    }
    console.log(`\nParámetro Bicep secretosActivos:\n  ${nombresJson}`);
    return;
  }

  if (opciones.subcomando === "subir") {
    const ruta = resolve(process.cwd(), opciones.archivo);
    const valores = parsearArchivoEnv(readFileSync(ruta, "utf8"));
    const subidos: Array<string> = [];
    for (const [nombreSecreto, variable] of ENTRADAS_SECRETOS) {
      const valor = valores.get(variable);
      if (valor === undefined) {
        continue;
      }
      await guardarSecreto(vault, nombreSecreto, valor);
      subidos.push(nombreSecreto);
      console.log(`Guardado en Key Vault: ${nombreSecreto} (${variable})`);
    }
    if (subidos.length === 0) {
      console.log(`No se encontraron secretos conocidos con valor en ${opciones.archivo}.`);
      return;
    }
    console.log(
      `\nListo (${subidos.length} secretos). Ya puedes borrar esas líneas de ${opciones.archivo} y usar \`bun run dev:azure\`.`,
    );
    console.log(`Parámetro Bicep secretosActivos:\n  ${JSON.stringify(subidos)}`);
    return;
  }

  if (opciones.comando.length === 0) {
    throw new Error("Indica el comando a ejecutar después de `--` (ej. `-- bun run dev`).");
  }

  const presentes = new Set(await listarSecretosHabilitados(vault));
  const activos = ENTRADAS_SECRETOS.filter(([clave]) => presentes.has(clave));
  const secretosCargados: Record<string, string> = {};

  for (const [clave, variable] of activos) {
    secretosCargados[variable] = await leerSecreto(vault, clave);
  }

  console.log(
    `Cargados ${activos.length} secretos en memoria desde Key Vault (${vault}). Ningún archivo .env fue modificado.`,
  );

  const [ejecutable, ...resto] = opciones.comando;
  if (ejecutable === undefined) {
    throw new Error("Comando vacío.");
  }

  const hijo = Bun.spawn([ejecutable, ...resto], {
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
    env: { ...process.env, ...secretosCargados },
  });

  const reenviar = (senal: NodeJS.Signals) => {
    hijo.kill(senal);
  };
  process.on("SIGINT", reenviar);
  process.on("SIGTERM", reenviar);

  const codigo = await hijo.exited;
  process.exit(codigo);
};

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
