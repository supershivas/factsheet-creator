/* Sunburst : anneaux concentriques, un par niveau de la hiérarchie ; la couleur est celle du niveau 1, de plus en plus claire vers l'extérieur. */
import { layoutLegend, drawLegendWrap, typeIn, withUnit, tagVal, tagOpt } from './util.js';
import { leafRow } from './hier.js';
import { partition } from 'd3-hierarchy';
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
  topColorPath,
  topLegend,
  renameHierNode,
} from './hier.js';

/** séparation radiale des anneaux, en px (def : aucune) */
const RING_GAP = { none: 0, thin: 2, wide: 5 };
/** écart entre le cercle et un nom posé à l'extérieur (trait radial puis palier) */
const OUT_GAP = 10;
import { t } from '../i18n.js';
import { stickySide } from './sticky.js';
import { nodeLabel } from './labelstyle.js';
import { LEGEND_SIDES, legendPlaceFields } from './legendplace.js';
import { shapeXField, shiftOf, moveGrip, moveDrag, HIER_ORDER_FIELD } from './placement.js';

const pt = (r, a) => [r * Math.sin(a), -r * Math.cos(a)];
/** Noms des petites parts sans enfant, dehors : trait radial du bord de la part, palier horizontal, nom à droite ou à gauche ;
    écartés d'une ligne de chaque côté s'ils se chevauchent. Repère : centre du sunburst. */
function outerNames(outs, R, capPx, env) {
  const g = s('g', { class: 'sb-out' }),
    lh = capPx * 1.25;
  for (const side of [1, -1]) {
    const col = outs
      .map((it) => {
        const [px, py] = pt(it.r, it.mid),
          [ex, ey] = pt(R + OUT_GAP, it.mid);
        return {
          ...it,
          px,
          py,
          ex,
          y: ey,
          side: stickySide(env.ui, hierKey(it.n), (it.mid * 180) / Math.PI, Math.sin(it.mid) >= 0 ? 1 : -1),
        };
      })
      .filter((it) => it.side === side)
      .sort((a, b) => a.y - b.y);
    col.forEach((it, i) => {
      if (i) it.y = Math.max(it.y, col[i - 1].y + lh);
    });
    for (const it of col) {
      const x = side * Math.max(Math.abs(it.ex), Math.sqrt(Math.max(0, (R + OUT_GAP) ** 2 - it.y ** 2))),
        tx = x + side * 6;
      g.append(
        s('path', {
          d: `M${round(it.px)},${round(it.py)}L${round(x)},${round(it.y)}H${round(tx - side * 2)}`,
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': SW,
          'stroke-linejoin': 'round',
        }),
        s(
          'text',
          {
            x: round(tx),
            y: round(it.y + 0.33 * it.L.px),
            'text-anchor': side > 0 ? 'start' : 'end',
            'font-size': it.L.px,
            'font-weight': it.L.weight,
            ...it.L.attrs,
          },
          it.n.data.name,
        ),
      );
    }
  }
  return g;
}
const round = (v) => Math.round(v * 100) / 100;
function arc(a0, a1, r0, r1) {
  if (a1 - a0 >= Math.PI * 2 - 1e-4) a1 = a0 + Math.PI * 2 - 1e-4;
  const [x0, y0] = pt(r1, a0),
    [x1, y1] = pt(r1, a1),
    [x2, y2] = pt(r0, a1),
    [x3, y3] = pt(r0, a0),
    big = a1 - a0 > Math.PI ? 1 : 0;
  return `M${x0},${y0}A${r1},${r1} 0 ${big} 1 ${x1},${y1}` + (r0 > 0.5 ? `L${x2},${y2}A${r0},${r0} 0 ${big} 0 ${x3},${y3}Z` : `L0,0Z`);
}

export default {
  label: 'Sunburst',
  renameNode: renameHierNode, // nom d'un nœud réécrit dans l'aperçu
  icon: 'chart-arcs',
  family: 'hier',
  editHint: 'Glisser le sunburst pour le tourner · tirer la poignée du centre pour le déplacer · cliquer un arc ou un nom pour le régler',
  /* tourner à la souris : même geste que l'anneau (`startAngle`, en degrés, 0 = haut, sens horaire) */
  edit: {
    start(hit, o, meta, api, pt0) {
      if (hit.kind === 'move') return moveDrag(o, meta, api, pt0); // poignée du centre : position horizontale (`ringX`)
      if (hit.kind !== 'ring' || !meta) return null;
      /* angle lu autour du centre tel qu'il est dessiné maintenant (l'aperçu le garde immobile à l'écran pendant le geste) */
      const ang = (pt, m = (api.meta && api.meta()) || meta) => (Math.atan2(pt.x - m.cx, -(pt.y - m.cy)) * 180) / Math.PI,
        a0 = ang(pt0, meta),
        s0 = +o.startAngle || 0;
      let moved = false;
      return {
        move(pt) {
          if (!moved && Math.hypot(pt.x - pt0.x, pt.y - pt0.y) < 3) return;
          moved = true;
          api.ui.drag = 'rotate'; // côtés des noms extérieurs gardés près du haut et du bas (viz/sticky.js)
          o.startAngle = Math.round((((s0 + ang(pt) - a0) % 360) + 360) % 360);
          api.redraw();
        },
      };
    },
  },
  defaults: () => ({
    ratio: '1:1',
    hole: 0.22,
    showLabels: true,
    showTotal: true,
    legend: true,
    decimals: 0,
    suffix: '',
    rows: hierRows(),
  }),
  heights: ['ratio', 'fixed', 'fill'],
  fields: [
    { k: 'ratio', t: 'select', label: 'Format du graphique', options: { '1:1': '1:1 (carré)', '3:2': '3:2', '16:9': '16:9' } },
    LINE_FIELD,
    TONE_FIELD,
    {
      k: 'ringGap',
      g: 'dims',
      t: 'select',
      label: 'Séparation des anneaux',
      options: { none: 'Aucune', thin: 'Fine', wide: 'Large' },
      def: 'none',
    },
    {
      k: 'startAngle',
      g: 'struct',
      t: 'number',
      label: 'Angle de départ (° — 0 = en haut ; se règle aussi en tournant le sunburst à la souris)',
      min: 0,
      max: 359,
      def: 0,
    },
    shapeXField(
      'Position horizontale du sunburst (−100 = à gauche, 0 = centré, 100 = à droite ; se règle aussi en tirant la poignée du centre)',
    ),
    HIER_ORDER_FIELD,
    { k: 'hole', g: 'dims', t: 'number', label: 'Trou central (0 à 0,6 du rayon)', min: 0, max: 0.6, step: 0.02 },
    { k: 'showLabels', g: 'labels', t: 'bool', label: 'Afficher les noms sur les arcs' },
    {
      k: 'outerLabels',
      g: 'labels',
      t: 'bool',
      label: 'Noms des petites parts à l’extérieur, reliés par un trait',
      def: false,
      when: (o) => !!o.showLabels,
      why: 'Activez « Afficher les noms sur les arcs » pour sortir ceux qui ne tiennent pas.',
    },
    { k: 'showValues', g: 'labels', t: 'bool', label: 'Afficher les valeurs (sous les noms, quand la place suffit)', def: false },
    { k: 'showTotal', g: 'labels', t: 'bool', label: 'Afficher le total au centre' },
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
      when: (o) => !!o.showTotal || !!o.showValues,
      why: 'Activez « Afficher le total au centre » ou « Afficher les valeurs » pour régler ce format.',
      t: 'number',
      label: 'Décimales des valeurs',
      min: 0,
      max: 4,
    },
    {
      k: 'prefix',
      g: 'labels',
      when: (o) => !!o.showTotal || !!o.showValues,
      why: 'Activez « Afficher le total au centre » ou « Afficher les valeurs » pour régler ce format.',
      t: 'text',
      label: 'Unité avant la valeur (€, $…)',
    },
    {
      k: 'suffix',
      g: 'labels',
      when: (o) => !!o.showTotal || !!o.showValues,
      why: 'Activez « Afficher le total au centre » ou « Afficher les valeurs » pour régler ce format.',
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
      LG = o.legend ? layoutLegend(topLegend(o, buildHier(o.rows, o.hierOrder).tops, env), W, T) : null,
      legH = LG ? VIZ.legendGap + LG.h : 0;
    const H = heightOf(o, W, env, null, '1:1');
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
    if (!root.children) {
      svg.append(s('text', { x: 0, y: capPx, 'font-size': capPx }, t('Aucune donnée')));
      return { node: svg };
    }
    /* noms à l'extérieur : place réservée autour du cercle (largeur du plus long nom des parts de l'anneau extérieur, plafonnée) */
    const outer = !!(o.showLabels && o.outerLabels),
      outW = outer ? Math.min(W * 0.22, Math.max(0, ...root.leaves().map((n) => mw(n.data.name, 400, SANS, LS(n).px))) + OUT_GAP + 6) : 0,
      outH = outer ? capPx * 1.4 : 0;
    const R = Math.max(30, Math.min(W / 2 - outW, (H - legH) / 2 - outH) - 1),
      hole = Math.max(0, Math.min(0.6, +o.hole || 0)) * R;
    const depth = root.height,
      ring = (R - hole) / depth,
      numPx = pxOf(T.captionNum.size),
      outs = [];
    partition().size([Math.PI * 2, 1])(root);
    const turn = ((((+o.startAngle || 0) % 360) + 360) % 360) * (Math.PI / 180); // rotation de tout le sunburst (0 = 1er arc en haut)
    const span = W / 2 - R - 1, // course de part et d'autre du centre quand le sunburst est moins large que la dataviz
      cx = W / 2 + shiftOf(o, span);
    const g = s('g', { transform: `translate(${cx},${R + 1 + outH})` }),
      labels = s('g');
    for (const n of root.descendants()) {
      if (!n.depth) continue;
      const r0 = hole + (n.depth - 1) * ring,
        r1 = r0 + ring,
        key = topOf(n).data.color,
        a = toneAlpha(o, depthAlpha(n.depth)),
        rg = n.depth > 1 ? Math.min(RING_GAP[o.ringGap] ?? 0, ring / 3) : 0; // l'anneau du centre garde son bord intérieur
      g.append(
        s('path', {
          d: arc(n.x0 + turn, n.x1 + turn, r0 + rg, r1),
          'data-hit': env.ui ? 'ring:0' : null, // glisser = tourner (edit.start)
          fill: colorRef(key),
          'fill-opacity': a,
          'data-color': env.ui ? topColorPath(o.rows, topOf(n).data.name) : null, // couleur du niveau 1, cliquable dans l'aperçu
          ...lineAttrs(o, env),
          'stroke-linejoin': 'round',
        }),
      );
      if (o.showLabels) {
        const mid = (n.x0 + n.x1) / 2 + turn,
          rm = (r0 + r1) / 2,
          arcLen = (n.x1 - n.x0) * rm,
          name = n.data.name;
        const L = LS(n),
          f = fitText(name, L.weight, SANS, L.px, Math.min(ring * 1.5, arcLen - 6), 0.62);
        if (arcLen < 14 || ring < 14 || f.text !== name || mw(f.text, L.weight, SANS, f.size) > arcLen - 4) {
          if (outer && !n.children) outs.push({ n, mid, L, r: r1 }); // feuille qui ne tient pas : dehors (rien au-delà de son bord)
          continue;
        }
        const [x, y0] = pt(rm, mid),
          /* valeur sous le nom quand l'anneau a la hauteur de deux lignes (`val:` : réécrite au clic si une seule ligne la porte) */
          withV = o.showValues && ring >= f.size * 2.4,
          y = withV ? y0 - f.size * 0.5 : y0;
        if (withV)
          labels.append(
            tagVal(
              s(
                'text',
                {
                  x,
                  y: y + f.size * 1.4,
                  'text-anchor': 'middle',
                  'font-size': Math.min(numPx, f.size),
                  'font-weight': 700,
                  fill: inkOn(env, key, a),
                  style: { fontFamily: 'var(--t-captionNum-family)' },
                },
                withUnit(o, fmt(n.value, env.locale, o.decimals)),
              ),
              env,
              n.children ? '*' : leafRow(o.rows, hierKey(n)),
            ),
          );
        labels.append(
          s(
            'text',
            {
              x,
              y: y + 0.33 * f.size,
              'text-anchor': 'middle',
              'font-size': f.size,
              fill: inkOn(env, key, a),
              'font-weight': L.weight,
              ...L.attrs,
              style: env.ui ? { cursor: 'text' } : { pointerEvents: 'none' },
            },
            f.text,
          ),
        );
      }
    }
    svg.append(g);
    g.append(labels);
    if (outs.length) g.append(outerNames(outs, R, capPx, env));
    if (o.showTotal && hole > 28) {
      const total = withUnit(o, fmt(root.value, env.locale, o.decimals)),
        f = fitText(total, 700, SANS, pxOf(T.captionNum.size) * 1.2, hole * 1.7, 0.5);
      /* total calculé : style réglé au clic (`opts.namesOf['opt:total']`, sans réglage de texte) */
      g.append(
        tagOpt(
          s('text', { x: 0, y: 0.33 * f.size, 'text-anchor': 'middle', 'font-size': f.size, 'font-weight': 700 }, f.text),
          env,
          'total',
        ),
      );
    }
    const grip = moveGrip(env, cx, R + 1 + outH, span);
    if (grip) svg.append(grip);
    if (LG) drawLegendWrap(svg, LG, H - LG.h);
    /* centre pour le geste de rotation ; légende en haut : tout descend de sa réserve (legendTop, viz/index.js) */
    const down = LG && o.legendPos === 'top' ? LG.lines.length * (VIZ.legendH + 3) + VIZ.legendGap : 0;
    return { node: svg, meta: { cx, cy: R + 1 + outH + down, c0: W / 2, span } };
  },
};
