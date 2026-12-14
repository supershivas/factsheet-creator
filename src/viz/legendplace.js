/* Placement de la légende d'une dataviz (lot 3 de l'audit des options) : en bas ou en haut, alignée à gauche, au centre ou à droite ;
   sur le côté (à gauche ou à droite du graphique, entrées empilées) ; ou libre, posée sur le graphique à l'endroit où on l'a glissée.
   Tout part du groupe `g.lg` que le type pose en bas de son SVG (drawLegend, drawLegendWrap, barre de classes) : `data-y` = sa hauteur,
   `data-reserve` = la place réservée sous le graphique, `data-h` / `data-w` = sa taille ; chaque entrée est un `g.lg-it` (`data-x`, `data-w`,
   `data-ly` = décalage de sa ligne) ; `data-dy` = décalage déjà posé par le type (la légende est dessinée à `data-y`, puis descendue). Aucun type ne connaît ces positions : le placement se fait après coup, ici (appelé par viz/index.js).
   Le glisser-déposer de la légende dans l'aperçu de l'éditeur, avec ses aimants : vizeditor/legenddrag.js. */
import { VIZ } from '../tokens.js';
import { s, round3 } from './svg.js';

/** Positions ajoutées à la liste « Position de la légende » de chaque type qui dessine une légende séparée */
export const LEGEND_SIDES = { left: 'À gauche du graphique', right: 'À droite du graphique', free: 'Libre (glissée dans l’aperçu)' };
export const isAside = (pos) => pos === 'left' || pos === 'right' || pos === 'free';
/** écart entre le graphique et une légende posée sur le côté (px) */
export const SIDE_GAP = VIZ.legendGap * 2;
/** part de la largeur que la légende posée sur le côté peut prendre au plus */
const SIDE_MAX = 0.45;
const ROW = VIZ.legendH + 3;

/** Réglages communs : alignement (en haut ou en bas), alignement vertical (sur le côté), aimants du glisser dans l'aperçu.
    `when(o)` = la légende est dessinée. */
export const legendPlaceFields = (when) => [
  {
    k: 'legendAlign',
    g: 'labels',
    t: 'select',
    label: 'Alignement de la légende',
    options: { left: 'À gauche', center: 'Au centre', right: 'À droite' },
    def: 'left',
    when: (o) => when(o) && !isAside(o.legendPos),
    why: 'Affichez la légende en haut ou en bas pour l’aligner.',
  },
  {
    k: 'legendVAlign',
    g: 'labels',
    t: 'select',
    label: 'Hauteur de la légende sur le côté',
    options: { top: 'En haut', middle: 'Au milieu', bottom: 'En bas' },
    def: 'top',
    when: (o) => when(o) && (o.legendPos === 'left' || o.legendPos === 'right'),
    why: 'Affichez la légende à gauche ou à droite du graphique pour régler sa hauteur.',
  },
  {
    k: 'legendSnap',
    g: 'labels',
    t: 'bool',
    label: 'Aimants pour glisser la légende (grille virtuelle ; maintenir Alt pour les ignorer)',
    def: true,
    when,
    why: 'Affichez la légende pour la glisser dans l’aperçu.',
  },
];

const lgOf = (node) =>
  node && node.tagName && node.tagName.toLowerCase() === 'svg'
    ? [...node.children].find((c) => c.classList && c.classList.contains('lg'))
    : null;
const itemsOf = (lg) => [...lg.children].filter((c) => c.classList && c.classList.contains('lg-it'));
const num = (n, k) => +n.getAttribute(k) || 0;

/** Taille de la légende empilée (une entrée par ligne) ; une barre de classes reste d'un seul tenant */
function stackSize(lg) {
  const its = itemsOf(lg);
  if (!its.length) return { w: num(lg, 'data-w'), h: num(lg, 'data-h') };
  return { w: Math.max(0, ...its.map((it) => num(it, 'data-w'))), h: its.length * ROW - 3 };
}
/** Empile les entrées : la légende tient dans un bloc dont le coin haut gauche est (0, data-y) */
function stack(lg) {
  itemsOf(lg).forEach((it, k) =>
    it.setAttribute('transform', `translate(${round3(-num(it, 'data-x'))} ${round3(k * ROW - num(it, 'data-ly'))})`),
  );
  return stackSize(lg);
}
/** Aligne chaque ligne de la légende dans la largeur W (gauche : rien à faire) ; renvoie le décalage d'une barre de classes */
function alignRows(lg, W, align) {
  const k = { center: 0.5, right: 1 }[align] || 0;
  if (!k) return 0;
  const its = itemsOf(lg);
  if (!its.length) return round3(Math.max(0, W - num(lg, 'data-w')) * k);
  const rows = new Map();
  its.forEach((it) => {
    const ly = num(it, 'data-ly');
    rows.set(ly, Math.max(rows.get(ly) || 0, num(it, 'data-x') + num(it, 'data-w')));
  });
  its.forEach((it) => {
    const dx = Math.max(0, W - rows.get(num(it, 'data-ly'))) * k;
    if (dx) it.setAttribute('transform', `translate(${round3(dx)} 0)`);
  });
  return 0;
}

/* éditeur : un fond invisible rend toute la légende saisissable (entre deux entrées aussi) pour la glisser (vizeditor/legenddrag.js) */
function grip(lg, env, x, y, w, h) {
  if (!env || !env.ui) return;
  lg.prepend(s('rect', { class: 'lg-grip', x, y, width: Math.max(0, w), height: Math.max(0, h), fill: 'none', 'pointer-events': 'all' }));
}
/** Légende en bas (rien à déplacer) ou en haut (elle monte, le reste descend de sa hauteur ; la hauteur totale ne change pas), alignée */
function placeRow(node, o, W, env) {
  const lg = lgOf(node);
  if (!lg) return node;
  const dx = alignRows(lg, W, o.legendAlign);
  grip(lg, env, -dx, +lg.dataset.y, W, num(lg, 'data-h')); // toute la bande de la légende
  lg.setAttribute('data-place', o.legendPos === 'top' ? 'top' : 'bottom');
  if (o.legendPos !== 'top') {
    const dy = +lg.dataset.dy || 0; // légende déjà descendue par le type (titres d'axes des barres horizontales)
    if (dx || dy) lg.setAttribute('transform', `translate(${dx} ${dy})`);
    return node;
  }
  const y = +lg.dataset.y,
    reserve = +lg.dataset.reserve || 0,
    body = s('g', { transform: `translate(0 ${reserve})` });
  [...node.childNodes].forEach((c) => {
    if (c !== lg) body.append(c);
  });
  lg.setAttribute('transform', `translate(${dx} ${-y})`);
  node.append(body, lg);
  return node;
}

/* hauteur demandée au type : le graphique garde la hauteur totale qu'il avait avec la légende dessous (sauf en hauteur automatique) */
function sized(t, o, H) {
  const modes = [...(t.heights || []), 'match'],
    mode = modes.includes(o.hmode) ? o.hmode : (t.heights || [])[0];
  return mode && mode !== 'auto' && (t.heights || []).includes('fixed') ? { ...o, hmode: 'fixed', hfixed: H } : null;
}

/** Légende sur le côté ou libre. Le type dessine une fois à la largeur pleine (taille de la légende, hauteur visée), puis à la largeur
    qui reste, avec la légende sous le graphique ; elle quitte ce bas, qui est rendu, et se pose à sa place. `off` = décalage du graphique
    (les gestes propres au type, dans l'éditeur, le retirent du pointeur). */
function placeAside(t, o, W, env) {
  const pos = o.legendPos,
    r0 = t.render(o, W, env),
    lg0 = lgOf(r0.node);
  if (!lg0) return r0; // pas de légende séparée (masquée, ou noms écrits dans le graphique)
  const H0 = num(r0.node, 'height'),
    room = (lg) => num(lg, 'data-h') + VIZ.legendGap,
    side = pos !== 'free',
    sw = side ? Math.min(stackSize(lg0).w, W * SIDE_MAX) : 0,
    w2 = side ? Math.max(60, round3(W - sw - SIDE_GAP)) : W;
  let o2 = sized(t, o, H0 + room(lg0)),
    r = side || o2 ? t.render(o2 || o, w2, env) : r0,
    lg = lgOf(r.node);
  /* à la largeur réduite, la légende (encore dessous) peut prendre une ligne de plus : on redemande la hauteur avec la bonne réserve */
  if (o2 && lg && room(lg) !== room(lg0)) {
    o2 = sized(t, o, H0 + room(lg));
    r = t.render(o2, w2, env);
    lg = lgOf(r.node);
  }
  if (!lg) return r0;
  const svg = r.node,
    y = +lg.dataset.y,
    bodyH = Math.max(0, num(svg, 'height') - num(lg, 'data-h') - VIZ.legendGap), // place exacte de la légende sous le graphique
    blk = stack(lg),
    body = s('g', { class: 'lg-body' });
  grip(lg, env, 0, y, blk.w, blk.h);
  [...svg.childNodes].forEach((c) => {
    if (c !== lg) body.append(c);
  });
  let H = bodyH,
    bx = 0,
    lx,
    ly;
  if (side) {
    H = Math.max(bodyH, blk.h);
    bx = pos === 'left' ? round3(sw + SIDE_GAP) : 0;
    lx = pos === 'left' ? 0 : w2 + SIDE_GAP;
    ly = (H - blk.h) * ({ middle: 0.5, bottom: 1 }[o.legendVAlign] || 0);
  } else {
    const at = Array.isArray(o.legendAt) ? o.legendAt : [1, 0],
      f = (v) => Math.max(0, Math.min(1, +v || 0));
    lx = f(at[0]) * Math.max(0, W - blk.w);
    ly = f(at[1]) * Math.max(0, H - blk.h);
  }
  if (bx) body.setAttribute('transform', `translate(${bx} 0)`);
  lg.setAttribute('transform', `translate(${round3(lx)} ${round3(ly - y)})`);
  lg.setAttribute('data-place', pos);
  svg.append(body, lg);
  H = Math.ceil(H);
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const o0 = r.off || { x: 0, y: 0 }; // décalage propre au type (valeurs d'un axe à gauche)
  return { ...r, node: svg, off: { x: bx + o0.x, y: o0.y } };
}

/** Rendu d'un type avec sa légende à la place choisie (`legendPos`, `legendAlign`, `legendVAlign`, `legendAt`) */
export function placeLegend(t, o, W, env) {
  if (isAside(o.legendPos)) return placeAside(t, o, W, env);
  const r = t.render(o, W, env);
  r.node = placeRow(r.node, o, W, env);
  return r;
}
