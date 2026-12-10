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
| M3 | **Styles** : la fenêtre règle corps, interlignage et graisse ; pas d'espace avant / après ni de couleur par style (aujourd'hui bloc par bloc, dans le burger). « Chiffre clé (petit) » est historique (`#####`). |

## 2. Décisions à prendre (propriétaire), avant les sessions concernées

1. **Barre de texte** (Labo `barre`) : garder l'actuelle, la compacte, ou la **barre volante** au-dessus de la sélection ?
   La barre volante suppose l'édition dans la page (session T4).
2. **Panneau d'une colonne texte** (Labo `paneltexte`) : cartes à la suite, trois onglets, ou carte Texte à sous-onglets ?
3. **Listes** (Labo `listes`) : deux boutons, menu de repères, ou carte « Liste » ?
4. **Édition dans la page** : la veut-on (T4) ? C'est le chantier le plus lourd et le plus risqué de la revue.
5. **Collage riche** : garder gras, italique, souligné, listes, liens, et titres (convertis en Titre 1 / Titre 2) ; jamais
   couleurs, polices, tailles ni images. À confirmer.

## 3. Sessions

| # | Thème | Points | Modèle | Version prévue | Dépend de |
|---|-------|--------|--------|----------------|-----------|
| T1 | Fiabilité : langue, collage, PDF de tous les styles | F1, F2, F3, F4 | **Opus** | correctif (ou mineure si le collage riche est livré) | décision 5 |
| T2 | Un réglage = un endroit ; ménage du Labo texte | U1, U2, U3, F5 | **Sonnet** | correctif | décisions 1, 2, 3 |
| T3 | Rechercher et remplacer, listes | M1, M2 | **Sonnet** | mineure | décision 3 |
| T4 | Édition dans la page (si retenue) | U4 | **Opus** | mineure | décisions 1, 4 |
| T5 | Styles : espaces et couleur par style, style historique | M3 | **Sonnet** | mineure | — |

Pourquoi ces modèles (même règle que `docs/plan-ameliorations.md`) : **Opus** là où une erreur abîme le contenu ou
l'impression (collage, langue, PDF, édition en direct dans la page qui se redessine) ; **Sonnet** pour l'interface bien
cadrée par ce plan et par les variantes du Labo.

Ordre : T1 d'abord (aucune décision d'interface ne l'attend, hormis la 5). Puis passage au Labo pour les décisions 1 à 4,
puis T2 → T3 → T5, et T4 seulement si elle est retenue (après T2, qui fixe la barre).

Chaque prompt ci-dessous se colle tel quel dans une nouvelle session sur `supershivas/factsheet-creator`.

---

### T1 — Fiabilité du texte (Opus)

```
Lis CLAUDE.md, docs/plan-revue-texte.md (constats F1 à F4, session T1), docs/architecture/texte.md et docs/architecture/pdf.md.

1. F1 : la césure d'un bloc (carte « Paragraphe », blockStyle de textstyles.js) suit la langue du document
   (doc.locale, comme render.js), jamais « fr » en dur ; vérifie les autres lang en dur (grep).
2. F2 : le champ de saisie riche (richEditor) et les champs multilignes portent le lang du document, pour que le correcteur
   du navigateur suive la langue du document.
3. F3 : collage riche dans richEditor. Lire text/html du presse-papiers (Word, Google Docs, pages web) dans un DOMParser,
   sans jamais insérer ce HTML : ne garder que paragraphes, retours à la ligne, gras, italique, souligné, exposant / indice,
   listes à puces et numérotées, liens http/https/mailto (comme insertLink), titres h1 / h2 → Titre 1 / Titre 2 ; tout le
   reste ignoré (styles, classes, couleurs, polices, images, balises mso). Réutiliser l'approche de table/paste.js (fonctions
   pures, DOMParser passé en paramètre). Selon le niveau du champ (fmt : full / inline / basic / plain), ne garder que ce
   qu'il sait rendre ; repli text/plain. Les champs 'plain' restent en texte brut.
4. F4 : document de test qui contient chaque style de PSTYLES et chaque accolade en ligne (gras, italique, souligné,
   exposant, couleur, surlignage, barré, capitales, petites capitales, lien, note), en Sans et en Serif, avec interlettrage
   et césure ; test PDF qui vérifie polices incorporées, italique réel, liens, et que le texte extrait est complet.
   Corriger ce qui sort faux dans le PDF.
Tests Playwright pour 1 à 3 (collage : fixtures HTML de Word et de Google Docs, et une page avec script / image / style).
Mets à jour docs/architecture/texte.md et CLAUDE.md (règle du collage). npm run check && npm test avant de pousser.
Version : correctif, mineure si le collage riche est livré.
```

### T2 — Un réglage = un endroit (Sonnet)

```
Lis CLAUDE.md, docs/plan-revue-texte.md (constats U1, U2, U3, F5, décisions 1 à 3 telles que le propriétaire les a
tranchées, session T2) et docs/architecture/interface.md (Labo, panneaux).

1. Appliquer les variantes retenues au Labo pour la barre de texte (sujet `barre`) et le panneau d'une colonne texte
   (sujet `paneltexte`), sauf la barre volante (session T4).
2. U1 : interlignage et interlettrage d'un bloc à un seul endroit (mêmes clés adv.lh / adv.ls, aucune migration) ; corriger
   les textes d'aide qui renvoient ailleurs.
3. U2 : césure : la carte « Paragraphe » dit si la césure de tout le document est déjà active (menu Texte) ; un seul libellé.
4. F5 : couleur des filets du bloc (clé de la palette, nom reconnu par COLOR_PROP, passe par remapColors) ; bleu par défaut,
   rien ne change pour les fichiers existants.
5. U3 / D7 : dans labo.js, marquer « retenue » les variantes adoptées et retirer les sujets du groupe Texte entièrement
   adoptés (labo-text.js, labo-textpanel.js) ; garder ceux qui restent à trancher.
Aides « ? » (CARD_HELP) à jour pour toute carte changée ; traductions EN dans i18n.js. Pas d'élargissement de panneau
(captures). npm run check && npm test. Version : correctif.
```

### T3 — Rechercher et remplacer, listes (Sonnet)

```
Lis CLAUDE.md, docs/plan-revue-texte.md (M1, M2, décision 3, session T3) et docs/architecture/texte.md.

1. M1 : « Rechercher et remplacer » (menu Édition, Cmd/Ctrl + F déclaré dans shortcut-list.js ; Cmd/Ctrl + H ou Alt
   selon ce que le navigateur laisse passer). Cherche dans tous les textes du document : colonnes texte, cartes, chiffres
   clés, cellules de tableau, titres / sources / libellés des dataviz, header, textes libres, notes. Liste des résultats
   avec leur endroit (clic = sélectionne l'élément et le montre), casse et mot entier, remplacer un / tout. Le remplacement
   ne casse jamais le balisage (accolades {…|…}, préfixes # et @) : ne remplacer que dans le texte visible ; « Tout
   remplacer » = un seul pas d'historique (ctx.changed). Rien en lecture seule (isReadOnly).
2. M2 : listes selon la variante retenue au Labo (sujet `listes`) : repère, numéro de départ, retrait ; nouvelles clés sans
   renommer d'existante, repère en vrai élément (jamais de pseudo-élément), lisible par le PDF.
Tests Playwright (recherche dans chaque type, remplacement qui préserve le balisage, annulation en un pas, PDF des listes).
docs/architecture/texte.md, CARD_HELP, i18n. npm run check && npm test. Version : mineure.
```

### T4 — Édition dans la page (Opus, si retenue)

```
Lis CLAUDE.md, docs/plan-revue-texte.md (U4, décisions 1 et 4, session T4), docs/architecture/texte.md,
docs/architecture/document.md (interactions) et le sujet `barre` du Labo (variante « Barre volante »).

Objectif : double-clic sur un texte de l'aperçu = saisie à cet endroit, dans la page, avec la barre volante au-dessus de la
sélection. Contraintes : le rendu de l'aperçu se refait à chaque changement (draw) — la saisie ne doit perdre ni le focus
ni le curseur (ne pas redessiner le bloc en cours d'édition, ou le restaurer) ; même aller-retour mkToHtml / htmlToMk que
richEditor ; Échap ou clic ailleurs = fin de saisie ; le panneau reste synchronisé ; zoom de l'aperçu pris en compte ;
éléments flottants par fit() ; jamais en lecture seule ; rien ne change la taille de #stage ; un pas d'historique par
saisie continue. Commencer par un prototype limité aux colonnes texte ; étendre aux cartes et chiffres clés seulement s'il
tient. Tests : saisie, focus gardé pendant le rendu, annulation, isolation de deux documents.
npm run check && npm test. Version : mineure.
```

### T5 — Styles (Sonnet)

```
Lis CLAUDE.md, docs/plan-texte.md, docs/plan-revue-texte.md (M3, session T5).

1. Fenêtre « Styles de paragraphe… » : espace avant / après par style (grille de 3 px) et couleur par style (clé de la
   palette, remapColors), dans doc.textSet.styles (textSetOf, sans renommer de clé) ; un réglage du bloc (burger) garde la
   priorité ; le header n'est jamais touché ; export PDF vérifié.
2. « Chiffre clé (petit) » : masqué de la galerie s'il n'est pas utilisé dans le document, toujours lu (`#####`).
3. Relire les avertissements de la factsheet par défaut (defaultDoc) : aucun débordement.
Tests (textset.spec.js), i18n. npm run check && npm test. Version : mineure.
```

## 4. Risques

| Risque | Parade |
|--------|--------|
| Collage riche qui insère du HTML étranger (script, pixel espion) | Jamais d'insertion du HTML : lecture par DOMParser, reconstruction en balisage du document ; fixtures malveillantes dans les tests. |
| Captures de référence qui bougent | Aucun changement de rendu des documents existants (F1 ne touche que les blocs à césure d'un document non français ; F5 garde le bleu par défaut). |
| Édition dans la page qui perd le curseur au rendu | Prototype limité d'abord (T4), abandon possible sans rien livrer. |
| Remplacement qui casse une accolade ou un préfixe | Remplacer seulement dans le texte visible ; test dédié. |
