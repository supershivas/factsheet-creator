/* Compression des images matricielles gardées en data URL dans les documents (R8 : le stockage du navigateur ne se remplit plus
   en silence).
   Format choisi d'après le contenu, jamais d'après le nom du fichier :
   - transparence (un seul pixel non opaque) ou dessin à aplats (peu de couleurs, ou 16 couleurs qui couvrent 90 % de l'image) : PNG,
     sans perte ni artefacts sur les bords nets ;
   - photo : JPEG qualité 0,9 (sans perte visible à l'impression ; l'export PDF garde alors l'image en JPEG, `isPhotoSrc`).
   Jamais de WebP : l'export PDF rastérise tout par le canvas, mais ne reconnaît une photo qu'à sa source JPEG, et l'Atelier
   publie des PNG / JPEG. Les dimensions en pixels ne changent jamais ici : la définition (300 / 150 ppp) reste celle de l'import.
   Une image n'est remplacée que si le gain dépasse `MIN_GAIN` ; sinon l'original est gardé tel quel (pas de réencodage pour rien). */
import { quiet } from '../js/errlog.js';

export const JPEG_Q = 0.9;
/** gain minimal (part de la taille d'origine) pour remplacer une image */
export const MIN_GAIN = 0.1;
/** en dessous, une image n'est pas proposée à la compression (une icône, un petit logo) */
export const MIN_BYTES = 20000;
const RASTER_URL = /^data:image\/(png|jpe?g|webp|gif|avif)[;,]/i;
const KEEPABLE = /^data:image\/(png|jpe?g)[;,]/i; // formats gardés tels quels quand ils sont déjà les plus légers

/** Taille gardée d'une data URL (la chaîne elle-même : c'est ce qu'enregistrent IndexedDB et l'export .json) */
export const bytesOf = (src) => (typeof src === 'string' ? src.length : 0);
export const isRasterUrl = (src) => typeof src === 'string' && RASTER_URL.test(src);

/** { alpha, flat } d'un canvas : transparence lue sur tous les pixels (un PNG détouré ne doit jamais perdre un bord),
    aplats estimés sur un échantillon (≤ 200 000 pixels) */
export function analyze(canvas) {
  const w = canvas.width,
    h = canvas.height,
    d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data,
    n = w * h;
  let alpha = false;
  for (let i = 3; i < d.length; i += 4)
    if (d[i] < 255) {
      alpha = true;
      break;
    }
  const step = Math.max(1, Math.floor(n / 200000)),
    counts = new Map();
  let seen = 0;
  for (let p = 0; p < n; p += step) {
    const i = p * 4,
      c = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    counts.set(c, (counts.get(c) || 0) + 1);
    seen++;
    if (counts.size > 50000) break; // photo évidente : inutile de compter plus loin
  }
  let flat = counts.size <= 256;
  if (!flat && counts.size <= 50000) {
    const top = [...counts.values()].sort((a, b) => b - a).slice(0, 16);
    flat = top.reduce((s, v) => s + v, 0) >= 0.9 * seen;
  }
  return { alpha, flat };
}

/** Encode un canvas au format qui convient à son contenu : { src, kind: 'png' | 'jpeg' } */
export function encodeCanvas(canvas) {
  const { alpha, flat } = analyze(canvas);
  return alpha || flat
    ? { src: canvas.toDataURL('image/png'), kind: 'png' }
    : { src: canvas.toDataURL('image/jpeg', JPEG_Q), kind: 'jpeg' };
}

/** Garde `orig` (PNG ou JPEG, mêmes dimensions) s'il n'est pas vraiment plus lourd que `out` */
export const lighter = (orig, out) => (orig && KEEPABLE.test(orig) && bytesOf(out) > bytesOf(orig) * (1 - MIN_GAIN) ? orig : out);

const decode = (src) =>
  new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('image non décodée'));
    im.src = src;
  });

/** Image existante (data URL matricielle) réencodée à ses dimensions ; null si rien à gagner ou illisible */
export async function recompress(src) {
  if (!isRasterUrl(src) || bytesOf(src) < MIN_BYTES) return null;
  try {
    const im = await decode(src),
      c = document.createElement('canvas');
    c.width = im.naturalWidth;
    c.height = im.naturalHeight;
    if (!c.width || !c.height) return null;
    c.getContext('2d').drawImage(im, 0, 0);
    const out = lighter(src, encodeCanvas(c).src);
    return out !== src && bytesOf(out) < bytesOf(src) * (1 - MIN_GAIN) ? out : null;
  } catch (e) {
    quiet(e, 'compression d’une image');
    return null;
  }
}

/** Parcourt un objet (document, projet dataviz) : `fn(src)` pour chaque data URL matricielle ; `fn` renvoie la nouvelle valeur ou
    undefined. Renvoie le nombre de valeurs remplacées. */
export function eachImage(obj, fn) {
  let n = 0;
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'string') {
        if (isRasterUrl(v)) {
          const r = fn(v);
          if (r !== undefined && r !== v) {
            o[k] = r;
            n++;
          }
        }
      } else if (v && typeof v === 'object') walk(v);
    }
  };
  walk(obj);
  return n;
}

/** Plan de compression d'un ensemble d'objets : chaque image distincte réencodée une fois.
    { count, before, after, map: Map(src → nouvelle src) } — `count`, `before`, `after` ne comptent que les images qui gagnent. */
export async function planImages(objs, { onProgress } = {}) {
  const srcs = new Set();
  for (const o of objs) eachImage(o, (s) => void srcs.add(s));
  const map = new Map();
  let before = 0,
    after = 0,
    i = 0;
  for (const s of srcs) {
    const out = await recompress(s);
    if (out) {
      map.set(s, out);
      before += bytesOf(s);
      after += bytesOf(out);
    }
    if (onProgress) onProgress(++i, srcs.size);
  }
  return { count: map.size, before, after, map };
}

/** Compte, pour un objet, les images qu'un plan allège et le gain : { count, before, after } (une image répétée compte à chaque place) */
export function gainIn(obj, map) {
  let count = 0,
    before = 0,
    after = 0;
  eachImage(obj, (s) => {
    const out = map.get(s);
    if (out) {
      count++;
      before += bytesOf(s);
      after += bytesOf(out);
    }
  });
  return { count, before, after };
}

/** Applique un plan à un objet (en place) ; renvoie le nombre d'images remplacées */
export const applyPlan = (obj, map) => eachImage(obj, (s) => map.get(s));
