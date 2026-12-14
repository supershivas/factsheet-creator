/* Points des dataviz (courbes, nuage de points, enquête) : forme et contour, mêmes clés de préférence partout
   (`pointShape`, `pointStroke`). Chaque point est un vrai élément SVG (cercle ou chemin), lu par l'export PDF. */
import { s, SW } from './util.js';

export const POINT_SHAPES = { circle: 'Rond', square: 'Carré', diamond: 'Losange', triangle: 'Triangle' };
export const POINT_STROKES = { ink: 'Trait fin', none: 'Sans contour', hollow: 'Creux (contour seul)' };

/** Champs « Forme des points » et « Contour des points » ; `def` = contour par défaut du type, `when` = points affichés */
export const pointFields = (def = 'ink', when = null, why = null) => [
  { k: 'pointShape', g: 'dims', when, why, t: 'select', label: 'Forme des points', options: POINT_SHAPES, def: 'circle' },
  { k: 'pointStroke', g: 'dims', when, why, t: 'select', label: 'Contour des points', options: POINT_STROKES, def },
];

/** Un point centré en (cx, cy), de rayon r (le carré, le losange et le triangle gardent à peu près la même surface que le rond) */
export function pointMark(o, cx, cy, r, fill, attrs = {}, def = 'ink') {
  const shape = POINT_SHAPES[o.pointShape] ? o.pointShape : 'circle',
    stroke = POINT_STROKES[o.pointStroke] ? o.pointStroke : def;
  const look =
    stroke === 'hollow'
      ? { fill: 'none', stroke: fill, 'stroke-width': Math.max(SW * 2, r * 0.35), 'pointer-events': 'visible' }
      : stroke === 'ink'
        ? { fill, stroke: 'currentColor', 'stroke-width': SW }
        : { fill };
  /* creux : le trait reste à l'intérieur du rayon voulu */
  const rr = stroke === 'hollow' ? Math.max(0.5, r - look['stroke-width'] / 2) : r;
  const a = { ...attrs, ...look };
  if (shape === 'circle') return s('circle', { cx, cy, r: rr, ...a });
  const f = (n) => Math.round(n * 100) / 100;
  let d;
  if (shape === 'square') {
    const h = rr * 0.89;
    d = `M${f(cx - h)},${f(cy - h)}h${f(2 * h)}v${f(2 * h)}h${f(-2 * h)}Z`;
  } else if (shape === 'diamond') {
    const h = rr * 1.25;
    d = `M${f(cx)},${f(cy - h)}L${f(cx + h)},${f(cy)}L${f(cx)},${f(cy + h)}L${f(cx - h)},${f(cy)}Z`;
  } else {
    const h = rr * 1.35;
    d = `M${f(cx)},${f(cy - h)}L${f(cx + h * 0.866)},${f(cy + h / 2)}L${f(cx - h * 0.866)},${f(cy + h / 2)}Z`;
  }
  return s('path', { d, 'stroke-linejoin': 'round', ...a });
}
