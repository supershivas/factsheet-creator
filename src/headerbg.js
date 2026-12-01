/* Image de fond du header (`doc.header.bgImage` = { src, name, w, h }, affichée si `doc.header.bgImageOn`, cadrage vertical `bgPos` 0–100 %).
   Posée sous le texte, recouvre tout le header (object-fit: cover) ; à l'export PDF elle déborde dans le fond perdu comme le fond du header
   (classe `bleed-img`, pdf.js). À l'import, l'image est contrôlée : définition effective (ppp) une fois cadrée sur le header fond perdu compris,
   comparée à 300 ppp (impression) et 150 ppp (minimum lisible) ; en dessous, on prévient avant d'importer. Une image plus grande que
   nécessaire est réduite à 300 ppp (stockage du document). */
import { PAGE } from './tokens.js';
import { BLEED_MM } from './export.js';
import { t } from './i18n.js';
import { alertBox, confirmBox } from './dialogs.js';

const PX_MM = 25.4 / 96; // 1 px CSS = 0,2646 mm
export const HEADER_H = 240; // hauteur du header (px CSS, doc.css `.hd`)
/** Format du header à couvrir, fond perdu compris (haut, gauche, droite) */
export const HEADER_MM = { w: PAGE.w * PX_MM + 2 * BLEED_MM, h: HEADER_H * PX_MM + BLEED_MM };
export const PRINT_DPI = 300;
export const MIN_DPI = 150;
/** pixels nécessaires pour une définition donnée */
export const needPx = (dpi = PRINT_DPI) => ({ w: Math.ceil((HEADER_MM.w / 25.4) * dpi), h: Math.ceil((HEADER_MM.h / 25.4) * dpi) });

/** Définition effective d'une image de w × h px cadrée (cover) sur le header, et part de l'image coupée par le cadrage */
export function analyzeHeaderImage(w, h) {
  const kx = w / (HEADER_MM.w / 25.4),
    ky = h / (HEADER_MM.h / 25.4),
    dpi = Math.floor(Math.min(kx, ky)), // le côté qui doit s'étirer le plus fixe la définition
    shown = Math.min(kx, ky) / Math.max(kx, ky); // part de l'image gardée dans l'autre sens
  return { dpi, crop: Math.round((1 - shown) * 100), ok: dpi >= PRINT_DPI, poor: dpi < MIN_DPI };
}
/** Phrase de qualité affichée sous l'image */
export function qualityText(img) {
  if (!img || !img.w) return '';
  const a = analyzeHeaderImage(img.w, img.h),
    n = needPx();
  const head = `${img.w} × ${img.h} px · ${a.dpi} ${t('ppp')}`;
  if (a.ok) return `${head} — ${t('assez pour l’impression (300 ppp)')}`;
  return `${head} — ${t(a.poor ? 'trop peu : l’image sera floue' : 'convient à l’écran, juste pour l’impression')} (${t('il faut')} ${n.w} × ${n.h} px)`;
}

const readFileImage = (file) =>
  new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      const im = new Image();
      im.onerror = rej;
      im.onload = () => res(im);
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });

/** Choisit un fichier, le contrôle, et l'enregistre comme image de fond du header ; true si une image a été posée */
export function pickHeaderBg(H) {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/png,image/jpeg,image/webp';
    inp.addEventListener('change', async () => {
      const f = inp.files[0];
      if (!f) return resolve(false);
      let im;
      try {
        im = await readFileImage(f);
      } catch (e) {
        await alertBox(t('Image illisible.'));
        return resolve(false);
      }
      const w = im.naturalWidth,
        h = im.naturalHeight,
        a = analyzeHeaderImage(w, h),
        n = needPx();
      if (!a.ok) {
        const msg = [
          `${t('Image de fond du header')} — ${w} × ${h} px, ${a.dpi} ${t('ppp')} ${t('une fois cadrée sur le header')}.`,
          `${t('Pour l’impression (300 ppp), il faut au moins')} ${n.w} × ${n.h} px.`,
          a.poor ? t('En dessous de 150 ppp, l’image sera floue, même à l’écran.') : t('Elle conviendra à l’écran et aux exports légers.'),
        ].join('\n');
        if (!(await confirmBox(msg, { ok: t('Utiliser quand même') }))) return resolve(false);
      }
      if (a.crop > 50) {
        const ok = await confirmBox(
          `${t('L’image est très différente du format du header')} (${Math.round(HEADER_MM.w)} × ${Math.round(HEADER_MM.h)} mm) : ${a.crop} % ${t('en sera coupé.')}`,
          { ok: t('Utiliser quand même') },
        );
        if (!ok) return resolve(false);
      }
      /* plus grande que nécessaire : réduite à 300 ppp (cadrée en entier), pour garder le document léger */
      const k = Math.min(1, Math.max(n.w / w, n.h / h)),
        cw = Math.round(w * k),
        ch = Math.round(h * k),
        cv = document.createElement('canvas');
      cv.width = cw;
      cv.height = ch;
      const g = cv.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(im, 0, 0, cw, ch);
      const src = /png|webp/.test(f.type) ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.9);
      H.bgImage = { src, name: f.name.replace(/\.[^.]+$/, ''), w: cw, h: ch };
      H.bgImageOn = true;
      resolve(true);
    });
    inp.click();
  });
}
