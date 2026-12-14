/* Barres empilées horizontales (`hstack`) et verticales (`vstack`) : une barre par ligne, un segment par colonne de données.
   Valeur et nom écrits dans le segment (ou sous lui) s'ils rentrent ; sinon reportés hors de la barre avec un trait de repère
   (forme commune `leader.js`). Chaque libellé reporté se déplace à la main dans l'aperçu (`rows[i].lab[j]` = { dx, dy } en px,
   plus `leaderAngle` / `leaderBend` posés par la poignée du trait). Tout est en vrais <path> / <text> : lisible par l'export PDF. */
import { VIZ } from '../tokens.js';
import {
  reorderHit,
  s,
  SW,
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
  elColor,
  typeIn,
  labelLh,
  inkOn,
  editVal,
  seriesLegend,
  cornerRad,
  CORNER_R_FIELD,
  withUnit,
  heightOf,
  ticks,
  tickFmt,
  tickStyle,
  gridOn,
  gridN,
  gridLine,
  scaleTop,
  refVal,
  refTxt,
  refH,
  refV,
  refRoom,
  lineInk,
} from './util.js';
import { axesFields, refFields, totalsAverage } from './axes.js';
import { styleOf, styledLines, drawStyled, tagText } from './labelstyle.js';
import { leaderFields, leaderGeom, leaderDrag, leaderEndNode, leaderHandleNode, clearLeader } from './leader.js';
import { t } from '../i18n.js';
import { LEGEND_SIDES, legendPlaceFields } from './legendplace.js';
import { biggestFirst, rowValue } from './placement.js';

const ORANGE = '#F28C28';
const SERIF = '"Source Serif 4", serif';
const PAD = 6; // marge d'un texte dans son segment
const REACH = 10; // longueur minimale d'un trait de repère
const LV_GAP = 4; // entre deux rangs de libellés reportés
const SIZE_K = { thin: 0.6, thick: 1.5, xthick: 2 };
const GF = { none: 0, tight: 0.5, normal: 1, loose: 2 };

/* barre arrondie à gauche (`rl`) et à droite (`rr`) */
const hPill = (x, y, w, h, rl, rr) => {
  rl = Math.max(0, Math.min(rl, h / 2, w / 2));
  rr = Math.max(0, Math.min(rr, h / 2, w - rl));
  return (
    `M${x + rl},${y}H${x + w - rr}A${rr},${rr} 0 0 1 ${x + w},${y + rr}V${y + h - rr}A${rr},${rr} 0 0 1 ${x + w - rr},${y + h}` +
    `H${x + rl}A${rl},${rl} 0 0 1 ${x},${y + h - rl}V${y + rl}A${rl},${rl} 0 0 1 ${x + rl},${y}Z`
  );
};
/* colonne arrondie en bas (`rb`) et en haut (`rt`) */
const vPill = (x, y, w, h, rb, rt) => {
  rt = Math.max(0, Math.min(rt, w / 2, h / 2));
  rb = Math.max(0, Math.min(rb, w / 2, h - rt));
  return (
    `M${x},${y + rt}A${rt},${rt} 0 0 1 ${x + rt},${y}H${x + w - rt}A${rt},${rt} 0 0 1 ${x + w},${y + rt}V${y + h - rb}` +
    `A${rb},${rb} 0 0 1 ${x + w - rb},${y + h}H${x + rb}A${rb},${rb} 0 0 1 ${x},${y + h - rb}Z`
  );
};

/** Champs communs aux deux sens ; `dir` = 'h' | 'v' */
function stackFields(dir) {
  const h = dir === 'h';
  return [
    { k: 'full', g: 'struct', t: 'bool', label: 'Barres de même longueur (parts de 100 %)' },
    /* lot 5 : axes et repère, seulement sur une échelle commune (chaque barre à 100 % n'a pas d'échelle) */
    ...[...axesFields(ORIGIN).filter((f) => f.k !== 'baseline'), ...refFields(totalsAverage)].map(onScale),
    {
      k: 'barSize',
      g: 'dims',
      t: 'select',
      label: h ? 'Épaisseur des barres' : 'Largeur des colonnes',
      options: { thin: 'Fine', normal: 'Normale', thick: 'Épaisse', xthick: 'Très épaisse' },
      def: 'normal',
    },
    { ...LINE_FIELD, label: 'Contour des barres' },
    {
      k: 'corners',
      g: 'dims',
      t: 'select',
      label: 'Coins des barres',
      options: { round: 'Arrondis', both: 'Arrondis aux deux bouts', square: 'Droits' },
      def: 'both',
    },
    CORNER_R_FIELD,
    {
      k: 'rowSpace',
      g: 'dims',
      t: 'select',
      label: h ? 'Espace entre les lignes' : 'Espace entre les colonnes',
      options: { none: 'Aucun', tight: 'Réduit', normal: 'Normal', loose: 'Large' },
      def: 'normal',
    },
    { k: 'hideLabels', g: 'labels', t: 'bool', label: 'Masquer les libellés des barres' },
    {
      k: 'names',
      g: 'labels',
      t: 'select',
      label: 'Noms des colonnes de données',
      options: h
        ? { under: 'Sous chaque segment', legend: 'En légende', none: 'Masqués' }
        : { under: 'Dans chaque segment', legend: 'En légende', none: 'Masqués' },
      def: 'under',
    },
    {
      k: 'legendPos',
      g: 'labels',
      when: (o) => o.names === 'legend',
      why: 'Choisissez « En légende » pour les noms des colonnes de données.',
      t: 'select',
      label: 'Position de la légende',
      options: { bottom: 'En bas', top: 'En haut', ...LEGEND_SIDES },
    },
    ...legendPlaceFields((o) => o.names === 'legend'),
    { k: 'showValues', g: 'labels', t: 'bool', label: 'Afficher les valeurs' },
    ...(h
      ? [
          {
            k: 'valuesOut',
            g: 'labels',
            t: 'select',
            label: 'Textes qui ne rentrent pas',
            options: { above: 'Au-dessus de la barre', below: 'En dessous de la barre' },
            def: 'above',
          },
        ]
      : []),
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
    ...leaderFields(undefined, null, 'square'),
    { t: 'table', k: 'rows', series: 'series', maxSeries: 12, label: 'Données', softBreak: true, rich: true },
  ];
}

const defaults = (dir) => () => ({
  full: false,
  showValues: true,
  decimals: 0,
  prefix: '',
  suffix: '%',
  names: 'under',
  ...(dir === 'h' ? { valuesOut: 'above' } : {}),
  series: [
    { name: t('Santé'), color: 'blue' },
    { name: t('Éducation'), color: 'yellow' },
    { name: t('Transports'), color: 'sky' },
    { name: t('Culture'), color: 'slate' },
    { name: t('Autres'), color: 'grey' },
  ],
  rows: [{ label: t('Budget'), v: [52, 27, 13, 5, 3] }],
});

/** Efface les positions posées à la main (libellés reportés et leurs traits) */
const clearManual = (o) => (o.rows || []).forEach((r) => delete r.lab);

const actions = [
  {
    label: 'Positions auto',
    icon: 'rotate-2',
    title: 'Efface les positions manuelles des libellés reportés et de leurs traits',
    run: clearManual,
  },
  biggestFirst(rowValue), // barres rangées par total (placement.js)
];

/* Interactions de l'éditeur : tirer un libellé reporté (`vlab:k`) le déplace ; tirer la poignée de son trait (`leader:k`) règle
   l'angle du coude ou la courbure de ce trait seulement */
const edit = {
  start(hit, o, meta, api, pt0) {
    const L = meta && meta.labels && meta.labels[hit.i],
      r = L && (o.rows || [])[L.i];
    if (!r) return null;
    const own = () => {
      const lab = r.lab || (r.lab = {});
      return lab[L.j] || (lab[L.j] = {});
    };
    api.ui.sel = hit.i;
    const dist = (pt) => Math.hypot(pt.x - pt0.x, pt.y - pt0.y);
    let moved = false;
    if (hit.kind === 'vlab')
      return {
        move(pt) {
          if (!moved && dist(pt) < 3) return;
          if (!moved) {
            moved = true;
            api.ui.drag = 'label';
          }
          const lb = own();
          lb.dx = Math.round(L.dx + pt.x - pt0.x);
          lb.dy = Math.round(L.dy + pt.y - pt0.y);
          api.redraw();
        },
        end() {
          api.ui.drag = null;
        },
      };
    if (hit.kind === 'leader' && L.geo)
      return {
        move(pt) {
          if (!moved && dist(pt) < 2) return;
          moved = true;
          Object.assign(own(), leaderDrag(L.geo, L.P, L.E, pt) || {});
          api.redraw();
        },
      };
    return null;
  },
};

/** Textes d'un segment : valeur, nom ; et ce qui doit sortir du segment (bloc reporté) */
function blockOf(o, env, T, sr, txtVal, nameRoom, valFits, wrapW) {
  const capPx = pxOf(T.caption.size),
    numPx = pxOf(T.captionNum.size),
    cw = T.caption.weight;
  const st = styleOf(o, sr, 'seg'),
    name = o.names === 'under' || o.names == null ? String(sr.name || '').trim() : '';
  const inLines = name ? styledLines(name, st, capPx, cw, Math.max(1, nameRoom)) : [];
  /* le nom rentre si chaque mot tient sur la largeur (jamais coupé dans un mot), en deux lignes au plus */
  const px = st && +st.size > 0 ? pxOf(+st.size) : capPx,
    wordW = Math.max(0, ...name.split(/\s+/).map((x) => mw(x, st && st.bold ? 700 : cw, SANS, px)));
  const nameFits = !!name && nameRoom > 0 && wordW <= nameRoom + 0.5 && inLines.length <= 2;
  const outVal = !!txtVal && !valFits,
    outName = !!name && !nameFits;
  const lines = [];
  if (outVal) lines.push({ val: true, w: mw(txtVal, 700, SERIF, numPx), lh: labelLh(numPx) });
  if (outName) lines.push(...styledLines(name, st, capPx, cw, wrapW));
  return {
    name,
    st,
    inLines: nameFits ? inLines : [],
    out: lines.length ? { lines, w: Math.max(0, ...lines.map((l) => l.w)), h: lines.reduce((a, l) => a + l.lh, 0), outVal, outName } : null,
  };
}

/** Dessine un bloc reporté (valeur en gras puis nom) à (x, top) */
function drawBlock(svg, b, x, top, env, i, j, txtVal, T) {
  const numPx = pxOf(T.captionNum.size);
  let y = top;
  const g = s('g');
  for (let n = 0; n < b.lines.length; n++) {
    const l = b.lines[n];
    if (l.val) {
      g.append(
        editVal(
          s(
            'text',
            {
              x,
              y: y + l.lh / 2 + 0.33 * numPx,
              'font-size': numPx,
              'font-weight': 700,
              style: { fontFamily: 'var(--t-captionNum-family)' },
            },
            txtVal,
          ),
          env,
          i,
          j,
        ),
      );
      y += l.lh;
    } else {
      const rest = b.lines.slice(n),
        hh = rest.reduce((a, x) => a + x.lh, 0);
      g.append(tagText(drawStyled(rest, x, y + hh / 2), env, `series.${j}`, 'seg'));
      break;
    }
  }
  svg.append(g);
}

/** Trait d'un libellé reporté, du point P (bord du segment) au bloc ; `vert` : barres horizontales (bloc au-dessus ou en dessous) */
function leaderFor(L, o, item) {
  const { P, x, top, b } = L,
    first = b.lines[0],
    fy = top + first.lh / 2;
  if (L.vert && P.x >= x - VIZ.leaderGap && P.x <= x + b.w + VIZ.leaderGap) {
    /* bloc juste au-dessus (en dessous) du point : trait vertical jusqu'au bord du bloc */
    const up = top + b.h / 2 < P.y,
      ey = up ? top + b.h + VIZ.leaderGap : top - VIZ.leaderGap;
    return { d: `M${P.x},${P.y}L${P.x},${ey}`, handle: null, dir: { x: 0, y: up ? -1 : 1 }, E: { x: P.x, y: ey } };
  }
  const side = x + b.w / 2 >= P.x ? 1 : -1,
    E = { x: side > 0 ? x - VIZ.leaderGap : x + first.w + VIZ.leaderGap, y: fy };
  return { ...leaderGeom(P, E, side, o, item), E };
}

/** Pose les traits, les blocs et (éditeur) les zones saisissables des libellés reportés */
function drawLabels(svg, labels, o, env, T) {
  for (const L of labels) {
    const item = L.item || {};
    const geo = leaderFor(L, o, item);
    L.geo = geo;
    L.E = geo.E;
    svg.append(s('path', { d: geo.d, fill: 'none', stroke: 'currentColor', 'stroke-width': SW, 'stroke-linejoin': 'round' }));
    const tip = leaderEndNode(L.P, geo.dir, o, SW);
    if (tip) svg.append(tip);
    drawBlock(svg, L.b, L.x, L.top, env, L.i, L.j, L.txtVal, T);
  }
  if (!env.ui) return;
  const sel = env.ui.sel;
  labels.forEach((L, k) =>
    svg.append(
      s('rect', {
        x: L.x - 3,
        y: L.top - 2,
        width: L.b.w + 6,
        height: L.b.h + 4,
        rx: 3,
        fill: 'transparent',
        stroke: k === sel ? ORANGE : 'none',
        'stroke-dasharray': '4 3',
        'stroke-width': 1,
        'data-hit': `vlab:${k}`,
        style: { cursor: 'move' },
      }),
    ),
  );
  const si = labels[sel];
  const lh = si && leaderHandleNode(si.geo, `leader:${sel}`, ORANGE);
  if (lh) svg.append(lh);
}

/** Libellé d'une barre (au-dessus d'elle) : lignes, hauteur */
function rowLabel(o, r, T, maxW) {
  if (o.hideLabels || !String(r.label || '').trim()) return { lines: [], h: 0 };
  const lines = styledLines(r.label, styleOf(o, r), pxOf(T.caption.size), T.caption.weight, maxW);
  return { lines, h: lines.reduce((a, l) => a + l.lh, 0) };
}

/** Échelle : la plus grande barre (ou chaque barre à 100 % : `full`) */
const scaleOf = (o, rows, series) => {
  const total = (r) => series.reduce((a, _, j) => a + Math.max(0, numVal(r, j)), 0);
  let max = Math.max(0, ...rows.map(total));
  if (!o.full) {
    max = scaleTop(o, max); // maximum de l'échelle choisi (jamais sous les données)
    const ref = refVal(o);
    if (ref != null && ref > max) max = ref; // le repère reste dans l'échelle
  }
  return { total, max, of: (r) => (o.full ? total(r) || 1 : max || 1) };
};

/* ----- Axes et repère (lot 5 ; échelle commune seulement) ----- */
/** aspect d'origine de la carte : ni grille ni valeurs d'axe */
const ORIGIN = { grid: false, gridStyle: 'solid', gridTone: 'light', axisValues: false, baseline: false };
const FULL_WHY = 'Désactivez « Barres de même longueur » : à 100 %, chaque barre a sa propre échelle.';
const onScale = (f) => ({ ...f, when: (o) => !o.full && (!f.when || f.when(o)), why: f.why || FULL_WHY });
/** graduations à dessiner (null : rien) — `M` = maximum de l'échelle */
function axesOf(o, M, env, T) {
  if (o.full || !(M > 0)) return null;
  const grid = gridOn(o),
    axV = !!o.axisValues,
    ref = refVal(o);
  if (!grid && !axV && ref == null) return null;
  const tk = ticks(0, M, gridN(o, 4)),
    capPx = pxOf(T.caption.size),
    TK = tickStyle(o, env, capPx);
  return {
    grid,
    axV,
    ref,
    refText: refTxt(o),
    capPx,
    TK,
    vals: tk.out.filter((v) => v <= M + 1e-9),
    txt: (v) => tickFmt(v, tk, env.locale, o.decimals),
  };
}

/** Fin de la dataviz : légende, translation sous le libellé le plus haut, hauteur ajustée à tout ce qui est posé */
function finish(svg, content, o, env, T, W, minY, maxY, series, dx = 0) {
  const LG = o.names === 'legend' ? layoutLegend(seriesLegend(series, env, o), W, T) : null;
  let H = maxY - minY;
  content.setAttribute('transform', `translate(${dx} ${-minY})`); // dx : place des valeurs de l'axe, à gauche (colonnes)
  if (LG) {
    H += VIZ.legendGap + LG.h;
    if (LG.lines.length > 1) drawLegendWrap(svg, LG, H - LG.h);
    else drawLegend(svg, seriesLegend(series, env, o), H - VIZ.legendH, W, null, null, T);
  }
  svg.setAttribute('height', H);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  return H;
}

/** Réglages absents (projet sans réglage commun) : coins arrondis aux deux bouts, traits à angle droit */
const withDefs = (o) => ({ ...o, corners: o.corners || 'both', leaderShape: o.leaderShape || 'square' });

/** Épaisseur naturelle d'une barre horizontale, hauteur naturelle des colonnes verticales */
const natBh = (o, numPx) => Math.max(VIZ.hBar * 1.6, numPx * 1.6) * (SIZE_K[o.barSize] ?? 1);
const natH0 = (W) => Math.max(120, Math.min(360, W * 0.5));

/** Hauteur réglée (fixe, remplir, adapter à la voisine) : un 1er rendu à la taille naturelle mesure la part fixe (libellés, textes
    reportés, légende) ; la barre (horizontales : épaisseur de chaque barre ; verticales : hauteur des colonnes) prend le reste */
function sized(render, o, W, env, dir) {
  if (!(o.hmode === 'fixed' || o.hmode === 'fill' || o.hmode === 'match')) return render(o, W, env);
  const nat = render({ ...o, hmode: 'auto' }, W, env),
    target = heightOf(o, W, env, nat.meta.H);
  /* horizontales : épaisseur de chaque barre ; verticales : hauteur des colonnes. La hauteur totale croît avec ce réglage, mais par
     sauts (un texte qui ne rentre plus sort de la barre) : recherche par dichotomie, en gardant le rendu le plus proche */
  const key = dir === 'h' ? '_bh' : '_h0',
    p0 = dir === 'h' ? natBh(o, pxOf(typeIn(env).captionNum.size)) : natH0(W);
  let lo = dir === 'h' ? 4 : 40,
    hi = dir === 'h' ? p0 * 6 : Math.max(p0, target) * 2,
    best = nat;
  for (let k = 0; k < 16 && Math.abs(best.meta.H - target) > 0.25; k++) {
    const p = (lo + hi) / 2,
      res = render({ ...o, hmode: 'auto', [key]: p }, W, env);
    if (Math.abs(res.meta.H - target) < Math.abs(best.meta.H - target)) best = res;
    if (res.meta.H > target) hi = p;
    else lo = p;
  }
  return best;
}

/* ---------------------------------------------------------------- horizontales */
function renderH(o, W, env) {
  o = withDefs(o);
  const T = typeIn(env),
    series = o.series || [],
    rows = o.rows || [];
  const numPx = pxOf(T.captionNum.size),
    capPx = pxOf(T.caption.size);
  const below = o.valuesOut === 'below';
  const { total, of, max } = scaleOf(o, rows, series),
    AX = axesOf(o, max, env, T),
    bands = []; // [haut, bas] de chaque barre : la grille et le repère les traversent
  const bh = o._bh || natBh(o, numPx),
    rGap = VIZ.hRowGap * 2 * (GF[o.rowSpace] ?? 1),
    rad = cornerRad(o, bh, env),
    wrapW = Math.max(60, W * 0.3);
  const svg = s('svg', { width: W, height: 10, viewBox: `0 0 ${W} 10`, style: { display: 'block', overflow: 'visible' } });
  const content = s('g');
  svg.append(content);
  const labels = [];
  let y = 0,
    minY = 0,
    maxY = 0;
  const rowBands = [];
  rows.forEach((r, i) => {
    const rowTop = y;
    const RL = rowLabel(o, r, T, W);
    const tot = total(r),
      scale = of(r);
    /* segments et textes */
    const segs = [];
    let acc = 0;
    series.forEach((sr, j) => {
      const v = Math.max(0, numVal(r, j));
      if (!(v > 0)) return;
      const xa = (acc / scale) * W,
        w = (v / scale) * W;
      acc += v;
      const txtVal = o.showValues ? withUnit(o, fmt(v, env.locale, o.decimals)) : '';
      const valFits = !!txtVal && w >= mw(txtVal, 700, SERIF, numPx) + PAD * 2 && bh >= numPx * 1.15;
      const B = blockOf(o, env, T, sr, txtVal, w - 2, valFits, wrapW);
      segs.push({ j, sr, v, xa, w, txtVal, valFits, B, last: acc >= tot - 1e-9 });
    });
    /* placement automatique des blocs reportés : de droite à gauche, au rang le plus proche de la barre où ni le texte ni le trait
       ne croisent un bloc déjà posé (texte à droite du point, ou à gauche près du bord droit) */
    const outs = segs.filter((g) => g.B.out).sort((a, b) => b.xa + b.w / 2 - (a.xa + a.w / 2));
    const lvH = Math.max(0, ...outs.map((g) => g.B.out.h));
    const levels = []; // levels[L] = [{ a, b, text }]
    const hits = (L, a, b, textOnly) => (levels[L] || []).some((q) => (!textOnly || q.text) && a < q.b && b > q.a);
    /* côté du texte : à droite du point, à gauche s'il dépasserait le bord droit */
    const ptX = (g) => g.xa + g.w / 2,
      xOf = (g, side) => (side > 0 ? ptX(g) + 8 : Math.max(0, ptX(g) - 8 - g.B.out.w)),
      sides = (g) => (ptX(g) + 8 + g.B.out.w <= W ? [1, -1] : [-1]);
    /* ordre : un libellé dont le texte couvrirait le point d'un autre passe après lui (l'autre reste plus près de la barre) */
    const todo = outs.slice(),
      order = [];
    while (todo.length) {
      const covers = (g) => {
        const x = xOf(g, sides(g)[0]);
        return todo.some((q) => q !== g && ptX(q) > x - 4 && ptX(q) < x + g.B.out.w + 4);
      };
      const k = Math.max(
        0,
        todo.findIndex((g) => !covers(g)),
      );
      order.push(...todo.splice(k, 1));
    }
    for (const g of order) {
      const b = g.B.out,
        px = ptX(g);
      /* rang le plus bas (et côté) où le texte est libre et où le trait ne traverse aucun texte ; à défaut, le rang le plus bas
         où le texte est libre */
      const free = (L, x) => !hits(L, x - 4, x + b.w + 4, false);
      let L = -1,
        x = xOf(g, sides(g)[0]);
      for (let c = 0; c <= outs.length && L < 0; c++) {
        let crossed = false;
        for (let m = 0; m < c && !crossed; m++) crossed = hits(m, px - 2, px + 2, true);
        if (crossed) continue;
        for (const sd of sides(g))
          if (L < 0 && free(c, xOf(g, sd))) {
            L = c;
            x = xOf(g, sd);
          }
      }
      if (L < 0) for (L = 0; !free(L, x); L++);
      for (let m = 0; m <= L; m++) (levels[m] || (levels[m] = [])).push({ a: px - 2, b: px + 2, text: false });
      levels[L].push({ a: x, b: x + b.w, text: true });
      g.auto = { x, L };
    }
    const zone = levels.length ? levels.length * (lvH + LV_GAP) - LV_GAP + REACH : 0;
    const labH = RL.h ? RL.h + 4 : 0;
    const barTop = rowTop + labH + (below ? 0 : zone);
    bands.push([barTop, barTop + bh]);
    const namesH = Math.max(0, ...segs.map((g) => g.B.inLines.reduce((a, l) => a + l.lh, 0)));
    const namesTop = barTop + bh + 3,
      underEnd = barTop + bh + (namesH ? 3 + namesH : 0);
    const rowEnd = underEnd + (below ? zone : 0);
    /* libellé de la barre */
    if (RL.h) content.append(tagText(drawStyled(RL.lines, 0, rowTop + RL.h / 2), env, `rows.${i}`));
    /* segments */
    segs.forEach((g, n) => {
      const first = n === 0;
      const rl = o.corners === 'both' && first ? rad : 0,
        rr = o.corners !== 'square' && g.last ? rad : 0;
      const key = elColor(r, g.j, g.sr);
      content.append(
        s('path', {
          'data-color': env.ui ? `rows.${i}.colors.${g.j}` : null,
          'data-color-base': env.ui ? `series.${g.j}.color` : null,
          d: rl || rr ? hPill(g.xa, barTop, g.w, bh, rl, rr) : `M${g.xa},${barTop}h${g.w}v${bh}h${-g.w}Z`,
          fill: colorRef(key),
          ...lineAttrs(o, env),
          'stroke-linejoin': 'round',
        }),
      );
      if (g.valFits)
        content.append(
          editVal(
            s(
              'text',
              {
                x: g.xa + PAD,
                y: barTop + bh / 2 + 0.33 * numPx,
                'font-size': numPx,
                'font-weight': 700,
                fill: inkOn(env, key),
                style: { fontFamily: 'var(--t-captionNum-family)' },
              },
              g.txtVal,
            ),
            env,
            i,
            g.j,
          ),
        );
      /* nom sous le segment, aligné à sa gauche */
      if (g.B.inLines.length) {
        const hh = g.B.inLines.reduce((a, l) => a + l.lh, 0);
        content.append(tagText(drawStyled(g.B.inLines, g.xa, namesTop + hh / 2), env, `series.${g.j}`, 'seg'));
      }
    });
    /* blocs reportés : rang automatique, puis décalage posé à la main */
    for (const g of outs) {
      const b = g.B.out,
        lab = (r.lab || {})[g.j] || {},
        dx = +lab.dx || 0,
        dy = +lab.dy || 0;
      const autoTop = below ? underEnd + REACH + g.auto.L * (lvH + LV_GAP) : barTop - REACH - g.auto.L * (lvH + LV_GAP) - b.h;
      const x = Math.max(0, Math.min(W - b.w, g.auto.x + dx)),
        top = autoTop + dy;
      const up = top + b.h / 2 < barTop + bh / 2;
      labels.push({
        i,
        j: g.j,
        b,
        x,
        top,
        dx,
        dy,
        vert: true,
        item: lab,
        txtVal: g.txtVal,
        P: { x: g.xa + g.w / 2, y: up ? barTop : namesH && !up ? underEnd : barTop + bh },
      });
      minY = Math.min(minY, top - 2);
      maxY = Math.max(maxY, top + b.h + 2);
    }
    rowBands.push([rowTop, rowEnd]);
    maxY = Math.max(maxY, rowEnd);
    y = rowEnd + rGap;
  });
  /* réordonner les barres (éditeur) : sous les zones des libellés reportés */
  /* grille (verticale), valeurs sous la dernière barre, repère : de la 1re à la dernière barre, sous les barres */
  if (AX && bands.length) {
    const top = bands[0][0],
      bot = bands[bands.length - 1][1],
      xOf = (v) => (v / max) * W,
      under = s('g');
    if (AX.grid) AX.vals.forEach((v) => under.append(gridLine(o, xOf(v), top, xOf(v), bot, env)));
    content.prepend(under);
    if (AX.axV) {
      const y = maxY + 3 + AX.TK.px;
      AX.vals.forEach((v, k) => {
        const t = AX.txt(v),
          w = AX.TK.w(t),
          x = xOf(v),
          anchor = x - w / 2 < 0 ? 'start' : x + w / 2 > W ? 'end' : 'middle';
        content.append(
          AX.TK.text({ x: anchor === 'start' ? Math.max(0, x) : anchor === 'end' ? Math.min(W, x) : x, y, 'text-anchor': anchor }, t),
        );
      });
      maxY = y + AX.TK.px * 0.3;
    }
    if (AX.ref != null) {
      refV(content, xOf(AX.ref), top, bot, AX.refText, AX.capPx, W, env, 'refText', lineInk(o, 'ref'));
      if (AX.refText) minY = Math.min(minY, top - 4 - AX.capPx * 1.1);
    }
  }
  rowBands.forEach(([a, b], i) => content.append(reorderHit(env, 'rows', i, 'y', 0, a - rGap / 2, W, b - a + rGap)));
  drawLabels(content, labels, o, env, T);
  const H = finish(svg, content, o, env, T, W, minY, maxY, series);
  return { node: svg, meta: { W, H, labels: labels.map(({ i, j, dx, dy, geo, P, E }) => ({ i, j, dx, dy, geo, P, E })) } };
}

/* ---------------------------------------------------------------- verticales */
function renderV(o, Wfull, env) {
  o = withDefs(o);
  const T = typeIn(env),
    series = o.series || [],
    rows = o.rows || [];
  const numPx = pxOf(T.captionNum.size),
    capPx = pxOf(T.caption.size);
  const { total, max, of } = scaleOf(o, rows, series);
  /* axe (hors 100 %) : valeurs à gauche, texte du repère à droite ; les colonnes prennent le reste */
  const AX = axesOf(o, max, env, T),
    axW = AX && AX.axV ? Math.ceil(Math.max(0, ...AX.vals.map((v) => AX.TK.w(AX.txt(v))))) + 6 : 0,
    refW = AX && AX.ref != null ? refRoom(AX.refText, AX.capPx, Wfull) : 0,
    W = Math.max(40, Wfull - axW - refW);
  const n = Math.max(1, rows.length),
    gapK = GF[o.rowSpace] ?? 1;
  /* chaque colonne a sa bande : la barre à gauche, la place des libellés reportés à droite */
  const slot = W / n,
    bw = Math.max(8, Math.min(slot * 0.45, (VIZ.hBar * 4 + 12) * (SIZE_K[o.barSize] ?? 1))),
    room = Math.max(40, slot - bw - VIZ.hRowGap * gapK),
    wrapW = Math.max(40, room - 12);
  const rad = cornerRad(o, bw, env);
  /* hauteur des colonnes : 16:9 de la largeur d'une colonne et de sa place, 120 px au moins */
  const H0 = o._h0 || natH0(W);
  const RLs = rows.map((r) => rowLabel(o, r, T, slot - 4)),
    labH = Math.max(0, ...RLs.map((x) => x.h));
  const barBottom = H0;
  const svg = s('svg', { width: W, height: 10, viewBox: `0 0 ${W} 10`, style: { display: 'block', overflow: 'visible' } });
  const content = s('g');
  svg.append(content);
  const labels = [];
  let minY = 0,
    maxY = barBottom + (labH ? 4 + labH : 0);
  rows.forEach((r, i) => {
    const x0 = i * slot,
      tot = total(r),
      scale = of(r);
    const segs = [];
    let acc = 0;
    series.forEach((sr, j) => {
      const v = Math.max(0, numVal(r, j));
      if (!(v > 0)) return;
      const yb = barBottom - (acc / scale) * H0,
        hh = (v / scale) * H0;
      acc += v;
      const txtVal = o.showValues ? withUnit(o, fmt(v, env.locale, o.decimals)) : '';
      const lhV = labelLh(numPx);
      const valFits = !!txtVal && bw >= mw(txtVal, 700, SERIF, numPx) + PAD * 2 && hh >= lhV + 4;
      /* nom dans le segment, sous la valeur : seulement s'il y a la place en hauteur */
      let B = blockOf(o, env, T, sr, txtVal, bw - PAD * 2, valFits, wrapW);
      const inH = B.inLines.reduce((a, l) => a + l.lh, 0);
      if (B.inLines.length && inH + (valFits ? lhV : 0) + 4 > hh) B = blockOf(o, env, T, sr, txtVal, 0, valFits, wrapW);
      segs.push({ j, sr, v, y: yb - hh, h: hh, txtVal, valFits, B, last: acc >= tot - 1e-9 });
    });
    segs.forEach((g, k) => {
      const first = k === 0;
      const rb = o.corners === 'both' && first ? rad : 0,
        rt = o.corners !== 'square' && g.last ? rad : 0;
      const key = elColor(r, g.j, g.sr);
      content.append(
        s('path', {
          'data-color': env.ui ? `rows.${i}.colors.${g.j}` : null,
          'data-color-base': env.ui ? `series.${g.j}.color` : null,
          d: rb || rt ? vPill(x0, g.y, bw, g.h, rb, rt) : `M${x0},${g.y}h${bw}v${g.h}h${-bw}Z`,
          fill: colorRef(key),
          ...lineAttrs(o, env),
          'stroke-linejoin': 'round',
        }),
      );
      let ty = g.y + 2 + (rt ? Math.min(rt, 4) : 0);
      const ink = inkOn(env, key);
      if (g.valFits) {
        const lh = labelLh(numPx);
        content.append(
          editVal(
            s(
              'text',
              {
                x: x0 + PAD,
                y: ty + lh / 2 + 0.33 * numPx,
                'font-size': numPx,
                'font-weight': 700,
                fill: ink,
                style: { fontFamily: 'var(--t-captionNum-family)' },
              },
              g.txtVal,
            ),
            env,
            i,
            g.j,
          ),
        );
        ty += lh;
      }
      if (g.B.inLines.length) {
        const hh = g.B.inLines.reduce((a, l) => a + l.lh, 0);
        const node = drawStyled(g.B.inLines, x0 + PAD, ty + hh / 2);
        if (!g.B.st.color) node.setAttribute('fill', ink);
        content.append(tagText(node, env, `series.${g.j}`, 'seg'));
      }
    });
    /* blocs reportés à droite de la colonne, en face de leur segment, poussés vers le bas puis remontés pour ne pas se chevaucher */
    const outs = segs.filter((g) => g.B.out);
    const want = outs.map((g) => g.y + g.h / 2 - g.B.out.h / 2);
    const tops = [],
      order = outs.map((_, k) => k).sort((a, b) => want[a] - want[b]);
    let cur = -Infinity;
    order.forEach((k) => {
      tops[k] = Math.max(want[k], cur);
      cur = tops[k] + outs[k].B.out.h + LV_GAP;
    });
    let limit = barBottom; // puis remontés depuis le bas s'ils dépassent le pied des colonnes
    for (let q = order.length - 1; q >= 0; q--) {
      const k = order[q];
      tops[k] = Math.min(tops[k], limit - outs[k].B.out.h);
      limit = tops[k] - LV_GAP;
    }
    outs.forEach((g, k) => {
      const b = g.B.out,
        lab = (r.lab || {})[g.j] || {},
        dx = +lab.dx || 0,
        dy = +lab.dy || 0;
      const x = Math.max(0, Math.min(W - b.w, x0 + bw + 12 + dx)),
        top = tops[k] + dy;
      const right = x + b.w / 2 >= x0 + bw / 2;
      labels.push({
        i,
        j: g.j,
        b,
        x,
        top,
        dx,
        dy,
        vert: false,
        item: lab,
        txtVal: g.txtVal,
        P: { x: right ? x0 + bw : x0, y: g.y + g.h / 2 },
      });
      minY = Math.min(minY, top - 2);
      maxY = Math.max(maxY, top + b.h + 2);
    });
    /* libellé de la colonne, sous elle */
    if (RLs[i].h) content.append(tagText(drawStyled(RLs[i].lines, x0, barBottom + 4 + RLs[i].h / 2), env, `rows.${i}`));
    content.append(reorderHit(env, 'rows', i, 'x', x0, 0, slot, maxY));
  });
  /* grille (horizontale) et valeurs de l'axe à gauche, repère : sous les colonnes */
  if (AX) {
    const yOf = (v) => barBottom - (v / max) * H0,
      under = s('g');
    if (AX.grid) AX.vals.forEach((v) => under.append(gridLine(o, 0, yOf(v), W, yOf(v), env)));
    if (AX.ref != null) refH(under, yOf(AX.ref), 0, W, AX.refText, AX.capPx, refW, env, 'refText', lineInk(o, 'ref'));
    content.prepend(under);
    if (AX.axV)
      AX.vals.forEach((v) => {
        content.append(AX.TK.text({ x: -6, y: yOf(v) + 0.33 * AX.TK.px, 'text-anchor': 'end' }, AX.txt(v)));
        minY = Math.min(minY, yOf(v) - AX.TK.px);
      });
  }
  drawLabels(content, labels, o, env, T);
  const H = finish(svg, content, o, env, T, Wfull, minY, maxY, series, axW);
  svg.setAttribute('width', Wfull);
  return {
    node: svg,
    off: axW ? { x: axW, y: 0 } : undefined,
    meta: { W: Wfull, H, labels: labels.map(({ i, j, dx, dy, geo, P, E }) => ({ i, j, dx, dy, geo, P, E })) },
  };
}

const textItems = (o) => (o.rows || []).map((r, i) => ({ obj: r, k: 'label', label: `${t('Libellé')} ${i + 1}` }));

export const hstack = {
  label: 'Barres empilées horizontales',
  leads: true, // libellés sur plusieurs lignes : la barre du libellé propose l'interlignage (serré, normal, large)
  icon: 'progress',
  family: 'compare',
  heights: ['auto', 'fixed', 'fill'],
  defaults: defaults('h'),
  textItems,
  fields: stackFields('h'),
  actions,
  edit,
  render: (o, W, env) => sized(renderH, o, W, env, 'h'),
};

export const vstack = {
  label: 'Barres empilées verticales',
  leads: true, // libellés sur plusieurs lignes : la barre du libellé propose l'interlignage (serré, normal, large)
  icon: 'columns-3',
  family: 'compare',
  heights: ['auto', 'fixed', 'fill'],
  defaults: defaults('v'),
  textItems,
  fields: stackFields('v'),
  actions,
  edit,
  render: (o, W, env) => sized(renderV, o, W, env, 'v'),
};
