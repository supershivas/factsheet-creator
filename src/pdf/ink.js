/* Export PDF — encres (CMJN pour l'imprimeur, RVB pour l'écran) et pixels d'image dans l'espace du PDF.
   Tout opérateur de couleur du PDF passe par `makeInk` (CLAUDE.md, « Règles impératives »). */
import {
  cmyk as cmykColor,
  rgb as rgbColor,
  setFillingCmykColor,
  setStrokingCmykColor,
  setFillingRgbColor,
  setStrokingRgbColor,
} from 'pdf-lib';
import { makeCmykResolver } from '../cmyk.js';

/* ---------- encres : CMJN (imprimeur) ou RVB (écran) ---------- */
/* Une seule interface pour tout le parcours : couleur CSS [r, g, b] 0–255 → composantes 0–1 de l'espace du PDF. */
export function makeInk(doc, rgb) {
  if (rgb)
    return {
      n: 3,
      space: 'DeviceRGB',
      white: [1, 1, 1],
      registration: [0, 0, 0], // traits de coupe : noir
      resolve: (c) => c.map((v) => Math.max(0, Math.min(255, v)) / 255),
      fill: (c) => setFillingRgbColor(...c),
      stroke: (c) => setStrokingRgbColor(...c),
      color: (c) => rgbColor(...c),
    };
  return {
    n: 4,
    space: 'DeviceCMYK',
    white: [0, 0, 0, 0],
    registration: [1, 1, 1, 1], // traits de coupe : repère sur toutes les encres
    resolve: makeCmykResolver(doc),
    fill: (c) => setFillingCmykColor(...c),
    stroke: (c) => setStrokingCmykColor(...c),
    color: (c) => cmykColor(...c),
  };
}

/* ---------- images ---------- */
export const SVG_VEC_TAGS = new Set(
  'svg g a path rect circle ellipse line polyline polygon use symbol defs style title desc metadata switch'.split(' '),
);
/** SVG que le parcours vectoriel sait écrire fidèlement : formes simples, sans dégradé, motif, masque, filtre, rognage, texte ni image */
export function svgVector(svg) {
  for (const n of [svg, ...svg.querySelectorAll('*')]) {
    if (!SVG_VEC_TAGS.has(n.localName)) return false;
    for (const a of n.attributes) if (/url\(/i.test(a.value) && a.name !== 'xmlns') return false;
  }
  return ![...svg.querySelectorAll('style')].some((st) => /url\(|@import|@font-face/i.test(st.textContent));
}
/** pixels RVBA du canvas → composantes de l'espace du PDF (n par pixel) + canal alpha */
export function rgbaToInkImage(data, w, h, ink) {
  const { n, resolve } = ink,
    cm = new Uint8Array(w * h * n),
    al = new Uint8Array(w * h);
  let hasAlpha = false;
  const cache = new Map();
  for (let i = 0, p = 0, q = 0; i < data.length; i += 4, p++) {
    const a = data[i + 3];
    al[p] = a;
    if (a < 255) hasAlpha = true;
    const k = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    let v = cache.get(k);
    if (!v) {
      v = resolve([data[i], data[i + 1], data[i + 2]]).map((c) => Math.round(c * 255));
      cache.set(k, v);
    }
    for (let j = 0; j < n; j++) cm[q++] = v[j];
  }
  return { cm, al, hasAlpha };
}

export const mix = (c, a, b) => c.map((v, i) => a * v + (1 - a) * b[i]); // aplat équivalent d'une couleur d'opacité a posée sur b (composantes 0–1)
