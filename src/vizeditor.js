/* Éditeur de dataviz : sous-app plein écran, commune à tous les types.
   - formulaire généré depuis `fields` du type + `actions` optionnelles
   - aperçu à la largeur réelle de la colonne (ou d'un autre gabarit pour tester)
   - interactions à la souris si le type exporte `edit.start(hit, opts, meta, api, pt)` ;
     le rendu pose des `data-hit="kind:index"` sur les éléments saisissables.
   Ce fichier ouvre et ferme l'éditeur (historique, clavier, mise en page) ; le reste est dans src/vizeditor/ :
   `bar.js` (barre du haut et barre de l'aperçu), `panel.js` (panneau de réglages et onglet Données), `preview.js` (aperçu
   et souris), `labelbar.js` (barre de mise en forme d'un libellé), `shared.js` (état gardé d'une ouverture à l'autre).
   Tous partagent l'objet `E` (état de l'éditeur ouvert) : aucun ne garde la dataviz ni le document hors de lui. */
import { h } from './render.js';
import { subColWidth, cssVars, applyVars, densityGaps, textSetFor } from './tokens.js';
import { loadFonts } from './viz/util.js';
import { confirmBox } from './dialogs.js';
import { t } from './i18n.js';
import { S } from './vizeditor/shared.js';
import { makePreview } from './vizeditor/preview.js';
import { makePanel } from './vizeditor/panel.js';
import { makeLabelBar } from './vizeditor/labelbar.js';
import { makeBar } from './vizeditor/bar.js';

/** `solo` : dataviz d'un projet dataviz, hors de toute colonne (src/vizsolo.js) — `{ save(viz, width), side(), onClose() }` :
    `save` à chaque modification, `side` = colonne de gauche (dataviz du projet), `onClose` à la fermeture ;
    pas d'« Annuler » (tout est gardé), largeur libre, l'export devient le bouton principal. */
export function openVizEditor({ col, sub, ci, bg, width: colW, ctx, fileStem, solo, startTab }) {
  if (S.current) return;
  if (startTab) S.tab = startTab; // nouvelle dataviz : on commence par ses données
  const doc = ctx.getDoc();
  const snapshot = JSON.stringify(col.viz);
  const gutter = densityGaps(doc.density).columns;
  const baseW = colW || subColWidth(sub, ci, gutter);
  /* état partagé de l'éditeur ouvert : `width`, `zoom`, `meta`, `svgW` changent ; les fonctions (draw, buildForm…) s'y ajoutent */
  const E = {
    col,
    doc,
    ctx,
    solo,
    bg,
    fileStem,
    gutter,
    baseW,
    ui: { sel: -1, drag: null },
    width: baseW,
    zoom: 'fit',
    meta: null,
    svgW: baseW,
  };
  /* une modification de la dataviz : historique du document (colonne) ou enregistrement de la dataviz seule */
  const touch = () => (solo ? solo.save(col.viz, E.width) : ctx.changed());

  const root = (E.root = h('div', {
    class: 've',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': t('Éditeur de dataviz'),
    tabindex: -1,
  }));
  applyVars(root, cssVars(doc.theme, doc.colors, doc.density, textSetFor(doc.textSet, 'viz')));
  const sheet = (E.sheet = h('div', { class: 'page viz-sheet', style: { background: bg && bg !== 'none' ? `var(--c-${bg})` : '#fff' } }));
  E.holder = h('div', { class: 'col col-viz' });
  sheet.append(E.holder);
  E.scaler = h('div', { class: 've-scaler' }, sheet);
  const stage = (E.stage = h('div', { class: 've-stage', id: 've-stage' }, E.scaler));
  E.dataPane = h('div', { class: 've-data', id: 've-data-pane' });
  E.miniHold = h('div', { class: 've-mini' });
  E.form = h('aside', { class: 'panel ve-form' });
  E.hint = h('div', { class: 've-hint' });
  const body = h('div', { class: 've-body' }),
    main = (E.main = h('div', { class: 've-main' }));

  /* Historique propre à l'éditeur : chaque changement de type (ou autre restructuration) est un pas à part, la frappe est regroupée sur 1 s */
  const hist = (E.hist = { s: [snapshot], i: 0, at: 0, burst: false });
  const rec = (burst) => {
    const sn = JSON.stringify(col.viz);
    if (sn === hist.s[hist.i]) return;
    const now = Date.now();
    if (burst && hist.burst && hist.i === hist.s.length - 1 && hist.i > 0 && now - hist.at < 1000) hist.s[hist.i] = sn;
    else {
      hist.s.length = hist.i + 1;
      hist.s.push(sn);
      hist.i = hist.s.length - 1;
      if (hist.s.length > 100) {
        hist.s.shift();
        hist.i--;
      }
    }
    hist.at = now;
    hist.burst = burst;
  };
  const goHist = (E.goHist = (i) => {
    if (i < 0 || i >= hist.s.length) return;
    hist.i = i;
    hist.burst = false;
    col.viz = JSON.parse(hist.s[i]);
    E.ui.sel = -1;
    E.buildForm();
    E.draw();
    touch();
    E.syncHist();
  });
  E.changed = () => {
    E.resetUps.forEach((f) => f());
    E.draw();
    rec(true);
    touch();
    E.syncHist();
  };
  /* contexte des champs du formulaire (buildFields, grille de données…) */
  E.fctx = {
    getDoc: ctx.getDoc,
    changed: E.changed,
    restructure: () => {
      E.buildForm();
      E.draw();
      rec(false);
      touch();
      E.syncHist();
    },
  };

  const preview = makePreview(E);
  E.draw = preview.draw;
  E.drawMini = preview.drawMini;
  const panel = makePanel(E);
  E.buildForm = panel.buildForm;
  E.focusItem = panel.focusItem;
  E.resetUps = panel.resetUps;
  E.label = makeLabelBar(E); // ajoute la barre du libellé (et son anneau) à la racine
  const bar = makeBar(E);
  E.syncTabs = bar.syncTabs;
  E.syncHist = bar.syncHist;

  /* L'éditeur est modal : le reste de l'application (en-tête, aperçu) est inerte tant qu'il est ouvert, donc Tab ne s'en échappe pas */
  const opener = document.activeElement,
    muted = [...document.body.children].filter((n) => n !== root && !n.inert && !/^(SCRIPT|STYLE|LINK)$/.test(n.tagName));
  const close = (E.close = (keep) => {
    if (!keep) {
      col.viz = JSON.parse(snapshot);
    }
    if (solo) solo.save(col.viz, E.width);
    window.removeEventListener('keydown', onKey, true);
    muted.forEach((n) => {
      n.inert = false;
    });
    root.remove();
    if (opener && opener.isConnected && opener.focus) opener.focus();
    S.current = null;
    document.body.classList.remove('ve-open');
    ctx.restructure();
    if (solo && solo.onClose) solo.onClose();
  });
  /* Échap ferme d'abord ce qui est ouvert (liste, fenêtre de couleurs, modale), puis vide la recherche ; il n'abandonne l'éditeur qu'à vide,
     avec confirmation s'il y a des modifications. Écouteur en phase de capture : on voit la fenêtre ouverte avant qu'elle ne se referme. */
  let leaving = false;
  const onKey = async (e) => {
    if (e.key === 'Tab') {
      /* focus piégé : Tab boucle du dernier réglage au premier (sauf si une modale ou la fenêtre des couleurs est ouverte) */
      if (document.querySelector('dialog[open], .pal2-wrap, .ce')) return;
      const items = [...root.querySelectorAll('button, input, select, textarea, a[href], [contenteditable], [tabindex]')].filter(
          (n) => !n.disabled && n.tabIndex >= 0 && n.offsetParent !== null,
        ),
        a = document.activeElement;
      if (!items.length) return;
      if (!root.contains(a) || a === root) {
        e.preventDefault();
        (e.shiftKey ? items[items.length - 1] : items[0]).focus();
      } else if (e.shiftKey && a === items[0]) {
        e.preventDefault();
        items[items.length - 1].focus();
      } else if (!e.shiftKey && a === items[items.length - 1]) {
        e.preventDefault();
        items[0].focus();
      }
      return;
    }
    if (e.key === 'Escape') {
      if (
        leaving ||
        document.body.classList.contains('dragging') ||
        document.querySelector('dialog[open], .cs-pop, .cpop, .pal2-wrap, .ce')
      )
        return; // un glissement en cours : Échap l'annule (vizdata.js, vizreorder.js), l'éditeur reste ouvert
      if (E.label.isOpen()) {
        e.preventDefault();
        E.label.close();
        return;
      }
      const q = e.target.closest && e.target.closest('.pp-q');
      if (q) {
        e.preventDefault();
        if (q.value) {
          q.value = '';
          q.dispatchEvent(new Event('input'));
        }
        return;
      }
      e.preventDefault(); // sinon le même Échap ferme aussitôt la modale de confirmation qui vient de s'ouvrir
      leaving = true;
      try {
        if (
          solo || // dataviz seule : tout est déjà enregistré
          JSON.stringify(col.viz) === snapshot ||
          (await confirmBox(t('Abandonner les modifications de la dataviz ?'), { ok: t('Abandonner'), danger: true }))
        )
          close(false);
      } finally {
        leaving = false;
      }
      return;
    }
    const tg = e.target;
    if (!(e.metaKey || e.ctrlKey) || e.altKey || /INPUT|TEXTAREA|SELECT/.test(tg.tagName || '') || tg.isContentEditable) return;
    const k = e.key.toLowerCase();
    if (k === 'z') {
      e.preventDefault();
      goHist(hist.i + (e.shiftKey ? 1 : -1));
    } else if (k === 'y') {
      e.preventDefault();
      goHist(hist.i + 1);
    }
  };
  window.addEventListener('keydown', onKey, true);

  E.syncHist();
  /* Mise en page : barre (titre + historique | onglets | Annuler / Terminer), aperçu ou données à gauche, panneau de largeur fixe à droite dans les deux onglets */
  root.append(bar.top, body);
  main.append(bar.viewbar, stage, E.dataPane);
  body.append(main, E.form);
  /* projet dataviz : ses dataviz dans une colonne à gauche (vizsolo.js) */
  if (solo && solo.side) {
    body.prepend(h('aside', { class: 've-side' }, solo.side()));
    body.classList.add('has-side');
  }
  document.body.append(root);
  document.body.classList.add('ve-open');
  muted.forEach((n) => {
    n.inert = true;
  });
  root.focus({ preventScroll: true }); // Tab part du haut de l'éditeur
  S.current = root;
  new ResizeObserver(() => {
    if (E.zoom === 'fit') E.draw();
  }).observe(stage);
  E.buildForm();
  E.draw();
  loadFonts().then(() => {
    if (S.current === root) E.draw();
  });
  return { close };
}
