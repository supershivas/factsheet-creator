/* Barres horizontales : libellés à gauche, valeur au bout de la barre. Groupées, empilées, ou en panneaux (une colonne par panneau). */
import { VIZ } from '../tokens.js';
import {
  tagOpt,
  round3,
  reorderHit,
  heightOf,
  s,
  SW,
  STROKE_K,
  LINE_FIELD,
  lineAttrs,
  colorRef,
  pxOf,
  fmt,
  mw,
  SANS,
  drawLegend,
  layoutLegend,
  drawLegendWrap,
  numVal,
  fitText,
  elColor,
  ticks,
  tickFmt,
  gridOn,
  gridN,
  gridLine,
  scaleTop,
  refVal,
  refTxt,
  refV,
  typeIn,
  wrapLabel,
  labelW,
  labelLh,
  drawLabel,
  stripMk,
  inkOn,
  calloutBlock,
  editVal,
  calloutFields,
  calloutValue,
  seriesLegend,
  cornerRad,
  CORNER_R_FIELD,
  lineInk,
  pickLine,
  withUnit,
  tickStyle,
  serName,
  serPx,
} from './util.js';
import { styleOf, needsRich, styledLines, styledW, drawStyled, tagText } from './labelstyle.js';
import { iconNode, iconImportPanel } from './picto.js';
import { axesFields, refFields, axisTitleFields } from './axes.js';
import { t } from '../i18n.js';
import { LEGEND_SIDES, legendPlaceFields } from './legendplace.js';
import { biggestFirst, rowValue } from './placement.js';

/** Aspect d'origine de la carte « Axes et grille » (barres horizontales d'avant la carte : ligne de base à gauche, sans grille) */
const ORIGIN = { grid: false, gridStyle: 'solid', gridTone: 'light', axisValues: false, baseline: true };

/** Largeur des libellés (`nameWidth`) : `auto` = largeur du plus long, 40 % au plus ; sinon part de la largeur, icône comprise */
const NAME_W = [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70];
const NAME_W_OPTIONS = { auto: 'Auto', ...Object.fromEntries(NAME_W.map((p) => [p, p + ' %'])) };

const hPath = (x, y, w, h, r) => {
  r = Math.max(0, Math.min(r, h / 2, w));
  return `M${x},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x}Z`;
};
/** barre arrondie à gauche (`rl`) et à droite (`rr`) : bouts d'une barre « Arrondis aux deux bouts » */
const pPath = (x, y, w, h, rl, rr) => {
  rl = Math.max(0, Math.min(rl, h / 2, w / 2));
  rr = Math.max(0, Math.min(rr, h / 2, w - rl));
  return (
    `M${x + rl},${y}H${x + w - rr}A${rr},${rr} 0 0 1 ${x + w},${y + rr}V${y + h - rr}A${rr},${rr} 0 0 1 ${x + w - rr},${y + h}` +
    `H${x + rl}A${rl},${rl} 0 0 1 ${x},${y + h - rl}V${y + rl}A${rl},${rl} 0 0 1 ${x + rl},${y}Z`
  );
};

export default {
  label: 'Barres horizontales',
  icon: 'align-box-left-middle',
  family: 'compare',
  defaults: () => ({
    style: 'grouped',
    legend: false,
    showValues: true,
    decimals: 0,
    suffix: '%',
    grid: true,
    gridStyle: 'solid',
    gridTone: 'light',
    axisValues: false,
    baseline: true,
    scaleMax: 0,
    gridCount: '0',
    refLine: false,
    refValue: 0,
    refText: '',
    series: [{ name: t('Valeur'), color: 'blue' }],
    rows: [
      { label: t('Premier critère'), v: [72] },
      { label: t('Deuxième critère'), v: [58] },
      { label: t('Troisième critère'), v: [41] },
      { label: t('Quatrième critère'), v: [23] },
    ],
  }),
  actions: [biggestFirst(rowValue)], // trie les lignes (placement.js)
  heights: ['auto', 'fixed', 'fill'],
  /** textes saisis montrés dans la carte Textes (champ simple ou texte riche), en plus du tableau de données */
  textItems: (o) => (o.rows || []).map((r, i) => ({ obj: r, k: 'label', label: `${t('Libellé')} ${i + 1}` })),
  fields: [
    {
      k: 'style',
      g: 'struct',
      t: 'select',
      label: 'Plusieurs colonnes',
      options: { grouped: 'Côte à côte', stacked: 'Empilées', panels: 'En panneaux (une colonne par panneau)' },
    },
    {
      k: 'panelGap',
      g: 'dims',
      t: 'select',
      label: 'Espace entre les panneaux',
      options: { tight: 'Réduit', normal: 'Normal', loose: 'Large' },
      def: 'normal',
      when: (o) => o.style === 'panels',
      why: 'Choisissez « En panneaux » (Structure) pour régler cet espace.',
    },
    {
      k: 'trackBg',
      g: 'colors',
      t: 'color',
      autoLabel: 'Aucun fond',
      label: 'Fond des barres (piste à 100 %)',
      def: 'tint-grey',
      when: (o) => o.style === 'panels',
      why: 'Choisissez « En panneaux » (Structure) pour régler ce fond.',
    },
    {
      k: 'panelRules',
      g: 'axes',
      t: 'bool',
      label: 'Filets pointillés entre les lignes',
      def: true,
      when: (o) => o.style === 'panels',
      why: 'Choisissez « En panneaux » (Structure) pour afficher ces filets.',
    },
    {
      k: 'barSize',
      g: 'dims',
      t: 'select',
      label: 'Épaisseur des barres',
      options: { thin: 'Fine', normal: 'Normale', thick: 'Épaisse', xthick: 'Très épaisse' },
      def: 'normal',
    },
    { ...LINE_FIELD, label: 'Contour des barres' },
    {
      k: 'baseWidth',
      g: 'axes',
      when: (o) => o.baseline ?? ORIGIN.baseline,
      why: 'Activez « Ligne de base » pour régler son trait.',
      t: 'select',
      label: 'Trait de la ligne de base',
      options: { thin: 'Fin', medium: 'Moyen', thick: 'Épais' },
      def: 'thin',
    },
    {
      k: 'corners',
      g: 'dims',
      t: 'select',
      label: 'Coins des barres',
      options: { round: 'Arrondis', both: 'Arrondis aux deux bouts', square: 'Droits' },
      def: 'round',
    },
    CORNER_R_FIELD,
    {
      k: 'rowSpace',
      g: 'dims',
      t: 'select',
      label: 'Espace entre les lignes',
      options: { none: 'Aucun', tight: 'Réduit', normal: 'Normal', loose: 'Large' },
      def: 'normal',
    },
    {
      k: 'serSpace',
      g: 'dims',
      t: 'select',
      label: 'Espace entre les barres d’une même ligne',
      options: { none: 'Aucun', tight: 'Réduit', normal: 'Normal', loose: 'Large' },
      def: 'normal',
    },
    { k: 'hideLabels', g: 'labels', t: 'bool', label: 'Masquer les libellés des barres' },
    {
      k: 'labelIn',
      g: 'labels',
      t: 'bool',
      label: 'Libellés dans les barres',
      when: (o) => !o.hideLabels,
      why: 'Désactivez « Masquer les libellés des barres » pour les écrire dans les barres.',
    },
    {
      k: 'nameWidth',
      g: 'labels',
      t: 'select',
      label: 'Largeur des libellés (se règle aussi en tirant le trait entre libellés et barres)',
      options: NAME_W_OPTIONS,
      def: 'auto',
      when: (o) => !o.labelIn && !o.hideLabels,
      why: 'Désactivez « Libellés dans les barres » et « Masquer les libellés des barres » pour régler leur largeur.',
    },
    {
      k: 'valuesIn',
      g: 'labels',
      when: (o) => !!o.showValues,
      why: 'Activez « Afficher les valeurs » pour les écrire dans les barres.',
      t: 'bool',
      label: 'Valeurs dans les barres (si affichées ; sinon après la barre quand ça ne rentre pas)',
    },
    ...axesFields(ORIGIN, {
      baselineWhen: {
        when: (o) => !o.labelIn && o.corners !== 'both',
        why: 'Désactivez « Libellés dans les barres » et choisissez d’autres coins que « Arrondis aux deux bouts » pour afficher la ligne de base.',
      },
    }),
    ...refFields(),
    ...axisTitleFields(), // lot 5 : comme les barres (vertical = catégories, au-dessus ; horizontal = valeurs, dessous à droite)
    { k: 'segments', g: 'axes', t: 'number', label: 'Graduations dans les barres', min: 0, max: 20, def: 0 },
    { k: 'legend', g: 'labels', t: 'bool', label: 'Afficher la légende' },
    {
      k: 'legendPos',
      g: 'labels',
      when: (o) => !!o.legend || o.legendPos === 'inside',
      why: 'Activez « Afficher la légende » pour choisir sa position.',
      t: 'select',
      label: 'Position de la légende (« Dans les barres » : noms des colonnes écrits dans chaque barre, sans légende séparée)',
      options: { bottom: 'En bas', top: 'En haut', inside: 'Dans les barres', ...LEGEND_SIDES },
    },
    ...legendPlaceFields((o) => !!o.legend && o.legendPos !== 'inside' && !o.legendIn),
    { k: 'showValues', g: 'labels', t: 'bool', label: 'Afficher les valeurs' },
    {
      k: 'stackValues',
      g: 'labels',
      t: 'select',
      label: 'Valeurs des barres empilées',
      options: { total: 'Total au bout de la barre', segments: 'Valeur de chaque segment' },
      def: 'total',
      when: (o) => o.style === 'stacked' && !!o.showValues,
      why: 'Choisissez « Empilées » (Structure) et activez « Afficher les valeurs » pour choisir ce que montrent les valeurs.',
    },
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
    ...calloutFields((o) => o.style !== 'panels', 'L’accolade n’existe pas dans la structure « En panneaux ».'),
    { t: 'table', k: 'rows', series: 'series', maxSeries: 8, label: 'Données', icons: true, softBreak: true, rich: true },
    {
      t: 'node',
      g: 'data',
      build: (root, ctx) => {
        const n = document.createElement('div');
        n.className = 'f';
        n.append(...iconImportPanel(root, ctx));
        return n;
      },
    },
  ],
  /* Interactions de l'éditeur : tirer le trait entre libellés et barres règle `nameWidth` (pas de 5 %) */
  edit: {
    start(hit, o, meta, api, pt0) {
      if (hit.kind !== 'split' || !meta) return null;
      const w0 = meta.labW;
      return {
        move(pt) {
          const p = Math.round(((w0 + pt.x - pt0.x) / meta.W) * 20) * 5;
          o.nameWidth = String(Math.max(NAME_W[0], Math.min(NAME_W[NAME_W.length - 1], p)));
          api.redraw();
        },
      };
    },
  },
  render(o, W, env) {
    return withAxisTitles(renderBars, o, W, env);
  },
};

/** Titres d'axes (lot 5) : titre de l'axe vertical (les catégories) au-dessus, titre de l'axe horizontal (les valeurs) dessous, à droite,
    au bout de l'axe des valeurs, avant la légende. Hauteur fixe ou « remplir » : les barres laissent la place aux titres. */
function withAxisTitles(draw, o, W, env) {
  const capPx = pxOf(typeIn(env).caption.size),
    tT = o.yTitle ? round3(capPx * 1.7) : 0,
    bT = o.xTitle ? round3(capPx * 1.5) : 0;
  if (!tT && !bT) return draw(o, W, env);
  const sized = o.hmode === 'fixed' || o.hmode === 'fill' || o.hmode === 'match';
  const r = draw(sized ? { ...o, hmode: 'fixed', hfixed: Math.max(60, heightOf(o, W, env, 0) - tT - bT) } : o, W, env),
    svg = r.node;
  if (!svg || svg.tagName.toLowerCase() !== 'svg') return r;
  const H = +svg.getAttribute('height') || 0,
    lg = [...svg.children].find((c) => c.classList && c.classList.contains('lg')),
    lgY = lg ? +lg.dataset.y : H,
    body = s('g', tT ? { transform: `translate(0 ${tT})` } : {});
  [...svg.childNodes].forEach((c) => {
    if (c !== lg) body.append(c);
  });
  svg.append(body);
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
          { x: W, y: tT + lgY - (lg ? VIZ.legendGap : 0) + capPx * 1.2, 'text-anchor': 'end', 'font-size': capPx, 'font-weight': 700 },
          fitText(o.xTitle, 700, SANS, capPx, W, 0.7).text,
        ),
        env,
        'xTitle',
      ),
    );
  if (lg) {
    /* la légende reste en bas (placement commun, legendplace.js) : elle descend sous les titres (`data-dy`, ses coordonnées gardent `data-y`) */
    lg.dataset.dy = tT + bT;
    lg.setAttribute('transform', `translate(0 ${tT + bT})`);
    svg.append(lg);
  }
  const H2 = H + tT + bT;
  svg.setAttribute('height', H2);
  svg.setAttribute('viewBox', `0 0 ${W} ${H2}`);
  return r;
}

function renderBars(o, W, env) {
  {
    /* libellés masqués : rendu d'une copie aux libellés vides (la barre part du bord gauche) ; l'icône de la ligne reste */
    if (o.hideLabels) o = { ...o, labelIn: false, nameWidth: 'auto', rows: (o.rows || []).map((r) => ({ ...r, label: '' })) };
    if (o.style === 'panels') return renderPanels(o, W, env);
    const T = typeIn(env); // styles du document (menu Texte)
    const legIn = o.legendPos === 'inside' || o.legendIn; // noms des séries écrits dans les barres (legendIn : ancien réglage)
    const series = o.series || [],
      rows = o.rows || [],
      k = Math.max(1, series.length);
    const stacked = o.style === 'stacked',
      segVals = stacked && o.stackValues === 'segments'; // valeur de chaque segment au lieu du total
    const capPx = pxOf(T.caption.size),
      numPx = pxOf(T.captionNum.size),
      suffix = o.suffix || '';
    const icW = rows.some((r) => r.icon && r.icon !== 'none') ? 24 + VIZ.iconGap : 0; // icône ou image (drapeau…) à gauche du libellé
    const share = NAME_W.includes(+o.nameWidth) ? +o.nameWidth / 100 : 0;
    /* style des libellés : tous (carte Textes, `names`) puis chacun (`rows[i].st`, barre au-dessus du libellé cliqué) ; stylé = texte riche */
    const stOf = rows.map((r) => styleOf(o, r)),
      richOf = (i) => needsRich(rows[i].label, stOf[i]),
      natW = (r, i) => (richOf(i) ? styledW(r.label, stOf[i], capPx, T.caption.weight) : labelW(r.label, T.caption.weight, capPx));
    const labW = o.labelIn
      ? icW
      : share
        ? Math.max(icW + VIZ.iconGap + 20, W * share)
        : rows.some((r) => stripMk(r.label || '').trim())
          ? Math.min(W * 0.4, Math.max(0, ...rows.map(natW)) + VIZ.iconGap) + icW
          : icW; // aucun libellé : la barre part du bord gauche
    /* libellés à gauche : sur plusieurs lignes s'il le faut (retours saisis, puis largeur), jamais coupés ni réduits */
    const labLh = labelLh(capPx),
      labMax = Math.max(10, labW - icW - VIZ.iconGap),
      labLines = rows.map((r, i) =>
        o.labelIn
          ? []
          : richOf(i)
            ? styledLines(r.label, stOf[i], capPx, T.caption.weight, labMax)
            : wrapLabel(r.label, T.caption.weight, capPx, labMax),
      ),
      /* hauteur d'un libellé plus haut qu'une ligne simple (plusieurs lignes, ou corps plus grand) ; 0 = celle des barres */
      labH = labLines.map((l, i) => {
        const hh = richOf(i) ? l.reduce((a, x) => a + x.lh, 0) : l.length * labLh;
        return hh > labLh ? hh : 0;
      });
    const total = (r) => series.reduce((a, _, j) => a + numVal(r, j), 0);
    const valW =
      o.showValues && !o.valuesIn
        ? mw(withUnit(o, fmt(1000, env.locale, o.decimals)), 700, '"Source Serif 4", serif', numPx) + VIZ.barGap * 2
        : 0;
    /* accolade « évolution » à droite, de la 1re à la dernière ligne (comme les barres) : bande réservée de `calloutW` */
    const co = o.callout && o.callout.on && rows.length > 1 ? o.callout : null,
      coW = co ? VIZ.calloutW : 0,
      xc = W - coW, // début de la zone de l'accolade
      coTx = xc + VIZ.calloutGap * 1.5 + VIZ.leaderGap,
      cb = co ? calloutBlock({ ...co, value: calloutValue(o, env.locale) }, T, W - coTx - 3) : null;
    const x0 = labW,
      span = Math.max(30, W - labW - valW - coW);
    let max = 0;
    rows.forEach((r) => {
      max = Math.max(max, stacked ? total(r) : Math.max(0, ...series.map((_, j) => numVal(r, j))));
    });
    const ref = refVal(o),
      refOk = ref != null && ref >= 0, // pas de valeur négative sur des barres
      refText = refOk ? refTxt(o) : '',
      refTop = refText ? Math.round(capPx * 1.5) : 0; // bande en haut pour le texte, sans toucher aux barres ni à leurs valeurs
    if (refOk) max = Math.max(max, ref); // l'échelle s'étend pour inclure le repère
    if (!max) max = 1;
    max = scaleTop(o, max);
    /* graduations : grille (verticale) et valeurs de l'axe (sous les barres, réserve comptée dans la hauteur) */
    const axV = !!o.axisValues,
      grid = gridOn(o),
      square = o.corners === 'square', // coins droits (def : arrondis)
      both = o.corners === 'both', // arrondis aux deux bouts (barre seule, « pilule ») : pas de ligne de base sur le bout arrondi
      base = (o.baseline ?? ORIGIN.baseline) && !o.labelIn && !both,
      rad = (bh) => cornerRad(o, bh, env);
    const tk = grid || axV ? ticks(0, max, gridN(o, Math.max(3, Math.floor(span / 80)))) : null,
      tickTxt = (v) => withUnit(o, tickFmt(v, tk, env.locale, o.decimals)),
      TK = tickStyle(o, env, capPx),
      axH = axV ? Math.round(TK.px * 1.4 + 3) : 0;
    const GF = { none: 0, tight: 0.5, normal: 1, loose: 2 },
      rGap = VIZ.hRowGap * (GF[o.rowSpace] ?? 1),
      sGap = VIZ.barGap * (GF[o.serSpace] ?? 1);
    const LG = o.legend && !legIn ? layoutLegend(seriesLegend(series, env, o), W, T) : null,
      legBlock = LG ? VIZ.legendGap + LG.h : 0,
      gaps = Math.max(0, rows.length - 1) * rGap;
    const natBh = VIZ.hBar * ({ thin: 0.6, thick: 1.5, xthick: 2 }[o.barSize] ?? 1),
      natBody = rows.length * (stacked ? natBh : k * natBh + (k - 1) * sGap) + gaps;
    /* hauteur fixe ou « remplir » : les barres s'épaississent (ou s'amincissent) pour occuper la hauteur demandée ; automatique = hauteur naturelle */
    const rowH = (b) => (stacked ? b : k * b + (k - 1) * sGap),
      extraOf = (b) => labH.reduce((a, h) => a + Math.max(0, h - rowH(b)), 0); // lignes plus hautes que leurs barres (libellé sur plusieurs lignes)
    let bh = natBh;
    if (o.hmode === 'fixed' || o.hmode === 'fill' || o.hmode === 'match') {
      const target = heightOf(o, W, env, natBody + extraOf(natBh) + axH + legBlock + refTop) - refTop;
      for (let pass = 0; pass < 2; pass++) {
        const f = Math.max(0.5, Math.min(4, (target - legBlock - axH - gaps - extraOf(bh)) / Math.max(1, natBody - gaps)));
        bh = Math.max(3, natBh * f);
      }
    }
    const rh = rowH(bh),
      slots = labH.map((h) => Math.max(rh, h)),
      rowY = [];
    slots.reduce((y, h, i) => ((rowY[i] = y), y + h + rGap), 0);
    const bodyH = slots.reduce((a, h) => a + h, 0) + gaps;
    const coOver = cb ? Math.max(0, cb.h - bodyH - axH) : 0, // texte de l'accolade plus haut que les barres : la place est réservée
      H = bodyH + axH + coOver + legBlock;
    const root = s('svg', {
      width: W,
      height: H + refTop,
      viewBox: `0 0 ${W} ${H + refTop}`,
      style: { display: 'block', overflow: 'visible' },
    });
    const svg = refTop ? s('g', { transform: `translate(0 ${refTop})` }) : root; // contenu décalé sous la bande du texte
    if (refTop) root.append(svg);
    if (tk)
      tk.out.forEach((v) => {
        const x = x0 + (v / max) * span;
        /* arrondis aux deux bouts : ni trait au départ ni au bout de l'échelle, qui dépasseraient des bouts arrondis */
        if (grid && !((base || both) && v === 0) && !(both && v >= max)) svg.append(gridLine(o, x, 0, x, bodyH, env));
        if (axV) {
          const txt = tickTxt(v),
            w = TK.w(txt),
            anchor = x + w / 2 > W ? 'end' : x - w / 2 < 0 ? 'start' : 'middle';
          svg.append(TK.text({ x: anchor === 'end' ? W : anchor === 'start' ? 0 : x, y: bodyH + 3 + TK.px, 'text-anchor': anchor }, txt));
        }
      });
    if (base)
      svg.append(
        pickLine(
          s('line', { x1: x0, y1: 0, x2: x0, y2: bodyH, stroke: lineInk(o, 'axis'), 'stroke-width': SW * (STROKE_K[o.baseWidth] || 1) }),
          env,
          'axis',
        ),
      );
    if (refOk) refV(svg, x0 + (ref / max) * span, 0, bodyH, refText, capPx, W, env, 'refText', lineInk(o, 'ref')); // par-dessus la grille, sous les barres
    const nSeg = Math.max(0, Math.min(20, Math.floor(+o.segments || 0)));
    /* graduations (traits de séparation des segments) et libellé dans la barre */
    const NUMF = { 'font-size': numPx, 'font-weight': 700, style: { fontFamily: 'var(--t-captionNum-family)' } };
    /* `tag` : rend le texte posé dans la barre cliquable (libellé de la ligne ou nom de la colonne) */
    const decor = (yy, w, lab, valTxt, vi = null, vj = null, tag = null) => {
      for (let q = 1; q < nSeg; q++) {
        const xx = x0 + (span * q) / nSeg;
        if (xx < x0 + w - 0.5) svg.append(s('line', { x1: xx, y1: yy, x2: xx, y2: yy + bh, stroke: 'currentColor', 'stroke-width': SW }));
      }
      const vw = valTxt && o.valuesIn ? mw(valTxt, 700, '"Source Serif 4", serif', numPx) : 0,
        lw = lab ? mw(lab, T.caption.weight, SANS, capPx) : 0;
      const fitsVal = vw > 0 && w >= (lw ? lw + VIZ.iconGap : 0) + vw + VIZ.iconGap * 2; // la valeur rentre dans la barre, après le libellé
      if (lab) {
        const f = fitText(lab, T.caption.weight, SANS, capPx, Math.max(20, w - VIZ.iconGap * 2 - (fitsVal ? vw + VIZ.iconGap : 0)), 0.6);
        const node = s(
          'text',
          { x: x0 + VIZ.iconGap, y: yy + bh / 2 + 0.33 * f.size, 'font-size': f.size, 'font-weight': T.caption.weight },
          f.text,
        );
        svg.append(tag ? tag(node) : node);
      }
      if (fitsVal)
        svg.append(
          editVal(
            s('text', { ...NUMF, x: x0 + w - VIZ.iconGap, y: yy + bh / 2 + 0.33 * numPx, 'text-anchor': 'end' }, valTxt),
            env,
            vi,
            vj,
          ),
        );
      return fitsVal;
    };
    const rowEnd = []; // bord droit de chaque ligne (barres et valeurs écrites après) : départ du pointillé de l'accolade
    const valRight = (x, txt) => x + VIZ.barGap * 1.5 + mw(txt, 700, '"Source Serif 4", serif', numPx);
    rows.forEach((r, i) => {
      const y = rowY[i] + (slots[i] - rh) / 2; // barres centrées sur la hauteur du libellé
      rowEnd[i] = x0;
      if (r.icon && r.icon !== 'none') svg.append(iconNode(o, r.icon, 0, y + rh / 2 - 12, 24, 24, 'blue', env.rc.icons));
      if (!o.labelIn) {
        if (richOf(i)) svg.append(tagText(drawStyled(labLines[i], icW, y + rh / 2), env, `rows.${i}`));
        else {
          const g = s('g');
          drawLabel(g, labLines[i], icW, y + rh / 2, labLh, capPx, T.caption.weight);
          svg.append(tagText(g, env, `rows.${i}`));
        }
      }
      let end = x0,
        inside = false;
      if (stacked) {
        let acc = 0;
        series.forEach((sr, j) => {
          const v = numVal(r, j);
          if (!v) return;
          const xa = x0 + (acc / max) * span,
            w = (v / max) * span;
          acc += v;
          end = xa + w;
          svg.append(
            s('path', {
              'data-color': env.ui ? `rows.${i}.colors.${j}` : null,
              'data-color-base': env.ui ? `series.${j}.color` : null,
              d: (() => {
                const last = acc >= total(r) && !square,
                  first = both && acc === v; // 1er segment non nul : bout gauche arrondi
                if (first) return pPath(xa, y, w, bh, rad(bh), last ? rad(bh) : 0);
                return last ? hPath(xa, y, w, bh, rad(bh)) : `M${xa},${y}h${w}v${bh}h${-w}Z`;
              })(),
              fill: colorRef(elColor(r, j, sr)),
              ...lineAttrs(o, env),
              'stroke-linejoin': 'round',
            }),
          );
          /* valeur de chaque segment, centrée, si elle rentre (encre lisible sur la couleur du segment) */
          if (segVals && o.showValues) {
            const vt = withUnit(o, fmt(v, env.locale, o.decimals));
            if (w >= mw(vt, 700, '"Source Serif 4", serif', numPx) + VIZ.iconGap)
              svg.append(
                s(
                  'text',
                  {
                    x: xa + w / 2,
                    y: y + bh / 2 + 0.33 * numPx,
                    'text-anchor': 'middle',
                    'font-size': numPx,
                    'font-weight': 700,
                    fill: inkOn(env, elColor(r, j, sr)),
                    style: { fontFamily: 'var(--t-captionNum-family)' },
                  },
                  vt,
                ),
              );
          }
          if ((legIn || (o.labelIn && !r.label)) && sr.name && w > mw(sr.name, T.caption.weight, SANS, capPx) + VIZ.iconGap * 2)
            svg.append(
              serName(
                s(
                  'text',
                  {
                    x: xa + w / 2,
                    y: y + bh / 2 + 0.33 * capPx,
                    'text-anchor': 'middle',
                    'font-size': capPx,
                    'font-weight': T.caption.weight,
                  },
                  sr.name,
                ),
                env,
                o,
                sr,
                j,
              ),
            );
        });
        inside = decor(
          y,
          end - x0,
          o.labelIn ? stripMk(r.label) : '',
          o.showValues && !segVals ? withUnit(o, fmt(total(r), env.locale, o.decimals)) : '',
          null,
          null,
          (n) => tagText(n, env, `rows.${i}`),
        );
      } else
        series.forEach((sr, j) => {
          const w = (numVal(r, j) / max) * span,
            yy = y + j * (bh + sGap);
          end = Math.max(end, x0 + w);
          svg.append(
            s('path', {
              'data-color': env.ui ? `rows.${i}.colors.${j}` : null,
              'data-color-base': env.ui ? `series.${j}.color` : null,
              d: square
                ? `M${x0},${yy}h${Math.max(w, 0.0001)}v${bh}h${-Math.max(w, 0.0001)}Z`
                : both
                  ? pPath(x0, yy, Math.max(w, 0.0001), bh, rad(bh), rad(bh))
                  : hPath(x0, yy, Math.max(w, 0.0001), bh, rad(bh)),
              fill: colorRef(elColor(r, j, sr)),
              ...lineAttrs(o, env),
              'stroke-linejoin': 'round',
            }),
          );
          const vTxt = withUnit(o, fmt(numVal(r, j), env.locale, o.decimals));
          const ins = decor(
            yy,
            w,
            [j === 0 && o.labelIn ? stripMk(r.label) : '', legIn || (o.labelIn && !r.label) ? sr.name : ''].filter(Boolean).join(' · '),
            o.showValues ? vTxt : '',
            i,
            j,
            j === 0 && o.labelIn ? (n) => tagText(n, env, `rows.${i}`) : (n) => serName(n, env, o, sr, j),
          );
          rowEnd[i] = Math.max(rowEnd[i], o.showValues && !ins ? valRight(x0 + w, vTxt) : x0 + w);
          if (o.showValues && !ins)
            svg.append(
              editVal(
                s(
                  'text',
                  {
                    x: x0 + w + VIZ.barGap * 1.5,
                    y: yy + bh / 2 + 0.33 * numPx,
                    'font-size': numPx,
                    'font-weight': 700,
                    style: { fontFamily: 'var(--t-captionNum-family)' },
                  },
                  withUnit(o, fmt(numVal(r, j), env.locale, o.decimals)),
                ),
                env,
                i,
                j,
              ),
            );
        });
      if (stacked)
        rowEnd[i] = o.showValues && !inside && !segVals ? valRight(end, withUnit(o, fmt(total(r), env.locale, o.decimals))) : end;
      if (stacked && o.showValues && !inside && !segVals)
        svg.append(
          editVal(
            s(
              'text',
              {
                x: end + VIZ.barGap * 1.5,
                y: y + bh / 2 + 0.33 * numPx,
                'font-size': numPx,
                'font-weight': 700,
                style: { fontFamily: 'var(--t-captionNum-family)' },
              },
              withUnit(o, fmt(total(r), env.locale, o.decimals)),
            ),
            env,
          ),
        );
    });
    if (co) {
      const mid = (i) => rowY[i] + slots[i] / 2,
        last = rows.length - 1,
        bx = xc + VIZ.calloutGap * 1.5,
        tick = bx - VIZ.calloutGap;
      const lead = (i) =>
        rowEnd[i] + VIZ.barGap < tick
          ? s('line', { x1: rowEnd[i] + VIZ.barGap, y1: mid(i), x2: tick, y2: mid(i), 'stroke-dasharray': '1.5 2' })
          : null;
      svg.append(
        s(
          'g',
          { fill: 'none', stroke: 'currentColor', 'stroke-width': SW },
          lead(0),
          lead(last),
          s('path', { d: `M${tick},${mid(0)}H${bx}V${mid(last)}H${tick}` }),
        ),
      );
      const top = Math.max(0, Math.min((mid(0) + mid(last)) / 2 - cb.h / 2, bodyH + axH + coOver - cb.h));
      cb.draw(svg, coTx, top, env);
    }
    if (LG) {
      if (LG.lines.length > 1)
        drawLegendWrap(svg, LG, H - LG.h); // noms trop longs pour une ligne : la légende passe à la ligne, au même corps
      else drawLegend(svg, seriesLegend(series, env, o), H - VIZ.legendH, W, null, null, T);
    }
    rows.forEach((_, i) => svg.append(reorderHit(env, 'rows', i, 'y', 0, rowY[i] - rGap / 2, W, slots[i] + rGap)));
    /* éditeur : trait à tirer entre libellés et barres (largeur des libellés), jamais exporté */
    if (env.ui && !o.labelIn)
      svg.append(
        s(
          'g',
          { class: 'viz-split', 'data-hit': 'split:0', style: { cursor: 'col-resize' } },
          s('rect', { x: x0 - 5, y: -3, width: 10, height: bodyH + 6, fill: 'rgba(0,0,0,0)' }),
          s('line', {
            class: 'viz-split-line', // visible au survol seulement (app.css)
            x1: x0,
            y1: -3,
            x2: x0,
            y2: bodyH + 3,
            stroke: 'var(--handle, #F28C28)',
            'stroke-width': 1.5,
            'stroke-dasharray': '3 2',
          }),
        ),
      );
    return { node: root, meta: { W, labW } };
  }
}

/** « En panneaux » : un panneau par colonne de données, côte à côte, nom de la colonne au-dessus ; libellés des lignes à gauche
    (une seule fois) ; chaque barre sur une piste pleine largeur (`trackBg`, 100 % de l'échelle) ; valeur dans la barre si elle
    rentre (encre lisible sur la couleur), sinon juste après ; filets pointillés entre les lignes (`panelRules`).
    Échelle commune à tous les panneaux : `scaleMax`, sinon 100 pour des pourcentages, sinon la plus grande valeur. */
function renderPanels(o, W, env) {
  const T = typeIn(env),
    series = o.series || [],
    rows = o.rows || [],
    k = Math.max(1, series.length);
  const capPx = pxOf(T.caption.size),
    numPx = pxOf(T.captionNum.size),
    suffix = o.suffix || '',
    square = o.corners === 'square';
  const icW = rows.some((r) => r.icon && r.icon !== 'none') ? 24 + VIZ.iconGap : 0;
  /* libellés à gauche : style de tous les libellés puis le sien, texte riche s'il est stylé */
  const stOf = rows.map((r) => styleOf(o, r)),
    richOf = (i) => needsRich(rows[i].label, stOf[i]),
    natW = (r, i) => (richOf(i) ? styledW(r.label, stOf[i], capPx, T.caption.weight) : labelW(r.label, T.caption.weight, capPx));
  const share = NAME_W.includes(+o.nameWidth) ? +o.nameWidth / 100 : 0;
  const labW = share
    ? Math.max(icW + VIZ.iconGap + 20, W * share)
    : rows.some((r) => stripMk(r.label || '').trim())
      ? Math.min(W * 0.4, Math.max(0, ...rows.map(natW)) + VIZ.iconGap * 2) + icW
      : icW; // aucun libellé : les panneaux partent du bord gauche
  const labLh = labelLh(capPx),
    labMax = Math.max(10, labW - icW - VIZ.iconGap * 2),
    labLines = rows.map((r, i) =>
      richOf(i) ? styledLines(r.label, stOf[i], capPx, T.caption.weight, labMax) : wrapLabel(r.label, T.caption.weight, capPx, labMax),
    ),
    labH = labLines.map((l, i) => (richOf(i) ? l.reduce((a, x) => a + x.lh, 0) : l.length * labLh));
  /* panneaux */
  const pGap = VIZ.barGap * 4 * ({ tight: 0.5, loose: 2 }[o.panelGap] ?? 1),
    x0 = labW,
    pw = Math.max(20, (W - x0 - pGap * (k - 1)) / k),
    px = (j) => x0 + j * (pw + pGap);
  let max = 0;
  rows.forEach((r) => series.forEach((_, j) => (max = Math.max(max, numVal(r, j)))));
  if (!(+o.scaleMax > 0) && max <= 100 && /%/.test(suffix)) max = 100;
  max = scaleTop(o, max || 1);
  /* hauteurs : en-têtes des panneaux, puis une barre par ligne (au moins la hauteur du libellé) */
  const headH = series.some((sr) => (sr.name || '').trim()) ? Math.round(capPx * 1.7) : 0;
  const GF = { none: 0, tight: 0.5, normal: 1, loose: 2 },
    rGap = VIZ.hRowGap * (GF[o.rowSpace] ?? 1) + (o.panelRules === false ? 0 : 4);
  const natBh = Math.max(VIZ.hBar * 1.6, numPx * 1.6) * ({ thin: 0.6, thick: 1.5, xthick: 2 }[o.barSize] ?? 1);
  let bh = natBh;
  const slotOf = (b) => labH.map((h) => Math.max(b, h)),
    bodyOf = (b) => slotOf(b).reduce((a, h) => a + h, 0) + Math.max(0, rows.length - 1) * rGap;
  if (o.hmode === 'fixed' || o.hmode === 'fill' || o.hmode === 'match') {
    const target = heightOf(o, W, env, headH + bodyOf(natBh)) - headH;
    const f = Math.max(
      0.5,
      Math.min(4, (target - Math.max(0, rows.length - 1) * rGap) / Math.max(1, bodyOf(natBh) - Math.max(0, rows.length - 1) * rGap)),
    );
    bh = Math.max(6, natBh * f);
  }
  const slots = slotOf(bh),
    rowY = [];
  slots.reduce((y, h, i) => ((rowY[i] = y), y + h + rGap), headH);
  const H = headH + bodyOf(bh);
  const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
  /* en-têtes des panneaux (noms des colonnes) */
  if (headH)
    series.forEach((sr, j) => {
      const f = fitText(sr.name || '', T.caption.weight, SANS, serPx(o, sr, capPx), pw, 0.7);
      svg.append(
        serName(
          s('text', { x: px(j), y: headH - capPx * 0.55, 'font-size': f.size, 'font-weight': T.caption.weight }, f.text),
          env,
          o,
          sr,
          j,
        ),
      );
    });
  const NUMF = { 'font-size': numPx, 'font-weight': 700, style: { fontFamily: 'var(--t-captionNum-family)' } };
  /* piste : `trackBg` ('' = aucune), par défaut la teinte du gris (de l'EU Blue si la palette n'a plus de gris) */
  const track = o.trackBg === '' ? null : o.trackBg || (env.pal && !env.pal.grey ? 'tint-blue' : 'tint-grey');
  rows.forEach((r, i) => {
    const y = rowY[i] + (slots[i] - bh) / 2,
      mid = y + bh / 2;
    /* filet pointillé sous la ligne (pas sous la dernière) */
    if (o.panelRules !== false && i < rows.length - 1) {
      const ry = rowY[i] + slots[i] + rGap / 2;
      svg.append(
        s('line', { x1: 0, y1: ry, x2: W, y2: ry, stroke: 'currentColor', 'stroke-width': SW, 'stroke-dasharray': '1 2', opacity: 0.45 }),
      );
    }
    if (r.icon && r.icon !== 'none') svg.append(iconNode(o, r.icon, 0, mid - 12, 24, 24, 'blue', env.rc.icons));
    if (richOf(i)) svg.append(tagText(drawStyled(labLines[i], icW, mid), env, `rows.${i}`));
    else {
      const g = s('g');
      drawLabel(g, labLines[i], icW, mid, labLh, capPx, T.caption.weight);
      svg.append(tagText(g, env, `rows.${i}`));
    }
    series.forEach((sr, j) => {
      const x = px(j),
        v = numVal(r, j),
        w = Math.max(0, Math.min(pw, (v / max) * pw)),
        key = elColor(r, j, sr);
      if (track) svg.append(s('rect', { x, y, width: pw, height: bh, fill: colorRef(track) }));
      svg.append(
        s('path', {
          'data-color': env.ui ? `rows.${i}.colors.${j}` : null,
          'data-color-base': env.ui ? `series.${j}.color` : null,
          d:
            square || w < 1
              ? `M${x},${y}h${Math.max(w, 0.0001)}v${bh}h${-Math.max(w, 0.0001)}Z`
              : hPath(x, y, w, bh, cornerRad(o, bh, env)),
          fill: colorRef(key),
          ...lineAttrs(o, env),
          'stroke-linejoin': 'round',
        }),
      );
      if (!o.showValues) return;
      const txt = withUnit(o, fmt(v, env.locale, o.decimals)),
        tw = mw(txt, 700, '"Source Serif 4", serif', numPx),
        pad = VIZ.iconGap * 0.67; // 6 px
      if (w >= tw + pad * 1.5)
        svg.append(editVal(s('text', { ...NUMF, x: x + pad, y: mid + 0.33 * numPx, fill: inkOn(env, key) }, txt), env, i, j)); // dans la barre
      else svg.append(editVal(s('text', { ...NUMF, x: Math.min(x + w + pad, x + pw - tw), y: mid + 0.33 * numPx }, txt), env, i, j)); // après la barre
    });
  });
  rows.forEach((_, i) => svg.append(reorderHit(env, 'rows', i, 'y', 0, rowY[i] - rGap / 2, W, slots[i] + rGap)));
  return { node: svg, meta: { W, labW } };
}
