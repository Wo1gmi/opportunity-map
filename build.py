"""Build the read-only version of opportunity map for GitHub Pages."""
from hashlib import sha256
import json
import shutil
from pathlib import Path

root=Path(__file__).resolve().parent
out=root/'dist'
shutil.copytree(root/'public',out,dirs_exist_ok=True)
catalog=json.loads((root/'catalog.json').read_text())
assert catalog['items']
(out/'catalog.json').write_text(json.dumps(catalog,ensure_ascii=False))
html=out/'index.html'
contents=html.read_text().replace('<html lang="ru">','<html lang="ru" data-static>')
for asset in ('app.js','style.css'):
    version=sha256((out/asset).read_bytes()).hexdigest()[:12]
    contents=contents.replace(f'"{asset}"',f'"{asset}?v={version}"')
html.write_text(contents)
