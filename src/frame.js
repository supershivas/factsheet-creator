/* Export d'un élément dans un cadre standard (16:9, 4:3, carré…) : l'élément garde sa mise en page, il est mis à l'échelle
   pour tenir dans le cadre moins la marge, puis aligné ; le reste du cadre prend le fond choisi.
   Un seul calcul (`frameLayout`) pour l'aperçu, l'image (raster.js) et le PDF (pdf.js) : les trois tombent juste. */

import { cssVars } from './tokens.js';

const MM = 96 / 25.4; // px CSS par mm

/* Cadres proposés. `px` : taille en pixels de sortie (écran, réseaux sociaux) ; `mm` : format physique (impression). */
export const FRAMES = {
  native: { label: 'Taille actuelle' },
  '16x9': { label: '16:9 paysage', px: [1920, 1080] },
  '4x3': { label: '4:3 paysage', px: [1600, 1200] },
  '1x1': { label: '1:1 carré', px: [1080, 1080] },
  '4x5': { label: '4:5 portrait', px: [1080, 1350] },
  '9x16': { label: '9:16 story', px: [1080, 1920] },
  a4l: { label: 'A4 paysage', mm: [297, 210] },
  custom: { label: 'Personnalisé' },
};
/* image d'un cadre en pixels : 144 dpi dans le fichier, soit 13,33 pouces pour 1920 px, la largeur d'une diapositive 16:9 de PowerPoint et Keynote */
export const PX_FRAME_DPI = 144;

/** Réglages du cadre → { w, h } en px CSS, `unit` ('px' | 'mm'), et `raster` : px de sortie par px CSS (dpi pour un format en mm) */
export function frameSize(p, dpi = 300) {
  const f = FRAMES[p.frame];
  if (!f || p.frame === 'native') return null;
  let unit = 'px',
    w,
    h;
  if (f.px) [w, h] = f.px;
  else if (f.mm) {
    unit = 'mm';
    [w, h] = f.mm;
  } else {
    unit = p.cunit === 'mm' ? 'mm' : 'px';
    w = Math.max(1, +p.cw || 0);
    h = Math.max(1, +p.ch || 0);
  }
  const k = unit === 'mm' ? MM : 1;
  return { unit, ow: w, oh: h, w: w * k, h: h * k, raster: unit === 'mm' ? dpi / 96 : 1 };
}

/** Place un élément de ew × eh px CSS dans le cadre : → { w, h, x, y, s } (px CSS du cadre ; s = échelle de l'élément).
    `margin` : fraction du petit côté du cadre (0–0,4) ; `ax`, `ay` : alignement 0 (début), 0,5 (centre), 1 (fin). */
export function frameLayout(ew, eh, { w, h, margin = 0.06, ax = 0.5, ay = 0.5 }) {
  const m = Math.max(0, Math.min(0.4, +margin || 0)) * Math.min(w, h),
    iw = Math.max(1, w - 2 * m),
    ih = Math.max(1, h - 2 * m),
    s = Math.min(iw / Math.max(1, ew), ih / Math.max(1, eh));
  return { w, h, s, x: m + (iw - ew * s) * ax, y: m + (ih - eh * s) * ay };
}

/** Fond du cadre (`none`, `white` ou clé de couleur du document) → couleur CSS, ou null (transparent) */
export function frameBgCss(doc, bg) {
  if (!bg || bg === 'none') return null;
  if (bg === 'white') return '#ffffff';
  return cssVars(doc.theme, doc.colors, doc.density, doc.textSet)['--c-' + bg] || null;
}

/** '#RRGGBB' (ou '#RGB') → [r, g, b] 0–255, ou null */
export function hexRgb(hex) {
  const m = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const s = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
}
