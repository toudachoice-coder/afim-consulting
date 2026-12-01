#!/usr/bin/env python3
"""Synchronise le numéro WhatsApp de toutes les pages avec site.config.json.

    python3 tools/sync_contact.py          # met à jour les fichiers
    python3 tools/sync_contact.py --check  # vérifie seulement (code de sortie 1 si une page diffère)

Éléments mis à jour (toutes les pages HTML, gabarit blog/_templates/ compris ; deploy/, src/ et dist/ exclus) :
  - liens https://wa.me/<numéro>                      (boutons, header, footer, barre mobile, contact…)
  - textes affichés <span data-wa="display">…</span>  (numéro WhatsApp visible)
  - JSON-LD : ContactPoint "name": "WhatsApp"         (téléphone du point de contact WhatsApp)
Le numéro de téléphone (tel:) n'est jamais modifié par ce script.
"""
import json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SKIP_DIRS = {'.git', 'dist', 'deploy', 'node_modules', 'src', 'netlify'}


def html_files():
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in filenames:
            if fn.endswith('.html'):
                yield os.path.join(dirpath, fn)


def main():
    check = '--check' in sys.argv
    cfg = json.load(open(os.path.join(ROOT, 'site.config.json'), encoding='utf-8'))['whatsapp']
    digits, e164, display = cfg['wa_digits'], cfg['e164'], cfg['display_international']
    assert re.fullmatch(r'\d{8,15}', digits) and e164 == '+' + digits, 'site.config.json : numéro WhatsApp incohérent'
    rules = [
        (re.compile(r'https://wa\.me/\d+'), 'https://wa.me/' + digits),
        (re.compile(r'(<span data-wa="display">)[^<]*(</span>)'), r'\g<1>' + display + r'\g<2>'),
        (re.compile(r'("name": "WhatsApp",\s*"telephone": ")[^"]*(")'), r'\g<1>' + e164 + r'\g<2>'),
    ]
    changed, links = [], 0
    for path in sorted(html_files()):
        src = open(path, encoding='utf-8').read()
        out = src
        for rx, rep in rules:
            out = rx.sub(rep, out)
        links += len(re.findall(r'https://wa\.me/', out))
        if out != src:
            changed.append(os.path.relpath(path, ROOT))
            if not check:
                open(path, 'w', encoding='utf-8').write(out)
    if check:
        if changed:
            print('Pages non synchronisées avec site.config.json :\n  ' + '\n  '.join(changed))
            print('Exécutez : python3 tools/sync_contact.py')
            sys.exit(1)
        print(f'OK : WhatsApp {display} synchronisé ({links} liens wa.me).')
    else:
        print(f'{len(changed)} fichier(s) mis à jour · {links} liens wa.me · WhatsApp {display}')


if __name__ == '__main__':
    main()
