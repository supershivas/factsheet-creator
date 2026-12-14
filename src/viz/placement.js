/* Placement et tri communs (lot 4 de l'audit des options) :
   - position horizontale d'une forme plus étroite que la dataviz (`ringX`, −100 = à gauche, 0 = centrée, 100 = à droite, en part de la
     course possible ; même clé et même sens que l'anneau), réglée par un champ et, dans l'aperçu, par une poignée au centre de la forme ;
   - action « Plus grand en premier » des types dont les lignes sont rangées (barres, pictogrammes, gaufre) ;
   - ordre des données des types hiérarchiques (`hierOrder` : par valeur, ou tel que saisi ; voir buildHier). */
import { s, SW } from './svg.js';

const ORANGE = '#F28C28';

/** Champ « Position horizontale » (carte Structure, sous-section Position) ; `def` = position d'origine du type */
export const shapeXField = (label, def = 0, when = null, why = null) => ({
  k: 'ringX',
  g: 'struct',
  t: 'number',
  label,
  min: -100,
  max: 100,
  def,
  ...(when ? { when, why } : {}),
});
/** Décalage (px) d'une forme dont la course de part et d'autre du centre est `span` px */
export const shiftOf = (o, span, def = 0) => Math.max(-1, Math.min(1, (o.ringX ?? def) / 100)) * Math.max(0, span);

/** Poignée de l'éditeur au centre de la forme (`data-hit="move:0"`), à tirer horizontalement ; jamais exportée */
export function moveGrip(env, cx, cy, span) {
  if (!env || !env.ui || !(span > 0.5)) return null;
  return s(
    'g',
    { 'data-hit': 'move:0', class: 'move-grip', style: { cursor: 'ew-resize' } },
    s('circle', { cx, cy, r: 10, fill: '#FFFFFF', stroke: ORANGE, 'stroke-width': 1.5 }),
    s('path', {
      d: `M${cx - 6},${cy}h12M${cx - 3},${cy - 3}l-3,3l3,3M${cx + 3},${cy - 3}l3,3l-3,3`,
      fill: 'none',
      stroke: ORANGE,
      'stroke-width': 1.5,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }),
  );
}
/** Geste de la poignée : `meta` = { cx (centre actuel), c0 (centre à 0), span } */
export function moveDrag(o, meta, api, pt0) {
  if (!meta || !(meta.span > 0)) return null;
  const x0 = meta.cx;
  return {
    move(pt) {
      const v = Math.round(((x0 + pt.x - pt0.x - meta.c0) / meta.span) * 100);
      o.ringX = Math.max(-100, Math.min(100, v));
      api.redraw();
    },
  };
}

/** Action « Plus grand en premier » : trie la liste `key` par valeur décroissante (ordre gardé entre égaux) ; `valueOf(ligne)` */
export const biggestFirst = (valueOf, key = 'rows') => ({
  label: 'Plus grand en premier',
  icon: 'sort-descending',
  title: 'Range les lignes de la plus grande à la plus petite valeur (total des colonnes de données)',
  run(o) {
    const a = o[key] || [];
    o[key] = a
      .map((r, i) => [r, i])
      .sort((p, q) => valueOf(q[0]) - valueOf(p[0]) || p[1] - q[1])
      .map(([r]) => r);
  },
});
/** valeur d'une ligne : `value`, ou total des colonnes (`v`) */
export const rowValue = (r) => (Array.isArray(r.v) ? r.v.reduce((a, x) => a + (+x || 0), 0) : +r.value || 0);

/** Ordre des parts des types hiérarchiques (sunburst, treemap, bulles) */
export const HIER_ORDER_FIELD = {
  k: 'hierOrder',
  g: 'struct',
  t: 'select',
  label: 'Ordre des parts',
  options: { value: 'Par valeur (plus grande d’abord)', data: 'Ordre des données' },
  def: 'value',
};

/* ----- Étiquette déplacée à la main (nuage de points, noms au bout des courbes) -----
   Décalage gardé sur l'élément (`lab = { dx, dy }`, px, comme les libellés reportés des barres empilées) ; une étiquette déplacée
   est reliée à son point par un trait (vrai `<path>`, lisible par l'export PDF). Dans l'éditeur, l'étiquette porte `data-hit="lab:<i>"`. */
export const labOf = (it) => {
  const l = (it && it.lab) || {};
  return { dx: +l.dx || 0, dy: +l.dy || 0 };
};
/** Trait de l'élément (cercle de centre P, rayon r) au bord de l'étiquette (E) ; rien si l'étiquette n'a pas bougé ou touche le point */
export function labLeader(P, r, E, moved) {
  if (!moved) return null;
  const vx = E.x - P.x,
    vy = E.y - P.y,
    d = Math.hypot(vx, vy);
  if (d < r + 6) return null;
  const a = { x: P.x + (vx / d) * (r + 1.5), y: P.y + (vy / d) * (r + 1.5) };
  return s('path', {
    class: 'lab-leader',
    d: `M${round(a.x)},${round(a.y)}L${round(E.x)},${round(E.y)}`,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': SW,
    'stroke-linecap': 'round',
  });
}
const round = (v) => Math.round(v * 100) / 100;
/** Geste : tirer l'étiquette de l'élément `it` (pas de 1 px) ; un appui sans glissement reste un clic (barre du libellé) */
export function labDrag(it, api, pt0) {
  if (!it) return null;
  const l0 = labOf(it);
  let moved = false;
  return {
    move(pt) {
      if (!moved && Math.hypot(pt.x - pt0.x, pt.y - pt0.y) < 3) return;
      moved = true;
      it.lab = { dx: Math.round(l0.dx + pt.x - pt0.x), dy: Math.round(l0.dy + pt.y - pt0.y) };
      api.redraw();
    },
  };
}
/** Action « Positions auto » : efface les étiquettes déplacées de la liste `key` */
export const autoLabels = (key = 'rows') => ({
  label: 'Positions auto',
  icon: 'rotate-2',
  title: 'Remet les étiquettes déplacées à leur place d’origine',
  run(o) {
    (o[key] || []).forEach((it) => delete it.lab);
  },
});
/** Éditeur : l'étiquette dans un groupe saisissable (`data-hit="lab:<i>"`), avec un fond invisible sur toute sa boîte
    (le texte seul ne se saisit qu'entre les jambages) ; hors éditeur, l'étiquette telle quelle */
export function labGrip(env, i, node, x, yMid, w, h) {
  if (!env || !env.ui) return node;
  return s(
    'g',
    /* un clic n'importe où sur l'étiquette ouvre la barre de mise en forme de son texte (pickAt, vizeditor/preview.js) */
    { 'data-hit': `lab:${i}`, style: { cursor: 'move' } },
    s('rect', { x: x - 2, y: yMid - h / 2, width: w + 4, height: h, fill: 'none', 'pointer-events': 'all' }),
    node,
  );
}
