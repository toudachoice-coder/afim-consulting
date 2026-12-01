# AFIM Consulting — Installation sur Hostinger

Ce dossier prépare la migration du site de Netlify vers Hostinger (hébergement web LiteSpeed/Apache).
**Rien ici ne modifie le domaine afimconsulting.com, ses DNS ni le site en production.**

## Contenu

| Fichier | Rôle |
|---|---|
| `build.py` | Génère les deux paquets dans `dist/` : `python3 deploy/hostinger/build.py` |
| `htaccess.template` | Configuration serveur qui remplace `netlify.toml` et `_redirects` |
| `packages/afim-consulting-hostinger-PREVIEW-V2.zip` | **V2 (audit du 1er décembre 2026)** — prévisualisation, protégée contre l'indexation |
| `packages/afim-consulting-hostinger-PRODUCTION-V2.zip` | **V2 — mise en ligne, uniquement après validation** |
| `packages/afim-consulting-hostinger-PREVIEW.zip` / `…-PRODUCTION.zip` | V1 (version actuellement en ligne), conservées pour retour arrière |
| `RAPPORT-AUDIT-V2.md` | Rapport de l'audit V2 : anomalies, corrections, tests, points restants |

Chaque archive contient directement les fichiers du site, à extraire **à la racine** de `public_html` (pas dans un sous-dossier : la page 404 et les redirections utilisent des chemins absolus).

## Ce qui a été adapté depuis Netlify

| Netlify | Hostinger (`.htaccess`) |
|---|---|
| `404.html` servi automatiquement | `ErrorDocument 404 /404.html` |
| « Pretty URLs » (`/services/x` → page `x.html`) | Redirection 301 vers l'URL canonique `.html` (identique au sitemap) |
| HTTPS forcé, `www` → domaine nu | Règles `mod_rewrite` (la règle `www` n'existe que dans la version PRODUCTION) |
| En-têtes de sécurité (`X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS) | `mod_headers` (HSTS uniquement en PRODUCTION) |
| Règles de cache par fichier | `Cache-Control` par type de fichier (HTML 0, CSS/JS 1 jour, polices 1 an, images 7 jours) |
| Compression automatique | `mod_deflate` (LiteSpeed compresse aussi automatiquement) |
| `_redirects` | Ne contenait que des commentaires : rien à reprendre |
| Edge Function `noindex-preview` | Remplacée par l'en-tête `X-Robots-Tag` du `.htaccess` de prévisualisation |
| Netlify Forms | **Non utilisé** : le formulaire envoie déjà les demandes en JSON au webhook n8n. Il fonctionne sur n'importe quel hébergeur (voir CORS ci-dessous). |

En plus : `Options -Indexes -MultiViews` (pas de listing de dossiers), fichiers cachés inaccessibles, types MIME explicites (`.webmanifest`, `.woff2`, `.webp`, `.js`, `.png`, `.jpg`, `.xml`) et, depuis la V2, redirection 301 de `/index.html` et `/dossier/index.html` vers l'URL canonique sans `index.html`.

Exclus des archives : `netlify.toml`, `_redirects`, `netlify/`, `src/`, `deploy/`, `tools/`, `site.config.json`, `assets/photos/manifest.json`, documentation `.md` et gabarit `blog/_templates/`. (Les fichiers des anciens thèmes ont été supprimés du dépôt en V2.)

## Compatibilité vérifiée

Les deux paquets ont été testés sur un serveur Apache 2.4 réel, avec leur `.htaccess` et les modules `rewrite`, `headers`, `deflate` et `mime`.

- **Codes de réponse et en-têtes**
  - 200 sur les pages, 404 personnalisée, 301 pour les URL sans `.html` et `/blog` → `/blog/`, 403 sur `.htaccess` et les listings.
  - Bons types MIME, compression gzip, en-têtes de cache et de sécurité.
  - `X-Robots-Tag: noindex` présent sur toutes les réponses de la prévisualisation et **absent** de la version production.
- **Navigateur** (Chromium) : 28 pages sans erreur JavaScript.
  - Navigation : méga-menus, menu mobile, onglets et carte au clavier.
  - Contenu et formulaire : FAQ, recherche du blog, validation et envoi du formulaire (webhook simulé, 5 champs identiques).
  - Animations : mode « réduire les animations », fonctionnement sans GSAP.
  - Globe 3D : chargement du module Three.js (`assets/js/globe.js`) en ES module, servi en `text/javascript`.
- **Dépendances** : toutes auto-hébergées dans l'archive (GSAP, ScrollTrigger, Three.js compilé, polices WOFF2).
  - Depuis la V2, Font Awesome est lui aussi auto-hébergé (sous-ensemble). Seules ressources externes : la carte Google Maps (chargée en différé), le webhook n8n et les liens Google Maps et WhatsApp.

## 1. Créer l'environnement de prévisualisation (sans toucher au domaine)

Les libellés exacts de hPanel peuvent varier légèrement selon la version de l'interface.

1. **hPanel → Sites web → Ajouter un site web** : choisir de créer un site **vide** (pas WordPress ni le constructeur).
2. Quand Hostinger demande un domaine, choisir **« Utiliser un domaine temporaire »**. Vous obtenez une adresse du type `xxxx.hostingersite.com`.
   - Ne sélectionnez **pas** afimconsulting.com et ne créez **pas** de sous-domaine de afimconsulting.com : cela demanderait de toucher aux DNS.
3. Vérifiez que le **SSL** est actif sur ce domaine temporaire (**Sécurité → SSL**). En général, il est installé automatiquement.

## 2. Installer les fichiers

1. Ouvrez le **Gestionnaire de fichiers** du site temporaire, puis `public_html`.
2. Supprimez les fichiers par défaut éventuels (`default.php`, `index.php`…).
3. **Téléversez** `afim-consulting-hostinger-PREVIEW-V2.zip` dans `public_html`, puis faites un clic droit → **Extraire** vers `public_html` (pas dans un sous-dossier).
4. Vérifiez que `public_html` contient `index.html`, `assets/`, `blog/`, `services/`, `secteurs/`… et le fichier **`.htaccess`**. Il s'agit d'un fichier caché : activez l'affichage des fichiers cachés si besoin.
5. Supprimez le fichier `.zip` de `public_html`.

## 3. Protection contre l'indexation

Déjà intégrée dans le paquet PREVIEW, sans action requise :

- en-tête HTTP `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` sur **toutes** les réponses (pages, images, scripts) ;
- balise `<meta name="robots" content="noindex, nofollow, noarchive">` dans chaque page HTML ;
- `robots.txt` qui interdit toute exploration (`Disallow: /`).

**Recommandé en plus (accès privé)** : hPanel → **Avancé → Protection des répertoires par mot de passe** → protéger `public_html` avec un identifiant et un mot de passe partagés uniquement avec les personnes qui valident le design.

Enfin, n'ajoutez pas l'adresse temporaire dans Google Search Console et ne la publiez nulle part.

Pour vérifier depuis un terminal :

```bash
curl -sI https://VOTRE-ADRESSE.hostingersite.com/ | grep -i x-robots-tag
```

## 4. Checklist de validation sur la prévisualisation

- [ ] **Accueil** :
  - globe 3D (ordinateur avec carte graphique) ou globe SVG léger (mobile modeste / animations réduites) ;
  - bandeau défilant, cartes Expertises, compteurs, méthode au défilement, carte des marchés (clic sur chaque zone).
- [ ] **Menus** : méga-menus Services et Secteurs, menu mobile.
- [ ] **Pages internes** : les 5 services, les 10 secteurs, le blog, les catégories et les articles.
- [ ] **Liens** : `…/services/conseil-personnalise` (sans `.html`) redirige bien, et une adresse inexistante affiche la page 404 AFIM.
- [ ] **Formulaire de contact** : envoyer **une** demande marquée « TEST — prévisualisation ».
  - Il appelle le webhook n8n de production : la notification habituelle sera donc envoyée.
  - Si un message d'erreur s'affiche, c'est probablement la règle **CORS** du webhook. Dans n8n, nœud *Webhook* → *Options* → **Allowed Origins (CORS)** : ajoutez l'adresse `https://xxxx.hostingersite.com`, ou `*` le temps du test.
  - Je n'ai pas pu tester ce point : le serveur n8n n'est pas joignable depuis mon environnement.
- [ ] **Boutons de contact** : WhatsApp, appel, Google Maps.

## 5. Mise en ligne de la V2 sur afimconsulting.com (après validation uniquement)

Le site en ligne est déjà hébergé chez Hostinger (V1). Pour passer à la V2, après votre accord explicite :

1. **Sauvegarde** : hPanel → Gestionnaire de fichiers → `public_html` → tout sélectionner → **Compresser** (ou hPanel → Sauvegardes) et télécharger l'archive.
2. Supprimer le contenu de `public_html` **sauf** les éventuels fichiers propres à Hostinger que vous auriez ajoutés (par exemple un fichier de vérification Google `google….html`).
3. Téléverser `afim-consulting-hostinger-PRODUCTION-V2.zip`, l'extraire à la racine de `public_html`, supprimer le `.zip`.
4. Vider le cache : hPanel → **Performance → Cache (LiteSpeed / CDN) → Vider le cache**, puis vérifier en navigation privée.
5. Retour arrière possible à tout moment en réinstallant la sauvegarde de l'étape 1 (ou `packages/afim-consulting-hostinger-PRODUCTION.zip`).

Historique (migration V1 depuis Netlify) :

1. Installer `afim-consulting-hostinger-PRODUCTION.zip` dans le `public_html` du site Hostinger rattaché à afimconsulting.com. Ce paquet est sans noindex, avec le `robots.txt` et le sitemap d'origine, HSTS et la redirection `www`.
2. Faire la bascule du domaine et des DNS, en accord avec vous et en gardant le même paramétrage de messagerie.
3. Vérifier l'indexation dans la Search Console : le jeton de vérification Google est conservé dans `index.html`.

## Régénérer les paquets après une modification

```bash
cd src && npm install && npm run build:globe && cd ..
```

La première commande n'est utile que si `src/globe.js` a été modifié.

```bash
python3 deploy/hostinger/build.py
```

Les archives sont produites dans `dist/`.

Pour changer le numéro WhatsApp : modifier `site.config.json`, puis `python3 tools/sync_contact.py`, puis reconstruire. La construction refuse de produire une archive si une page n'est pas synchronisée.
