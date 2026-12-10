import { quiet } from '../../js/errlog.js';
import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { isReadOnly } from '../writer.js';
import { createIndex, menuList, TYPE_ORDER } from '../helpindex.js';
import { GUIDES, THEMES } from '../helpguides.js';
import { openShortcuts } from './shortcuts-ui.js';
import { createJump } from './helpjump.js';
import { createHelpCenter } from './helpcenter.js';
import { menuButton } from './bubbles.js';
import { letterOf } from './shortcuts.js';

/* Aide qu'on interroge : recherche rapide (Aide › Rechercher…, Cmd/Ctrl + K) et centre d'aide (Aide › Centre d'aide, helpcenter.js).
   Un seul index (helpindex.js), construit au lancement ; ce module dit si une entrée est possible maintenant et la lance :
   - action (menu de l'en-tête) : relue dans `window.FS_UI` au moment de la lancer ; grisée et expliquée sans document, en lecture
     seule, quand un éditeur (dataviz, tableau, aperçu 3D) est ouvert ou quand le menu la grise ;
   - réglage : saut vers le champ (helpjump.js) ; grisé avec ce qu'il faut sélectionner ou ajouter d'abord ;
   - guide : ouvert dans le centre d'aide ; raccourci : la fenêtre « Raccourcis clavier », ligne surlignée.
   Disponible sur l'accueil comme dans l'éditeur. */

export const SEARCH_DIALOG = 'dialog.fs-search';
const GROUPS = { action: 'Actions', setting: 'Réglages', guide: 'Guides', shortcut: 'Raccourcis' };
const TYPE_ICON = { action: 'bolt', setting: 'adjustments-horizontal', guide: 'book', shortcut: 'keyboard' };
const guideOf = (id) => GUIDES.find((g) => g.id === id);
const keyText = (k) => k.replace(/clic|Espace|Échap|Suppr|Retour arrière/g, (m) => t(m));

export function createHelp({ ctx, ws, home }) {
  const index = createIndex(() => (window.FS_UI && window.FS_UI.menus) || []);
  const jumper = createJump(ctx);
  const noDoc = () => !!(ws.empty && ws.empty());
  const editorOpen = () => !!document.querySelector('.ve, .v3d');

  /* ---------- Actions : l'entrée du menu telle qu'elle est maintenant ---------- */
  function liveItem(path) {
    const menus = (window.FS_UI && window.FS_UI.menus) || [];
    const def = menus.find((m) => m.label === path[0]);
    if (!def) return null;
    let items = def.items,
      it = null;
    for (const lab of path.slice(1)) {
      let list = null;
      try {
        list = menuList(items);
      } catch (e) {
        quiet(e, 'helpsearch:menu');
      }
      it = (list || []).find((x) => x && x.label === lab);
      if (!it) return null;
      items = it.items;
    }
    return { def, it, docOnly: !!(def.items && def.items.all) };
  }

  /** L'entrée est-elle possible maintenant ? { ok, why } (why : phrase traduite) */
  function stateOf(e) {
    const ro = { ok: false, why: t('Cette fenêtre est en lecture seule : une autre fenêtre modifie vos projets.') };
    const busy = { ok: false, why: t('Fermez d’abord l’éditeur ouvert (dataviz, tableau ou aperçu 3D).') };
    const nodoc = { ok: false, why: t('Aucune factsheet ouverte : créez-en une ou ouvrez-en une d’abord.') };
    if (e.type === 'guide' || e.type === 'shortcut') return { ok: true };
    if (e.type === 'setting') {
      if (isReadOnly()) return ro;
      if (noDoc()) return nodoc;
      if (editorOpen()) return busy;
      const r = jumper.locate(e);
      return r.ok ? { ok: true } : r;
    }
    const aide = e.menu[0] === 'Aide';
    if (isReadOnly() && !aide) return ro;
    if (editorOpen() && !aide) return busy;
    if (e.dyn) return { ok: true };
    const live = liveItem(e.menu);
    if (!live) return { ok: false, why: t('Indisponible pour l’instant.') };
    const off = !!(live.it.disabled && live.it.disabled());
    if (noDoc() && (live.docOnly || off)) return nodoc;
    if (off && home && home.isOpen())
      return { ok: false, why: t('Fermez d’abord l’accueil : cette action agit sur la factsheet ouverte.') };
    if (off) return { ok: false, why: t('Indisponible pour l’instant (rien à annuler, rien de sélectionné…).') };
    return { ok: true };
  }

  /* sous-menu lu à l'ouverture (récents) : on ouvre le menu de l'en-tête sur lui */
  function openMenuPath(path) {
    const btn = menuButton(path[0]);
    if (!btn) return;
    btn.click();
    const label = t(path[path.length - 1]);
    const sub = [...btn.parentElement.querySelectorAll('.menu-sub')].find((b) => b.textContent.trim() === label);
    if (sub) sub.click();
    (sub || btn).focus();
  }

  /** Lance une entrée (après la fermeture de la fenêtre de recherche) */
  async function run(e) {
    const st = stateOf(e);
    if (!st.ok) {
      ctx.note(st.why);
      return false;
    }
    try {
      if (e.type === 'action') {
        if (e.dyn) {
          openMenuPath(e.menu);
          return true;
        }
        const live = liveItem(e.menu);
        if (live && live.it.run) await live.it.run();
      } else if (e.type === 'setting') return await jumper.jump(e);
      else if (e.type === 'guide') center.open(e.guide);
      else if (e.type === 'shortcut') openShortcuts({ highlight: e.label });
    } catch (err) {
      quiet(err, 'helpsearch:run');
    }
    return true;
  }

  /* ---------- Résultats groupés (fenêtre de recherche et centre d'aide) ---------- */
  let seq = 0;
  /** Rend les résultats de `query` dans `list` ; renvoie les lignes (dans l'ordre) avec leur entrée */
  function renderResults(list, query, { perGroup = 6, onPick, empty } = {}) {
    const found = index.search(query);
    const rows = [];
    const groups = TYPE_ORDER.map((type) => [type, found.filter((r) => r.e.type === type).slice(0, perGroup)]).filter(([, l]) => l.length);
    list.replaceChildren(
      ...groups.map(([type, items]) => {
        const hid = 'fs-sr-g' + ++seq;
        return h(
          'div',
          { class: 'fs-sr-group', role: 'group', 'aria-labelledby': hid },
          h('div', { class: 'fs-sr-h', id: hid, textContent: t(GROUPS[type]) }),
          ...items.map(({ e }) => {
            const st = stateOf(e);
            const sub =
              e.type === 'action'
                ? e.path.map((p) => t(p)).join(' › ')
                : e.type === 'guide'
                  ? `${t(THEMES[guideOf(e.guide).theme].label)} · ${t(guideOf(e.guide).summary)}`
                  : e.type === 'shortcut'
                    ? t(e.path[0])
                    : t(e.text);
            const end =
              e.type === 'shortcut'
                ? h('span', { class: 'fs-sr-keys no-i18n' }, ...e.keys.map((k) => h('kbd', { textContent: keyText(k) })))
                : null;
            const row = h(
              'div',
              {
                class: 'fs-sr' + (st.ok ? '' : ' off'),
                role: 'option',
                id: 'fs-sr-' + ++seq,
                'aria-selected': 'false',
                'aria-disabled': st.ok ? null : 'true',
                'data-id': e.id,
                onclick: () => onPick && onPick(e, st),
              },
              ico(e.type === 'action' ? e.icon || TYPE_ICON.action : e.type === 'guide' ? e.icon || TYPE_ICON.guide : TYPE_ICON[e.type]),
              h(
                'span',
                { class: 'fs-sr-main' },
                h('span', { class: 'fs-sr-lab', textContent: t(e.label) }),
                sub ? h('small', { class: 'fs-sr-sub', textContent: sub }) : null,
                st.ok ? null : h('small', { class: 'fs-sr-why', textContent: st.why }),
              ),
              end,
            );
            rows.push({ row, e, st });
            return row;
          }),
        );
      }),
    );
    if (!rows.length && empty) list.append(empty());
    return rows;
  }

  /* ---------- Fenêtre de recherche rapide ---------- */
  let dlg = null;
  function closeSearch() {
    if (dlg) dlg.close();
  }
  function openSearch(q = '') {
    if (dlg) return dlg.querySelector('input').focus();
    const back = document.activeElement;
    const listId = 'fs-search-list';
    const inp = h('input', {
      type: 'search',
      class: 'fs-search-q',
      role: 'combobox',
      'aria-expanded': 'true',
      'aria-controls': listId,
      'aria-autocomplete': 'list',
      'aria-label': t('Rechercher dans l’aide'),
      placeholder: t('Une action, un réglage, un guide…'),
      autocomplete: 'off',
      spellcheck: 'false',
      value: q,
    });
    const list = h('div', { class: 'fs-search-list', id: listId, role: 'listbox', 'aria-label': t('Résultats') });
    const live = h('p', { class: 'fs-search-live', role: 'status', 'aria-live': 'polite' });
    const close = h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('Fermer'), onclick: () => dlg.close() }, ico('x'));
    const centerLink = h(
      'button',
      {
        type: 'button',
        class: 'fs-search-center',
        onclick: () => {
          const v = inp.value;
          dlg.close();
          center.open(null, v);
        },
      },
      ico('lifebuoy'),
      h('span', { textContent: t('Centre d’aide') }),
    );
    dlg = h(
      'dialog',
      { class: 'settings fs-search', 'aria-label': t('Rechercher dans l’aide') },
      h('div', { class: 'fs-search-head' }, ico('search'), inp, close),
      list,
      live,
      h(
        'div',
        { class: 'fs-search-foot' },
        h('span', { textContent: t('↑ ↓ pour choisir, Entrée pour ouvrir, Échap pour fermer') }),
        centerLink,
      ),
    );
    let rows = [],
      cur = -1;
    const mark = (i) => {
      cur = i;
      rows.forEach(({ row }, k) => row.setAttribute('aria-selected', String(k === i)));
      const r = rows[i];
      if (r) {
        inp.setAttribute('aria-activedescendant', r.row.id);
        r.row.scrollIntoView({ block: 'nearest' });
      } else inp.removeAttribute('aria-activedescendant');
    };
    const pick = (e, st) => {
      if (!st.ok) {
        live.textContent = st.why; // grisée : on dit pourquoi, la fenêtre reste ouverte
        return;
      }
      dlg.close();
      setTimeout(() => run(e), 0); // après la fermeture (le focus est rendu, l'action peut ouvrir sa propre fenêtre)
    };
    const draw = () => {
      const q = inp.value.trim();
      if (!q) {
        rows = [];
        list.replaceChildren(
          h('p', {
            class: 'fs-search-hint',
            textContent: t('Tapez quelques lettres : actions des menus, réglages, guides et raccourcis.'),
          }),
        );
        mark(-1);
        return;
      }
      rows = renderResults(list, q, {
        onPick: pick,
        empty: () => h('p', { class: 'fs-search-hint', textContent: `${t('Aucun résultat pour')} « ${q} »` }),
      });
      rows.forEach(({ row }, i) => row.addEventListener('pointermove', () => cur !== i && mark(i)));
      mark(rows.length ? 0 : -1);
      live.textContent = rows.length ? `${rows.length} ${t('résultats')}` : t('Aucun résultat');
    };
    inp.addEventListener('input', draw);
    inp.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (!rows.length) return;
        mark((cur + (ev.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length);
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        dlg.close(); // explicite : un autre écouteur d'Échap (menus, éditeur) peut empêcher la fermeture native
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        const r = rows[cur];
        if (r) pick(r.e, r.st);
      }
    });
    dlg.addEventListener('click', (ev) => ev.target === dlg && dlg.close());
    dlg.addEventListener('close', () => {
      dlg.remove();
      dlg = null;
      if (back && back.isConnected && back.focus && !document.querySelector('dialog[open]')) back.focus({ preventScroll: true });
    });
    document.body.append(dlg);
    dlg.showModal();
    draw();
    inp.focus();
  }

  const center = createHelpCenter({ ctx, ws, home, renderResults, run, stateOf, index });

  /* Cmd/Ctrl + K : recherche rapide, hors saisie (dans un champ de texte, Cmd/Ctrl + K insère un lien) ; la même touche la referme */
  window.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || letterOf(e) !== 'k' || e.repeat) return;
    if (dlg && dlg.contains(e.target)) {
      e.preventDefault();
      return closeSearch();
    }
    const tag = e.target.tagName || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || e.target.isContentEditable) return;
    if (isReadOnly() || document.querySelector('dialog[open]')) return; // lecture seule : la fenêtre ne montre que l'accueil grisé
    e.preventDefault();
    openSearch();
  });

  return { openSearch, closeSearch, openCenter: (id) => center.open(id), center, index, stateOf, run, jump: jumper };
}
