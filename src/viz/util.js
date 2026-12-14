/* Utilitaires partagés par les dataviz (légendes, accolades, couleurs, hauteur, axes et grille, repères, traits).
   Réexporte aussi svg.js (éléments SVG), measure.js (mesure du texte), numbers.js (nombres) et inline.js (mise en forme en ligne) :
   les imports depuis viz/util.js restent valables. */
import { TYPE, VIZ, tintOf } from '../tokens.js';
import { s, pxOf, SW, colorRef, round3 } from './svg.js';
import { mw, SANS, fitText, ellipsize, textLines, drawLines, richLines, drawRich } from './measure.js';
import { withUnit, fmt, numVal } from './numbers.js';

export * from './svg.js';
export * from './measure.js';
export * from './numbers.js';
export * from './inline.js';

/** Valeur calculée d'une accolade « évolution » : écart entre la 1re et la dernière ligne (barres, barres horizontales),
    sur la 1re colonne (empilées : le total) ; `callout.calc` = `pct` (écart en %, défaut) ou `abs` (écart brut, décimales et unité des valeurs) */
export function calloutAuto(o, locale) {
  const rows = o.rows || [];
  if (rows.length < 2) return '';
  const m = (r) => (o.style === 'stacked' ? (o.series || []).reduce((a, _, j) => a + numVal(r, j), 0) : numVal(r, 0));
  const a = m(rows[0]),
    b = m(rows[rows.length - 1]),
    sign = (x, txt) => (x > 0 ? '+' : x < 0 ? '−' : '') + txt,
    co = o.callout || {};
  if (co.calc === 'abs') return sign(b - a, withUnit(o, fmt(Math.abs(b - a), locale, o.decimals)));
  if (!a) return '';
  const p = ((b - a) / Math.abs(a)) * 100;
  return sign(p, fmt(Math.abs(p), locale, 0) + (/^fr/i.test(locale || '') ? '\u202f%' : '%'));
}
/** Valeur affichée : celle saisie (le texte prime), sinon la valeur calculée */
export const calloutValue = (o, locale) => {
  const v = String((o.callout && o.callout.value) || '').trim();
  return v || calloutAuto(o, locale);
};
/** Champs communs de l'accolade (barres, barres horizontales) ; `extraWhen` : condition supplémentaire (structure « En panneaux » exclue) */
export function calloutFields(extraWhen = () => true, why = null) {
  const on = (o) => extraWhen(o) && !!(o.callout && o.callout.on);
  const WHY = 'Activez l’accolade pour régler ce texte.';
  return [
    {
      k: 'callout.on',
      g: 'bracket',
      t: 'bool',
      label: 'Afficher l’accolade « évolution »',
      def: false,
      ...(why ? { when: extraWhen, why } : {}),
    },
    {
      k: 'callout.calc',
      g: 'bracket',
      when: on,
      why: WHY,
      t: 'select',
      label: 'Écart calculé',
      options: { pct: 'En %', abs: 'Brut' },
      def: 'pct',
    },
    {
      k: 'callout.value',
      g: 'bracket',
      when: on,
      why: WHY,
      t: 'text',
      fmt: 'plain',
      single: true,
      label: 'Valeur affichée (vide = calculée entre la 1re et la dernière ligne)',
      placeholder: (o) => calloutAuto(o),
    },
    { k: 'callout.text', g: 'bracket', when: on, why: WHY, t: 'text', fmt: 'basic', label: 'Texte de l’accolade' },
  ];
}

/** Texte d'une accolade « évolution » (barres, barres horizontales) : valeur en gros (`co.value`) puis texte (`co.text`) sur `maxW`.
    Rend { h, draw(svg, x, top) } : la hauteur sert à réserver la place avant de dessiner. */
export function calloutBlock(co, T, maxW) {
  const capPx = pxOf(T.caption.size),
    cPx = pxOf(T.callout.size);
  const tl = textLines('', co.text || '', capPx, maxW),
    h = T.callout.lh + tl.length * T.caption.lh;
  /* `env` (éditeur) : valeur et texte cliquables pour être réécrits dans l'aperçu */
  const draw = (svg, x, top, env) => {
    const cv = fitText(co.value || '', T.callout.weight, SANS, cPx, maxW);
    svg.append(
      tagOpt(
        s('text', { x, y: top + T.callout.lh / 2 + 0.33 * cv.size, 'font-size': cv.size, 'font-weight': T.callout.weight }, cv.text),
        env,
        'callout.value',
      ),
    );
    svg.append(
      tagOpt(
        drawLines(
          tl.map((l) => ({ ...l, runs: l.runs.map((r) => ({ ...r, b: false })) })),
          x,
          top + T.callout.lh,
          T.caption.lh,
          capPx,
        ),
        env,
        'callout.text',
      ),
    );
  };
  return { h, draw };
}

export const typePx = (k, T = TYPE) => ({ size: pxOf(T[k].size), lh: T[k].lh, weight: T[k].weight });
/** styles du document pendant un rendu (`env.rc.type`, menu Texte) ; sans contexte : TYPE */
export const typeIn = (env) => (env && env.rc && env.rc.type) || TYPE;

/** Légende commune (pastille arrondie 0,5 pt + libellé), posée à la hauteur y.
    `line` = { dashOf(série) → tirets ou null, w } : légende de courbes avec au moins une série en tirets, la pastille devient un trait (même tirets, même épaisseur)
    traversé d'un point de la couleur de la série, comme dans le graphique */
/** Colonnes d'un tableau « libellé × colonnes » pour la légende : pastille cliquable dans l'éditeur (couleur de la colonne) */
export const seriesLegend = (series, env, o) =>
  (series || []).map((sr, j) => ({
    ...sr,
    st: o ? styleOfLeg(o, sr) : null, // style du nom posé dans l'aperçu (canal `leg`)
    ...(env && env.ui ? { cpath: `series.${j}.color`, text: `series.${j}@leg` } : {}),
  }));
/** Nom d'une colonne écrit dans le graphique (dans les barres, au bout des courbes, en-tête d'un panneau) : même texte et même style
    que dans la légende (canal `leg`), cliquable dans l'éditeur ; `serPx` = corps à utiliser pour la mesure */
export const serPx = (o, sr, basePx) => {
  const st = styleOfLeg(o, sr);
  return +st.size > 0 ? pxOf(+st.size) : basePx;
};
export function serName(node, env, o, sr, j) {
  const st = styleOfLeg(o, sr);
  if (+st.size > 0) node.setAttribute('font-size', pxOf(+st.size));
  if (st.bold === true || st.bold === false) node.setAttribute('font-weight', st.bold ? 700 : 400);
  if (st.italic) node.setAttribute('font-style', 'italic');
  if (st.underline) node.setAttribute('text-decoration', 'underline');
  if (st.color) node.setAttribute('fill', colorRef(st.color));
  if (env && env.ui) {
    node.setAttribute('data-text', `series.${j}@leg`);
    node.style.cursor = 'text';
  }
  return node;
}
/* style d'un nom de colonne en légende : tous (`namesOf.leg`) puis la colonne (`stOf.leg`) — même règle que styleOf (labelstyle.js) */
const styleOfLeg = (o, sr) => {
  const all = (o.namesOf || {}).leg || {},
    own = (sr.stOf || {}).leg || {},
    out = {};
  for (const k of ['size', 'bold', 'italic', 'underline', 'color']) {
    const v = own[k] ?? all[k];
    if (v !== undefined && v !== '' && v !== 0 && (v !== false || k === 'bold')) out[k] = v;
  }
  return out;
};
export function drawLegend(svg, series, y, W = Infinity, line = null, scale = null, T = TYPE) {
  if (scale) return drawClassBar(svg, y, W, scale, T);
  const base = pxOf(T.caption.size),
    swW = line ? VIZ.legendSwatch * 2.4 : VIZ.legendSwatch,
    fixed = swW + VIZ.barGap * 2,
    gap = VIZ.legendH * 1.2;
  const names = series.map((sr) => sr.name || '');
  const need = (size) => names.reduce((a, t) => a + fixed + mw(t, T.caption.weight, SANS, size), 0) + gap * Math.max(0, names.length - 1);
  let capPx = base;
  if (need(base) > W)
    capPx = Math.max(
      base * 0.7,
      (base * (W - names.length * fixed - gap * (names.length - 1))) / (need(base) - names.length * fixed - gap * (names.length - 1)),
    );
  const room = names.length ? Math.max(20, (W - gap * (names.length - 1)) / names.length - fixed) : 0;
  const g = s('g', { class: 'lg', 'data-y': y, 'data-reserve': VIZ.legendH + VIZ.legendGap }); // groupe repéré : « légende en haut » le déplace (viz/index.js)
  let x = 0;
  series.forEach((sr, i) => {
    const x0 = x,
      it = s('g', { class: 'lg-it' }); // une entrée : la légende placée sur le côté ou librement les empile (viz/legendplace.js)
    g.append(it);
    if (line) {
      const cy = y + VIZ.legendH / 2,
        dash = line.dashOf(sr);
      it.append(
        s('line', {
          x1: x,
          y1: cy,
          x2: x + swW,
          y2: cy,
          stroke: 'currentColor',
          'stroke-width': line.w,
          'stroke-dasharray': dash || null,
        }),
        s('circle', {
          'data-color': sr.cpath || null,
          cx: x + swW / 2,
          cy,
          r: VIZ.legendSwatch / 2 - SW / 2,
          fill: colorRef(sr.color),
          stroke: 'currentColor',
          'stroke-width': SW,
        }),
      );
    } else
      it.append(
        s('rect', {
          'data-color': sr.cpath || null,
          x: x + SW / 2,
          y: y + (VIZ.legendH - VIZ.legendSwatch) / 2 + SW / 2,
          width: VIZ.legendSwatch - SW,
          height: VIZ.legendSwatch - SW,
          rx: VIZ.barRadius,
          fill: colorRef(sr.color),
          stroke: 'currentColor',
          'stroke-width': SW,
        }),
      );
    /* nom de la colonne : style posé dans l'aperçu (`sr.st`, seriesLegend), cliquable dans l'éditeur (`sr.text`) */
    const st = sr.st || {},
      px = +st.size > 0 ? pxOf(+st.size) : capPx,
      wt = st.bold ? 700 : st.bold === false ? 400 : T.caption.weight;
    const lx = x + fixed,
      t = need(base) > W ? ellipsize(names[i], wt, SANS, px, room) : names[i];
    it.append(
      s(
        'text',
        {
          'data-text': sr.text || null,
          x: lx,
          y: y + VIZ.legendH / 2 + 0.33 * px,
          'font-size': px,
          'font-weight': wt,
          'font-style': st.italic ? 'italic' : null,
          'text-decoration': st.underline ? 'underline' : null,
          fill: st.color ? colorRef(st.color) : null,
          style: sr.text ? { cursor: 'text' } : null,
        },
        t,
      ),
    );
    const tw = mw(t, wt, SANS, px);
    itemAt(it, x0, lx + tw - x0, 0);
    x = lx + tw + gap;
  });
  lgBox(g, VIZ.legendH);
  svg.append(g);
}
/* repères d'une entrée de légende (position, largeur, décalage de sa ligne) et de la légende entière : lus par viz/legendplace.js */
function itemAt(it, x, w, ly) {
  it.setAttribute('data-x', round3(x));
  it.setAttribute('data-w', round3(w));
  it.setAttribute('data-ly', ly);
}
function lgBox(g, h, w = null) {
  g.setAttribute('data-h', round3(h));
  if (w != null) g.setAttribute('data-w', round3(w));
}

/* ---------- Légende en « barre de classes » (heatmap) ----------
   `scale` = { cells: [{ color, alpha, path? }], labels: [texte × (cells + 1)] (aux limites des classes), note?: texte }.
   Une rangée de cases jointives, les libellés sous les limites de classe — ou aux deux extrémités seulement si la place manque —, puis la note. */
function classBarLayout(W, scale, T = TYPE) {
  const base = pxOf(T.caption.size),
    px = base * 0.9,
    n = scale.cells.length,
    barW = Math.max(30, Math.min(W, n * 40)),
    cw = barW / n,
    barH = VIZ.legendSwatch,
    lh = px * 1.25;
  const lab = scale.labels.map((t) => String(t ?? ''));
  const wide = lab.map((t) => mw(t, T.caption.weight, SANS, px));
  const span = (i) => (i === 0 ? [0, wide[0]] : i === n ? [barW - wide[n], barW] : [i * cw - wide[i] / 2, i * cw + wide[i] / 2]);
  let all = true;
  for (let i = 0; i < n; i++) if (span(i)[1] + 8 > span(i + 1)[0]) all = false;
  const shown = all ? lab.map((_, i) => i) : [0, n];
  let note = [];
  const nt = String(scale.note || '').trim();
  if (nt) {
    let cur = '';
    for (const word of nt.split(/\s+/)) {
      const tryLine = cur ? cur + ' ' + word : word;
      if (cur && mw(tryLine, 400, SANS, px) > W) {
        note.push(cur);
        cur = word;
      } else cur = tryLine;
    }
    if (cur) note.push(cur);
  }
  const h = barH + 3 + lh + (note.length ? 4 + note.length * lh : 0);
  return { px, n, barW, cw, barH, lh, lab, shown, note, h };
}
/** Hauteur de la légende en barre de classes (note comprise), pour réserver la place avant de dessiner le reste */
export const classBarHeight = (W, scale, T = TYPE) => classBarLayout(W, scale, T).h;
function drawClassBar(svg, y, W, scale, T = TYPE) {
  const L = classBarLayout(W, scale, T),
    g = s('g', { class: 'lg', 'data-y': y, 'data-reserve': L.h + VIZ.legendGap });
  scale.cells.forEach((c, i) => {
    const d = `M${i * L.cw},${y}h${L.cw}v${L.barH}h${-L.cw}Z`;
    g.append(s('path', { d, fill: '#FFFFFF' })); // case opaque : la teinte ne se mélange pas au fond de la section
    g.append(
      s('path', {
        d,
        fill: colorRef(c.color),
        'fill-opacity': c.alpha < 1 ? +c.alpha.toFixed(3) : null,
        'data-color': c.path || null,
      }),
    );
  });
  g.append(
    s('rect', {
      x: SW / 2,
      y: y + SW / 2,
      width: L.barW - SW,
      height: L.barH - SW,
      rx: VIZ.barRadius,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': SW,
    }),
  );
  const ty = y + L.barH + 3 + L.px;
  L.shown.forEach((i) => {
    const first = i === 0,
      last = i === L.n,
      f = fitText(L.lab[i], T.caption.weight, SANS, L.px, L.shown.length === 2 ? L.barW / 2 - 4 : L.cw - 4, 0.6);
    const node = s(
      'text',
      {
        x: first ? 0 : last ? L.barW : i * L.cw,
        y: ty - L.px * 0.2,
        'text-anchor': first ? 'start' : last ? 'end' : 'middle',
        'font-size': f.size,
        'font-weight': T.caption.weight,
      },
      f.text,
    );
    g.append(scale.tagLab ? scale.tagLab(node) : node); // `tagLab` / `tagNote` : textes cliquables dans l'éditeur (heatmap)
  });
  const ny = y + L.barH + 3 + L.lh + 4;
  let wide = L.barW;
  L.note.forEach((line, k) => {
    const f = fitText(line, 400, SANS, L.px, W, 0.6);
    wide = Math.max(wide, Math.min(W, mw(f.text, 400, SANS, f.size)));
    const node = s('text', { x: 0, y: ny + k * L.lh + L.px, 'font-size': f.size, 'font-weight': 400 }, f.text);
    g.append(scale.tagNote ? scale.tagNote(node) : node);
  });
  lgBox(g, L.h, wide); // un bloc d'un seul tenant : jamais empilé
  svg.append(g);
}

/* ---------- Couleurs automatiques, lisibilité, hauteur ---------- */
/** Ordre des couleurs quand rien n'est choisi (clés de palette) */
export const CYCLE = ['blue', 'sky', 'yellow', 'slate', 'grey'];
export const autoColor = (c, i) => c || CYCLE[i % CYCLE.length];
const lum = (hex) => {
  const n = parseInt(String(hex).replace('#', ''), 16);
  if (isNaN(n)) return 1;
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
};
/** couleur de texte lisible sur le fond `key` : blanc ou la couleur du texte (`currentColor`), celle des deux qui contraste le plus
    (rapport de contraste WCAG ; la couleur du texte est jugée sur le bleu du document). Une teinte (`tint-<clé>`) est jugée sur sa
    vraie couleur claire (`tintOf`) ; `alpha` = opacité du fond posé sur du blanc. */
export function inkOn(env, key, alpha = 1) {
  const k = String(key || ''),
    base = k === 'white' ? '#FFFFFF' : (env && env.pal && env.pal[k.replace(/^tint-/, '')]) || null;
  if (!base) return 'currentColor';
  const hex = k.startsWith('tint-') ? tintOf(base) : base,
    n = parseInt(hex.replace('#', ''), 16),
    rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(255 * (1 - alpha) + c * alpha)),
    l = lum('#' + rgb.map((c) => c.toString(16).padStart(2, '0')).join('')),
    ink = lum((env.pal && env.pal.blue) || '#0E47CB');
  return 1.05 / (l + 0.05) > (l + 0.05) / (ink + 0.05) ? '#FFFFFF' : 'currentColor';
}
/** hauteur d'une dataviz : modes auto | ratio | fixed | fill (voir « Hauteur » de l'éditeur). `auto` = hauteur naturelle du type. */
export function heightOf(o, W, env, auto, ratioDef = '16:9') {
  const mode = o.hmode || 'ratio',
    ratio = VIZ.ratios[o.ratio || ratioDef] || 0.5625;
  const clamp = (v) => Math.max(o.hmin || 90, Math.min(o.hmax || 900, v));
  let H;
  if (mode === 'auto' && auto != null) H = auto;
  else if (mode === 'fixed') H = +o.hfixed || round3(W * ratio);
  else if ((mode === 'fill' || mode === 'match') && env && env.fillH) H = clamp(env.fillH);
  else H = W * ratio;
  return Math.max(90, mode === 'fill' || mode === 'match' ? Math.floor(H / 3) * 3 : round3(H)); // « remplir » arrondit vers le bas : jamais de débordement
}

/* ---------- Légende qui passe à la ligne ---------- */
/** Légende sur plusieurs lignes. Un élément : { name, color } et, au choix (éditeur et style des libellés) :
    `text` (chemin `data-text` : nom cliquable, barre de mise en forme), `cpath` (chemin `data-color` : pastille cliquable),
    `st` (style du nom : { size pt, bold, italic, underline, color }, voir viz/labelstyle.js). */
/* style posé dans l'aperçu autour d'un nom de légende mis en forme (même règle que wrapStyled, labelstyle.js) */
const legWrap = (x, st) => {
  if (st.italic) x = '~~' + x + '~~';
  if (st.underline) x = '__' + x + '__';
  if (st.color) x = `{c:${st.color}|${x}}`;
  return x;
};
const LEG_MK = /\*\*|__|~~|\^\^|,,|\{[a-z]+(?::[^|{}]*)?\|/;
export function layoutLegend(items, W, T = TYPE) {
  const capPx = pxOf(T.caption.size),
    fixed = VIZ.legendSwatch + VIZ.barGap * 2,
    gap = VIZ.legendH * 1.2,
    lines = [[]];
  let x = 0;
  for (const it of items) {
    const st = it.st || {},
      px = +st.size > 0 ? pxOf(+st.size) : capPx,
      wt = st.bold ? 700 : st.bold === false ? 400 : T.caption.weight,
      /* nom mis en forme dans les données (**gras**, ~~italique~~, {c:clé|…}) : dessiné en texte riche, sur une ligne */
      rich = LEG_MK.test(it.name || '')
        ? richLines(legWrap(String(it.name).replace(/\r?\n|\u2028/g, ' '), st), { size: px, lh: VIZ.legendH, weight: wt, bold: false }, 1e6)
        : null,
      name = rich ? it.name : ellipsize(it.name || '', wt, SANS, px, Math.max(30, W - fixed)),
      w = fixed + (rich ? Math.max(0, ...rich.map((l) => l.w)) : mw(name, wt, SANS, px));
    if (x > 0 && x + w > W) {
      lines.push([]);
      x = 0;
    }
    lines[lines.length - 1].push({ color: it.color, name, rich, x, w, px, wt, st, text: it.text || null, cpath: it.cpath || null });
    x += w + gap;
  }
  return { lines, h: lines.length * VIZ.legendH + (lines.length - 1) * 3, capPx, fixed, weight: T.caption.weight };
}
export function drawLegendWrap(svg, L, y) {
  const g = s('g', { class: 'lg', 'data-y': y, 'data-reserve': L.lines.length * (VIZ.legendH + 3) + VIZ.legendGap });
  L.lines.forEach((line, i) =>
    line.forEach((e) => {
      const yy = y + i * (VIZ.legendH + 3),
        st = e.st || {},
        px = e.px || L.capPx,
        it = s('g', { class: 'lg-it' });
      itemAt(it, e.x, e.w, i * (VIZ.legendH + 3));
      g.append(it);
      it.append(
        s('rect', {
          'data-color': e.cpath,
          x: e.x + SW / 2,
          y: yy + (VIZ.legendH - VIZ.legendSwatch) / 2 + SW / 2,
          width: VIZ.legendSwatch - SW,
          height: VIZ.legendSwatch - SW,
          rx: VIZ.barRadius,
          fill: colorRef(e.color),
          stroke: 'currentColor',
          'stroke-width': SW,
        }),
      );
      if (e.rich) {
        const rg = drawRich(e.rich, e.x + L.fixed, yy);
        if (e.text) {
          rg.setAttribute('data-text', e.text);
          rg.style.cursor = 'text';
        }
        it.append(rg);
        return;
      }
      it.append(
        s(
          'text',
          {
            'data-text': e.text,
            x: e.x + L.fixed,
            y: yy + VIZ.legendH / 2 + 0.33 * px,
            'font-size': px,
            'font-weight': e.wt || L.weight,
            'font-style': st.italic ? 'italic' : null,
            'text-decoration': st.underline ? 'underline' : null,
            fill: st.color ? colorRef(st.color) : null,
            style: e.text ? { cursor: 'text' } : null,
          },
          e.name,
        ),
      );
    }),
  );
  lgBox(g, L.h);
  svg.append(g);
}

/* Les mesures de texte (canvas) ne déclenchent pas le chargement des polices : sans cela, un premier rendu mesure avec une police de secours plus étroite
   et le texte déborde une fois la vraie police chargée. À attendre avant tout rendu qui mesure. */
const FONT_SPECS = [
  '200 16px "Source Sans 3"',
  '400 16px "Source Sans 3"',
  '600 16px "Source Sans 3"',
  '700 16px "Source Sans 3"',
  'italic 400 16px "Source Sans 3"',
  'italic 700 16px "Source Sans 3"',
  '400 16px "Source Serif 4"',
  '600 16px "Source Serif 4"',
  '700 16px "Source Serif 4"',
  'italic 400 16px "Source Serif 4"',
  'italic 700 16px "Source Serif 4"',
];
let fontsLoaded = null;
export const loadFonts = () =>
  fontsLoaded ||
  (fontsLoaded =
    document.fonts && document.fonts.load
      ? Promise.all(FONT_SPECS.map((f) => document.fonts.load(f, 'AaÉé€0123 ').catch(() => {}))).then(() => document.fonts.ready)
      : Promise.resolve());

/** Texte d'un réglage de la dataviz dessiné dans le graphique (titre d'axe, repère, accolade…) : cliquable dans l'éditeur pour le
    réécrire (`data-text="opt:<clé>"`, vizeditor.js) — fonction `tagOpt` ci-dessous ; `editVal` : la valeur d'une cellule.
    Valeur d'une cellule écrite dans le graphique : cliquable dans l'éditeur pour la réécrire (`data-text="val:rows.<i>.v.<j>"`, vizeditor.js) ;
    `j` null (total d'une barre empilée) : non modifiable */
export function tagOpt(node, env, key) {
  if (node) node.setAttribute('data-opt', key); // repère permanent : le style de ce texte s'applique aussi à l'export (applyOptStyle, look.js)
  if (node && env && env.ui) {
    node.setAttribute('data-text', `opt:${key}`);
    node.style.cursor = 'text';
  }
  return node;
}
export function editVal(node, env, i, j) {
  return tagVal(node, env, i == null || j == null ? '*' : `rows.${i}.v.${j}`); // sans cellule (total d'une barre empilée) : style seulement
}
/** Valeur dessinée, cliquable dans l'éditeur (`data-text="val:<chemin du nombre>"`) : style de toutes les valeurs (`namesOf.val`) et,
    si `path` mène à un nombre des données, réécriture au clic ; `path` = `*` pour une valeur calculée (total, somme) : style seulement */
export function tagVal(node, env, path = '*') {
  if (node && env && env.ui) {
    node.setAttribute('data-text', `val:${path || '*'}`);
    node.style.cursor = 'text';
  }
  return node;
}
/** Graduations des axes : style réglé au clic sur l'une d'elles (`opts.namesOf['opt:ticks']`, « Toutes les graduations »),
    pris en compte dès la mesure (la réserve de l'axe suit la taille) ; `text(attrs, txt)` dessine une graduation cliquable */
export function tickStyle(o, env, capPx) {
  const st = ((o && o.namesOf) || {})['opt:ticks'] || {},
    px = +st.size > 0 ? pxOf(+st.size) : capPx,
    wt = st.bold ? 700 : 400;
  return {
    px,
    w: (txt) => mw(txt, wt, SANS, px),
    text: (attrs, txt) => tagOpt(s('text', { ...attrs, 'font-size': px, 'font-weight': st.bold ? 700 : null }, txt), env, 'ticks'),
  };
}
/** Rectangle invisible posé sur un élément réordonnable (éditeur seulement : `env.ui`) — voir vizreorder.js */
export function reorderHit(env, key, i, axis, x, y, w, h) {
  if (!env || !env.ui) return null;
  return s('rect', {
    x,
    y,
    width: Math.max(1, w),
    height: Math.max(1, h),
    fill: 'rgba(0,0,0,0)',
    'data-reorder': `${key}:${i}`,
    'data-axis': axis,
    style: { cursor: 'grab' },
  });
}

/** Couleur d'un élément d'une dataviz à séries : la surcharge de la ligne (`rows[i].colors[j]`, pour mettre un élément en valeur) sinon la couleur de la série */
export const elColor = (r, j, sr) => (r && r.colors && r.colors[j]) || (sr && sr.color);

/* ---------- Axes et grille (carte « Axes et grille ») ---------- */
/** Grille affichée : interrupteur (barres, courbes) ou sens (nuage : none | h | v | both) */
export const gridOn = (o) => o.grid === true || (typeof o.grid === 'string' && o.grid !== 'none');
/** Nombre d'intervalles voulu : `gridCount` (« 0 » = automatique → `auto`) */
export const gridN = (o, auto) => +o.gridCount || auto;
/** Maximum de l'échelle : `scaleMax` s'il est posé (jamais sous le maximum des données, pour ne rien couper), sinon celui des données */
export const scaleTop = (o, dataMax) => (+o.scaleMax > 0 ? Math.max(+o.scaleMax, dataMax) : dataMax);
/* ---------- Repère (ligne de référence : objectif, moyenne…) ---------- */
/** Valeur d'un repère (interrupteur + nombre) : `null` si éteint ou si le nombre n'est pas valide */
export const refVal = (o, on = 'refLine', v = 'refValue') => {
  const x = parseFloat(o[v]);
  return o[on] && isFinite(x) ? x : null;
};
/** Texte du repère (une ligne, sans mise en forme) ; vide si le repère est éteint */
export const refTxt = (o, on = 'refLine', tx = 'refText') =>
  o[on]
    ? String(o[tx] || '')
        .replace(/\s+/g, ' ')
        .trim()
    : '';
/** Largeur réservée à droite pour le texte d'un repère horizontal (le texte est posé après le bout de la ligne : il ne touche ni barres ni valeurs) */
export const refRoom = (text, capPx, W) => (text ? Math.ceil(Math.min(W * 0.3, mw(text, 400, SANS, capPx)) + 8) : 0);
export const REF_DASH = '5 3';
const refLook = { stroke: 'currentColor', 'stroke-width': SW * 2, 'stroke-dasharray': REF_DASH, class: 'viz-ref' };
/** Repère horizontal (tirets, encre du document) de x1 à x2 ; le texte suit le bout de la ligne, centré sur elle */
export function refH(svg, y, x1, x2, text, capPx, room, env, key = 'refText', ink = 'currentColor') {
  svg.append(pickLine(s('line', { x1, y1: y, x2, y2: y, ...refLook, stroke: ink }), env, 'ref'));
  if (text && room > 8)
    svg.append(
      tagOpt(
        s(
          'text',
          { x: x2 + 5, y: y + 0.33 * capPx, 'font-size': capPx, class: 'viz-ref-t' },
          fitText(text, 400, SANS, capPx, room - 6, 0.7).text,
        ),
        env,
        key,
      ),
    );
}
/** Repère vertical de y1 à y2 ; le texte est posé juste au-dessus de la ligne, centré (rabattu pour rester dans [0, W]) */
export function refV(svg, x, y1, y2, text, capPx, W, env, key = 'refText', ink = 'currentColor') {
  svg.append(pickLine(s('line', { x1: x, y1, x2: x, y2, ...refLook, stroke: ink }), env, 'ref'));
  if (!text) return;
  const f = fitText(text, 400, SANS, capPx, W * 0.5, 0.7),
    w = mw(f.text, 400, SANS, f.size),
    anchor = x + w / 2 > W ? 'end' : x - w / 2 < 0 ? 'start' : 'middle';
  svg.append(
    tagOpt(
      s(
        'text',
        {
          x: anchor === 'end' ? W : anchor === 'start' ? 0 : x,
          y: Math.min(y1, y2) - 4,
          'text-anchor': anchor,
          'font-size': f.size,
          class: 'viz-ref-t',
        },
        f.text,
      ),
      env,
      key,
    ),
  );
}
/** Intensité de la grille : opacité de l'encre du texte (la couleur reste celle du thème, passée par makeInk à l'export) */
export const GRID_TONE = { light: 0.3, normal: 0.55, strong: 1 };
export const GRID_DASH = { solid: null, dashed: '4 3', dotted: '1 3' };
/** Ligne de grille : vrai <line> SVG, tirets par stroke-dasharray (lus par l'export PDF) */
export const gridLine = (o, x1, y1, x2, y2, env) =>
  pickLine(
    s('line', {
      x1,
      y1,
      x2,
      y2,
      stroke: lineInk(o, 'grid'),
      'stroke-width': SW,
      'stroke-dasharray': GRID_DASH[o.gridStyle] ?? null,
      opacity: GRID_TONE[o.gridTone] ?? GRID_TONE.light,
    }),
    env,
    'grid',
  );
/** Couleur d'un trait du graphique (`kind` : grid | axis | ref) : `opts.lines[kind].color`, choisie au clic dans l'aperçu ; sinon l'encre du texte.
    Rangée dans un objet `{ color }` : suivie par `remapColors` et le copier-coller comme toute couleur. */
export const lineInk = (o, kind) => {
  const c = ((o && o.lines) || {})[kind];
  return c && c.color ? colorRef(c.color) : 'currentColor';
};
/** Trait cliquable dans l'éditeur (choix de sa couleur) : enveloppé avec une zone de clic invisible plus large ; hors éditeur, le trait seul */
export function pickLine(node, env, kind) {
  if (!node || !env || !env.ui) return node;
  const hit = node.cloneNode(false);
  ['stroke-dasharray', 'opacity', 'class'].forEach((a) => hit.removeAttribute(a));
  hit.setAttribute('stroke', 'transparent');
  hit.setAttribute('stroke-width', 8);
  hit.setAttribute('pointer-events', 'stroke');
  return s('g', { 'data-color': `lines.${kind}.color` }, node, hit);
}

/** Contour des formes pleines (bulles, treemap, sunburst, barres, anneau) : trait d'encre de 0,5 pt × cran ; sans clé, le trait d'avant (cran « thin ») */
export const STROKE_K = { none: 0, thin: 1, medium: 2, thick: 3 };
export const strokeAttrs = (k) => (k ? { stroke: 'currentColor', 'stroke-width': SW * k } : { stroke: 'none' });
/** contour des formes : réglage de la dataviz, sinon celui du projet (`rc.look`), sinon fin ; couleur du projet si elle est choisie */
export const lineAttrs = (o, env) => {
  const L = (env && env.rc && env.rc.look) || {},
    a = strokeAttrs(STROKE_K[o.lineWidth ?? (L.lineWidth || undefined)] ?? 1);
  if (L.stroke && a.stroke !== 'none') a.stroke = colorRef(L.stroke);
  return a;
};
/** arrondi des coins (barres, cases, nœuds) : celui du projet (`rc.look.radius`), sinon celui du gabarit */
export const radiusOf = (env) => {
  const r = env && env.rc && env.rc.look ? env.rc.look.radius : null;
  return r == null ? VIZ.barRadius : r;
};
/** rayon des coins d'une barre d'épaisseur `bw` : `cornerR` (px, ou `pill` = demi-épaisseur), sinon celui du projet */
export const cornerRad = (o, bw, env) => (o.cornerR === 'pill' ? bw / 2 : +o.cornerR > 0 ? +o.cornerR : radiusOf(env));
/** champ « Rayon des coins » des barres (lu par `cornerRad`) */
export const CORNER_R_FIELD = {
  k: 'cornerR',
  g: 'dims',
  t: 'select',
  label: 'Rayon des coins',
  options: { '': 'Celui du projet', 6: '6 px', 10: '10 px', 16: '16 px', pill: 'Demi-cercle' },
  def: '',
  when: (o) => o.corners !== 'square',
  why: 'Choisissez des coins arrondis pour régler leur rayon.',
};
export const LINE_FIELD = {
  k: 'lineWidth',
  g: 'dims',
  t: 'select',
  label: 'Contour',
  options: { none: 'Aucun', thin: 'Fin', medium: 'Moyen', thick: 'Épais' },
  def: 'thin',
};
