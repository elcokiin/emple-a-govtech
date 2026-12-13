import { describe, expect, it } from "vitest";
import { urlYouTube } from "./contenido.ts";
import { completaContenido } from "./progreso.ts";

describe("urlYouTube", () => {
  it("turns watch, short and embed links into a youtube-nocookie player URL", () => {
    const esperado = "https://www.youtube-nocookie.com/embed/aBcDeFgHiJk";

    expect(urlYouTube("https://www.youtube.com/watch?v=aBcDeFgHiJk")).toBe(esperado);
    expect(urlYouTube("https://youtu.be/aBcDeFgHiJk?t=30")).toBe(esperado);
    expect(urlYouTube("https://www.youtube.com/embed/aBcDeFgHiJk")).toBe(esperado);
    expect(urlYouTube("https://www.youtube-nocookie.com/embed/aBcDeFgHiJk")).toBe(esperado);
  });

  it("refuses links that are not a YouTube video", () => {
    expect(urlYouTube("https://vimeo.com/123456")).toBeUndefined();
    expect(urlYouTube("https://www.youtube.com.example.org/watch?v=aBcDeFgHiJk")).toBeUndefined();
    expect(urlYouTube("http://www.youtube.com/watch?v=aBcDeFgHiJk")).toBeUndefined();
  });
});

describe("completaContenido", () => {
  it("applies the completion rule of each kind (scope §3.7)", () => {
    expect(completaContenido("video", 5, 79, 0)).toBe(false);
    expect(completaContenido("video", 5, 80, 0)).toBe(true);
    expect(completaContenido("documento", 10, 40, 299)).toBe(false);
    expect(completaContenido("documento", 10, 40, 300)).toBe(true);
    expect(completaContenido("presentacion", 10, 100, 0)).toBe(true);
    expect(completaContenido("enlace", 1, 0, 0)).toBe(true);
  });
});
