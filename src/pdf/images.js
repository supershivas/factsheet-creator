/* Export PDF — images : rastérisées à la résolution demandée, converties dans l'espace du PDF (canal alpha = masque, aplati en PDF/X-1a).
   `G` = contexte de la page en cours (buildPdf, pdf.js) : document pdf-lib, page, encre, repères, et les fonctions des autres
   modules de la page (painter.js, text.js, images.js, svg.js, html.js), créés dans cet ordre. */
import { rgbaToInkImage } from './ink.js';
import { pushGraphicsState, concatTransformationMatrix, drawObject, popGraphicsState } from 'pdf-lib';
import { KX, KY } from './geom.js';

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
      sc = /^data:image\/svg\+xml|\.svg(\?|#|$)/i.test(el.currentSrc || el.src || '') ? svgScale : SCALE,
      cw = Math.max(1, Math.min(4000, Math.round(r.width * sc))),
      ch = Math.max(1, Math.min(4000, Math.round(r.height * sc)));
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
      ref = pdf.context.register(pdf.context.flateStream(cm, dict));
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
