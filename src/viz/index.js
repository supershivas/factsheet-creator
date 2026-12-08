/* Registre des dataviz. Un type = { label, icon, family, defaults(), fields[], render(opts, width, env) → { node } }.
   Pour en ajouter un : créer le fichier, l'importer ici. L'éditeur construit son formulaire depuis `fields` (+ `data` pour l'onglet Données).
   Champs : `g` range un champ dans une carte de l'onglet Visualisation (format, labels, style) ou dans l'onglet Données (data). */
import { quiet } from '../../js/errlog.js';
import donut from './donut.js';
import { parseLine } from '../textstyles.js';
import bars from './bars.js';
import iconlist from './iconlist.js';
import hbars from './hbars.js';
import { hstack, vstack } from './stack.js';
import line from './line.js';
import sunburst from './sunburst.js';
import bubbles from './bubbles.js';
import treemap from './treemap.js';
import sankey from './sankey.js';
import scatter from './scatter.js';
import survey from './survey.js';
import waffle from './waffle.js';
import timeline from './timeline.js';
import heatmap from './heatmap.js';
import { pictoTypes } from './picto.js';
import { el, s, heightOf, fmt, inlineMk } from './util.js';
import { renderFigure } from '../figure.js';
import { axesOrigin } from './axes.js';
import { applyLookText, applyValStyle, applyOptStyle, applyTypeWeight, projectOpts } from '../look.js';

export const VIZ_TYPES = {
  donut,
  bars,
  hbars,
  hstack,
  vstack,
  heatmap,
  line,
  timeline,
  scatter,
  survey,
  waffle,
  sunburst,
  bubbles,
  treemap,
  sankey,
  ...pictoTypes,
  icons: iconlist,
};
export const VIZ_OPTIONS = Object.fromEntries(Object.entries(VIZ_TYPES).map(([k, v]) => [k, v.label]));
/** Familles proposées dans le sélecteur de type (clé française, passée par t()) */
export const VIZ_FAMILIES = {
  compare: 'Comparaison',
  part: 'Proportions',
  trend: 'Évolution',
  hier: 'Hiérarchies',
  flow: 'Flux',
  picto: 'Pictogrammes',
  list: 'Listes',
};

/** Chiffre à côté (commun à tous les types) : `viz.side` = { pos: none | right | left, value, text, share (% de la largeur pour la dataviz), align } */
export const newSide = (kind) => ({
  pos: 'none',
  value: '{pct}',
  text: '',
  share: (VIZ_TYPES[kind] || {}).sideShare || 60,
  align: 'top',
  scale: '1.5',
});
/** Aspect d'avant la carte « Axes et grille » (sans grille…) : fiche par défaut, documents de référence des tests ; `fill` = seulement les clés absentes (`migrate`) */
export function withAxesOrigin(viz, fill = false) {
  const o = viz.opts || (viz.opts = {});
  for (const [k, v] of Object.entries(axesOrigin(VIZ_TYPES[viz.kind]))) if (!fill || o[k] === undefined) o[k] = v;
  /* anciens défauts d'une nouvelle dataviz (accolade affichée, trait de liaison…) : jamais complétés dans un fichier lu, où une clé absente veut dire « non » */
  if (!fill) for (const [k, v] of Object.entries((VIZ_TYPES[viz.kind] || {}).legacyLook || {})) o[k] = clone(v);
  return viz;
}
export const newViz = (kind = 'bars') => ({ kind, opts: VIZ_TYPES[kind].defaults(), head: { title: '', source: '' }, side: newSide(kind) });

const clone = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
/** Comparaison de données entre deux types : une cellule vide (heatmap : « en attente ») vaut 0 dans les autres types */
const sameData = (a, b) =>
  JSON.stringify(a, (_, v) => (v === null || v === '' ? 0 : v)) === JSON.stringify(b, (_, v) => (v === null || v === '' ? 0 : v));
/** Données que deux types partagent : couples [clé de départ, clé d'arrivée] — tableau libellé × séries, ou mêmes colonnes de `data` */
function sharedKeys(from, fo, to, no) {
  if (fo.rows && fo.series && no.rows && no.series)
    return [
      ['rows', 'rows'],
      ['series', 'series'],
    ];
  const dk = (VIZ_TYPES[from] || {}).data,
    nk = (VIZ_TYPES[to] || {}).data;
  if (dk && nk && dk.k === nk.k && dk.cols.map((c) => c.k).join() === nk.cols.map((c) => c.k).join()) return [[dk.k, nk.k]];
  return [];
}

/** Même dataviz dans un autre type : titre/source gardés, les données suivent quand les deux types partagent la même forme (tableau libellé × séries, ou mêmes colonnes).
    Les réglages et données du type quitté sont rangés dans `viz.stash[type]` : y revenir les restaure (avec les données modifiées entre-temps si les types les partagent) */
export function switchKind(viz, k) {
  const nv = newViz(k),
    o = viz.opts || {},
    stash = { ...(viz.stash || {}) };
  if (viz.kind && viz.opts) stash[viz.kind] = clone(viz.opts);
  const back = stash[k];
  delete stash[k];
  if (back) nv.opts = clone(back);
  const n = nv.opts;
  nv.head = viz.head || nv.head;
  if (viz.side) nv.side = { ...nv.side, ...viz.side, share: viz.side.share };
  const same = sharedKeys(viz.kind, o, k, n);
  for (const [a, b] of same) if (!back || !sameData(o[a], n[b])) n[b] = clone(o[a]);
  /* gaufre, pictogrammes, anneau : libellé, valeur et couleur suivent ; les champs propres au type d'arrivée (titre d'un segment,
     repère d'une case) reviennent de son passage précédent (`stash`), à la même ligne */
  const A = (VIZ_TYPES[viz.kind] || {}).shared,
    B = (VIZ_TYPES[k] || {}).shared;
  if (!same.length && A && B && Array.isArray(o[A.k]) && o[A.k].length) {
    const base = back ? n[B.k] || [] : [],
      item = (VIZ_TYPES[k].data || {}).item,
      CYCLE = ['blue', 'yellow', 'sky', 'slate', 'grey'],
      dcols = (VIZ_TYPES[k].data || {}).cols,
      autoColor = !!((typeof dcols === 'function' ? dcols(n) : dcols || []).find((c) => c.k === B.color) || {}).auto; // colonne « Auto » possible
    n[B.k] = o[A.k].map((r, i) => {
      const it = base[i] ? clone(base[i]) : item ? item(i) : {};
      if (!base[i] && B.label !== 'title' && 'title' in it) it.title = ''; // nouveau segment : pas de titre d'exemple
      it[B.label] = String(r[A.label] ?? '');
      it[B.value] = +r[A.value] || 0;
      if (r[A.color]) it[B.color] = r[A.color];
      else if (!base[i]) it[B.color] = autoColor ? '' : CYCLE[i % CYCLE.length]; // couleur automatique, sinon une couleur par ligne
      return it;
    });
  }
  if (Object.keys(stash).length) nv.stash = stash;
  return nv;
}

/** Types qui gardent leur hauteur naturelle (`boxed`) : en mode fixe ou « remplir », le contenu est posé dans un conteneur de la hauteur voulue,
    en haut, au centre ou en bas (`opts.valign`) — jamais rogné si le conteneur est plus bas que le contenu */
function boxed(t, o, W, env, node) {
  if (!t.boxed || !node || (o.hmode !== 'fixed' && o.hmode !== 'fill' && o.hmode !== 'match')) return node;
  const natural = +node.getAttribute('height') || 0,
    H = Math.max(natural, heightOf(o, W, env, natural));
  if (H <= natural + 0.5) return node;
  const box = el(
    'div',
    {
      class: 'viz-box',
      style: { height: H + 'px', display: 'flex', alignItems: { center: 'center', bottom: 'flex-end' }[o.valign] || 'flex-start' },
    },
    node,
  );
  box.dataset.vizH = H;
  return box;
}

/** Style du titre de la dataviz (`head.style`, absent = « Légende (gras) », l'aspect d'origine) ; une ligne préfixée (# …) garde le sien */
const HEAD_STYLES = ['cap', 'h2', 'h1', 'bold', 'body'];
export const HEAD_STYLE_FIELD = {
  k: 'style',
  t: 'select',
  label: 'Style du titre',
  options: { cap: 'Légende (gras)', h2: 'Sous-section', h1: 'Titre de section', bold: 'Texte gras', body: 'Texte' },
  def: 'cap',
};
/** Titre et source facultatifs, communs à tous les types (`viz.head`) */
function withHead(viz, node, env) {
  const hd = viz.head || {};
  if (!node || (!(hd.title || '').trim() && !(hd.source || '').trim())) return node;
  const wrap = el('div', { class: 'viz-wrap' });
  if ((hd.title || '').trim()) {
    // titre : une ligne = un paragraphe, préfixes # à ##### = titre 1, titre 2, légende, chiffre clé, chiffre clé (petit)
    const T = el('div', { class: 'viz-title', ...(env && env.ui ? { 'data-text': 'head@title', style: { cursor: 'text' } } : {}) }); // modifiable au clic dans l'éditeur
    String(hd.title)
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .filter((l) => l.trim())
      .forEach((l) => {
        const m = parseLine(l.trim());
        const st = m.key || (HEAD_STYLES.includes(hd.style) ? hd.style : ''); // ligne sans préfixe : style choisi pour le titre (`head.style`)
        T.append(el('div', { class: st && st !== 'cap' ? 'p-' + st : '', innerHTML: inlineMk(m.text, false, env.rc.typo) }));
      });
    wrap.append(T);
  }
  wrap.append(node);
  if ((hd.source || '').trim())
    wrap.append(
      el('div', {
        class: 'viz-source',
        innerHTML: inlineMk(hd.source, false, env.rc.typo),
        ...(env && env.ui ? { 'data-text': 'head@source', style: { cursor: 'text' } } : {}),
      }),
    );
  return wrap;
}

/** Jetons du chiffre à côté : {pct} part de la 1re donnée dans le total, {value} sa valeur, {total} le total, {label} son libellé */
function sideTokens(o, env) {
  const items = o.rows || o.segments || o.items || [],
    num = (r) => (r.value != null ? +r.value : Array.isArray(r.v) ? +r.v[0] : NaN);
  const vals = items.map(num).filter(Number.isFinite),
    sum = vals.reduce((a, b) => a + b, 0),
    total = +o.total > 0 ? +o.total : sum,
    first = items[0] || {},
    v0 = Number.isFinite(num(first)) ? num(first) : 0;
  const f = (x) => fmt(x, env.locale, 0);
  return {
    pct: `${f(total ? (v0 / total) * 100 : 0)}%`,
    value: f(v0),
    total: f(total),
    label: String(first.label || first.title || first.name || first.text || ''),
  };
}
const fill = (str, tk) => String(str ?? '').replace(/\{(pct|value|total|label)\}/g, (_, k) => (tk ? tk[k] : ''));
export { fill as fillTokens };

/* chiffre à côté : ses réglages n'ont de sens que s'il est affiché ; largeur et position verticale seulement à droite ou à gauche */
const sideOn = (o) => !!o.pos && o.pos !== 'none';
const sideSide = (o) => o.pos === 'right' || o.pos === 'left';
/** Champs de la carte « Chiffre à côté » (dataviz, texte, carte) */
export const SIDE_FIELDS = [
  { k: 'pos', t: 'select', label: 'Chiffre à côté', options: { none: 'Aucun', right: 'À droite', left: 'À gauche', top: 'Au-dessus' } },
  { k: 'value', when: sideOn, t: 'text', rich: true, label: 'Chiffre ({pct} = part de la 1re donnée)' },
  { k: 'text', when: sideOn, t: 'text', rich: true, label: 'Texte sous le chiffre ({label} = libellé de la 1re donnée)' },
  { k: 'share', when: sideSide, t: 'number', label: 'Largeur du contenu (% de la largeur)', min: 25, max: 80 },
  { k: 'scale', when: sideOn, t: 'select', label: 'Taille du chiffre', options: { 1: 'Normal', 1.5: 'Grand', 2: 'Très grand' } },
  {
    k: 'align',
    when: sideSide,
    t: 'select',
    label: 'Position verticale du chiffre',
    options: { top: 'En haut', center: 'Centré', bottom: 'En bas' },
  },
];
/** Chiffre à côté d'un texte ou d'une carte : pas de donnée à lire, le chiffre est saisi */
export const newColSide = () => ({ pos: 'none', value: '14 %', text: '', share: 60, align: 'top', scale: '1.5' });

/** Un contenu + un chiffre clé à côté : le contenu est dessiné à la part de largeur choisie, le chiffre occupe le reste.
    core(w) → { node, … } ; tk = jetons du chiffre (voir sideTokens) */
/** chiffre à côté : cliquable dans l'éditeur (`data-text="side"`) pour réécrire son chiffre et son texte */
const tagSide = (node, env) => {
  if (node) node.setAttribute('data-opt', 'side'); // style du chiffre à côté (applyOptStyle, look.js)
  if (node && env && env.ui) {
    node.setAttribute('data-text', 'side');
    node.style.cursor = 'text';
  }
  return node;
};
export function composeSide(sd, W, env, tk, core) {
  if (!sd || (sd.pos !== 'right' && sd.pos !== 'left' && sd.pos !== 'top')) return core(W);
  if (sd.pos === 'top') {
    // chiffre au-dessus du contenu, sur toute la largeur
    const r = core(W);
    if (!r) return r;
    const fig = tagSide(
      renderFigure(
        { value: fill(sd.value, tk), icon: 'none', scale: +sd.scale || 1, text: fill((sd.text || '').trim(), tk) },
        W,
        'left',
        env,
      ),
      env,
    );
    return {
      ...r,
      node: el(
        'div',
        { class: 'viz-side-top', style: { width: W + 'px', display: 'flex', flexDirection: 'column', gap: '12px' } },
        fig,
        r.node,
      ),
    };
  }
  const GAPF = 18,
    wv = Math.round((W * Math.max(25, Math.min(80, +sd.share || 60))) / 100),
    wf = Math.max(40, W - wv - GAPF),
    r = core(wv);
  if (!r) return r;
  const fig = tagSide(
    renderFigure(
      { value: fill(sd.value, tk), icon: 'none', scale: +sd.scale || 1, text: fill((sd.text || '').trim(), tk) },
      wf,
      'left',
      env,
    ),
    env,
  );
  const align = { center: 'center', bottom: 'flex-end' }[sd.align] || 'flex-start';
  /* la séparation entre le contenu et le chiffre est une poignée invisible : glisser dans l'aperçu change la part du contenu (editor/handles.js) */
  const box = el(
    'div',
    {
      class: 'viz-side',
      style: { display: 'flex', width: W + 'px', alignItems: align, flexDirection: sd.pos === 'left' ? 'row-reverse' : 'row' },
    },
    el('div', { style: { width: wv + 'px', flex: 'none' } }, r.node),
    el('div', { class: 'side-split', style: { width: GAPF + 'px', flex: 'none', alignSelf: 'stretch' } }),
    el('div', { style: { width: wf + 'px', flex: 'none' } }, fig),
  );
  return { ...r, node: box };
}
const composed = (viz, W, env, core) =>
  composeSide(viz.side, W, env, viz.side && viz.side.pos !== 'none' ? sideTokens(viz.opts || {}, env) : null, core);

/** « Légende en haut » : la légende (groupe g.lg posé en bas par le type) passe en haut, le reste descend de sa hauteur ; la hauteur totale ne change pas */
function legendTop(node, o) {
  if (!node || !o || o.legendPos !== 'top' || !node.querySelector) return node;
  const lg = [...node.children].find((c) => c.classList && c.classList.contains('lg'));
  if (!lg) return node;
  const y = +lg.dataset.y,
    reserve = +lg.dataset.reserve || 0,
    body = s('g', { transform: `translate(0 ${reserve})` });
  [...node.childNodes].forEach((c) => {
    if (c !== lg) body.append(c);
  });
  lg.setAttribute('transform', `translate(0 ${-y})`);
  node.append(body, lg);
  return node;
}

/** Rendu d'une dataviz dans une colonne de largeur `width` (px) */
export function renderViz(viz, width, env) {
  const t = viz && VIZ_TYPES[viz.kind];
  if (!t) return null;
  try {
    const e = env || {},
      o = projectOpts(viz.opts || t.defaults(), viz.kind, e.rc && e.rc.look);
    const node = withHead(
      viz,
      composed(viz, width, e, (w) => {
        const r = t.render(o, w, e);
        r.node = legendTop(r.node, o);
        return { ...r, node: boxed(t, o, w, e, r.node) };
      }).node,
      e,
    );
    /* style des textes de réglage et des valeurs, puis couleurs de texte d'un projet dataviz (look.js) */
    return applyLookText(applyValStyle(applyOptStyle(applyTypeWeight(node, e.rc && e.rc.type), o), o), e.rc && e.rc.look);
  } catch (e) {
    console.error('dataviz', viz.kind, e);
    quiet(e, `viz:${viz.kind}`);
    return null;
  }
}

/** Variante pour l'éditeur : { node, meta } (meta = géométrie pour les interactions) */
export function renderVizFull(viz, width, env) {
  const t = viz && VIZ_TYPES[viz.kind];
  if (!t) return null;
  try {
    const e = env || {},
      o = projectOpts(viz.opts || t.defaults(), viz.kind, e.rc && e.rc.look),
      r = composed(viz, width, e, (w) => {
        const q = t.render(o, w, e);
        q.node = legendTop(q.node, o);
        return { ...q, node: boxed(t, o, w, e, q.node) };
      });
    return {
      ...r,
      node: applyLookText(
        applyValStyle(applyOptStyle(applyTypeWeight(withHead(viz, r.node, e), e.rc && e.rc.type), o), o),
        e.rc && e.rc.look,
      ),
      wrapped: !!(viz.head && (viz.head.title || viz.head.source)),
    };
  } catch (e) {
    console.error('dataviz', viz.kind, e);
    quiet(e, `viz:${viz.kind}`);
    return null;
  }
}
