"""Aperçus flous des photos (« LQIP ») : une version de 24 px de large, intégrée directement dans la page.
Le navigateur l'affiche instantanément derrière chaque photo, en attendant que la vraie image arrive.

    python _src/lqip.py      (à relancer quand on ajoute ou remplace une photo ; nécessite Pillow)
    python _src/build.py     (intègre ensuite les aperçus dans les pages)
"""
import base64
import io
import json
import pathlib

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
IMG = ROOT / 'assets' / 'img'
out = {}
for f in sorted(list(IMG.glob('*.webp')) + list(IMG.glob('team/*.webp'))):
    im = Image.open(f).convert('RGB')
    w = 24
    im = im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=40, method=6)
    out[f.relative_to(ROOT).as_posix()] = 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
(ROOT / '_src' / 'lqip.json').write_text(json.dumps(out, indent=0), encoding='utf-8')
print(len(out), 'aperçus,', sum(len(v) for v in out.values()) // 1024, 'Ko au total')
