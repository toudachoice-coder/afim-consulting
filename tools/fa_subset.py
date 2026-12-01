#!/usr/bin/env python3
"""Régénère le sous-ensemble Font Awesome auto-hébergé (assets/vendor/fontawesome/) à partir des icônes réellement utilisées."""
import re, glob, subprocess, sys, os
# Usage : python3 tools/fa_subset.py <dossier Font Awesome Free 6.4.0 décompressé (css/, webfonts/)> <racine du site>
#   Nécessite : pip install fonttools brotli
SP, ROOT = sys.argv[1], sys.argv[2]
css = open(f"{SP}/css/all.min.css", encoding='utf-8').read()
used = set()
for f in glob.glob(f'{ROOT}/**/*.html', recursive=True) + glob.glob(f'{ROOT}/**/*.js', recursive=True):
    if '/deploy/' in f or '/vendor/' in f or '/node_modules/' in f: continue
    used |= set(re.findall(r'\bfa-[a-z0-9-]+', open(f, encoding='utf-8').read()))
brands = {'fa-whatsapp'}
rules, cps_s, cps_b = [], set(), set()
for m in re.finditer(r'([^{}]+)\{content:"\\([0-9a-f]+)"\}', css):
    sels = [s.strip() for s in m.group(1).split(',')]
    names = {re.match(r'\.(fa-[a-z0-9-]+):before', s).group(1) for s in sels if re.match(r'\.(fa-[a-z0-9-]+):before$', s)}
    hit = names & used
    if hit:
        rules.append(','.join(f'.{n}:before' for n in sorted(hit)) + '{content:"\\' + m.group(2) + '"}')
        (cps_b if hit & brands else cps_s).add(int(m.group(2), 16))
found = {n for r in rules for n in re.findall(r'\.(fa-[a-z0-9-]+):before', r)}
missing = sorted(u for u in used - found if u not in {'fa-spin', 'fa-solid', 'fa-brands', 'fa-regular'})
print('icons', len(found), 'missing', missing)
out = f'{ROOT}/assets/vendor/fontawesome'
for src, dst, cps in (('fa-solid-900', 'fa-solid-900.subset.woff2', cps_s), ('fa-brands-400', 'fa-brands-400.subset.woff2', cps_b)):
    subprocess.run(['pyftsubset', f"{SP}/webfonts/{src}.woff2", '--unicodes=' + ','.join('U+%04X' % c for c in sorted(cps)), '--flavor=woff2', f'--output-file={out}/{dst}', '--no-hinting', '--layout-features='], check=True)
head = '''/*! Font Awesome Free 6.4.0 by @fontawesome - https://fontawesome.com — sous-ensemble auto-hébergé (icônes utilisées par le site)
 * License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License). Copyright 2023 Fonticons, Inc.
 * Généré par tools/fa_subset.py — ne pas modifier à la main. */
@font-face{font-family:"Font Awesome 6 Free";font-style:normal;font-weight:900;font-display:block;src:url(fa-solid-900.subset.woff2) format("woff2")}
@font-face{font-family:"Font Awesome 6 Brands";font-style:normal;font-weight:400;font-display:block;src:url(fa-brands-400.subset.woff2) format("woff2")}
.fa,.fas,.fa-solid,.fab,.fa-brands{-moz-osx-font-smoothing:grayscale;-webkit-font-smoothing:antialiased;display:inline-block;font-style:normal;font-variant:normal;line-height:1;text-rendering:auto}
.fa,.fas,.fa-solid{font-family:"Font Awesome 6 Free";font-weight:900}
.fab,.fa-brands{font-family:"Font Awesome 6 Brands";font-weight:400}
.fa-spin{animation:fa-spin 2s linear infinite}@keyframes fa-spin{to{transform:rotate(1turn)}}
@media (prefers-reduced-motion:reduce){.fa-spin{animation:none}}
'''
open(f'{out}/fontawesome.subset.css', 'w', encoding='utf-8').write(head + '\n'.join(rules) + '\n')
