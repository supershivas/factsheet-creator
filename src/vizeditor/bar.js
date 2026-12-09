/* Éditeur de dataviz — barres de l'éditeur : barre du haut (titre, historique, onglets Données / Visualisation, Exporter,
   Annuler / Terminer ou Fermer) et barre de l'aperçu (largeur et zoom). `E` = état partagé de l'éditeur ouvert (vizeditor.js). */
import { h, ico } from '../render.js';
import { colWidth, paletteOf } from '../tokens.js';
import { renderCtx } from '../renderctx.js';
import { renderVizFull } from '../viz/index.js';
import { t } from '../i18n.js';
import { openVizExport } from '../vizexport.js';
import { S, W_MIN, W_MAX, fmtPx } from './shared.js';

export function makeBar(E) {
  const { col, doc, solo, bg, root, baseW, gutter, fileStem } = E;

  /* ----- onglets Données / Visualisation ----- */
  const tabBtns = [
    ['data', 'table', 'Données'],
    ['viz', 'adjustments', 'Visualisation'],
  ].map(([k, ic, l]) =>
    h(
      'button',
      {
        type: 'button',
        class: 've-tab',
        role: 'tab',
        'aria-controls': k === 'data' ? 've-data-pane' : 've-stage',
        dataset: { tab: k },
        onclick: () => {
          S.tab = k;
          E.buildForm();
          E.draw();
        },
      },
      ico(ic),
      h('span', { textContent: t(l) }),
    ),
  );
  const tabs = h(
    'div',
    {
      class: 've-tabs',
      role: 'tablist',
      'aria-label': t('Éditeur de dataviz'),
      onkeydown: (e) => {
        const i = tabBtns.findIndex((b) => b === document.activeElement),
          d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (i < 0 || !d) return;
        e.preventDefault();
        const b = tabBtns[(i + d + tabBtns.length) % tabBtns.length];
        b.focus();
        b.click();
      },
    },
    ...tabBtns,
  );
  const syncTabs = (hasData) => {
    tabs.style.display = hasData ? '' : 'none';
    tabBtns.forEach((b) => {
      const on = b.dataset.tab === S.tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1; // un seul arrêt de Tab pour la liste d'onglets, flèches pour changer
    });
  };

  /* Export image (PNG, JPG) ou SVG de la dataviz telle qu'elle est dessinée, sans les outils de l'éditeur (src/vizexport.js) */
  function exportViz() {
    openVizExport({
      root,
      viz: col.viz,
      doc,
      defaults: doc.look && doc.look.exp, // export par défaut du projet dataviz (accueil du projet)
      width: E.width,
      bgCss: bg && bg !== 'none' ? `var(--c-${bg})` : '#fff',
      render: (v, w = E.width) =>
        renderVizFull(v, w, {
          locale: doc.locale || 'en-GB',
          pal: paletteOf(doc.theme, doc.colors),
          fillH: S.availH,
          rc: renderCtx(doc).forType('viz'),
        }),
      fileStem: fileStem || ((x) => 'dataviz' + (x || '')),
    });
  }

  /* ----- barre de l'aperçu ----- */
  /* Largeur de l'aperçu (et, par défaut, de l'export) : gabarits du document ou largeur libre au millième de px */
  const wOpts = [
    ...(solo ? [] : [[baseW, `${t('Colonne actuelle')} (${fmtPx(baseW)} px)`]]),
    ...[
      ['1-1-1', '1/3'],
      ['1-1', '1/2'],
      ['2-1', '2/3'],
      ['1', 'Pleine largeur'],
    ].map(([k, l]) => [colWidth(k, 0, gutter), `${t(l)} (${fmtPx(colWidth(k, 0, gutter))} px)`]),
  ];
  const setWidth = (w) => {
    E.width = Math.min(W_MAX, Math.max(W_MIN, Math.round(w * 1000) / 1000));
    syncWidth();
    E.draw();
    if (solo) solo.save(col.viz, E.width);
  };
  const wSel = h(
    'select',
    { 'aria-label': t('Gabarit de largeur'), onchange: (e) => e.target.value && setWidth(parseFloat(e.target.value)) },
    [...wOpts.map(([v, l]) => h('option', { value: v, textContent: l })), h('option', { value: '', textContent: t('Personnalisé') })],
  );
  const wNum = h('input', {
    type: 'number',
    class: 've-wnum',
    min: W_MIN,
    max: W_MAX,
    step: 'any',
    'aria-label': t('Largeur en px'),
    onchange: (e) => {
      const v = parseFloat(String(e.target.value).replace(',', '.'));
      if (v > 0) setWidth(v);
      else syncWidth();
    },
  });
  function syncWidth() {
    const hit = wOpts.find(([v]) => Math.abs(v - E.width) < 0.0005);
    wSel.value = hit ? String(hit[0]) : '';
    wNum.value = String(E.width);
  }
  syncWidth();
  const zSel = h(
    'select',
    {
      onchange: (e) => {
        E.zoom = e.target.value;
        E.draw();
      },
    },
    [
      ['fit', 'Ajuster'],
      ['1', '100 %'],
      ['1.5', '150 %'],
      ['2', '200 %'],
    ].map(([v, l]) => h('option', { value: v, textContent: l })),
  );

  /* ----- historique ----- */
  const undoBtn = h(
    'button',
    {
      type: 'button',
      class: 've-hist',
      title: t('Annuler (Cmd/Ctrl + Z)'),
      'aria-label': t('Annuler la dernière modification'),
      onclick: () => E.goHist(E.hist.i - 1),
    },
    ico('arrow-back-up'),
  );
  const redoBtn = h(
    'button',
    {
      type: 'button',
      class: 've-hist',
      title: t('Rétablir (Cmd/Ctrl + Maj + Z)'),
      'aria-label': t('Rétablir la modification annulée'),
      onclick: () => E.goHist(E.hist.i + 1),
    },
    ico('arrow-forward-up'),
  );
  const syncHist = () => {
    undoBtn.disabled = E.hist.i <= 0;
    redoBtn.disabled = E.hist.i >= E.hist.s.length - 1;
  };

  /* barre du haut : titre + historique | onglets | Exporter, Annuler / Terminer */
  const top = h(
    'div',
    { class: 've-bar' },
    h('div', { class: 've-bl' }, h('strong', { textContent: solo ? 'Dataviz' : 'Éditeur de dataviz' }), undoBtn, redoBtn),
    tabs,
    h(
      'div',
      { class: 've-br' },
      h(
        'button',
        {
          type: 'button',
          class: 've-exp' + (solo ? ' primary' : ''),
          title: t('Exporter la dataviz (PNG, JPG, SVG)'),
          onclick: exportViz,
        },
        ico('download'),
        h('span', { textContent: t('Exporter') }),
      ),
      ...(solo
        ? [h('button', { type: 'button', class: 've-close', textContent: 'Fermer', onclick: () => E.close(true) })]
        : [
            h('button', { type: 'button', textContent: 'Annuler', onclick: () => E.close(false) }),
            h('button', { type: 'button', class: 'primary', textContent: 'Terminer', onclick: () => E.close(true) }),
          ]),
    ),
  );
  const viewbar = h(
    'div',
    { class: 've-viewbar' },
    h('label', { class: 'zoom' }, solo ? 'Largeur ' : 'Aperçu à la largeur ', wSel, wNum, h('span', { textContent: 'px' })),
    h('label', { class: 'zoom' }, 'Zoom ', zSel),
    E.hint,
  );
  return { top, viewbar, syncTabs, syncHist };
}
