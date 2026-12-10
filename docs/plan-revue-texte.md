# Plan — revue du texte (décembre 2026, v1.16.0)

Première des revues restantes (`docs/idees.md`), après l'import d'image, les dataviz et les tableaux. Objectif : que le
texte, cœur de la fiche, soit **fiable** (ce qu'on voit = ce qui s'imprime, dans la bonne langue), **simple à régler** (un
réglage = un endroit) et **rapide à saisir** (collage depuis Word, recherche, édition au plus près de la page).

Le plan du menu Texte (`docs/plan-texte.md`, phases 1 à 4 faites) reste valable ; cette revue porte sur le reste.

## 1. Constats (relevés dans le code)

### Fiabilité

| # | Constat | Où |
|---|---------|-----|
| F1 | **Césure d'un bloc toujours en français** : la carte « Paragraphe » pose `lang="fr"` sur le bloc, alors que la page suit la langue des nombres (`doc.locale`). Un document anglais coupe ses mots à la française. | `blockStyle`, `textstyles.js` ; `render.js` (`page.lang`) |
| F2 | **Correcteur d'orthographe dans la langue du navigateur**, pas celle du document : le champ de saisie n'a pas de `lang`. | `richEditor` (`fields/rich.js`), `multiline` (`fields/base.js`) |
| F3 | **Collage en texte brut seulement** : coller depuis Word, Google Docs ou une page web perd gras, italique, listes, liens et paragraphes de titre. Le tableau, lui, lit le HTML du presse-papiers sans risque (`table/paste.js`). | `richEditor`, écouteur `paste` |
| F4 | **Export PDF non vérifié pour tous les styles** : l'interlettrage, l'italique sans-serif et les petites capitales sont notés « non vérifiés avec les nouveaux styles » ; aucun test ne compare un document qui contient **chaque** style et **chaque** mise en forme en ligne. | `docs/architecture/texte.md`, `pdf/text.js` |
| F5 | Filets au-dessus / en dessous d'un bloc **toujours bleus** (`--c-blue`), sans choix de couleur ni d'épaisseur. | `blockStyle` |

### Un réglage = un endroit

Les réglages du texte sont répartis sur **sept** endroits : menu Texte, fenêtre « Styles de paragraphe… », carte Document
(taille du texte, interlignage, typographie française, ordinaux, texte ajusté), carte « Police et taille », carte
« Paragraphe », burger de la barre de texte (options avancées), carte « Disposition » (alignement, dont justifié).

| # | Constat |
|---|---------|
| U1 | **Interlignage et interlettrage du bloc réglables à deux endroits** (carte « Police et taille » et burger, mêmes clés `adv.lh` / `adv.ls`), et la carte « Paragraphe » dit qu'ils sont dans le burger. |
| U2 | **Césure à trois endroits** : menu Texte (tout le document), fenêtre des styles, carte « Paragraphe » (un bloc). Le lien entre les deux niveaux n'est pas expliqué. |
| U3 | **Le Labo a déjà des variantes non tranchées** pour le texte (groupe « Texte » de `labo.js`) : `barre` (actuelle / compacte / **barre volante** dans la page), `paneltexte` (cartes à la suite / trois onglets / carte Texte à sous-onglets), `listes` (deux boutons / menu de repères / carte « Liste »), `pistes` (paragraphe, caractères, document). Les sujets dont la variante a été adoptée sont à retirer (D7 de l'audit). |
| U4 | **Saisie seulement dans le panneau** : un double-clic sur un texte de l'aperçu met le curseur dans le champ du panneau ; on ne voit pas la mise en page en tapant sauf à regarder à côté. |

### Ce qui manque

| # | Manque |
|---|--------|
| M1 | **Rechercher et remplacer** dans tout le document (textes, cartes, chiffres clés, tableaux, titres et sources des dataviz, header). |
| M2 | **Listes** : pas de choix du repère (disque, tiret, 1. 1) a.), du numéro de départ, du retrait (sujet `listes` du Labo). |
| M3 | **Styles de paragraphe dans les options du document** : la fenêtre « Styles de paragraphe… » (menu Texte) règle corps, interlignage et graisse, tous les styles d'un coup ; ni couleur, ni police, ni interlettrage, ni espace avant / après par style (aujourd'hui bloc par bloc, dans le burger). Les projets dataviz, eux, listent leurs styles dans leur accueil (`vizhome.js` : une ligne par style, pastille de couleur, survol qui repère les textes dans l'aperçu). « Chiffre clé (petit) » est historique (`#####`). |
| M4 | **Mise en forme d'une sélection** : sur un ou plusieurs mots d'un bloc, on peut changer la couleur et le surlignage (`{c:}`, `{h:}`), pas la taille, la graisse, la police ni l'interlettrage. |

## 2. Décisions

### Prises le 2026-12-10

1. **Styles de paragraphe** : une **carte « Styles de paragraphe »** dans les options du document (panneau de droite, comme
   l'accueil d'un projet dataviz mais en carte) : la liste des styles, chacun s'édite dans une **modale**. Elle **remplace**
   la fenêtre « Styles de paragraphe… » : le menu Texte ouvre cette carte.
2. **Mise en forme d'une sélection** : taille, graisse, police (Sans / Serif) et interlettrage, en plus de la couleur et du
   surlignage existants.
3. **Saisie** : dans le panneau d'abord ; l'écriture dans la page reste une session à part (T6), lancée plus tard après un
   prototype.
4. **Collage** : structure seule (gras, italique, souligné, exposant / indice, listes, liens, titres → Titre 1 / Titre 2) ;
   jamais couleurs, polices, tailles ni images.

### À trancher au Labo (avant T4 et T5)

Le Labo montre une variante à la fois ; « A » est l'actuelle.

| # | Sujet | Lien | Question |
|---|-------|------|----------|
| L1 | Barre de texte | https://supershivas.github.io/factsheet-creator/labo.html#barre-A | Actuelle, compacte, ou barre volante (cette dernière attend T6) ? |
| L2 | Panneau d'une colonne texte | https://supershivas.github.io/factsheet-creator/labo.html#paneltexte-A | Cartes à la suite, trois onglets, carte Texte à sous-onglets ? |
| L3 | Listes | https://supershivas.github.io/factsheet-creator/labo.html#listes-A | Deux boutons, menu de repères, carte « Liste » ? |
| L4 | Options avancées | https://supershivas.github.io/factsheet-creator/labo.html#avance-A | Burger sur le bloc, dans la carte, ou dans la barre (actuel) ? |
| L5 | Police et taille | https://supershivas.github.io/factsheet-creator/labo.html#police-A | Deux listes (actuel), barre au-dessus de la page, aperçu et échelle ? |
| — | Pistes (pour mémoire) | https://supershivas.github.io/factsheet-creator/labo.html#pistes-A | Paragraphe, caractères, document : ce qui reste à retenir. |

## 3. Sessions

| # | Thème | Points | Modèle | Version prévue | Dépend de |
|---|-------|--------|--------|----------------|-----------|
| T1 | Fiabilité : langue, collage, PDF de tous les styles | F1, F2, F3, F4 | **Opus** | mineure (collage riche) — **faite en 1.18.0** | — |
| T2 | Carte « Styles de paragraphe » et modale par style | M3 | **Opus** | mineure — **faite en 1.19.0** | — |
| T3 | Mise en forme d'une sélection : taille, graisse, police, interlettrage | M4 | **Opus** | mineure | — |
| T4 | Un réglage = un endroit ; ménage du Labo texte ; couleur des filets | U1, U2, U3, F5 | **Sonnet** | correctif | L1, L2, L4, L5 |
| T5 | Rechercher et remplacer, listes | M1, M2 | **Sonnet** | mineure | L3 |
| T6 | Écrire dans la page (plus tard, prototype d'abord) | U4 | **Opus** | mineure | L1 |

Pourquoi ces modèles (même règle que `docs/plan-ameliorations.md`) : **Opus** là où une erreur abîme le contenu ou
l'impression (collage, langue, PDF ; modèle `doc.textSet` lu par tous les rendus ; nouvelle accolade en ligne lue par la
saisie, le rendu, la mesure et le PDF ; édition dans une page qui se redessine) ; **Sonnet** pour l'interface bien cadrée
par ce plan et par les variantes du Labo.

Ordre : T1 → T2 → T3 (aucune décision du Labo ne les attend), puis T4 et T5 une fois le Labo tranché, T6 plus tard.

Chaque prompt ci-dessous se colle tel quel dans une nouvelle session sur `supershivas/factsheet-creator`.

---

### T1 — Fiabilité du texte (Opus) — faite en 1.18.0

Bilan : F1 et F2 corrigés (`docLang`, `fieldLang`) ; F3 livré (`src/fields/paste.js`) ; F4 : PDF identique à l'écran pour tous les styles, rien à corriger dans l'export, gardé par `tests/textpdf.spec.js`. F5 (couleur des filets) reste en T4.

```
Lis CLAUDE.md, docs/plan-revue-texte.md (constats F1 à F4, décision 4, session T1), docs/architecture/texte.md et
docs/architecture/pdf.md.

1. F1 : la césure d'un bloc (carte « Paragraphe », blockStyle de textstyles.js) suit la langue du document
   (doc.locale, comme render.js), jamais « fr » en dur ; vérifie les autres lang en dur (grep).
2. F2 : le champ de saisie riche (richEditor) et les champs multilignes portent le lang du document, pour que le correcteur
   du navigateur suive la langue du document.
3. F3 : collage riche dans richEditor (décision 4). Lire text/html du presse-papiers (Word, Google Docs, pages web) dans un
   DOMParser, sans jamais insérer ce HTML : ne garder que paragraphes, retours à la ligne, gras, italique, souligné,
   exposant / indice, listes à puces et numérotées, liens http/https/mailto (comme insertLink), titres h1 / h2 → Titre 1 /
   Titre 2 ; tout le reste ignoré (styles, classes, couleurs, polices, tailles, images, balises mso). Réutiliser l'approche
   de table/paste.js (fonctions pures, DOMParser passé en paramètre). Selon le niveau du champ (fmt : full / inline / basic),
   ne garder que ce qu'il sait rendre ; repli text/plain ; les champs 'plain' restent en texte brut.
4. F4 : document de test qui contient chaque style de PSTYLES et chaque accolade en ligne (gras, italique, souligné,
   exposant, couleur, surlignage, barré, capitales, petites capitales, lien, note), en Sans et en Serif, avec interlettrage
   et césure ; test PDF qui vérifie polices incorporées, italique réel, liens, et que le texte extrait est complet.
   Corriger ce qui sort faux dans le PDF.
Tests Playwright pour 1 à 3 (collage : fixtures HTML de Word et de Google Docs, et une page avec script / image / style).
Mets à jour docs/architecture/texte.md et CLAUDE.md (règle du collage). npm run check && npm test avant de pousser.
Version mineure.
```

### T2 — Carte « Styles de paragraphe » (Opus) — faite en 1.19.0

```
Lis CLAUDE.md, docs/plan-texte.md, docs/plan-revue-texte.md (M3, décision 1, session T2), docs/architecture/texte.md,
src/editor/textstyles-ui.js (fenêtre actuelle) et l'accueil d'un projet dataviz (src/vizhome.js : liste des styles,
survol qui repère les textes dans l'aperçu) comme modèle.

1. Carte « Styles de paragraphe » dans les options du document (props/document.js) : en tête, taille de tous les textes,
   crans d'interlignage, césure partout, « Appliquer aux » (textSet.skip) et « Ajuster pour tenir » (editor/fit.js) ; puis
   une ligne par style groupée comme PSTYLES (nom écrit dans sa typographie, corps / interlignage, nombre d'usages, point si
   modifié, survol = textes repérés dans l'aperçu). Le header n'y figure jamais. Aide « ? » dans CARD_HELP.
2. Clic sur un style = modale d'édition de ce style (js/dialog.js ou même aspect) qui laisse la page visible : corps,
   interlignage, graisse (STYLE_WEIGHTS), couleur (clé de la palette, remapColors / COLOR_PROP), police (Sans / Serif),
   interlettrage, espace avant / après (grille de 3 px) ; aperçu en direct par ctx.previewAs (brouillon, le document ne
   change pas), recto et verso tiennent-ils (comme la fenêtre actuelle), « Revenir au gabarit », Appliquer = une étape
   d'historique, Échap / Annuler = rien ne change ; signal sous 8 pt / 6 pt.
3. Modèle : nouvelles clés dans doc.textSet.styles (textSetOf, migrate), sans renommer d'existante ; un réglage du bloc
   (burger, carte « Police et taille ») garde la priorité ; cssVars / rc.type / typeIn(env) lisent les nouvelles valeurs ;
   à réglages par défaut, rendu identique (captures de référence inchangées). PDF vérifié (couleur par makeInk).
4. La fenêtre « Styles de paragraphe… » est retirée : le menu Texte ouvre la carte (panneau Document, carte dépliée).
   « Chiffre clé (petit) » : masqué de la liste s'il n'est pas utilisé, toujours lu (`#####`).
5. Relire les avertissements de la factsheet par défaut (defaultDoc) : aucun débordement.
Tests (textset.spec.js et nouveaux : modale, annulation, historique, PDF de la couleur d'un style, isolation), i18n.
docs/architecture/texte.md, docs/plan-texte.md, CLAUDE.md. npm run check && npm test. Version mineure.
```

### T3 — Mise en forme d'une sélection (Opus)

```
Lis CLAUDE.md (« Nouvelle accolade de mise en forme en ligne »), docs/plan-revue-texte.md (M4, décision 2, session T3),
docs/architecture/texte.md, src/viz/inline.js et src/fields/rich.js.

Objectif : sélectionner un ou plusieurs mots d'un bloc de texte (champ du panneau) et changer leur taille, graisse, police
(Sans / Serif) et interlettrage, comme la couleur aujourd'hui.
1. Une seule nouvelle accolade de style de caractère qui porte ces réglages ensemble (ex. {x:s=12;w=600;f=serif;ls=50|texte}
   — choisis une forme lisible et extensible ; refuse toute valeur hors bornes à la lecture), par inlineMk, stripInline,
   htmlToMk / fmtStyle, wrapInline ; imbrication avec les accolades existantes (couleur, lien…) testée.
2. Rendu : la taille suit l'échelle du document (calc(… * var(--t-scale))) ; l'interligne du paragraphe ne casse pas ;
   la graisse se limite aux fichiers de police présents (STYLE_WEIGHTS) ; PDF : polices et graisses incorporées, taille et
   interlettrage exacts (test PDF).
3. Barre de texte : contrôles Taille, Graisse, Police, Interlettrage à côté de la couleur, pour les niveaux 'full' et
   'inline' seulement (pas 'basic' / 'plain' : les textes dessinés en SVG ne savent pas les rendre) ; état de la sélection
   affiché ; « Effacer la mise en forme » retire aussi cette accolade.
4. Copier-coller de structure (clip.js) et Rechercher (plus tard) : le texte visible reste lisible (stripInline).
Tests Playwright (saisie, aller-retour du balisage, rendu, PDF, échelle du document). i18n, CARD_HELP si une carte change.
docs/architecture/texte.md, CLAUDE.md. npm run check && npm test. Version mineure.
```

### T4 — Un réglage = un endroit (Sonnet)

```
Lis CLAUDE.md, docs/plan-revue-texte.md (U1, U2, U3, F5, décisions du Labo L1, L2, L4, L5 telles que le propriétaire les a
tranchées, session T4) et docs/architecture/interface.md (Labo, panneaux).

1. Appliquer les variantes retenues au Labo (barre de texte sauf la barre volante, panneau d'une colonne texte, options
   avancées, police et taille).
2. U1 : interlignage et interlettrage d'un bloc à un seul endroit (mêmes clés adv.lh / adv.ls, aucune migration) ; corriger
   les textes d'aide qui renvoient ailleurs.
3. U2 : césure : la carte « Paragraphe » dit si la césure de tout le document est déjà active ; un seul libellé.
4. F5 : couleur des filets du bloc (clé de la palette, nom reconnu par COLOR_PROP, remapColors) ; bleu par défaut.
5. U3 / D7 : dans labo.js, marquer « retenue » les variantes adoptées et retirer les sujets du groupe Texte entièrement
   adoptés ; garder ceux qui restent à trancher.
Aides « ? » à jour, traductions EN. Pas d'élargissement de panneau (captures). npm run check && npm test. Version : correctif.
```

### T5 — Rechercher et remplacer, listes (Sonnet)

```
Lis CLAUDE.md, docs/plan-revue-texte.md (M1, M2, décision du Labo L3, session T5) et docs/architecture/texte.md.

1. M1 : « Rechercher et remplacer » (menu Édition, Cmd/Ctrl + F déclaré dans shortcut-list.js). Cherche dans tous les
   textes du document : colonnes texte, cartes, chiffres clés, cellules de tableau, titres / sources / libellés des dataviz,
   header, textes libres, notes. Liste des résultats avec leur endroit (clic = sélectionne l'élément et le montre), casse et
   mot entier, remplacer un / tout. Ne remplacer que dans le texte visible (jamais dans les accolades {…|…} ni les préfixes
   # et @) ; « Tout remplacer » = un pas d'historique ; rien en lecture seule (isReadOnly).
2. M2 : listes selon la variante retenue (repère, numéro de départ, retrait) ; nouvelles clés, repère en vrai élément,
   lisible par le PDF.
Tests Playwright, docs/architecture/texte.md, CARD_HELP, i18n. npm run check && npm test. Version mineure.
```

### T6 — Écrire dans la page (Opus, plus tard)

```
Lis CLAUDE.md, docs/plan-revue-texte.md (U4, session T6), docs/architecture/texte.md, docs/architecture/document.md
(interactions) et le sujet `barre` du Labo (variante « Barre volante »).

Prototype d'abord, limité aux colonnes texte : double-clic sur un texte de l'aperçu = saisie à cet endroit, barre volante
au-dessus de la sélection (mêmes contrôles que la barre du panneau, dont ceux de T3). Le rendu de l'aperçu se refait à
chaque changement : la saisie ne doit perdre ni le focus ni le curseur ; même aller-retour mkToHtml / htmlToMk ; Échap ou
clic ailleurs = fin ; panneau synchronisé ; zoom pris en compte ; flottants par fit() ; jamais en lecture seule ; rien ne
change la taille de #stage ; un pas d'historique par saisie continue. Ne livrer que si le prototype tient ; étendre aux
cartes et chiffres clés ensuite. npm run check && npm test. Version mineure.
```

## 4. Risques

| Risque | Parade |
|--------|--------|
| Collage riche qui insère du HTML étranger (script, pixel espion) | Jamais d'insertion du HTML : lecture par DOMParser, reconstruction en balisage du document ; fixtures malveillantes dans les tests. |
| Captures de référence qui bougent | Aucun changement de rendu des documents existants (F1 ne touche que les blocs à césure d'un document non français ; F5 garde le bleu par défaut). |
| Édition dans la page qui perd le curseur au rendu | Prototype limité d’abord (T6), abandon possible sans rien livrer. |
| Remplacement qui casse une accolade ou un préfixe | Remplacer seulement dans le texte visible ; test dédié. |
| Nouvelle accolade (T3) mal lue par un ancien chemin (mesure, arbre, copier-coller, PDF) | Une seule accolade, déclarée partout où CLAUDE.md l'exige ; test d'aller-retour et test PDF. |
| Styles plus riches (T2) qui changent les documents existants | Nouvelles clés absentes = gabarit ; captures de référence inchangées. |
