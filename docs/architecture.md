# Factsheet creator — architecture et décisions de détail (index)

Description des fonctionnalités du Factsheet creator, un fichier par grande fonctionnalité dans `docs/architecture/`.
`CLAUDE.md` ne garde qu’une ligne par règle et par piège, avec un renvoi ; le texte complet est dans chaque fichier, section « Règles et pièges repris de CLAUDE.md » ; `README.md` décrit les phases, le format du texte, les
dataviz et les tests. Lire le fichier concerné avant de toucher à une fonctionnalité ; le mettre à jour quand une
décision durable est prise (une décision nouvelle va dans le fichier de sa fonctionnalité, jamais ici).

| Fichier | Contenu |
|---------|---------|
| [`document.md`](architecture/document.md) | Modèle du document, mise en page et rendu des pages (espacement, cadres, filets, gabarits et largeurs de colonnes, hauteurs, header, factsheet par défaut, SVG non rognés) ; interactions de l'éditeur (glisser-déposer, déplacements, suppression, historique, zoom, outil main, poignées, cadre de sélection, dupliquer, copier-coller de structure, dépassement de page) ; couleurs, cartes, chiffres clés, CMJN ; hachures et côtés du contour ; images du dépôt (`assets/`). |
| [`texte.md`](architecture/texte.md) | Styles de paragraphe, mise en forme en ligne (accolades, listes, typographie automatique), réglages du texte du document (menu Texte), retours à la ligne, textes libres de colonne, champs de texte à trois niveaux, graisses. |
| [`dataviz.md`](architecture/dataviz.md) | Éditeur de dataviz, import des données, squelette des cartes et rangement des champs (`g:`), contrôles et champs dépendants, contrat commun, style des libellés et textes modifiables au clic, apparence (lots 5a à 5e), axes et grille, heatmap, anneau, barres, chiffre à côté, export d'une dataviz ; historique de l'éditeur ; grilles communes (`vizgrid.js`) ; projets dataviz ; grille de données « tableur » ; barres « En panneaux », barres empilées, traits de repère. |
| [`tableau.md`](architecture/tableau.md) | Type de colonne `table` (`src/table/`) : modèle, rendu, priorité des fonds, éditeur, collage / copie, fonds et contours, texte et fichiers, confort. |
| [`pdf.md`](architecture/pdf.md) | Export PDF (un seul chemin, `src/pdf/pdf.js`), profils et usages (Impression CMJN / Écran RVB / Personnalisé), export d'un élément ou dans un cadre, polices, noms de fichiers ; aperçu 3D, caractères interdits en XML, SVG importés. |
| [`espace-de-travail.md`](architecture/espace-de-travail.md) | Espace de travail et sauvegarde : onglets, brouillons IndexedDB, miroir `localStorage`, fichiers, factsheets gardées, corbeille, export des réglages ; une seule fenêtre écrit ; enregistrer dans le navigateur ; export, import et stockage. |
| [`interface.md`](architecture/interface.md) | Interface et onboarding : panneaux, aides « ? », choix riches, Labo, harmonisation des panneaux ; menus de l'en-tête ; écran d'accueil ; raccourcis clavier et visite guidée ; aide qu'on interroge (recherche Cmd/Ctrl + K, centre d'aide, guides) ; Atelier et langue ; modules de `src/editor/`. |
| [`production.md`](architecture/production.md) | Build et déploiement (bundles hors du dépôt, un seul workflow, dossier `dist/`), Content-Security-Policy, écran de chargement et journal des erreurs. |

## Où est passée une ancienne section ?

Les renvois « `docs/architecture.md` (« … ») » écrits avant le découpage (décembre 2026) mènent ici :

| Ancienne section | Fichier |
|------------------|---------|
| Modèle, mise en page et rendu ; Interactions de l'éditeur ; Couleurs et cartes ; Images du dépôt | `document.md` |
| Texte riche | `texte.md` |
| Dataviz ; Grilles des dataviz ; Projets dataviz ; Grille de données « tableur » ; Barres horizontales « En panneaux » ; Style des libellés ; Champ de dataviz (« Où range-t-on un nouveau champ de dataviz ? ») | `dataviz.md` |
| Tableau | `tableau.md` |
| Export PDF ; Export PDF : usages ; Aperçu 3D | `pdf.md` |
| Espace de travail ; Corbeille ; Une seule fenêtre écrit ; Enregistrer dans le navigateur ; Sauvegarde : export, import, stockage | `espace-de-travail.md` |
| Panneaux, aides et choix riches ; Écran d'accueil ; Raccourcis clavier ; Atelier et langue ; Modules de `src/editor/` | `interface.md` |
| Build, déploiement et Content-Security-Policy ; Démarrage fiable et erreurs visibles | `production.md` |

## Découpage du code (décembre 2026, session 10)

Six gros modules sont découpés par sous-responsabilité, avec les mêmes exports publics (réexportés par l'ancien fichier) :

- `src/vizeditor.js` (ouverture, historique, clavier, mise en page de l'éditeur) + `src/vizeditor/` : `bar.js` (barre du haut,
  barre de l'aperçu), `panel.js` (panneau de réglages, onglet Données), `preview.js` (aperçu, souris), `labelbar.js` (barre
  de mise en forme d'un libellé), `shared.js` (état gardé d'une ouverture à l'autre, `openColorPop`, chemins). Les modules
  partagent l'objet `E` (état de l'éditeur ouvert) et ne gardent ni la dataviz ni le document hors de lui.
- `src/vizdata.js` (grille `gridEditor`) + `src/vizdata/` : `adapters.js` (`tableAdapter`, `recordsAdapter`), `selection.js`
  (sélection comme un tableur, copie en texte tabulé), `clipboard.js` (collage, import avec aperçu, export CSV), `drag.js`
  (déplacement d'une ligne ou d'une colonne à la poignée).
- `src/viz/util.js` (légendes, accolades, couleurs, hauteur, axes, repères, traits) + `viz/svg.js` (`s`, `el`, constantes),
  `viz/measure.js` (mesure du texte et mise en lignes), `viz/numbers.js` (`fmt`, `withUnit`, `ticks`, `tickFmt`),
  `viz/inline.js` (`inlineMk`, `stripInline`, `stripMk`, `typoOf`) ; `viz/util.js` réexporte les quatre.
- `src/pdf/pdf.js` (`buildPdf` : préparation, pages, boîtes, assemblage) + `pdf/geom.js` (unités, matrices, couleurs CSS, tracés
  SVG), `pdf/fonts.js`, `pdf/ink.js` (`makeInk`, pixels d'image), `pdf/pdfx.js` (PDF/X), et pour chaque page `pdf/painter.js`
  (tracés, transparence, rognage, aplatissement), `pdf/text.js`, `pdf/images.js`, `pdf/svg.js`, `pdf/html.js` (parcours, `bleedFor`) :
  ils partagent le contexte de page `G` (créés dans cet ordre ; `G.curClip` = rognage HTML en cours). Contenu des pages identique
  octet pour octet avant et après le découpage (5 documents × 3 profils).
- `src/editor.js` (réexports + `paletteOptions`) + `src/fields/` : `base.js` (image, liens, `multiline`, `getP` / `setP`), `rich.js`
  (`richEditor`, `mkToHtml`, `htmlToMk`, `fmtStyle`, `wrapInline`), `build.js` (`buildFields`, champs dépendants), `table.js`
  (ancien champ tableau). `src/editor/` (modules de l'éditeur du document) est un autre dossier.
- `src/viz/donut.js` (type anneau : réglages, données, rendu) + `src/viz/donut/` : `shared.js` (constantes, angles), `labels.js`
  (styles des libellés), `compare.js` (deux anneaux comparés, reçoit le rendu en paramètre), `fields.js` (`DONUT_FIELDS`),
  `edit.js` (`DONUT_EDIT`, glisser dans l'éditeur).
