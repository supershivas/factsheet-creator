/* ---------- Grilles des dataviz, réglées pour tout un document ou tout un projet dataviz ----------
   Options générales d'une factsheet (carte « Grilles des dataviz », props/document.js) et accueil d'un projet dataviz (catégorie
   « Grilles », vizhome.js). Chaque dataviz garde ses propres valeurs de grille (écrites dans ses options, comme si on les avait
   réglées une à une) : choisir une valeur ici l'écrit **tout de suite dans toutes les dataviz à grille** (barres, barres horizontales,
   courbes, nuage de points), et la garde dans `store` (`doc.vizGrid` / `project.vizGrid`) pour les nouvelles dataviz. Une dataviz
   peut ensuite être réglée à part ; le menu montre « Mixte » quand les dataviz diffèrent.
   store = { grid: true|false, gridStyle, gridTone, gridCount, color } (clé absente = pas de choix ; `color` '' = couleur du texte). */
import { VIZ_TYPES } from './viz/index.js';

const STYLES = ['solid', 'dashed', 'dotted'],
  TONES = ['light', 'normal', 'strong'],
  COUNTS = ['0', '3', '5', '10'];
const key = (v) => typeof v === 'string' && (v === '' || /^[a-z][\w-]*$/.test(v));

/** réglages de grille lus dans un fichier (ou absents) → valides */
export function gridOf(g) {
  const o = g && typeof g === 'object' ? g : {},
    out = {};
  if (typeof o.grid === 'boolean') out.grid = o.grid;
  if (STYLES.includes(o.gridStyle)) out.gridStyle = o.gridStyle;
  if (TONES.includes(o.gridTone)) out.gridTone = o.gridTone;
  if (COUNTS.includes(String(o.gridCount))) out.gridCount = String(o.gridCount);
  if (key(o.color)) out.color = o.color;
  return out;
}

/** champs de grille que le type de la dataviz possède (vide = type sans grille) */
const fieldsOf = (viz) => {
  const ty = viz && VIZ_TYPES[viz.kind];
  return new Map(((ty && ty.fields) || []).filter((f) => f.k).map((f) => [f.k, f]));
};
export const hasGrid = (viz) => fieldsOf(viz).has('grid');

/** valeur de grille d'une dataviz, dans le vocabulaire de `store` */
function valueOf(viz, k) {
  const o = viz.opts || {},
    F = fieldsOf(viz);
  if (k === 'grid') {
    const g = o.grid ?? F.get('grid').def;
    return typeof g === 'string' ? g !== 'none' : !!g;
  }
  if (k === 'color') return ((o.lines || {}).grid || {}).color || '';
  if (!F.has(k)) return undefined;
  const v = o[k] ?? F.get(k).def;
  return v == null ? v : String(v);
}

/** écrit les réglages `patch` dans une dataviz à grille ; rend false pour un type sans grille */
export function applyGrid(viz, patch) {
  const F = fieldsOf(viz);
  if (!F.has('grid')) return false;
  const o = (viz.opts ||= {});
  if ('grid' in patch) {
    if (F.get('grid').t === 'select') o.grid = patch.grid ? (o.grid && o.grid !== 'none' ? o.grid : 'both') : 'none';
    // nuage de points : horizontale, verticale ou les deux
    else o.grid = !!patch.grid;
  }
  for (const k of ['gridStyle', 'gridTone', 'gridCount']) if (k in patch && F.has(k)) o[k] = patch[k];
  if ('color' in patch) {
    const lines = { ...(o.lines || {}) };
    if (patch.color) lines.grid = { color: patch.color };
    else delete lines.grid;
    o.lines = lines;
  }
  return true;
}

/** valeurs communes à toutes les dataviz à grille : { clé: valeur, ou null si elles diffèrent } ; `n` = nombre de dataviz à grille */
export function commonGrid(vizs, store) {
  const list = vizs.filter(hasGrid),
    out = { n: list.length };
  for (const k of ['grid', 'gridStyle', 'gridTone', 'gridCount', 'color']) {
    const vals = [...new Set(list.map((v) => valueOf(v, k)).filter((v) => v !== undefined))];
    out[k] = vals.length === 1 ? vals[0] : vals.length ? null : (store || {})[k];
  }
  return out;
}

/** texte de l'aide générale de la carte (« ? » de la phrase d'introduction, avec l'animation `all` de griddemo.js) */
export const GRID_INTRO =
  'Les grilles sont les lignes fines derrière les barres, barres horizontales, courbes et nuages de points. Un choix ici s’écrit tout de suite dans toutes ces dataviz, et vaut pour les nouvelles ; chacune reste réglable à part dans son éditeur (« Mixte » = elles diffèrent).';

/** contrôles de la carte : [{ k, label, help, node }] ; `set(patch)` écrit dans toutes les dataviz et dans `store`, puis prévient `done` */
export function gridControls({ h, t, vizs, store, done, palOpts, colorPick }) {
  const cur = commonGrid(vizs(), store);
  const set = (patch) => {
    vizs().forEach((v) => applyGrid(v, patch));
    Object.assign(store, patch);
    done();
  };
  const MIXED = '__mixed';
  const sel = (k, opts, toVal = (v) => v) => {
    const v = cur[k],
      s = h(
        'select',
        {
          class: 'vg-sel',
          'data-grid': k,
          onchange: (e) => e.target.value !== MIXED && set({ [k]: toVal(e.target.value) }),
        },
        v === null || v === undefined ? h('option', { value: MIXED, textContent: t(v === null ? 'Mixte' : 'Selon chaque dataviz') }) : null,
        ...Object.entries(opts).map(([val, l]) => h('option', { value: val, textContent: t(l) })),
      );
    s.value = v === null || v === undefined ? MIXED : String(v);
    return s;
  };
  return [
    {
      k: 'grid',
      label: 'Grille',
      help: 'Lignes fines derrière les barres et les courbes, qui aident à lire les valeurs. Affichée ou masquée dans toutes les dataviz à grille.',
      node: sel('grid', { true: 'Affichée', false: 'Masquée' }, (v) => v === 'true'),
    },
    {
      k: 'gridStyle',
      label: 'Style des lignes',
      help: 'Trait plein, tirets ou pointillé pour les lignes de la grille.',
      node: sel('gridStyle', { solid: 'Plein', dashed: 'Tirets', dotted: 'Pointillé' }),
    },
    {
      k: 'gridTone',
      label: 'Intensité',
      help: 'Plus ou moins visible : la grille reste derrière les données, en teinte de l’encre du texte.',
      node: sel('gridTone', { light: 'Discrète', normal: 'Normale', strong: 'Marquée' }),
    },
    {
      k: 'gridCount',
      label: 'Nombre de lignes de la grille',
      help: 'Nombre approximatif de lignes : elles tombent toujours sur des nombres ronds. Auto choisit selon la hauteur.',
      node: sel('gridCount', { 0: 'Auto', 3: '3', 5: '5', 10: '10' }),
    },
    {
      k: 'color',
      label: 'Couleur de la grille',
      help: 'Couleur des lignes : celle du texte par défaut, ou une couleur du document.',
      node: colorPick(cur.color === null ? null : cur.color || '', (c) => set({ color: c || '' }), palOpts),
    },
  ];
}

/** choix de la couleur de la grille : couleurs du document, vide = couleur du texte ; `null` = les dataviz diffèrent (« Mixte ») */
export function gridColorPick({ h, t, richSelect }) {
  return (cur, onPick, palOpts) =>
    richSelect({
      value: cur === null ? '__mixed' : cur,
      options: { ...(cur === null ? { __mixed: t('Mixte') } : {}), '': t('Couleur du texte'), ...palOpts },
      text: true,
      lead: (k) =>
        h('i', {
          class: 'cs-dot' + (k && k !== '__mixed' ? '' : ' auto'),
          style: k && k !== '__mixed' ? { background: `var(--c-${k})` } : {},
        }),
      onChange: (k) => k !== '__mixed' && onPick(k),
    });
}
