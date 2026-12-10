# Plan — traits de liaison et accolades du document

Besoin (propriétaire, 2026-12-10) : relier visuellement des éléments de la page par des traits ou des accolades, plus
librement que la carte « Accolade et liaison » des dataviz (liée à une dataviz et à sa colonne voisine) et que l'accolade de
la liste à icônes. Les traits doivent être **versatiles** : s'accrocher aux colonnes comme aux éléments qu'elles contiennent,
**suivre** quand la mise en page bouge, et se **replacer à la poignée** quand on change un élément de place ou de taille. Un
trait peut relier deux sections de la même page ; jamais le recto au verso.

## Décisions

- **Calque de traits par page**, dessiné en SVG réel au-dessus de la page après `measure()` : hors du flux (ne change aucune
  hauteur, ni la taille de `#stage`), lisible par l'export PDF (couleurs par `makeInk`), présent dans l'aperçu 3D (`doc.css`).
- **Modèle** : `doc.links` (nouvelle clé, absente = aucun trait), une liste de traits
  `{ id, page, a, b, shape, ends, color, width, dash, bend }`. Une extrémité (`a`, `b`) est :
  - `{ col, part, side, t, dx, dy }` : `col` = identifiant stable de la colonne ; `part` (facultatif) = élément interne
    (voir « Cibles ») ; `side` = `top` / `right` / `bottom` / `left` ; `t` = position sur ce côté (0–1) ; `dx`, `dy` =
    décalage en px, posé par la poignée ;
  - ou `{ x, y }` : point libre, en px de la page.
- **Identifiant stable par colonne** (`col.id`, `uid('col')`) : ajouté par `migrate`, comme `sec.id` / `sub.id` ; les indices
  changent à chaque déplacement. Dupliquer ou coller une colonne lui donne un nouvel identifiant (`adoptClip`).
- **Résolution d'une extrémité**, à chaque rendu : l'élément interne s'il existe encore, sinon la colonne, sinon la dernière
  position connue (`last`, gardée dans le trait) : le trait est alors **détaché**, signalé dans l'aperçu (extrémité en
  orange, comme un dépassement) et dans les avertissements, jamais supprimé en silence. Une colonne partie sur l'autre page
  détache aussi le trait.
- **Formes** : celles des traits de repère (`viz/leader.js`, mêmes clés et mêmes libellés) : `straight`, `elbow`, `square`
  (à angle droit), `curve` ; bouts `leaderEnd` (`none`, `dot`, `arrow`) réglés par extrémité ; plus `bracket` (accolade : une
  extrémité couvre un segment de bord, `t1`–`t2`, ou plusieurs éléments alignés, avec une queue vers l'autre extrémité).
  Couleur : clé de la palette du document (nom reconnu par `COLOR_PROP`) ; épaisseur ; pointillés.
- **Gestes** (règles du glisser-déposer : un clic n'est jamais un glissement, Échap annule, retour en direct) :
  - **outil « Trait »** dans la barre de l'aperçu, raccourci déclaré dans `shortcut-list.js` : au survol, points d'accroche
    sur les bords de l'élément visé (milieux, coins, aimant le long du bord) ; on glisse d'un élément à l'autre ; relâché dans
    le vide = point libre ;
  - **poignées** du trait sélectionné : une à chaque extrémité (glisser sur un autre élément = raccrocher ; glisser près de
    son élément = décaler, `dx` / `dy` ; Alt = décalage libre sans aimant) ; une au milieu pour le coude et la courbe
    (`bend`) ; deux sur l'accolade pour son étendue. Poignées `div` vides de `editor/handles.js`, hors export.
  - Toute création, modification ou suppression est un pas d'historique (`ctx.changed()` / `ctx.moved()`) ; supprimer un
    élément ne supprime pas ses traits : ils se détachent (le propriétaire décide).
- **Sélection** : clic sur un trait = barre flottante (forme, bouts, couleur, épaisseur, supprimer ; par `fit()`) et carte
  « Trait » dans le panneau de droite (entrée dans `CARD_HELP`). Suppr efface le trait sélectionné.
- **Lecture seule** : outil et poignées absents (`isReadOnly()`).

## Cibles (éléments internes)

Chaque cible porte un repère dans le rendu (`data-anchor="<chemin>"`, posé hors éditeur aussi), jamais un calcul propre au
calque. Chemins prévus :

| Type de colonne | Cibles | Chemin |
|-----------------|--------|--------|
| Toutes | la colonne | (aucun `part`) |
| Cartes | une carte | `card:<i>` |
| Chiffres clés | un chiffre (principal ou en plus) | `fig:<i>` |
| Tableau | une ligne, une cellule | `row:<r>`, `cell:<r>:<c>` |
| Dataviz | un élément dessiné (barre, segment, ligne de la liste) | le chemin de `data-text` existant (`rows.<i>`…) |
| Texte | un paragraphe | `p:<i>` |
| Image | l'image (cadre visible) | `img` |

Un index (`<i>`) peut changer si l'on réordonne les éléments internes : la poignée permet alors de raccrocher, et un élément
disparu détache le trait (pas de perte).

## Phases

1. **Socle** : `col.id` et migration, `doc.links`, calque SVG par page, résolution sur les colonnes, formes droit / coudé /
   angle droit / courbe, bouts, couleur, épaisseur, pointillés ; outil « Trait », sélection, barre flottante, carte « Trait »,
   poignées d'extrémité (raccrocher, décaler) ; historique ; export PDF et aperçu 3D ; copier-coller et duplication
   (`adoptClip`) ; export d'un élément dans un cadre (traits dont les deux bouts sont dans l'élément). Tests : rendu,
   migration, PDF (`makeInk`), isolation de deux documents, lecture seule, `help.spec.js`.
2. **Cibles internes** : repères `data-anchor` de la table ci-dessus, aimant sur la cible survolée, état détaché et
   avertissement, points libres.
3. **Accolade et réglages fins** : forme `bracket` (étendue sur un bord ou plusieurs éléments), poignée du milieu (`bend`),
   texte posé sur un trait si le besoin se confirme.
4. **À décider plus tard** : faire de la carte « Accolade et liaison » des dataviz et de l'accolade de la liste à icônes des
   cas de ce calque (sans renommer leurs clés : migration dans `migrate`).

Version : la phase 1 est une nouvelle fonctionnalité visible (version mineure) ; chaque phase suivante aussi.
