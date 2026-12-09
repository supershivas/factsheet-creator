/* SVG utilisé comme image du document (colonne image, carte, logos, images du header) : nettoyé par `cleanSvgTree`
   (ni script, ni ressource externe ; images incorporées en data URL gardées) et doté d'une taille propre (largeur et hauteur tirées
   du viewBox quand elles manquent : sans elles, l'image n'a pas de dimensions naturelles et l'export PDF l'ignore).
   À l'import (`imgimport.js`) et à chaque lecture d'un document (`migrate`, state.js) : un fichier ouvert, collé ou publié par
   l'Atelier n'est pas passé par l'import. Un SVG déjà propre est rendu tel quel (même chaîne), pour ne pas modifier le document. */
import { cleanSvgTree } from './viz/picto.js';
import { XML_BAD } from './xml.js';

export const SVG_MAX = 2 * 1024 * 1024; // 2 Mo de texte : au-delà, refusé à l'import (le document est gardé dans le navigateur)
const SVG_URL = /^data:image\/svg\+xml/i;
export const isSvgDataUrl = (src) => typeof src === 'string' && SVG_URL.test(src);

/** Texte d'un SVG en data URL (base64 ou texte encodé) */
export function svgText(src) {
  const i = src.indexOf(','),
    head = src.slice(0, i),
    body = src.slice(i + 1);
  if (!/;base64/i.test(head)) return decodeURIComponent(body);
  const bin = atob(body.replace(/\s+/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
/** Data URL base64 d'un texte SVG (UTF-8) */
export function svgDataUrl(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return 'data:image/svg+xml;base64,' + btoa(bin);
}

const ser = (n) => new XMLSerializer().serializeToString(n);
/** largeur et hauteur absentes ou en % : reprises du viewBox */
function sized(svg) {
  const vb = (svg.getAttribute('viewBox') || '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (vb.length !== 4 || vb.some((n) => !Number.isFinite(n)) || vb[2] <= 0 || vb[3] <= 0) return;
  const bad = (a) => {
    const v = (svg.getAttribute(a) || '').trim();
    return !v || /%$/.test(v) || !(parseFloat(v) > 0);
  };
  if (bad('width') || bad('height')) {
    svg.setAttribute('width', String(vb[2]));
    svg.setAttribute('height', String(vb[3]));
  }
}

/** Texte SVG → { text (nettoyé), changed } ; null si ce n'est pas un SVG lisible */
/* attributs `on…` retirés du texte avant l'analyse : même dans un document de DOMParser (inerte), Chrome tente les gestionnaires
   de chargement, que la CSP bloque avec une alerte dans la console ; `cleanSvgTree` les retire ensuite de toute façon */
const noHandlers = (text) =>
  text.replace(/<[^>]*>/g, (tag) => tag.replace(/\s(?:[\w-]+:)?on[\w.-]*\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, ''));

export function cleanSvgImage(text) {
  const raw = String(text).replace(XML_BAD, ' '),
    safe = noHandlers(raw),
    doc = new DOMParser().parseFromString(safe, 'image/svg+xml'),
    svg = doc.documentElement;
  if (!svg || svg.localName !== 'svg' || doc.querySelector('parsererror')) return null;
  const before = ser(svg);
  cleanSvgTree(svg, { keepDataImages: true });
  sized(svg);
  const after = ser(svg);
  return { text: after, changed: safe !== raw || after !== before };
}

/** Source d'image d'un document : un SVG en data URL est nettoyé (même chaîne s'il l'était déjà), null s'il est illisible ;
    toute autre source est rendue telle quelle */
export function cleanSvgSrc(src) {
  if (!isSvgDataUrl(src)) return src;
  try {
    const r = cleanSvgImage(svgText(src));
    if (!r) return null;
    return r.changed ? svgDataUrl(r.text) : src;
  } catch (e) {
    return null; // voulu : data URL mal formée, l'image est retirée comme une source refusée par safeImgSrc
  }
}
