/* Export PDF — SVG des dataviz et des icônes, et SVG d'une <img> écrit en vectoriel.
   `G` = contexte de la page en cours (buildPdf, pdf.js) : document pdf-lib, page, encre, repères, et les fonctions des autres
   modules de la page (painter.js, text.js, images.js, svg.js, html.js), créés dans cet ordre. */
import { parsePath, rectPath, ellipsePath, NUM, mul, parseTransform, parseCss } from './geom.js';

export function makeSvg(G) {
  const { stage, clipTo, svgImg, drawImg, walkText, resolve, flat, svgHit, P, paint, unclip } = G;

  /* ----- SVG ----- */
  const urlRef = (v, root = stage) => {
    const mm = /url\(["']?#([^"')]+)["']?\)/.exec(v || '');
    return mm ? root.querySelector('#' + CSS.escape(mm[1])) : null;
  };
  const shapePath = (el) => {
    const g = (n) => parseFloat(el.getAttribute(n)) || 0,
      tag = el.localName;
    if (tag === 'path') return parsePath(el.getAttribute('d') || '');
    if (tag === 'rect') return rectPath(g('x'), g('y'), g('width'), g('height'), g('rx') || g('ry'), g('ry') || g('rx'));
    if (tag === 'circle') return ellipsePath(g('cx'), g('cy'), g('r'), g('r'));
    if (tag === 'ellipse') return ellipsePath(g('cx'), g('cy'), g('rx'), g('ry'));
    if (tag === 'line')
      return [
        ['M', g('x1'), g('y1')],
        ['L', g('x2'), g('y2')],
      ];
    if (tag === 'polyline' || tag === 'polygon') {
      const n = (el.getAttribute('points') || '').match(NUM) || [];
      const out = [];
      for (let i = 0; i + 1 < n.length; i += 2) out.push([i ? 'L' : 'M', +n[i], +n[i + 1]]);
      if (tag === 'polygon') out.push(['Z']);
      return out;
    }
    return null;
  };
  const svgNode = (el, M, parentAlpha) => {
    const cs = getComputedStyle(el),
      tag = el.localName;
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    if (
      ['defs', 'clippath', 'style', 'title', 'desc', 'mask', 'lineargradient', 'radialgradient', 'filter', 'symbol'].includes(
        tag.toLowerCase(),
      )
    )
      return;
    let N = el.hasAttribute('transform') ? mul(M, parseTransform(el.getAttribute('transform'))) : M;
    const op = parseFloat(cs.opacity),
      alpha = parentAlpha * (isNaN(op) ? 1 : op);
    if (alpha <= 0) return;
    let pushed = 0;
    const cp = urlRef(el.getAttribute('clip-path') || cs.clipPath, el.getRootNode());
    if (cp) {
      const path = [];
      for (const c of cp.children) {
        const sp = shapePath(c);
        if (sp) path.push(...sp);
      }
      if (path.length) {
        clipTo(path, N);
        pushed++;
      }
    }
    if (tag === 'svg' && el.parentNode instanceof SVGElement) {
      // svg imbriqué : fenêtre (x, y, w, h) + viewBox, hors de la fenêtre = rogné
      const x = parseFloat(el.getAttribute('x')) || 0,
        y = parseFloat(el.getAttribute('y')) || 0,
        w = parseFloat(el.getAttribute('width')) || 0,
        h = parseFloat(el.getAttribute('height')) || 0;
      const vb = (el.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
      let Q = mul(N, [1, 0, 0, 1, x, y]);
      if (vb.length === 4 && vb[2] > 0 && vb[3] > 0 && w > 0 && h > 0) {
        const s = Math.min(w / vb[2], h / vb[3]);
        Q = mul(Q, [s, 0, 0, s, (w - vb[2] * s) / 2 - vb[0] * s, (h - vb[3] * s) / 2 - vb[1] * s]);
      }
      if (cs.overflowX !== 'visible' && w && h) {
        clipTo(rectPath(0, 0, w, h), mul(N, [1, 0, 0, 1, x, y]));
        pushed++;
      }
      for (const c of el.children) svgNode(c, Q, alpha);
    } else if (tag === 'g' || tag === 'a' || tag === 'switch') {
      for (const c of el.children) svgNode(c, N, alpha);
    } else if (tag === 'use') {
      // <use> : l'élément référencé à (x, y) ; un <symbol> avec viewBox se cale dans (width, height) comme un svg imbriqué
      const id = (el.getAttribute('href') || el.getAttribute('xlink:href') || '').replace(/^#/, ''),
        root = el.getRootNode(),
        ref = id && root.getElementById ? root.getElementById(id) : null,
        depth = (el.__useDepth || 0) + 1;
      if (ref && depth < 8 && !ref.contains(el)) {
        const at = (k) => parseFloat(el.getAttribute(k)) || 0;
        let Q = mul(N, [1, 0, 0, 1, at('x'), at('y')]);
        const kids = ref.localName === 'symbol' ? [...ref.children] : [ref];
        if (ref.localName === 'symbol') {
          const vb = (ref.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number),
            w = at('width'),
            h = at('height');
          if (vb.length === 4 && vb[2] > 0 && vb[3] > 0 && w > 0 && h > 0) {
            const k = Math.min(w / vb[2], h / vb[3]);
            Q = mul(Q, [k, 0, 0, k, (w - vb[2] * k) / 2 - vb[0] * k, (h - vb[3] * k) / 2 - vb[1] * k]);
          }
        }
        kids.forEach((c) => {
          c.__useDepth = depth;
          svgNode(c, Q, alpha);
          delete c.__useDepth;
        });
      }
    } else if (tag === 'image') {
      const im = svgImg.get(el);
      if (im && im.naturalWidth)
        drawImg(el, { objectFit: 'contain', objectPosition: '50% 50%' }, { img: im, rect: el.getBoundingClientRect() }, alpha);
    } else if (tag === 'text') {
      const sc = el.getScreenCTM ? (el.getScreenCTM() || { a: 1 }).a : 1;
      walkText(el, sc, true, alpha);
    } else {
      const path = shapePath(el);
      if (path) {
        const f = parseCss(cs.fill),
          s = parseCss(cs.stroke),
          fillC = f && f.a > 0 ? resolve(f.rgb) : null,
          strokeC = s && s.a > 0 ? resolve(s.rgb) : null;
        const dash = (cs.strokeDasharray || 'none') === 'none' ? null : (cs.strokeDasharray.match(NUM) || []).map(Number);
        const fo = parseFloat(cs.fillOpacity),
          so = parseFloat(cs.strokeOpacity); // fill-opacity: 0 = invisible (pas de repli sur 1)
        const probe = flat
          ? svgHit(el) || { pt: ((b) => [b.left - P.left + b.width / 2, b.top - P.top + b.height / 2])(el.getBoundingClientRect()) }
          : null;
        paint(
          path,
          N,
          fillC,
          (isNaN(fo) ? 1 : fo) * (f ? f.a : 1) * alpha,
          strokeC,
          (isNaN(so) ? 1 : so) * (s ? s.a : 1) * alpha,
          parseFloat(cs.strokeWidth) || 0,
          dash,
          { round: 1, square: 2 }[cs.strokeLinecap] || 0,
          { round: 1, bevel: 2 }[cs.strokeLinejoin] || 0,
          cs.fillRule === 'evenodd',
          probe,
        );
      }
    }
    while (pushed--) unclip();
  };
  const drawSvg = (el, A = 1) => {
    const r = el.getBoundingClientRect(),
      vb =
        el.viewBox && el.viewBox.baseVal && el.viewBox.baseVal.width
          ? el.viewBox.baseVal
          : { x: 0, y: 0, width: r.width, height: r.height };
    const sx = r.width / vb.width,
      sy = r.height / vb.height,
      M = [sx, 0, 0, sy, r.left - P.left - vb.x * sx, r.top - P.top - vb.y * sy],
      cs = getComputedStyle(el);
    const clipIt = cs.overflowX !== 'visible';
    if (clipIt) clipTo(rectPath(vb.x, vb.y, vb.width, vb.height), M);
    const op = parseFloat(cs.opacity),
      alpha = A * (isNaN(op) ? 1 : op);
    if (alpha > 0) for (const c of el.children) svgNode(c, M, alpha);
    if (clipIt) unclip();
  };

  /* ----- SVG d'une <img>, en vectoriel : posé dans une racine fantôme (ses styles par classe ne débordent pas) à la place de l'image,
         calé comme le navigateur l'affiche (viewBox centrée, proportions gardées) ----- */
  const drawSvgImg = (img, src, A) => {
    const r = img.getBoundingClientRect(),
      S = stage.getBoundingClientRect(),
      host = document.createElement('div'),
      sv = src.cloneNode(true);
    Object.assign(host.style, {
      position: 'absolute',
      left: r.left - S.left + 'px',
      top: r.top - S.top + 'px',
      width: r.width + 'px',
      height: r.height + 'px',
    });
    sv.setAttribute('width', '100%');
    sv.setAttribute('height', '100%');
    host.attachShadow({ mode: 'open' }).append(sv);
    stage.append(host);
    try {
      const b = sv.getBoundingClientRect(),
        vbv = (sv.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number),
        vb = vbv.length === 4 && vbv[2] > 0 && vbv[3] > 0 ? vbv : [0, 0, b.width, b.height],
        fill = /^\s*none/.test(sv.getAttribute('preserveAspectRatio') || ''),
        kx = b.width / vb[2],
        ky = b.height / vb[3],
        k = Math.min(kx, ky),
        M = fill
          ? [kx, 0, 0, ky, b.left - P.left - vb[0] * kx, b.top - P.top - vb[1] * ky]
          : [k, 0, 0, k, b.left - P.left + (b.width - vb[2] * k) / 2 - vb[0] * k, b.top - P.top + (b.height - vb[3] * k) / 2 - vb[1] * k];
      for (const c of sv.children) svgNode(c, M, A);
    } finally {
      host.remove();
    }
  };
  return { svgNode, drawSvg, drawSvgImg };
}
