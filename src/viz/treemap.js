/* Treemap : rectangles proportionnels aux valeurs, groupés par niveau 1 (étiquette de groupe en tête). */
import { layoutLegend, drawLegendWrap, typeIn, radiusOf, withUnit, tagVal } from './util.js';
import { treemap, treemapSquarify } from 'd3-hierarchy';
import { VIZ } from '../tokens.js';
import { s, SW, colorRef, pxOf, fmt, mw, SANS, drawLegend, fitText, heightOf, inkOn, round3 } from './util.js';
import {
  HIER_DATA,
  hierRows,
  buildHier,
  topOf,
  depthAlpha,
  lineAttrs,
  toneAlpha,
  LINE_FIELD,
  TONE_FIELD,
  hierKey,
  leafRow,
  topColorPath,
  topLegend,
  renameHierNode,
} from './hier.js';
import { t } from '../i18n.js';
import { nodeLabel } from './labelstyle.js';
import { LEGEND_SIDES, legendPlaceFields } from './legendplace.js';
import { HIER_ORDER_FIELD } from './placement.js';

export default {
  label: 'Treemap',
  renameNode: renameHierNode, // nom d'un nœud réécrit dans l'aperçu
  icon: 'chart-treemap',
  family: 'hier',
  defaults: () => ({
    ratio: '3:2',
    pad: 3,
    showLabels: true,
    showValues: true,
    groupLabels: true,
    legend: false,
    decimals: 0,
    suffix: '',
    rows: hierRows(),
  }),
  heights: ['ratio', 'fixed', 'fill'],
  fields: [
    HIER_ORDER_FIELD,
    {
      k: 'ratio',
      t: 'select',
      label: 'Format du graphique',
      options: { '2:1': '2:1 (large)', '16:9': '16:9', '3:2': '3:2', '1:1': '1:1 (carré)' },
    },
    LINE_FIELD,
    TONE_FIELD,
    { k: 'corners', g: 'dims', t: 'select', label: 'Coins des cases', options: { round: 'Arrondis', square: 'Droits' }, def: 'round' },
    { k: 'pad', g: 'dims', t: 'number', label: 'Espace entre les cases (px)', min: 0, max: 12 },
    { k: 'groupLabels', g: 'labels', t: 'bool', label: 'Afficher le nom des groupes (niveau 1)' },
    { k: 'showLabels', g: 'labels', t: 'bool', label: 'Afficher les noms' },
    { k: 'showValues', g: 'labels', t: 'bool', label: 'Afficher les valeurs' },
    { k: 'legend', g: 'labels', t: 'bool', label: 'Afficher la légende (niveau 1)' },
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
    {
      k: 'decimals',
      g: 'labels',
      when: (o) => !!o.showValues,
      why: 'Activez « Afficher les valeurs » pour régler ce format.',
      t: 'number',
      label: 'Décimales des valeurs',
      min: 0,
      max: 4,
    },
    {
      k: 'prefix',
      g: 'labels',
      when: (o) => !!o.showValues,
      why: 'Activez « Afficher les valeurs » pour régler ce format.',
      t: 'text',
      label: 'Unité avant la valeur (€, $…)',
    },
    {
      k: 'suffix',
      g: 'labels',
      when: (o) => !!o.showValues,
      why: 'Activez « Afficher les valeurs » pour régler ce format.',
      t: 'text',
      label: 'Unité après la valeur (%, M€…)',
    },
  ],
  data: HIER_DATA,
  dataHint: 'Une ligne par feuille ; laissez vides les niveaux inutiles. La couleur du niveau 1 s’applique à toute sa branche.',
  render(o, W, env) {
    const T = typeIn(env); // styles du document (menu Texte)
    const { root, tops } = buildHier(o.rows, o.hierOrder),
      capPx = pxOf(T.caption.size),
      LS = (n) => nodeLabel(o, hierKey(n), capPx, 400, env), // style d'un nœud (posé dans l'aperçu : tous, puis ce nœud)
      numPx = pxOf(T.captionNum.size),
      LG = o.legend ? layoutLegend(topLegend(o, buildHier(o.rows, o.hierOrder).tops, env), W, T) : null,
      legH = LG ? VIZ.legendGap + LG.h : 0;
    const H = heightOf(o, W, env, null, '3:2');
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
    if (!root.children) {
      svg.append(s('text', { x: 0, y: capPx, 'font-size': capPx }, t('Aucune donnée')));
      return { node: svg };
    }
    const pad = Math.max(0, +o.pad || 0),
      head = Math.ceil(capPx * 1.45) + 2;
    treemap()
      .tile(treemapSquarify)
      .size([W, H - legH])
      .paddingInner(pad)
      .paddingOuter(pad)
      .paddingTop((d) => (d.depth === 1 && d.children && o.groupLabels ? head : pad))(root);
    const g = s('g'),
      labels = s('g');
    for (const n of root.descendants()) {
      if (!n.depth) continue;
      const w = n.x1 - n.x0,
        h = n.y1 - n.y0,
        key = topOf(n).data.color,
        leaf = !n.children,
        a = toneAlpha(o, leaf ? depthAlpha(n.depth) : 0.16);
      if (w < 1 || h < 1) continue;
      g.append(
        s('rect', {
          x: n.x0,
          y: n.y0,
          width: w,
          height: h,
          rx: o.corners === 'square' ? 0 : Math.min(radiusOf(env), w / 2, h / 2),
          fill: colorRef(key),
          'fill-opacity': a,
          'data-color': env.ui ? topColorPath(o.rows, topOf(n).data.name) : null, // couleur du niveau 1, cliquable dans l'aperçu
          ...lineAttrs(o, env),
        }),
      );
      const ink = inkOn(env, key, a);
      if (!leaf && n.depth === 1 && o.groupLabels) {
        const L = LS(n),
          f = fitText(n.data.name, L.st.bold === false ? 400 : 700, SANS, L.px, w - 8, 0.7);
        labels.append(
          s(
            'text',
            {
              x: n.x0 + 5,
              y: n.y0 + head / 2 + 0.33 * f.size,
              'font-size': f.size,
              'font-weight': L.st.bold === false ? 400 : 700,
              ...L.attrs,
            },
            f.text,
          ),
        );
      } else if (leaf && o.showLabels && w > 28 && h > capPx * 1.3) {
        const L = LS(n),
          f = fitText(n.data.name, L.weight, SANS, L.px, w - 8, 0.6);
        labels.append(
          s(
            'text',
            { x: n.x0 + 4, y: n.y0 + 3 + 0.9 * f.size, 'font-size': f.size, fill: ink, 'font-weight': L.weight, ...L.attrs },
            f.text,
          ),
        );
        if (o.showValues && h > capPx * 2.7)
          labels.append(
            tagVal(
              s(
                'text',
                {
                  x: n.x0 + 4,
                  y: n.y0 + 3 + 0.9 * f.size + numPx * 1.1,
                  'font-size': Math.min(numPx, f.size),
                  'font-weight': 700,
                  fill: ink,
                  style: { fontFamily: 'var(--t-captionNum-family)' },
                },
                withUnit(o, fmt(n.value, env.locale, o.decimals)),
              ),
              env,
              leafRow(o.rows, hierKey(n)),
            ),
          );
      }
    }
    svg.append(g, labels);
    if (LG) drawLegendWrap(svg, LG, H - LG.h);
    return { node: svg };
  },
};
