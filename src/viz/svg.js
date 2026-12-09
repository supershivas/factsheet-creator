/* Dataviz — fabrique d'éléments SVG et HTML (`s`, `el`), conversions et constantes de dessin communes. */
import { STROKE } from '../tokens.js';

const NS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  if (tag === 'svg') e.setAttribute('fill', 'currentColor'); // texte et formes héritent de la couleur du thème
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(typeof c === 'string' ? document.createTextNode(c) : c);
  return e;
}
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c);
  return e;
}

export const pxOf = (pt) => (pt * 96) / 72;
export const SW = STROKE.px; // épaisseur de trait : 0,5 pt
export const colorRef = (c) => (/^(#|rgb|var\()/.test(c || '') ? c : `var(--c-${c || 'blue'})`);
export const round3 = (n) => Math.round(n / 3) * 3; // reste sur la grille de 3 px
