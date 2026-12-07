import { TYPE } from './tokens.js';
/* Apparence d'un projet dataviz (`project.look`, réglée dans l'accueil du projet, vizsolo.js) ; lue au rendu par `rc.look` (renderctx.js).
   { text: { all, section, subsection, body, caption, captionNum, source, figure } (clés de couleur, vide = couleur du texte),
     stroke (clé de couleur des contours des formes, vide = couleur du texte), lineWidth (contour par défaut : none | thin | medium | thick),
     radius (arrondi des coins en px, null = celui du gabarit),
     curveWidth, pointSize, barSize, barSpace, groupSpace, barCorners, leaderShape, leaderEnd (réglages par défaut des courbes, points et barres : voir `PROJECT_OPTS`),
     exp: { format, unit, dpi, head, margin, width } (export par défaut des dataviz du projet, vizexport.js ; `width` = largeur des
     nouvelles dataviz, px) }.
   Un document de factsheet n'a pas de `look` : rien ne change. Un réglage posé sur une dataviz (contour…) garde la priorité. */
export const LOOK_TEXT_KEYS = ['all', 'section', 'subsection', 'body', 'caption', 'captionNum', 'source', 'figure'];
const WIDTHS = ['none', 'thin', 'medium', 'thick'];
const key = (v) => (typeof v === 'string' && /^[a-z][\w-]*$/.test(v) ? v : '');

/* Réglages par défaut du projet appliqués aux champs des dataviz : clé du `look` → { valeurs permises, champs par type }.
   Au rendu (`projectOpts`), un champ que la dataviz n'a pas réglé prend la valeur du projet ; l'éditeur l'affiche comme valeur par
   défaut (`projectDefs`). Un réglage posé sur une dataviz garde la priorité. */
export const PROJECT_OPTS = {
  curveWidth: { values: ['thin', 'medium', 'thick', 'xthick'], fields: { line: 'lineWidth' } },
  pointSize: { values: ['small', 'medium', 'large'], fields: { line: 'pointSize', scatter: 'pointSize' } },
  barSize: { values: ['thin', 'normal', 'thick'], fields: { bars: 'barSize', hbars: 'barSize', hstack: 'barSize', vstack: 'barSize' } },
  barSpace: { values: ['none', 'tight', 'normal', 'loose'], fields: { bars: 'serSpace', hbars: 'serSpace' } },
  groupSpace: {
    values: ['none', 'tight', 'normal', 'loose'],
    fields: { bars: 'groupSpace', hbars: 'rowSpace', hstack: 'rowSpace', vstack: 'rowSpace' },
  },
  barCorners: { values: ['round', 'both', 'square'], fields: { bars: 'corners', hbars: 'corners', hstack: 'corners', vstack: 'corners' } },
  leaderShape: {
    values: ['elbow', 'straight', 'curve', 'square'],
    fields: { donut: 'leaderShape', hstack: 'leaderShape', vstack: 'leaderShape' },
  },
  leaderEnd: { values: ['none', 'dot', 'arrow'], fields: { donut: 'leaderEnd', hstack: 'leaderEnd', vstack: 'leaderEnd' } },
};
/** valeurs par défaut du projet pour un type : { champ: valeur } */
export function projectDefs(look, kind) {
  const out = {};
  if (!look) return out;
  for (const [k, d] of Object.entries(PROJECT_OPTS)) if (look[k] && d.fields[kind]) out[d.fields[kind]] = look[k];
  return out;
}
/** options de rendu : celles de la dataviz, complétées par les valeurs du projet (même objet s'il n'y a rien à compléter) */
export function projectOpts(o, kind, look) {
  const defs = projectDefs(look, kind),
    miss = Object.keys(defs).filter((k) => o[k] === undefined);
  if (!miss.length) return o;
  const out = { ...o };
  miss.forEach((k) => (out[k] = defs[k]));
  return out;
}
const EXP_FORMATS = ['png-t', 'png', 'jpg', 'svg'],
  EXP_UNITS = ['px', 'pt', 'mm', 'cm'];
/** export par défaut du projet (vide = préférences de ce navigateur) */
export function expOf(e) {
  const o = e && typeof e === 'object' ? e : {},
    out = {};
  if (EXP_FORMATS.includes(o.format)) out.format = o.format;
  if (EXP_UNITS.includes(o.unit)) out.unit = o.unit;
  const dpi = Math.round(+o.dpi);
  if (dpi >= 36 && dpi <= 1200) out.dpi = dpi;
  if (typeof o.head === 'boolean') out.head = o.head;
  if (typeof o.margin === 'boolean') out.margin = o.margin;
  const w = +o.width;
  if (w >= 40 && w <= 4000) out.width = Math.round(w * 1000) / 1000;
  return out;
}

export function lookOf(l) {
  const o = l && typeof l === 'object' ? l : {},
    text = {};
  for (const k of LOOK_TEXT_KEYS) if (key((o.text || {})[k])) text[k] = o.text[k];
  const r = o.radius === '' || o.radius == null ? null : +o.radius;
  return {
    text,
    stroke: key(o.stroke),
    lineWidth: WIDTHS.includes(o.lineWidth) ? o.lineWidth : '',
    radius: Number.isFinite(r) ? Math.max(0, Math.min(24, r)) : null,
    ...Object.fromEntries(Object.entries(PROJECT_OPTS).map(([k, d]) => [k, d.values.includes(o[k]) ? o[k] : ''])),
    exp: expOf(o.exp),
  };
}
const ref = (k) => `var(--c-${k})`;
/** Style de toutes les valeurs chiffrées d'une dataviz (`opts.namesOf.val` : { size pt, bold, italic, underline, color }, réglé
    au clic sur une valeur dans l'aperçu, vizeditor.js) : écrit sur les textes en police des chiffres (`--t-captionNum-family`).
    Passe avant `applyLookText` : une couleur posée ici l'emporte sur celle du projet. */
export function applyValStyle(node, o) {
  const st = ((o && o.namesOf) || {}).val;
  if (!node || !st || !Object.keys(st).length) return node;
  node.querySelectorAll('svg text').forEach((n) => {
    if (!/captionNum/.test(n.getAttribute('style') || '')) return;
    if (+st.size > 0) n.setAttribute('font-size', Math.round(((+st.size * 4) / 3) * 100) / 100); // pt → px
    if (st.bold === true || st.bold === false) n.setAttribute('font-weight', st.bold ? 700 : 400);
    if (st.italic) n.setAttribute('font-style', 'italic');
    if (st.underline) n.setAttribute('text-decoration', 'underline');
    if (st.color) n.setAttribute('fill', ref(st.color));
  });
  return node;
}
/** Style des textes de réglage dessinés dans le graphique (titres d'axes, repères, accolade, centre de l'anneau, titres comparés,
    chiffre à côté : `[data-opt=<clé>]`, posé par `tagOpt`) : `opts.namesOf['opt:<clé>']` (chiffre à côté : `namesOf.side`), réglé au
    clic dans l'aperçu. La taille agrandit ou réduit tous les textes de l'élément dans la même proportion (un centre d'anneau sur
    plusieurs niveaux garde sa hiérarchie) ; le chiffre à côté garde sa taille réglée par « Taille du chiffre ». */
export function applyOptStyle(node, o) {
  const N = (o && o.namesOf) || {};
  if (!node || !Object.keys(N).some((k) => k.startsWith('opt:') || k === 'side')) return node;
  node.querySelectorAll('[data-opt]').forEach((el) => {
    const key = el.getAttribute('data-opt'),
      st = key === 'side' ? N.side : N['opt:' + key];
    if (!st || !Object.keys(st).length) return;
    if (el instanceof SVGElement) {
      const sized = [el, ...el.querySelectorAll('[font-size]')].filter((n) => n.hasAttribute('font-size')),
        top = Math.max(0, ...sized.map((n) => +n.getAttribute('font-size') || 0));
      if (+st.size > 0 && top > 0) {
        const k = (+st.size * 4) / 3 / top; // pt → px, par rapport au plus grand texte
        sized.forEach((n) => n.setAttribute('font-size', Math.round(+n.getAttribute('font-size') * k * 100) / 100));
      }
      const texts = el.tagName === 'text' ? [el] : [...el.querySelectorAll('text')];
      texts.forEach((n) => {
        if (st.italic) n.setAttribute('font-style', 'italic');
        if (st.underline) n.setAttribute('text-decoration', 'underline');
        if (st.color) n.setAttribute('fill', ref(st.color));
      });
      if (st.bold === true || st.bold === false)
        [...texts, ...el.querySelectorAll('tspan')].forEach((n) => n.setAttribute('font-weight', st.bold ? 700 : 400));
      return;
    }
    /* élément HTML (chiffre à côté) : style hérité par ses textes */
    if (st.color) el.style.color = ref(st.color);
    if (st.italic) el.style.fontStyle = 'italic';
    if (st.underline) el.style.textDecoration = 'underline';
    if (st.bold === true || st.bold === false) el.querySelectorAll('*').forEach((n) => (n.style.fontWeight = st.bold ? '700' : '400'));
  });
  return node;
}
/** Graisse des styles de texte réglée dans le projet (`textSet.styles[k].w`, lue dans `rc.type`) écrite sur les textes SVG du
    graphique : légendes (`caption`), valeurs (`captionNum`), chiffres clés (`figure`). Seuls les textes à la graisse du gabarit
    changent : un texte mis exprès en gras (titre d'axe…) ou réglé au clic garde la sienne. Les textes HTML suivent `--t-<style>-weight`. */
export function applyTypeWeight(node, type) {
  if (!node || !type) return node;
  const keys = ['caption', 'captionNum', 'figure'].filter((k) => type[k] && TYPE[k] && type[k].weight !== TYPE[k].weight);
  if (!keys.length) return node;
  node.querySelectorAll('svg text').forEach((n) => {
    const st = n.getAttribute('style') || '',
      k = /captionNum/.test(st) ? 'captionNum' : /t-figure/.test(st) ? 'figure' : 'caption';
    if (!keys.includes(k)) return;
    const w = +n.getAttribute('font-weight');
    if (w === TYPE[k].weight) n.setAttribute('font-weight', type[k].weight);
  });
  return node;
}
/** Couleurs de texte du projet écrites sur le rendu d'une dataviz (attributs réels : lus par l'export PDF, PNG et SVG).
    Un texte qui a déjà sa couleur (style posé dans l'aperçu, blanc sur une barre foncée) la garde ; `currentColor` (« couleur du
    texte », choisie par `inkOn` sur une barre claire) n'est pas une couleur posée : il prend celle du projet. */
export function applyLookText(node, look) {
  const T = (look && look.text) || {};
  if (!node || !Object.keys(T).length) return node;
  const pick = (k) => T[k] || T.all || '';
  const svgText = (n) => {
    const st = n.getAttribute('style') || '';
    return /captionNum/.test(st) ? 'captionNum' : /t-figure/.test(st) ? 'figure' : 'caption';
  };
  node.querySelectorAll('svg text').forEach((n) => {
    if (n.hasAttribute('fill') && n.getAttribute('fill') !== 'currentColor') return;
    const c = pick(svgText(n));
    if (c) n.setAttribute('fill', ref(c));
  });
  const html = (sel, k) =>
    node.querySelectorAll(sel).forEach((n) => {
      const c = pick(k);
      if (c && !n.style.color) n.style.color = ref(c);
    });
  html('.viz-title > .p-h1', 'section');
  html('.viz-title > .p-h2', 'subsection');
  html('.viz-title > .p-bold, .viz-title > .p-body, .vi-text', 'body');
  html('.viz-title > div:not([class])', 'caption');
  html('.viz-title > div[class=""]', 'caption');
  html('.viz-source', 'source');
  return node;
}
