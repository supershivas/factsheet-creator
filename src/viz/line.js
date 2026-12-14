/* Courbes : trait 0,5 pt (design system), points remplis de la couleur de la série et cerclés 0,5 pt. */
import { pointFields, pointMark } from './marks.js';
import { VIZ } from '../tokens.js';
import {
  reorderHit,
  heightOf,
  s,
  SW,
  colorRef,
  pxOf,
  fmt,
  drawLegend,
  numVal,
  fitText,
  mw,
  SANS,
  SERIF,
  elColor,
  ticks,
  tickFmt,
  gridOn,
  gridN,
  gridLine,
  scaleTop,
  refVal,
  refTxt,
  refRoom,
  refH,
  typeIn,
  seriesLegend,
  editVal,
  labelLh,
  tagOpt,
  lineInk,
  pickLine,
  withUnit,
  tickStyle,
  serName,
  serPx,
} from './util.js';
import { axesFields, axisTitleFields, refFields, labelAngleField } from './axes.js';
import { t } from '../i18n.js';
import {
  labelNode,
  itemTexts,
  styleOf,
  styledLines,
  drawStyled,
  tagText,
  labelAngle,
  rotLabel,
  rotHeight,
  drawRotLabel,
} from './labelstyle.js';
import { LEGEND_SIDES, legendPlaceFields } from './legendplace.js';
import { labOf, labLeader, labDrag, autoLabels, labGrip } from './placement.js';

/** Valeurs d'origine des traits et des points (aspect d'avant les réglages : trait 0,5 pt, un point rond par valeur, segments droits) */
const LOOK = { lineWidth: 'thin', points: 'all', pointSize: 'medium', curve: 'linear', area: false };
/** épaisseur du trait en multiples de 0,5 pt */
const WIDTH_K = { thin: 1, medium: 2, thick: 3, xthick: 5 };
/** rayon des points en px ; « Moyen » est le rayon d'avant (VIZ.pointR) */
const POINT_R = { small: 3, medium: VIZ.pointR, large: 6.5 };
const AREA_OPACITY = 0.15;
const r2 = (n) => Math.round(n * 100) / 100;

/** Tracé d'une série : segments droits, courbe monotone (aucun dépassement des données, tangentes de Fritsch–Carlson) ou escalier (palier centré sur chaque point) */
export function curvePath(pts, mode) {
  const n = pts.length,
    P = (p) => `${r2(p[0])},${r2(p[1])}`;
  if (!n) return '';
  let d = `M${P(pts[0])}`;
  if (mode === 'step') {
    for (let i = 1; i < n; i++) {
      const mx = (pts[i - 1][0] + pts[i][0]) / 2;
      d += `L${r2(mx)},${r2(pts[i - 1][1])}L${r2(mx)},${r2(pts[i][1])}L${P(pts[i])}`;
    }
    return d;
  }
  if (mode !== 'smooth' || n < 3) {
    for (let i = 1; i < n; i++) d += `L${P(pts[i])}`;
    return d;
  }
  const h = [],
    dl = [];
  for (let i = 0; i < n - 1; i++) {
    h[i] = pts[i + 1][0] - pts[i][0];
    dl[i] = h[i] ? (pts[i + 1][1] - pts[i][1]) / h[i] : 0;
  }
  const m = pts.map((_, i) => (i === 0 ? dl[0] : i === n - 1 ? dl[n - 2] : dl[i - 1] * dl[i] <= 0 ? 0 : (dl[i - 1] + dl[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (!dl[i]) m[i] = m[i + 1] = 0;
    else {
      const a = m[i] / dl[i],
        b = m[i + 1] / dl[i],
        q = a * a + b * b;
      if (q > 9) {
        const k = 3 / Math.sqrt(q);
        m[i] = k * a * dl[i];
        m[i + 1] = k * b * dl[i];
      }
    }
  }
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i],
      [x1, y1] = pts[i + 1];
    d += `C${r2(x0 + h[i] / 3)},${r2(y0 + (m[i] * h[i]) / 3)},${r2(x1 - h[i] / 3)},${r2(y1 - (m[i + 1] * h[i]) / 3)},${r2(x1)},${r2(y1)}`;
  }
  return d;
}

/** Tirets d'une série (`dash: 'dashed'`) proportionnels à l'épaisseur du trait ; null = trait plein */
const dashOf = (sr, lw) => (sr && sr.dash === 'dashed' ? `${r2(4 + 2 * lw)} ${r2(3 + 1.5 * lw)}` : null);

/** Aspect d'origine de la carte « Axes et grille » (courbes d'avant la carte : ligne de base seule) */
const ORIGIN = { grid: false, gridStyle: 'solid', gridTone: 'light', axisValues: false, baseline: true };

export default {
  label: 'Courbes',
  icon: 'chart-line',
  family: 'trend',
  defaults: () => ({
    ratio: '16:9',
    legend: true,
    showValues: false,
    decimals: 0,
    suffix: '',
    zero: true,
    grid: true,
    gridStyle: 'solid',
    gridTone: 'light',
    axisValues: true,
    baseline: true,
    scaleMax: 0,
    gridCount: '0',
    refLine: false,
    refValue: 0,
    refText: '',
    series: [
      { name: `${t('Colonne')} 1`, color: 'blue' },
      { name: `${t('Colonne')} 2`, color: 'yellow' },
    ],
    rows: [
      { label: '2021', v: [20, 45] },
      { label: '2022', v: [34, 40] },
      { label: '2023', v: [52, 38] },
      { label: '2024', v: [60, 49] },
      { label: '2025', v: [78, 55] },
    ],
  }),
  heights: ['ratio', 'fixed', 'fill'],
  /* noms au bout des courbes : les tirer les déplace (`series[j].lab`), reliés au dernier point par un trait */
  edit: {
    start: (hit, o, meta, api, pt0) => (hit.kind === 'lab' && o.legendPos === 'end' ? labDrag((o.series || [])[hit.i], api, pt0) : null),
  },
  actions: [autoLabels('series')],
  textItems: itemTexts(),
  fields: [
    {
      k: 'ratio',
      t: 'select',
      label: 'Format du graphique',
      options: { '2:1': '2:1 (large)', '16:9': '16:9', '3:2': '3:2', '1:1': '1:1 (carré)' },
    },
    ...axesFields(ORIGIN),
    ...axisTitleFields(),
    labelAngleField(),
    ...refFields(),
    {
      k: 'curve',
      g: 'struct',
      t: 'select',
      label: 'Forme du trait',
      options: { linear: 'Droit', smooth: 'Lissé', step: 'En escalier' },
      def: LOOK.curve,
    },
    {
      k: 'points',
      g: 'struct',
      t: 'select',
      label: 'Points',
      options: { all: 'Tous', last: 'Dernier seulement', none: 'Aucun' },
      def: LOOK.points,
    },
    { k: 'area', g: 'struct', t: 'bool', label: 'Aire sous la courbe', def: LOOK.area },
    {
      k: 'lineWidth',
      g: 'dims',
      t: 'select',
      label: 'Épaisseur du trait',
      options: { thin: 'Fin', medium: 'Moyen', thick: 'Épais', xthick: 'Très épais' },
      def: LOOK.lineWidth,
    },
    {
      k: 'pointSize',
      g: 'dims',
      when: (o) => (o.points ?? LOOK.points) !== 'none',
      why: 'Choisissez « Tous » ou « Dernier seulement » pour régler la taille des points.',
      t: 'select',
      label: 'Taille des points',
      options: { small: 'Petit', medium: 'Moyen', large: 'Grand' },
      def: LOOK.pointSize,
    },
    ...pointFields(
      'ink',
      (o) => (o.points ?? LOOK.points) !== 'none',
      'Choisissez « Tous » ou « Dernier seulement » pour régler la forme des points.',
    ),
    { k: 'zero', g: 'axes', t: 'bool', label: 'Axe vertical démarrant à zéro' },
    { k: 'hideLabels', g: 'labels', t: 'bool', label: 'Masquer les libellés de l’axe horizontal' },
    { k: 'legend', g: 'labels', t: 'bool', label: 'Afficher la légende' },
    {
      k: 'legendPos',
      g: 'labels',
      when: (o) => !!o.legend || o.legendPos === 'end',
      why: 'Activez « Afficher la légende » pour choisir sa position.',
      t: 'select',
      label: 'Position de la légende (« En bout de courbe » : nom de chaque colonne écrit après son dernier point, sans légende séparée)',
      options: { bottom: 'En bas', top: 'En haut', end: 'En bout de courbe', ...LEGEND_SIDES },
    },
    ...legendPlaceFields((o) => !!o.legend && o.legendPos !== 'end'),
    { k: 'showValues', g: 'labels', t: 'bool', label: 'Afficher les valeurs' },
    {
      k: 'decimals',
      g: 'labels',
      when: (o) => !!o.showValues || !!o.axisValues,
      why: 'Activez « Afficher les valeurs » ou « Valeurs de l’axe » pour régler ce format.',
      t: 'number',
      label: 'Décimales des valeurs',
      min: 0,
      max: 4,
    },
    {
      k: 'prefix',
      g: 'labels',
      when: (o) => !!o.showValues || !!o.axisValues,
      why: 'Activez « Afficher les valeurs » ou « Valeurs de l’axe » pour régler ce format.',
      t: 'text',
      label: 'Unité avant la valeur (€, $…)',
    },
    {
      k: 'suffix',
      g: 'labels',
      when: (o) => !!o.showValues || !!o.axisValues,
      why: 'Activez « Afficher les valeurs » ou « Valeurs de l’axe » pour régler ce format.',
      t: 'text',
      label: 'Unité après la valeur (%, M€…)',
    },
    { t: 'table', k: 'rows', series: 'series', maxSeries: 4, dash: true, label: 'Données', softBreak: true, rich: true },
  ],
  render(o, W, env) {
    const T = typeIn(env); // styles du document (menu Texte)
    const series = o.series || [],
      rows = o.rows || [],
      n = Math.max(1, rows.length);
    const H = Math.max(120, heightOf(o, W, env, null));
    const capPx = pxOf(T.caption.size),
      numPx = pxOf(T.captionNum.size),
      suffix = o.suffix || '';
    const yT = o.yTitle ? capPx * 1.7 : 0, // titre de l'axe vertical, au-dessus du graphique
      xT = o.xTitle ? capPx * 1.5 : 0; // titre de l'axe horizontal, sous les catégories
    const lw = SW * (WIDTH_K[o.lineWidth] ?? WIDTH_K[LOOK.lineWidth]),
      R = POINT_R[o.pointSize] ?? POINT_R[LOOK.pointSize],
      pointsMode = o.points || LOOK.points,
      curve = o.curve || LOOK.curve;
    const atEnd = o.legendPos === 'end', // noms écrits après le dernier point, sans légende séparée
      legend = !!o.legend && !atEnd;
    /* libellé avec un retour à la ligne saisi (Maj + Entrée dans les données) : sur plusieurs lignes, la place est réservée sous l'axe ;
       sans retour saisi, une ligne réduite pour tenir (dessin d'origine) */
    const labLh = labelLh(capPx),
      brk = rows.map((r) => /\n|\u2028/.test(String(r.label || ''))),
      multi = rows.map((r, i) => (brk[i] ? styledLines(r.label, styleOf(o, r), capPx, T.caption.weight, 1e6) : null)),
      hOf = (l) => l.reduce((a, x) => a + x.lh, 0),
      rot = o.hideLabels ? 0 : labelAngle(o), // libellés tournés (carte Axes et grille)
      rotL = rot ? rows.map((r) => rotLabel(r.label, styleOf(o, r), capPx, T.caption.weight)) : null,
      catMore = o.hideLabels
        ? 0
        : rotL
          ? Math.max(0, Math.max(0, ...rotL.map((L) => rotHeight(L, rot))) + 6 - VIZ.catH)
          : Math.max(0, ...multi.map((l) => (l ? hOf(l) - labLh : 0))),
      catH = o.hideLabels ? 6 : VIZ.catH; // libellés masqués : la place revient au graphique
    const baseY = H - (legend ? VIZ.legendGap + VIZ.legendH : 0) - catH - catMore - xT,
      top = (o.showValues ? VIZ.plotTop : 0) + R + yT,
      plotH = baseY - top - R;
    const ref = refVal(o),
      refText = refTxt(o),
      refW = ref != null ? refRoom(refText, capPx, W) : 0,
      PW = W - refW; // largeur du graphique : le texte du repère est posé après
    const all = rows.flatMap((r) => series.map((_, j) => numVal(r, j)));
    if (ref != null) all.push(ref); // l'échelle s'étend pour inclure le repère
    let lo = o.zero === false ? Math.min(...all) : Math.min(0, ref ?? 0),
      hi = Math.max(...all, lo + 1e-9);
    if (o.zero === false) {
      const pad = (hi - lo) * 0.1 || 1;
      lo -= pad;
      hi += pad;
    }
    hi = scaleTop(o, hi);
    /* graduations : grille et valeurs de l'axe (à gauche, la réserve décale le graphique) */
    const axV = !!o.axisValues,
      grid = gridOn(o),
      base = o.baseline ?? ORIGIN.baseline;
    const tk = grid || axV ? ticks(lo, hi, gridN(o, 5)) : null,
      tickTxt = (v) => withUnit(o, tickFmt(v, tk, env.locale, o.decimals)),
      TK = tickStyle(o, env, capPx);
    let px0 = axV ? Math.max(0, ...tk.out.map((v) => TK.w(tickTxt(v)))) + 8 : 0;
    /* réserve à droite pour les noms : le dernier point est déjà à une demi-case du bord, la réserve ne compte que ce qui dépasse */
    let endR = 0;
    if (atEnd && series.length) {
      const wide = Math.max(...series.map((sr) => mw(sr.name || '', 400, SANS, capPx))),
        k = 1 - 1 / (2 * n);
      endR = Math.min(0.4 * (PW - px0), Math.max(0, (wide + R + 6 - (PW - px0) / (2 * n)) / k));
    }
    let slot = (PW - px0 - endR) / n;
    /* libellés inclinés à 45° : ils descendent vers la gauche ; le graphique se décale pour que le 1er ne sorte pas à gauche */
    for (let pass = 0; rot === 45 && pass < 2; pass++) {
      const pad = Math.max(0, ...rotL.map((L, i) => (L.w + L.lh / 2) * Math.SQRT1_2 - (px0 + slot * (i + 0.5))));
      if (pad < 0.5) break;
      px0 += pad;
      slot = (PW - px0 - endR) / n;
    }
    const xOf = (i) => px0 + slot * (i + 0.5),
      yOf = (v) => baseY - R - ((v - lo) / (hi - lo)) * plotH;
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
    if (tk)
      tk.out.forEach((v) => {
        const y = yOf(v);
        if (grid && !(base && v <= lo)) svg.append(gridLine(o, px0, y, PW, y, env)); // la ligne de base remplace celle du bas de l'échelle
        if (axV) svg.append(TK.text({ x: px0 - 6, y: y + 0.33 * TK.px, 'text-anchor': 'end' }, tickTxt(v)));
      });
    if (base)
      svg.append(
        pickLine(s('line', { x1: px0, y1: baseY, x2: PW, y2: baseY, stroke: lineInk(o, 'axis'), 'stroke-width': SW }), env, 'axis'),
      );
    if (ref != null) refH(svg, yOf(ref), px0, PW, refText, capPx, refW, env, 'refText', lineInk(o, 'ref')); // par-dessus la grille, sous les courbes et les points
    if (o.yTitle)
      svg.append(
        tagOpt(
          s('text', { x: 0, y: capPx, 'font-size': capPx, 'font-weight': 700 }, fitText(o.yTitle, 700, SANS, capPx, W, 0.7).text),
          env,
          'yTitle',
        ),
      );
    if (o.xTitle)
      svg.append(
        tagOpt(
          s(
            'text',
            {
              x: (px0 + PW) / 2,
              y: baseY + catH + catMore + capPx * 1.2,
              'text-anchor': 'middle',
              'font-size': capPx,
              'font-weight': 700,
            },
            fitText(o.xTitle, 700, SANS, capPx, PW - px0, 0.7).text,
          ),
          env,
          'xTitle',
        ),
      );
    const paths = series.map((_, j) =>
      curvePath(
        rows.map((r, i) => [xOf(i), yOf(numVal(r, j))]),
        curve,
      ),
    );
    if (o.area && rows.length > 1)
      // aire sous la courbe, du tracé jusqu'à la ligne de base ; fill-opacity est lu par l'export PDF
      series.forEach((sr, j) =>
        svg.append(
          s('path', {
            d: `${paths[j]}L${r2(xOf(rows.length - 1))},${r2(baseY)}L${r2(xOf(0))},${r2(baseY)}Z`,
            fill: colorRef(sr.color),
            'fill-opacity': AREA_OPACITY,
            stroke: 'none',
          }),
        ),
      );
    series.forEach((sr, j) => {
      const dash = dashOf(sr, lw);
      svg.append(
        s('path', {
          d: paths[j],
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': lw,
          'stroke-linejoin': 'round',
          'stroke-linecap': dash ? 'butt' : 'round',
          'stroke-dasharray': dash,
        }),
      );
    });
    series.forEach((sr, j) =>
      rows.forEach((r, i) => {
        if (pointsMode === 'all' || (pointsMode === 'last' && i === rows.length - 1))
          svg.append(
            pointMark(o, xOf(i), yOf(numVal(r, j)), R, colorRef(elColor(r, j, sr)), {
              'data-color': env.ui ? `rows.${i}.colors.${j}` : null,
              'data-color-base': env.ui ? `series.${j}.color` : null,
            }),
          );
        if (o.showValues) {
          const f = fitText(withUnit(o, fmt(numVal(r, j), env.locale, o.decimals)), 700, SERIF, numPx, slot - 2, 0.5);
          svg.append(
            editVal(
              s(
                'text',
                {
                  x: xOf(i),
                  y: yOf(numVal(r, j)) - R - 3, // au-dessus du point, même sans point
                  'text-anchor': 'middle',
                  'font-size': f.size,
                  'font-weight': 700,
                  style: { fontFamily: 'var(--t-captionNum-family)' },
                },
                f.text,
              ),
              env,
              i,
              j,
            ),
          );
        }
      }),
    );
    rows.forEach((r, i) => {
      if (o.hideLabels) return;
      if (rotL) {
        svg.append(tagText(drawRotLabel(rotL[i], xOf(i), baseY + 4, rot), env, `rows.${i}`));
        return;
      }
      const plain = () => {
        const f = fitText(r.label || '', T.caption.weight, SANS, capPx, slot - 3, 0.6);
        return s(
          'text',
          {
            x: xOf(i),
            y: baseY + VIZ.catH / 2 + 0.33 * f.size + 1,
            'text-anchor': 'middle',
            'font-size': f.size,
            'font-weight': T.caption.weight,
          },
          f.text,
        );
      };
      if (multi[i]) {
        const l = multi[i],
          top = baseY + VIZ.catH / 2 + 1 - labLh / 2; // 1re ligne à sa place d'origine, les suivantes dessous
        svg.append(tagText(drawStyled(l, xOf(i), top + hOf(l) / 2, 'middle'), env, `rows.${i}`));
        return;
      }
      svg.append(
        labelNode({
          env,
          o,
          item: r,
          path: `rows.${i}`,
          text: r.label,
          x: xOf(i),
          yMid: baseY + VIZ.catH / 2 + 1,
          maxW: slot - 3,
          anchor: 'middle',
          basePx: capPx,
          weight: T.caption.weight,
          plain,
        }),
      );
    });
    const endNames = s('g');
    if (atEnd) {
      /* noms après le dernier point, écartés d'une ligne s'ils se chevauchent (de haut en bas, puis remontés s'ils sortent du graphique) */
      const gap = capPx * 1.15,
        x = xOf(rows.length - 1) + R + 4,
        room = Math.max(10, PW - x),
        last = rows[rows.length - 1] || {};
      const lab = series.map((sr, j) => ({ sr, j, y: yOf(numVal(last, j)) })).sort((a, b) => a.y - b.y);
      lab.forEach((l, i) => {
        if (i) l.y = Math.max(l.y, lab[i - 1].y + gap);
      });
      for (let i = lab.length - 1; i >= 0; i--) {
        const maxY = i === lab.length - 1 ? baseY - gap / 2 : lab[i + 1].y - gap;
        if (lab[i].y > maxY) lab[i].y = maxY;
      }
      /* nom déplacé à la main (`series[j].lab`, placement.js) : relié au dernier point par un trait ; posé après les zones de
         réordonnancement pour rester saisissable */
      lab.forEach((l) => {
        const L = labOf(l.sr),
          moved = !!(L.dx || L.dy),
          txt = fitText(l.sr.name || '', 400, SANS, capPx, room, 0.7).text,
          lx = x + L.dx,
          ly = l.y + L.dy,
          P = { x: xOf(rows.length - 1), y: yOf(numVal(last, l.j)) },
          ln = labLeader(P, R, { x: lx < P.x ? lx + mw(txt, 400, SANS, capPx) + 2 : lx - 2, y: ly }, moved),
          node = serName(s('text', { x: lx, y: ly + 0.33 * capPx, 'font-size': capPx, 'font-weight': 400 }, txt), env, o, l.sr, l.j);
        if (ln) endNames.append(ln);
        endNames.append(labGrip(env, l.j, node, lx, ly, mw(txt, 400, SANS, capPx), capPx * 1.4));
      });
    }
    if (legend)
      drawLegend(
        svg,
        seriesLegend(series, env, o),
        H - VIZ.legendH,
        W,
        series.some((sr) => dashOf(sr, lw)) ? { dashOf: (sr) => dashOf(sr, lw), w: lw } : null,
        null,
        T,
      );
    rows.forEach((_, i) => svg.append(reorderHit(env, 'rows', i, 'x', px0 + slot * i, 0, slot, baseY + catH + catMore)));
    svg.append(endNames);
    return { node: svg };
  },
};
