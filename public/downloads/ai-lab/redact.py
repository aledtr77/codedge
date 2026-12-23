import json, os, re, sys, urllib.request

SERVER = os.environ.get("AI_SERVER", "http://localhost:8888/v1")
KEY = os.environ.get("AI_KEY", "")

def call(path, data=None):
    request = urllib.request.Request(
        SERVER + path,
        data=json.dumps(data).encode() if data else None,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {KEY}"},
    )
    return json.load(urllib.request.urlopen(request, timeout=600))

text = open(sys.argv[1], encoding="utf-8").read()

# 1. Data with a fixed shape can be found with a rule, without AI.
rules = {
    "EMAIL": r"[\w.+-]+@[\w-]+\.[\w.-]+\w",
    "UK_NI_NUMBER": r"\b[A-Z]{2} ?\d{2} ?\d{2} ?\d{2} ?[A-D]\b",
    "IBAN": r"\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b",
    "PHONE": r"(?:\+44 ?|\b0)\d{4} ?\d{3} ?\d{3}\b",
}
for label, rule in rules.items():
    text = re.sub(rule, f"[{label}]", text)

# 2. The model looks for names and addresses, and only has to list them.
question = (
    "List all the personal names and addresses in the text. "
    "Write one per line, copied exactly as it is, and add nothing else.\n\n" + text
)
answer = call("/chat/completions", {
    "model": call("/models")["data"][0]["id"],
    "messages": [{"role": "user", "content": question}],
    "temperature": 0,
    "chat_template_kwargs": {"enable_thinking": False},
})["choices"][0]["message"]["content"]

# 3. The script does the replacing, so the rest of the text does not change.
found = {line.strip(" -*•\t") for line in answer.splitlines() if "[" not in line}
# Cover the surname on its own too: "Edwin Harlow" may later become "Harlow".
found |= {word for item in found for word in re.findall(r"[A-Z]\w{3,}", item)}
for item in sorted(found, key=len, reverse=True):
    if len(item) > 2 and item in text:
        text = text.replace(item, "[HIDDEN]")
        print("Covered:", item, file=sys.stderr)

print(text)
