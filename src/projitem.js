/* Éléments d'un projet dataviz : une dataviz `{ id, name, width, viz }` ou un tableau `{ id, name, width, type: 'table', table }`.
   Un seul endroit pour ce qui diffère entre les deux (icône, rendu, classe de la colonne, mise en place des traits du tableau),
   utilisé par la colonne de gauche et l'ouverture (vizsolo.js), l'accueil du projet (vizhome.js), l'écran d'accueil (editor/home.js)
   et l'export (vizexport.js). Une dataviz n'a pas de `type` (projets d'avant les tableaux). */
import { VIZ_TYPES, renderVizFull } from './viz/index.js';
import { renderTable, layoutTable } from './table/render.js';

export const isTableItem = (it) => !!it && it.type === 'table';
/** dataviz des éléments (les tableaux n'ont ni grille ni réglages de dataviz) */
export const vizItems = (items) => items.filter((it) => !isTableItem(it) && it.viz);
/** icône Tabler de l'élément */
export const itemIcon = (it) => (isTableItem(it) ? 'table' : (VIZ_TYPES[it.viz && it.viz.kind] || {}).icon || 'chart-bar');
/** type de texte de l'élément (`textSetFor`, `rc.forType`) */
export const itemTextType = (it) => (isTableItem(it) ? 'table' : 'viz');
/** classe de la colonne qui l'accueille (styles de doc.css) */
export const itemColClass = (it) => (isTableItem(it) ? 'col col-table' : 'col col-viz');
/** rendu à la largeur `w` → { node } ; `env` comme pour une colonne de factsheet */
export function renderItem(it, w, env) {
  if (isTableItem(it)) return { node: renderTable(it.table, env) };
  return renderVizFull(it.viz, w, env);
}
/** une fois le rendu dans la page : cale les traits des tableaux sur leur mise en page réelle (sans effet pour une dataviz) */
export function layoutItems(root) {
  if (!root) return;
  if (root.classList && root.classList.contains('tbl')) layoutTable(root);
  root.querySelectorAll && root.querySelectorAll('.tbl').forEach(layoutTable);
}
