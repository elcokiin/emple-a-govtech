import type { RolUsuario } from "@govtech/domain/auth";
import * as Atom from "effect/reactivity/Atom";

/** Part of a screenshot to spotlight, in percent of the image (left, top, width, height). */
export interface Foco {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** One stop of the guided tour: a real screen, the component to look at and a recorded voice. */
export interface PasoGuia {
  readonly id: string;
  readonly quien: string;
  /** Role that uses this screen; only that role gets the link to try it. */
  readonly rol: RolUsuario;
  readonly titulo: string;
  readonly texto: string;
  /** Screenshot in `public/academia/<id>.webp`; `movil` screens are shown in a phone frame. */
  readonly movil: boolean;
  readonly foco: Foco;
  /** View the step talks about, to try it for real after listening. */
  readonly vista: string;
}

/**
 * The guided tour. Each voice is a static file recorded once (`public/academia/voz/<id>.mp3`),
 * so listening costs no voice provider calls. Keep `texto` in sync with the recording.
 */
export const GUIA: ReadonlyArray<PasoGuia> = [
  {
    id: "inicio",
    quien: "Servidor",
    rol: "servidor",
    titulo: "Tu inicio",
    texto:
      "Este es tu inicio. Desde aquí entras a tu ruta, al reto diario y al simulador para practicar.",
    movil: true,
    foco: { x: 3, y: 33, w: 91, h: 23 },
    vista: "",
  },
  {
    id: "ruta",
    quien: "Servidor",
    rol: "servidor",
    titulo: "Mi ruta y el PIN",
    texto:
      "En Mi ruta ves tu avance hacia el PIN: cada sesión a la que asistes y cada microcurso que terminas suman puntos.",
    movil: true,
    foco: { x: 4, y: 32, w: 90, h: 46 },
    vista: "ruta",
  },
  {
    id: "reto",
    quien: "Servidor",
    rol: "servidor",
    titulo: "Reto diario",
    texto:
      "El reto diario son cinco tarjetas del Manual. Eliges una respuesta y recibes la cita que la respalda.",
    movil: true,
    foco: { x: 9, y: 83, w: 83, h: 15 },
    vista: "ruta",
  },
  {
    id: "practicar",
    quien: "Servidor",
    rol: "servidor",
    titulo: "Practicar con un caso",
    texto:
      "En Practicar eliges un caso, como el de Esther, y conversas con un ciudadano simulado, por voz o por chat.",
    movil: true,
    foco: { x: 7, y: 31, w: 87, h: 20 },
    vista: "practicar",
  },
  {
    id: "insignias",
    quien: "Servidor",
    rol: "servidor",
    titulo: "Retroalimentación e insignias",
    texto:
      "Al terminar recibes tu retroalimentación, que solo ves tú. Tus logros se vuelven insignias.",
    movil: true,
    foco: { x: 8, y: 38, w: 86, h: 30 },
    vista: "insignias",
  },
  {
    id: "lider",
    quien: "Líder de entidad",
    rol: "lider",
    titulo: "Totales de la entidad",
    texto:
      "La líder de entidad ve solo totales de su equipo, nunca a una persona sola, y crea sesiones con ayuda de la IA.",
    movil: false,
    foco: { x: 20, y: 19, w: 78, h: 18 },
    vista: "consola",
  },
  {
    id: "entrenador",
    quien: "Entrenador",
    rol: "entrenador",
    titulo: "Indicadores del reto",
    texto:
      "El entrenador ve los indicadores del reto: uso activo, Cuidadores recurrentes, satisfacción de los servidores y recordación.",
    movil: false,
    foco: { x: 20, y: 39, w: 78, h: 21 },
    vista: "entrenador",
  },
];

/** `?paso=` in the URL, 1-based; anything else starts the tour at the first step. */
export const pasoGuiaAtom = Atom.searchParam("paso");

export const indiceGuia = (paso: string): number => {
  const numero = Number.parseInt(paso, 10);
  return Number.isInteger(numero) && numero >= 1 && numero <= GUIA.length ? numero - 1 : 0;
};
