/* Grille de pourcentage (« waffle chart ») : une grille de cases (10 × 10 par défaut), les premières sont remplies à hauteur de la valeur,
   en lisant ligne par ligne. Une catégorie = une couleur ; un repère (croix, point, coche) peut marquer les cases pleines. */
import { VIZ } from '../tokens.js';
import { s, SW, colorRef, layoutLegend, drawLegendWrap, typeIn, fmt, radiusOf, withUnit } from './util.js';
import { ICONS, customChoices } from './icons.js';
import { iconNode } from './picto.js';
import { t } from '../i18n.js';
import { itemTexts, styleOf } from './labelstyle.js';
import { LEGEND_SIDES, legendPlaceFields } from './legendplace.js';
import { biggestFirst, rowValue } from './placement.js';

const MARKS = {
  none: 'Aucun',
  cross: 'Croix',
  dot: 'Point',
  check: 'Coche',
  ...Object.fromEntries(Object.entries(ICONS).map(([k, v]) => ['icon:' + k, `Icône · ${v.label}`])),
};

export default {
  label: 'Grille de pourcentage (waffle)',
  icon: 'layout-grid',
  family: 'part',
  sideShare: 65,
  defaults: () => ({
    cols: 10,
    gridRows: 10,
    total: 100,
    shape: 'rounded',
    gap: 3,
    legend: false,
    rows: [
      { label: t('Logements endommagés ou détruits'), value: 14, color: 'blue', mark: 'cross', markColor: 'yellow' },
      { label: t('Autres logements'), value: 86, color: 'white', mark: 'none', markColor: 'yellow' },
    ],
  }),
  textItems: itemTexts(),
  actions: [biggestFirst(rowValue)], // trie les lignes (placement.js)
  fields: [
    { k: 'cols', g: 'struct', t: 'number', label: 'Cases par ligne', min: 1, max: 40 },
    { k: 'gridRows', g: 'struct', t: 'number', label: 'Nombre de lignes', min: 1, max: 40 },
    { k: 'total', g: 'struct', t: 'number', label: 'Valeur de la grille entière (0 = somme des valeurs)', min: 0, step: 'any' },
    {
      k: 'fill',
      g: 'struct',
      t: 'select',
      label: 'Sens de remplissage',
      options: {
        rows: 'Par ligne, depuis le haut',
        rowsUp: 'Par ligne, depuis le bas',
        cols: 'Par colonne, depuis la gauche',
        colsUp: 'Par colonne, depuis le bas',
      },
      def: 'rows',
    },
    { k: 'shape', g: 'struct', t: 'select', label: 'Forme des cases', options: { square: 'Carrée', rounded: 'Arrondie', circle: 'Ronde' } },
    { k: 'gap', g: 'dims', t: 'number', label: 'Espace entre les cases (px)', min: 0, max: 12 },
    {
      k: 'emptyStyle',
      g: 'colors',
      t: 'select',
      label: 'Cases vides (hors des valeurs)',
      options: { outline: 'Contour seul', grey: 'Gris clair' },
      def: 'outline',
    },
    { k: 'legend', g: 'labels', t: 'bool', label: 'Afficher la légende' },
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
      k: 'showValues',
      g: 'labels',
      when: (o) => !!o.legend,
      why: 'Activez « Afficher la légende » pour y écrire les valeurs.',
      t: 'bool',
      label: 'Valeurs dans la légende',
    },
    {
      k: 'decimals',
      g: 'labels',
      when: (o) => !!o.legend && !!o.showValues,
      why: 'Activez « Valeurs dans la légende » pour régler ce format.',
      t: 'number',
      label: 'Décimales des valeurs',
      min: 0,
      max: 4,
    },
    {
      k: 'prefix',
      g: 'labels',
      when: (o) => !!o.legend && !!o.showValues,
      why: 'Activez « Valeurs dans la légende » pour régler ce format.',
      t: 'text',
      label: 'Unité avant la valeur (€, $…)',
    },
    {
      k: 'suffix',
      g: 'labels',
      when: (o) => !!o.legend && !!o.showValues,
      why: 'Activez « Valeurs dans la légende » pour régler ce format.',
      t: 'text',
      label: 'Unité après la valeur (%, M€…)',
    },
  ],
  /* chaque catégorie a sa couleur et son repère (croix, point, coche ou une icône), choisis dans le tableau */
  /** données reprises au changement de type entre gaufre, pictogrammes et anneau (switchKind) : liste, libellé, valeur, couleur */
  shared: { k: 'rows', label: 'label', value: 'value', color: 'color' },
  data: {
    k: 'rows',
    min: 1,
    cols: [
      { k: 'label', label: 'Libellé', t: 'text', rich: 'chart' },
      { k: 'value', label: 'Valeur', t: 'number', def: 10 },
      { k: 'color', label: 'Couleur', t: 'color', def: 'blue' },
      {
        k: 'mark',
        label: 'Repère',
        t: 'select',
        def: 'none',
        options: (root, icons) => ({ ...MARKS, ...customChoices(root, icons) }),
        icons: true,
      },
      { k: 'markColor', label: 'Couleur du repère', t: 'color', def: 'yellow' },
    ],
    item: () => ({ label: '', value: 10, color: 'blue', mark: 'none', markColor: 'yellow' }),
  },
  dataHint:
    'Une ligne par catégorie : les cases se remplissent dans cet ordre, dans le sens choisi (carte Structure) ; une catégorie blanche reste une case vide. Le repère se choisit par catégorie.',
  render(o, W, env) {
    const T = typeIn(env); // styles du document (menu Texte)
    const cols = Math.max(1, Math.round(+o.cols) || 10),
      rowsN = Math.max(1, Math.round(+o.gridRows) || 10),
      n = cols * rowsN,
      gap = Math.max(0, +o.gap || 0);
    const cats = (o.rows || []).map((r) => ({
      label: String(r.label || ''),
      value: Math.max(0, +r.value || 0),
      color: r.color || 'blue',
      mark: r.mark || 'none',
      markColor: r.markColor || 'yellow',
    }));
    const sum = cats.reduce((a, c) => a + c.value, 0),
      total = +o.total > 0 ? +o.total : sum || 1;
    /* nombre de cases par catégorie : arrondi au plus fort reste, sans dépasser la grille */
    const raw = cats.map((c) => (c.value / total) * n),
      cnt = raw.map(Math.floor);
    let left = Math.min(n, Math.round(raw.reduce((a, b) => a + b, 0))) - cnt.reduce((a, b) => a + b, 0);
    raw
      .map((v, i) => [v - Math.floor(v), i])
      .sort((a, b) => b[0] - a[0])
      .forEach(([, i]) => {
        if (left > 0) {
          cnt[i]++;
          left--;
        }
      });
    const size = Math.max(4, (W - gap * (cols - 1)) / cols),
      gridH = rowsN * size + (rowsN - 1) * gap;
    const LG =
        o.legend && cats.length > 1
          ? layoutLegend(
              cats.map((c, i) => ({
                name: o.showValues ? `${c.label} ${withUnit(o, fmt(c.value, env.locale, o.decimals))}`.trim() : c.label,
                color: c.color,
                st: styleOf(o, o.rows[i]), // style posé dans l'aperçu (barre de mise en forme)
                text: env.ui ? `rows.${i}` : null,
                cpath: env.ui ? `rows.${i}.color` : null,
              })),
              W,
              T,
            )
          : null,
      legH = LG ? VIZ.legendGap + LG.h : 0,
      H = Math.ceil(gridH + legH);
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
    const owner = [];
    cnt.forEach((c, i) => {
      for (let k = 0; k < c; k++) owner.push(i);
    });
    const grey = o.emptyStyle === 'grey'; // cases hors des valeurs : gris clair (def : contour seul, comme avant)
    const sw = SW * 1.5,
      rx = { square: 0.5, rounded: Math.min(radiusOf(env), size / 3), circle: size / 2 }[o.shape] ?? radiusOf(env),
      inset = size * 0.28;
    /* repère d'une catégorie : croix, point, coche ou une icône de la bibliothèque (tracé fin, dans un carré de 24) */
    const mark = (m, x, y, mc) => {
      if (m === 'cross')
        return s('path', {
          d: `M${x + inset},${y + inset}L${x + size - inset},${y + size - inset}M${x + size - inset},${y + inset}L${x + inset},${y + size - inset}`,
          fill: 'none',
          stroke: mc,
          'stroke-width': Math.max(1, size * 0.1),
          'stroke-linecap': 'round',
        });
      if (m === 'dot') return s('circle', { cx: x + size / 2, cy: y + size / 2, r: size * 0.17, fill: mc });
      if (m === 'check')
        return s('path', {
          d: `M${x + size * 0.27},${y + size * 0.52}L${x + size * 0.44},${y + size * 0.68}L${x + size * 0.74},${y + size * 0.33}`,
          fill: 'none',
          stroke: mc,
          'stroke-width': Math.max(1, size * 0.1),
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        });
      if (m.startsWith('custom:')) return iconNode(o, m, x + size * 0.18, y + size * 0.18, size * 0.64, size * 0.64, mc, env.rc.icons);
      const ic = m.startsWith('icon:') && ICONS[m.slice(5)];
      if (!ic) return null;
      const k = (size * 0.64) / 24;
      return s('path', {
        d: ic.d,
        fill: 'none',
        stroke: mc,
        'stroke-width': Math.max(0.8, size * 0.07) / k,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        transform: `translate(${x + size * 0.18} ${y + size * 0.18}) scale(${k})`,
      });
    };
    /* case n° i → colonne et ligne de la grille, selon le sens de remplissage (def : par ligne, depuis le haut) */
    const byCol = o.fill === 'cols' || o.fill === 'colsUp',
      up = o.fill === 'rowsUp' || o.fill === 'colsUp';
    for (let i = 0; i < n; i++) {
      const ci = byCol ? Math.floor(i / rowsN) : i % cols,
        r0 = byCol ? i % rowsN : Math.floor(i / cols),
        ri = up ? rowsN - 1 - r0 : r0,
        x = ci * (size + gap),
        y = ri * (size + gap),
        on = i < owner.length,
        c = on ? cats[owner[i]] : null;
      svg.append(
        s('rect', {
          'data-color': env.ui && on ? `rows.${owner[i]}.color` : null,
          x: x + sw / 2,
          y: y + sw / 2,
          width: size - sw,
          height: size - sw,
          rx,
          fill: on ? colorRef(c.color) : grey ? colorRef('grey') : 'none',
          stroke:
            on || grey
              ? env.rc && env.rc.look && env.rc.look.stroke
                ? colorRef(env.rc.look.stroke)
                : 'currentColor'
              : colorRef(cats[0] ? cats[0].color : 'blue'), // contour : couleur du projet si choisie
          'stroke-width': sw,
        }),
      );
      if (on && c.mark !== 'none') {
        const m = mark(c.mark, x, y, colorRef(c.markColor));
        if (m) svg.append(m);
      }
    }
    if (LG) drawLegendWrap(svg, LG, gridH + VIZ.legendGap);
    return { node: svg };
  },
};
