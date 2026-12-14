/* Barres verticales : une série, groupées, jumelées (barre arrière décalée, comme sur les captures) ou empilées. */
import { VIZ } from '../tokens.js';
import { iconNode, iconImportPanel } from './picto.js';
import {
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
  SANS,
  SERIF,
  round3,
  calloutBlock,
  editVal,
  calloutFields,
  calloutValue,
  drawLegend,
  layoutLegend,
  drawLegendWrap,
  numVal,
  fitText,
  mw,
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
  wrapLabel,
  labelLh,
  drawLabel,
  seriesLegend,
  cornerRad,
  CORNER_R_FIELD,
  tagOpt,
  lineInk,
  pickLine,
  withUnit,
  tickStyle,
  serName,
  serPx,
} from './util.js';
import { styleOf, needsRich, styledLines, drawStyled, tagText, labelAngle, rotLabel, rotHeight, drawRotLabel } from './labelstyle.js';
import { axesFields, axisTitleFields, refFields, labelAngleField } from './axes.js';
import { t } from '../i18n.js';
import { LEGEND_SIDES, legendPlaceFields } from './legendplace.js';
import { biggestFirst, rowValue } from './placement.js';

/** Aspect d'origine de la carte « Axes et grille » (barres d'avant la carte : ni grille, ni valeurs d'axe, ni ligne de base) */
const ORIGIN = { grid: false, gridStyle: 'solid', gridTone: 'light', axisValues: false, baseline: false };

const barPath = (x, y, w, h, r) => {
  r = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}L${x},${y + r}A${r},${r} 0 0 1 ${x + r},${y}L${x + w - r},${y}A${r},${r} 0 0 1 ${x + w},${y + r}L${x + w},${y + h}Z`;
};
/** barre arrondie en haut (`rt`) et en bas (`rb`) : bouts d'une barre « Arrondis aux deux bouts » */
const vPath = (x, y, w, h, rt, rb) => {
  rb = Math.max(0, Math.min(rb, w / 2, h / 2));
  rt = Math.max(0, Math.min(rt, w / 2, h - rb));
  return (
    `M${x},${y + h - rb}V${y + rt}A${rt},${rt} 0 0 1 ${x + rt},${y}H${x + w - rt}A${rt},${rt} 0 0 1 ${x + w},${y + rt}` +
    `V${y + h - rb}A${rb},${rb} 0 0 1 ${x + w - rb},${y + h}H${x + rb}A${rb},${rb} 0 0 1 ${x},${y + h - rb}Z`
  );
};

export default {
  label: 'Barres (jumelées, groupées, empilées)',
  /** aspect des anciens défauts (accolade affichée, valeur saisie) : fiche d'exemple et documents de référence seulement (`withAxesOrigin`), jamais à la migration */
  legacyLook: { callout: { on: true, value: '+64%', text: 'text to the figures' } },
  icon: 'chart-bar',
  family: 'compare',
  defaults: () => ({
    style: 'overlap',
    ratio: '16:9',
    legend: true,
    showValues: false,
    decimals: 0,
    suffix: '',
    series: [
      { name: 'Label 1', color: 'sky' },
      { name: 'Label 2', color: 'yellow' },
    ],
    rows: [
      { label: '2021', v: [50, 48] },
      { label: '2022', v: [56, 54] },
      { label: '2023', v: [72, 34] },
      { label: '2024', v: [80, 38] },
      { label: '2025', v: [82, 36] },
    ],
    callout: { on: false, calc: 'pct', value: '', text: '' }, // comparaison : décochée, écart calculé
    grid: true,
    gridStyle: 'solid',
    gridTone: 'light',
    axisValues: false,
    baseline: false,
    scaleMax: 0,
    gridCount: '0',
    refLine: false,
    refValue: 0,
    refText: '',
  }),
  actions: [biggestFirst(rowValue)], // trie les lignes (placement.js)
  heights: ['ratio', 'fixed', 'fill'],
  /** textes saisis montrés dans la carte Textes (noms des catégories) */
  textItems: (o) => (o.rows || []).map((r, i) => ({ obj: r, k: 'label', label: `${t('Libellé')} ${i + 1}` })),
  fields: [
    {
      k: 'style',
      g: 'struct',
      t: 'select',
      label: 'Plusieurs colonnes',
      options: { overlap: 'Jumelées (2 colonnes qui se chevauchent)', grouped: 'Côte à côte', stacked: 'Empilées' },
    },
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
    { k: 'showValues', g: 'labels', t: 'bool', label: 'Afficher les valeurs (empilées : total)' },
    {
      k: 'barSize',
      g: 'dims',
      t: 'select',
      label: 'Épaisseur des barres',
      options: { thin: 'Fine', normal: 'Normale', thick: 'Épaisse' },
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
      k: 'groupSpace',
      g: 'dims',
      t: 'select',
      label: 'Espace entre les groupes de barres',
      options: { none: 'Aucun', tight: 'Réduit', normal: 'Normal', loose: 'Large' },
      def: 'normal',
    },
    {
      k: 'serSpace',
      g: 'dims',
      t: 'select',
      label: 'Espace entre les barres d’un même groupe',
      options: { none: 'Aucun', tight: 'Réduit', normal: 'Normal', loose: 'Large' },
      def: 'normal',
    },
    {
      k: 'valuesIn',
      g: 'labels',
      when: (o) => !!o.showValues,
      why: 'Activez « Afficher les valeurs » pour les écrire dans les barres.',
      t: 'bool',
      label: 'Valeurs dans les barres (si elles rentrent)',
    },
    { k: 'hideLabels', g: 'labels', t: 'bool', label: 'Masquer les libellés des barres' },
    {
      k: 'labelIn',
      g: 'labels',
      t: 'bool',
      label: 'Libellés dans les barres (au pied de la barre)',
      when: (o) => !o.hideLabels,
      why: 'Désactivez « Masquer les libellés des barres » pour les écrire dans les barres.',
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
    ...calloutFields(),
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
  render(o, W, env) {
    const T = typeIn(env); // styles du document (menu Texte)
    const legIn = o.legendPos === 'inside' || o.legendIn; // noms des séries écrits dans les barres (legendIn : ancien réglage)
    const series = o.series || [],
      rows = o.rows || [],
      k = Math.max(1, series.length),
      n = Math.max(1, rows.length);
    const stacked = o.style === 'stacked',
      overlap = o.style === 'overlap' && k === 2;
    const H = Math.max(120, heightOf(o, W, env, null));
    const co = o.callout && o.callout.on && rows.length > 1 ? o.callout : null;
    const xc = W - (co ? VIZ.calloutW : 0); // début de la zone de l'accolade
    const hasIcons = rows.some((r) => r.icon && r.icon !== 'none'),
      iconSz = 33,
      catH0 = (o.labelIn || o.hideLabels || !rows.some((r) => String(r.label || '').trim()) ? 6 : VIZ.catH) + (hasIcons ? iconSz + 6 : 0);
    const capPx = pxOf(T.caption.size),
      numPx = pxOf(T.captionNum.size);
    const ref = refVal(o),
      refOk = ref != null && ref >= 0, // pas de valeur négative sur des barres
      refText = refOk ? refTxt(o) : '',
      refW = refRoom(refText, capPx, xc);
    const x1 = xc - refW; // fin du graphique : le texte du repère est posé juste après
    const yT = o.yTitle ? capPx * 1.7 : 0, // titre de l'axe vertical, au-dessus du graphique
      xT = o.xTitle ? capPx * 1.5 : 0; // titre de l'axe horizontal, sous les catégories
    const total = (r) => series.reduce((a, _, j) => a + numVal(r, j), 0);
    const metric = (r) => (stacked ? total(r) : numVal(r, 0)); // valeur suivie par l'accolade
    let max = 0;
    rows.forEach((r) => {
      if (stacked) max = Math.max(max, total(r));
      else
        series.forEach((_, j) => {
          max = Math.max(max, numVal(r, j));
        });
    });
    if (refOk) max = Math.max(max, ref); // l'échelle s'étend pour inclure le repère
    if (!max) max = 1;
    max = scaleTop(o, max);
    const suffix = o.suffix || '';
    /* graduations : grille et valeurs de l'axe (à gauche, la réserve décale le graphique) */
    const axV = !!o.axisValues,
      grid = gridOn(o),
      square = o.corners === 'square', // coins droits (def : arrondis)
      both = o.corners === 'both', // arrondis aux deux bouts : pas de ligne de base sous le bout arrondi
      base = (o.baseline ?? ORIGIN.baseline) && !both;
    const tk = grid || axV ? ticks(0, max, gridN(o, 5)) : null,
      tickTxt = (v) => withUnit(o, tickFmt(v, tk, env.locale, o.decimals)),
      TK = tickStyle(o, env, capPx);
    let px0 = axV ? Math.max(0, ...tk.out.map((v) => TK.w(tickTxt(v)))) + 8 : 0;
    let slot = (x1 - px0) / n;
    /* noms des catégories : sur plusieurs lignes s'il le faut (retours saisis, puis largeur de la case), jamais coupés ni réduits */
    /* style des libellés : tous (carte Textes) puis chacun (`rows[i].st`) ; un libellé stylé passe par le texte riche */
    const labLh = labelLh(capPx),
      stOf = rows.map((r) => styleOf(o, r)),
      richOf = (i) => needsRich(rows[i].label, stOf[i]),
      rot = o.labelIn || o.hideLabels ? 0 : labelAngle(o), // libellés tournés (carte Axes et grille)
      rotL = rot ? rows.map((r, i) => rotLabel(r.label, stOf[i], capPx, T.caption.weight)) : null,
      catLines =
        o.labelIn || o.hideLabels || rot
          ? []
          : rows.map((r, i) =>
              richOf(i)
                ? styledLines(r.label, stOf[i], capPx, T.caption.weight, Math.max(10, slot - 3))
                : wrapLabel(r.label, T.caption.weight, capPx, Math.max(10, slot - 3)),
            ),
      linesH = (l, i) => (richOf(i) ? l.reduce((a, x) => a + x.lh, 0) : l.length * labLh),
      catMore = rotL
        ? Math.max(0, Math.max(0, ...rotL.map((L) => rotHeight(L, rot))) + 6 - VIZ.catH)
        : Math.max(0, ...catLines.map((l, i) => linesH(l, i) - labLh)),
      catH = catH0 + catMore;
    /* libellés inclinés à 45° : ils descendent vers la gauche ; le graphique se décale pour que le 1er ne sorte pas à gauche */
    for (let pass = 0; rot === 45 && pass < 2; pass++) {
      const pad = Math.max(0, ...rotL.map((L, i) => (L.w + L.lh / 2) * Math.SQRT1_2 - (px0 + slot * (i + 0.5))));
      if (pad < 0.5) break;
      px0 += pad;
      slot = (x1 - px0) / n;
    }
    const LG = o.legend && !legIn ? layoutLegend(seriesLegend(series, env, o), W, T) : null;
    const baseY = H - (LG ? VIZ.legendGap + LG.h : 0) - catH - xT,
      plotTop = VIZ.plotTop + yT,
      plotH = baseY - plotTop;
    const sGap = VIZ.barGap * ({ none: 0, tight: 0.5, normal: 1, loose: 2 }[o.serSpace] ?? 1),
      wf = ({ thin: 0.7, thick: 1.3 }[o.barSize] ?? 1) * ({ tight: 1.2, loose: 0.8 }[o.groupSpace] ?? 1),
      capW = VIZ.barMaxW * Math.max(1, wf);
    const bw =
      o.groupSpace === 'none'
        ? stacked
          ? slot
          : overlap
            ? slot / (1 + VIZ.pairOffset) // la paire (barre arrière décalée) tient dans sa case : pas de chevauchement entre groupes
            : Math.max(2, (slot - (k - 1) * sGap) / k)
        : Math.min(
            slot * (overlap ? 0.92 / (1 + VIZ.pairOffset) : 0.92),
            wf *
              (stacked
                ? Math.min(slot * 0.5, VIZ.barMaxW)
                : overlap
                  ? Math.min(slot * 0.44, VIZ.barMaxW)
                  : Math.min((slot * 0.72 - (k - 1) * sGap) / k, VIZ.barMaxW)),
          );
    const yOf = (v) => baseY - (v / max) * plotH;
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
    if (tk)
      tk.out.forEach((v) => {
        const y = yOf(v);
        /* arrondis aux deux bouts : ni trait au départ ni au bout de l'échelle, qui dépasseraient des bouts arrondis */
        if (grid && !((base || both) && v === 0) && !(both && v >= max)) svg.append(gridLine(o, px0, y, x1, y, env));
        if (axV) svg.append(TK.text({ x: px0 - 6, y: y + 0.33 * TK.px, 'text-anchor': 'end' }, tickTxt(v)));
      });
    if (base)
      svg.append(
        pickLine(
          s('line', {
            x1: px0,
            y1: baseY,
            x2: x1,
            y2: baseY,
            stroke: lineInk(o, 'axis'),
            'stroke-width': SW * (STROKE_K[o.baseWidth] || 1),
          }),
          env,
          'axis',
        ),
      );
    if (refOk) refH(svg, yOf(ref), px0, x1, refText, capPx, refW, env, 'refText', lineInk(o, 'ref')); // par-dessus la grille, sous les barres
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
            { x: (px0 + x1) / 2, y: baseY + catH + capPx * 1.2, 'text-anchor': 'middle', 'font-size': capPx, 'font-weight': 700 },
            fitText(o.xTitle, 700, SANS, capPx, x1 - px0, 0.7).text,
          ),
          env,
          'xTitle',
        ),
      );

    const barX = rows.map((_, i) => {
      const cx = px0 + slot * (i + 0.5),
        xs = [];
      if (stacked)
        series.forEach((_, j) => {
          xs[j] = cx - bw / 2;
        });
      else if (overlap) {
        const gx = cx - (bw * (1 + VIZ.pairOffset)) / 2;
        xs[1] = gx;
        xs[0] = gx + bw * VIZ.pairOffset;
      } else {
        const tw = k * bw + (k - 1) * sGap,
          gx = cx - tw / 2;
        series.forEach((_, j) => {
          xs[j] = gx + j * (bw + sGap);
        });
      }
      return xs;
    });

    // accolade (avant les barres : le pointillé passe derrière)
    if (co) {
      const yFirst = yOf(metric(rows[0])),
        yLast = yOf(metric(rows[rows.length - 1]));
      const bx = xc + VIZ.calloutGap / 2;
      svg.append(
        s(
          'g',
          { fill: 'none', stroke: 'currentColor', 'stroke-width': SW },
          s('line', { x1: barX[0][0] + bw, y1: yFirst, x2: bx, y2: yFirst, 'stroke-dasharray': '1.5 2' }),
          s('path', { d: `M${bx - VIZ.calloutGap},${yLast}H${bx}V${yFirst}` }),
        ),
      );
      const midY = (yFirst + yLast) / 2,
        tx = bx + VIZ.calloutGap + VIZ.leaderGap;
      const cb = calloutBlock({ ...co, value: calloutValue(o, env.locale) }, T, VIZ.calloutW - (tx - xc) - 3);
      cb.draw(svg, tx, Math.max(0, midY - cb.h / 2), env);
    }

    /* round : bout haut arrondi (dernier segment) ; foot : bout bas arrondi (« Arrondis aux deux bouts », 1er segment) */
    const bar = (x, y, h, color, round, j, i, foot = both) =>
      s('path', {
        'data-color': env.ui ? `rows.${i}.colors.${j}` : null,
        'data-color-base': env.ui ? `series.${j}.color` : null,
        d:
          foot && !square
            ? vPath(x, y, bw, Math.max(h, 0.0001), round ? cornerRad(o, bw, env) : 0, cornerRad(o, bw, env))
            : round && !square
              ? barPath(x, y, bw, Math.max(h, 0.0001), cornerRad(o, bw, env))
              : `M${x},${y}h${bw}v${h}h${-bw}Z`,
        fill: colorRef(color),
        ...lineAttrs(o, env),
        'stroke-linejoin': 'round',
      });
    rows.forEach((r, i) => {
      if (stacked) {
        let acc = 0;
        series.forEach((sr, j) => {
          const v = numVal(r, j);
          if (!v) return;
          const y0 = yOf(acc + v),
            h = yOf(acc) - y0;
          acc += v;
          svg.append(bar(barX[i][j], y0, h, elColor(r, j, sr), j === series.length - 1 || acc >= total(r), j, i, both && acc === v));
        });
      } else
        series.forEach((sr, j) => {
          const y = yOf(numVal(r, j));
          svg.append(bar(barX[i][j], y, baseY - y, elColor(r, j, sr), true, j, i));
        });
    });
    /* texte dans les barres : valeur en haut, libellé au pied, nom de série à la verticale au milieu — seulement si ça rentre */
    const inValue = new Set();
    const fitIn = (txt, wt, fam, px) => fitText(txt, wt, fam, px, Math.max(8, bw - 4), 0.5);
    const inside = (i, j, v, sr) => {
      const x = barX[i][j],
        yT = yOf(v),
        hh = baseY - yT,
        cx = x + bw / 2;
      let top = yT + 3,
        bot = baseY - 3;
      if (o.valuesIn && o.showValues) {
        const f = fitIn(withUnit(o, fmt(v, env.locale, o.decimals)), 700, SERIF, numPx);
        if (hh >= f.size + 8) {
          svg.append(
            editVal(
              s(
                'text',
                {
                  x: cx,
                  y: top + 0.82 * f.size,
                  'text-anchor': 'middle',
                  'font-size': f.size,
                  'font-weight': 700,
                  style: { fontFamily: 'var(--t-captionNum-family)' },
                },
                f.text,
              ),
              env,
              i,
              sr ? j : null,
            ),
          );
          top += f.size + 3;
          inValue.add(i + ':' + j);
        }
      }
      if (o.labelIn && !o.hideLabels && j === 0 && rows[i].label) {
        const f = fitIn(rows[i].label, T.caption.weight, SANS, capPx);
        if (bot - top >= f.size + 2) {
          svg.append(
            s(
              'text',
              { x: cx, y: bot - 0.2 * f.size, 'text-anchor': 'middle', 'font-size': f.size, 'font-weight': T.caption.weight },
              f.text,
            ),
          );
          bot -= f.size + 3;
        }
      }
      if (legIn && !stacked && sr && sr.name) {
        const npx = serPx(o, sr, capPx),
          tw = mw(sr.name, T.caption.weight, SANS, npx);
        if (bot - top >= tw + 6) {
          const cy = (top + bot) / 2;
          svg.append(
            serName(
              s(
                'text',
                {
                  x: cx,
                  y: cy + 0.33 * npx,
                  'text-anchor': 'middle',
                  'font-size': npx,
                  'font-weight': T.caption.weight,
                  transform: `rotate(-90 ${cx} ${cy})`,
                },
                sr.name,
              ),
              env,
              o,
              sr,
              j,
            ),
          );
        }
      }
    };
    rows.forEach((r, i) => {
      if (stacked) inside(i, 0, total(r), null);
      else series.forEach((sr, j) => inside(i, j, numVal(r, j), sr));
    });
    const vMax = slot / (stacked ? 1 : k) - 2;
    const valText = (x, y, v, i, j) => {
      const f = fitText(withUnit(o, fmt(v, env.locale, o.decimals)), 700, SERIF, numPx, vMax, 0.5);
      svg.append(
        editVal(
          s(
            'text',
            { x, y, 'text-anchor': 'middle', 'font-size': f.size, 'font-weight': 700, style: { fontFamily: 'var(--t-captionNum-family)' } },
            f.text,
          ),
          env,
          i,
          j,
        ),
      );
    };
    if (o.showValues)
      rows.forEach((r, i) => {
        if (stacked) {
          if (!inValue.has(i + ':0')) valText(barX[i][0] + bw / 2, yOf(total(r)) - 3, total(r));
        } else
          series.forEach((_, j) =>
            inValue.has(i + ':' + j) ? null : valText(barX[i][j] + bw / 2, yOf(numVal(r, j)) - 3, numVal(r, j), i, j),
          );
      });
    if (rotL)
      rotL.forEach((L, i) =>
        svg.append(tagText(drawRotLabel(L, px0 + slot * (i + 0.5), baseY + (catH0 - VIZ.catH) + 4, rot), env, `rows.${i}`)),
      );
    if (!o.labelIn && !o.hideLabels)
      catLines.forEach((lines, i) => {
        const x = px0 + slot * (i + 0.5),
          top = baseY + (catH0 - VIZ.catH) + VIZ.catH / 2 + 1 - labLh / 2; // 1re ligne à sa place d'origine, les suivantes dessous
        if (richOf(i)) {
          svg.append(tagText(drawStyled(lines, x, top + linesH(lines, i) / 2, 'middle'), env, `rows.${i}`));
          return;
        }
        const g = s('g');
        drawLabel(g, lines, x, top + (lines.length * labLh) / 2, labLh, capPx, T.caption.weight, 'middle');
        svg.append(tagText(g, env, `rows.${i}`));
      });
    if (hasIcons)
      rows.forEach((r, i) => {
        if (r.icon && r.icon !== 'none')
          svg.append(iconNode(o, r.icon, px0 + slot * (i + 0.5) - iconSz / 2, baseY + 6, iconSz, iconSz, 'blue', env.rc.icons));
      });
    if (LG) {
      if (LG.lines.length > 1)
        drawLegendWrap(svg, LG, H - LG.h); // noms trop longs pour une ligne : la légende passe à la ligne, au même corps
      else drawLegend(svg, seriesLegend(series, env, o), H - VIZ.legendH, W, null, null, T);
    }
    rows.forEach((_, i) => svg.append(reorderHit(env, 'rows', i, 'x', px0 + slot * i, 0, slot, baseY + catH)));
    return { node: svg };
  },
};
