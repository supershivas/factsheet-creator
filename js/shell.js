/* Coque commune : en-tête, réglages (version, changelog, export JSON), mise à jour automatique, toast.
   Chargé en module par chaque page. `sub` est le nom de la rubrique affiché après « Factsheet creator » (Atelier). */
import { startUpdateCheck, isBusyDefault, loadVersion, loadChangelog, downloadJSON } from './app-update.js';
import { alertModal } from './dialog.js';
import { ERR_KEY, installErrorLog, readErrors, clearErrors, quiet } from './errlog.js';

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
const icon = (name) => el('i', { className: 'ti ti-' + name });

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
    if (!DATA_PREFIXES.some((p) => k.startsWith(p)) || k === ERR_KEY) continue; // le journal d'erreurs reste dans ce navigateur
    try {
      data[k] = JSON.parse(localStorage.getItem(k));
    } catch {
      data[k] = localStorage.getItem(k);
    }
  }
  if (exportExtra) {
    try {
      Object.assign(data, await exportExtra());
    } catch (e) {
      quiet(e, 'shell:export'); /* export partiel plutôt que rien */
    }
  }
  downloadJSON(
    { app: 'factsheet-creator', schemaVersion: EXPORT_SCHEMA, version, exportedAt: new Date().toISOString(), data },
    'factsheet-creator-export.json',
  );
  /* la page note la date du dernier export (rappel de l'accueil) : la coque ne garde rien elle-même */
  window.dispatchEvent(new CustomEvent('fs-exported'));
}

/* Import d'un export des réglages : la coque lit le fichier et refuse celui d'une autre app ; la page fusionne `data`
   (importData fourni par la page : async (data) => void, elle affiche elle-même son résumé). */
let importExtra = null;
const EXPORT_SCHEMA = 1;

function pickJsonFile() {
  /* une fenêtre de choix annulée laisse la promesse en attente, sans effet */
  return new Promise((res) => {
    const inp = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
    inp.addEventListener('change', () => {
      res(inp.files[0] || null);
      inp.remove();
    });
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
  try {
    j = JSON.parse(await file.text());
  } catch {
    /* pas du JSON */
  }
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

/* Section « Diagnostic » : les 20 dernières erreurs gardées par js/errlog.js, à copier dans un signalement */
function buildDiagnostic() {
  const list = el('ul', { className: 'settings-diag-list' });
  const info = el('p', {});
  const copy = el(
    'button',
    {
      type: 'button',
      className: 'btn',
      onclick: async () => {
        const txt = readErrors()
          .map(
            (e) =>
              `${e.at} [${e.kind}] ${e.page}${e.where ? ' ' + e.where : ''}${e.n > 1 ? ` ×${e.n}` : ''}\n${e.msg}${e.stack ? '\n' + e.stack : ''}`,
          )
          .join('\n\n');
        try {
          await navigator.clipboard.writeText(
            `Factsheet creator ${document.querySelector('.version-line')?.textContent || ''}\n${navigator.userAgent}\n\n${txt}`,
          );
          toast('Journal copié');
        } catch {
          toast('Copie impossible : sélectionnez le texte à la main');
        }
      },
    },
    icon('copy'),
    'Copier le journal',
  );
  const clear = el(
    'button',
    {
      type: 'button',
      className: 'btn',
      onclick: () => {
        clearErrors();
        refresh();
      },
    },
    icon('trash'),
    'Effacer',
  );
  function refresh() {
    const errs = readErrors().reverse();
    info.textContent = errs.length
      ? 'Les 20 dernières erreurs rencontrées, gardées dans ce navigateur uniquement.'
      : 'Aucune erreur enregistrée.';
    list.replaceChildren(
      ...errs.map((e) =>
        el(
          'li',
          {},
          el('small', {
            textContent: `${e.at.replace('T', ' ').slice(0, 19)} · ${e.kind} · ${e.page}${e.where ? ' · ' + e.where : ''}${e.n > 1 ? ` · ×${e.n}` : ''}`,
          }),
          e.msg,
        ),
      ),
    );
    list.hidden = copy.hidden = clear.hidden = !errs.length;
  }
  refresh();
  return { node: el('div', { className: 'settings-diag' }, info, list, el('div', { className: 'settings-data' }, copy, clear)), refresh };
}
let diag = null;

async function buildSettings() {
  const version = await loadVersion(VERSION_URL);
  const entries = await loadChangelog(CHANGELOG_URL);
  const dlg = el('dialog', { className: 'settings', ariaLabel: 'Réglages' });
  const close = el('button', { type: 'button', className: 'icon-btn', ariaLabel: 'Fermer', onclick: () => dlg.close() }, icon('x'));
  diag = buildDiagnostic();
  const log = el(
    'ul',
    { className: 'changelog' },
    ...entries.map((e) =>
      el(
        'li',
        {},
        el('b', { textContent: 'v' + e.version }),
        el('small', { textContent: e.date }),
        el('ul', {}, ...e.changes.map((c) => el('li', { textContent: c }))),
      ),
    ),
  );
  const exp = el(
    'button',
    { type: 'button', className: 'btn', onclick: () => exportData(version) },
    icon('download'),
    'Exporter mes données (JSON)',
  );
  dlg.append(
    el('div', { className: 'panel-head' }, el('h2', { textContent: 'Réglages' }), close),
    el(
      'div',
      { className: 'settings-body' },
      ...settingsExtra.map((x) => el('section', {}, el('h3', { textContent: x.title }), x.node)),
      el(
        'section',
        {},
        el('h3', { textContent: 'Atelier' }),
        el('a', { className: 'btn', href: new URL('atelier.html', ROOT).href }, icon('brush'), 'Atelier'),
      ),
      el(
        'section',
        {},
        el('h3', { textContent: 'Labo' }),
        el('a', { className: 'btn', href: new URL('labo.html', ROOT).href }, icon('flask'), 'Labo'),
      ),
      el('section', {}, el('h3', { textContent: 'Diagnostic' }), diag.node),
      el(
        'section',
        {},
        el('h3', { textContent: 'Version' }),
        el('div', { className: 'version-line', textContent: version ? 'v' + version : '—' }),
      ),
      el('section', {}, el('h3', { textContent: 'Dernières versions' }), log),
      el(
        'section',
        {},
        el('h3', { textContent: 'Données' }),
        el(
          'div',
          { className: 'settings-data' },
          exp,
          importExtra
            ? el(
                'button',
                { type: 'button', className: 'btn', onclick: () => importData(dlg) },
                icon('upload'),
                'Importer mes données (JSON)',
              )
            : null,
        ),
      ),
    ),
  );
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  document.body.append(dlg);
  return dlg;
}

/* Menus déroulants de l'en-tête : [{ label, items: (liste, ou fonction qui la renvoie à chaque ouverture) [entrée | { heading } | '-'] }]
   entrée = { label, icon?, hint?, href?, run?, checked?(), disabled?() } ou sous-menu { label, icon?, items } (`items` : liste, ou
   fonction appelée à l'ouverture du sous-menu, qui peut renvoyer une promesse). Sous-menu : survol, clic ou flèche droite. */
function buildMenus(menus) {
  const nav = el('nav', { className: 'app-menus', ariaLabel: 'Menu' });
  const pops = [];
  /* Fermer rend le focus au bouton du menu quand il était dans le menu (clavier) ; `refocus: false` : clic ailleurs, le focus va où l'on clique */
  const closeAll = ({ refocus = true } = {}) => {
    const back = refocus && pops.find(({ pop }) => pop.contains(document.activeElement));
    pops.forEach(({ btn, pop }) => {
      pop.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    });
    if (back) back.btn.focus();
  };
  const open = (m, focus) => {
    closeAll({ refocus: false });
    m.fill();
    m.pop.hidden = false;
    m.btn.setAttribute('aria-expanded', 'true');
    if (focus) focusItem(m.pop, focus);
  };
  /* entrées actives d'un menu (ses sous-menus comptent comme une entrée : leur bouton) */
  const itemsOf = (pop) =>
    [...pop.children]
      .map((c) => (c.classList.contains('menu-subwrap') ? c.firstElementChild : c))
      .filter((c) => c.classList.contains('menu-item') && !c.disabled);
  const focusItem = (pop, which) => {
    const list = itemsOf(pop);
    if (list.length) list[which === 'last' ? list.length - 1 : 0].focus();
  };
  const closeSubs = (pop) => pop.querySelectorAll(':scope > .menu-subwrap').forEach((w) => w._close());
  const render = (pop, items) =>
    pop.replaceChildren(
      ...items.map((it) => {
        if (it === '-') return el('div', { className: 'menu-sep', role: 'separator' });
        if (it.heading) return el('div', { className: 'menu-head', textContent: it.heading });
        if (it.items) return subMenu(pop, it);
        const mark = it.checked
          ? el('i', { className: 'ti ti-check' + (it.checked() ? '' : ' off') })
          : it.icon
            ? icon(it.icon)
            : el('i', { className: 'ti' });
        const off = !!(it.disabled && it.disabled());
        const item = el(
          it.href ? 'a' : 'button',
          {
            className: 'menu-item',
            tabIndex: -1,
            role: it.checked ? 'menuitemradio' : 'menuitem',
            ariaChecked: it.checked ? String(it.checked()) : null,
            disabled: off,
            ...(it.href ? { href: it.href } : { type: 'button' }),
            onclick: () => {
              closeAll();
              if (it.run) it.run();
            },
          },
          mark,
          el('span', { textContent: it.label }),
          it.hint ? el('small', { className: 'menu-hint', textContent: it.hint }) : null,
        );
        item.addEventListener('pointerenter', () => closeSubs(pop));
        item.addEventListener('focus', () => closeSubs(pop)); // le clavier passe à une autre entrée : le sous-menu ouvert se referme
        return item;
      }),
    );
  /* sous-menu : liste lue à chaque ouverture, placée à droite de l'entrée (à gauche si l'écran manque de place) */
  function subMenu(parent, it) {
    const btn = el(
      'button',
      { type: 'button', tabIndex: -1, className: 'menu-item menu-sub', role: 'menuitem', ariaHasPopup: 'menu', ariaExpanded: 'false' },
      it.icon ? icon(it.icon) : el('i', { className: 'ti' }),
      el('span', { textContent: it.label }),
      el('i', { className: 'ti ti-chevron-right menu-chev' }),
    );
    const pop = el('div', { className: 'menu-pop menu-subpop', role: 'menu', hidden: true });
    const wrap = el('div', { className: 'menu-subwrap' }, btn, pop);
    let seq = 0;
    wrap._close = () => {
      seq++;
      pop.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    };
    const show = async (focus = false) => {
      if (!pop.hidden) {
        if (focus) focusItem(pop, 'first');
        return;
      } // déjà ouvert par le survol
      closeSubs(parent);
      const n = ++seq;
      pop.classList.remove('left');
      render(pop, [{ label: '…', disabled: () => true }]);
      pop.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      let items = [];
      try {
        items = await (typeof it.items === 'function' ? it.items() : it.items);
      } catch (e) {
        quiet(e, 'shell:menu'); /* liste vide */
      }
      if (n !== seq || pop.hidden) return; // refermé entre-temps
      render(pop, items);
      if (pop.getBoundingClientRect().right > innerWidth - 8) pop.classList.add('left');
      if (focus) pop.querySelector('.menu-item:not(:disabled)')?.focus();
    };
    btn.addEventListener('click', () => show()); // déjà ouvert par le survol : le clic le laisse ouvert
    wrap.addEventListener('pointerenter', () => show());
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        show(true);
      } else if (e.key === 'ArrowLeft' && !pop.hidden) {
        e.preventDefault();
        e.stopPropagation();
        wrap._close();
      } // sous-menu sans entrée active : le focus est resté sur le bouton
    });
    pop.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        wrap._close();
        btn.focus();
      }
    });
    return wrap;
  }
  for (const def of menus) {
    const btn = el('button', {
      type: 'button',
      className: 'menu-btn',
      textContent: def.label,
      ariaHasPopup: 'menu',
      ariaExpanded: 'false',
    });
    const pop = el('div', { className: 'menu-pop', role: 'menu', hidden: true });
    const m = { btn, pop, fill: () => render(pop, typeof def.items === 'function' ? def.items() : def.items) };
    pops.push(m);
    btn.addEventListener('click', (e) => (pop.hidden ? open(m, e.detail === 0 && 'first') : closeAll())); // detail 0 : Entrée / Espace au clavier
    btn.addEventListener('pointerenter', () => {
      if (pops.some((x) => !x.pop.hidden) && pop.hidden) open(m);
    });
    nav.append(el('div', { className: 'menu' }, btn, pop));
  }
  /* Clavier (motif « menubar ») : ↓ / ↑ ouvrent le menu depuis son bouton ; ↓ ↑ Début Fin parcourent les entrées ; ← → passent au menu voisin
     (→ sur un sous-menu l'ouvre, ← dans un sous-menu le referme : voir subMenu) ; Entrée active ; Échap referme et rend le focus au bouton. */
  nav.addEventListener('keydown', (e) => {
    const k = e.key;
    const m = pops.find((x) => x.btn === e.target || x.pop.contains(e.target));
    if (!m || e.altKey || e.ctrlKey || e.metaKey) return;
    const onBtn = e.target === m.btn;
    const step = (d) => {
      const i = pops.indexOf(m);
      return pops[(i + d + pops.length) % pops.length];
    };
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      if (!onBtn && e.target.classList.contains('menu-sub') && k === 'ArrowRight') return; // ouvre le sous-menu (subMenu)
      if (k === 'ArrowRight' && e.target.closest('.menu-subpop')) return e.preventDefault(); // dans un sous-menu : rien à ouvrir, on ne change pas de menu
      e.preventDefault();
      const to = step(k === 'ArrowRight' ? 1 : -1);
      if (onBtn && m.pop.hidden) to.btn.focus();
      else open(to, 'first');
      return;
    }
    if (onBtn) {
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        open(m, k === 'ArrowUp' ? 'last' : 'first');
      }
      return;
    }
    const pop = e.target.closest('.menu-pop');
    const list = itemsOf(pop),
      i = list.indexOf(e.target);
    if (k === 'ArrowDown') list[(i + 1) % list.length]?.focus();
    else if (k === 'ArrowUp') list[(i - 1 + list.length) % list.length]?.focus();
    else if (k === 'Home') list[0]?.focus();
    else if (k === 'End') list[list.length - 1]?.focus();
    else if (k === 'Tab') return closeAll({ refocus: false });
    else return;
    e.preventDefault();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!nav.contains(e.target)) closeAll({ refocus: false });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAll();
  });
  return nav;
}

export function initShell({
  sub = '',
  homeUrl = new URL('./', ROOT).href,
  menus = [],
  center = null,
  settingsExtra: extra = [],
  exportData: extraData = null,
  importData: importFn = null,
  unsaved = null,
} = {}) {
  installErrorLog();
  settingsExtra = extra;
  exportExtra = extraData;
  importExtra = importFn;
  /* export complet des données à la demande de la page (bouton « Tout télécharger » de l'accueil) : même fichier que les réglages */
  window.FS_SHELL = { exportAll: async () => exportData(await loadVersion(VERSION_URL)) };
  const host = document.getElementById('app-header');
  const name = el('a', { className: 'app-name', href: homeUrl, textContent: 'Factsheet creator' });
  let dlgPromise;
  const gear = el(
    'button',
    {
      type: 'button',
      className: 'icon-btn',
      ariaLabel: 'Réglages',
      title: 'Réglages',
      onclick: async () => {
        dlgPromise ||= buildSettings();
        (await dlgPromise).showModal();
        diag && diag.refresh();
        settingsExtra.forEach((x) => {
          try {
            x.onOpen?.();
          } catch (e) {
            quiet(e, 'shell:settings'); /* section non mise à jour */
          }
        });
      },
    },
    icon('settings'),
  );
  // Le nom ramène à l'accueil et referme les modales ouvertes.
  name.addEventListener('click', () => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  host.className = 'app-header' + (center ? ' has-center' : '');
  host.append(
    el(
      'div',
      { className: 'app-left' },
      name,
      sub ? el('span', { className: 'app-sub', textContent: sub }) : null,
      menus.length ? buildMenus(menus) : null,
    ),
    ...(center ? [center] : []),
    el('div', { className: 'app-right' }, gear),
  );

  // App uniquement bureau : bandeau refermable sur téléphone.
  let hidden = false;
  try {
    hidden = sessionStorage.getItem('desktop-banner') === '1';
  } catch {
    /* sans stockage, le bandeau revient */
  }
  if (!hidden) {
    const banner = el(
      'div',
      { className: 'desktop-banner show', role: 'note' },
      el('span', { textContent: 'Cette app est prévue pour un écran d’ordinateur' }),
      el(
        'button',
        {
          type: 'button',
          className: 'icon-btn',
          ariaLabel: 'Fermer le bandeau',
          style: 'font-size:18px',
          onclick: () => {
            banner.remove();
            try {
              sessionStorage.setItem('desktop-banner', '1');
            } catch {
              /* ignoré */
            }
          },
        },
        icon('x'),
      ),
    );
    host.after(banner);
  }

  /* `unsaved()` (fournie par la page) : des modifications pas encore écrites ; la mise à jour attend qu'elles le soient */
  startUpdateCheck({
    versionUrl: VERSION_URL,
    isBusy: () => isBusyDefault() || !!(unsaved && unsaved()),
    onUpdated: (v) => toast(`Mis à jour en v${v}`),
  });
}
