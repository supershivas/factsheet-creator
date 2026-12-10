import { PAGE } from '../tokens.js';
import { renderDocument, measure, h, ico } from '../render.js';
import { storage, moveSection } from '../state.js';
import { stripMk } from '../viz/util.js';
import { t } from '../i18n.js';
import { nextSaving, saveSpace, fitText, pctLabel } from './fit.js';
import { imageWarnings } from '../imgimport.js';
import { analyzeHeaderImage } from '../headerbg.js';

/* Aperçu : dessin des pages (échelle, jauges, avertissements), zoom, et document candidat d'un glisser-déposer.
   Ajoute à ctx : `schedule`, `preview(fn)`, `shown()`, `previewing()`, `previewMark()`.
   `spacing` et `selection` : calques redessinés avec l'aperçu. */
export function createPreview(ctx, { spacing, selection }) {
  const stage = ctx.stage;
  const gauges = document.getElementById('gauges');
  const warnEl = document.getElementById('warnings');
  const alerts = alertBadge(warnEl);
  let raf = 0;
  /* le zoom est propre à chaque onglet (`tab.view.zoom`) ; le document candidat ne vit que le temps d'un geste (annulé au changement d'onglet) */
  const zoomOf = () => ctx.tab().view.zoom || 'fit';
  const drawnFns = new Set();
  let previewDoc = null,
    previewMark = null; // glisser-déposer : document candidat dessiné pendant le geste

  function scaleValue() {
    const zoomMode = zoomOf();
    if (zoomMode !== 'fit') return parseFloat(zoomMode);
    const avail = stage.clientWidth - 44;
    return Math.max(0.4, Math.min(1, (avail - 24) / (2 * PAGE.w)));
  }

  function draw() {
    stage.classList.toggle('free', zoomOf() !== 'fit'); // zoom manuel : de la marge autour des pages, pour pouvoir zoomer sous le curseur même quand tout tient à l'écran
    const view = ctx.tab().view,
      sc = scaleValue();
    let sx = stage.scrollLeft,
      sy = stage.scrollTop;
    if (view.restoreScroll) {
      // retour sur un onglet : on retrouve son défilement
      view.restoreScroll = false;
      sx = view.sx || 0;
      sy = view.sy || 0;
    }
    const doc = ctx.getDoc();
    const r = renderDocument(previewDoc || doc);
    stage.innerHTML = '';
    const wraps = [];
    r.pages.forEach((p) => {
      const wrap = h(
        'div',
        { class: 'pwrap', style: { width: PAGE.w * sc + 'px', height: PAGE.h * sc + 'px' } },
        h('span', { class: 'tag', textContent: p.key }),
        h('div', { class: 'pscale', style: { transform: `scale(${sc})` } }, p.el),
      );
      stage.append(wrap);
      wraps.push(wrap);
    });
    stage.scrollLeft = sx;
    stage.scrollTop = sy; // une retouche ne doit jamais faire sauter la page
    measure(r);
    ctx.overflows = r.overflows;
    ctx.overflowSecs = Object.fromEntries(r.overflows.flatMap((o) => o.secs.map((s) => [s.si, s.state])));
    r.overflows.forEach((o) =>
      showOverflow(
        wraps[o.page === 'recto' ? 0 : 1],
        r.pages.find((p) => p.key === o.page),
        o,
        sc,
      ),
    );
    markTree();
    spacing.draw();
    gauges.innerHTML = '';
    r.pages.forEach((p) => {
      const ratio = p.used / p.max,
        pct = Math.min(100, Math.round(ratio * 100)),
        label = t(p.key === 'recto' ? 'Remplissage du recto' : 'Remplissage du verso'),
        // alerte seulement quand le contenu dépasse vraiment la page (au-delà de 100 %)
        over = ratio > 1;
      gauges.append(
        h(
          'div',
          {
            class: 'gauge' + (over ? ' over' : ''),
            title: `${label} : ${Math.round(ratio * 100)} %`,
            role: 'img',
            'aria-label': `${label} : ${Math.round(ratio * 100)} %`,
          },
          h('span', { textContent: p.key === 'recto' ? 'Recto' : 'Verso' }),
          h('i', {}, h('b', { style: { width: pct + '%' } })),
          h('span', { textContent: Math.round(ratio * 100) + ' %' }),
        ),
      );
    });
    warnEl.innerHTML = '';
    r.warnings.forEach((w) => warnEl.append(h('div', { textContent: w })));
    if (r.overflows.length && !previewDoc) warnEl.append(saveRow(doc));
    r.overflows.forEach((o) => o.secs.forEach(({ si, state }) => warnEl.append(overflowRow(doc, o, si, state))));
    imgRows = [];
    imgAnchor = document.createComment('images'); // place des avertissements d'image (complétés quand les images sont lues)
    warnEl.append(imgAnchor);
    if (!previewDoc) showImageWarnings(r.pages.map((p) => p.el));
    if (!storage.ok)
      warnEl.append(
        h('div', {
          textContent:
            'Espace de stockage du navigateur plein : les dernières modifications ne sont pas enregistrées. Enregistrez le projet (.json) et allégez les images.',
        }),
      );
    alerts.update(r.overflows.length > 0 || !storage.ok);
    if (previewDoc) alerts.close(); // pendant un glisser-déposer : seul le nombre change
    if (ctx.hover) ctx.hover.hide();
    if (previewDoc && previewMark) stage.querySelectorAll(`[data-sel="${previewMark}"]`).forEach((n) => n.classList.add('drag-live'));
    selection.draw();
    watchLayout();
    drawnFns.forEach((fn) => fn(r));
  }

  /* ----- images sous 300 ppp à leur taille réelle (une colonne élargie, un autre mode de taille) ; imgimport.js ----- */
  let imgRows = [],
    imgAnchor = null;
  function showImageWarnings(pages) {
    const { list, pending } = imageWarnings(pages, { bleedDpi: (d) => analyzeHeaderImage(d.w, d.h).dpi });
    imgRows.forEach((n) => n.remove());
    imgRows = list.map(imageRow);
    if (imgAnchor && imgAnchor.isConnected) imgAnchor.after(...imgRows);
    alerts.update();
    /* images pas encore lues (nouveau fichier) : avertissement complété dès qu'elles le sont, sans redessiner la page */
    if (pending.length)
      Promise.all(pending).then(() => {
        if (pages[0] && pages[0].isConnected) showImageWarnings(pages);
      });
  }
  const imageRow = (w) =>
    h(
      'div',
      { class: 'ovf-row img-warn' },
      h('span', {
        class: 'ovf-txt',
        textContent: `${t(w.label)} — ${w.dpi} ${t('ppp')} : ${t(w.poor ? 'trop peu : l’image sera floue' : 'convient à l’écran, juste pour l’impression')} (300 ${t('ppp')})`,
      }),
      w.sel ? h('button', { type: 'button', class: 'mini', textContent: t('Aller à l’image'), onclick: () => goTo(w.sel) }) : null,
    );

  /* ----- dépassement : rien ne disparaît sans qu'on le voie ----- */
  /* Sous la page, le contenu coupé (estompé, hachuré) et un trait rouge à la limite ; uniquement dans l'aperçu : l'export PDF et l'aperçu 3D redessinent le document sans ce calque */
  function showOverflow(wrap, p, o, sc) {
    /* repère posé sous le bord de la feuille : jamais sur la page elle-même (les captures de la page restent celles du document) */
    wrap.append(
      h('div', { class: 'ovf-flag', style: { top: PAGE.h * sc + 'px' } }, h('span', { textContent: `${t('Dépasse de')} ${o.over} px` })),
    );
    /* le calque ne doit pas faire apparaître une barre de défilement (la largeur du panneau changerait, donc le zoom « Ajuster » et la page sauterait) :
       si l'aperçu ne défile pas encore, il se limite à la place qui reste sous la page */
    let hid = Math.min(o.hidden, 900); // au-delà, le calque s'arrête (le décompte reste exact dans l'avertissement)
    if (stage.scrollHeight <= stage.clientHeight + 1) {
      const room = stage.clientHeight - (wrap.getBoundingClientRect().bottom - stage.getBoundingClientRect().top) - 30;
      hid = Math.min(hid, Math.floor(room / sc));
    }
    if (!hid) return;
    const clone = p.el.cloneNode(true);
    clone.classList.add('ovf-clone');
    clone.removeAttribute('data-page');
    clone.querySelectorAll('[data-sel],[data-path],[id]').forEach((n) => {
      n.removeAttribute('data-sel');
      n.removeAttribute('data-path');
      n.removeAttribute('id');
    });
    Object.assign(clone.style, {
      position: 'absolute',
      left: '0',
      top: -PAGE.h + 'px',
      height: p.top + p.used + 'px',
      overflow: 'visible',
    });
    wrap.append(
      h(
        'div',
        { class: 'ovf', style: { top: PAGE.h * sc + 'px', width: PAGE.w * sc + 'px', height: hid * sc + 'px' }, 'aria-hidden': 'true' },
        h('div', { class: 'pscale', style: { transform: `scale(${sc})` } }, clone),
      ),
    );
  }
  /* Avertissement par section : son état, et de quoi y remédier (aller à la section, la déplacer sur l'autre page : annulable) */
  /* Le contenu dépasse : gagner de la place en un geste (espacement, interlignage, taille −5 %) ou ajuster la taille du texte (editor/fit.js) */
  function saveRow(doc) {
    const next = nextSaving(doc);
    return h(
      'div',
      { class: 'ovf-row ovf-save' },
      h('span', { class: 'ovf-txt', textContent: t('Le contenu dépasse de la page.') }),
      h('button', {
        type: 'button',
        class: 'mini',
        textContent: t('Gagner de la place'),
        title: next ? (next.pct ? `${t(next.label)} ${pctLabel(next.pct)}` : t(next.label)) : '',
        disabled: !next,
        onclick: () => saveSpace(ctx),
      }),
      h('button', { type: 'button', class: 'mini', textContent: t('Ajuster le texte pour tenir'), onclick: () => fitText(ctx) }),
    );
  }
  function overflowRow(doc, o, si, state) {
    const sec = doc.sections[si],
      other = o.page === 'recto' ? 'verso' : 'recto',
      name = stripMk(sec.title || '') || t('Section sans titre');
    return h(
      'div',
      { class: 'ovf-row' },
      h('span', {
        class: 'ovf-txt',
        textContent: `« ${name} » ${state === 'out' ? t('est entièrement hors de la page') : t('est coupée par le bas de la page')}`,
      }),
      h('button', { type: 'button', class: 'mini', textContent: t('Aller à la section'), onclick: () => goTo(`sec:${si}`) }),
      h('button', {
        type: 'button',
        class: 'mini',
        textContent: other === 'verso' ? t('La déplacer sur le verso') : t('La déplacer sur le recto'),
        onclick: () =>
          ctx.moved(
            () => `sec:${moveSection(ctx.getDoc(), si, null, false, other)}`,
            other === 'verso' ? 'Section déplacée sur le verso.' : 'Section déplacée sur le recto.',
          ),
      }),
    );
  }
  /* « Aller à… » : la liste se referme pour laisser voir l'élément sélectionné */
  const goTo = (sel) => {
    alerts.close();
    ctx.select(sel);
  };
  /* Pastille d'alerte sur les sections touchées dans l'arbre (le dessin de l'arbre précède la mesure : on pose les pastilles après) */
  function markTree() {
    const tree = ctx.treeEl;
    if (!tree) return;
    tree.querySelectorAll('.tn-ovf').forEach((n) => n.remove());
    for (const [si, state] of Object.entries(ctx.overflowSecs || {})) {
      const row = tree.querySelector(`.tn[data-path="sec:${si}"]`);
      if (!row) continue;
      const msg = state === 'out' ? t('Entièrement hors de la page') : t('Coupée par le bas de la page');
      const b = ico('alert-triangle');
      b.classList.add('tn-ovf');
      b.title = msg;
      b.setAttribute('role', 'img');
      b.setAttribute('aria-label', msg);
      row.querySelector('.tn-lab').after(b);
    }
  }
  ctx.markTree = markTree;

  /* La mise en page peut bouger après coup (polices, images) : filigrane et cadre suivent */
  let layRaf = 0;
  const layoutObs = new ResizeObserver(() => {
    cancelAnimationFrame(layRaf);
    layRaf = requestAnimationFrame(() => {
      spacing.draw();
      selection.draw();
    });
  });
  const watchLayout = () => {
    layoutObs.disconnect();
    stage.querySelectorAll('.page:not(.ovf-clone) .content, .page:not(.ovf-clone) .hd').forEach((c) => layoutObs.observe(c));
  };

  const schedule = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  };

  /* Aperçu d'un réglage en cours (fenêtre des styles de texte) : `doc` est dessiné à la place du document sans le modifier ;
     null = retour au vrai document. `ctx.onDrawn(fn)` : appelé après chaque dessin (rend la fonction de désabonnement). */
  ctx.previewAs = (c) => {
    previewDoc = c || null;
    previewMark = null;
    schedule();
  };
  ctx.onDrawn = (fn) => {
    drawnFns.add(fn);
    return () => drawnFns.delete(fn);
  };
  ctx.schedule = schedule;
  ctx.shown = () => previewDoc || ctx.getDoc();
  ctx.previewing = () => !!previewDoc;
  ctx.previewMark = () => previewMark;
  /* Aperçu en direct d'un déplacement : `fn(copie)` l'applique à une copie du document et renvoie le chemin à repérer ; null = retour au vrai document */
  ctx.preview = (fn) => {
    if (!fn) {
      if (previewDoc) {
        previewDoc = null;
        previewMark = null;
        schedule();
      }
      return;
    }
    const c = JSON.parse(JSON.stringify(ctx.getDoc()));
    previewMark = fn(c);
    previewDoc = c;
    schedule();
  };

  return {
    schedule,
    scaleValue,
    getZoom: zoomOf,
    setZoom: (v) => {
      ctx.tab().view.zoom = v;
      ctx.viewChanged();
    },
    /* redessin immédiat (zoom à la molette) */
    drawNow: () => {
      cancelAnimationFrame(raf);
      draw();
    },
  };
}

/* Alertes de l'aperçu : une pastille (nombre) dans la barre à hauteur fixe, la liste `#warnings` en surimpression sous la barre.
   Rien de ce qui apparaît ou disparaît ne change la taille de `#stage` (sinon la page saute, surtout pendant un glisser-déposer).
   La liste ne s'ouvre jamais d'elle-même ; elle se ferme par Échap, un clic ailleurs ou la pastille. */
function alertBadge(list) {
  const count = h('span', { class: 'alert-n' });
  const btn = h(
    'button',
    { type: 'button', id: 'warnBadge', class: 'alert-badge none', 'aria-expanded': 'false', 'aria-controls': 'warnings' },
    ico('alert-triangle'),
    count,
  );
  document.getElementById('gauges').after(btn);
  list.hidden = true;
  list.setAttribute('role', 'region');
  let severe = false;
  const isOpen = () => !list.hidden;
  const close = () => {
    if (!isOpen()) return;
    list.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  };
  const open = () => {
    /* calée sous la pastille, sans sortir de la zone d'aperçu (largeur bornée en CSS) */
    const wrap = list.offsetParent || list.parentElement;
    const room = wrap.clientWidth - 14;
    list.hidden = false;
    list.style.top = btn.parentElement.offsetTop + btn.parentElement.offsetHeight + 6 + 'px';
    list.style.left = Math.max(14, Math.min(btn.offsetLeft, room - list.offsetWidth)) + 'px';
    btn.setAttribute('aria-expanded', 'true');
  };
  btn.addEventListener('click', () => (isOpen() ? close() : open()));
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !isOpen()) return;
      e.preventDefault();
      e.stopPropagation(); // Échap ferme la liste, pas la sélection
      close();
      btn.focus();
    },
    true,
  );
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (isOpen() && !list.contains(e.target) && !btn.contains(e.target)) close();
    },
    true,
  );
  /* nombre d'alertes : chaque ligne de la liste, sauf l'en-tête « Le contenu dépasse » (ses sections sont comptées) */
  function update(sev) {
    if (sev !== undefined) severe = sev;
    const n = [...list.children].filter((c) => !c.classList.contains('ovf-save')).length;
    count.textContent = String(n);
    const label = `${t('Alertes')} : ${n}`;
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.classList.toggle('over', severe);
    list.setAttribute('aria-label', t('Alertes'));
    btn.classList.toggle('none', !n); // gardée dans la barre, invisible : sa venue ne change ni la hauteur de la barre ni la place des réglages voisins
    if (!n) close();
  }
  return { update, close };
}
