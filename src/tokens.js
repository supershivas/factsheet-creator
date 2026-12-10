/* ============================================================
   DESIGN TOKENS — source unique de toutes les valeurs de mise en page.
   Aucun composant ne contient de valeur en dur : tout vient d'ici.
   Unité de base : 3 px CSS (A4 = 794 × 1123 px à 96 dpi).
   Les tailles de texte sont en pt, les traits en pt.
   ============================================================ */

export const BASE = 3;
/** u(n) → n unités de base, en px */
export const u = (n) => n * BASE;

/* ---------- Page ---------- */
export const PAGE = {
  w: 794, // A4 largeur (px)
  h: 1123, // A4 hauteur (px)
  margin: 52, // marge latérale gauche/droite — valeur imposée (seule exception à la base de 3)
  marginTop: u(12), // 36 — marge haute (verso, ou recto sans header)
  marginBottom: u(12), // 36 — marge basse
};

/* ---------- Échelle d'espacement (multiples de 3) ---------- */
export const SPACE = {
  0: 0,
  1: u(1),
  2: u(2),
  3: u(3),
  4: u(4),
  5: u(5),
  6: u(6),
  8: u(8),
  10: u(10),
  12: u(12),
  16: u(16),
};

/* Rôles : chaque espacement du document a un nom, jamais un nombre libre */
export const GAP = Object.freeze({
  headerPadX: PAGE.margin, // 52 — marges latérales du header (alignées sur la page)
  headerPadY: SPACE[12], // 36
  headerImgText: SPACE[6], // 18 — entre l'image et le bloc de texte
  headerOverlineRule: SPACE[3], // 9  — surtitre → filet
  headerRuleTitle: SPACE[3], // 9  — filet → titre
  headerTitleSub: SPACE[1], // 3  — titre → sous-titre
  headerToBody: SPACE[12], // 36 — bas du header → 1re section (recto)
  sectionBefore: SPACE[8], // 24 — entre deux sections
  sectionRuleAbove: SPACE[6], // 18 — avec filet : section précédente → filet
  sectionRuleBelow: SPACE[8], // 24 — avec filet : filet → titre de la section (18 / 24 / 30 selon la densité)
  sectionTitle: SPACE[4], // 12 — titre de section → 1re sous-section
  subsectionBefore: SPACE[6], // 18 — entre deux sous-sections
  subRuleAbove: SPACE[5], // 15 — avec filet : sous-section précédente → filet (12 / 15 / 18 selon la densité)
  subRuleBelow: SPACE[6], // 18 — avec filet : filet → 1er élément de la sous-section (15 / 18 / 24)
  subsectionTitle: SPACE[3], // 9  — titre de sous-section → colonnes
  columns: SPACE[6], // 18 — gouttière entre colonnes
  paragraph: SPACE[2], // 6  — entre paragraphes / items de liste
  boxPad: SPACE[4], // 12 — padding des encadrés
  bandPad: SPACE[6], // 18 — haut/bas d'une section sur fond coloré
});

/* ---------- Densité d'espacement (réglage du document) ----------
   Les écarts entre sections, sous-sections et colonnes sont multipliés puis arrondis à la grille de 3 px ; marges de page,
   retraits d'encadrés et textes ne bougent pas. GAP reste la valeur « normale » : les écarts d'un document se lisent dans
   `densityGaps(doc.density)` (contexte de rendu `rc.gap`, voir renderctx.js), jamais dans une variable modifiée. */
export const DENSITIES = { tight: { label: 'Serré', f: 0.75 }, normal: { label: 'Normal', f: 1 }, loose: { label: 'Large', f: 1.25 } };
const DENSE_KEYS = [
  'sectionBefore',
  'sectionRuleAbove',
  'sectionRuleBelow',
  'subRuleAbove',
  'subRuleBelow',
  'sectionTitle',
  'subsectionBefore',
  'subsectionTitle',
  'columns',
  'bandPad',
];
const GAPS_BY_DENSITY = Object.fromEntries(
  Object.entries(DENSITIES).map(([key, { f }]) => [
    key,
    Object.freeze({ ...GAP, ...Object.fromEntries(DENSE_KEYS.map((k) => [k, Math.max(BASE, Math.round((GAP[k] * f) / BASE) * BASE)])) }),
  ]),
);
/** écarts du document (GAP avec les écarts de `DENSE_KEYS` mis à la densité) ; densité inconnue = normale. `.columns` = gouttière. */
export const densityGaps = (key) => GAPS_BY_DENSITY[key] || GAPS_BY_DENSITY.normal;

/* ---------- Grille ---------- */
function deepFreeze(o) {
  for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v);
  return Object.freeze(o);
}
export const GRID = Object.freeze({
  cols: 3,
  contentW: PAGE.w - 2 * PAGE.margin, // 690
  /* Gabarits de sous-section : grille de `cols` colonnes, chaque colonne occupe `spans[i]` */
  /* figés comme le reste : une clé de gabarit est stockée dans les documents (sub.layout) */
  layouts: deepFreeze({
    1: { label: '1 colonne', cols: 1, spans: [1] },
    '1-1': { label: '2 colonnes', cols: 2, spans: [1, 1] },
    '1-1-1': { label: '3 colonnes', cols: 3, spans: [1, 1, 1] },
    '2-1': { label: '2 colonnes (2/3 + 1/3)', cols: 3, spans: [2, 1] },
    '1-2': { label: '2 colonnes (1/3 + 2/3)', cols: 3, spans: [1, 2] },
    '1-1-1-1': { label: '4 colonnes', cols: 4, spans: [1, 1, 1, 1] },
    '1-1-1-1-1': { label: '5 colonnes', cols: 5, spans: [1, 1, 1, 1, 1] },
    '1-1-1-1-1-1': { label: '6 colonnes', cols: 6, spans: [1, 1, 1, 1, 1, 1], hidden: true }, // plus proposé (gardé pour les fichiers qui l'utilisent)
    '3-1': { label: '2 colonnes (3/4 + 1/4)', cols: 4, spans: [3, 1] },
    '1-3': { label: '2 colonnes (1/4 + 3/4)', cols: 4, spans: [1, 3] },
    '3-2': { label: '2 colonnes (3/5 + 2/5)', cols: 5, spans: [3, 2] },
    '2-3': { label: '2 colonnes (2/5 + 3/5)', cols: 5, spans: [2, 3] },
    '2-1-1': { label: '3 colonnes (1/2 + 1/4 + 1/4)', cols: 4, spans: [2, 1, 1] },
    '1-2-1': { label: '3 colonnes (1/4 + 1/2 + 1/4)', cols: 4, spans: [1, 2, 1] },
    '1-1-2': { label: '3 colonnes (1/4 + 1/4 + 1/2)', cols: 4, spans: [1, 1, 2] },
    custom: { label: 'Personnalisé (poignées entre les colonnes)', cols: 1, spans: [1], hidden: true, custom: true }, // largeurs libres : sub.widths = fractions (somme 1), réglées à la souris
  }),
});

/** gabarit « personnalisé » d'une sous-section (pour le schéma du menu) : une colonne par largeur, en centièmes */
export const customLayoutOf = (sub) => ({
  ...GRID.layouts.custom,
  cols: 100,
  spans: (sub.widths || [1]).map((f) => Math.max(1, Math.round(f * 100))),
});
/** largeur (px) de la colonne i d'une sous-section : gabarit, ou largeurs personnalisées (fractions de la place hors gouttières) ;
    gutter = gouttière du document (`densityGaps(doc.density).columns`, ou `rc.gutter` pendant un rendu) */
export function subColWidth(sub, i, gutter, W = GRID.contentW) {
  if (sub.layout === 'custom' && Array.isArray(sub.widths) && sub.widths[i] != null) {
    const sum = sub.widths.reduce((a, b) => a + b, 0) || 1;
    return ((W - (sub.widths.length - 1) * gutter) * sub.widths[i]) / sum;
  }
  return colWidth(sub.layout, i, gutter, W);
}

/** largeur (px) de la colonne i d'un gabarit — sert aux dataviz ; gutter : voir subColWidth */
export function colWidth(layoutKey, i, gutter, W = GRID.contentW) {
  const L = GRID.layouts[layoutKey] || GRID.layouts['1'];
  const unit = (W - (L.cols - 1) * gutter) / L.cols;
  const s = L.spans[i] || 1;
  return s * unit + (s - 1) * gutter;
}

/* ---------- Typographie ----------
   size en pt ; lh en px (multiple de 3 : le rythme vertical reste sur la grille). */
export const FONT = {
  sans: '"Source Sans 3", "Source Sans Pro", sans-serif',
  serif: '"Source Serif 4", "Source Serif Pro", serif',
};
export const TYPE = {
  overline: { family: 'sans', size: 16, weight: 200, lh: u(9), upper: true },
  title: { family: 'sans', size: 30, weight: 600, lh: u(16) },
  subtitle: { family: 'sans', size: 22, weight: 600, lh: u(10) }, // 30 : un sous-titre sur 2 lignes reste dans le header
  section: { family: 'sans', size: 21, weight: 700, lh: u(11) },
  subsection: { family: 'sans', size: 14, weight: 700, lh: u(8) },
  body: { family: 'sans', size: 12, weight: 400, lh: u(7) },
  bodyBold: { family: 'sans', size: 12, weight: 700, lh: u(7) },
  figure: { family: 'serif', size: 24, weight: 700, lh: u(12) }, // chiffres clés
  figureSm: { family: 'serif', size: 18, weight: 700, lh: u(8) },
  caption: { family: 'sans', size: 8, weight: 600, lh: u(5) }, // axes, légendes de dataviz
  captionNum: { family: 'serif', size: 8, weight: 700, lh: u(5) }, // valeurs chiffrées des graphiques
  callout: { family: 'sans', size: 16, weight: 700, lh: u(7) }, // « +64 % » à côté d'un graphique
  lead: { family: 'serif', size: 14, weight: 400, lh: u(8) }, // chapeau
  small: { family: 'sans', size: 10, weight: 400, lh: u(5) },
  quote: { family: 'sans', size: 14, weight: 400, lh: u(8) }, // citation (italique, filet à gauche)
  label: { family: 'sans', size: 8, weight: 700, lh: u(5) }, // étiquette en capitales
  source: { family: 'sans', size: 8, weight: 400, lh: u(4) }, // source : 8 pt, interlignage 9 pt (12 px), italique
  note: { family: 'sans', size: 8, weight: 400, lh: u(4) },
};

/* ---------- Réglages du texte du document (`doc.textSet`, menu Texte) ----------
   `scale` multiplie le corps de tous les styles (0,5–1,5) ; `lead` = crans d'interlignage de 1,5 px (0 = normal, négatif = serré) ;
   `hyph` = césure automatique dans tous les textes ; `styles` = corps (pt) et interlignage (px) choisis par style
   (`{ [clé de TYPE]: { size, lh, w, f, color, ls, before, after } }`, carte « Styles de paragraphe » du document, seulement les clés
   de `TEXT_STYLE_KEYS` ; `w` = graisse, réglée aussi dans l'accueil d'un projet dataviz, et pour `captionNum`). Corps, interlignage
   et graisse passent par `typeOf` (variables --t-*, rc.type : tous les textes du style) ; police, couleur, interlettrage et espaces
   ne règlent que les paragraphes de ce style dans les blocs de texte (`styleLook`, render.js).
   Le header (surtitre, titre, sous-titre) ne bouge jamais. L'interlignage reste sur une grille de 1,5 px et jamais sous le corps.
   Sans réglage, `typeOf` rend exactement TYPE. Se lit par le contexte de rendu (`rc.type`) ou par `cssVars`, jamais dans une
   variable de module. */
export const TEXT_SCALES = [1, 0.95, 0.9, 0.85, 0.8];
export const TEXT_SCALE_MIN = 0.5;
export const TEXT_SCALE_MAX = 1.5;
export const LEAD_STEP = BASE / 2; // 1,5 px
export const LEADS = [0, -1, -2]; // normal, serré, très serré
/** styles réglables (ceux des paragraphes) ; le header et les textes des graphiques n'en font pas partie */
export const TEXT_STYLE_KEYS = [
  'section',
  'subsection',
  'lead',
  'body',
  'bodyBold',
  'small',
  'quote',
  'caption',
  'label',
  'source',
  'note',
  'figure',
  'figureSm',
];
const HEADER_TYPES = ['overline', 'title', 'subtitle'];
/** graisses proposées par style (`styles[k].w`, de 200 à 900 comme les polices du PDF) ; les valeurs chiffrées des graphiques
    (`captionNum`) n'ont que la graisse */
export const STYLE_WEIGHTS = [200, 300, 400, 500, 600, 700, 800, 900];
/** nom de chaque graisse : celui des fichiers de Source Sans 3 et Source Serif 4 (noms propres, jamais traduits) */
export const WEIGHT_NAMES = {
  200: 'ExtraLight',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'Semibold',
  700: 'Bold',
  800: 'ExtraBold',
  900: 'Black',
};
const WEIGHT_ONLY_KEYS = ['captionNum'];
/** types de colonne qu'on peut laisser hors des réglages du texte (`textSet.skip`, « Appliquer aux ») ; tous suivent par défaut */
export const TEXT_SKIP_KEYS = ['text', 'figure', 'card', 'viz', 'table'];
export const STYLE_SIZE = { min: 5, max: 72 }; // pt
export const STYLE_LS = { min: -50, max: 300, step: 5 }; // interlettrage d'un style, en ‰ d'em (comme celui d'un bloc)
export const STYLE_SPACE_MAX = 48; // espace avant / après d'un style (px)
const roundTo = (n, q) => Math.round(n / q) * q;
const clampNum = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** réglages du texte lus dans un document (ou absents) → { scale, lead, hyph, styles } valides */
export function textSetOf(ts) {
  const o = ts && typeof ts === 'object' ? ts : {};
  const sc = +o.scale;
  const styles = {};
  if (o.styles && typeof o.styles === 'object')
    for (const k of [...TEXT_STYLE_KEYS, ...WEIGHT_ONLY_KEYS]) {
      const st = o.styles[k];
      if (!st || typeof st !== 'object') continue;
      const v = {};
      if (!WEIGHT_ONLY_KEYS.includes(k)) {
        if (+st.size > 0) v.size = Math.round(clampNum(+st.size, STYLE_SIZE.min, STYLE_SIZE.max) * 10) / 10;
        if (+st.lh > 0) v.lh = clampNum(roundTo(+st.lh, LEAD_STEP), LEAD_STEP * 2, 150);
      }
      if (STYLE_WEIGHTS.includes(+st.w)) v.w = +st.w; // graisse (accueil d'un projet dataviz)
      if (!WEIGHT_ONLY_KEYS.includes(k)) {
        /* aspect des paragraphes de ce style dans les blocs de texte (carte « Styles de paragraphe », fenêtre d'un style) :
           police, couleur (clé de la palette), interlettrage (‰ d'em), espaces avant / après (px, grille de 3 px) */
        if (st.f === 'sans' || st.f === 'serif') v.f = st.f;
        if (typeof st.color === 'string' && /^[a-z][a-z0-9-]{0,40}$/i.test(st.color) && st.color !== 'none') v.color = st.color;
        if (Number.isFinite(+st.ls) && st.ls !== null && st.ls !== '' && +st.ls !== 0)
          v.ls = clampNum(roundTo(+st.ls, STYLE_LS.step), STYLE_LS.min, STYLE_LS.max);
        for (const sp of ['before', 'after'])
          if (st[sp] !== null && st[sp] !== '' && st[sp] !== undefined && Number.isFinite(+st[sp]))
            v[sp] = clampNum(roundTo(+st[sp], BASE), 0, STYLE_SPACE_MAX);
      }
      if (Object.keys(v).length) styles[k] = v;
    }
  return {
    scale: sc > 0 ? Math.min(TEXT_SCALE_MAX, Math.max(TEXT_SCALE_MIN, Math.round(sc * 1000) / 1000)) : 1,
    lead: Number.isInteger(o.lead) ? Math.max(-4, Math.min(4, o.lead)) : 0,
    hyph: o.hyph === true,
    styles,
    skip: TEXT_SKIP_KEYS.filter((k) => Array.isArray(o.skip) && o.skip.includes(k)),
  };
}
/** réglages par défaut ? (rien à réinitialiser) */
export const textSetIsDefault = (ts) => {
  const o = textSetOf(ts);
  return o.scale === 1 && o.lead === 0 && !o.hyph && !Object.keys(o.styles).length && !o.skip.length;
};
/** réglages du texte qui s'appliquent à une colonne de type `colType` : ceux du document, ou aucun (gabarit) si ce type est exclu */
export const textSetFor = (ts, colType) => (textSetOf(ts).skip.includes(colType) ? null : ts);
/** corps et interlignage d'un style avant l'échelle : réglage du document, sinon TYPE ; un corps choisi sans interlignage
    garde la proportion du gabarit */
export function baseType(k, ts) {
  const t = TYPE[k],
    st = textSetOf(ts).styles[k];
  if (!st) return t;
  const size = st.size || t.size;
  return {
    ...t,
    size,
    lh: st.lh || (st.size ? roundTo((t.lh * size) / t.size, LEAD_STEP) : t.lh),
    ...(st.w ? { weight: st.w } : {}),
  };
}
/** corps (pt, au 0,1) et interlignage (px, grille de 1,5 px, au moins le corps) du style `k` dans le document */
export function scaledType(k, ts) {
  const t = TYPE[k];
  if (HEADER_TYPES.includes(k)) return t;
  const o = textSetOf(ts),
    b = baseType(k, o);
  if (b === t && o.scale === 1 && o.lead === 0) return t;
  const size = Math.round(b.size * o.scale * 10) / 10,
    floor = Math.ceil((size * 4) / 3 / LEAD_STEP) * LEAD_STEP;
  return { ...b, size, lh: Math.max(floor, roundTo(b.lh * o.scale, LEAD_STEP) + o.lead * LEAD_STEP) };
}
const TYPE_CACHE = new Map();
/** TYPE aux réglages du document (figé ; même objet pour les mêmes réglages) */
export function typeOf(ts) {
  const o = textSetOf(ts),
    key = JSON.stringify([o.scale, o.lead, o.styles]);
  if (!TYPE_CACHE.has(key)) {
    if (TYPE_CACHE.size > 200) TYPE_CACHE.clear(); // la fenêtre des styles essaie beaucoup de valeurs
    TYPE_CACHE.set(key, Object.freeze(Object.fromEntries(Object.keys(TYPE).map((k) => [k, Object.freeze(scaledType(k, o))]))));
  }
  return TYPE_CACHE.get(key);
}

/* ---------- Traits ---------- */
export const STROKE = {
  pt: 0.5,
  px: (0.5 * 96) / 72, // 0,667 px
  radius: u(1), // 3 — coins des contours (sections, sous-sections, colonnes, encadrés)
};

/** Largeur utile à l'intérieur d'un élément à contour : retrait = padding des encadrés + trait, de chaque côté */
export const insetW = (W, box) => W - 2 * (GAP.boxPad + boxStroke(box));
/** Épaisseur et coins du contour d'un cadre (`strokeW` : thin 0,5 pt def / medium 1 pt / thick 1,5 pt ; `corners` : round 3 px def / square / soft 6 px) */
const BOX_W = { thin: 1, medium: 2, thick: 3 };
const BOX_R = { round: STROKE.radius, square: 0, soft: STROKE.radius * 2 };
export const boxStroke = (box) => STROKE.px * ((box && box.stroke && BOX_W[box.strokeW]) || 1); // sans contour : le retrait garde l'épaisseur d'origine
export const boxRadius = (box) => (box && box.corners in BOX_R ? BOX_R[box.corners] : STROKE.radius);

/* ---------- Header ---------- */
export const HEADER = {
  h: u(80), // 240
  image: { w: u(32), h: u(44) }, // 96 × 132
  logo: { w: u(46), h: u(14) }, // 138 × 42
  rule: { w: u(8) }, // 24 — filet sous le surtitre
};

/* ---------- Dataviz (mêmes règles que les captures) ---------- */
export const VIZ = {
  ratios: { '2:1': 0.5, '16:9': 0.5625, '3:2': 2 / 3, '1:1': 1 }, // hauteur / largeur des graphiques à barres
  barRadius: u(1), // 3 — arrondi du haut des barres
  barGap: u(1), // 3 — espace entre barres groupées
  barMaxW: u(10), // 30 — largeur max d'une barre
  pairOffset: 0.5, // décalage de la barre arrière (× largeur de barre)
  plotTop: u(6), // 18 — réserve en haut (valeurs, accolade)
  catH: u(6), // 18 — ligne des catégories sous l'axe
  legendH: u(5), // 15 — ligne de légende
  legendGap: u(2), // 6  — axe/catégories → légende
  legendSwatch: u(3), // 9  — pastille de légende
  calloutW: u(32), // 96 — zone du « +64 % »
  calloutGap: u(2), // 6
  ringPct: 0.16, // épaisseur de l'anneau / rayon extérieur
  ringMin: u(50), // 150 — diamètre mini de l'anneau
  ringMax: u(80), // 240 — diamètre maxi
  ringLegend: u(56), // 168 — diamètre en mode légende (colonnes étroites)
  aroundMinW: u(200), // 600 — largeur mini pour des libellés autour de l'anneau (pleine largeur uniquement)
  leaderGap: u(1), // 3 — écart trait → texte
  leaderRoom: u(8), // 24 — place réservée aux traits entre anneau et libellés
  blockGap: u(3), // 9 — entre deux libellés
  pointR: 4.5, // rayon des points de courbe
  hBar: u(4), // 12 — épaisseur d'une barre horizontale
  hRowGap: u(3), // 9 — entre deux lignes de barres horizontales
  iconCircle: u(9), // 27 — pastille d'icône
  iconGlyph: u(5), // 15 — pictogramme dans la pastille
  iconGap: u(3), // 9
  iconRowGap: u(3), // 9
};

/* ---------- Thèmes (palettes) ----------
   Cinq couleurs par thème (teintes relevées sur les captures du design system) ; le blanc est toujours disponible et n'est pas
   compté. Un document peut en ajouter (doc.colors : clés `x1`, `x2`… + doc.colorNames). Les fonds de section sont des teintes
   calculées de chaque couleur (`tint-<clé>`), pas des couleurs en plus. */
export const THEMES = {
  eu: {
    label: 'Bleu UE',
    colors: {
      blue: '#003399', // texte, traits, fond de header, séries principales — Reflex Blue, CMJN 100/80/0/0
      sky: '#A8CBEF', // séries claires — CMJN 35/12/0/0
      yellow: '#FFCC00', // CMJN 0/0/100/0
      slate: '#5E6566',
      grey: '#DADDE3', // gris clair : fonds et séries neutres
    },
    /* valeurs CMJN d'imprimeur (0–100) : celles du PDF exporté ; le RVB ci-dessus est l'équivalent écran */
    cmyk: { blue: [100, 80, 0, 0], sky: [35, 12, 0, 0], yellow: [0, 0, 100, 0], slate: [62, 48, 47, 30], grey: [14, 9, 7, 0] },
    names: { blue: 'EU Blue', sky: 'Bleu ciel', yellow: 'Yellow star', slate: 'Ardoise', grey: 'Gris clair' },
    text: 'blue', // couleur des textes et traits par défaut
  },
};
export const DEFAULT_THEME = 'eu';
export const WHITE = '#FFFFFF';
export const MAX_EXTRA_COLORS = 7; // 5 couleurs du thème + 7 ajoutées au plus
export const TINT = 0.2; // part de couleur dans une teinte (fond de section)

const hex2rgb = (h) => {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgb2hex = (r, g, b) =>
  '#' +
  [r, g, b]
    .map((x) => Math.round(x).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
/** teinte claire d'une couleur : mélange avec du blanc */
export const tintOf = (hex) => rgb2hex(...hex2rgb(hex).map((c) => c * TINT + 255 * (1 - TINT)));

/** palette effective d'un document : couleurs du thème (éventuellement modifiées) + couleurs ajoutées */
export const paletteOf = (themeKey, colors) => {
  const p = Object.assign({}, (THEMES[themeKey] || THEMES[DEFAULT_THEME]).colors, colors || {});
  for (const k of Object.keys(p)) if (p[k] == null) delete p[k]; // couleur du thème retirée par le document (`doc.colors[clé] = null`)
  return p;
};
/** couleurs qui restent quoi qu'il arrive : EU Blue (texte et traits par défaut) et Yellow star */
export const PROTECTED_COLORS = ['blue', 'yellow'];
/** clés de couleur proposées (sans les teintes) ; `white` ajoute le blanc */
export const paletteKeys = (doc, white = true) => [...Object.keys(paletteOf(doc.theme, doc.colors)), ...(white ? ['white'] : [])];
/** fonds de section proposés : une teinte par couleur */
export const sectionBgs = (doc) => Object.keys(paletteOf(doc.theme, doc.colors)).map((k) => 'tint-' + k);
/** palette à deux tons : chaque couleur pleine, le blanc, puis la teinte légère (20 %) de chaque couleur — c'est la seule liste proposée pour un fond, un contour ou un texte */
export const toneKeys = (doc) => [...paletteKeys(doc), ...sectionBgs(doc)];
/** libellé (clé française, à passer par t()) d'une couleur ou d'une teinte */
export function colorLabel(doc, key) {
  const th = THEMES[doc.theme] || THEMES[DEFAULT_THEME];
  if (key === 'white') return 'Blanc';
  if (key.startsWith('tint-')) return 'Teinte · ' + colorLabel(doc, key.slice(5));
  return (doc.colorNames && doc.colorNames[key]) || th.names[key] || key;
}

/* ---------- Application en variables CSS ---------- */
/** variables CSS du texte (--t-*, --t-scale, --t-lead) pour des réglages du texte ; null = gabarit (colonne exclue, `render.js`) */
export function typeVars(textSet) {
  const ts = textSetOf(textSet),
    v = {};
  v['--t-scale'] = ts.scale;
  v['--t-lead'] = ts.lead * LEAD_STEP + 'px';
  for (const [k, t] of Object.entries(typeOf(ts))) {
    v[`--t-${k}-size`] = t.size + 'pt';
    v[`--t-${k}-lh`] = t.lh + 'px';
    v[`--t-${k}-weight`] = t.weight;
    v[`--t-${k}-family`] = FONT[t.family];
  }
  return v;
}
/** density : densité du document (`doc.density`) pour les variables --gap-* ; absente = normale.
    textSet : réglages du texte (`doc.textSet`) pour les variables --t-* et --t-scale / --t-lead ; absents = gabarit */
export function cssVars(themeKey, colors, density, textSet) {
  const th = THEMES[themeKey] || THEMES[DEFAULT_THEME];
  const pal = paletteOf(themeKey, colors);
  const v = {};
  for (const [k, n] of Object.entries(SPACE)) v[`--s${k}`] = n + 'px';
  for (const [k, val] of Object.entries(densityGaps(density))) v[`--gap-${k}`] = val + 'px';
  Object.assign(v, typeVars(textSet));
  for (const [k, c] of Object.entries(pal)) {
    v[`--c-${k}`] = c;
    v[`--c-tint-${k}`] = tintOf(c);
  }
  for (const k of Object.keys(th.colors)) {
    // couleur du thème retirée : une référence oubliée s'affiche en bleu plutôt qu'en transparent
    if (!pal[k]) {
      v[`--c-${k}`] = pal.blue;
      v[`--c-tint-${k}`] = tintOf(pal.blue);
    }
  }
  v['--c-white'] = WHITE;
  for (const [k, val] of Object.entries(VIZ)) if (typeof val === 'number') v[`--viz-${k}`] = val + 'px';
  v['--c-text'] = pal[th.text];
  v['--stroke'] = STROKE.pt + 'pt';
  v['--radius'] = STROKE.radius + 'px';
  v['--page-w'] = PAGE.w + 'px';
  v['--page-h'] = PAGE.h + 'px';
  v['--margin'] = PAGE.margin + 'px';
  return v;
}
export function applyVars(el, vars) {
  for (const [k, val] of Object.entries(vars)) el.style.setProperty(k, val);
}
