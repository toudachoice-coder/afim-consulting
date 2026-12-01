#!/usr/bin/env python3
"""Construit un aperçu AUTONOME du site, à ouvrir par double-clic sur index.html (sans serveur).

    python3 deploy/hostinger/build.py          # d'abord : produit dist/production
    python3 tools/build_local_preview.py       # puis : dist/afim-consulting-APERCU-LOCAL-V2.zip

Part exactement des fichiers du paquet PRODUCTION et n'applique que les adaptations nécessaires
à l'ouverture en fichier local (file://), sans toucher aux sources :
  - liens vers des dossiers (« blog/ », « ../ ») complétés en « …/index.html » ;
  - chemins absolus (« /assets/… ») de 404.html et merci.html rendus relatifs ;
  - sprite d'icônes intégré dans chaque page (Chrome refuse <use href="fichier.svg#…"> en file://) ;
  - préchargements de polices retirés (refusés en file://, les polices restent chargées par le CSS) ;
  - formulaire de contact SIMULÉ : aucune demande n'est envoyée au webhook n8n de production ;
  - petit bandeau « Aperçu local V2 » pour ne pas confondre avec le site en ligne.
Ce paquet ne doit jamais être installé sur un hébergement.
"""
import os, re, shutil, zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.path.join(ROOT, 'dist', 'production')
NAME = 'afim-consulting-apercu-v2'
OUT = os.path.join(ROOT, 'dist', NAME)
ZIP = os.path.join(ROOT, 'dist', 'afim-consulting-APERCU-LOCAL-V2.zip')

BANNER = ('<div class="apercu-local" aria-hidden="true" style="position:fixed;left:12px;bottom:12px;z-index:9999;'
          'padding:6px 12px;border-radius:999px;background:#C8A66A;color:#082C24;font:700 12px/1.2 Manrope,system-ui,sans-serif;'
          'box-shadow:0 6px 18px rgba(0,0,0,.25);pointer-events:none">Aperçu local V2 · formulaire simulé</div>'
          '<style>@media (max-width:1023px){.apercu-local{bottom:84px!important}}</style>')

README = """AFIM Consulting — APERÇU LOCAL de la version V2
================================================

Ouvrir : double-cliquez sur « index.html » (Chrome, Edge, Firefox ou Safari).
Aucune installation ni connexion à Hostinger n'est nécessaire.
Une connexion Internet est utile pour afficher la carte Google Maps.

Ce dossier est identique au paquet PRODUCTION V2, à quelques adaptations près pour l'ouverture en fichier local :
  - le formulaire de contact est SIMULÉ : aucune demande n'est envoyée ;
  - un bandeau « Aperçu local V2 » est affiché en bas à gauche ;
  - le globe 3D s'affiche dans sa version légère (le module 3D ne se charge pas depuis un fichier local) ;
  - les adresses « /services/x » sans « .html » ne sont pas gérées (c'est le rôle du .htaccess sur Hostinger).

NE PAS installer ce dossier sur un hébergement : utilisez afim-consulting-hostinger-PRODUCTION-V2.zip.
"""


def depth_prefix(rel):
    d = rel.count('/')
    return '../' * d if d else ''


def fix_url(url, prefix):
    if re.match(r'(?i)(https?:|mailto:|tel:|data:|javascript:|#)', url) or url == '':
        return url
    path, hashmark, frag = url.partition('#')
    path, q, query = path.partition('?')
    if path.startswith('/'):
        path = prefix + path.lstrip('/')
    if path in ('', '.', './') or path.endswith('/'):
        path = (path if path.endswith('/') else '') + 'index.html'
    return path + (q + query if q else '') + (hashmark + frag if hashmark else '')


def main():
    if not os.path.isdir(SRC):
        raise SystemExit('dist/production absent : exécutez d\'abord python3 deploy/hostinger/build.py')
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    shutil.copytree(SRC, OUT)
    os.remove(os.path.join(OUT, '.htaccess'))
    sprite = open(os.path.join(OUT, 'assets', 'icons.svg'), encoding='utf-8').read()
    sprite_inline = re.sub(r'^<svg ', '<svg aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden" ', sprite.strip(), count=1)
    pages = 0
    for dirpath, _, files in os.walk(OUT):
        for fn in files:
            if not fn.endswith('.html'):
                continue
            p = os.path.join(dirpath, fn); rel = os.path.relpath(p, OUT).replace(os.sep, '/')
            prefix = depth_prefix(rel)
            s = open(p, encoding='utf-8').read()
            s = re.sub(r'((?:href|src|action)=")([^"]*)(")', lambda m: m.group(1) + fix_url(m.group(2), prefix) + m.group(3), s)
            s = re.sub(r'href="(?:\.\./)*assets/icons\.svg#', 'href="#', s)
            s = re.sub(r'\s*<link rel="preload" as="font"[^>]*>', '', s)  # préchargement CORS impossible en file://
            s = re.sub(r'(<body[^>]*>)', lambda m: m.group(1) + '\n' + sprite_inline + BANNER, s, count=1)
            open(p, 'w', encoding='utf-8').write(s)
            pages += 1
    # Formulaire simulé
    js_p = os.path.join(OUT, 'assets', 'afim.js'); js = open(js_p, encoding='utf-8').read()
    assert js.count('fetch(CONTACT_WEBHOOK_URL,') == 1
    js = js.replace('fetch(CONTACT_WEBHOOK_URL,', 'previewFetch(CONTACT_WEBHOOK_URL,')
    js = js.replace("  var CONTACT_WEBHOOK_URL", "  // APERÇU LOCAL : aucune requête réseau, succès simulé après 0,7 s\n"
                    "  var previewFetch = function (url, opts) { try { console.info('[Aperçu local] envoi simulé :', JSON.parse(opts.body)); } catch (e) {} return new Promise(function (r) { setTimeout(function () { r({ ok: true, status: 200 }); }, 700); }); };\n"
                    "  var CONTACT_WEBHOOK_URL", 1)
    open(js_p, 'w', encoding='utf-8').write(js)
    open(os.path.join(OUT, 'LISEZ-MOI-APERCU.txt'), 'w', encoding='utf-8').write(README)
    if os.path.exists(ZIP):
        os.remove(ZIP)
    with zipfile.ZipFile(ZIP, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for dirpath, dirnames, filenames in os.walk(OUT):
            dirnames.sort()
            for fn in sorted(filenames):
                full = os.path.join(dirpath, fn)
                z.write(full, os.path.join(NAME, os.path.relpath(full, OUT)))
    print(f'{pages} pages · {ZIP} · {os.path.getsize(ZIP)/1024/1024:.2f} Mo')


if __name__ == '__main__':
    main()
