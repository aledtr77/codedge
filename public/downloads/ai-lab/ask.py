import json, os, re, sys, urllib.request
from pathlib import Path

SERVER = os.environ.get("AI_SERVER", "http://localhost:8888/v1")
KEY = os.environ.get("AI_KEY", "")

def call(path, data=None):
    request = urllib.request.Request(
        SERVER + path,
        data=json.dumps(data).encode() if data else None,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {KEY}"},
    )
    return json.load(urllib.request.urlopen(request, timeout=600))

folder, question = Path(sys.argv[1]).expanduser(), sys.argv[2]

# 1. Look for the notes that contain the words in the question.
words = {w for w in re.findall(r"\w+", question.lower()) if len(w) > 3}
scores = []
for path in folder.rglob("*.md"):
    text = path.read_text(encoding="utf-8")
    hits = sum(w in (path.stem + " " + text).lower() for w in words)
    if hits:
        scores.append((hits, path.name, text[:3000]))
best = sorted(scores, reverse=True)[:4]
if not best:
    sys.exit("No note contains these words. Try writing them another way.")

# 2. Give the model only those notes, with their file names.
notes = "\n\n".join(f"### {name}\n{text}" for _, name, text in best)
answer = call("/chat/completions", {
    "model": call("/models")["data"][0]["id"],
    "messages": [{"role": "user", "content":
        "Answer briefly using only these notes and name the file the "
        f"answer comes from. If the answer is not there, write 'I cannot find it in the notes'.\n\n{notes}\n\nQuestion: {question}"}],
    "temperature": 0,
    "chat_template_kwargs": {"enable_thinking": False},
})["choices"][0]["message"]["content"]

print(answer)
print("\nNotes read:", ", ".join(name for _, name, _ in best))
