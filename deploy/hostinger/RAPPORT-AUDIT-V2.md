# AFIM Consulting — Rapport d'audit et de corrections V2

Date : 1er décembre 2026 · Branche : `audit-corrections-v2` · Livrable : `packages/afim-consulting-hostinger-PRODUCTION-V2.zip`

**Rien n'a été déployé.** Le site en ligne, la branche `main`, le workflow n8n et le projet CELIA AGENCY DIGITAL n'ont pas été modifiés.

## 0. Point de départ

- La branche `audit-corrections-v2` a été créée à partir de `main` comme demandé.
- **Constat** : `main` contient l'ancien thème bleu (B3). Le site en ligne (Forest Green & Gold « Routes d'or », Hostinger) correspond exactement au paquet `afim-consulting-hostinger-PRODUCTION.zip` de la branche `hostinger-redesign-premium`. J'ai vérifié que la page d'accueil en ligne est identique au fichier de ce paquet.
- Cette branche descend directement de `main`. `audit-corrections-v2` a donc été avancée jusqu'à elle (avance rapide, sans fusion), puis corrigée. Sans cela, l'audit aurait porté sur une version qui n'est pas en ligne et qui n'a pas la palette à conserver.
- Sauvegardes faites avant toute modification :
  - archives complètes de `main` et de la version en ligne ;
  - étiquette Git locale `backup/pre-audit-v2` ;
  - la branche `main` et la branche `hostinger-redesign-premium` restent intactes.

## 1. Anomalies détectées et corrections

### Visuel
| Anomalie | Correction |
|---|---|
| Badge circulaire décoratif avec ancre marine et texte tournant (« Import · Export · Conseil · Transport ») sur le visuel À propos | Supprimé (HTML, CSS, animation) ; composition rééquilibrée |
| Mention « Photo d’illustration » sur la photo Formalités | Supprimée. Les crédits légalement nécessaires (licences CC BY / CC BY-SA) restent dans le pied de page |
| Mention « Casablanca · carte illustrative » sur la carte des marchés | Supprimée (le texte pour lecteurs d'écran dit désormais « Carte des marchés ») |
| Étiquette « Dossier · Structuré » posée sur la photo Formalités (effet « template ») | Supprimée |
| Carte de localisation OpenStreetMap filtrée en sépia | Remplacée par la **carte Google Maps** (intégration officielle « Partager › Intégrer une carte » que vous aviez fournie), sans filtre de couleur |
| Espacement entre sections jusqu'à 152 px en haut et en bas | Ramené à 112 px maximum (60 px sur mobile) |
| « À propos de AFIM Consulting » | « À propos d’AFIM Consulting » (élision) |
| E-mail coupé au milieu d'un mot sur mobile (« …contact@gm / ail.com ») | Coupure propre avant « @ », taille adaptée |
| Coordonnées affichées « 7°37′ O » | « 7°38′ O » : les deux repères Google Maps fournis pour le bureau sont à 7°38′ O |
| Contraste insuffisant du texte secondaire sur fond vert (4,47:1) | Porté au-dessus de 4,5:1 (WCAG AA) |

### Navigation et animations
| Anomalie | Correction |
|---|---|
| **Header sticky** : l'animation d'entrée (`fill-mode: both`) bloquait la transition, et le header disparaissait ou réapparaissait d'un coup au défilement | `fill-mode: backwards` : le header glisse de nouveau (vérifié à 1440 et 390 px) |
| Défilement horizontal transitoire en tablette (768–1000 px) pendant l'animation 3D des cartes Expertises | Rotation 3D retirée : l'entrée se fait désormais par glissé et fondu |
| Découpe des titres en lignes : une mise en page forcée par titre (blocage sur mobile) | Lectures et écritures DOM regroupées |
| Méga-menu, menu mobile, onglets, FAQ | Testés (souris, clavier, Échap, tactile) : conformes |

### WhatsApp (centralisé)
- Nouveau numéro utilisé partout : **+212 610 19 97 95** / `https://wa.me/212610199795`.
- Emplacements mis à jour (28 pages, 140 liens) :
  - bouton du hero, menu mobile et barre d'actions mobile ;
  - appels à l'action, pied de page et page Contact ;
  - articles du blog, page Merci et JSON-LD (`contactPoint`).
- *(Mise à jour du 1er décembre 2026 : coordonnées définitives — voir « Coordonnées définitives » ci-dessous.)* Le libellé « Téléphone / WhatsApp » a été scindé en deux entrées distinctes : Téléphone et WhatsApp **+212 610 19 97 95**. Le numéro WhatsApp est aussi affiché dans le pied de page.
- **Fichier unique** : `site.config.json`.
  - `python3 tools/sync_contact.py` met à jour toutes les pages ; `--check` vérifie sans modifier.
  - La construction des paquets Hostinger s'arrête si une page n'est pas synchronisée.

### Technique
| Anomalie | Correction |
|---|---|
| Font Awesome chargé depuis le CDN jsDelivr sur 27 pages (CSS bloquant tiers, environ 100 Ko de CSS et 250 Ko de polices) | Sous-ensemble auto-hébergé : 70 icônes, 9 Ko de polices et 4 Ko de CSS (`tools/fa_subset.py`) |
| 36 erreurs HTML (`aria-label` sur des éléments non autorisés, `<h3>`/`<p>` dans `<span>`, `width="100%"`, input sans `type`, formulaire de recherche sans bouton) | 0 erreur (html-validate) |
| Zones de contenu hors repère (barre mobile) | `role="region"` + libellé |
| Fichiers des anciens thèmes encore dans le dépôt (`style.css`, `script.js`, `b3*.css/js`, `blog.css`, 2 polices, images `logistics`) | Supprimés (non chargés par aucune page ; toujours dans l'historique Git et sur `main`) |
| Image d'article PortNet en 2 560 px (670 Ko) | 1 600 px (WebP 172 Ko, JPEG 272 Ko) |
| Liens internes vers `index.html` (contenu dupliqué possible) | Liens vers `/`, `../`… et redirection 301 `/index.html` → `/` dans le `.htaccess` |

### Formulaire de contact (n8n)
- Inchangés : l'URL du webhook de production et le corps JSON envoyé (`name`, `phone`, `email`, `service`, `message`).
- Ajouts :
  - délai d'expiration de 15 s, avec message d'erreur ;
  - protection contre le double envoi ;
  - piège temporel : un envoi moins de 3 s après l'affichage est ignoré ;
  - pause d'une minute après un envoi réussi ;
  - validation du téléphone (8 à 15 chiffres) et longueurs maximales des champs.
- Le champ piège (honeypot) est conservé.
- Tests avec un webhook simulé (aucune demande réelle envoyée) :
  - succès : message de confirmation et 5 champs exacts ;
  - erreur HTTP 500 et panne réseau : message d'erreur ;
  - champs invalides : envoi bloqué, champs en rouge ;
  - champ piège rempli : rien n'est envoyé.

### SEO
- **JSON-LD Organisation** complété :
  - URL et image en adresses absolues (auparavant `"/"` et un chemin relatif) ;
  - logo PNG ajouté ;
  - e-mail, deux `contactPoint` (Téléphone et WhatsApp) et `hasMap`.
- **Fils d'Ariane** JSON-LD : 45 URL relatives converties en URL absolues.
- **Image Open Graph** : visuel de marque 1 200 × 630 au lieu d’une photo portuaire générique, sur 22 pages.
- **Sitemap** : `lastmod` sur les 26 URL (auparavant absent sur 15).
- Titles, descriptions, canonical et H1 contrôlés sur les 28 pages :
  - longueurs correctes (titles de 48 à 60 caractères, descriptions de 142 à 158) ;
  - un seul H1 par page, aucun doublon ;
  - aucun saut de niveau de titre.
- `merci.html` : canonical retiré (page en `noindex`).
- **Indexabilité de la PRODUCTION** :
  - `index, follow` sur toutes les pages publiques ;
  - `robots.txt` autorise tout sauf `/merci.html` et déclare le sitemap ;
  - aucun `X-Robots-Tag` en production ;
  - jeton Google Search Console conservé.

### Coordonnées définitives (1er décembre 2026)
- Téléphone : **+212 610 19 97 95** (`tel:+212610199795`)
- WhatsApp : **+212 610 19 97 95** (`https://wa.me/212610199795`)
- E-mail : **contact@afimconsulting.com** (`mailto:contact@afimconsulting.com`)
- Appliquées sur les 28 pages et le gabarit d'article : header, menu mobile, barre mobile, boutons, page Contact, pied de page, barres latérales des articles, page Merci, libellés d'accessibilité et JSON-LD (`telephone`, `email`, `contactPoint`).
- Les anciennes coordonnées (ancien numéro de téléphone et ancienne adresse Gmail) n’apparaissent plus dans aucune page ni dans les archives.
- Source unique : `site.config.json` (téléphone, WhatsApp, e-mail) ; `tools/sync_contact.py --check` bloque la construction en cas d'écart.
- Workflow n8n non modifié : le formulaire envoie toujours au même webhook.

## 2. Résultats des tests

| Test | Résultat |
|---|---|
| Navigateur Chromium : 28 pages × 6 largeurs (375, 390, 768, 1280, 1440, 1920 px) | 168/168 sans erreur console, sans ressource manquante, sans défilement horizontal, toutes les images avec `alt` |
| Tests interactifs (méga-menus, header, menu mobile, onglets, FAQ, formulaire ×5, liens WhatsApp/tel) | 59/59 réussis |
| Liens internes, ressources et ancres | 0 lien cassé |
| html-validate | 0 erreur (36 avant) |
| axe-core (WCAG 2 A/AA + bonnes pratiques), 8 pages × 2 largeurs | 0 violation (2 types avant) |
| `.htaccess` sur Apache 2.4 réel | Résultats ci-dessous |
| Lighthouse mobile, accueil (serveur local, mesures bruitées) | Performance V1 : 74–95, V2 : 88–96 ; CLS 0 ; Accessibilité, Bonnes pratiques, SEO : 100 |
| Archive PRODUCTION-V2 | 71 fichiers, 2,3 Mo (4,1 Mo en V1), intégrité ZIP vérifiée |

Comportement du `.htaccess` sur Apache 2.4 :
- 200 sur les pages ;
- 301 de `/index.html` vers `/` et de `/page` vers `/page.html` ;
- 404 personnalisée ;
- 403 sur `.htaccess` ;
- gzip, cache et en-têtes de sécurité actifs.

Remarque Lighthouse : en V1, le CDN Font Awesome était bloqué pendant la mesure. Le gain réel sur les pages internes (suppression d'un CSS tiers bloquant) n'apparaît donc pas dans ces chiffres.

## 3. Points restant à valider ou à résoudre

1. ~~Numéro WhatsApp CELIA~~ — **résolu** : +212 610 19 97 95 confirmé par le client le 1er décembre 2026. Contrôle exhaustif du build PRODUCTION : 133 liens WhatsApp sur 27 pages, tous vers `wa.me/212610199795` ; aucun libellé « WhatsApp » sur un lien `tel:` ; numéro affiché et JSON-LD conformes.
2. **Carte Google Maps** : le rendu n'a pas pu être vérifié visuellement (google.com est bloqué ici). Deux points à confirmer :
   - Le repère de l'intégration fournie (33°35′51″ N, 7°38′15″ O) diffère d'environ 350 m du repère utilisé par la carte OpenStreetMap V1. Merci de confirmer l'emplacement exact du bureau.
   - L'adresse officielle disponible se limite à « Quartier Bourgogne, Casablanca ». Une adresse complète (rue, numéro, code postal) améliorerait le JSON-LD et la fiche Google Business.

   L'intégration fournie s'affiche en vue satellite (paramètre `!5e1`).
3. **Adresse e-mail professionnelle** : `contact@afimconsulting.com` est désormais l'adresse publique du site (pages, mailto, JSON-LD). Restent à faire hors site, sans modification de ma part :
   - vérifier que la boîte `contact@afimconsulting.com` existe et reçoit bien les messages (Hostinger Email ou autre), avec SPF, DKIM et DMARC ;
   - dans n8n (non modifié, comme demandé), remplacer si souhaité l'identifiant SMTP d'envoi et le destinataire du nœud d'envoi d'e-mail, qui utilisent peut-être encore l'ancienne adresse Gmail.
4. **n8n** :
   - Le workflow « AFIM - Formulaire Contact Email » est actif, mais son contenu n'est pas exposé au connecteur. Pour que je puisse le relire, activez « Disponible dans MCP » dans ses réglages.
   - Le webhook n'est pas joignable depuis mon environnement. L'en-tête CORS n'a donc pas pu être contrôlé. Le domaine ne change pas par rapport à la V1 en ligne.
   - **Protection côté serveur recommandée** :
     - dans n8n, refuser les messages vides ou trop longs et vérifier le format de l'e-mail ;
     - ajouter un CAPTCHA invisible (Cloudflare Turnstile), qui nécessite des clés ;
     - éventuellement, limiter le débit par adresse IP.
5. **Images à remplacer à terme** :
   - `about.jpg` (deux articles) : image de bureau d'apparence générée, avec la tour « Gherkin » de Londres visible. Elle n'est pas cohérente avec un cabinet marocain.
   - `hero.jpg` et `cta.jpg` : origine et licence non documentées.
   - `p04` : photo américaine (USDA, domaine public), à remplacer par une photo marocaine.
   - Des photos réelles du cabinet renforceraient le caractère institutionnel du site.
6. **Liens externes officiels** (douane.gov.ma, portnet.ma, oc.gov.ma, onssa.gov.ma, Commission européenne…) : non vérifiables d'ici (réseau bloqué). Les liens Wikimedia répondent bien (200).
7. **HSTS** : le `.htaccess` de production (repris de la V1) envoie `includeSubDomains; preload`. Le serveur en ligne n'envoie actuellement que `max-age`. Avant la mise en ligne, vérifiez que tous les sous-domaines (messagerie, etc.) sont en HTTPS.
8. **Interprétation « carte illustrative »** : la carte interactive des marchés (onglets Afrique, Europe…) a été conservée sans sa mention « illustrative ». La « véritable carte Google Maps » a été placée dans la section Localisation. Si vous souhaitiez remplacer la carte des marchés elle-même, dites-le moi.
9. Fichiers Netlify (`netlify.toml`, `_redirects`, `netlify/`) : conservés dans le dépôt, exclus des paquets Hostinger.

## 4. Mise en ligne (après votre validation uniquement)

Suivre la section 5 de `INSTALLATION-HOSTINGER.md` :
1. sauvegarder `public_html` ;
2. extraire `afim-consulting-hostinger-PRODUCTION-V2.zip` à la racine ;
3. vider le cache LiteSpeed.

**Prévisualisation en ligne (1er décembre 2026)** : https://afim-consulting-preview-v2.netlify.app
- Projet Netlify **indépendant** `afim-consulting-preview-v2` ; le projet `afim-consulting` (afimconsulting.com), Hostinger et les DNS n'ont pas été touchés.
- Contenu : paquet PREVIEW V2 préparé par `python3 tools/build_netlify_preview.py` (dossier `dist/netlify-preview-v2/`).
- Indexation désactivée sur trois niveaux : en-tête `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` sur toutes les réponses, balise meta `noindex` sur les 28 pages, `robots.txt` « Disallow: / ».
- Envois vers n8n désactivés : l'URL du webhook est retirée du JavaScript ; le formulaire affiche une confirmation simulée.
- Vérifié : 28 pages en 200, 404 personnalisée, 132 liens WhatsApp vers le numéro confirmé, aucune requête vers n8n.

Pour un aperçu sans risque :
- **aperçu local** : `afim-consulting-APERCU-LOCAL-V2.zip` (`python3 tools/build_local_preview.py`). Décompresser, puis double-cliquer sur `index.html` ; aucun serveur n'est nécessaire et le formulaire est simulé. Testé : 28 pages, 0 lien cassé, 0 requête vers n8n ;
- ou installer `afim-consulting-hostinger-PREVIEW-V2.zip` sur un domaine temporaire Hostinger (`noindex` intégré).
