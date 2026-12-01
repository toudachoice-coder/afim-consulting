#!/usr/bin/env python3
"""Prépare la PRÉVISUALISATION V2 pour un projet Netlify indépendant (afim-consulting-preview-v2).

    python3 deploy/hostinger/build.py          # d'abord : produit dist/preview (noindex)
    python3 tools/build_netlify_preview.py     # puis : dist/netlify-preview-v2/ (dossier à déployer)

Part du paquet PREVIEW (balise meta noindex sur chaque page, robots.txt « Disallow: / ») et ajoute :
  - _headers : X-Robots-Tag noindex sur toutes les réponses + en-têtes de sécurité (remplace le .htaccess, ignoré par Netlify) ;
  - formulaire de contact SIMULÉ : l'URL du webhook n8n est retirée du JavaScript, aucune demande n'est envoyée ;
  - bandeau « Prévisualisation V2 » sur chaque page.
Ne jamais déployer ce dossier sur le projet de production ni sur Hostinger.
"""
import os, re, shutil

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.path.join(ROOT, 'dist', 'preview')
OUT = os.path.join(ROOT, 'dist', 'netlify-preview-v2')

HEADERS = """/*
  X-Robots-Tag: noindex, nofollow, noarchive, nosnippet
  X-Frame-Options: SAMEORIGIN
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(), microphone=(), camera=(), payment=()
  Cache-Control: public, max-age=0, must-revalidate
"""

BANNER = ('<div class="apercu-local" aria-hidden="true" style="position:fixed;left:12px;bottom:12px;z-index:9999;'
          'padding:6px 12px;border-radius:999px;background:#C8A66A;color:#082C24;font:700 12px/1.2 Manrope,system-ui,sans-serif;'
          'box-shadow:0 6px 18px rgba(0,0,0,.25);pointer-events:none">Prévisualisation V2 · formulaire simulé (aucun envoi)</div>'
          '<style>@media (max-width:1023px){.apercu-local{bottom:84px!important}}</style>')


def main():
    if not os.path.isdir(SRC):
        raise SystemExit("dist/preview absent : exécutez d'abord python3 deploy/hostinger/build.py")
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    shutil.copytree(SRC, OUT)
    os.remove(os.path.join(OUT, '.htaccess'))
    open(os.path.join(OUT, '_headers'), 'w', encoding='utf-8').write(HEADERS)
    pages = 0
    for dirpath, _, files in os.walk(OUT):
        for fn in files:
            if fn.endswith('.html'):
                p = os.path.join(dirpath, fn); s = open(p, encoding='utf-8').read()
                assert 'content="noindex, nofollow, noarchive"' in s, p
                s = re.sub(r'(<body[^>]*>)', lambda m: m.group(1) + BANNER, s, count=1)
                open(p, 'w', encoding='utf-8').write(s); pages += 1
    js_p = os.path.join(OUT, 'assets', 'afim.js'); js = open(js_p, encoding='utf-8').read()
    assert js.count("'https://n8n.srv1431621.hstgr.cloud/webhook/afim-contact'") == 1 and js.count('fetch(CONTACT_WEBHOOK_URL,') == 1
    js = js.replace("'https://n8n.srv1431621.hstgr.cloud/webhook/afim-contact'", "'about:blank' /* PRÉVISUALISATION : webhook n8n désactivé */")
    js = js.replace('fetch(CONTACT_WEBHOOK_URL,', 'previewFetch(CONTACT_WEBHOOK_URL,')
    js = js.replace("  var CONTACT_WEBHOOK_URL", "  // PRÉVISUALISATION : aucune requête réseau, succès simulé après 0,7 s\n"
                    "  var previewFetch = function (url, opts) { try { console.info('[Prévisualisation] envoi simulé :', JSON.parse(opts.body)); } catch (e) {} return new Promise(function (r) { setTimeout(function () { r({ ok: true, status: 200 }); }, 700); }); };\n"
                    "  var CONTACT_WEBHOOK_URL", 1)
    open(js_p, 'w', encoding='utf-8').write(js)
    for dirpath, _, files in os.walk(OUT):
        for fn in files:
            if fn.endswith(('.html', '.js')):
                assert 'n8n.srv1431621' not in open(os.path.join(dirpath, fn), encoding='utf-8', errors='ignore').read(), fn
    robots = open(os.path.join(OUT, 'robots.txt'), encoding='utf-8').read()
    assert 'Disallow: /' in robots
    print(f'{pages} pages · {OUT}')


if __name__ == '__main__':
    main()
