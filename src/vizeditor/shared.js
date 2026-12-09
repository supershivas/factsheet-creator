/* Éditeur de dataviz — état gardé d'une ouverture à l'autre, constantes et petits outils communs
   à la barre (bar.js), au panneau (panel.js), à l'aperçu (preview.js) et à la barre d'un libellé (labelbar.js). */
import { h, ico } from '../render.js';
import { HAS_PREFIX } from '../textstyles.js';
import { t } from '../i18n.js';

/** État de module (gardé tant que la page reste ouverte) :
    `current` = racine de l'éditeur ouvert ; `shut` = cartes repliées ; `tab` = 'data' (Données) ou 'viz' (Visualisation) ;
    `accs` = accordéon par type de dataviz `{ cur, first }` (la dernière carte ouverte est gardée) ; `search` = recherche du panneau ;
    `clip` / `pasteMsg` = réglages copiés ; `availH` = place disponible simulée dans l'aperçu (mode « Remplir »). */
export const S = {
  current: null,
  shut: new Set(['dv-type']), // la carte du type est repliée à la première ouverture
  tab: 'data',
  accs: {},
  search: { q: '', focus: false },
  clip: null,
  pasteMsg: '',
  availH: 360,
};

/** Styles proposés dans la barre d'un libellé (clés de TYPE : corps et gras lus dans les réglages du texte du document) */
export const STYLE_PRESETS = [
  ['', 'Auto'],
  ['section', 'Titre de section'],
  ['subsection', 'Sous-section'],
  ['bodyBold', 'Texte gras'],
  ['body', 'Texte'],
  ['small', 'Texte petit'],
  ['caption', 'Légende'],
  ['source', 'Source'],
];
export const W_MIN = 40,
  W_MAX = 4000; // largeur libre de l'aperçu, en px CSS
export const fmtPx = (v) => String(Math.round(v * 1000) / 1000);
export const MARKUP = new RegExp('\\*\\*|~~|__|\\^\\^|,,|' + HAS_PREFIX.source); // texte déjà mis en forme : l'éditeur riche s'ouvre d'office
export const SERIES_COLORS = ['sky', 'yellow', 'blue', 'slate', 'grey'];

/** Petite fenêtre de choix de couleur à l'endroit du clic : pastilles de la palette du document ; « toute la série » (au lieu du seul élément) et « couleur de la série » (retire la surcharge) */
export function openColorPop(host, x, y, cur, options, { series, onPick, onReset }) {
  document.querySelectorAll('.cpop').forEach((n) => n.remove());
  let whole = false;
  const away = (e) => {
      if (!pop.contains(e.target)) close();
    },
    close = () => {
      pop.remove();
      document.removeEventListener('pointerdown', away, true);
    };
  const foot = series
    ? [
        h(
          'button',
          {
            type: 'button',
            class: 'cpop-act',
            onclick: (e) => {
              whole = !whole;
              e.currentTarget.classList.toggle('on', whole);
            },
          },
          ico('layers-subtract'),
          h('span', { textContent: t('Toute la colonne') }),
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'cpop-act',
            onclick: () => {
              close();
              onReset();
            },
          },
          ico('arrow-back-up'),
          h('span', { textContent: t('Couleur de la colonne') }),
        ),
      ]
    : [];
  const pop = h(
    'div',
    { class: 'cpop', role: 'listbox' },
    ...Object.entries(options).map(([k, l]) =>
      h(
        'button',
        {
          type: 'button',
          role: 'option',
          class: 'cpop-sw' + (k === cur ? ' on' : ''),
          title: l,
          'aria-label': l,
          onclick: () => {
            close();
            onPick(k, whole);
          },
        },
        h('i', { class: 'cs-dot', style: { background: `var(--c-${k})` } }),
      ),
    ),
    ...foot,
  );
  host.append(pop);
  const r = pop.getBoundingClientRect();
  Object.assign(pop.style, {
    left: Math.max(8, Math.min(window.innerWidth - r.width - 8, x + 8)) + 'px',
    top: Math.max(8, Math.min(window.innerHeight - r.height - 8, y + 8)) + 'px',
  });
  setTimeout(() => document.addEventListener('pointerdown', away, true), 0);
}

export const getPath = (o, p) => p.reduce((q, k) => (q == null ? q : q[k]), o);
export const setPath = (o, p, v) => {
  let q = o;
  p.slice(0, -1).forEach((k, i) => {
    if (q[k] == null) q[k] = /^\d+$/.test(p[i + 1]) && p[i] !== 'colors' ? [] : {};
    q = q[k];
  });
  q[p[p.length - 1]] = v;
};
export const delPath = (o, p) => {
  const q = getPath(o, p.slice(0, -1));
  if (q) delete q[p[p.length - 1]];
};
