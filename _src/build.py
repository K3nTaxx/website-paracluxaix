#!/usr/bin/env python3
"""Génère les pages HTML du site à partir du dossier _src/.

    python _src/build.py

- _src/layout.html     : gabarit commun (head, barre, menu, scripts)
- {{v}} dans le gabarit : numéro de version des CSS/JS (force le rechargement après une mise à jour)
- _src/partials/*.html : blocs réutilisables, inclus avec {{> nom}}
- _src/pages/*.html    : une page = un fichier, avec un en-tête de métadonnées :

    <!--
    title: Titre de l'onglet
    description: Méta description
    page: identifiant (sert à marquer le lien actif du menu)
    -->
"""
import pathlib
import re
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / '_src'


def partial(name):
    if not name.endswith(('.html', '.svg')):
        name += '.html'
    return (SRC / 'partials' / name).read_text(encoding='utf-8')


def expand(html):
    for _ in range(6):
        nxt = re.sub(r'\{\{>\s*([\w.-]+)\s*\}\}', lambda m: partial(m.group(1)), html)
        if nxt == html:
            break
        html = nxt
    return html


def main():
    layout = (SRC / 'layout.html').read_text(encoding='utf-8')
    layout = layout.replace('{{v}}', time.strftime('%Y%m%d%H%M'))
    for page in sorted((SRC / 'pages').glob('*.html')):
        raw = page.read_text(encoding='utf-8')
        m = re.match(r'\s*<!--(.*?)-->\s*', raw, re.S)
        meta = {}
        for line in m.group(1).strip().splitlines():
            key, val = line.split(':', 1)
            meta[key.strip()] = val.strip()
        out = layout.replace('{{content}}', raw[m.end():])
        out = out.replace('{{base}}', '<base href="/">\n' if meta.get('page') == '404' else '')
        out = expand(out)
        for key in ('title', 'description', 'page'):
            out = out.replace('{{' + key + '}}', meta.get(key, ''))
        out = re.sub(r'(<a [^>]*data-nav="%s")' % re.escape(meta['page']), r'\1 aria-current="page"', out)
        (ROOT / page.name).write_text(out, encoding='utf-8')
        print('ok', page.name)


if __name__ == '__main__':
    main()
