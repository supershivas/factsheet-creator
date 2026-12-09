/* Aide DOM commune : `h(tag, props, ...enfants)`. Module sans dépendance, chargé par la coque (js/shell.js, js/dialog.js) comme
   par les bundles (src/render.js la réexporte) : une seule écriture, pas de copie dans la coque.
   props : `class`, `style` (objet), `onclick`… (écouteurs), `dataset` (objet), sinon propriété du nœud ou, à défaut, attribut ;
   enfants : nœuds ou textes, tableaux aplatis, `null` / `false` ignorés. */
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k);
  return e;
}
