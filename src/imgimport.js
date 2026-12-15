/* Import d'image commun (colonne image, image de carte, logos, images du header) et contrôle de la définition pour l'impression.
   À l'import, l'image est réduite à ce qu'il faut pour 300 ppp si sa place (proportions gardées) occupait toute la largeur : largeur utile
   de la page (marges déduites) pour le corps, page entière (marges comprises) pour le header ; jamais agrandie (`reduceFor`). Un SVG est nettoyé (`cleanSvgImage`, svgimage.js) puis gardé en vectoriel, sans définition.
   Formats acceptés : PNG, JPEG, WebP, GIF, AVIF et SVG (`ACCEPT`, `formatOf`) ; un autre fichier (HEIC d'iPhone, TIFF, PDF…) est refusé
   avec un message qui dit quoi faire. Les messages sont affichés ici : l'appelant n'a qu'à enregistrer `src` quand il y en a une.
   Avant l'import, une image qui serait floue (sous 150 ppp) à la place visée demande confirmation ; ensuite, l'aperçu signale toute image
   sous 300 ppp à sa taille réelle (`imageWarnings`), pour qu'une colonne élargie ou un changement de mode ne passe pas inaperçu.
   L'image de fond du header garde son propre contrôle (`headerbg.js`, fond perdu compris), avec les mêmes seuils. */
import { PAGE } from './tokens.js';
import { t } from './i18n.js';
import { alertBox, confirmBox } from './dialogs.js';
import { cleanSvgImage, svgDataUrl, SVG_MAX } from './svgimage.js';
import { quiet } from '../js/errlog.js';
import { encodeCanvas, lighter } from './imgcompress.js';

export const PRINT_DPI = 300;
export const MIN_DPI = 150;
/** Largeur visée par l'import (px CSS) : corps = largeur utile, header = page entière */
export const FULL_W = { body: PAGE.w - 2 * PAGE.margin, header: PAGE.w };

/* ----- formats ----- */
const RASTER = { png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' };
/** Valeur `accept` des champs de fichier : formats que le navigateur sait lire (sans `svg`, pour l'image de fond) */
export const acceptFor = (svg = true) =>
  [
    ...new Set(Object.values(RASTER)),
    ...(svg ? ['image/svg+xml'] : []),
    ...Object.keys(RASTER).map((x) => '.' + x),
    ...(svg ? ['.svg'] : []),
  ].join(',');
export const ACCEPT = acceptFor(true);
const extOf = (name = '') => (/\.([a-z0-9]+)$/i.exec(name) || [])[1]?.toLowerCase() || '';
/** 'svg' | 'raster' | null (refusé), d'après le type du fichier ou, à défaut, son extension */
export function formatOf(file) {
  const type = (file.type || '').toLowerCase(),
    ext = extOf(file.name);
  if (type === 'image/svg+xml' || (!type && ext === 'svg')) return 'svg';
  if (Object.values(RASTER).includes(type) || (!type && RASTER[ext])) return 'raster';
  return null;
}
/** Message d'un fichier refusé : le format reconnu et quoi faire */
export function refusal(file, svg = true) {
  const ext = extOf(file.name),
    type = (file.type || '').toLowerCase(),
    fmt = (ext || type.replace(/^.*\//, '') || '?').toUpperCase(),
    lines = [`${t('Format non pris en charge')} (${fmt}).`];
  if (/^(heic|heif)$/.test(ext) || /hei[cf]/.test(type))
    lines.push(t('Photo d’iPhone (HEIC) : exportez-la en JPEG (Photos › Exporter, ou Aperçu › Exporter), puis importez le JPEG.'));
  else if (/^(pdf|ai|eps)$/.test(ext) || /pdf|postscript|illustrator/.test(type))
    lines.push(t('Fichier vectoriel : enregistrez-le en SVG (ou en PNG), puis importez-le.'));
  else if (/^(tif|tiff|psd|bmp)$/.test(ext)) lines.push(t('Enregistrez l’image en PNG ou en JPEG, puis importez-la.'));
  lines.push(t(svg ? 'Formats acceptés : PNG, JPEG, WebP, GIF, AVIF et SVG.' : 'Formats acceptés : PNG, JPEG, WebP, GIF et AVIF.'));
  return lines.join('\n');
}

const isSvg = (src, type = '') => /svg/i.test(type) || /^data:image\/svg\+xml/i.test(src) || /\.svg(\?|#|$)/i.test(src);

/** Lit un fichier image : { url (data URL d'origine), im (image décodée, null pour un SVG) } */
export function readFileImage(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = () => rej(fr.error || new Error('lecture du fichier'));
    fr.onload = () => {
      if (formatOf(file) === 'svg') return res({ url: fr.result, im: null });
      const im = new Image();
      im.onerror = () => rej(new Error(`image non décodée (${file.type || 'type inconnu'})`));
      im.onload = () => res({ url: fr.result, im });
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

/** Image réduite d'un facteur `k` (jamais agrandie), encodée au format qui convient à son contenu (`encodeCanvas`, imgcompress.js :
    PNG pour la transparence et les aplats, JPEG 0,9 pour une photo) ; sans réduction, le fichier d'origine (PNG ou JPEG) est gardé
    s'il n'est pas vraiment plus lourd. `type` (type du fichier) ne décide plus du format : une photo en PNG devient un JPEG. */
export function shrink(im, type, k) {
  k = Math.min(1, k);
  const c = document.createElement('canvas'),
    up = (n) => Math.max(1, Math.ceil(n * k - 1e-6)); // arrondi au-dessus : jamais sous les 300 ppp visés
  c.width = up(im.naturalWidth);
  c.height = up(im.naturalHeight);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, 0, 0, c.width, c.height);
  const out = encodeCanvas(c).src;
  return c.width === im.naturalWidth && c.height === im.naturalHeight ? lighter(im.src, out) : out;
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
/** Lit, contrôle et réduit un fichier : { src } (data URL à enregistrer) ou {} (format refusé, fichier illisible, import annulé :
    le message est déjà affiché).
    `scope` : 'body' | 'header' (largeur visée) ; `box()` : place visée { w, h, fit } en px CSS, pour prévenir d'une image floue */
export async function importImage(file, { scope = 'body', box = null } = {}) {
  const fmt = formatOf(file);
  if (!fmt) {
    await alertBox(refusal(file));
    return {};
  }
  if (fmt === 'svg') return importSvg(file);
  let r;
  try {
    r = await readFileImage(file);
  } catch (e) {
    quiet(e, `import d’image (${file.name})`);
    await alertBox(t('Image illisible.'));
    return {};
  }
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
    if (!(await confirmBox(msg, { ok: t('Utiliser quand même') }))) return {};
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

/** SVG : nettoyé (ni script ni ressource externe, taille tirée du viewBox), gardé en vectoriel */
async function importSvg(file) {
  if (file.size > SVG_MAX) {
    await alertBox(t('SVG trop lourd (plus de 2 Mo) : simplifiez-le ou enregistrez-le en PNG.'));
    return {};
  }
  let r = null;
  try {
    r = cleanSvgImage(await file.text());
    if (!r) throw new Error('SVG illisible (pas de racine <svg> ou XML invalide)');
  } catch (e) {
    quiet(e, `import d’un SVG (${file.name})`);
  }
  if (!r) {
    await alertBox(t('Image illisible.'));
    return {};
  }
  return { src: svgDataUrl(r.text) };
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
