/* Index unique de l'aide qu'on interroge (recherche rapide Cmd/Ctrl + K et centre d'aide, editor/helpsearch.js).
   Construit une fois au lancement, jamais recopié : tout est lu à la source.
   - Actions : les menus de l'en-tête (`window.FS_UI.menus`, editor/menus.js), sous-menus compris ; un menu réservé au document
     (`docOnly`) expose sa liste complète par `items.all`. Un sous-menu dont la liste se lit à l'ouverture (récents) est une seule entrée.
   - Réglages : chaque entrée de HELP (champ avec « ? ») et de CARD_HELP (carte), src/help.js.
   - Raccourcis : editor/shortcut-list.js. Guides : src/helpguides.js.
   Les entrées gardent leurs textes français (clés du dictionnaire) : la recherche se fait dans la langue affichée (`t`), avec un
   cache refait au changement de langue. Recherche insensible aux accents et à la casse, tolérante aux petites fautes (distance
   d'édition), avec quelques synonymes (SYNONYMS). Sans dépendance. */
import { HELP, CARD_HELP } from './help.js';
import { SHORTCUTS } from './editor/shortcut-list.js';
import { GUIDES, THEMES } from './helpguides.js';
import { t, getLang } from './i18n.js';

/** Texte comparable : sans accents, en minuscules, ponctuation remplacée par des espaces */
export const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/* Synonymes : un mot cherché (forme normalisée, français ou anglais) cherche aussi ces mots. Peu nombreux, choisis pour les mots
   d'un nouvel utilisateur qui ne sont pas ceux de l'interface. */
const SYN_GROUPS = [
  [
    ['imprimeur', 'imprimerie', 'imprimer', 'printer', 'print', 'printing', 'offset'],
    ['pdf', 'cmjn', 'cmyk', 'impression', 'fogra39'],
  ],
  [
    ['supprimer', 'effacer', 'poubelle', 'delete', 'remove', 'erase', 'bin'],
    ['corbeille', 'trash', 'supprimer', 'delete'],
  ],
  [['graphique', 'graphiques', 'graph', 'chart', 'charts', 'diagramme', 'camembert', 'histogramme', 'courbe', 'plot', 'pie'], ['dataviz']],
  [
    ['sauvegarde', 'sauvegarder', 'backup', 'save'],
    ['enregistrer', 'sauvegarde', 'exporter', 'save', 'backup', 'export'],
  ],
  [
    ['restaurer', 'recuperer', 'restore', 'recover', 'undelete'],
    ['importer', 'restaurer', 'corbeille', 'import', 'restore', 'trash'],
  ],
  [
    ['police', 'font', 'fonte', 'corps'],
    ['texte', 'text', 'taille', 'size'],
  ],
  [['photo', 'picture', 'illustration', 'jpg', 'png'], ['image']],
  [
    ['excel', 'sheets', 'tableur', 'spreadsheet', 'csv'],
    ['donnees', 'data', 'coller', 'paste', 'tableau', 'table'],
  ],
  [
    ['marge', 'marges', 'margin', 'margins', 'blanc', 'whitespace'],
    ['espacement', 'spacing', 'espaces'],
  ],
  [
    ['bordure', 'border', 'trait'],
    ['contour', 'stroke', 'filet'],
  ],
  [
    ['raccourci', 'clavier', 'shortcut', 'keyboard', 'touche'],
    ['raccourcis', 'shortcuts'],
  ],
  [
    ['deborde', 'debordement', 'overflow', 'depasse', 'tenir'],
    ['ajuster', 'fit', 'reduire', 'shrink'],
  ],
  [
    ['partager', 'envoyer', 'share', 'send', 'mail', 'email'],
    ['telecharger', 'download', 'json', 'ecran', 'screen'],
  ],
  [
    ['annuler', 'undo', 'revenir', 'retour'],
    ['annuler', 'undo', 'historique', 'history'],
  ],
  [
    ['couleur', 'colour', 'color', 'teinte'],
    ['couleurs', 'colours', 'colors', 'palette'],
  ],
  [['logo', 'bandeau', 'banner'], ['header']],
];
const SYNONYMS = new Map();
for (const [words, more] of SYN_GROUPS) for (const w of words) SYNONYMS.set(w, [...new Set([...(SYNONYMS.get(w) || []), ...more])]);

/* Mots vides : ignorés quand la requête contient autre chose */
const STOP = new Set(
  'le la les l de des du d un une et a au aux en pour par sur dans mon ma mes comment faire je j est the an of to how do i my in on for with what is'.split(
    ' ',
  ),
);

/** Distance d'édition (Damerau restreinte) avec arrêt dès que `max` est dépassé */
export function editDistance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null,
    prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}
/* fautes admises selon la longueur du mot cherché */
const allowed = (n) => (n >= 8 ? 2 : n >= 4 ? 1 : 0);

/** Proximité d'un mot cherché avec une liste de mots (0 à 1) */
function closeness(q, words) {
  let best = 0;
  const tol = allowed(q.length);
  for (const w of words) {
    if (w === q) return 1;
    if (q.length >= 2 && w.startsWith(q)) best = Math.max(best, 0.85);
    else if (q.length >= 3 && w.includes(q)) best = Math.max(best, 0.6);
    else if (tol && best < 0.7) {
      /* faute de frappe sur le mot entier, ou sur son début (mot en cours de frappe) */
      if (editDistance(q, w, tol) <= tol || (w.length > q.length && editDistance(q, w.slice(0, q.length), tol) <= tol)) best = 0.7;
    }
  }
  return best;
}

/* ---------- Construction ---------- */

/** Liste complète d'un menu ou d'un sous-menu (liste, fonction, ou `docOnly` qui expose `all`) ; null si elle se lit à l'ouverture */
export function menuList(items) {
  if (!items) return [];
  if (typeof items === 'function') {
    if (items.all) return menuList(items.all);
    const out = items();
    return out && typeof out.then === 'function' ? null : out || [];
  }
  return items;
}

function menuEntries(menus) {
  const out = [];
  const walk = (items, path) => {
    let list;
    try {
      list = menuList(items);
    } catch (e) {
      list = []; // liste illisible à ce moment : rien à indexer
    }
    for (const it of list || []) {
      if (!it || it === '-' || it.heading || !it.label) continue;
      const p = [...path, it.label];
      if (it.items) {
        let sub = null;
        try {
          sub = menuList(it.items);
        } catch (e) {
          sub = null; // voulu : un sous-menu illisible reste une seule entrée
        }
        if (sub) walk(sub, p);
        else
          out.push({ id: 'menu:' + p.join('/'), type: 'action', label: it.label, path: p.slice(0, -1), icon: it.icon, menu: p, dyn: true });
        continue;
      }
      out.push({ id: 'menu:' + p.join('/'), type: 'action', label: it.label, path: p.slice(0, -1), icon: it.icon, menu: p });
    }
  };
  for (const def of menus || []) walk(def.items, [def.label]);
  return out;
}

/** Toutes les entrées : actions, réglages, guides, raccourcis (`menus` : `window.FS_UI.menus`) */
export function buildEntries(menus) {
  const out = [
    ...menuEntries(menus),
    ...Object.entries(HELP).map(([k, text]) => ({ id: 'help:' + k, type: 'setting', label: k, text, key: k })),
    ...Object.entries(CARD_HELP).map(([k, text]) => ({ id: 'card:' + k, type: 'setting', label: k, text, key: k, card: true })),
    ...GUIDES.map((g) => ({
      id: 'guide:' + g.id,
      type: 'guide',
      label: g.title,
      text: [g.summary, ...g.steps], // traduits un à un (chaque phrase est une clé du dictionnaire)
      path: [THEMES[g.theme].label],
      icon: THEMES[g.theme].icon,
      guide: g.id,
    })),
    ...SHORTCUTS.flatMap((grp) =>
      grp.items.map((it) => ({
        id: 'key:' + grp.title + '/' + it.label,
        type: 'shortcut',
        label: it.label,
        path: [grp.title],
        keys: it.keys,
      })),
    ),
  ];
  /* une seule entrée par identifiant (un même libellé à deux places reste deux entrées : leur chemin diffère) */
  const seen = new Set();
  return out.filter((e) => !seen.has(e.id) && seen.add(e.id));
}

/* ---------- Recherche ---------- */

export const TYPE_ORDER = ['action', 'setting', 'guide', 'shortcut'];

export function createIndex(getMenus) {
  const entries = buildEntries(getMenus());
  let cache = { lang: null, rows: [] };
  /* mots de chaque entrée dans la langue affichée : libellé, puis le reste (texte, chemin, touches) */
  const rows = () => {
    if (cache.lang === getLang()) return cache.rows;
    cache = {
      lang: getLang(),
      rows: entries.map((e) => {
        const label = norm(t(e.label));
        const text = [].concat(e.text || []).map((x) => t(x));
        const body = norm([...text, ...(e.path || []).map((p) => t(p)), ...(e.keys || [])].join(' '));
        return { e, label, lw: label.split(' ').filter(Boolean), bw: body.split(' ').filter(Boolean) };
      }),
    };
    return cache.rows;
  };

  /** Entrées qui correspondent à `query`, les meilleures d'abord : [{ e, score }] */
  function search(query, { limit = 60 } = {}) {
    let words = norm(query).split(' ').filter(Boolean);
    if (!words.length) return [];
    const kept = words.filter((w) => !STOP.has(w));
    if (kept.length) words = kept;
    const whole = words.join(' ');
    const res = [];
    for (const r of rows()) {
      let score = 0;
      for (const w of words) {
        const alts = [[w, 1], ...(SYNONYMS.get(w) || []).map((s) => [s, 0.75])];
        let best = 0;
        for (const [a, wt] of alts) best = Math.max(best, wt * Math.max(10 * closeness(a, r.lw), 4 * closeness(a, r.bw)));
        if (!best) {
          score = 0;
          break;
        }
        score += best;
      }
      if (!score) continue;
      if (r.label.startsWith(whole)) score += 6;
      else if (r.label.includes(whole)) score += 3;
      score -= r.lw.length * 0.05; // à égalité, le libellé le plus court
      res.push({ e: r.e, score });
    }
    return res.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  return { entries, search, byId: (id) => entries.find((e) => e.id === id) };
}
