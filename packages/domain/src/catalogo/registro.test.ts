import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { PermisoUso } from "./permiso.ts";
import { DatosContenido, verificarListaDeChequeo } from "./registro.ts";

const imagen = Schema.decodeUnknownSync(DatosContenido)({
  codigo: "I-0001",
  titulo: "Infografía de demostración",
  descripcion: "Datos de demostración",
  clasificacion: {
    tema: "TEC-COM",
    subtemaId: "acf3b2d7-6754-4b8d-822d-6459fee86d03",
    ciclo: 1,
    temasRelacionados: [],
    competencias: [{ competencia: "comunicacion_efectiva", peso: 1 }],
    modalidades: ["virtual_asincronica"],
    poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
    canales: [],
    roles: [],
  },
  cuerpo: {
    tipo: "imagen",
    formato: "png",
    proveedorVideo: null,
    urlExterna: null,
    autorFuente: "DDCS",
    permiteDescarga: false,
    transcripcion: null,
    textoAlternativo: null,
    personasIdentificables: true,
  },
  fuenteRef: "DDCS",
  duracionMin: 1,
  horasEquivalentes: null,
  revisarAntesDe: null,
});

const permiso = (tipo: string, id: string) =>
  Schema.decodeUnknownSync(PermisoUso)({
    id,
    contenidoId: "77777777-7777-4777-8777-777777777777",
    version: 1,
    versionAnteriorId: null,
    tipo,
    titular: "Titular de demostración",
    otorgadoPor: "DDCS",
    alcance: ["mostrar"],
    licenciaCondiciones: "Uso interno",
    evidenciaArchivoId: "88888888-8888-4888-8888-888888888888",
    declaracionAceptada: true,
    otorgadoEn: "2026-12-01",
    vigenteHasta: null,
    revocadoEn: null,
    motivoRevocacion: null,
    registradoPor: "11111111-1111-4111-8111-111111111111",
    registradoEn: "2026-12-01T10:00:00.000Z",
  });

describe("verificarListaDeChequeo", () => {
  it("asks material for a permit, alt text and an image authorization when people appear", () => {
    const resultado = verificarListaDeChequeo(imagen, [], "2026-12-12");

    expect(resultado.faltantes).toEqual([
      "Fuente o autor, y permiso de uso registrado y vigente",
      "Accesibilidad: transcripción en video y audio, texto alternativo en imágenes",
      "Autorización de imagen registrada si aparecen personas identificables",
      "Archivo del material subido y procesado",
    ]);
  });

  it("passes once the permit, the image authorization and the alt text are there", () => {
    const completa = Schema.decodeUnknownSync(DatosContenido)({
      ...Schema.encodeSync(DatosContenido)(imagen),
      cuerpo: {
        ...Schema.encodeSync(DatosContenido)(imagen).cuerpo,
        textoAlternativo: "Pasos para orientar",
      },
    });
    const permisos = [
      permiso("propio_ddcs", "55555555-5555-4555-8555-555555555555"),
      permiso("autorizacion_imagen", "66666666-6666-4666-8666-666666666666"),
    ];

    const listo = [{ rol: "original", estado: "listo" }] as const;
    const pendiente = [...listo, { rol: "pdf", estado: "subido" }] as const;

    expect(verificarListaDeChequeo(completa, permisos, "2026-12-12", listo).faltantes).toEqual([]);
    expect(verificarListaDeChequeo(completa, permisos, "2026-12-12", pendiente).faltantes).toEqual([
      "Archivo del material subido y procesado",
    ]);
  });

  it("does not ask Manual content for a permit, only for its source", () => {
    const tarjeta = Schema.decodeUnknownSync(DatosContenido)({
      ...Schema.encodeSync(DatosContenido)(imagen),
      codigo: "T-0001",
      cuerpo: {
        tipo: "tarjeta",
        protocoloCodigo: null,
        formato: "vf",
        enunciado: "Demostración",
        opciones: [
          { id: "v", texto: "Verdadero" },
          { id: "f", texto: "Falso" },
        ],
        correctas: ["v"],
        explicacion: "Demostración.",
        mediaUrl: null,
      },
    });

    expect(verificarListaDeChequeo(tarjeta, [], "2026-12-12").faltantes).toEqual([]);
  });

  it("blocks a title with a term the Manual asks to avoid, but not a long one", () => {
    const despectivo = Schema.decodeUnknownSync(DatosContenido)({
      ...Schema.encodeSync(DatosContenido)(imagen),
      titulo: "Cómo atender al indigente",
    });
    const largo = Schema.decodeUnknownSync(DatosContenido)({
      ...Schema.encodeSync(DatosContenido)(imagen),
      titulo: Array.from({ length: 30 }, () => "palabra").join(" "),
    });

    expect(verificarListaDeChequeo(despectivo, [], "2026-12-12").faltantes).toContain(
      "Título y descripción en lenguaje claro",
    );
    expect(verificarListaDeChequeo(largo, [], "2026-12-12").faltantes).not.toContain(
      "Título y descripción en lenguaje claro",
    );
  });

  it("marks length on the phone and review date as recommended, not mandatory", () => {
    const resultado = verificarListaDeChequeo(imagen, [], "2026-12-12");
    const recomendados = resultado.items.filter((item) => !item.obligatorio).map((item) => item.id);

    expect(recomendados).toEqual(["peso_celular", "vigencia"]);
  });
});
