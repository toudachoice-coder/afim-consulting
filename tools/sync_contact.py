#!/usr/bin/env python3
"""Synchronise les coordonnées publiques de toutes les pages avec site.config.json.

    python3 tools/sync_contact.py          # met à jour les fichiers
    python3 tools/sync_contact.py --check  # vérifie seulement (code de sortie 1 si une page diffère)

Éléments synchronisés (toutes les pages HTML, gabarit blog/_templates/ compris ; deploy/, src/ et dist/ exclus) :
  Téléphone : liens tel:, numéros affichés <span data-tel="display">, libellés « Appeler le … »,
              JSON-LD "telephone" (organisation et point de contact « Téléphone »)
  WhatsApp  : liens https://wa.me/<numéro>, numéros affichés <span data-wa="display">,
              JSON-LD point de contact « WhatsApp »
  E-mail    : liens mailto:, adresses affichées <span data-email="display">, libellés « Envoyer un e-mail à … »,
              JSON-LD "email"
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
    cfg = json.load(open(os.path.join(ROOT, 'site.config.json'), encoding='utf-8'))
    wa, ph, em = cfg['whatsapp'], cfg['phone'], cfg['email']['address']
    assert re.fullmatch(r'\d{8,15}', wa['wa_digits']) and wa['e164'] == '+' + wa['wa_digits'], 'site.config.json : WhatsApp incohérent'
    assert re.fullmatch(r'\+\d{8,15}', ph['e164']), 'site.config.json : téléphone incohérent'
    assert re.fullmatch(r'[^@\s"<>]+@[^@\s"<>]+\.[a-z]{2,}', em), 'site.config.json : e-mail incohérent'
    rules = [
        # WhatsApp
        (re.compile(r'https://wa\.me/\d+'), 'https://wa.me/' + wa['wa_digits']),
        (re.compile(r'(<span data-wa="display">)[^<]*(</span>)'), r'\g<1>' + wa['display_international'] + r'\g<2>'),
        (re.compile(r'("name": "WhatsApp",\s*"telephone": ")[^"]*(")'), r'\g<1>' + wa['e164'] + r'\g<2>'),
        (re.compile(r'(aria-label="Écrire sur WhatsApp au )\+[\d ]+'), r'\g<1>' + wa['display_international']),
        # Téléphone
        (re.compile(r'href="tel:\+\d+"'), 'href="tel:' + ph['e164'] + '"'),
        (re.compile(r'(<span data-tel="display">)[^<]*(</span>)'), r'\g<1>' + ph['display_international'] + r'\g<2>'),
        (re.compile(r'(aria-label="Appeler le )\+[\d ]+'), r'\g<1>' + ph['display_international']),
        (re.compile(r'("@type": "ProfessionalService",[\s\S]*?"telephone": ")[^"]*(")'), r'\g<1>' + ph['e164'] + r'\g<2>'),
        (re.compile(r'("name": "Téléphone",\s*"telephone": ")[^"]*(")'), r'\g<1>' + ph['e164'] + r'\g<2>'),
        # E-mail
        (re.compile(r'href="mailto:[^"?]+'), 'href="mailto:' + em),
        (re.compile(r'(<span data-email="display">)[^<]*(</span>)'), r'\g<1>' + em + r'\g<2>'),
        (re.compile(r'(aria-label="Envoyer un e-mail à )[^"]+'), r'\g<1>' + em),
        (re.compile(r'("email": ")[^"]*(")'), r'\g<1>' + em + r'\g<2>'),
    ]
    changed, counts = [], {'wa.me': 0, 'tel:': 0, 'mailto:': 0}
    for path in sorted(html_files()):
        src = open(path, encoding='utf-8').read()
        out = src
        for rx, rep in rules:
            out = rx.sub(rep, out)
        counts['wa.me'] += len(re.findall(r'https://wa\.me/', out))
        counts['tel:'] += len(re.findall(r'href="tel:', out))
        counts['mailto:'] += len(re.findall(r'href="mailto:', out))
        if out != src:
            changed.append(os.path.relpath(path, ROOT))
            if not check:
                open(path, 'w', encoding='utf-8').write(out)
    summary = (f"téléphone {ph['display_international']} ({counts['tel:']} liens tel:) · "
               f"WhatsApp {wa['display_international']} ({counts['wa.me']} liens wa.me) · "
               f"e-mail {em} ({counts['mailto:']} liens mailto:)")
    if check:
        if changed:
            print('Pages non synchronisées avec site.config.json :\n  ' + '\n  '.join(changed))
            print('Exécutez : python3 tools/sync_contact.py')
            sys.exit(1)
        print('OK : ' + summary)
    else:
        print(f'{len(changed)} fichier(s) mis à jour · ' + summary)


if __name__ == '__main__':
    main()
