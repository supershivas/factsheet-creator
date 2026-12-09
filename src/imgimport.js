/* Import d'image commun (colonne image, image de carte, logos, images du header) et contrôle de la définition pour l'impression.
   À l'import, l'image est réduite à ce qu'il faut pour 300 ppp si sa place (proportions gardées) occupait toute la largeur : largeur utile
   de la page (marges déduites) pour le corps, page entière (marges comprises) pour le header ; jamais agrandie (`reduceFor`). Un SVG est gardé tel quel (vectoriel, sans définition).
   Avant l'import, une image qui serait floue (sous 150 ppp) à la place visée demande confirmation ; ensuite, l'aperçu signale toute image
   sous 300 ppp à sa taille réelle (`imageWarnings`), pour qu'une colonne élargie ou un changement de mode ne passe pas inaperçu.
   L'image de fond du header garde son propre contrôle (`headerbg.js`, fond perdu compris), avec les mêmes seuils. */
import { PAGE } from './tokens.js';
import { t } from './i18n.js';
import { confirmBox } from './dialogs.js';
import { quiet } from '../js/errlog.js';

export const PRINT_DPI = 300;
export const MIN_DPI = 150;
/** Largeur visée par l'import (px CSS) : corps = largeur utile, header = page entière */
export const FULL_W = { body: PAGE.w - 2 * PAGE.margin, header: PAGE.w };

const isSvg = (src, type = '') => /svg/i.test(type) || /^data:image\/svg\+xml/i.test(src) || /\.svg(\?|#|$)/i.test(src);

/** Lit un fichier image : { url (data URL d'origine), im (image décodée, null pour un SVG) } */
export function readFileImage(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = () => rej(fr.error || new Error('lecture du fichier'));
    fr.onload = () => {
      if (isSvg('', file.type)) return res({ url: fr.result, im: null });
      const im = new Image();
      im.onerror = () => rej(new Error(`image non décodée (${file.type || 'type inconnu'})`));
      im.onload = () => res({ url: fr.result, im });
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

/** Image réduite d'un facteur `k` (jamais agrandie) ; PNG gardé pour la transparence (logos), JPEG sinon */
export function shrink(im, type, k) {
  k = Math.min(1, k);
  const c = document.createElement('canvas'),
    up = (n) => Math.max(1, Math.ceil(n * k - 1e-6)); // arrondi au-dessus : jamais sous les 300 ppp visés
  c.width = up(im.naturalWidth);
  c.height = up(im.naturalHeight);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, 0, 0, c.width, c.height);
  return /png|gif|webp/.test(type) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9);
}

/* ----- définition d'une image affichée ----- */
/* Dimensions en pixels de chaque source déjà vue : l'aperçu les lit sans attendre le décodage (les images sont recréées à chaque rendu) */
const dims = new Map();
const remember = (src, d) => {
  if (dims.size > 300) dims.clear(); // simple mémoire, pas un état du document
  dims.set(src, d);
};
/** Dimensions connues d'une source ({ w, h }), null si inconnues ; false pour un SVG (sans définition) ou une image illisible */
export const knownDims = (src) => (isSvg(src) ? false : (dims.get(src) ?? null));
/** Dimensions d'une source, en la décodant si besoin ; false pour un SVG, null si illisible (gardée comme false) */
export function dimsOf(src) {
  const k = knownDims(src);
  if (k !== null) return Promise.resolve(k);
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const d = { w: im.naturalWidth, h: im.naturalHeight };
      remember(src, d);
      res(d);
    };
    im.onerror = () => {
      remember(src, false); // illisible : n'est plus relue à chaque dessin
      res(null);
    };
    im.src = src;
  });
}

/** Échelle d'affichage (px CSS par pixel de l'image) d'une image de iw × ih px dans une boîte de bw × bh px CSS selon `fit`
    (object-fit, ou 'width' : seule la largeur compte, la boîte prend les proportions de l'image) */
export function scaleIn(iw, ih, bw, bh, fit = 'cover') {
  if (!iw || !ih || !bw || (!bh && fit !== 'width')) return 0;
  const kx = bw / iw,
    ky = bh / ih;
  return fit === 'width' ? kx : fit === 'contain' || fit === 'scale-down' ? Math.min(kx, ky) : Math.max(kx, ky);
}
/** Définition (ppp) d'une image de iw × ih px dessinée dans une boîte de bw × bh px CSS selon `fit` */
export function pppIn(iw, ih, bw, bh, fit = 'cover') {
  const k = scaleIn(iw, ih, bw, bh, fit);
  return k ? Math.floor(96 / k) : null;
}
/** Facteur de réduction à l'import (≤ 1) : 300 ppp si la place visée `b` ({ w, h, fit }) occupait toute la largeur `fullW`,
    proportions gardées (une image panoramique dans un cadre recadré garde sa hauteur utile) ; sans place connue, la largeur seule */
export function reduceFor(iw, ih, fullW, b) {
  const k = b && b.w ? scaleIn(iw, ih, fullW, (b.h * fullW) / b.w, b.fit) : scaleIn(iw, ih, fullW, 0, 'width');
  return Math.min(1, (k * PRINT_DPI) / 96);
}

/** Définition d'un <img> de la page à sa taille réelle (taille de mise en page, hors zoom de l'aperçu) ; null si inconnue ou SVG */
export function pppOfEl(el) {
  const src = el.currentSrc || el.getAttribute('src') || '';
  if (!src || isSvg(src)) return null;
  let d = knownDims(src);
  if (!d && el.complete && el.naturalWidth) remember(src, (d = { w: el.naturalWidth, h: el.naturalHeight }));
  if (!d) return null;
  return pppIn(d.w, d.h, el.offsetWidth, el.offsetHeight, getComputedStyle(el).objectFit);
}

/** Phrase de qualité : « 2157 × 1438 px · 300 ppp — assez pour l'impression (300 ppp) » */
export function qualityText(d, dpi) {
  if (!d) return '';
  const head = `${d.w} × ${d.h} px` + (dpi ? ` · ${dpi} ${t('ppp')} ${t('à la taille actuelle')}` : '');
  if (!dpi) return head;
  if (dpi >= PRINT_DPI) return `${head} — ${t('assez pour l’impression (300 ppp)')}`;
  return `${head} — ${t(dpi < MIN_DPI ? 'trop peu : l’image sera floue' : 'convient à l’écran, juste pour l’impression')}`;
}

/* ----- import ----- */
/** Lit, contrôle et réduit un fichier : { src } (data URL à enregistrer), { error } (illisible, journalisé) ou { cancel } (refusé).
    `scope` : 'body' | 'header' (largeur visée) ; `box()` : place visée { w, h, fit } en px CSS, pour prévenir d'une image floue */
export async function importImage(file, { scope = 'body', box = null } = {}) {
  let r;
  try {
    r = await readFileImage(file);
  } catch (e) {
    quiet(e, `import d’image (${file.name})`);
    return { error: true };
  }
  if (!r.im) return { src: r.url };
  const iw = r.im.naturalWidth,
    ih = r.im.naturalHeight,
    b = box && box(),
    k = b ? scaleIn(iw, ih, b.w, b.h, b.fit) : 0,
    dpi = k ? Math.floor(96 / k) : null;
  if (dpi != null && dpi < MIN_DPI) {
    const need = (n) => Math.ceil((n * k * PRINT_DPI) / 96);
    const msg = [
      `${iw} × ${ih} px — ${dpi} ${t('ppp')} ${t('à la taille actuelle')}.`,
      t('En dessous de 150 ppp, l’image sera floue, même à l’écran.'),
      `${t('Pour l’impression (300 ppp), il faut au moins')} ${need(iw)} × ${need(ih)} px.`,
    ].join('\n');
    if (!(await confirmBox(msg, { ok: t('Utiliser quand même') }))) return { cancel: true };
  }
  const src = shrink(r.im, file.type, reduceFor(iw, ih, FULL_W[scope] || FULL_W.body, b));
  const out = new Image();
  await new Promise((res) => {
    out.onload = out.onerror = res;
    out.src = src;
  });
  if (out.naturalWidth) remember(src, { w: out.naturalWidth, h: out.naturalHeight });
  return { src };
}

/** Place occupée par l'élément sélectionné dans l'aperçu (image ou emplacement vide), pour `importImage({ box })` */
export function boxInStage(stage, sel, selector) {
  if (!stage || !sel) return null;
  const host = stage.querySelector(`.page:not(.ovf-clone) [data-sel="${sel}"]`),
    el = host && host.querySelector(selector);
  if (!el || !el.offsetWidth) return null;
  const img = el.localName === 'img' ? el : el.querySelector('img'),
    /* « ajustée » : la boîte prendra les proportions de la nouvelle image, seule la largeur compte */
    fit = el.closest('.img-box.fit') ? 'width' : img ? getComputedStyle(img).objectFit : 'cover';
  return { w: el.offsetWidth, h: el.offsetHeight, fit };
}

/* ----- avertissements de l'aperçu ----- */
const KINDS = [
  ['.hd-bgimg', 'Image de fond du header', 'header'],
  ['.hd-logo', 'Logo', 'header'],
  ['.hd-img', 'Image du header', 'header'],
  ['.card-img img', 'Image de la carte', null],
  ['.img-box img', 'Image', null],
];
/** Images de la page sous 300 ppp à leur taille réelle : [{ label, dpi, poor, sel }] ; `pending` : promesses des images pas encore lues */
export function imageWarnings(pages, { bleedDpi } = {}) {
  const out = [],
    pending = [];
  for (const p of pages)
    for (const [selector, label, fixedSel] of KINDS)
      p.querySelectorAll(selector).forEach((el) => {
        const src = el.getAttribute('src') || '';
        if (!src || isSvg(src)) return;
        let dpi;
        if (el.classList.contains('bleed-img')) {
          /* image de fond : même calcul que son import (`analyzeHeaderImage`, fond perdu compris), passé par l'appelant */
          const d = knownDims(src);
          if (d === null) pending.push(dimsOf(src));
          dpi = d && bleedDpi ? bleedDpi(d) : pppOfEl(el);
        } else {
          dpi = pppOfEl(el);
          if (dpi == null && knownDims(src) === null) pending.push(dimsOf(src));
        }
        if (dpi == null || dpi >= PRINT_DPI) return;
        const host = el.closest('[data-sel]');
        out.push({ label, dpi, poor: dpi < MIN_DPI, sel: fixedSel || (host && host.dataset.sel) || null });
      });
  return { list: out, pending };
}
