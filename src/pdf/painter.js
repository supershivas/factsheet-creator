/* Export PDF — tracés de la page : opérateurs en attente, transparence, remplissage et contour, rognage, surfaces déjà peintes (aplatissement PDF/X-1a).
   `G` = contexte de la page en cours (buildPdf, pdf.js) : document pdf-lib, page, encre, repères, et les fonctions des autres
   modules de la page (painter.js, text.js, images.js, svg.js, html.js), créés dans cet ordre. */
import { mix } from './ink.js';
import {
  setGraphicsState,
  moveTo,
  lineTo,
  appendBezierCurve,
  closePath,
  pushGraphicsState,
  PDFOperator,
  PDFOperatorNames,
  fill,
  setLineWidth,
  setLineCap,
  setLineJoin,
  setDashPattern,
  stroke,
  popGraphicsState,
  clip,
  endPath,
} from 'pdf-lib';
import { apply, mul, KX, KY } from './geom.js';

export function makePainter(G) {
  const { page, flat, gsCache, pdf, base, ink, P } = G;

  const ops = [];
  const push = (...o) => ops.push(...o);
  const flush = () => {
    if (ops.length) {
      page.pushOperators(...ops);
      ops.length = 0;
    }
  };
  const alphaOps = (a, A = a) => {
    if (flat || (a >= 0.999 && A >= 0.999)) return null;
    const k = a.toFixed(3) + '|' + A.toFixed(3);
    if (!gsCache.has(k)) {
      const d = pdf.context.obj({ Type: 'ExtGState', ca: a, CA: A });
      gsCache.set(k, page.node.newExtGState('GS', d));
    }
    return setGraphicsState(gsCache.get(k));
  };
  const toPt = (x, y) => apply(base, x, y);
  const setFill = (c) => push(ink.fill(c)),
    setStroke = (c) => push(ink.stroke(c));
  /* chemins : liste de commandes en coordonnées utilisateur, transformées par M (utilisateur → px de page) */
  const emitPath = (path, M) => {
    const T = mul(base, M),
      pt = (x, y) => apply(T, x, y);
    for (const s of path) {
      if (s[0] === 'M') push(moveTo(...pt(s[1], s[2])));
      else if (s[0] === 'L') push(lineTo(...pt(s[1], s[2])));
      else if (s[0] === 'C') push(appendBezierCurve(...pt(s[1], s[2]), ...pt(s[3], s[4]), ...pt(s[5], s[6])));
      else push(closePath());
    }
  };
  const paint = (path, M, fillC, fillA, strokeC, strokeA, sw, dash, cap, join, evenodd, probe) => {
    if (!fillC && !strokeC) return;
    if (flat && probe) {
      if (fillC && fillA < 0.999) {
        fillC = mix(fillC, fillA, backdrop(...probe.pt));
        fillA = 1;
      }
      if (strokeC && strokeA < 0.999) {
        strokeC = mix(strokeC, strokeA, backdrop(...probe.pt));
        strokeA = 1;
      }
    }
    if (fillC && probe && probe.hit) painted.push({ hit: probe.hit, c: fillA >= 0.999 ? fillC : mix(fillC, fillA, backdrop(...probe.pt)) });
    const swM = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) * Math.sqrt(KX * KY); // largeur de trait en points
    push(pushGraphicsState());
    const a = alphaOps(fillC ? fillA : 1, strokeC ? strokeA : 1);
    if (a) push(a);
    if (fillC) {
      setFill(fillC);
      emitPath(path, M);
      push(evenodd ? PDFOperator.of(PDFOperatorNames.FillEvenOdd) : fill());
    }
    if (strokeC && sw > 0) {
      setStroke(strokeC);
      push(setLineWidth(sw * swM));
      if (cap) push(setLineCap(cap));
      if (join) push(setLineJoin(join));
      if (dash && dash.length)
        push(
          setDashPattern(
            dash.map((v) => v * swM),
            0,
          ),
        );
      emitPath(path, M);
      push(stroke());
    }
    push(popGraphicsState());
  };
  const ID = [1, 0, 0, 1, -P.left, -P.top]; // px écran → px page
  /* surfaces déjà peintes (de bas en haut) : ce qu'il y a sous un point, pour aplatir une transparence (PDF/X-1a) */
  const painted = [];
  const backdrop = (x, y) => {
    for (let i = painted.length - 1; i >= 0; i--) if (painted[i].hit(x, y)) return painted[i].c;
    return ink.white;
  };
  const rectHit = (x, y, w, h) => ({ pt: [x + w / 2, y + h / 2], hit: (px, py) => px >= x && px <= x + w && py >= y && py <= y + h });
  /* forme SVG : test « point dans le remplissage » de l'API SVG, point de sonde à l'intérieur de la forme */
  const svgHit = (el) => {
    const ctm = el.getScreenCTM && el.getScreenCTM();
    if (!ctm || !el.isPointInFill) return null;
    const inv = ctm.inverse(),
      hit = (x, y) => {
        try {
          return el.isPointInFill(new DOMPoint(x + P.left, y + P.top).matrixTransform(inv));
        } catch (e) {
          return false;
        }
      };
    const b = el.getBoundingClientRect(),
      x0 = b.left - P.left,
      y0 = b.top - P.top;
    let pt = [x0 + b.width / 2, y0 + b.height / 2];
    if (!hit(...pt))
      for (let i = 1; i < 6; i++)
        for (let j = 1; j < 6; j++) {
          const q = [x0 + (b.width * i) / 6, y0 + (b.height * j) / 6];
          if (hit(...q)) {
            pt = q;
            i = j = 6;
          }
        }
    return { pt, hit };
  };
  let clips = 0;
  const clipTo = (path, M) => {
    push(pushGraphicsState());
    emitPath(path, M);
    push(clip(), endPath());
    clips++;
  };
  const unclip = () => {
    push(popGraphicsState());
    clips--;
  };
  return { push, flush, alphaOps, toPt, setFill, setStroke, emitPath, paint, ID, painted, backdrop, rectHit, svgHit, clipTo, unclip };
}
