@.claude/conventions.md

# Factsheet creator

## Description

Éditeur de fiche A4 recto-verso au design system strict (Source Sans 3 / Source Serif 4), avec dataviz, tableaux, projets dataviz et export PDF (CMJN FOGRA39 ou RVB). App autonome issue de `supershivas/gsc-tools` (dossier `factsheet/`, reprise à la v1.168.0 de GSC tools ; numérotation repartie à 1.0.0).
URL de production : https://supershivas.github.io/factsheet-creator/
Catégorie : **secondaire**.
Cible : **uniquement bureau** (bandeau refermable « Cette app est prévue pour un écran d'ordinateur » sur téléphone, pas d'optimisation mobile).

## Stack

JS vanilla statique sur GitHub Pages : push sur `main` = job `test` puis job `deploy` (`.github/workflows/pages.yml`, publie `dist/`, jamais la racine). Pas de serveur : documents en IndexedDB (base `factsheet-creator`), miroir du document actif dans le `localStorage` (`factsheet-creator-v1`) ; l'export JSON des réglages les emporte, « Importer mes données » les restaure. Même origine que GSC tools : **ne jamais renommer ces clés**. Icônes Tabler 3.19.0 et polices de l'interface hébergées (`fonts/`), aucun CDN. esbuild ; three.js (aperçu 3D) et pdf-lib (PDF) empaquetés.

## Où lire le détail

**Ce fichier ne garde qu'une ligne par règle.** Le texte complet de chaque règle et de chaque piège est dans `docs/architecture/` (index : `docs/architecture.md`), section « Règles et pièges repris de CLAUDE.md » de chaque fichier : `document`, `texte`, `dataviz`, `tableau`, `pdf`, `espace-de-travail`, `interface`, `production`. **Lire le fichier de la fonctionnalité avant d'y toucher ; y écrire toute décision durable** (ici, seulement une ligne de renvoi). `README.md` : phases, format du texte, tests.

## Structure

- Pages à la racine : `index.html` (éditeur), `labo.html`, `atelier.html` ; coque `js/shell.js` (`initShell({ sub })`). → production
- `js/dom.js` : `h(tag, props, ...enfants)`, **la seule** aide DOM ; `src/dates.js` `formatDate` : seul formateur de date. → interface
- Modales : `js/dialog.js`, via `src/dialogs.js` avec `await` ; jamais `alert` / `confirm` / `prompt`. → interface
- Erreurs : `quiet(e, 'contexte')` (`js/errlog.js`) dans tout `catch` qui cacherait une panne ; un `catch` muet voulu porte le commentaire « voulu ». Écran de chargement `#boot` (`fsBoot.done` / `fail`). → production
- Synchronisés depuis le design system, ne pas modifier : `js/app-update.js`, `css/mobile.css`, `design-tokens.json`. → production
- `css/tokens.css` : variables du design system + variables locales (`--fs-*`, `--radius-*`, `--danger`…). → interface
- Version : `version.json` + `CHANGELOG.md` (source unique) ; `scripts/verifier.mjs` contrôle la structure. → production
- Sources dans `src/` (un module par responsabilité) ; bundles (`app.js`, `viewer3d.js`, `atelier.js`, `labo.js`, `pdfexport.js`) générés, **jamais commités** ; **tout nouveau fichier servi s'ajoute à `scripts/dist.mjs`**. → production
- **CSP** par `<meta>` : `node scripts/csp.mjs --write` après toute retouche d'un script en ligne ; jamais d'attribut `on…=` ni de `javascript:`. → production
- **Images du dépôt** (`assets/`) : ajout à la main ; `assets/index.json` généré au déploiement ; ne jamais retirer de `LEGACY_ASSETS`. → document
- **Espace de travail** (`workspace.js`, `tabs-ui.js`, `wsstore.js`) : **jamais de nouveau magasin, la base reste en version 2** ; corbeille hors export. → espace-de-travail
- **Une seule fenêtre écrit** (`src/writer.js`) : toute écriture passe par `wsstore.js` ou vérifie `isReadOnly()` ; tout geste qui crée ou supprime hors de `ctx.changed` appelle `blocked()`. → espace-de-travail
- **Grille de données des dataviz** (`gridEditor`) : un tableur ; une série s'appelle **colonne** dans l'interface. → dataviz
- **Tableau** (`src/table/`) : traits en calque SVG, **jamais de bordures CSS** ; « une case = une cellule » ; couleurs par `remapTableColors`. → tableau
- **Nouvelle dataviz** : toujours par `pickVizType`, puis l'onglet Données ; Annuler ne crée rien. → dataviz
- **Projets dataviz** (`vizsolo.js`, `vizhome.js`, `look.js`) : l'éditeur reçoit `projectDoc`, jamais la factsheet ; jamais `it.viz` sans `isTableItem`. → dataviz
- **Grilles des dataviz** (`vizgrid.js`) : `applyGrid` écrit tout de suite, gardé dans `doc.vizGrid` / `project.vizGrid`. → dataviz
- **Sauvegarde** (`backup.js`, `persist.js`) : export sans la corbeille ; l'import fusionne **sans rien écraser**. → espace-de-travail
- **Accueil** (`editor/home.js`) : au lancement sauf `factsheet-creator-home` = `'0'`. → interface
- **Export d'un élément dans un cadre** (`frame.js`) : placé, **jamais remis en page** ; même calcul image et PDF. → pdf
- **Raccourcis** : `editor/shortcut-list.js` est **la seule liste** ; toute nouvelle carte a son entrée dans `CARD_HELP`. → interface
- **Aide qu'on interroge** (`helpindex.js`) : menus, réglages et raccourcis trouvés sans liste parallèle ; un guide s'ajoute dans `helpguides.js` seulement. → interface
- **Visite guidée** (`editor/tour.js`) : une seule fois, document ouvert, jamais en lecture seule. → interface

## Exceptions aux conventions

- L'aperçu A4 garde son propre système de design (`src/tokens.js`) : c'est le produit. → document
- Neutres et variables locales dans `css/tokens.css` ; aucune couleur, taille de police ou arrondi en dur dans `app.css`, `sel.css`, `labo.css`. → interface
- Interface **en anglais par défaut**, français en option (demande du propriétaire) ; textes du code en français = clés du dictionnaire `src/i18n.js` ; toute nouvelle chaîne y entre ; clé jamais en double. → interface
- **Atelier** : publie dans `assets/others/` et `projects/` par un commit sur `main` ; jeton dans `gsc-tools-github-token`, jamais exporté. → production
- **Menus de l'en-tête** (`window.FS_UI`, `editor/menus.js`) : réduits à l'essentiel, variantes en sous-menu ; présents sur l'accueil (`docOnly`). → interface
- Dépendances de build approuvées : `three`, `pdf-lib` + `@pdf-lib/fontkit`, `d3-hierarchy`, `d3-sankey`, `@playwright/test`, `prettier`. Toute autre : demander. → production

## Règles impératives

- **Rouge = action** : l'accent ne marque que ce qui agit ; sélections et jauges en neutre. → interface
- **Tout élément visuel du document reste lisible par l'export PDF** : pas de pseudo-élément, d'ombre ni de dégradé CSS ; couleurs par `makeInk`, fond perdu par `bleedFor`. → pdf
- **Un seul chemin d'export** (`src/pdf/pdf.js`) ; noms de fichier par `fileStem`. → pdf
- **Pas d'état global pendant le rendu** (`renderCtx`, `env.rc`). → document
- **Glisser-déposer** : moteur commun `editor/dnd.js` (ombre, réarrangement en direct, Échap annule). → document
- **Aucun module ne garde le document** : `ctx.getDoc()` à chaque appel ; l'état propre au document va dans l'onglet. → document
- **Déplacements et suppressions** par `ctx.moved()` ; toute modification appelle `ctx.changed()` ou `ctx.restructure()`. → document
- **Élément redimensionnable** : poignée dans `editor/handles.js`. → document
- **Mise en forme en ligne, styles de paragraphe, XML, SVG importé** : par leurs points uniques (`rich.js`, `PSTYLES`, `XML_BAD`, `cleanSvgTree`). → texte
- **Champ de dataviz** : déclare sa carte par `g:` ; ordre dans `FIELD_ORDER`. → dataviz
- **Libellés de dataviz** : style réglé dans l'aperçu seulement ; **tout texte dessiné a une prise** (`tests/vizcontract.spec.js`). → dataviz
- **Nouvelle fonctionnalité de dataviz** : passer en revue tous les `VIZ_TYPES` et dire ce qui est étendu ou écarté. → dataviz
- **Dataviz** : modifiée par l'éditeur seulement ; légende par `drawLegend` ; icône par `iconSelect`. → dataviz
- **SVG non rognés** (`overflow: visible`). → document
- **Choix de type** : `richSelect` ; 2–3 valeurs : `pair` ; jamais un bouton dans un `<label>`. → interface
- **Factsheet par défaut** (`defaultDoc`) : recto et verso remplis sans débordement. → document
- **Import d'image** : tout passe par `src/imgimport.js` (formats, 300 ppp, compression selon le contenu par `imgcompress.js`). → document
- **Image lue dans un projet** : par `safeImgSrc`, jamais d'adresse distante. → document
- **Collage dans un texte riche** (`fields/paste.js`) : le HTML n'est jamais inséré. → texte
- **Copier-coller de structure** (`clip.js`) : propriétés de couleur reconnues par `COLOR_PROP` ; ressources suivies par `adoptClip` ; JSON vérifié seulement. → document
- **Contenu gardé au changement de type** : ne jamais lire `col.card`, `col.viz`… sans vérifier `col.type`. → document
- **Cartes et chiffres clés** : « Contenu » = textes seulement ; jamais d'icône de webfont dans le document. → document
- **Réglages du texte** (`doc.textSet`) : le header n'est jamais touché ; un corps calculé au rendu lit `rc.type`. → texte
- **Identifiants stables** : ne jamais renommer une clé ; migrer dans `state.js`. → document

## Pièges connus

- **Avant chaque push : `npm run check && npm test`** ; une capture des pages du document ne se met jamais à jour pour faire passer un test. → production
- Mesure de texte (`mw`) : taille de référence fixe, jamais `taille × 100`. → dataviz
- Cache Pages 10 min : tout CSS / JS passe par le démarrage avec `?v=<version>` (`loadBundle`). → production
- Déploiement : `deploy-pages` se retente seul (3 essais) ; sinon `workflow_dispatch`, jamais de seconde archive. → production
- Zone d'aperçu : marges du zoom en `cq*`, jamais `vw` / `vh`. → interface
- Rien d'ajouté à chaque rendu ne change la taille de `#stage` (alertes en pastille). → interface
- Cmd/Ctrl + P = fenêtre d'export ; éléments fixes masqués en `@media print`. → pdf
- Aperçu 3D par `<foreignObject>` : styles de page dans `doc.css` ; lent en headless. → pdf
- Image de fond du header (`headerbg.js`) : un vrai `<img class="bleed-img">`, import contrôlé. → document
- Logos (4 versions) et images du header en data URL : avertir si le stockage est plein. → document
- Calque de dépassement : exclure `.page.ovf-clone` de toute requête sur `.page`. → document
- Onglets : raccourcis Alt + N / W ; raccourcis à lettre par `e.key`, jamais `e.code` seul. → espace-de-travail
- `index.html` attend `window.FS_READY` ; `seed` des tests vide la base. → espace-de-travail
- Éléments flottants du survol : par `fit()`. → interface
- Cartes des panneaux : grilles en `minmax(0, 1fr)`, tout contrôle peut rétrécir. → interface
- Les réglages sont un `<dialog>` modal (bloquent l'en-tête). → interface
- PDF/X : pas de validateur libre ; contrôler une fois dans Acrobat le PDF de `tests/pdf-reference.spec.js`. → pdf
