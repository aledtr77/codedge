"""Refresh syntax highlighting in the CSS, JavaScript and DevTools guides after editing code examples.

Run from the project root: python3 scripts/highlight-live-guides.py
The source remains highlighted when JavaScript is disabled.
"""
import html
import json
import re
import subprocess
from pathlib import Path

paths = [
    Path('pages/it/tutorial/css-fondamentali/index.html'),
    Path('pages/en/tutorials/css-fundamentals/index.html'),
    Path('pages/it/tutorial/javascript-fondamentali/index.html'),
    Path('pages/en/tutorials/javascript-fundamentals/index.html'),
    Path('pages/it/tutorial/browser-devtools/index.html'),
    Path('pages/en/tutorials/browser-devtools/index.html'),
]
node_script = '''import Prism from "./src/scripts/components/code-explorer/syntax.js";
let input = ""; for await (const chunk of process.stdin) input += chunk;
console.log(JSON.stringify(JSON.parse(input).map(({ text, lang }) => {
  return { html: Prism.highlight(text, Prism.languages[lang], lang) };
})));'''
pattern = re.compile(r'(<pre\b[^>]*><code\b[^>]*language-(\w+)[^>]*>)(.*?)(</code></pre>)', re.S)
token_tag = re.compile(r"</?span\b(?:\"[^\"]*\"|'[^']*'|[^'\">])*>")
for path in paths:
    source = path.read_text()
    matches = list(pattern.finditer(source))
    examples = [{
        'text': html.unescape(token_tag.sub('', match.group(3))),
        'lang': 'markup' if match.group(2) == 'html' else match.group(2),
    } for match in matches]
    result = subprocess.run(
        ['node', '--input-type=module', '-e', node_script],
        input=json.dumps(examples), text=True, capture_output=True, check=True,
    )
    for match, block in reversed(list(zip(matches, json.loads(result.stdout)))):
        source = source[:match.start()] + match.group(1) + block['html'] + match.group(4) + source[match.end():]
    path.write_text(source)
