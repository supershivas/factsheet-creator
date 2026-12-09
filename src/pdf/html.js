/* Export PDF — parcours du HTML de la page : fonds (fond perdu par `bleedFor`), bordures, rognage, images, puces, texte, liens.
   `G` = contexte de la page en cours (buildPdf, pdf.js) : document pdf-lib, page, encre, repères, et les fonctions des autres
   modules de la page (painter.js, text.js, images.js, svg.js, html.js), créés dans cet ordre. */
import { STROKE } from '../tokens.js';
import { mix } from './ink.js';
import { pushGraphicsState, fill, popGraphicsState } from 'pdf-lib';
import { parseCss, rectPath, ellipsePath } from './geom.js';

export function makeHtml(G) {
  const {
    drawText,
    drawSvg,
    P,
    bleedFor,
    rectHit,
    resolve,
    flat,
    backdrop,
    painted,
    alphaOps,
    push,
    setFill,
    emitPath,
    ID,
    paint,
    root,
    clipTo,
    svgVec,
    drawSvgImg,
    drawImg,
    pdfx,
    links,
    unclip,
  } = G;

  /* ----- HTML ----- */
  /* A : opacité cumulée des parents (appliquée à chaque objet, texte compris, et non en groupe) */
  const walk = (el, A = 1) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    if (el instanceof SVGSVGElement) {
      drawSvg(el, A);
      return;
    }
    const r = el.getBoundingClientRect(),
      x = r.left - P.left,
      y = r.top - P.top;
    const bg = parseCss(cs.backgroundColor),
      rad = parseFloat(cs.borderTopLeftRadius) || 0,
      opacity = parseFloat(cs.opacity),
      A2 = A * (isNaN(opacity) ? 1 : opacity);
    if (A2 <= 0) return;
    if (bg && bg.a > 0 && r.width > 0 && r.height > 0) {
      const bl = bleedFor(el, r) || { l: 0, r: 0, t: 0, b: 0 },
        probe = rectHit(x, y, r.width, r.height);
      let c = resolve(bg.rgb),
        ba = bg.a * A2;
      if (flat && ba < 0.999) {
        c = mix(c, ba, backdrop(...probe.pt));
        ba = 1;
      }
      painted.push({ hit: probe.hit, c: ba >= 0.999 ? c : mix(c, ba, backdrop(...probe.pt)) });
      const a2 = alphaOps(ba);
      push(pushGraphicsState());
      if (a2) push(a2);
      setFill(c);
      emitPath(rectPath(x - bl.l, y - bl.t, r.width + bl.l + bl.r, r.height + bl.t + bl.b, rad), ID.slice(0, 4).concat([0, 0]));
      push(fill(), popGraphicsState());
    }
    const bw = ['Top', 'Right', 'Bottom', 'Left'].map((sd) => {
      const w0 = parseFloat(cs['border' + sd + 'Width']) || 0;
      return cs['border' + sd + 'Style'] === 'none' || !w0 ? 0 : w0 <= 1.01 ? STROKE.px : w0;
    });
    if (bw.some(Boolean)) {
      const side = (sd, i) => {
        const c = parseCss(cs['border' + sd + 'Color']);
        return c && c.a > 0 ? { w: bw[i], c: resolve(c.rgb), a: c.a * A2 } : null;
      };
      const edge = { pt: [x + r.width / 2, y + Math.max(bw[0], 0.5) / 2] }; // sonde d'aplatissement : sur le trait du haut
      const S = [side('Top', 0), side('Right', 1), side('Bottom', 2), side('Left', 3)];
      if (bw.every((v) => v === bw[0]) && S.every(Boolean) && S.every((s) => s.c.join() === S[0].c.join())) {
        const w = bw[0];
        paint(
          rectPath(x + w / 2, y + w / 2, r.width - w, r.height - w, Math.max(0, rad - w / 2)),
          [1, 0, 0, 1, 0, 0],
          null,
          1,
          S[0].c,
          S[0].a,
          w,
          null,
          0,
          0,
          false,
          edge,
        );
      } else {
        const seg = [
          [x, y + bw[0] / 2, x + r.width, y + bw[0] / 2],
          [x + r.width - bw[1] / 2, y, x + r.width - bw[1] / 2, y + r.height],
          [x, y + r.height - bw[2] / 2, x + r.width, y + r.height - bw[2] / 2],
          [x + bw[3] / 2, y, x + bw[3] / 2, y + r.height],
        ];
        S.forEach((s, i) => {
          if (s)
            paint(
              [
                ['M', seg[i][0], seg[i][1]],
                ['L', seg[i][2], seg[i][3]],
              ],
              [1, 0, 0, 1, 0, 0],
              null,
              1,
              s.c,
              s.a,
              s.w,
              null,
              0,
              0,
              false,
              { pt: [(seg[i][0] + seg[i][2]) / 2, (seg[i][1] + seg[i][3]) / 2] },
            );
        });
      }
    }
    const clipped = cs.overflowX !== 'visible' && el !== root && el.localName !== 'html';
    const prevClip = G.curClip;
    if (clipped) {
      clipTo(rectPath(x, y, r.width, r.height, rad), [1, 0, 0, 1, 0, 0]);
      const c0 = G.curClip || { x: -1e6, y: -1e6, w: 2e6, h: 2e6 },
        x1 = Math.max(c0.x, x),
        y1 = Math.max(c0.y, y);
      G.curClip = {
        x: x1,
        y: y1,
        w: Math.max(0, Math.min(c0.x + c0.w, x + r.width) - x1),
        h: Math.max(0, Math.min(c0.y + c0.h, y + r.height) - y1),
      };
    }
    if (el.localName === 'img') {
      const vec = svgVec.get(el);
      if (vec && (cs.objectFit || 'fill') !== 'cover') drawSvgImg(el, vec, A2);
      else drawImg(el, cs, null, A2);
    }
    if (cs.display === 'list-item' && cs.listStyleType !== 'none') {
      // puce : disque devant la première ligne
      const rg = document.createRange();
      rg.selectNodeContents(el);
      const first = [...rg.getClientRects()].find((q) => q.width > 0);
      const fs = parseFloat(cs.fontSize),
        col = parseCss(cs.color);
      const bx = first ? first.left - P.left - fs * 0.62 : 0,
        by = first ? first.top - P.top + first.height * 0.52 : 0;
      if (first && col)
        paint(ellipsePath(bx, by, fs * 0.17, fs * 0.17), [1, 0, 0, 1, 0, 0], resolve(col.rgb), col.a * A2, null, 1, 0, null, 0, 0, false, {
          pt: [bx, by],
        });
    }
    for (const n of el.childNodes) {
      if (n.nodeType === 3) drawText(n, el, 1, false, A2);
      else if (n.nodeType === 1) walk(n, A2);
    }
    if (!pdfx && el.localName === 'a' && /^(https?:\/\/|mailto:)/i.test(el.getAttribute('href') || '')) {
      // lien : une zone cliquable par ligne de texte
      const rg = document.createRange();
      rg.selectNodeContents(el);
      for (const q of rg.getClientRects())
        if (q.width > 0.5 && q.height > 0.5)
          links.push({ x: q.left - P.left, y: q.top - P.top, w: q.width, h: q.height, url: el.getAttribute('href') });
    }
    if (clipped) unclip();
    G.curClip = prevClip;
  };
  return { walk };
}
