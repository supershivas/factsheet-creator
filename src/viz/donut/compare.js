/* Anneau — comparaison : deux anneaux côte à côte (`value` puis `value2` de chaque segment). */
import { VIZ, TYPE } from '../../tokens.js';
import { s, SW, colorRef, pxOf, SANS, richLines, drawRich, typeIn, radiusOf, tagOpt } from '../util.js';
import { LEAD, hasLabel } from './shared.js';
import { labelSpecs, labelSpec } from './labels.js';

/** Comparaison : deux anneaux côte à côte (valeurs `value` puis `value2` de chaque segment), chacun avec son titre et ses libellés.
    Le 2e part du même angle que le 1er (mêmes catégories au même endroit) ; « surface proportionnelle » rétrécit celui du plus petit total. */
export function renderCompare(o, W, env, render) {
  const T = typeIn(env),
    gapX = (env.rc && env.rc.gutter) || 18,
    hw = Math.max(60, (W - gapX) / 2);
  const segs = o.segments || [];
  const half = (k) => ({
    ...o,
    _sub: true,
    _half: k, // 1er ou 2e camembert : côtés des libellés gardés à part pendant la rotation (stickySide)
    ringX: 0,
    segments: segs.map((g) => ({
      ...g,
      value: k ? (g.value2 ?? g.value) : g.value, // 2e valeur vide = celle du 1er camembert (le 2e apparaît tout de suite)
      title: k && String(g.title2 || '').trim() ? g.title2 : g.title,
    })),
  });
  const A = half(0),
    B = half(1);
  const sum = (x) => x.segments.reduce((a, g) => a + Math.max(0, +g.value || 0), 0),
    tA = sum(A),
    tB = sum(B);
  if (o.cmpScale === 'area' && tA > 0 && tB > 0) {
    if (tA > tB) B._k = Math.sqrt(tB / tA);
    else A._k = Math.sqrt(tA / tB);
  }
  /* légende commune (`cmpLegend` : top | bottom | left | right) : camemberts sans libellés ni traits, une seule légende classique
     (pastille + texte de chaque segment, son titre s'il n'a pas de texte) ; `each` (défaut) = libellés de chaque camembert */
  const pos = ['top', 'bottom', 'left', 'right'].includes(o.cmpLegend) ? o.cmpLegend : null;
  const BODY = pxOf(T.body.size),
    LH = Math.round(((LEAD[o.leading] || LEAD.normal) * (T.body.size / TYPE.body.size)) / 1.5) * 1.5;
  const LS = labelSpecs(o, T, LH, env);
  const legItems = pos
    ? segs
        .filter((g) => (+g.value > 0 || +g.value2 > 0) && hasLabel(g))
        .map((g) => ({ g, chan: String(g.text || '').trim() ? 'text' : 'title' }))
    : [];
  const sw = VIZ.legendSwatch,
    tx = sw + VIZ.iconGap;
  const side = pos === 'left' || pos === 'right';
  const natW = Math.max(0, ...legItems.map((it) => Math.max(0, ...LS.lines(it.g, it.chan, 1e6).map((l) => l.w)))) + tx;
  const legW = side ? Math.max(120, Math.min(W * 0.4, natW)) : W;
  /* légende : colonnes (en haut ou en bas, autant que la largeur en permet) ou une seule colonne (à gauche ou à droite) */
  const cols = side ? 1 : Math.max(1, Math.min(legItems.length, Math.floor((W + gapX) / (Math.min(natW, 260) + gapX)))),
    colW = (legW - (cols - 1) * gapX) / cols;
  const placed = legItems.map((it) => {
    const lines = LS.lines(it.g, it.chan, Math.max(24, colW - tx), `segments.${segs.indexOf(it.g)}`);
    return { ...it, lines, h: lines.reduce((a, l) => a + l.lh, 0) };
  });
  const rowsH = [];
  placed.forEach((it, n) => {
    const r = Math.floor(n / cols);
    rowsH[r] = Math.max(rowsH[r] || 0, it.h);
  });
  const legH = rowsH.reduce((a, h) => a + h, 0) + Math.max(0, rowsH.length - 1) * VIZ.blockGap;
  /* zone des camemberts */
  const areaW = side && placed.length ? Math.max(120, W - legW - gapX * 2) : W,
    areaX = pos === 'left' && placed.length ? legW + gapX * 2 : 0,
    pw = Math.max(60, (areaW - gapX) / 2);
  if (pos) A.layout = B.layout = 'none';
  const rA = render(A, pw, env);
  B.orient = 'manual';
  B.startAngle = rA.meta ? rA.meta.start : 0;
  const rB = render(B, pw, env);
  /* titres des deux camemberts (ex. 2024 / 2025), au-dessus, dans le style choisi */
  const st = o.cmpTitleStyle || 'caption',
    spec =
      st === 'caption'
        ? { size: pxOf(T.caption.size), lh: T.caption.lh, family: SANS, weight: 400, bold: true }
        : st === 'bold'
          ? { size: BODY, lh: T.bodyBold.lh, family: SANS, weight: 400, bold: true }
          : labelSpec(T, 'subsection', T.body.lh, true);
  const tl = [o.cmpTitle1, o.cmpTitle2].map((x) => (String(x || '').trim() ? richLines(x, spec, pw) : []));
  const th = Math.max(...tl.map((l) => l.reduce((a, x) => a + x.lh, 0)));
  const titleH = th ? th + VIZ.blockGap : 0;
  const hOf = (r) => (r && r.node ? +r.node.getAttribute('height') || 0 : 0);
  const pieH = titleH + Math.max(hOf(rA), hOf(rB));
  const legGap = placed.length && !side ? env.rc.gap.subsectionTitle * 2 : 0,
    pieY = pos === 'top' && placed.length ? legH + legGap : 0,
    legY = !placed.length ? 0 : pos === 'top' ? 0 : pos === 'bottom' ? pieH + legGap : Math.max(0, (pieH - legH) / 2 + titleH / 2),
    legX = pos === 'right' ? W - legW : 0;
  const H = Math.ceil(side ? Math.max(pieH, legY + legH) : pieH + (placed.length ? legH + legGap : 0));
  const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
  [rA, rB].forEach((r, k) => {
    const x = areaX + (k ? areaW - pw : 0);
    if (tl[k].length) svg.append(tagOpt(drawRich(tl[k], x, pieY), env, `cmpTitle${k + 1}`));
    if (!r || !r.node) return;
    const g = s('g', { transform: `translate(${x} ${pieY + titleH})` });
    g.append(...r.node.childNodes);
    g.querySelectorAll('[data-hit]').forEach((n) => n.removeAttribute('data-hit')); // pas de glisser dans la comparaison : réglages par les champs
    svg.append(g);
  });
  if (placed.length) {
    const lg = s('g', { class: 'cmp-legend' });
    let y = legY;
    placed.forEach((it, n) => {
      const c = n % cols,
        r = Math.floor(n / cols),
        x = legX + c * (colW + gapX);
      if (c === 0 && r > 0) y += rowsH[r - 1] + VIZ.blockGap;
      const lh0 = it.lines.length ? it.lines[0].lh : LH;
      lg.append(
        s('rect', {
          'data-color': env.ui ? `segments.${segs.indexOf(it.g)}.color` : null,
          x: x + SW / 2,
          y: y + (lh0 - sw) / 2 + SW / 2,
          width: sw - SW,
          height: sw - SW,
          rx: radiusOf(env),
          fill: colorRef(it.g.color),
          stroke: 'currentColor',
          'stroke-width': SW,
        }),
        drawRich(it.lines, x + tx, y),
      );
    });
    svg.append(lg);
  }
  return { node: svg };
}
