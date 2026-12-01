/* Fenêtre de choix du type d'une nouvelle dataviz (projet dataviz, nouvelle dataviz d'un projet, colonne d'une factsheet qui devient dataviz).
   Une vignette par type, rendue avec ses données d'exemple et les couleurs du document, rangée par famille.
   `pickVizType({ doc, current })` → Promise du type choisi, ou null (Échap, Annuler). */
import { h, ico } from './render.js';
import { VIZ_TYPES, VIZ_FAMILIES, newViz, renderViz } from './viz/index.js';
import { cssVars, applyVars, paletteOf, textSetFor } from './tokens.js';
import { renderCtx } from './renderctx.js';
import { t } from './i18n.js';

const THUMB_W = 260; // largeur de rendu d'une vignette (px), réduite à la carte

export function pickVizType({ doc, current = null } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const dlg = h('dialog', { class: 'modal vtp', 'aria-label': t('Choisir le type de dataviz') });
    const finish = (k) => {
      if (done) return;
      done = true;
      dlg.close();
      dlg.remove();
      resolve(k);
    };
    const rc = renderCtx(doc).forType('viz'),
      env = { locale: doc.locale || 'en-GB', pal: paletteOf(doc.theme, doc.colors), rc };
    const thumb = (k) => {
      const box = h('div', { class: 'vtp-thumb', 'aria-hidden': 'true' });
      try {
        const node = renderViz(newViz(k), THUMB_W, env);
        if (node) box.append(h('div', { class: 'page viz-sheet vtp-sheet', style: { width: THUMB_W + 'px' } }, node));
      } catch (e) {
        /* vignette absente : le nom suffit */
      }
      return box;
    };
    const fams = Object.entries(VIZ_FAMILIES)
      .map(([fk, fl]) => {
        const items = Object.entries(VIZ_TYPES).filter(([, v]) => v.family === fk);
        if (!items.length) return null;
        return h(
          'section',
          { class: 'vtp-fam' },
          h('h3', { textContent: t(fl) }),
          h(
            'div',
            { class: 'vtp-grid', role: 'listbox', 'aria-label': t(fl) },
            ...items.map(([k, v]) =>
              h(
                'button',
                {
                  type: 'button',
                  role: 'option',
                  class: 'vtp-opt' + (k === current ? ' on' : ''),
                  'aria-selected': String(k === current),
                  'data-kind': k,
                  onclick: () => finish(k),
                },
                thumb(k),
                h('span', { class: 'vtp-name' }, ico(v.icon || 'chart-bar'), h('span', { textContent: t(v.label) })),
              ),
            ),
          ),
        );
      })
      .filter(Boolean);
    dlg.append(
      h(
        'div',
        { class: 'vtp-head' },
        h('h2', { textContent: t('Choisir le type de dataviz') }),
        h('p', { class: 'hint', textContent: t('Le type se change ensuite à tout moment dans l’éditeur (carte Type).') }),
      ),
      h('div', { class: 'vtp-body' }, ...fams),
      h(
        'div',
        { class: 'modal-actions' },
        h('button', { type: 'button', class: 'btn', textContent: t('Annuler'), onclick: () => finish(null) }),
      ),
    );
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      finish(null);
    });
    applyVars(dlg, cssVars(doc.theme, doc.colors, doc.density, textSetFor(doc.textSet, 'viz')));
    document.body.append(dlg);
    dlg.showModal();
    const first = dlg.querySelector('.vtp-opt.on') || dlg.querySelector('.vtp-opt');
    if (first) first.focus();
  });
}
