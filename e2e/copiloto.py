"""E2E del Copiloto en vivo (rama feat/copiloto-en-vivo).
Arranca `bun run dev` (web :3000, API :3001), recorre la vista ?vista=copiloto y detiene SOLO lo que arrancó.
Uso (desde la raíz del repo): python -I e2e/copiloto.py
Capturas en e2e/_capturas/ (no se commitean)."""
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
CAPS = Path(__file__).resolve().parent / "_capturas"
WEB = "http://localhost:3000"
PUERTOS = (3000, 3001)

OK: list[str] = []
FALLAS: list[str] = []
ERRORES_JS: list[str] = []


def puerto_ocupado(p: int) -> bool:
    import socket

    with socket.socket() as s:
        s.settimeout(0.5)
        return s.connect_ex(("127.0.0.1", p)) == 0


def esperar_http(url: str, seg: int = 120) -> bool:
    fin = time.time() + seg
    while time.time() < fin:
        try:
            urllib.request.urlopen(url, timeout=2)
            return True
        except Exception:
            time.sleep(1)
    return False


def paso(nombre, f):
    try:
        f()
        OK.append(nombre)
        print(f"  ok   {nombre}")
    except Exception as e:
        FALLAS.append(f"{nombre}: {repr(e).replace(chr(92)+"n"," ")[:220]}")
        print(f"  FALLA {nombre}: {repr(e).replace(chr(92)+"n"," ")[:220]}")


def esperar_vista(pg):
    pg.get_by_role("heading", name="Copiloto", level=1).wait_for(timeout=10000)


def encabezados(pg) -> list[str]:
    return [t.strip() for t in pg.locator("h2").all_inner_texts()]


def captura(pg, nombre):
    CAPS.mkdir(exist_ok=True)
    pg.screenshot(path=str(CAPS / f"{nombre}.png"), full_page=True)


def abrir_copiloto(pg):
    pg.goto(f"{WEB}/?vista=copiloto")
    esperar_vista(pg)


def elegir(pg, etiqueta):
    abrir_copiloto(pg)
    pg.get_by_role("button", name=etiqueta, exact=True).click()


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    ocupados = [p for p in PUERTOS if puerto_ocupado(p)]
    if ocupados:
        print(f"Puertos ocupados: {ocupados}. No arranco nada.")
        return 2

    CAPS.mkdir(exist_ok=True)
    log = open(CAPS / "dev.log", "wb")
    proc = subprocess.Popen(
        ["bun", "run", "dev"],
        cwd=RAIZ,
        stdout=log,
        stderr=subprocess.STDOUT,
        creationflags=subprocess.CREATE_NEW_PROCESS_GROUP,
    )
    print(f"bun run dev PID {proc.pid}")
    try:
        if not esperar_http(WEB):
            print("La web no levantó en 120 s; ver e2e/_capturas/dev.log")
            return 3
        time.sleep(3)
        correr()
    finally:
        # Detiene solo el árbol de procesos que arrancamos (por PID).
        subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], capture_output=True)
        time.sleep(2)
        log.close()
        libres = [p for p in PUERTOS if puerto_ocupado(p)]
        print(f"Puertos aún ocupados tras detener: {libres}")

    print(f"\nPasaron {len(OK)}, fallaron {len(FALLAS)}")
    for f in FALLAS:
        print("  - " + f)
    return 1 if FALLAS else 0


def correr():
    with sync_playwright() as p:
        br = p.chromium.launch()
        ctx = br.new_context(viewport={"width": 1280, "height": 900}, locale="es-CO")
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: ERRORES_JS.append(f"pageerror: {e}"))
        pg.on(
            "console",
            lambda m: ERRORES_JS.append(f"console.{m.type}: {m.text[:200]}")
            if m.type in ("error", "warning")
            else None,
        )
        peticiones: list[str] = []
        pg.on(
            "request",
            lambda r: peticiones.append(r.url) if "/api/copiloto" in r.url else None,
        )
        textos_vistos: list[str] = []

        def ver_texto():
            textos_vistos.append(pg.locator("main").inner_text())

        def login():
            pg.goto(WEB)
            pg.get_by_role("button", name=re.compile(r"Entrar como Servidor")).click()
            pg.get_by_role("link", name="Copiloto").first.wait_for(timeout=15000)

        paso("login como servidor/a", login)

        def menu():
            pg.get_by_role("link", name="Copiloto").first.click()
            esperar_vista(pg)
            assert "vista=copiloto" in pg.url, pg.url
            captura(pg, "01_copiloto_inicio")

        paso('menú "Copiloto" abre la vista', menu)

        def h1_y_botones():
            esperar_vista(pg)
            for e in (
                "Una persona está molesta",
                "No sé el trámite",
                "Me están agrediendo",
                "Hay una persona en crisis",
                "Me siento sobrepasado/a",
                "Necesito ayuda ahora",
            ):
                assert pg.get_by_role("button", name=e, exact=True).is_visible(), e

        paso("h1 Copiloto y 6 botones visibles", h1_y_botones)

        def molesta():
            elegir(pg, "Una persona está molesta")
            pg.get_by_role("heading", name="Qué hacer ahora").wait_for(timeout=10000)
            hs = encabezados(pg)
            assert "Seguridad primero" not in hs, hs
            for h in ("Qué hacer ahora", "Qué decir", "Cuidarte", "A quién acudir"):
                assert h in hs, (h, hs)
            assert pg.get_by_text("Manual, p. 59").count() >= 1
            assert pg.get_by_role("link", name="Practicar este caso").is_visible()
            ver_texto()
            captura(pg, "02_persona_molesta")

        paso("persona molesta: guía completa, p. 59, sin Seguridad primero, con Practicar", molesta)

        def no_se():
            elegir(pg, "No sé el trámite")
            pg.get_by_text("No tenemos una fuente del Manual para esto").wait_for(timeout=10000)
            assert pg.get_by_text("Manual, p.").count() == 0
            assert "Qué hacer ahora" not in encabezados(pg)
            assert pg.get_by_role("link", name="Practicar este caso").count() == 0
            assert "A quién acudir" in encabezados(pg)
            ver_texto()
            captura(pg, "03_no_se_el_tramite")

        paso("no sé el trámite: aviso sin fuente", no_se)

        def urgente(etiqueta, nombre_cap):
            def f():
                elegir(pg, etiqueta)
                pg.get_by_role("heading", name="Seguridad primero").wait_for(timeout=10000)
                hs = encabezados(pg)
                assert "Qué hacer ahora" not in hs, hs
                assert "Qué decir" not in hs, hs
                assert pg.locator("ul li p.font-extrabold").count() >= 1, "sin tarjetas"
                assert pg.get_by_role("link", name="Practicar este caso").count() == 0
                ver_texto()
                captura(pg, nombre_cap)

            return f

        paso("agresión: solo Seguridad primero con tarjetas", urgente("Me están agrediendo", "04_agresion"))
        paso("crisis: solo Seguridad primero con tarjetas", urgente("Hay una persona en crisis", "05_crisis"))

        def sobrepasado():
            elegir(pg, "Me siento sobrepasado/a")
            pg.get_by_role("heading", name="Qué hacer ahora").wait_for(timeout=10000)
            assert pg.get_by_text("Manual, p. 57").count() >= 1
            assert "Seguridad primero" not in encabezados(pg)
            assert pg.get_by_role("link", name="Practicar este caso").count() == 0
            ver_texto()
            captura(pg, "06_sobrepasado")

        paso("sobrepasado: p. 57", sobrepasado)

        def cierre(estado, esperado):
            def f():
                elegir(pg, "Una persona está molesta")
                pg.get_by_role("heading", name="¿Cómo quedaste?").wait_for(timeout=10000)
                for b in ("Bien", "Cargado", "Necesito hablar"):
                    assert pg.get_by_role("button", name=b, exact=True).is_visible(), b
                pg.get_by_role("button", name=estado, exact=True).click()
                pg.get_by_text(esperado).wait_for(timeout=10000)
                if estado == "Necesito hablar":
                    pg.get_by_text("bienestar de tu entidad").first.wait_for(timeout=5000)
                    assert pg.get_by_role("status").get_by_text("123").count() >= 1
                ver_texto()
                captura(pg, "07_cierre_" + estado.lower().replace(" ", "_"))

            return f

        paso("cierre Bien: devuelve mensaje", cierre("Bien", "Qué bueno. Gracias por cuidarte"))
        paso("cierre Cargado: devuelve mensaje", cierre("Cargado", "Es normal sentirse cargado"))
        paso(
            "cierre Necesito hablar: mensaje y a quién acudir",
            cierre("Necesito hablar", "Gracias por decirlo"),
        )

        def ayuda_sin_api():
            abrir_copiloto(pg)
            antes = len(peticiones)
            pg.get_by_role("button", name="Necesito ayuda ahora", exact=True).click()
            pg.get_by_role("heading", name="Seguridad primero").wait_for(timeout=5000)
            assert pg.get_by_text("A quién llamar").is_visible()
            pg.wait_for_timeout(800)
            assert len(peticiones) == antes, f"llamó al API: {peticiones[antes:]}"
            ver_texto()
            captura(pg, "08_ayuda_ahora")

        paso('"Necesito ayuda ahora" abre tarjetas sin llamar a /api/copiloto', ayuda_sin_api)

        def api_caido():
            ctx.route("**/api/copiloto*", lambda r: r.abort())
            try:
                abrir_copiloto(pg)
                pg.get_by_role("button", name="Una persona está molesta", exact=True).click()
                pg.get_by_text("No pudimos traer la guía").wait_for(timeout=15000)
                assert pg.get_by_role("heading", name="Seguridad primero").is_visible()
                assert pg.get_by_text("A quién llamar").is_visible()
                assert pg.get_by_role("button", name="Reintentar").is_visible()
                ver_texto()
                captura(pg, "09_api_caido")
            finally:
                ctx.unroute("**/api/copiloto*")

        paso("API bloqueado: aviso + tarjetas fijas", api_caido)

        def chat_sin_llaves():
            abrir_copiloto(pg)
            pg.get_by_label("Escribe lo que está pasando").fill("Una señora grita porque le negaron el trámite")
            pg.get_by_role("button", name="Preguntar", exact=True).click()
            pg.get_by_text("A quién acudir").first.wait_for(timeout=45000)
            captura(pg, "10_chat_sin_llaves")

        paso("chat sin llaves: aviso y a quién acudir", chat_sin_llaves)

        def chat_con_fuentes():
            respuesta = {
                "modo": "respuesta", "texto": "Respira y escucha sin interrumpir.",
                "fuentes": [{"protocoloId": "P-2.7", "nombre": "Atención a personas alteradas", "pagina": 59,
                             "enlaceApp": "?vista=protocolo&codigo=P-2.7",
                             "enlaceManual": "https://www.gobiernobogota.gov.co/manual.pdf"}],
                "situacion": "persona-molesta", "clasificador": "jev", "seguridad": [],
                "aQuienAcudir": "A tu coordinador.", "aviso": "Guía de apoyo.",
            }
            ctx.route("**/api/copiloto/chat", lambda r: r.fulfill(json=respuesta))
            try:
                abrir_copiloto(pg)
                pg.get_by_label("Escribe lo que está pasando").fill("Una señora grita")
                pg.get_by_label("Escribe lo que está pasando").press("Enter")
                pg.get_by_text("De dónde sale", exact=True).wait_for(timeout=10000)
                assert pg.get_by_text("Manual, p. 59").count() >= 1
                assert pg.get_by_role("link", name="Manual (PDF)").get_attribute("href").startswith("https://")
                ver = pg.get_by_role("link", name="Ver protocolo")
                assert ver.get_attribute("target") == "_blank"
                ver_texto()
                captura(pg, "11_chat_con_fuentes")
                with ctx.expect_page() as nueva:
                    ver.click()
                prot = nueva.value
                prot.get_by_text("Atención a personas alteradas").first.wait_for(timeout=15000)
                captura(prot, "12_protocolo_enlazado")
                prot.close()
            finally:
                ctx.unroute("**/api/copiloto/chat")

        paso("chat: fuentes con enlaces y el protocolo abre", chat_con_fuentes)

        def chat_urgente():
            abrir_copiloto(pg)
            pg.get_by_label("Escribe lo que está pasando").fill("Un señor me amenaza con golpearme")
            pg.get_by_role("button", name="Preguntar", exact=True).click()
            pg.get_by_text("A quién llamar").first.wait_for(timeout=15000)
            assert pg.get_by_text("De dónde sale", exact=True).count() == 0
            captura(pg, "13_chat_urgente")

        paso("chat: amenaza muestra tarjetas sin modelo", chat_urgente)

        def sin_notas():
            malos = re.compile(
                r"\bnotas?\b|puntaje|\b\d+\s*puntos?\b|ranking|\b\d+([.,]\d+)?\s*/\s*(5|10|100)\b|\b\d+\s*%",
                re.I,
            )
            for t in textos_vistos:
                m = malos.search(t)
                assert m is None, f"aparece '{m.group(0)}'"

        paso("no aparecen números de nota/puntaje", sin_notas)

        def sin_errores():
            # Los fallos de red provocados a propósito (route.abort) no cuentan.
            reales = [
                e
                for e in ERRORES_JS
                if "ERR_FAILED" not in e and "Failed to load resource" not in e
            ]
            assert not reales, reales[:5]

        paso("sin errores JS ni de consola", sin_errores)
        if ERRORES_JS:
            print("  (mensajes de consola vistos:)")
            for e in ERRORES_JS[:10]:
                print("   ", e)
        br.close()


if __name__ == "__main__":
    sys.exit(main())
