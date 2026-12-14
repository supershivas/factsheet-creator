/* Style des libellés d'une dataviz (noms des lignes, des catégories, des nœuds…).
   Deux niveaux, le second l'emporte :
   - tous les libellés : `opts.names` = { size (pt, 0 = style du document), bold, italic, underline, color ('' = couleur du texte) },
     réglé dans l'aperçu : barre de mise en forme, choix « Tous les libellés » (vizeditor.js) ;
   - un libellé : `item.st` (mêmes clés), posé par la barre de mise en forme au-dessus du libellé cliqué dans l'aperçu
     (vizeditor.js, `data-text` = chemin de l'élément). Une clé absente suit le réglage de tous les libellés.
   La clé de couleur s'appelle `color` : `remapColors` (state.js) et le copier-coller (`COLOR_PROP`, clip.js) la suivent.
   Un libellé stylé ou mis en forme (**gras**, ~~italique~~, {c:clé|…}) passe par `richLines` / `drawRich` ; sinon le dessin
   de chaque type est inchangé (aspect d'origine). */
import { richLines, drawRich, pxOf, labelLh, colorRef } from './util.js';
import { t } from '../i18n.js';

export const ST_KEYS = ['size', 'bold', 'italic', 'underline', 'color', 'lead'];
/** interlignage posé dans l'aperçu (`st.lead`) : serré, normal, large, en rapport de l'interlignage du type (mêmes crans que l'anneau : 15, 18, 21 px) */
export const LEAD_K = { tight: 15 / 18, normal: 1, loose: 21 / 18 };
/** interlignage `lh` (px) corrigé par le cran choisi, sur la grille de 1,5 px */
export const leadLh = (lh, st) =>
  st && st.lead && st.lead !== 'normal' && LEAD_K[st.lead] ? Math.max(1.5, Math.round((lh * LEAD_K[st.lead]) / 1.5) * 1.5) : lh;
const MK = /\*\*|__|~~|\^\^|,,|\{[a-z]+(?::[^|{}]*)?\|/;

/* Canaux : un type peut avoir plusieurs familles de libellés réglées à part (anneau : titres et textes ; heatmap : noms des lignes
   et en-têtes de colonnes). Le chemin cliquable s'écrit alors `<élément>@<canal>` (`segments.2@title`, `*@head`) ; sans canal,
   rien ne change. Tous les libellés d'un canal : `opts.namesOf[canal]` ; un libellé : `item.stOf[canal]`. */
/** { path, chan } d'un chemin `data-text` */
export const splitText = (p) => {
  const x = String(p || ''),
    i = x.indexOf('@');
  return i < 0 ? { path: x, chan: '' } : { path: x.slice(0, i), chan: x.slice(i + 1) };
};
/** style de tous les libellés d'un canal (objet, peut être absent) */
export const allOf = (o, chan) => (chan ? ((o && o.namesOf) || {})[chan] : o && o.names);
/** style propre d'un élément pour un canal (objet, peut être absent) */
export const ownOf = (item, chan) => (!item ? null : chan ? (item.stOf || {})[chan] : item.st);
/** style effectif d'un libellé : celui de l'élément, sinon celui de tous les libellés (du canal).
    `bold: false` est gardé : il retire le gras d'un libellé dont le style de base est gras (titres de l'anneau). */
export function styleOf(o, item, chan = '') {
  const all = allOf(o, chan) || {},
    own = ownOf(item, chan) || {},
    out = {};
  for (const k of ST_KEYS) {
    const v = own[k] ?? all[k];
    if (v !== undefined && v !== '' && v !== 0 && (v !== false || k === 'bold')) out[k] = v;
  }
  return out;
}
export const isStyled = (st) =>
  !!(st && (+st.size > 0 || st.bold || st.italic || st.underline || st.color || (st.lead && st.lead !== 'normal')));
/** le libellé doit-il passer par le texte riche ? */
export const needsRich = (text, st) => isStyled(st) || MK.test(String(text || ''));
/** corps du libellé en px (taille posée, sinon celle du type) */
export const labelPx = (st, basePx) => (st && +st.size > 0 ? pxOf(+st.size) : basePx);
/** texte avec le style posé autour (italique, souligné, couleur), lu par `richLines` ; le gras passe par la spec */
export function wrapStyled(text, st) {
  let x = String(text || '');
  if (st && st.italic) x = '~~' + x + '~~';
  if (st && st.underline) x = '__' + x + '__';
  if (st && st.color) x = `{c:${st.color}|${x}}`;
  return x;
}
/** spec de `richLines` pour un libellé */
export const specOf = (st, basePx, weight) => {
  const size = labelPx(st, basePx);
  return { size, lh: leadLh(labelLh(size), st), weight: weight || 400, bold: !!(st && st.bold) };
};
/** lignes d'un libellé stylé, coupées sur maxW (1e6 = sans coupure) */
export const styledLines = (text, st, basePx, weight, maxW) => richLines(wrapStyled(text, st), specOf(st, basePx, weight), maxW);
/** largeur naturelle (la plus longue ligne) */
export const styledW = (text, st, basePx, weight) => Math.max(0, ...styledLines(text, st, basePx, weight, 1e6).map((l) => l.w));
/** <g> des lignes centrées verticalement sur yMid */
export function drawStyled(lines, x, yMid, align = 'start') {
  const h = lines.reduce((a, l) => a + l.lh, 0);
  return drawRich(lines, x, yMid - h / 2, align);
}
/** attributs d'un <text> d'une ligne (types qui ajustent le texte dans une forme) : gras, italique, souligné, couleur */
export const textAttrs = (st) => ({
  'font-weight': st.bold ? 700 : st.bold === false ? 400 : undefined,
  'font-style': st.italic ? 'italic' : undefined,
  'text-decoration': st.underline ? 'underline' : undefined,
  fill: st.color ? colorRef(st.color) : undefined,
});
/** pose les attributs de style sur un nœud déjà créé (les valeurs absentes ne touchent à rien) */
export function applyText(node, st) {
  for (const [k, v] of Object.entries(textAttrs(st))) if (v !== undefined) node.setAttribute(k, v);
  return node;
}
/** marque un libellé cliquable dans l'éditeur (`path` = chemin de l'élément dans les réglages, ex. `rows.2` ; `chan` = canal) */
export function tagText(node, env, path, chan) {
  if (node && env && env.ui) {
    node.setAttribute('data-text', chan ? `${path}@${chan}` : path);
    node.style.cursor = 'text';
  }
  return node;
}

/** Libellés de catégorie sous un axe horizontal, tournés (`labelAngle` : '45' | '90' ; absent ou '0' = à plat, aspect d'origine) */
export const labelAngle = (o) => ({ 45: 45, 90: 90 })[o && o.labelAngle] || 0;
/** libellé tourné : une seule ligne (retours saisis remplacés par une espace), style posé dans l'aperçu compris */
export function rotLabel(text, st, basePx, weight) {
  const lines = styledLines(String(text || '').replace(/\r?\n|\u2028/g, ' '), st, basePx, weight, 1e6);
  return { lines, w: Math.max(0, ...lines.map((l) => l.w)), lh: lines.reduce((a, l) => a + l.lh, 0) };
}
/** hauteur occupée sous l'axe par un libellé tourné de `deg` degrés */
export const rotHeight = (L, deg) => L.w * Math.sin((deg * Math.PI) / 180) + L.lh * Math.cos((deg * Math.PI) / 180);
/** dessine le libellé : sa fin est accrochée sous le centre de la case (x, top), le texte descend vers la gauche */
export function drawRotLabel(L, x, top, deg) {
  const g = drawStyled(L.lines, 0, 0, 'end');
  g.setAttribute('transform', `translate(${x} ${top + (L.lh / 2) * Math.cos((deg * Math.PI) / 180)}) rotate(${-deg})`);
  return g;
}

/** Libellé d'une ligne ajusté à une largeur (types qui réduisent le corps pour tenir : courbes, pictogrammes…) :
    lignes de `richLines` sur une seule ligne, corps réduit jusqu'à `minK` s'il le faut */
export function fitLines(text, st, basePx, weight, maxW, minK = 0.6) {
  const one = String(text || '').replace(/\r\n?|\n|\u2028/g, ' '),
    at = (sz) => richLines(wrapStyled(one, st), { size: sz, lh: labelLh(sz), weight: weight || 400, bold: !!(st && st.bold) }, 1e6);
  let size = labelPx(st, basePx),
    lines = at(size);
  const w = Math.max(0, ...lines.map((l) => l.w));
  if (maxW > 0 && w > maxW) lines = at(Math.max(size * minK, (size * maxW) / w));
  return lines;
}
/** Nœud d'un libellé d'élément : texte riche s'il est stylé ou mis en forme, sinon `plain()` (dessin d'origine du type) ;
    marqué cliquable dans l'éditeur (`path`) */
export function labelNode({ env, o, item, path, text, x, yMid, maxW, anchor = 'start', basePx, weight, minK, plain }) {
  const st = styleOf(o, item),
    n = needsRich(text, st) ? drawStyled(fitLines(text, st, basePx, weight, maxW, minK), x, yMid, anchor) : plain();
  return path ? tagText(n, env, path) : n;
}
/** Libellés sans élément propre (nœuds calculés : treemap, bulles, soleil, flux, enquête) : style de tous les libellés seulement.
    { px, weight (mesure), attrs } — `attrs` à poser sur le <text> (gras, italique, souligné, couleur ; dans l'éditeur, `data-text="*"` :
    un clic ouvre la barre de mise en forme sur « Tous les libellés ») */
export function allLabels(o, basePx, weight, env, chan = '') {
  const st = styleOf(o, null, chan),
    attrs = Object.fromEntries(Object.entries(textAttrs(st)).filter(([, v]) => v !== undefined));
  if (env && env.ui) attrs['data-text'] = chan ? `*@${chan}` : '*';
  return { st, px: labelPx(st, basePx), weight: st.bold ? 700 : st.bold === false ? 400 : weight, attrs };
}
/** Nœuds calculés (sankey, treemap, bulles, soleil, groupes de l'enquête) : pas d'élément dans les données, le style d'un nœud est rangé
    sous son nom dans `opts.nodeSt` (`{ [nom]: style }`) ; chemin cliquable `node:<nom>` (vizeditor.js). Même retour que `allLabels`. */
export const nodeKey = (key) => `node:${key}`;
export function nodeLabel(o, key, basePx, weight, env) {
  const st = styleOf(o, { st: ((o && o.nodeSt) || {})[key] }),
    attrs = Object.fromEntries(Object.entries(textAttrs(st)).filter(([, v]) => v !== undefined));
  if (env && env.ui) {
    attrs['data-text'] = nodeKey(key);
    attrs.style = { cursor: 'text' };
  }
  return { st, px: labelPx(st, basePx), weight: st.bold ? 700 : st.bold === false ? 400 : weight, attrs };
}
/** `textItems` d'un type : un champ par texte de chaque élément d'une liste, montré dans la carte Textes.
    `list` = clé de la liste ; `keys` = clé du texte, ou [[clé, nom], …] pour plusieurs textes par élément (titre et texte…) */
export const itemTexts =
  (list = 'rows', keys = 'label', name = 'Libellé') =>
  (o) =>
    (o[list] || []).flatMap((it, i) =>
      (Array.isArray(keys) ? keys : [[keys, name]]).map(([k, n]) => ({ obj: it, k, label: `${t(n)} ${i + 1}` })),
    );
