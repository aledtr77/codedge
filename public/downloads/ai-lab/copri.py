import json, os, re, sys, urllib.request

SERVER = os.environ.get("AI_SERVER", "http://localhost:8888/v1")
CHIAVE = os.environ.get("AI_KEY", "")

def chiama(percorso, dati=None):
    richiesta = urllib.request.Request(
        SERVER + percorso,
        data=json.dumps(dati).encode() if dati else None,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {CHIAVE}"},
    )
    return json.load(urllib.request.urlopen(richiesta, timeout=600))

testo = open(sys.argv[1], encoding="utf-8").read()

# 1. I dati con una forma fissa si trovano con una regola, senza AI.
regole = {
    "EMAIL": r"[\w.+-]+@[\w-]+\.[\w.-]+\w",
    "CODICE_FISCALE": r"\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b",
    "IBAN": r"\bIT\d{2} ?[A-Z](?: ?\d){10}(?: ?[A-Z0-9]){12}\b",
    "TELEFONO": r"(?:\+39 ?)?\b3\d{2}[ .-]?\d{3}[ .-]?\d{3,4}\b",
}
for etichetta, regola in regole.items():
    testo = re.sub(regola, f"[{etichetta}]", testo)

# 2. Nomi e indirizzi li cerca il modello, che deve solo copiarli in un elenco.
domanda = (
    "Elenca tutti i nomi di persona e gli indirizzi presenti nel testo. "
    "Scrivine uno per riga, copiato esattamente com'è, senza aggiungere altro.\n\n" + testo
)
risposta = chiama("/chat/completions", {
    "model": chiama("/models")["data"][0]["id"],
    "messages": [{"role": "user", "content": domanda}],
    "temperature": 0,
    "chat_template_kwargs": {"enable_thinking": False},
})["choices"][0]["message"]["content"]

# 3. La sostituzione la fa lo script, così il resto del testo non cambia.
trovati = {riga.strip(" -*•\t") for riga in risposta.splitlines() if "[" not in riga}
# Copre anche il solo cognome: «Osvaldo Bertelli» più avanti può diventare «Bertelli».
trovati |= {parola for dato in trovati for parola in re.findall(r"[A-Z]\w{3,}", dato)}
for dato in sorted(trovati, key=len, reverse=True):
    if len(dato) > 2 and dato in testo:
        testo = testo.replace(dato, "[NASCOSTO]")
        print("Coperto:", dato, file=sys.stderr)

print(testo)
