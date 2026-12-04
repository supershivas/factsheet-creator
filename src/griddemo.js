/* Petites animations des infobulles de la carte « Grilles des dataviz » (props/document.js, vizhome.js) : un graphique miniature
   montre en boucle ce que change le réglage (grille affichée / masquée, style, intensité, nombre de lignes, couleur), avec le nom
   de l'état en cours. Interface seulement (jamais dans le document) : animations CSS `gd-*` (css/app.css), figées sous
   prefers-reduced-motion. */
import { h } from './render.js';
import { t } from './i18n.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...kids);
  return n;
};
const W = 120,
  H = 70,
  X0 = 6,
  Y0 = 60; // pied du graphique
const BARS = [30, 44, 22, 50];

/** un graphique en barres miniature ; `lines` = ordonnées des lignes de grille ; `cls` = classe d'animation des lignes */
function chart(lines, cls = '', extra = []) {
  const bw = 16,
    gap = (W - 2 * X0 - BARS.length * bw) / (BARS.length - 1);
  return [
    s('g', { class: 'gd-lines ' + cls }, ...lines.map((y) => s('line', { x1: X0, x2: W - X0, y1: y, y2: y }))),
    ...extra,
    ...BARS.map((v, i) => s('rect', { class: 'gd-bar', x: X0 + i * (bw + gap), y: Y0 - v, width: bw, height: v })),
    s('line', { class: 'gd-base', x1: X0, x2: W - X0, y1: Y0, y2: Y0 }),
  ];
}
const even = (n) => Array.from({ length: n }, (_, i) => Y0 - ((i + 1) * 52) / n);

/* états montrés en boucle (libellés = ceux des menus de la carte) */
const STATES = {
  grid: ['Affichée', 'Masquée'],
  gridStyle: ['Plein', 'Tirets', 'Pointillé'],
  gridTone: ['Discrète', 'Normale', 'Marquée'],
  gridCount: ['3 lignes', '5 lignes', '10 lignes'],
  color: ['Couleur du texte', 'Couleur du document', 'Autre couleur'],
};

/** → nœud de l'animation pour un réglage (`grid`, `gridStyle`, `gridTone`, `gridCount`, `color`) ou `all` (une valeur pour toutes les dataviz) */
export function gridDemo(kind) {
  let body;
  if (kind === 'all') {
    /* deux dataviz du document : un seul réglage change leurs deux grilles en même temps */
    const one = () => s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'gd-svg gd-small' }, ...chart(even(4), 'gd-anim-gridStyle'));
    body = h('div', { class: 'gd-pair' }, one(), one());
  } else if (kind === 'gridCount') {
    const sets = [3, 5, 10].map((n, i) =>
      s('g', { class: `gd-set gd-set-${i}` }, ...even(n).map((y) => s('line', { x1: X0, x2: W - X0, y1: y, y2: y }))),
    );
    body = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'gd-svg' }, ...chart([], 'gd-lines-none', [s('g', { class: 'gd-lines' }, ...sets)]));
  } else body = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'gd-svg' }, ...chart(even(4), 'gd-anim-' + kind));
  const states = STATES[kind === 'all' ? 'gridStyle' : kind] || [];
  return h(
    'div',
    { class: 'gd gd-' + kind },
    body,
    kind === 'all' ? h('p', { class: 'gd-cap', textContent: t('Un seul réglage, toutes les dataviz à grille changent ensemble.') }) : null,
    h(
      'div',
      { class: 'gd-states', 'aria-hidden': 'true' },
      states.map((l, i) => h('span', { class: `gd-st gd-st-${states.length}-${i}`, textContent: t(l) })),
    ),
  );
}
