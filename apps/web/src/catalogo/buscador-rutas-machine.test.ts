import { BookOpen, LayoutGrid, MessageCircle, Search } from "lucide-react";
import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import {
  MAX_RECIENTES,
  buscadorRutasMachine,
  construirGruposBusqueda,
  esAtajoBuscador,
  moverIndice,
  normalizarTexto,
  registrarReciente,
} from "./buscador-rutas-machine.ts";
import type { NavSection } from "./marco.tsx";

const seccionesPrueba: ReadonlyArray<NavSection> = [
  {
    id: "servidor",
    title: "Mi ruta",
    items: [
      { id: "inicio", label: "Inicio", href: "?", icon: LayoutGrid, active: true },
      { id: "temas", label: "Explorar catálogo", href: "?vista=temas", icon: Search },
    ],
  },
  {
    id: "simulador",
    title: "Simulador",
    items: [
      {
        id: "practicar",
        label: "Practicar",
        href: "?vista=practicar",
        icon: MessageCircle,
        badge: "IA",
      },
    ],
  },
  {
    id: "ayuda",
    title: "Ayuda",
    items: [{ id: "academia", label: "Academia", href: "?vista=academia", icon: BookOpen }],
  },
];

describe("buscadorRutasMachine y utilidades", () => {
  it("normaliza acentos y mayúsculas al buscar", () => {
    expect(normalizarTexto("  Explorar Catálogo  ")).toBe("explorar catalogo");
    expect(normalizarTexto("Revisión y Gestión")).toBe("revision y gestion");
  });

  it("antepone Recientes válidos al rol actual cuando la consulta está vacía", () => {
    const resultado = construirGruposBusqueda(seccionesPrueba, "", [
      "admin-inexistente",
      "practicar",
      "academia",
    ]);

    expect(resultado.grupos[0]?.id).toBe("recientes");
    expect(resultado.grupos[0]?.opciones.map((opcion) => opcion.item.id)).toEqual([
      "practicar",
      "academia",
    ]);
    expect(resultado.opciones).toHaveLength(6);
    expect(resultado.opciones.map((opcion) => opcion.indice)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("filtra por etiqueta, sección o insignia ignorando tildes y omitiendo Recientes", () => {
    const porEtiqueta = construirGruposBusqueda(seccionesPrueba, "catalogo", ["practicar"]);
    expect(porEtiqueta.grupos.map((grupo) => grupo.id)).toEqual(["servidor"]);
    expect(porEtiqueta.opciones.map((opcion) => opcion.item.id)).toEqual(["temas"]);

    const porInsignia = construirGruposBusqueda(seccionesPrueba, "simulador ia", []);
    expect(porInsignia.opciones.map((opcion) => opcion.item.id)).toEqual(["practicar"]);

    const sinCoincidencias = construirGruposBusqueda(seccionesPrueba, "zzzz", ["practicar"]);
    expect(sinCoincidencias.grupos).toEqual([]);
    expect(sinCoincidencias.opciones).toEqual([]);
  });

  it("reconoce Ctrl+K y Cmd+K ignorando repetición y otros modificadores", () => {
    expect(
      esAtajoBuscador({
        key: "k",
        ctrlKey: true,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        repeat: false,
      }),
    ).toBe(true);

    expect(
      esAtajoBuscador({
        key: "K",
        ctrlKey: false,
        metaKey: true,
        altKey: false,
        shiftKey: false,
        repeat: false,
      }),
    ).toBe(true);

    expect(
      esAtajoBuscador({
        key: "k",
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        repeat: false,
      }),
    ).toBe(false);

    expect(
      esAtajoBuscador({
        key: "k",
        ctrlKey: true,
        metaKey: false,
        altKey: false,
        shiftKey: true,
        repeat: false,
      }),
    ).toBe(false);

    expect(
      esAtajoBuscador({
        key: "k",
        ctrlKey: true,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        repeat: true,
      }),
    ).toBe(false);
  });

  it("envuelve el índice activo y mantiene recientes únicos con tope", () => {
    expect(moverIndice(0, -1, 4)).toBe(3);
    expect(moverIndice(3, 1, 4)).toBe(0);
    expect(moverIndice(2, 1, 0)).toBe(0);

    let recientes: ReadonlyArray<string> = [];
    for (const id of ["a", "b", "c", "d", "e", "b"]) {
      recientes = registrarReciente(recientes, id);
    }
    expect(recientes).toHaveLength(MAX_RECIENTES);
    expect(recientes).toEqual(["b", "e", "d", "c"]);
  });

  it("gestiona apertura, filtrado, teclado y selección persistiendo recientes", () => {
    const guardados: Array<ReadonlyArray<string>> = [];
    const actor = createActor(buscadorRutasMachine, {
      input: {
        escucharAtajo: false,
        inicialesRecientes: ["inicio"],
        guardar: (lista) => {
          guardados.push(lista);
        },
      },
    });
    actor.start();

    expect(actor.getSnapshot().value).toBe("cerrado");

    actor.send({ type: "alternar" });
    expect(actor.getSnapshot().value).toBe("abierto");

    actor.send({ type: "mover", delta: 1, total: 3 });
    expect(actor.getSnapshot().context.indiceActivo).toBe(1);

    actor.send({ type: "buscar", consulta: "acad" });
    expect(actor.getSnapshot().context.consulta).toBe("acad");
    expect(actor.getSnapshot().context.indiceActivo).toBe(0);

    actor.send({ type: "seleccionar", id: "academia" });
    expect(actor.getSnapshot().value).toBe("cerrado");
    expect(actor.getSnapshot().context.consulta).toBe("");
    expect(actor.getSnapshot().context.recientes).toEqual(["academia", "inicio"]);
    expect(guardados.at(-1)).toEqual(["academia", "inicio"]);

    actor.send({ type: "registrarVisita", id: "practicar" });
    expect(actor.getSnapshot().context.recientes).toEqual(["practicar", "academia", "inicio"]);

    actor.stop();
  });
});
