"""Usuarios sintéticos: revisa los datos, regenera la ficha y crea variantes.

python docs/casos/variantes.py                        revisa y regenera 3-usuarios-sinteticos.md (luego: bun run fmt)
python docs/casos/variantes.py U26 --semilla 7        una variante en JSON (misma semilla, mismo resultado)
python docs/casos/variantes.py U26 --cantidad 5       varias variantes
"""
import argparse, json, random, re, sys
from pathlib import Path

AQUI = Path(__file__).parent
CFG = json.loads((AQUI / "usuarios.json").read_text(encoding="utf-8"))
ETIQUETAS = {"expresion": "Forma de expresarse", "conoce_el_tramite": "Conoce el trámite", "experiencia_previa": "Experiencia previa"}
USUARIOS = {u["id"]: u for u in CFG["usuarios"]}


def variante(u, semilla):
    """Combina los ejes de variación. El ánimo sale del rango de la situación, nunca del grupo poblacional."""
    r = random.Random(f"{u['id']}-{semilla}")
    v = {"usuario": u["id"], "nombre": u["nombre"], "semilla": semilla, "modo": u["modo"],
         "canal": r.choice(u["canales"]), "animo": r.randint(*u["animo_inicial"]),
         "giro": r.choice(u["giros"]), "turno_del_giro": r.randint(2, 4), "resolucion": r.choice(u["resoluciones"])}
    if u["modo"] == "conversación":
        v |= {eje: r.choice(op) for eje, op in CFG["variacion"].items()} | u.get("fijo", {})
    return v


def revisar():
    errores = []
    casos = set(re.findall(r"^\| (C\d\d) \|", (AQUI / "1-casos-del-manual.md").read_text(encoding="utf-8"), re.M))
    bordes = set(re.findall(r"^\| (E\d\d) \|", (AQUI / "2-casos-borde.md").read_text(encoding="utf-8"), re.M))
    if len(USUARIOS) != len(CFG["usuarios"]):
        errores.append("hay usuarios con el mismo id")
    for u in CFG["usuarios"]:
        for campo in ("canales", "se_calma_si", "se_tensa_si", "giros", "resoluciones", "competencias", "exito"):
            if not u.get(campo):
                errores.append(f"{u['id']}: falta {campo}")
        if u["caso"] not in casos:
            errores.append(f"{u['id']}: no existe {u['caso']}")
        errores += [f"{u['id']}: no existe {e}" for e in u["bordes"] if e not in bordes]
        a, b = u["animo_inicial"]
        if not 1 <= a <= b <= 5:
            errores.append(f"{u['id']}: ánimo fuera de rango")
    errores += [f"{c}: sin usuario sintético" for c in sorted(casos - {u["caso"] for u in CFG["usuarios"]})]
    return errores


def ficha():
    s = ["# Usuarios sintéticos", "",
         "Generado desde `usuarios.json` con `python docs/casos/variantes.py`. No editar a mano.", "", CFG["nota"], "",
         "## Flujo de una conversación", "```mermaid", "flowchart TD",
         "  A[Llega con un ánimo de 1 a 5] --> B[Cuenta su situación]", "  B --> C{El servidor responde}",
         "  C -->|Escucha, reconoce, aclara| D[Sube el ánimo y cuenta lo que no decía]",
         "  C -->|Jerga, juicio, evasivas| E[Baja el ánimo]", "  D --> G[Aparece un giro]", "  E --> G",
         "  G --> H{El servidor se adapta}", "  H -->|Queda claro qué sigue| I[Cierre logrado]",
         "  H -->|Falta algo y quedan turnos| C", "  H -->|Ánimo 1 dos turnos seguidos| J[Pide al coordinador o se va]",
         "  I --> K[Feedback privado]", "  J --> K", "```", "",
         "En modo **decisión** no hay conversación: el servidor elige qué hacer en cada paso y ve la respuesta del Manual.", "",
         "## Cómo cambia el ánimo", "| Si el servidor... | Cambio |", "|---|---|"]
    s += [f"| {x['si']} | {x['cambio']:+d} |" for x in CFG["reglas_animo"]]
    s += ["", "El ánimo va de 1 (muy alterado) a 5 (tranquilo). Los valores son propuesta nuestra y se ajustan al probar.", "",
          "## Qué varía", "| Eje | Opciones |", "|---|---|",
          "| Canal | Los que tienen sentido para cada usuario |", "| Ánimo inicial | Rango propio de la situación |",
          "| Giro | Uno por práctica, entre el turno 2 y el 4 |",
          "| Resolución | Se puede hoy, falta un requisito, otra entidad, no procede o toma tiempo |"]
    s += [f"| {ETIQUETAS[e]} | {', '.join(o)} |" for e, o in CFG["variacion"].items()]
    s += ["", "## Resumen", "| ID | Nombre | Caso | Nivel | Modo | Casos borde |", "|---|---|---|---|---|---|"]
    s += [f"| {u['id']} | {u['nombre']} | {u['caso']} | {u['nivel']} | {u['modo']} | {', '.join(u['bordes'])} |" for u in CFG["usuarios"]]
    s += ["", "## Fichas"]
    for u in CFG["usuarios"]:
        a, b = u["animo_inicial"]
        s += ["", f"### {u['id']} · {u['nombre']}", u["situacion"], "",
              f"- **Necesita:** {u['necesita']}", f"- **No lo dice de entrada:** {u['no_dice']}",
              f"- **Llega con ánimo:** {a if a == b else f'{a} a {b}'} · **Canales:** {', '.join(u['canales'])}",
              f"- **Se calma si:** {'; '.join(u['se_calma_si'])}.", f"- **Se tensa si:** {'; '.join(u['se_tensa_si'])}.",
              f"- **Giros:** {'; '.join(u['giros'])}.", f"- **Resoluciones posibles:** {', '.join(u['resoluciones'])}.",
              f"- **Evalúa:** {' y '.join(u['competencias'])}.", f"- **Termina bien si:** {u['exito']}"]
    (AQUI / "3-usuarios-sinteticos.md").write_text("\n".join(s) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser()
    p.add_argument("usuario", nargs="?", choices=USUARIOS)
    p.add_argument("--semilla", type=int, default=1)
    p.add_argument("--cantidad", type=int, default=1)
    a = p.parse_args()
    if a.usuario:
        v = [variante(USUARIOS[a.usuario], a.semilla + i) for i in range(a.cantidad)]
        print(json.dumps(v if a.cantidad > 1 else v[0], ensure_ascii=False, indent=1))
    else:
        errores = revisar()
        if not errores:
            ficha()
        print("\n".join(errores) or f"Todo en orden: {len(USUARIOS)} usuarios sintéticos.")
        sys.exit(bool(errores))
