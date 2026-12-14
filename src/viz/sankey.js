/* Diagramme de Sankey : flux source → cible (d3-sankey). Les colonnes se déduisent des liens ; les flux circulaires ne sont pas pris en charge. */
import { sankey, sankeyJustify, sankeyLeft, sankeyRight, sankeyCenter } from 'd3-sankey';
import { VIZ } from '../tokens.js';
import {
  s,
  SW,
  STROKE_K,
  strokeAttrs,
  colorRef,
  pxOf,
  fmt,
  mw,
  SANS,
  fitText,
  heightOf,
  autoColor,
  inkOn,
  typeIn,
  radiusOf,
  withUnit,
} from './util.js';
import { t } from '../i18n.js';
import { nodeLabel } from './labelstyle.js';

const LINK_OPACITY = { light: 0.2, normal: 0.4, strong: 0.65 }; // opacité des flux (audit des options, lot 5a : `def` du champ, 0,4 d'origine)
const ALIGN = { justify: sankeyJustify, left: sankeyLeft, right: sankeyRight, center: sankeyCenter };

export default {
  label: 'Sankey',
  /** nom d'un nœud réécrit dans l'aperçu : toutes les lignes où il est source ou cible */
  renameNode(o, key, name) {
    for (const r of o.rows || []) {
      if (String(r.source || '').trim() === key) r.source = name;
      if (String(r.target || '').trim() === key) r.target = name;
    }
  },
  icon: 'chart-sankey',
  family: 'flow',
  defaults: () => ({
    ratio: '16:9',
    align: 'justify',
    nodeW: 12,
    nodePad: 9,
    showValues: true,
    decimals: 0,
    suffix: '',
    rows: [
      ['Budget', 'Research', 50, ''],
      ['Budget', 'Education', 30, ''],
      ['Budget', 'Health', 20, ''],
      ['Research', 'Universities', 35, ''],
      ['Research', 'Companies', 15, ''],
      ['Education', 'Universities', 10, ''],
      ['Education', 'Schools', 20, ''],
      ['Health', 'Hospitals', 20, ''],
    ].map(([source, target, value, color]) => ({ source, target, value, color })),
  }),
  heights: ['ratio', 'fixed', 'fill'],
  fields: [
    {
      k: 'ratio',
      t: 'select',
      label: 'Format du graphique',
      options: { '2:1': '2:1 (large)', '16:9': '16:9', '3:2': '3:2', '1:1': '1:1 (carré)' },
    },
    {
      k: 'orientation',
      g: 'struct',
      t: 'select',
      label: 'Sens des flux',
      options: { horizontal: 'De gauche à droite', vertical: 'De haut en bas' },
      def: 'horizontal',
    },
    {
      k: 'align',
      g: 'struct',
      t: 'select',
      label: 'Alignement des nœuds',
      options: { justify: 'Justifié', left: 'À gauche', right: 'À droite', center: 'Centré' },
    },
    {
      k: 'linkOpacity',
      g: 'colors',
      t: 'select',
      label: 'Opacité des flux',
      options: { light: 'Légère', normal: 'Normale', strong: 'Marquée' },
      def: 'normal',
    },
    {
      k: 'nodeLine',
      g: 'dims',
      t: 'select',
      label: 'Contour des nœuds',
      options: { none: 'Aucun', thin: 'Fin', medium: 'Moyen' },
      def: 'thin',
    },
    { k: 'nodeW', g: 'dims', t: 'number', label: 'Largeur des nœuds (px)', min: 3, max: 36 },
    { k: 'nodePad', g: 'dims', t: 'number', label: 'Espace entre les nœuds (px)', min: 0, max: 36 },
    { k: 'hideLabels', g: 'labels', t: 'bool', label: 'Masquer les noms des nœuds' },
    { k: 'showValues', g: 'labels', t: 'bool', label: 'Afficher les valeurs' },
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
  data: {
    k: 'rows',
    min: 1,
    cols: [
      { k: 'source', label: 'Source', t: 'text' },
      { k: 'target', label: 'Cible', t: 'text' },
      { k: 'value', label: 'Valeur', t: 'number', def: 10 },
      { k: 'color', label: 'Couleur du flux', t: 'color', auto: true, def: '' },
    ],
    item: () => ({ source: '', target: '', value: 10, color: '' }),
  },
  dataHint:
    'Une ligne par flux. Les nœuds sont créés d’après les noms ; la couleur d’un flux est celle de sa source si elle n’est pas choisie.',
  render(o, W, env) {
    const T = typeIn(env); // styles du document (menu Texte)
    const capPx = pxOf(T.caption.size),
      LS = (name) => nodeLabel(o, name, capPx, 400, env), // style d'un nœud (posé dans l'aperçu : tous, puis ce nœud)
      numPx = pxOf(T.captionNum.size),
      suffix = o.suffix || '';
    const H = heightOf(o, W, env, null, '16:9');
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
    const links = (o.rows || [])
      .map((r, ri) => ({
        ri, // ligne des données (couleur du flux cliquable dans l'aperçu)
        source: String(r.source || '').trim(),
        target: String(r.target || '').trim(),
        value: +r.value || 0,
        color: r.color || '',
      }))
      .filter((l) => l.source && l.target && l.source !== l.target && l.value > 0);
    /* flux de haut en bas : même calcul que de gauche à droite dans un repère tourné (sens du flux = hauteur, étendue = largeur),
       puis x ↔ y ; noms au-dessus des nœuds du haut, sous les autres */
    const vertical = () => {
      const maxPx = Math.max(capPx, ...names.map((nm) => LS(nm).px)),
        labH = o.hideLabels && !o.showValues ? 0 : Math.ceil(maxPx * 1.5);
      const V = sankey()
        .nodeId((d) => d.name)
        .nodeWidth(+o.nodeW || 12)
        .nodePadding(+o.nodePad || 0)
        .nodeAlign(ALIGN[o.align] || sankeyJustify)
        .extent([
          [labH, 4],
          [Math.max(labH + 40, H - labH), W - 4],
        ])({ nodes: names.map((name) => ({ name })), links: links.map((l) => ({ ...l })) });
      const top = Math.min(...V.nodes.map((n) => n.layer));
      const vColor = new Map(V.nodes.map((n, i) => [n.name, ((o.nodeColors || {})[n.name] || {}).color || autoColor('', i)]));
      const linkG = s('g', { fill: 'none' }),
        nodeG = s('g'),
        textG = s('g');
      for (const l of V.links) {
        const y0 = l.source.x1,
          y1 = l.target.x0,
          ym = (y0 + y1) / 2,
          key = l.color || vColor.get(l.source.name);
        linkG.append(
          s('path', {
            d: `M${l.y0},${y0}C${l.y0},${ym} ${l.y1},${ym} ${l.y1},${y1}`,
            stroke: colorRef(key),
            'stroke-width': Math.max(1, l.width),
            'stroke-opacity': LINK_OPACITY[o.linkOpacity] ?? LINK_OPACITY.normal,
            'data-color': env.ui ? `rows.${l.ri}.color` : null,
          }),
        );
      }
      for (const n of V.nodes) {
        const w = Math.max(1, n.y1 - n.y0);
        nodeG.append(
          s('rect', {
            x: n.y0,
            y: n.x0,
            width: w,
            height: n.x1 - n.x0,
            rx: Math.min(radiusOf(env), (n.x1 - n.x0) / 2),
            fill: colorRef(vColor.get(n.name)),
            'data-color': env.ui ? `ncolor:${n.name}` : null,
            ...strokeAttrs(STROKE_K[o.nodeLine] ?? 1),
          }),
        );
        if (!lab(n.name, n.value)) continue;
        const L = LS(n.name),
          f = fitText(lab(n.name, n.value), L.weight, SANS, L.px, Math.max(40, w + (+o.nodePad || 0)), 0.7),
          above = n.layer === top;
        textG.append(
          s(
            'text',
            {
              x: (n.y0 + n.y1) / 2,
              y: above ? n.x0 - 5 - 0.2 * f.size : n.x1 + 5 + 0.8 * f.size,
              'text-anchor': 'middle',
              'font-size': f.size,
              ...L.attrs,
              'font-weight': L.weight,
              style: { ...(L.attrs.style || {}), paintOrder: 'stroke', stroke: '#fff', strokeWidth: '3px', strokeLinejoin: 'round' },
            },
            f.text,
          ),
        );
      }
      svg.append(linkG, nodeG, textG);
      return { node: svg };
    };
    const note = (msg) => {
      svg.append(s('text', { x: 0, y: capPx, 'font-size': capPx }, msg));
      return { node: svg };
    };
    if (!links.length) return note(t('Aucune donnée'));
    const names = [...new Set(links.flatMap((l) => [l.source, l.target]))];
    let g;
    /* texte d'un nœud : nom (sauf « Masquer les noms ») et valeur ; vide = ni texte ni marge */
    const lab = (name, v) =>
      [o.hideLabels ? '' : name, o.showValues ? `${withUnit(o, fmt(v, env.locale, o.decimals))}` : ''].filter(Boolean).join(' · ');
    const probe = sankey()
      .nodeId((d) => d.name)
      .nodeWidth(+o.nodeW || 12)
      .nodePadding(+o.nodePad || 0)
      .nodeAlign(ALIGN[o.align] || sankeyJustify)
      .extent([
        [0, 4],
        [W, H - 4],
      ]);
    try {
      g = probe({ nodes: names.map((name) => ({ name })), links: links.map((l) => ({ ...l })) });
    } catch (e) {
      return note(t('Flux circulaires non pris en charge'));
    }
    /* marges pour les libellés des colonnes de gauche et de droite, puis calcul définitif */
    const maxLayer = Math.max(...g.nodes.map((n) => n.layer));
    if (o.orientation === 'vertical') return vertical();
    const wOf = (side) =>
      Math.min(
        W * 0.28,
        Math.max(
          0,
          ...g.nodes.filter((n) => n.layer === side).map((n) => mw(lab(n.name, n.value), LS(n.name).weight, SANS, LS(n.name).px)),
        ) + (o.hideLabels && !o.showValues ? 0 : 6),
      );
    const ml = wOf(0),
      mr = maxLayer ? wOf(maxLayer) : 0;
    const G = sankey()
      .nodeId((d) => d.name)
      .nodeWidth(+o.nodeW || 12)
      .nodePadding(+o.nodePad || 0)
      .nodeAlign(ALIGN[o.align] || sankeyJustify)
      .extent([
        [ml, 4],
        [Math.max(ml + 40, W - mr), H - 4],
      ])({ nodes: names.map((name) => ({ name })), links: links.map((l) => ({ ...l })) });
    /* couleur d'un nœud : choisie au clic dans l'aperçu (`nodeColors[nom].color`), sinon automatique ; un flux sans couleur prend celle de sa source */
    const color = new Map(G.nodes.map((n, i) => [n.name, ((o.nodeColors || {})[n.name] || {}).color || autoColor('', i)]));
    const linkG = s('g', { fill: 'none' }),
      nodeG = s('g'),
      textG = s('g');
    for (const l of G.links) {
      const x0 = l.source.x1,
        x1 = l.target.x0,
        xm = (x0 + x1) / 2,
        key = l.color || color.get(l.source.name);
      linkG.append(
        s('path', {
          d: `M${x0},${l.y0}C${xm},${l.y0} ${xm},${l.y1} ${x1},${l.y1}`,
          stroke: colorRef(key),
          'stroke-width': Math.max(1, l.width),
          'stroke-opacity': LINK_OPACITY[o.linkOpacity] ?? LINK_OPACITY.normal,
          'data-color': env.ui ? `rows.${l.ri}.color` : null,
        }),
      );
    }
    for (const n of G.nodes) {
      const h = Math.max(1, n.y1 - n.y0);
      nodeG.append(
        s('rect', {
          x: n.x0,
          y: n.y0,
          width: n.x1 - n.x0,
          height: h,
          rx: Math.min(radiusOf(env), (n.x1 - n.x0) / 2),
          fill: colorRef(color.get(n.name)),
          'data-color': env.ui ? `ncolor:${n.name}` : null,
          ...strokeAttrs(STROKE_K[o.nodeLine] ?? 1),
        }),
      );
      const left = n.layer === 0 && maxLayer > 0 ? true : n.layer === maxLayer ? false : n.x0 < W / 2 ? false : true;
      const avail = left ? n.x0 - 6 : n.layer === maxLayer ? W - n.x1 - 6 : Math.max(40, (W - n.x1) * 0.9);
      if (!lab(n.name, n.value)) continue;
      const L = LS(n.name),
        f = fitText(lab(n.name, n.value), L.weight, SANS, L.px, Math.max(30, avail), 0.7);
      textG.append(
        s(
          'text',
          {
            x: left ? n.x0 - 5 : n.x1 + 5,
            y: (n.y0 + n.y1) / 2 + 0.33 * f.size,
            'text-anchor': left ? 'end' : 'start',
            'font-size': f.size,
            ...L.attrs,
            'font-weight': L.weight,
            style: { ...(L.attrs.style || {}), paintOrder: 'stroke', stroke: '#fff', strokeWidth: '3px', strokeLinejoin: 'round' },
          },
          f.text,
        ),
      );
    }
    svg.append(linkG, nodeG, textG);
    return { node: svg };
  },
};
