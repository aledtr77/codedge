import json, os, re, sys, urllib.request
from pathlib import Path

SERVER = os.environ.get("AI_SERVER", "http://localhost:8888/v1")
CHIAVE = os.environ.get("AI_KEY", "")

def chiama(percorso, dati=None):
    richiesta = urllib.request.Request(
        SERVER + percorso,
        data=json.dumps(dati).encode() if dati else None,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {CHIAVE}"},
    )
    return json.load(urllib.request.urlopen(richiesta, timeout=600))

cartella, domanda = Path(sys.argv[1]).expanduser(), sys.argv[2]

# 1. Cerca le note che contengono le parole della domanda.
parole = {p for p in re.findall(r"\w+", domanda.lower()) if len(p) > 3}
punteggi = []
for nota in cartella.rglob("*.md"):
    testo = nota.read_text(encoding="utf-8")
    trovate = sum(p in (nota.stem + " " + testo).lower() for p in parole)
    if trovate:
        punteggi.append((trovate, nota.name, testo[:3000]))
migliori = sorted(punteggi, reverse=True)[:4]
if not migliori:
    sys.exit("Nessuna nota contiene queste parole. Prova a scriverle in un altro modo.")

# 2. Passa al modello solo quelle note, con il nome del file.
note = "\n\n".join(f"### {nome}\n{testo}" for _, nome, testo in migliori)
risposta = chiama("/chat/completions", {
    "model": chiama("/models")["data"][0]["id"],
    "messages": [{"role": "user", "content":
        "Rispondi in breve usando solo queste note e indica il nome del file da cui "
        f"prendi la risposta. Se la risposta non c'è, scrivi «Non lo trovo nelle note».\n\n{note}\n\nDomanda: {domanda}"}],
    "temperature": 0,
    "chat_template_kwargs": {"enable_thinking": False},
})["choices"][0]["message"]["content"]

print(risposta)
print("\nNote lette:", ", ".join(nome for _, nome, _ in migliori))
