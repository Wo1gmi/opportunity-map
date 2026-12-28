"""Build the read-only version of opportunity map for GitHub Pages."""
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
html.write_text(html.read_text().replace('<html lang="ru">','<html lang="ru" data-static>'))
