/* Données hiérarchiques communes (sunburst, bulles, treemap) : colonnes Niveau 1 / 2 / 3 + valeur → arbre pour d3-hierarchy. */
import { hierarchy } from 'd3-hierarchy';
import { t } from '../i18n.js';
import { autoColor, SW } from './util.js';
import { styleOf, nodeKey } from './labelstyle.js';

export const HIER_DATA = {
  k: 'rows',
  min: 1,
  cols: [
    { k: 'l1', label: 'Niveau 1', t: 'text' },
    { k: 'l2', label: 'Niveau 2', t: 'text' },
    { k: 'l3', label: 'Niveau 3', t: 'text' },
    { k: 'value', label: 'Valeur', t: 'number', def: 10 },
    { k: 'color', label: 'Couleur (niveau 1)', t: 'color', auto: true, def: '' },
  ],
  item: () => ({ l1: '', l2: '', l3: '', value: 10, color: '' }),
};
export const hierRows = () =>
  [
    ['Europe', 'France', '', 67, ''],
    ['Europe', 'Germany', '', 83, ''],
    ['Europe', 'Italy', '', 59, ''],
    ['Asia', 'Japan', '', 125, ''],
    ['Asia', 'India', 'Urban', 480, ''],
    ['Asia', 'India', 'Rural', 920, ''],
    ['Africa', 'Nigeria', '', 223, ''],
    ['Africa', 'Egypt', '', 112, ''],
  ].map(([l1, l2, l3, value, color]) => ({ l1, l2, l3, value, color }));

/** { root (hierarchy sommée, sans nœud racine visible), tops: [{ name, color, value }] } ; `order` = `hierOrder` :
    `value` (défaut) = parts de la plus grande à la plus petite, `data` = ordre des lignes (1re apparition de chaque nom) */
export function buildHier(rows, order = 'value') {
  const top = { name: '', children: [] };
  for (const r of rows || []) {
    const path = [r.l1, r.l2, r.l3].map((x) => String(x || '').trim()).filter(Boolean),
      v = Math.max(0, +r.value || 0);
    if (!path.length || !v) continue;
    let node = top;
    path.forEach((name, i) => {
      let c = (node.children || (node.children = [])).find((x) => x.name === name);
      if (!c) {
        c = { name };
        node.children.push(c);
      }
      if (i === 0 && r.color && !c.color) c.color = r.color;
      node = c;
    });
    node.value = (node.value || 0) + v;
  }
  const root = hierarchy(top).sum((d) => d.value || 0);
  if (order !== 'data') root.sort((a, b) => b.value - a.value);
  const tops = (root.children || []).map((n, i) => {
    n.data.color = autoColor(n.data.color, i);
    return { name: n.data.name, color: n.data.color, value: n.value };
  });
  return { root, tops };
}
/** Clé d'un nœud (style posé dans l'aperçu, `opts.nodeSt`) : ses noms du niveau 1 au sien, séparés par « / » */
export const hierKey = (n) =>
  n
    .ancestors()
    .reverse()
    .slice(1)
    .map((a) => a.data.name)
    .join(' / ');
/** Chemin de la valeur d'une feuille dans les données (`rows.<k>.value`), pour la réécrire au clic ; `*` (style seulement) si
    plusieurs lignes portent le même chemin (leur somme est dessinée) ou si aucune ne le porte */
export function leafRow(rows, key) {
  const ks = [];
  (rows || []).forEach((r, k) => {
    if (
      [r.l1, r.l2, r.l3]
        .map((x) => String(x || '').trim())
        .filter(Boolean)
        .join(' / ') === key
    )
      ks.push(k);
  });
  return ks.length === 1 ? `rows.${ks[0]}.value` : '*';
}
/** Chemin de la couleur d'un nœud du niveau 1 : la 1re ligne de ce nom (celle qui donne la couleur une fois choisie) */
export const topColorPath = (rows, name) => {
  const k = (rows || []).findIndex((r) => String(r.l1 || '').trim() === name);
  return k < 0 ? null : `rows.${k}.color`;
};
/** Éléments de la légende (niveau 1) : nom stylé et cliquable, pastille cliquable dans l'éditeur */
export const topLegend = (o, tops, env) =>
  tops.map((x) => ({
    name: x.name,
    color: x.color,
    st: styleOf(o, { st: (o.nodeSt || {})[x.name] }),
    text: env && env.ui ? nodeKey(x.name) : null,
    cpath: env && env.ui ? topColorPath(o.rows, x.name) : null,
  }));
/** Renomme un nœud (clé « A / B ») dans les données : le niveau du nœud, sur les lignes de sa branche (barre de l'aperçu) */
export function renameHierNode(o, key, name) {
  const parts = String(key).split(' / '),
    d = parts.length,
    lk = ['l1', 'l2', 'l3'][d - 1];
  if (!lk) return;
  for (const r of o.rows || []) if (parts.every((p, i) => String(r['l' + (i + 1)] || '').trim() === p)) r[lk] = name;
}
export const topOf = (n) => (n.depth <= 1 ? n : n.ancestors().find((a) => a.depth === 1));
/** opacité du fond selon la profondeur (1 = couleur pleine) */
export const depthAlpha = (d) => [1, 1, 0.7, 0.45, 0.3][Math.min(d, 4)];

/* Apparence commune des types hiérarchiques (bulles, treemap, sunburst) : contour et intensité des teintes. Sans clé : l'aspect d'avant
   (trait de 0,5 pt, teintes de `depthAlpha`). */
const TONE_K = { light: 0.75, normal: 1, strong: 1.25 };
export { lineAttrs, LINE_FIELD } from './util.js'; // contour : partagé avec les barres et l'anneau
/** opacité de la teinte d'une forme, selon l'intensité choisie (jamais au-delà de 1) */
export const toneAlpha = (o, a) => Math.min(1, a * (TONE_K[o.fillTone] ?? 1));
export const TONE_FIELD = {
  k: 'fillTone',
  g: 'colors',
  t: 'select',
  label: 'Intensité des teintes',
  options: { light: 'Légère', normal: 'Normale', strong: 'Marquée' },
  def: 'normal',
};
