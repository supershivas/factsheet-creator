# Idées en attente

Idées évoquées avec le propriétaire, **pas encore développées**. Les retirer d'ici quand elles sont faites (et les décrire dans le fichier de `docs/architecture/` qui convient).

- **Carte : réordonner ses éléments** (étiquette, icône, titre, chiffre, texte, lien) : aujourd'hui l'ordre est fixe (`renderCard`, `card.js`). Piste : une liste « Éléments » dans les options de la carte, avec le moteur de glisser-déposer commun (`editor/dnd.js`), ordre stocké dans la carte (nouvelle clé, ancienne mise en page par défaut quand elle est absente, sans renommer de clé existante).
- **Revues restantes** (après l'import d'image, les dataviz et les tableaux, décembre 2026), dans l'ordre conseillé :
  1. **Texte** : éditeur riche, styles de paragraphe, listes, typographie automatique, fenêtre « Styles de paragraphe… »,
     césure ; phases écartées de `docs/plan-texte.md` (styles des graphiques).
  2. **Qualité d'impression** (restes de l'audit, `docs/plan-dette-technique.md`) : valeur minimale des teintes très claires
     (sous ~5 %), petits textes bleus en deux encres (repérage), bloc dataviz vide (`.viz-ph`) parti dans le PDF, contrôle en
     amont d'Acrobat (propriétaire).
  3. **Cartes et chiffres clés** (voir l'entrée ci-dessus).
  4. **Header** : logos, bibliothèque d'images, image de fond ; logo par défaut en PNG 800 px, une version SVG serait plus nette.
  5. **Mise en page** : sections, sous-sections, gabarits, espacement, glisser-déposer, poignées, dépassement, relus d'un œil
     de graphiste.
  6. **Stockage** : compresser les images importées (data URL dans chaque document, R8).
- **Outil de dessin vectoriel** (style Illustrator, sans viser sa parité) : le dessin est un SVG gardé dans le document comme
  une image (`cleanSvgSrc`), rouvrable dans l'éditeur ; l'export PDF trace déjà chemins, ellipses et polygones (`pdf/svg.js`).
  Trois étapes : (1) formes de base (rectangle, ellipse, ligne, polygone, étoile, flèche), sélection, transformations
  (déplacer, redimensionner, pivoter, ordre, grouper, aligner), fond et contour pris dans la palette du document ; (2) plume
  (Bézier) et sélection directe des points ; (3) Pathfinder (unir, soustraire, intersection, exclure) : opérations booléennes
  sur des courbes, à confier à une bibliothèque (paper.js, ~200 Ko, exact sur les courbes ; ou une bibliothèque de polygones,
  plus légère mais qui aplatit les courbes) : **nouvelle dépendance, à faire approuver**. À trancher d'abord : l'usage
  (pictos, flèches, schémas → l'étape 1 suffit ; vraies illustrations → Illustrator / Figma puis import SVG restent meilleurs).
- **Traits de liaison entre éléments** (plus libres que la carte « Accolade et liaison » des dataviz, liée à une seule dataviz
  et à sa colonne voisine, et que l'accolade de la liste à icônes) : relier visuellement deux colonnes par un trait ou une
  accolade. Piste d'interface :
  - **Calque de traits du document** (`doc.links`, nouvelle clé), dessiné en SVG réel au-dessus des pages après `measure()`,
    donc lisible par l'export PDF (`makeInk`) et hors du flux (ne change aucune hauteur).
  - **Ancré, pas posé** : chaque extrémité vise un élément, un côté et une position sur ce côté (`{ col, side, t }`), donc le
    trait suit quand la mise en page bouge. Il faut un **identifiant stable par colonne** (`col.id`, ajouté par `migrate`,
    comme `sub.id` / `sec.id`), les indices changeant à chaque déplacement. Élément supprimé : le trait part avec lui (ou passe
    en position libre), dans le même pas d'historique.
  - **Outil « Trait »** dans la barre de l'aperçu (et un raccourci déclaré dans `shortcut-list.js`) : au survol, points
    d'ancrage sur les bords des colonnes (milieux, coins, aimant sur le bord) ; glisser d'un point à un autre crée le trait ;
    Échap annule ; un clic sans glissement ne crée rien. Relâché dans le vide : extrémité libre (coordonnées de la page).
  - **Formes** reprises des traits de repère (`viz/leader.js`, mêmes clés) : droit, coudé, à angle droit, courbe ; extrémités
    `leaderEnd` (aucune, point, flèche) ; plus une forme **accolade** : une extrémité couvre un segment de bord (de `t1` à `t2`,
    ou plusieurs colonnes d'une même rangée) avec une queue vers l'autre élément. Couleur (clé du document, `COLOR_PROP`),
    épaisseur, pointillés.
  - **Sélection** : clic sur un trait = barre flottante de survol (forme, extrémités, couleur, supprimer ; via `fit()`) et
    carte « Trait » dans le panneau de droite (avec son « ? » dans `CARD_HELP`) ; poignées aux extrémités pour réancrer
    (glisser-déposer commun, `ctx.moved()`).
  - À terme, la carte « Accolade et liaison » des dataviz et l'accolade de la liste à icônes pourraient devenir des cas de ce
    calque (sans renommer leurs clés : migration dans `migrate`).
