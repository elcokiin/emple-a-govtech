/**
 * `bun run catalogo:verificar-lenguaje [carpeta]`: runs the plain-language verifier (scope §6.4) over
 * every seed entry and prints the findings. It exits with an error only when a title or description
 * has an `error` finding, the same rule the checklist applies. Phrases to avoid are not checked:
 * they name the terms on purpose.
 */
import { resolve } from "node:path";
import { type Hallazgo, verificarLenguajeClaro } from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { leerCarpetaSemilla } from "../src/semilla/carpeta.ts";
import { SemillaContenido } from "../src/semilla/esquema.ts";

const carpeta = resolve(import.meta.dirname, "..", process.argv[2] ?? "semilla");

type Campo = { readonly nombre: string; readonly texto: string; readonly enunciado: boolean };

const campos = (entrada: SemillaContenido): ReadonlyArray<Campo> => {
  const cuerpo = entrada.cuerpo;
  const comunes: Array<Campo> = [
    { nombre: "titulo", texto: entrada.titulo, enunciado: false },
    { nombre: "descripcion", texto: entrada.descripcion, enunciado: false },
  ];
  if (cuerpo.tipo === "tarjeta") {
    comunes.push(
      { nombre: "enunciado", texto: cuerpo.enunciado, enunciado: true },
      { nombre: "explicacion", texto: cuerpo.explicacion, enunciado: false },
    );
  }
  if (cuerpo.tipo === "protocolo") {
    comunes.push(
      { nombre: "definicion", texto: cuerpo.definicion, enunciado: false },
      ...cuerpo.queHacer.map((texto, indice) => ({
        nombre: `queHacer[${indice + 1}]`,
        texto,
        enunciado: false,
      })),
    );
  }
  if (cuerpo.tipo === "caso") {
    comunes.push(
      { nombre: "situacion", texto: cuerpo.situacion, enunciado: false },
      { nombre: "accionEsperada", texto: cuerpo.accionEsperada, enunciado: false },
    );
  }
  return comunes;
};

const programa = Effect.gen(function* () {
  const { entradas } = yield* leerCarpetaSemilla(carpeta);
  let errores = 0;
  let advertencias = 0;
  let bloqueantes = 0;
  for (const cruda of entradas) {
    const entrada = yield* Schema.decodeUnknownEffect(SemillaContenido)(cruda);
    const hallazgos: Array<readonly [string, Hallazgo]> = [];
    for (const campo of campos(entrada)) {
      const tipo = campo.enunciado ? "enunciado" : "general";
      for (const hallazgo of verificarLenguajeClaro({ texto: campo.texto, tipo })) {
        hallazgos.push([campo.nombre, hallazgo]);
      }
    }
    if (hallazgos.length === 0) {
      continue;
    }
    console.log(`\n${entrada.codigo} · ${entrada.titulo}`);
    for (const [campo, hallazgo] of hallazgos) {
      const marca = hallazgo.severidad === "error" ? "ERROR" : "aviso";
      const sugerencia = hallazgo.sugerencia === null ? "" : ` → ${hallazgo.sugerencia}`;
      console.log(`  [${marca}] ${campo}: ${hallazgo.mensaje}${sugerencia}`);
      if (hallazgo.severidad === "error") {
        errores += 1;
        if (campo === "titulo" || campo === "descripcion") {
          bloqueantes += 1;
        }
      } else {
        advertencias += 1;
      }
    }
  }
  console.log(
    `\n${entradas.length} entradas · ${errores} errores (${bloqueantes} en títulos o descripciones) · ${advertencias} avisos`,
  );
  if (bloqueantes > 0) {
    process.exitCode = 1;
  }
});

await Effect.runPromise(programa);
