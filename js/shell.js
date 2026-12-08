/* Coque commune : en-tête, réglages (version, changelog, export JSON), mise à jour automatique, toast.
   Chargé en module par chaque page. `sub` est le nom de la rubrique affiché après « Factsheet creator » (Atelier). */
import { startUpdateCheck, loadVersion, loadChangelog, downloadJSON } from './app-update.js';
import { alertModal } from './dialog.js';

const ROOT = new URL('../', import.meta.url);
const VERSION_URL = new URL('version.json', ROOT).href;
const CHANGELOG_URL = new URL('CHANGELOG.md', ROOT).href;
const DATA_PREFIXES = ['factsheet-creator'];

const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...kids.filter(Boolean));
  return e;
};
const icon = name => el('i', { className: 'ti ti-' + name });

export function toast(text) {
  const t = el('div', { className: 'toast', role: 'status', textContent: text });
  document.body.append(t);
  setTimeout(() => t.remove(), 4000);
}

/* Données de la page hors localStorage (ex. onglets du Factsheet creator, dans IndexedDB) : async () => ({ clé: valeur }) */
let exportExtra = null;

async function exportData(version) {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!DATA_PREFIXES.some(p => k.startsWith(p))) continue;
    try { data[k] = JSON.parse(localStorage.getItem(k)); } catch { data[k] = localStorage.getItem(k); }
  }
  if (exportExtra) {
    try { Object.assign(data, await exportExtra()); } catch { /* export partiel plutôt que rien */ }
  }
  downloadJSON({ app: 'factsheet-creator', schemaVersion: EXPORT_SCHEMA, version, exportedAt: new Date().toISOString(), data }, 'factsheet-creator-export.json');
}

/* Import d'un export des réglages : la coque lit le fichier et refuse celui d'une autre app ; la page fusionne `data`
   (importData fourni par la page : async (data) => void, elle affiche elle-même son résumé). */
let importExtra = null;
const EXPORT_SCHEMA = 1;

function pickJsonFile() {
  /* une fenêtre de choix annulée laisse la promesse en attente, sans effet */
  return new Promise(res => {
    const inp = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
    inp.addEventListener('change', () => { res(inp.files[0] || null); inp.remove(); });
    inp.addEventListener('cancel', () => inp.remove());
    document.body.append(inp);
    inp.click();
  });
}

async function importData(dlg) {
  dlg.close(); // la réponse (résumé ou refus) s'affiche sur la page
  const file = await pickJsonFile();
  if (!file) return;
  let j = null;
  try { j = JSON.parse(await file.text()); } catch { /* pas du JSON */ }
  if (!j || j.app !== 'factsheet-creator' || !j.data || typeof j.data !== 'object') {
    await alertModal('Ce fichier n’est pas un export de Factsheet creator : rien n’a été importé.');
    return;
  }
  if (+j.schemaVersion > EXPORT_SCHEMA) {
    await alertModal('Cet export vient d’une version plus récente de l’app : rechargez la page, puis réessayez.');
    return;
  }
  await importExtra(j.data);
}

/* Sections ajoutées par la page dans les réglages (ex. la langue) : [{ title, node, onOpen? }] ; `onOpen` est appelé à chaque
   ouverture des réglages (ex. espace de stockage utilisé) */
let settingsExtra = [];

async function buildSettings() {
  const version = await loadVersion(VERSION_URL);
  const entries = await loadChangelog(CHANGELOG_URL);
  const dlg = el('dialog', { className: 'settings', ariaLabel: 'Réglages' });
  const close = el('button', { type: 'button', className: 'icon-btn', ariaLabel: 'Fermer', onclick: () => dlg.close() }, icon('x'));
  const log = el('ul', { className: 'changelog' }, ...entries.map(e =>
    el('li', {}, el('b', { textContent: 'v' + e.version }), el('small', { textContent: e.date }),
      el('ul', {}, ...e.changes.map(c => el('li', { textContent: c }))))));
  const exp = el('button', { type: 'button', className: 'btn', onclick: () => exportData(version) }, icon('download'), 'Exporter mes données (JSON)');
  dlg.append(
    el('div', { className: 'panel-head' }, el('h2', { textContent: 'Réglages' }), close),
    el('div', { className: 'settings-body' },
      ...settingsExtra.map(x => el('section', {}, el('h3', { textContent: x.title }), x.node)),
      el('section', {}, el('h3', { textContent: 'Atelier' }), el('a', { className: 'btn', href: new URL('atelier.html', ROOT).href }, icon('brush'), 'Atelier')),
      el('section', {}, el('h3', { textContent: 'Labo' }), el('a', { className: 'btn', href: new URL('labo.html', ROOT).href }, icon('flask'), 'Labo')),
      el('section', {}, el('h3', { textContent: 'Version' }), el('div', { className: 'version-line', textContent: version ? 'v' + version : '—' })),
      el('section', {}, el('h3', { textContent: 'Dernières versions' }), log),
      el('section', {}, el('h3', { textContent: 'Données' }), el('div', { className: 'settings-data' }, exp, importExtra
        ? el('button', { type: 'button', className: 'btn', onclick: () => importData(dlg) }, icon('upload'), 'Importer mes données (JSON)')
        : null))));
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg);
  return dlg;
}

/* Menus déroulants de l'en-tête : [{ label, items: (liste, ou fonction qui la renvoie à chaque ouverture) [entrée | { heading } | '-'] }]
   entrée = { label, icon?, hint?, href?, run?, checked?(), disabled?() } ou sous-menu { label, icon?, items } (`items` : liste, ou
   fonction appelée à l'ouverture du sous-menu, qui peut renvoyer une promesse). Sous-menu : survol, clic ou flèche droite. */
function buildMenus(menus) {
  const nav = el('nav', { className: 'app-menus', ariaLabel: 'Menu' });
  const pops = [];
  const closeAll = () => pops.forEach(({ btn, pop }) => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); });
  const open = m => { closeAll(); m.fill(); m.pop.hidden = false; m.btn.setAttribute('aria-expanded', 'true'); };
  const closeSubs = pop => pop.querySelectorAll(':scope > .menu-subwrap').forEach(w => w._close());
  const render = (pop, items) => pop.replaceChildren(...items.map(it => {
    if (it === '-') return el('div', { className: 'menu-sep', role: 'separator' });
    if (it.heading) return el('div', { className: 'menu-head', textContent: it.heading });
    if (it.items) return subMenu(pop, it);
    const mark = it.checked ? el('i', { className: 'ti ti-check' + (it.checked() ? '' : ' off') }) : it.icon ? icon(it.icon) : el('i', { className: 'ti' });
    const off = !!(it.disabled && it.disabled());
    const item = el(it.href ? 'a' : 'button', { className: 'menu-item', role: it.checked ? 'menuitemradio' : 'menuitem', ariaChecked: it.checked ? String(it.checked()) : null, disabled: off,
      ...(it.href ? { href: it.href } : { type: 'button' }), onclick: () => { closeAll(); if (it.run) it.run(); } }, mark, el('span', { textContent: it.label }), it.hint ? el('small', { className: 'menu-hint', textContent: it.hint }) : null);
    item.addEventListener('pointerenter', () => closeSubs(pop));
    return item;
  }));
  /* sous-menu : liste lue à chaque ouverture, placée à droite de l'entrée (à gauche si l'écran manque de place) */
  function subMenu(parent, it) {
    const btn = el('button', { type: 'button', className: 'menu-item menu-sub', role: 'menuitem', ariaHasPopup: 'menu', ariaExpanded: 'false' },
      it.icon ? icon(it.icon) : el('i', { className: 'ti' }), el('span', { textContent: it.label }), el('i', { className: 'ti ti-chevron-right menu-chev' }));
    const pop = el('div', { className: 'menu-pop menu-subpop', role: 'menu', hidden: true });
    const wrap = el('div', { className: 'menu-subwrap' }, btn, pop);
    let seq = 0;
    wrap._close = () => { seq++; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    const show = async (focus = false) => {
      if (!pop.hidden) return;
      closeSubs(parent);
      const n = ++seq;
      pop.classList.remove('left');
      render(pop, [{ label: '…', disabled: () => true }]);
      pop.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      let items = [];
      try { items = await (typeof it.items === 'function' ? it.items() : it.items); } catch { /* liste vide */ }
      if (n !== seq || pop.hidden) return; // refermé entre-temps
      render(pop, items);
      if (pop.getBoundingClientRect().right > innerWidth - 8) pop.classList.add('left');
      if (focus) pop.querySelector('.menu-item:not(:disabled)')?.focus();
    };
    btn.addEventListener('click', () => show()); // déjà ouvert par le survol : le clic le laisse ouvert
    wrap.addEventListener('pointerenter', () => show());
    btn.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); show(true); } });
    pop.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); wrap._close(); btn.focus(); } });
    return wrap;
  }
  for (const def of menus) {
    const btn = el('button', { type: 'button', className: 'menu-btn', textContent: def.label, ariaHasPopup: 'menu', ariaExpanded: 'false' });
    const pop = el('div', { className: 'menu-pop', role: 'menu', hidden: true });
    const m = { btn, pop, fill: () => render(pop, typeof def.items === 'function' ? def.items() : def.items) };
    pops.push(m);
    btn.addEventListener('click', () => (pop.hidden ? open(m) : closeAll()));
    btn.addEventListener('pointerenter', () => { if (pops.some(x => !x.pop.hidden) && pop.hidden) open(m); });
    nav.append(el('div', { className: 'menu' }, btn, pop));
  }
  document.addEventListener('pointerdown', e => { if (!nav.contains(e.target)) closeAll(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
  return nav;
}

export function initShell({ sub = '', homeUrl = new URL('./', ROOT).href, menus = [], center = null, settingsExtra: extra = [], exportData: extraData = null, importData: importFn = null } = {}) {
  settingsExtra = extra;
  exportExtra = extraData;
  importExtra = importFn;
  const host = document.getElementById('app-header');
  const name = el('a', { className: 'app-name', href: homeUrl, textContent: 'Factsheet creator' });
  let dlgPromise;
  const gear = el('button', { type: 'button', className: 'icon-btn', ariaLabel: 'Réglages', title: 'Réglages',
    onclick: async () => {
      dlgPromise ||= buildSettings();
      (await dlgPromise).showModal();
      settingsExtra.forEach(x => { try { x.onOpen?.(); } catch { /* section non mise à jour */ } });
    } }, icon('settings'));
  // Le nom ramène à l'accueil et referme les modales ouvertes.
  name.addEventListener('click', () => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  host.className = 'app-header' + (center ? ' has-center' : '');
  host.append(el('div', { className: 'app-left' }, name, sub ? el('span', { className: 'app-sub', textContent: sub }) : null, menus.length ? buildMenus(menus) : null), ...(center ? [center] : []), el('div', { className: 'app-right' }, gear));

  // App uniquement bureau : bandeau refermable sur téléphone.
  let hidden = false;
  try { hidden = sessionStorage.getItem('desktop-banner') === '1'; } catch { /* sans stockage, le bandeau revient */ }
  if (!hidden) {
    const banner = el('div', { className: 'desktop-banner show', role: 'note' },
      el('span', { textContent: 'Cette app est prévue pour un écran d’ordinateur' }),
      el('button', { type: 'button', className: 'icon-btn', ariaLabel: 'Fermer le bandeau', style: 'font-size:18px', onclick: () => {
        banner.remove();
        try { sessionStorage.setItem('desktop-banner', '1'); } catch { /* ignoré */ }
      } }, icon('x')));
    host.after(banner);
  }

  startUpdateCheck({ versionUrl: VERSION_URL, onUpdated: v => toast(`Mis à jour en v${v}`) });
}
