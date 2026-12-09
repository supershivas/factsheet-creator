/* Export PDF — images : rastérisées à la résolution demandée, converties dans l'espace du PDF (canal alpha = masque, aplati en PDF/X-1a).
   `G` = contexte de la page en cours (buildPdf, pdf.js) : document pdf-lib, page, encre, repères, et les fonctions des autres
   modules de la page (painter.js, text.js, images.js, svg.js, html.js), créés dans cet ordre. */
import { rgbaToInkImage } from './ink.js';
import { pushGraphicsState, concatTransformationMatrix, drawObject, popGraphicsState } from 'pdf-lib';
import { KX, KY } from './geom.js';
import { encodeJpeg } from './jpeg.js';

/** Photo (source JPEG) : gardée en JPEG dans le PDF (DCTDecode, qualité 90), bien plus légère qu'en Flate ; le reste (PNG, logos,
    aplats, SVG rastérisés) reste en Flate, sans perte ni artefacts sur les bords nets */
export const isPhotoSrc = (src) => /^data:image\/jpe?g[;,]|\.jpe?g(\?|#|$)/i.test(src || '');
export const JPEG_QUALITY = 90;
/** Plus grand côté d'une image rastérisée : au-delà, le canvas du navigateur peut échouer. Jamais en dessous de la résolution demandée
    (600 ppp sur une page A4 = 4 962 px) : seul le suréchantillonnage des SVG est borné plus bas (SVG_PX). */
const MAX_PX = 12000,
  SVG_PX = 4000;

export function makeImages(G) {
  const { bleedFor, svgScale, SCALE, P, flat, backdrop, imgCache, ink, pdf, page, toPt, alphaOps, push } = G;

  /* ----- images ----- */
  const drawImg = (el0, cs, ov, alpha = 1) => {
    const el = ov ? ov.img : el0;
    let r = ov ? ov.rect : el0.getBoundingClientRect();
    /* image de fond (header) : déborde dans le fond perdu comme un fond de couleur, recadrée sur la zone agrandie */
    const bl = !ov && el0.classList && el0.classList.contains('bleed-img') ? bleedFor(el0) : null;
    if (bl) r = { left: r.left - bl.l, top: r.top - bl.t, width: r.width + bl.l + bl.r, height: r.height + bl.t + bl.b };
    if (r.width < 0.5 || r.height < 0.5 || !el.naturalWidth) return;
    const fit = cs.objectFit || 'fill',
      src = el.currentSrc || el.src || '',
      svg = /^data:image\/svg\+xml|\.svg(\?|#|$)/i.test(src),
      sc = svg ? svgScale : SCALE,
      /* SVG rastérisé 4 fois plus fin que la résolution demandée, borné à SVG_PX, mais jamais sous cette résolution */
      side = (v) =>
        Math.max(1, Math.min(MAX_PX, svg ? Math.max(Math.round(v * SCALE), Math.min(SVG_PX, Math.round(v * sc))) : Math.round(v * sc))),
      cw = side(r.width),
      ch = side(r.height),
      photo = !svg && isPhotoSrc(src);
    const x0 = r.left - P.left,
      y0 = r.top - P.top,
      B = flat ? backdrop(x0 + r.width / 2, y0 + r.height / 2) : null; // X-1a : image posée à plat sur son fond
    const key = `${el.currentSrc}|${cw}|${ch}|${fit}|${cs.objectPosition}|${flat ? alpha + '|' + B.join() : ''}`;
    let ref = imgCache.get(key);
    if (!ref) {
      const cv = document.createElement('canvas');
      cv.width = cw;
      cv.height = ch;
      const g = cv.getContext('2d'),
        iw = el.naturalWidth,
        ih = el.naturalHeight;
      let dw = cw,
        dh = ch;
      if (fit === 'cover' || fit === 'contain' || fit === 'scale-down') {
        const k = (fit === 'cover' ? Math.max : Math.min)(cw / iw, ch / ih);
        dw = iw * k;
        dh = ih * k;
      } else if (fit === 'none') {
        dw = iw * sc;
        dh = ih * sc;
      }
      const pos = (cs.objectPosition || '50% 50%').split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
      g.imageSmoothingQuality = 'high'; // image réduite : rééchantillonnage soigné (crénelage des logos en PNG)
      g.drawImage(el, (cw - dw) * pos[0], (ch - dh) * (pos[1] ?? 0.5), dw, dh);
      const { cm, al, hasAlpha } = rgbaToInkImage(g.getImageData(0, 0, cw, ch).data, cw, ch, ink),
        n = ink.n;
      if (flat && (hasAlpha || alpha < 0.999))
        for (let i = 0; i < al.length; i++) {
          const a = (al[i] / 255) * alpha;
          for (let k = 0; k < n; k++) cm[i * n + k] = Math.round(a * cm[i * n + k] + (1 - a) * B[k] * 255);
        }
      const dict = { Type: 'XObject', Subtype: 'Image', Width: cw, Height: ch, ColorSpace: ink.space, BitsPerComponent: 8 };
      if (hasAlpha && !flat)
        dict.SMask = pdf.context.register(
          pdf.context.flateStream(al, {
            Type: 'XObject',
            Subtype: 'Image',
            Width: cw,
            Height: ch,
            ColorSpace: 'DeviceGray',
            BitsPerComponent: 8,
          }),
        );
      ref = pdf.context.register(
        photo
          ? pdf.context.stream(encodeJpeg(cm, cw, ch, n, JPEG_QUALITY), { ...dict, Filter: 'DCTDecode' })
          : pdf.context.flateStream(cm, dict),
      );
      imgCache.set(key, ref);
    }
    const name = page.node.newXObject('Img', ref),
      [x, y] = toPt(r.left - P.left, r.bottom - P.top),
      a = alphaOps(alpha);
    push(pushGraphicsState());
    if (a) push(a);
    push(concatTransformationMatrix(r.width * KX, 0, 0, r.height * KY, x, y), drawObject(name), popGraphicsState());
  };
  return { drawImg };
}
