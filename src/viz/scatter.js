/* Nuage de points / bulles : x, y, taille facultative, groupe facultatif (une couleur par groupe). */
import { VIZ } from '../tokens.js';
import {
  s,
  SW,
  colorRef,
  pxOf,
  mw,
  SANS,
  layoutLegend,
  drawLegendWrap,
  fitText,
  heightOf,
  autoColor,
  ticks,
  tickFmt,
  gridN,
  gridLine,
  scaleTop,
  refVal,
  refTxt,
  refRoom,
  refH,
  refV,
  typeIn,
  tagOpt,
  lineInk,
  pickLine,
  withUnit,
  tickStyle,
} from './util.js';
import { axesFields, axisTitleFields, refFieldsXY } from './axes.js';
import { t } from '../i18n.js';
import { labelNode, itemTexts, styleOf, nodeKey } from './labelstyle.js';
import { LEGEND_SIDES, legendPlaceFields } from './legendplace.js';
import { labOf, labLeader, labDrag, autoLabels, labGrip } from './placement.js';

/** Aspect d'origine de la carte « Axes et grille » (nuage d'avant la carte : lignes horizontales en pointillé, valeurs et axes affichés) */
const ORIGIN = { grid: 'h', gridStyle: 'dotted', gridTone: 'normal', axisValues: true, baseline: true };

/** rayon des points sans colonne « Taille » ; « Moyen » = VIZ.pointR × 1,4, le rayon d'avant */
const POINT_R = { small: 4, medium: VIZ.pointR * 1.4, large: 9 };
const sized = (o) => (o.rows || []).some((r) => +r.size > 0);

export default {
  label: 'Nuage de points',
  /** nom d'un groupe réécrit dans l'aperçu (légende) : toutes les lignes du groupe suivent */
  renameNode(o, key, name) {
    for (const r of o.rows || []) if (String(r.group || '').trim() === key) r.group = name;
  },
  icon: 'chart-dots',
  family: 'compare',
  defaults: () => ({
    ratio: '3:2',
    zeroX: false,
    zeroY: false,
    showLabels: false,
    legend: true,
    maxR: 14,
    xTitle: 'GDP per capita (k€)',
    yTitle: 'Life expectancy',
    decimals: 0,
    suffix: '',
    ...ORIGIN,
    scaleMax: 0,
    gridCount: '0',
    refLineX: false,
    refX: 0,
    refTextX: '',
    refLineY: false,
    refY: 0,
    refTextY: '',
    rows: [
      ['France', 'Europe', 38, 82.5, 67],
      ['Germany', 'Europe', 44, 81.1, 83],
      ['Poland', 'Europe', 17, 77.5, 38],
      ['Japan', 'Asia', 35, 84.5, 125],
      ['India', 'Asia', 2.4, 70.8, 1400],
      ['China', 'Asia', 12, 78.2, 1410],
      ['Nigeria', 'Africa', 2.1, 53.9, 223],
      ['Egypt', 'Africa', 3.6, 71.8, 112],
      ['Brazil', 'Americas', 8.9, 75.9, 215],
    ].map(([label, group, x, y, size]) => ({ label, group, x, y, size })),
  }),
  heights: ['ratio', 'fixed', 'fill'],
  /* tirer le nom d'un point le déplace (`lab`), relié à son point par un trait ; « Positions auto » les remet en place */
  edit: { start: (hit, o, meta, api, pt0) => (hit.kind === 'lab' ? labDrag((o.rows || [])[hit.i], api, pt0) : null) },
  editHint: 'Glisser le nom d’un point pour le déplacer (un trait le relie à son point) · cliquer un point ou un nom pour le régler',
  actions: [autoLabels()],
  textItems: itemTexts('rows', 'label', 'Point'),
  fields: [
    {
      k: 'ratio',
      t: 'select',
      label: 'Format du graphique',
      options: { '2:1': '2:1 (large)', '16:9': '16:9', '3:2': '3:2', '1:1': '1:1 (carré)' },
    },
    ...axesFields(ORIGIN, { sides: true }),
    ...axisTitleFields(),
    ...refFieldsXY(),
    { k: 'zeroX', g: 'axes', t: 'bool', label: 'Axe horizontal démarrant à zéro' },
    { k: 'zeroY', g: 'axes', t: 'bool', label: 'Axe vertical démarrant à zéro' },
    { k: 'maxR', g: 'dims', t: 'number', label: 'Rayon maximal des bulles (px)', min: 3, max: 40 },
    {
      k: 'pointSize',
      g: 'dims',
      when: (o) => !sized(o),
      why: 'Les points prennent la taille de la colonne « Taille » : videz-la pour régler leur taille ici.',
      t: 'select',
      label: 'Taille des points',
      options: { small: 'Petit', medium: 'Moyen', large: 'Grand' },
      def: 'medium',
    },
    {
      k: 'pointOpacity',
      g: 'colors',
      t: 'select',
      label: 'Opacité des points (« Opaque » : pleins, bulles à 80 %)',
      options: { opaque: 'Opaque', semi: 'Semi-transparent' },
      def: 'opaque',
    },
    { k: 'showLabels', g: 'labels', t: 'bool', label: 'Afficher le nom des points' },
    { k: 'legend', g: 'labels', t: 'bool', label: 'Afficher la légende (groupes)' },
    {
      k: 'legendPos',
      g: 'labels',
      when: (o) => !!o.legend,
      why: 'Activez « Afficher la légende » pour choisir sa position.',
      t: 'select',
      label: 'Position de la légende',
      options: { bottom: 'En bas', top: 'En haut', ...LEGEND_SIDES },
    },
    ...legendPlaceFields((o) => !!o.legend),
    { k: 'decimals', g: 'labels', t: 'number', label: 'Décimales des axes', min: 0, max: 4 },
    { k: 'prefix', g: 'labels', t: 'text', label: 'Unité avant la valeur (€, $…)' },
    { k: 'suffix', g: 'labels', t: 'text', label: 'Unité après la valeur (%, M€…)' },
  ],
  data: {
    k: 'rows',
    min: 1,
    cols: [
      { k: 'label', label: 'Nom', t: 'text', rich: 'chart' },
      { k: 'group', label: 'Groupe', t: 'text' },
      { k: 'x', label: 'X', t: 'number', def: 0 },
      { k: 'y', label: 'Y', t: 'number', def: 0 },
      { k: 'size', label: 'Taille (facultatif)', t: 'number', def: 0 },
      { k: 'color', label: 'Couleur du groupe', t: 'color', auto: true, def: '' },
    ],
    item: () => ({ label: '', group: '', x: 0, y: 0, size: 0, color: '' }),
  },
  dataHint:
    'Une ligne par point. Le groupe donne la couleur (automatique, ou choisie sur une ligne du groupe : elle vaut pour tout le groupe) ; la taille (facultative) en fait une bulle.',
  render(o, W, env) {
    const T = typeIn(env); // styles du document (menu Texte)
    const pts = (o.rows || [])
      .map((r, i) => ({ ...r, ri: i, x: +r.x, y: +r.y, size: +r.size || 0, group: String(r.group || '').trim() }))
      .filter((r) => isFinite(r.x) && isFinite(r.y));
    const groups = [...new Set(pts.map((p) => p.group))],
      /* couleur d'un groupe : la 1re couleur choisie dans ses lignes, sinon automatique ; elle se règle sur la 1re ligne du groupe */
      gColor = (g) => autoColor((pts.find((p) => p.group === g && p.color) || {}).color || '', groups.indexOf(g)),
      gPath = (g) => (env.ui ? `rows.${pts.find((p) => p.group === g).ri}.color` : null),
      capPx = pxOf(T.caption.size),
      numPx = pxOf(T.captionNum.size),
      suffix = o.suffix || '';
    const legend = o.legend && groups.filter(Boolean).length > 1,
      LG = legend
        ? layoutLegend(
            /* nom du groupe : renommé au clic (`renameNode`, toutes ses lignes), style sous son nom (`opts.nodeSt`, chemin `node:<groupe>`) */
            groups.filter(Boolean).map((g) => ({
              name: g,
              color: gColor(g),
              cpath: gPath(g),
              st: styleOf(o, { st: (o.nodeSt || {})[g] }),
              text: env.ui ? nodeKey(g) : null,
            })),
            W,
            T,
          )
        : null,
      legH = LG ? VIZ.legendGap + LG.h : 0;
    const H = heightOf(o, W, env, null, '3:2');
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
    if (!pts.length) {
      svg.append(s('text', { x: 0, y: capPx, 'font-size': capPx }, t('Aucune donnée')));
      return { node: svg };
    }
    const hasSize = pts.some((p) => p.size > 0),
      maxSize = Math.max(...pts.map((p) => p.size), 1),
      rOf = (p) => (hasSize ? Math.max(3, Math.sqrt(p.size / maxSize) * (+o.maxR || 14)) : (POINT_R[o.pointSize] ?? POINT_R.medium));
    const xs = pts.map((p) => p.x),
      ys = pts.map((p) => p.y);
    const refX = refVal(o, 'refLineX', 'refX'),
      refY = refVal(o, 'refLineY', 'refY'),
      refTextX = refX != null ? refTxt(o, 'refLineX', 'refTextX') : '',
      refTextY = refY != null ? refTxt(o, 'refLineY', 'refTextY') : '';
    if (refX != null) xs.push(refX); // l'échelle s'étend pour inclure les repères
    if (refY != null) ys.push(refY);
    let xl = Math.min(...xs),
      xh = Math.max(...xs),
      yl = Math.min(...ys),
      yh = Math.max(...ys);
    if (o.zeroX) xl = Math.min(0, xl);
    else {
      const pd = (xh - xl) * 0.06 || 1;
      xl -= pd;
      xh += pd;
    }
    if (o.zeroY) yl = Math.min(0, yl);
    else {
      const pd = (yh - yl) * 0.08 || 1;
      yl -= pd;
      yh += pd;
    }
    yh = scaleTop(o, yh);
    const grid = o.grid ?? ORIGIN.grid,
      axV = o.axisValues ?? ORIGIN.axisValues,
      base = o.baseline ?? ORIGIN.baseline;
    const X = ticks(xl, xh, gridN(o, Math.max(3, Math.floor(W / 80)))),
      Y = ticks(yl, yh, gridN(o, 5));
    const f = (v, tk) => withUnit(o, tickFmt(v, tk, env.locale, o.decimals));
    const TK = tickStyle(o, env, capPx),
      valsH = axV ? TK.px * 1.4 : 0; // ligne des valeurs sous l'axe horizontal
    const ml = axV ? Math.max(...Y.out.map((v) => TK.w(f(v, Y)))) + 8 : 6,
      mb = valsH + (o.xTitle ? capPx * 1.5 : 0) + 6,
      mt = (o.yTitle ? capPx * 1.7 : 6) + (refTextX ? capPx * 1.4 : 0); // le texte du repère vertical se pose au-dessus du cadre, sous le titre de l'axe
    const x0 = ml,
      x1 = W - 6 - refRoom(refTextY, capPx, W), // le texte du repère horizontal est posé après le bout de la ligne
      y1 = H - legH - mb,
      y0 = mt;
    const sx = (v) => x0 + ((v - X.lo) / (X.hi - X.lo)) * (x1 - x0),
      sy = (v) => y1 - ((v - Y.lo) / (Y.hi - Y.lo)) * (y1 - y0);
    const gridG = s('g'),
      gO = { gridStyle: ORIGIN.gridStyle, gridTone: ORIGIN.gridTone, ...o };
    const hLines = grid === 'h' || grid === 'both',
      vLines = grid === 'v' || grid === 'both';
    Y.out.forEach((v) => {
      const y = sy(v);
      gridG.append(
        hLines ? gridLine(gO, x0, y, x1, y, env) : null,
        axV ? TK.text({ x: x0 - 6, y: y + 0.33 * TK.px, 'text-anchor': 'end' }, f(v, Y)) : null,
      );
    });
    X.out.forEach((v) => {
      const x = sx(v);
      gridG.append(
        vLines ? gridLine(gO, x, y0, x, y1, env) : null,
        axV ? s('line', { x1: x, x2: x, y1: y1, y2: y1 + 4, stroke: lineInk(o, 'axis'), 'stroke-width': SW }) : null,
        axV ? TK.text({ x, y: y1 + 6 + TK.px, 'text-anchor': 'middle' }, f(v, X)) : null,
      );
    });
    if (base)
      gridG.append(
        pickLine(s('line', { x1: x0, x2: x0, y1: y0, y2: y1, stroke: lineInk(o, 'axis'), 'stroke-width': SW }), env, 'axis'),
        pickLine(s('line', { x1: x0, x2: x1, y1: y1, y2: y1, stroke: lineInk(o, 'axis'), 'stroke-width': SW }), env, 'axis'),
      );
    if (o.yTitle)
      gridG.append(
        tagOpt(
          s('text', { x: 0, y: capPx, 'font-size': capPx, 'font-weight': 700 }, fitText(o.yTitle, 700, SANS, capPx, W, 0.7).text),
          env,
          'yTitle',
        ),
      );
    if (o.xTitle)
      gridG.append(
        tagOpt(
          s(
            'text',
            { x: (x0 + x1) / 2, y: y1 + 6 + valsH + capPx * 1.2, 'text-anchor': 'middle', 'font-size': capPx, 'font-weight': 700 },
            fitText(o.xTitle, 700, SANS, capPx, W - ml, 0.7).text,
          ),
          env,
          'xTitle',
        ),
      );
    if (refX != null) refV(gridG, sx(refX), y0, y1, refTextX, capPx, W, env, 'refTextX', lineInk(o, 'ref')); // par-dessus la grille, sous les points
    if (refY != null) refH(gridG, sy(refY), x0, x1, refTextY, capPx, W - 6 - x1, env, 'refTextY', lineInk(o, 'ref'));
    svg.append(gridG);
    const dots = s('g'),
      labs = s('g');
    [...pts]
      .sort((a, b) => b.size - a.size)
      .forEach((p) => {
        const c = colorRef(gColor(p.group)),
          r = rOf(p),
          cx = sx(p.x),
          cy = sy(p.y);
        dots.append(
          s('circle', {
            cx,
            cy,
            r,
            fill: c,
            'data-color': gPath(p.group),
            'fill-opacity': o.pointOpacity === 'semi' ? 0.5 : hasSize ? 0.8 : 1,
            stroke: 'currentColor',
            'stroke-width': SW,
          }),
        );
        if (o.showLabels && p.label) {
          /* étiquette déplacée à la main (`lab`, placement.js) : reliée à son point par un trait */
          const item = o.rows[p.ri],
            L = labOf(item),
            moved = !!(L.dx || L.dy),
            lx = cx + r + 3 + L.dx,
            ly = cy + L.dy,
            lw = Math.min(90, mw(p.label, 400, SANS, capPx)),
            ln = labLeader({ x: cx, y: cy }, r, { x: lx < cx ? lx + lw + 2 : lx - 2, y: ly }, moved);
          if (ln) labs.append(ln);
          labs.append(
            labGrip(
              env,
              p.ri,
              labelNode({
                env,
                o,
                item,
                path: `rows.${p.ri}`,
                text: p.label,
                x: lx,
                yMid: ly,
                maxW: 90,
                basePx: capPx,
                weight: 400,
                minK: 0.7,
                plain: () => {
                  const ft = fitText(p.label, 400, SANS, capPx, 90, 0.7);
                  return s(
                    'text',
                    {
                      x: lx,
                      y: ly + 0.33 * ft.size,
                      'font-size': ft.size,
                      style: { paintOrder: 'stroke', stroke: '#fff', strokeWidth: '3px', strokeLinejoin: 'round' },
                    },
                    ft.text,
                  );
                },
              }),
              lx,
              ly,
              lw,
              capPx * 1.4,
            ),
          );
        }
      });
    svg.append(dots, labs);
    if (LG) drawLegendWrap(svg, LG, H - LG.h);
    return { node: svg };
  },
};
