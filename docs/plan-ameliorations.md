# Plan d'amélioration — robustesse, dette technique, UI/UX, onboarding (décembre 2026)

Source : `docs/audits-2026-12.md` (identifiants R*, D*, U* repris ici). Décisions du propriétaire du 2026-12-08 :

- **Onboarding retenu** : visite guidée, accueil vide utile, aide et raccourcis, rappel des données. **Écartés** : modèles
  de départ, mode simple / avancé.
- **Deux fenêtres ouvertes** : la seconde passe en **lecture seule** (bandeau « ouverte dans une autre fenêtre » + bouton
  « Travailler ici » qui prend la main) ; pas de synchronisation.
- **Build en CI** : les bundles ne sont plus commités ; le déploiement compile, publie un dossier `dist/` et **attend les tests**.
- **Langue de la coque** : en-tête, réglages, bandeau et `<html lang>` suivent la langue de l'interface (la règle
  « la coque reste en français » du `CLAUDE.md` est à modifier).
- **Espacement** : gardé dans la barre d'aperçu et la carte Document, **retiré du menu Affichage**.
- **Sauvegarde** : export des réglages **complet** (onglets, factsheets gardées, projets dataviz) **+ import** qui fusionne
  sans rien écraser.
- **Découpage** : petites sessions, une par thème, chacune livrée, testée et poussée.

## Modèles

- **Opus 5.5** (`claude-opus-5-5`) : données, stockage, concurrence, CI — là où une erreur fait perdre du contenu ou casse
  la production.
- **Sonnet 5.5** (`claude-sonnet-5-5`) : interface, onboarding, nettoyage guidé — travail bien cadré par ce plan.
- **Haiku 5.5** n'est pas proposé : chaque session touche des tests de référence et des règles du `CLAUDE.md` qu'il vaut
  mieux confier à un modèle plus sûr.

## Sessions

| # | Thème | Points | Modèle | Version prévue | État |
|---|-------|--------|--------|----------------|------|
| 1 | Protéger les données | R1, R2, R8 | Opus | mineure | **faite — 1.8.0** |
| 2 | Démarrage fiable et erreurs visibles | R5, R7, D6 | Sonnet | correctif | **faite — 1.8.1** |
| 3 | Build et déploiement en CI | D1, R4, R9, D7, R10 | Opus | correctif | **faite — 1.8.2** |
| 4 | Deux fenêtres : lecture seule | R3 | Opus | mineure | **faite — 1.9.0** (voile gris plein écran : 1.11.2) |
| 5 | Cohérence de l'interface | U1, U2, U3, U4, U6, U7 | Sonnet | correctif | **faite — 1.9.1** |
| 6 | Langue de la coque, clavier, traductions | U5, U8, D3 | Sonnet | correctif | **faite — 1.9.2** |
| 7 | Onboarding : accueil vide, rappel des données, aide et raccourcis | — | Sonnet | mineure | **faite — 1.10.0** (rappel retouché : 1.10.1, 1.11.3, ligne d'état 1.11.4) |
| 8 | Onboarding : visite guidée | — | Sonnet | mineure | **faite — 1.11.0** |
| 9 | Dette : mise en forme, aides communes, CDN | D4, D5, R6 | Sonnet | correctif | **faite — 1.11.1** (mise en forme Prettier : commits sans version) |
| 10 | Dette : découpage des gros modules, docs, PDF de référence | D2, D8, R11 | Opus | aucune (sauf effet visible) | **faite — sans version** (2026-12-09, aucun effet visible ; app en 1.11.4) |

**Les dix sessions sont faites** (8 et 9 décembre 2026). Ce qui reste ouvert dans l'audit est listé en fin de fichier.

Ordre : 1 → 2 → 3 d'abord (données et production), puis 4, puis 5 → 8 (interface), 9 et 10 au fil de l'eau.
La session 3 change la façon de livrer : les suivantes ne commitent plus les bundles.

Chaque prompt ci-dessous se colle tel quel dans une nouvelle session sur `supershivas/factsheet-creator`.

---

### Session 1 — Protéger les données (Opus) — faite en 1.8.0

```
Lis CLAUDE.md, docs/audits-2026-12.md (R1, R2, R8) et docs/plan-ameliorations.md (session 1), puis docs/architecture.md
(« Espace de travail », « Corbeille », « Enregistrer dans le navigateur »).

Objectif : qu'aucun projet ne se perde.
1. Stockage persistant : appeler navigator.storage.persist() au premier enregistrement (Cmd/Ctrl+S, fermeture d'onglet,
   création d'un projet dataviz) ; afficher dans les réglages l'espace utilisé (storage.estimate()) et si le stockage est
   persistant.
2. Export complet : l'export des réglages inclut les factsheets gardées dans le navigateur (magasin recents) en plus des
   onglets et des projets dataviz, avec un schemaVersion ; pas la corbeille.
3. Import : « Importer mes données » dans les réglages (js/shell.js + exportData/importData fournis par la page). Fusion sans
   rien écraser : un fileId ou un id de projet déjà présent devient une copie (nom suivi de « (importé) ») ; résumé à la
   fin (n factsheets, n projets). Tout passe par migrate / migrateProject ; refuser proprement un fichier d'une autre app.
4. Stockage presque plein (> 80 % du quota) : avertissement sur l'accueil avec « Vider la corbeille ».
Tests Playwright : export → base vidée → import → tout est revenu ; double import = copies, rien d'écrasé.
Mets à jour docs/architecture.md et CLAUDE.md (l'export n'est plus « hors factsheets gardées »). Version mineure.
npm run check && npm test avant de pousser.
```

### Session 2 — Démarrage fiable et erreurs visibles (Sonnet) — faite en 1.8.1

```
Lis CLAUDE.md, .claude/conventions.md (section 8, « Écran de chargement »), docs/audits-2026-12.md (R5, R7, D6) et
docs/plan-ameliorations.md (session 2).

1. Écran de chargement dans index.html (HTML servi, pas créé par le JS) : nom de l'app, barre indéterminée figée sous
   prefers-reduced-motion, couleurs des tokens ; retiré quand l'accueil ou l'éditeur est utilisable. Si le démarrage
   échoue (app.js, IndexedDB, FS_READY), il affiche un message clair et un bouton « Recharger » à la place de la barre.
   Même chose pour atelier.html et labo.html.
2. Journal local des erreurs : window.onerror et unhandledrejection gardent les 20 dernières erreurs (localStorage, clé
   sous le préfixe factsheet-creator, hors export) ; section « Diagnostic » dans les réglages (liste + copier).
3. Remplacer les catch vides qui masquent une vraie panne par une fonction quiet(e, 'contexte') qui alimente ce journal ;
   garder muets ceux qui sont voulus (stockage plein), avec un commentaire.
Tests : démarrage avec app.js introuvable → message d'erreur visible ; erreur provoquée → visible dans Diagnostic.
Les captures de référence des pages ne doivent pas bouger. Version correctif.
```

### Session 3 — Build et déploiement en CI (Opus) — faite en 1.8.2

```
Lis CLAUDE.md (Stack, Structure, Pièges « Déploiement Pages »), docs/audits-2026-12.md (D1, R4, R9, D7, R10) et
docs/plan-ameliorations.md (session 3).

1. Un seul workflow : job test (verifier, npm ci, check, playwright) puis job deploy (needs: test) qui fait npm ci,
   npm run build, scripts/assets-manifest.mjs, et publie un dossier dist/ ne contenant que ce que l'app sert
   (html, css, js, bundles, fonts, icc, assets, favicons, version.json, CHANGELOG.md, projects/).
   Garder workflow_dispatch et l'option de régénération des captures.
2. Retirer app.js, viewer3d.js, atelier.js, labo.js, pdfexport.js du dépôt (.gitignore) ; les tests et le serveur local
   doivent construire avant de servir (globalSetup ou script npm). Adapter scripts/check.mjs et scripts/verifier.mjs.
3. Supprimer les images orphelines de la racine (pie1.png, pie2.png, pie3.png, side0.png) après avoir vérifié qu'aucun
   fichier ne les cite.
4. Ajouter une Content-Security-Policy en <meta> sur les trois pages (scripts du site, CDN réellement utilisés, images
   data: et self) ; vérifier que l'Atelier atteint toujours api.github.com.
Mets à jour CLAUDE.md (plus de « commiter les cinq bundles »), docs/architecture.md. Vérifie un vrai déploiement après
le push (statut des workflows) et donne l'URL. Version correctif.
```

### Session 4 — Deux fenêtres : lecture seule (Opus) — faite en 1.9.0

```
Lis CLAUDE.md, docs/architecture.md (« Espace de travail »), src/editor/workspace.js, src/wsstore.js,
docs/audits-2026-12.md (R3) et docs/plan-ameliorations.md (session 4).

Décision : quand l'app est ouverte dans deux fenêtres, une seule écrit. Utiliser navigator.locks (verrou
« factsheet-creator-writer ») et BroadcastChannel. La fenêtre sans verrou passe en lecture seule : bandeau « Factsheet
creator est ouvert dans une autre fenêtre — modifications désactivées » avec un bouton « Travailler ici » qui demande la
main (l'autre fenêtre enregistre tout, puis passe elle-même en lecture seule). En lecture seule : aucune écriture
IndexedDB ni miroir localStorage, éditeur, projets dataviz et accueil non modifiables (lecture et export PDF permis).
Mise à jour automatique (app-update.js) : ne jamais recharger une fenêtre qui détient des modifications non écrites.
Atelier : même verrou pour writeActiveDoc / openInNewTab.
Tests Playwright à deux pages dans le même contexte : la seconde est en lecture seule, « Travailler ici » échange les
rôles sans perte. Mets à jour docs/architecture.md et CLAUDE.md. Version mineure.
```

### Session 5 — Cohérence de l'interface (Sonnet) — faite en 1.9.1

```
Lis CLAUDE.md (« Rouge = action », pièges sur les captures et la largeur des panneaux), docs/audits-2026-12.md
(U1, U2, U3, U4, U6, U7) et docs/plan-ameliorations.md (session 5).

1. U1 : sélection de l'arborescence (.tn.sel) et liens du fil d'Ariane (.crumbs a) en neutre ; repérer les autres usages
   de --ui-blue (qui vaut l'accent) pour des états et les passer en neutre.
2. U2 : retirer l'espacement du menu Affichage (garder la barre et la carte Document).
3. U3 : noms de l'arborescence lisibles à 1 280 px : nom complet en infobulle, et largeur du panneau de gauche
   réglable à la poignée (editor/split.js), mémorisée — sans changer la largeur par défaut (sinon le zoom « Ajuster »
   change les captures des pages).
4. U4 : jauges de remplissage avec infobulle « Remplissage du recto / verso », alerte seulement au-delà de 100 %.
5. U6 : retirer le nom du document du centre de l'en-tête (l'onglet suffit) en gardant l'historique.
6. U7 : infobulle avec raccourci sur chaque icône de la barre de survol (hover.js).
Captures de l'interface : mettre à jour seulement celles de l'interface, jamais celles des pages. Version correctif.
```

### Session 6 — Langue de la coque, clavier, traductions (Sonnet) — faite en 1.9.2

```
Lis CLAUDE.md (Exceptions : interface anglais par défaut, coque en français), src/i18n.js, js/shell.js,
docs/audits-2026-12.md (U5, U8, D3) et docs/plan-ameliorations.md (session 6).

1. Décision : la coque suit la langue de l'interface. Traduire en-tête, réglages, bandeau bureau, toast de mise à jour
   (dans les trois pages) ; <html lang> suit la langue. Modifier la règle correspondante de CLAUDE.md.
2. Menus de l'en-tête : flèches haut/bas, Entrée, Début/Fin, focus rendu au bouton à la fermeture ; l'accueil n'est plus
   un role=dialog aria-modal (les menus restent actifs) mais une région principale.
3. Ajouter à npm run check un repérage des clés de src/i18n.js jamais utilisées dans src/ et js/ (avertissement listé),
   puis retirer les clés mortes.
tests/i18n.spec.js doit couvrir la coque en anglais. Version correctif.
```

### Session 7 — Onboarding : accueil vide, rappel des données, aide (Sonnet) — faite en 1.10.0

```
Lis CLAUDE.md, src/editor/home.js, src/help.js, src/editor/shortcuts.js et docs/plan-ameliorations.md (session 7).

1. Accueil vide utile : sans aucun projet (ni onglet, ni factsheet gardée, ni projet dataviz), la grille montre trois
   grandes cartes : « Créer une factsheet », « Créer un projet dataviz », « Ouvrir un fichier .json », chacune avec une
   phrase d'explication.
2. Rappel des données : sur l'accueil, une ligne visible « Vos projets restent dans ce navigateur » avec un bouton
   « Tout télécharger (.json) » (l'export complet des réglages, session 1) ; refermable, et rappelée si aucun export
   depuis 30 jours.
3. Aide : fenêtre « Raccourcis clavier » (touche ? hors saisie, et entrée dans un menu) générée depuis une seule liste
   des raccourcis ; vérifier que chaque carte du panneau de droite a son « ? » (help.js) et compléter les manques.
Tout texte passe par src/i18n.js. Tests Playwright pour les trois points. Version mineure.
```

### Session 8 — Onboarding : visite guidée (Sonnet) — faite en 1.11.0

```
Lis CLAUDE.md (éléments flottants : fit() de hover.js, « Rouge = action »), docs/plan-ameliorations.md (session 8).

Visite guidée au premier lancement, sans dépendance : 4 bulles ancrées (1. arborescence : la structure de la page ;
2. aperçu : cliquer un élément pour le modifier ; 3. panneau de droite : ses réglages et la recherche ;
4. Fichier › Exporter en PDF). Boutons Précédent / Suivant / Passer, Échap = passer, flèches du clavier. Montrée une
seule fois (préférence localStorage sous le préfixe factsheet-creator), relançable par Fichier › « Visite guidée ».
Ne démarre qu'à l'ouverture du premier document (pas sur l'accueil), jamais pendant les tests (seed pose la
préférence). Bulles rognées à la zone visible, contraste des tokens, zones de 44 px. Textes dans src/i18n.js.
Test Playwright : parcours complet, Passer, relance depuis le menu. Version mineure.
```

### Session 9 — Dette : mise en forme, aides communes, CDN (Sonnet) — faite en 1.11.1

```
Lis CLAUDE.md, docs/audits-2026-12.md (D4, D5, R6) et docs/plan-ameliorations.md (session 9).

1. Étendre Prettier à js/, tests/ et css/ (sauf fichiers synchronisés du design system : js/app-update.js,
   css/mobile.css) : un commit de pure mise en forme, puis le check les vérifie.
2. Une seule aide DOM h() (render.js) utilisée aussi par js/shell.js si possible sans dépendre du bundle ; un module
   commun formatDate pour les dates de menus.js et home.js.
3. Héberger dans le dépôt la webfont Tabler (version figée actuelle) et les polices de l'interface (DM Mono, Inter,
   Playfair Display) au lieu des CDN ; mettre à jour la CSP de la session 3.
Aucune capture de page ne doit changer. Version correctif.
```

### Session 10 — Dette : découpage, docs, PDF de référence (Opus) — faite le 2026-12-09, sans version

```
Lis CLAUDE.md, docs/audits-2026-12.md (D2, D8, R11) et docs/plan-ameliorations.md (session 10).

1. Découper sans changer le comportement : src/vizeditor.js (barre / panneau / aperçu), src/vizdata.js (grille /
   sélection / presse-papiers), src/viz/util.js (mesure du texte, nombres, mise en forme en ligne). Un commit par
   module, tests complets entre chaque.
2. Scinder docs/architecture.md en un fichier par grande fonctionnalité (dataviz, tableau, PDF, espace de travail,
   texte) avec un index ; réduire CLAUDE.md aux règles et aux renvois.
3. PDF de référence : un test qui exporte la factsheet par défaut en CMJN et vérifie sa structure (TrimBox, BleedBox,
   OutputIntent FOGRA39, polices incorporées).
Pas de changement de version sauf effet visible.
```

---

## Bilan de la session 10 (2026-12-09)

- **D2** : `src/vizeditor.js` découpé (`src/vizeditor/` : `bar.js`, `panel.js`, `preview.js`, `labelbar.js`, `shared.js`),
  `src/vizdata.js` découpé (`src/vizdata/` : `adapters.js`, `selection.js`, `clipboard.js`, `drag.js`), `src/viz/util.js`
  découpé (`viz/svg.js`, `viz/measure.js`, `viz/numbers.js`, `viz/inline.js`) ; mêmes exports publics (réexportés par l'ancien
  fichier), un commit par module, tests complets verts entre chaque.
- **D8** : `docs/architecture.md` devient un index ; un fichier par grande fonctionnalité dans `docs/architecture/`
  (`document`, `texte`, `dataviz`, `tableau`, `pdf`, `espace-de-travail`, `interface`, `production`), aucune ligne perdue
  (vérifié par script) ; `CLAUDE.md` réduit aux règles et aux renvois (texte descriptif déplacé tel quel dans les fichiers de
  `docs/architecture/`, section « Vue d'ensemble »), règles et pièges relus côte à côte.
- **R11** : `tests/pdf-reference.spec.js` exporte la factsheet par défaut par la fenêtre d'export (Impression CMJN 300 dpi
  FOGRA39, fond perdu 3 mm) et vérifie sa structure avec pdf-lib : 2 pages, MediaBox / TrimBox / BleedBox, `%PDF-1.6`,
  OutputIntent `GTS_PDFX` FOGRA39 avec profil ICC CMJN incorporé, Info et XMP PDF/X-4, `/ID`, polices toutes incorporées
  (Source Sans 3 et Source Serif 4), aucun opérateur RVB. Le fichier produit reste dans `test-results/`.

## Ce qui reste ouvert dans l'audit (`docs/audits-2026-12.md`)

| # | Prio | Reste à faire |
|---|------|---------------|
| D3 | P2 | Fait en partie (repérage des clés mortes dans `npm run check`, en avertissement). Reste : clés courtes stables (`menu.file.open`) au lieu des phrases françaises, « à terme ». |
| D7 | P3 | **Fait (session 14, v1.26.1).** 10 sujets adoptés retirés du Labo (accord du propriétaire le 2026-12-15) ; gardés : chiffre clé, dataviz, barre de texte, pistes. |
| R8 | P2 | **Fait (session 13, v1.26.0).** Images compressées à l'import selon leur contenu, compression proposée pour les images déjà gardées, avertissement de quota aussi dans l'éditeur. |
| R11 | P3 | Structure gardée par le test. Reste (propriétaire) : passer une fois le PDF produit par `tests/pdf-reference.spec.js` dans le contrôle en amont d'Acrobat (PDF/X-4), puis à chaque changement de l'export. |

### Point au 2026-12-10 (après la session 11, v1.17.0)

État : 56 fichiers de tests ; aucun `catch` vide ; 0 vulnérabilité (`npm audit`) ; sur les 30 derniers workflows de
`main`, 26 réussis, 1 test instable (8 déc., corrigé en session 6), **3 échecs de `deploy-pages`** (9 déc., incident
GitHub, relancés à la main). Nouveaux points :

| # | Prio | Constat | Proposition |
|---|------|---------|-------------|
| N1 | P2 | **Fait (session 12, v1.25.1).** `deploy-pages` échoue encore de temps en temps (3 fois sur 30) et demande une relance à la main. | Nouvelle tentative automatique du job `deploy` (une ou deux, avec attente) ; garder la relance par `workflow_dispatch` en dernier recours. |
| N2 | P2 | **Fait (session 12, v1.25.1).** Recherche de l'aide : un réglage sans rapport remonte (« imprimeur » → « Link address ») ; double cadre autour du champ du centre d'aide. | Seuil de pertinence par groupe (n'afficher un réglage que s'il correspond au mot, pas au synonyme seul) ; un seul cadre. |
| N3 | P3 | **Mesuré (session 14) : 987 Ko, 343 Ko compressé ; différable ~150 Ko (éditeurs de dataviz et de tableau, centre d'aide) ; écarté par le propriétaire le 2026-12-15 (gain trop faible pour un démarrage à refaire) : un seul `app.js`.** `app.js` pèse 907 Ko (minifié, chargé au démarrage) ; `i18n.js` (2 545 lignes) et les maquettes du Labo grossissent. | Charger à la demande ce qui n'est pas utile au démarrage (éditeur de tableau, centre d'aide, guides) ; traiter D7 (Labo). |
| N4 | P3 | **Fait (session 15) : 30 Ko → 11 Ko, une ligne par règle, texte complet dans `docs/architecture/`.** `CLAUDE.md` refait 28 Ko : chaque session y ajoute un paragraphe. | Le ramener aux règles ; le détail va dans `docs/architecture/`. |
| N5 | P3 | **Fait (session 15) : esbuild 0.28.2, Prettier 3.10.3, three 0.187.0 ; @playwright/test gardé en 1.63 (navigateurs préinstallés des sessions cloud).** Dépendances de build en retard (Playwright 1.63 → 1.65, three 0.170 → 0.187, esbuild 0.25 → 0.28, Prettier 3.9 → 3.10). | Mise à jour groupée, captures vérifiées (Playwright préinstallé dans les sessions cloud : garder la même version). |
| N6 | P3 | **Fait (session 12, v1.25.1).** 2 clés de traduction mortes signalées par le check (« Image du dépôt », « Choisir… »). | Les retirer. |

Fermés : D1, D2 (`pdf/pdf.js`, `editor.js` et `viz/donut.js` découpés à leur tour le 2026-12-09, même jour, sans version ; voir `docs/architecture.md`, « Découpage du code »), D4, D5, D6, D8, U1 à U8, R1 à R7, R9, R10 ; onboarding retenu (visite guidée, accueil vide, aide et
raccourcis, rappel des données) fait ; modèles de départ et mode simple / avancé écartés par le propriétaire.

---

## Session 11 — Aide avec recherche (Opus) — faite en 1.17.0

Livrée le 2026-12-10 : `src/helpindex.js`, `src/helpguides.js`, `src/editor/helpsearch.js`, `helpcenter.js`, `helpjump.js`, `bubbles.js` ;
tests `tests/helpsearch.spec.js`. Détail : `docs/architecture/interface.md` (« Aide qu'on interroge »).

Décision du propriétaire (2026-12-10) : dans le menu Aide, une **recherche rapide** (Cmd/Ctrl + K) et un **centre
d'aide** (guides par thème) ; **toutes les bulles « ? » restent**. La recherche trouve les actions des menus, les
réglages (entrées de `HELP` / `CARD_HELP`), les guides pratiques et les raccourcis (`shortcut-list.js`). Chaque guide a
un bouton « Me montrer » qui pointe les éléments concernés avec le moteur de bulles de la visite guidée (`tour.js`).

```
Lis CLAUDE.md, docs/architecture.md (index) et docs/architecture/interface.md, src/help.js, src/editor/menus.js,
src/editor/shortcut-list.js, src/editor/shortcuts-ui.js, src/editor/tour.js, src/i18n.js et
docs/plan-ameliorations.md (session 11).

Objectif : une aide qu'on interroge. Toutes les bulles « ? » existantes restent telles quelles.
1. Index unique (src/helpindex.js) construit au lancement, jamais en double : actions des menus (lues dans FS_UI,
   sous-menus compris), réglages (HELP et CARD_HELP de help.js), raccourcis (shortcut-list.js), guides (point 3).
   Recherche dans la langue affichée, insensible aux accents et à la casse, tolérante aux petites fautes, avec quelques
   synonymes (ex. imprimeur → PDF CMJN ; supprimer → corbeille ; graphique → dataviz), sans dépendance.
2. Recherche rapide : Aide › « Rechercher… » et Cmd/Ctrl + K (déclaré dans shortcut-list.js ; hors saisie). Fenêtre
   avec champ et résultats groupés (Actions, Réglages, Guides, Raccourcis), flèches + Entrée, Échap ferme.
   - Action : la lance (grisée et expliquée si impossible : sans document, lecture seule, éditeur ouvert).
   - Réglage : sélectionne l'élément concerné s'il y en a un (sinon le document), ouvre sa carte, fait défiler jusqu'au
     champ et le surligne un instant ; si l'élément n'existe pas dans le document, dit quoi sélectionner d'abord.
   - Guide : l'ouvre dans le centre d'aide. Raccourci : l'affiche.
3. Centre d'aide : Aide › « Centre d'aide » ; panneau latéral (pas une modale bloquante, l'éditeur reste utilisable),
   même champ de recherche en haut, guides par thème : Démarrer, Mise en page, Texte, Dataviz, Tableaux, Images, Export
   PDF, Données et sauvegarde. Écrire 15 à 20 guides courts « comment faire » (FR, traduits dans i18n.js), fondés sur
   le comportement réel de l'app (lire docs/architecture/ avant chaque guide). Chaque guide qui désigne des endroits
   de l'interface a « Me montrer » : bulles pas à pas avec le moteur de tour.js (factoriser si besoin), jamais en
   lecture seule, s'arrête si une fenêtre s'ouvre.
4. Disponible sur l'accueil comme dans l'éditeur ; les actions qui demandent un document le disent sur l'accueil.
Tests Playwright : index complet (toute entrée de HELP, CARD_HELP, shortcut-list et des menus y est — un test refuse
l'oubli), recherche avec faute et sans accent, saut vers un réglage, action lancée, « Me montrer » pas à pas, i18n.
Documenter dans docs/architecture/interface.md et CLAUDE.md (règle : toute nouvelle action, réglage avec « ? » ou
raccourci est trouvé par la recherche sans rien ajouter ; un guide s'ajoute dans un seul fichier). Version mineure.

Depuis les sessions 1 à 10 : bundles non commités (npm run build, dist/ déployé après les tests, tout nouveau fichier
servi dans scripts/dist.mjs) ; une seule fenêtre écrit (isReadOnly) ; CSP par empreintes (scripts/csp.mjs) ; Prettier
sur src, js, css, tests ; coque traduite ; menus au clavier.
npm run check && npm test avant de pousser. Après le push, vérifie que le workflow « Tests et déploiement » réussit
(si deploy-pages échoue seul, relance par workflow_dispatch ; si un test échoue, ne relance pas sans comprendre
pourquoi) et que la page en ligne se charge sans erreur. À la fin, donne un court guide de test manuel.

Pose toutes tes questions avec AskUserQuestion.
```

---

## Sessions 12 à 15 — points restants de l'audit (décidé le 2026-12-15)

Le propriétaire retient N1 + N2 + N6, R8, N3 + D7 et N4 + N5, en **4 sessions** lancées une à la fois sur son feu vert.
Restent ouverts sans session : **D3** (clés de traduction courtes, « à terme ») et **R11** (contrôle PDF/X-4 dans
Acrobat, à faire par le propriétaire sur le PDF laissé dans `test-results/` par `tests/pdf-reference.spec.js`).

Contexte commun à coller à la fin de chaque prompt :

```
Depuis les sessions 1 à 11 : bundles non commités (npm run build, dist/ déployé après les tests, tout nouveau fichier
servi dans scripts/dist.mjs) ; une seule fenêtre écrit (isReadOnly) ; CSP par empreintes (scripts/csp.mjs) ; Prettier
sur src, js, css, tests ; coque traduite ; menus au clavier ; aide avec recherche (src/helpindex.js, Cmd/Ctrl + K).
npm run check && npm test avant de pousser. Après le push, vérifie que le workflow « Tests et déploiement » réussit
(si deploy-pages échoue seul, relance par workflow_dispatch ; si un test échoue, ne relance pas sans comprendre
pourquoi) et que la page en ligne se charge sans erreur. Coche la session dans docs/plan-ameliorations.md. À la fin,
donne un court guide de test manuel.

Pose toutes tes questions avec AskUserQuestion.
```

### Session 12 — Déploiement relancé, recherche d'aide, traductions mortes (Sonnet) — faite le 2026-12-15, v1.25.1

```
Lis CLAUDE.md, docs/architecture/production.md, docs/architecture/interface.md (« Aide qu'on interroge »),
.github/workflows/pages.yml, src/helpindex.js, src/editor/helpsearch.js, src/editor/helpcenter.js et
docs/plan-ameliorations.md (« Point au 2026-12-10 », N1, N2, N6).

1. N1 — deploy-pages échoue parfois (incident GitHub : « Deployment failed, try again later », « No artifacts named
   github-pages ») et demande une relance à la main. Ajoute une nouvelle tentative automatique du déploiement (une ou
   deux, avec attente), sans relancer les tests et sans casser l'identifiant de déploiement (SHA du commit : voir les
   pièges de CLAUDE.md, « Multiple artifacts »). Si la solution passe par un second workflow ou un job de relance,
   explique-la avant. Documente dans docs/architecture/production.md et dans les pièges de CLAUDE.md.
2. N2 — Recherche de l'aide : « imprimeur » remonte « Link address » (réglage sans rapport). Un réglage ne doit sortir
   que si le mot cherché (ou un synonyme) correspond vraiment à son texte : seuil de pertinence par groupe, pas de
   correspondance floue trop lâche sur les mots courts. Ajoute au test des cas négatifs (imprimeur, supprimer,
   graphique, couleur : rien d'absurde dans les 5 premiers), en français et en anglais. Corrige aussi le double cadre
   autour du champ de recherche du centre d'aide (un seul cadre, comme le champ de la recherche rapide).
3. N6 — Retire les clés de traduction mortes signalées par le check (« Image du dépôt », « Choisir… ») et toute autre
   que le check signale.
Version : correctif.
[+ contexte commun ci-dessus]
```

### Session 13 — Stockage : images compressées, quota surveillé (Opus) — faite le 2026-12-15, v1.26.0

```
Lis CLAUDE.md, docs/architecture/document.md (import d'images), docs/architecture/espace-de-travail.md (stockage,
corbeille), src/imgimport.js, src/headerbg.js, src/wsstore.js, src/persist.js, src/editor/home.js et
docs/audits-2026-12.md (R8).

Objectif (R8) : le stockage du navigateur ne se remplit plus en silence.
1. Images importées compressées : à l'import (importImage, image de fond du header, logos, collage et glisser-déposer),
   une image matricielle déjà réduite à 300 ppp pour sa place est réencodée si cela gagne vraiment de la place (JPEG
   de bonne qualité pour une photo sans transparence, PNG gardé pour la transparence ou un dessin à aplats ; WebP
   seulement si l'export PDF sait l'incorporer, sinon non). Jamais de perte visible à l'impression : les seuils de
   définition (300 / 150 ppp) restent ceux d'aujourd'hui ; le SVG n'est pas touché. Mesure le gain sur quelques images
   réelles et dis-le.
2. Images déjà dans les documents : proposer (pas imposer) de les compresser, par document ou pour tout l'espace de
   travail, avec le gain estimé ; jamais en lecture seule ; annulable par l'historique pour le document ouvert.
3. Quota : navigator.storage.estimate() ; au-delà de 80 %, un avertissement clair (accueil et éditeur) qui propose de
   vider la corbeille, de compresser les images et d'exporter une sauvegarde ; le stockage plein (storage.ok) reste
   signalé comme aujourd'hui. Le Diagnostic des réglages affiche l'occupation.
L'export PDF doit rester identique à l'œil (tests/pdf-reference.spec.js, captures des pages : jamais mises à jour pour
faire passer). Tests Playwright : compression à l'import (taille réduite, définition inchangée, transparence gardée),
proposition pour les images existantes, avertissement de quota (estimate simulé). Documente dans
docs/architecture/document.md et espace-de-travail.md. Version mineure.
[+ contexte commun ci-dessus]
```

### Session 14 — Démarrage plus léger, Labo nettoyé (Opus) — faite le 2026-12-15 (v1.26.1) ; chargement à la demande écarté par le propriétaire

```
Lis CLAUDE.md, docs/architecture.md (index, « Découpage du code »), docs/architecture/production.md,
scripts/dist.mjs, le script de build de package.json, src/main.js, src/editor/export-ui.js (loadBundle),
src/labo.js et les fichiers src/labo-*.js, et docs/plan-ameliorations.md (N3) et docs/audits-2026-12.md (D7).

1. N3 — app.js pèse ~900 Ko minifié, chargé en entier au démarrage. Mesure d'abord (esbuild --metafile) ce qui pèse,
   puis charge à la demande ce qui ne sert pas à l'ouverture : éditeur de tableau, centre d'aide et guides, et tout
   autre gros morceau que la mesure révèle (éditeur de dataviz si c'est sûr). Même mécanisme que viewer3d.js et
   pdfexport.js (loadBundle, ?v=<version>, CSP, dist.mjs, verifier.mjs) ou découpage esbuild (splitting) si plus
   simple : choisis et explique. Un bundle en retard ne doit jamais casser un geste (attente visible, erreur par
   quiet()). La recherche d'aide doit toujours tout trouver sans charger le centre d'aide. Donne le poids avant / après.
2. D7 — Retire du Labo les sujets dont la variante a été adoptée dans l'app (labo-ux.js, labo-text.js,
   labo-textpanel.js, labo-panel.js, labo-select.js) : liste-les avec AskUserQuestion avant de supprimer ; garde ceux
   encore à l'essai. Le Labo doit toujours s'ouvrir sans erreur.
Captures de l'interface : peuvent changer ; captures des pages du document : jamais. Version correctif.
[+ contexte commun ci-dessus]
```

### Session 15 — Entretien : CLAUDE.md et outils de build (Sonnet) — faite le 2026-12-15, sans version

```
Lis CLAUDE.md, .claude/conventions.md, docs/architecture.md et docs/architecture/, package.json, package-lock.json,
.github/workflows/pages.yml et docs/plan-ameliorations.md (N4, N5).

1. N4 — CLAUDE.md fait ~30 Ko : chaque session y a ajouté un paragraphe. Ramène-le aux règles (une ou deux lignes par
   règle, avec le renvoi au fichier de docs/architecture/ qui donne le détail) ; tout détail retiré doit déjà être,
   ou être mis, dans docs/architecture/. Aucune règle ne disparaît : fais la liste des règles avant / après et
   vérifie qu'elles sont toutes là. Vise moins de 15 Ko.
2. N5 — Mets à jour les dépendances de build : esbuild, Prettier, three, @playwright/test (et les autres si sans
   risque). Playwright : la version préinstallée dans les sessions cloud est fixe (npx playwright --version) ;
   n'avance @playwright/test que si les navigateurs de la CI et des sessions suivent, sinon garde-la et dis pourquoi.
   three : vérifie l'aperçu 3D (rendu, rotation, export d'image). Prettier : reformate (npx prettier --write src js
   css tests) dans un commit à part. Captures des pages du document : jamais mises à jour pour faire passer ; si une
   mise à jour les change, recule cette mise à jour et dis-le.
Pas de changement visible : pas de version, sauf si une mise à jour change ce que voit l'utilisateur (correctif).
[+ contexte commun ci-dessus]
```
