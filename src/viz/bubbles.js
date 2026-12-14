/* Bulles hiérarchiques (pack) : un cercle par feuille, proportionnel à sa valeur, regroupé dans le cercle de son parent. */
import { layoutLegend, drawLegendWrap, typeIn, withUnit, tagVal } from './util.js';
import { pack } from 'd3-hierarchy';
import { VIZ } from '../tokens.js';
import { s, SW, colorRef, pxOf, fmt, mw, SANS, drawLegend, fitText, heightOf, inkOn } from './util.js';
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
import { shapeXField, shiftOf, moveGrip, moveDrag, HIER_ORDER_FIELD } from './placement.js';

export default {
  label: 'Bulles hiérarchiques',
  renameNode: renameHierNode, // nom d'un nœud réécrit dans l'aperçu
  icon: 'chart-bubble',
  family: 'hier',
  defaults: () => ({
    ratio: '1:1',
    pad: 6,
    showLabels: true,
    showValues: true,
    parents: true,
    legend: true,
    decimals: 0,
    suffix: '',
    rows: hierRows(),
  }),
  heights: ['ratio', 'fixed', 'fill'],
  /* poignée du centre : position horizontale (`ringX`, placement.js) quand les bulles sont moins larges que la dataviz */
  edit: { start: (hit, o, meta, api, pt0) => (hit.kind === 'move' ? moveDrag(o, meta, api, pt0) : null) },
  editHint: 'Tirer la poignée du centre pour déplacer les bulles · cliquer une bulle ou un nom pour le régler',
  fields: [
    { k: 'ratio', t: 'select', label: 'Format du graphique', options: { '1:1': '1:1 (carré)', '3:2': '3:2', '16:9': '16:9' } },
    { k: 'pad', g: 'dims', t: 'number', label: 'Espace entre les bulles (px)', min: 0, max: 24 },
    LINE_FIELD,
    TONE_FIELD,
    { k: 'parents', g: 'struct', t: 'bool', label: 'Afficher le contour des groupes' },
    shapeXField(
      'Position horizontale des bulles (−100 = à gauche, 0 = centrées, 100 = à droite ; se règle aussi en tirant la poignée du centre)',
    ),
    HIER_ORDER_FIELD,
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
    const H = heightOf(o, W, env, null, '1:1');
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
    if (!root.children) {
      svg.append(s('text', { x: 0, y: capPx, 'font-size': capPx }, t('Aucune donnée')));
      return { node: svg };
    }
    const ph = H - legH;
    pack()
      .size([W, ph])
      .padding(Math.max(0, +o.pad || 0))(root);
    const span = W / 2 - root.r, // course de part et d'autre du centre (bulles moins larges que la dataviz)
      dx = shiftOf(o, span),
      g = s('g', dx ? { transform: `translate(${dx} 0)` } : {}),
      labels = s('g', dx ? { transform: `translate(${dx} 0)` } : {});
    for (const n of root.descendants()) {
      if (!n.depth) continue;
      const key = topOf(n).data.color,
        leaf = !n.children,
        a = toneAlpha(o, leaf ? depthAlpha(n.depth) : 0.14);
      if (!leaf && !o.parents) continue;
      g.append(
        s('circle', {
          cx: n.x,
          cy: n.y,
          r: Math.max(0.5, n.r),
          fill: colorRef(key),
          'fill-opacity': a,
          'data-color': env.ui ? topColorPath(o.rows, topOf(n).data.name) : null, // couleur du niveau 1, cliquable dans l'aperçu
          ...lineAttrs(o, env),
        }),
      );
      if (leaf && o.showLabels && n.r > 12) {
        const maxW = n.r * 1.7,
          L = LS(n),
          f = fitText(n.data.name, L.weight, SANS, L.px, maxW, 0.6),
          ink = inkOn(env, key, a);
        if (f.text !== n.data.name || mw(f.text, L.weight, SANS, f.size) > maxW) continue;
        const withV = o.showValues && n.r > capPx * 1.6,
          dy = withV ? -0.15 * f.size : 0.33 * f.size;
        labels.append(
          s(
            'text',
            { x: n.x, y: n.y + dy, 'text-anchor': 'middle', 'font-size': f.size, fill: ink, 'font-weight': L.weight, ...L.attrs },
            f.text,
          ),
        );
        if (withV)
          labels.append(
            tagVal(
              s(
                'text',
                {
                  x: n.x,
                  y: n.y + dy + numPx * 1.05,
                  'text-anchor': 'middle',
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
    const grip = moveGrip(env, root.x + dx, root.y, span);
    if (grip) svg.append(grip);
    if (LG) drawLegendWrap(svg, LG, H - LG.h);
    return { node: svg, meta: { cx: root.x + dx, c0: W / 2, span } };
  },
};
