"""Estimación mensual en Azure (USD, East US 2, precios de lista del 12-dic-2026). Cambiar supuestos aquí."""
MODELOS = {"Opus 5.5": (4, 20), "Sonnet 5.5": (2, 10), "Haiku 5.5": (0.10, 0.50)}  # USD por millón de tokens
ESCENARIOS = {"Piloto": dict(activos=100, usuarios=100, fijo=dict(contenedores=39, registro=5, web=9, postgres=16, llaves=1, logs=0)),
              "Despliegue": dict(activos=1120, usuarios=1600, fijo=dict(contenedores=156, registro=5, web=9, postgres=57, llaves=1, logs=14))}
PRACTICAS, ATENCIONES = 12, 4                 # por servidor activo al mes
P = dict(min_voz=1, caracteres=600, ent=15000, sal=1500)   # por práctica
A = dict(min_voz=5, registros=4, ent=4000, sal=1500)       # por atención hablada
STT, TTS, PII, ACS = 0.36/60, 15/1e6, 1/1000, 0.005        # minuto, carácter, registro, mensaje

for n, e in ESCENARIOS.items():
    np, na, fijo = e["activos"]*PRACTICAS, e["activos"]*ATENCIONES, sum(e["fijo"].values())
    voz = np*(P["min_voz"]*STT + P["caracteres"]*TTS) + na*(A["min_voz"]*STT + A["registros"]*PII)
    print(f"{n}: {np} prácticas, {na} atenciones | fijo {fijo} | voz y datos {voz:.0f} | aviso WhatsApp {np*ACS:.0f} | práctica completa por WhatsApp {np*11*ACS:.0f}")
    for m, (i, o) in MODELOS.items():
        ia = (np*(P["ent"]*i + P["sal"]*o) + na*(A["ent"]*i + A["sal"]*o))/1e6
        t = fijo + voz + ia + np*ACS
        print(f"  {m}: IA {ia:.0f} | total {t:.0f} | por servidor {t/e['usuarios']:.2f}")
