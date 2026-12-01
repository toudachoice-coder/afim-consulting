#!/usr/bin/env python3
"""Construit les paquets Hostinger du site AFIM Consulting.

    python3 deploy/hostinger/build.py

Produit dans dist/ :
  - preview/    + afim-consulting-hostinger-PREVIEW-V2.zip     (prévisualisation, protégée contre l'indexation)
  - production/ + afim-consulting-hostinger-PRODUCTION-V2.zip  (mise en ligne, après validation uniquement)

Avant toute construction, le numéro WhatsApp de chaque page est vérifié contre site.config.json
(tools/sync_contact.py --check) : la construction s'arrête si une page n'est pas synchronisée.

Chaque archive contient directement les fichiers du site (à extraire à la racine de public_html).
Les fichiers propres à Netlify, les sources et les anciens thèmes inutilisés ne sont pas copiés.
"""
import os, re, shutil, subprocess, sys, zipfile, hashlib, json

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DIST = os.path.join(ROOT, 'dist')
HERE = os.path.dirname(os.path.abspath(__file__))
VERSION = 'V2'

# Exclusions : configuration Netlify, sources, documentation interne, anciens thèmes non chargés
EXCLUDE_DIRS = {'.git', 'dist', 'deploy', 'src', 'netlify', 'node_modules', 'tools', os.path.join('blog', '_templates')}
EXCLUDE_FILES = {'.gitignore', 'netlify.toml', '_redirects', 'README.md', 'BLOG-PUBLICATION-GUIDE.md', 'site.config.json',
                 os.path.join('assets', 'photos', 'manifest.json'),
                 'style.css', 'script.js',
                 os.path.join('assets', 'b3.css'), os.path.join('assets', 'b3-inner.css'), os.path.join('assets', 'b3.js'),
                 os.path.join('blog', 'assets', 'blog.css'),
                 # polices de l'ancien thème, plus utilisées
                 os.path.join('assets', 'fonts', 'bricolage-grotesque-latin-wght-normal.woff2'), os.path.join('assets', 'fonts', 'figtree-latin-wght-normal.woff2')}

WWW_RULE_PROD = '''
  # Domaine principal sans www (comme sur Netlify)
  RewriteCond %{HTTP_HOST} ^www\\.afimconsulting\\.com$ [NC]
  RewriteRule ^(.*)$ https://afimconsulting.com/$1 [R=301,L]
'''
HEADERS_PROD = '  Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"'
HEADERS_PREVIEW = ('  # PRÉVISUALISATION : interdiction d\'indexation sur toutes les réponses (pages, images, PDF…)\n'
                   '  Header always set X-Robots-Tag "noindex, nofollow, noarchive, nosnippet"')
ROBOTS_PREVIEW = ('# AFIM Consulting — PRÉVISUALISATION : aucun robot ne doit explorer ce site.\n'
                  'User-agent: *\nDisallow: /\n')
META_NOINDEX = '<meta name="robots" content="noindex, nofollow, noarchive">'


def keep(rel):
    parts = rel.split(os.sep)
    for i in range(1, len(parts)):
        if os.sep.join(parts[:i]) in EXCLUDE_DIRS:
            return False
    if rel in EXCLUDE_FILES or parts[-1].endswith('.md'):
        return False
    return True


def copy_site(dest):
    if os.path.exists(dest):
        shutil.rmtree(dest)
    files = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        rel_dir = os.path.relpath(dirpath, ROOT)
        rel_dir = '' if rel_dir == '.' else rel_dir
        dirnames[:] = sorted(d for d in dirnames if keep(os.path.join(rel_dir, d) if rel_dir else d))
        for fn in sorted(filenames):
            rel = os.path.join(rel_dir, fn) if rel_dir else fn
            if not keep(rel):
                continue
            os.makedirs(os.path.join(dest, rel_dir), exist_ok=True)
            shutil.copy2(os.path.join(ROOT, rel), os.path.join(dest, rel))
            files.append(rel)
    return files


def htaccess(variant):
    t = open(os.path.join(HERE, 'htaccess.template'), encoding='utf-8').read()
    if variant == 'preview':
        t = t.replace('{{VARIANT}}', 'PRÉVISUALISATION (noindex)').replace('{{WWW_RULE}}', '').replace('{{EXTRA_HEADERS}}', HEADERS_PREVIEW)
    else:
        t = t.replace('{{VARIANT}}', 'PRODUCTION (afimconsulting.com)').replace('{{WWW_RULE}}', WWW_RULE_PROD).replace('{{EXTRA_HEADERS}}', HEADERS_PROD)
    return t


def make_preview(dest, files):
    open(os.path.join(dest, 'robots.txt'), 'w', encoding='utf-8').write(ROBOTS_PREVIEW)
    n = 0
    for rel in files:
        if not rel.endswith('.html'):
            continue
        p = os.path.join(dest, rel)
        s = open(p, encoding='utf-8').read()
        if re.search(r'<meta name="robots" content="[^"]*">', s):
            s = re.sub(r'<meta name="robots" content="[^"]*">', META_NOINDEX, s, count=1)
        else:
            s = s.replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n    ' + META_NOINDEX, 1)
        assert META_NOINDEX in s, rel
        open(p, 'w', encoding='utf-8').write(s)
        n += 1
    return n


def zip_dir(src, out):
    if os.path.exists(out):
        os.remove(out)
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for dirpath, dirnames, filenames in os.walk(src):
            dirnames.sort()
            for fn in sorted(filenames):
                full = os.path.join(dirpath, fn)
                z.write(full, os.path.relpath(full, src))
    return hashlib.sha256(open(out, 'rb').read()).hexdigest()


def main():
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'sync_contact.py'), '--check'], check=True)
    os.makedirs(DIST, exist_ok=True)
    report = {}
    for variant in ('preview', 'production'):
        dest = os.path.join(DIST, variant)
        files = copy_site(dest)
        open(os.path.join(dest, '.htaccess'), 'w', encoding='utf-8').write(htaccess(variant))
        extra = make_preview(dest, files) if variant == 'preview' else 0
        name = f'afim-consulting-hostinger-{variant.upper()}-{VERSION}.zip'
        digest = zip_dir(dest, os.path.join(DIST, name))
        size = os.path.getsize(os.path.join(DIST, name))
        report[variant] = {'zip': name, 'files': len(files) + 1, 'html_noindex': extra, 'bytes': size, 'sha256': digest}
        print(f'{variant:10s} {name}  {len(files)+1} fichiers  {size/1024/1024:.2f} Mo  sha256={digest[:16]}…')
    json.dump(report, open(os.path.join(DIST, 'build-report.json'), 'w'), indent=2)


if __name__ == '__main__':
    main()
