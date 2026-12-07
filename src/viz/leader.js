/* Traits de repère (un libellé relié à son élément) : forme commune à l'anneau / camembert et aux barres empilées.
   Réglage de toute la dataviz (`leaderShape`, `leaderAngle`, `leaderBend`, `leaderEnd`), surchargé par libellé par une poignée de l'aperçu
   (clés de l'élément `leaderAngle` / `leaderBend`). Tout est un vrai `<path>` / `<circle>` : lisible par l'export PDF. */
import { s } from './util.js';

export const LEADER_SHAPES = { elbow: 'Coudé', straight: 'Droit', curve: 'Courbe', square: 'À angle droit' };
const BENDS = { auto: 0, up1: 0.35, up2: 0.8, down1: -0.35, down2: -0.8 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Champs communs (carte « Accolade et liaison », sous-section « Traits de repère ») ; `when` : condition du type (libellés reliés) */
export function leaderFields(when = () => true, why = null, defShape = 'elbow') {
  const w = (extra) => (o) => when(o) && extra(o);
  const base = why ? { why } : {};
  return [
    { k: 'leaderShape', g: 'bracket', t: 'select', label: 'Forme des traits', options: LEADER_SHAPES, def: defShape, when, ...base },
    {
      k: 'leaderAngle',
      g: 'bracket',
      t: 'select',
      label: 'Angle du coude (se règle aussi par libellé : poignée du coude dans l’aperçu)',
      options: { 30: '30°', 45: '45°', 60: '60°' },
      def: 45,
      when: w((o) => (o.leaderShape || defShape) === 'elbow'),
      why: 'Choisissez des traits coudés pour régler l’angle du coude.',
    },
    {
      k: 'leaderBend',
      g: 'bracket',
      t: 'select',
      label: 'Courbure (se règle aussi par libellé : poignée au milieu de la courbe dans l’aperçu)',
      options: {
        auto: 'Auto (en S)',
        up1: 'Douce, vers le haut',
        up2: 'Forte, vers le haut',
        down1: 'Douce, vers le bas',
        down2: 'Forte, vers le bas',
      },
      def: 'auto',
      when: w((o) => o.leaderShape === 'curve'),
      why: 'Choisissez des traits courbes pour régler leur courbure.',
    },
    {
      k: 'leaderEnd',
      g: 'bracket',
      t: 'select',
      label: 'Bout du trait (côté élément)',
      options: { none: 'Aucun', dot: 'Point', arrow: 'Flèche' },
      def: 'none',
      when,
      ...base,
    },
  ];
}

/** Retire les réglages de trait posés à la main sur un élément (poignée) */
export const clearLeader = (it) => {
  delete it.leaderAngle;
  delete it.leaderBend;
};

/** Géométrie d'un trait du point P (sur l'élément) au point E (près du texte), `side` = +1 (texte à droite) ou −1.
    `item` : surcharges du libellé (`leaderAngle`, `leaderBend`). `edge` : bord de la colonne de texte côté élément (x).
    Rend { d, handle: {x, y, kind} | null, dir: vecteur unitaire au départ de P } */
export function leaderGeom(P, E0, side, o = {}, item = {}, edge = null) {
  const shape = LEADER_SHAPES[o.leaderShape] ? o.leaderShape : 'elbow';
  /* trait droit ou courbe : il rejoint d'abord le bord de la colonne de texte (`edge`, côté élément) puis finit à l'horizontale jusqu'à
     la 1re ligne, sinon il passerait sur les lignes suivantes, plus larges */
  const tail = edge != null && (shape === 'straight' || shape === 'curve') && side * (E0.x - edge) > 0.5;
  const E = tail ? { x: edge, y: E0.y } : E0,
    tailD = tail ? `L${E0.x},${E0.y}` : '';
  const dy = E.y - P.y,
    roomX = Math.max(0, Math.abs(E.x - P.x) - 3);
  const unit = (x, y) => {
    const l = Math.hypot(x, y) || 1;
    return { x: x / l, y: y / l };
  };
  if (shape === 'straight') return { d: `M${P.x},${P.y}L${E.x},${E.y}${tailD}`, handle: null, dir: unit(E.x - P.x, E.y - P.y) };
  if (shape === 'curve') {
    /* courbe de Bézier : arrive à l'horizontale sur la 1re ligne du texte (elle ne traverse jamais le texte), part du point de l'élément
       en tirant vers le texte ; la courbure (`b`, −1 à 1) monte (b > 0) ou descend le premier point de contrôle. Auto (0) = courbe en S douce. */
    const L = Math.max(40, Math.abs(dy)), // ampleur de la courbure : l'écart vertical (40 px au moins), pas la longueur du trait
      run = Math.abs(E.x - P.x) * 0.45;
    const b = clamp(item.leaderBend != null ? +item.leaderBend : BENDS[o.leaderBend] || 0, -1, 1);
    const C1 = { x: P.x + side * run, y: P.y - b * L },
      C2 = { x: E.x - side * run, y: E.y };
    return {
      d: `M${P.x},${P.y}C${C1.x},${C1.y} ${C2.x},${C2.y} ${E.x},${E.y}${tailD}`,
      handle: { x: (P.x + 3 * C1.x + 3 * C2.x + E.x) / 8, y: (P.y + 3 * C1.y + 3 * C2.y + E.y) / 8, kind: 'bend', C2, L, E },
      dir: unit(C1.x - P.x, C1.y - P.y),
    };
  }
  // coudé (angle réglable) ou à angle droit (90°) : oblique puis horizontal jusqu'au texte
  const ang = shape === 'square' ? 90 : clamp(+(item.leaderAngle ?? o.leaderAngle ?? 45) || 45, 10, 90);
  if (Math.abs(dy) < 0.05) return { d: `M${P.x},${P.y}L${E.x},${E.y}`, handle: null, dir: unit(E.x - P.x, 0) };
  let K;
  if (ang >= 89.9) K = { x: P.x, y: E.y };
  else {
    const tan = ang === 45 ? 1 : Math.tan((ang * Math.PI) / 180); // 45° : exactement le trait d'origine
    const dx = Math.min(Math.abs(dy) / tan, roomX);
    K = { x: P.x + side * dx, y: P.y + Math.sign(dy) * Math.min(Math.abs(dy), dx * tan) };
  }
  return {
    d: `M${P.x},${P.y}L${K.x},${K.y}L${E.x},${E.y}`,
    handle: shape === 'elbow' ? { x: K.x, y: K.y, kind: 'angle' } : null,
    dir: Math.hypot(K.x - P.x, K.y - P.y) > 0.5 ? unit(K.x - P.x, K.y - P.y) : unit(E.x - P.x, dy),
  };
}

/** Nouvelle valeur de la surcharge du libellé quand on tire sa poignée jusqu'à `pt` (null si la forme n'a pas de poignée) */
export function leaderDrag(geom, P, E, pt) {
  const h = geom && geom.handle;
  if (!h) return null;
  if (h.kind === 'angle') {
    const ang = (Math.atan2(Math.abs(E.y - P.y), Math.max(1, Math.abs(pt.x - P.x))) * 180) / Math.PI;
    return { leaderAngle: Math.round(clamp(ang, 10, 90)) };
  }
  // courbe : le milieu de la courbe suit le pointeur en hauteur (on en déduit la hauteur du premier point de contrôle)
  const c1y = (8 * pt.y - P.y - 3 * h.C2.y - h.E.y) / 3;
  return { leaderBend: Math.round(clamp((P.y - c1y) / h.L, -1, 1) * 100) / 100 };
}

/** Bout du trait au point P (côté élément) : rien, un point ou une flèche qui pointe vers l'élément */
export function leaderEndNode(P, dir, o, sw, color = 'currentColor') {
  const k = o.leaderEnd;
  if (k === 'dot') return s('circle', { cx: P.x, cy: P.y, r: Math.max(2, sw * 2.2), fill: color });
  if (k !== 'arrow') return null;
  const len = Math.max(6, sw * 6),
    half = len * 0.45,
    bx = P.x + dir.x * len,
    by = P.y + dir.y * len;
  return s('path', {
    d: `M${P.x},${P.y}L${bx - dir.y * half},${by + dir.x * half}L${bx + dir.y * half},${by - dir.x * half}Z`,
    fill: color,
  });
}

/** Poignée de l'aperçu (éditeur seulement, jamais exportée) sur le coude ou le milieu de la courbe */
export function leaderHandleNode(geom, hit, color) {
  const h = geom && geom.handle;
  if (!h) return null;
  return s('circle', {
    cx: h.x,
    cy: h.y,
    r: 5,
    fill: '#fff',
    stroke: color,
    'stroke-width': 1.5,
    'data-hit': hit,
    style: { cursor: 'move' },
  });
}
