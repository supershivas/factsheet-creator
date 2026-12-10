/* Fenêtre « Raccourcis clavier » : générée depuis la liste unique (shortcut-list.js). Ouverte par la touche ? (shortcuts.js) et par le
   menu Aide ; la même touche la referme. Fenêtre native modale : focus piégé, Échap la referme, le focus revient où il était. */
import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { SHORTCUTS } from './shortcut-list.js';

export const SHORTCUTS_DIALOG = 'dialog.fs-keys';

/** `highlight` : libellé français d'un raccourci à surligner (recherche de l'aide, helpsearch.js) */
export function openShortcuts({ highlight } = {}) {
  const open = document.querySelector(SHORTCUTS_DIALOG);
  if (open) return open.close();
  const back = document.activeElement;
  const dlg = h('dialog', { class: 'settings fs-keys', 'aria-label': t('Raccourcis clavier') });
  const close = h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('Fermer'), onclick: () => dlg.close() }, ico('x'));
  /* noms de touches traduits (Échap → Esc…) ; les symboles et lettres restent tels quels */
  const keyText = (k) => k.replace(/clic|Espace|Échap|Suppr|Retour arrière/g, (m) => t(m));
  const keys = (it) =>
    it.keys.flatMap((k, i) => [
      i ? h('span', { class: 'fs-keys-or', textContent: t('ou') }) : null,
      h('kbd', { class: 'no-i18n', textContent: keyText(k) }),
    ]);
  dlg.append(
    h('div', { class: 'panel-head' }, h('h2', { textContent: t('Raccourcis clavier') }), close),
    h(
      'div',
      { class: 'settings-body' },
      ...SHORTCUTS.map((g) =>
        h(
          'section',
          {},
          h('h3', { textContent: t(g.title) }),
          h(
            'dl',
            { class: 'fs-keys-list' },
            ...g.items.flatMap((it) => {
              const hl = highlight && it.label === highlight ? 'fs-keys-hl' : null;
              return [h('dt', { class: hl, textContent: t(it.label) }), h('dd', { class: hl }, ...keys(it).filter(Boolean))];
            }),
          ),
        ),
      ),
    ),
  );
  dlg.addEventListener('click', (e) => e.target === dlg && dlg.close());
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (back && back.isConnected && back.focus) back.focus({ preventScroll: true });
  });
  document.body.append(dlg);
  dlg.showModal();
  close.focus();
  const hl = dlg.querySelector('dt.fs-keys-hl');
  if (hl) hl.scrollIntoView({ block: 'center' });
}
