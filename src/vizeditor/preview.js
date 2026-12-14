/* Éditeur de dataviz — aperçu : rendu à la largeur choisie (et miniature de l'onglet Données), zoom,
   interactions à la souris (choix de couleur d'un élément, glisser propre au type, réordonner, clic sur un libellé).
   `E` = état partagé de l'éditeur ouvert (vizeditor.js). */
import { paletteOptions } from '../editor.js';
import { paletteOf } from '../tokens.js';
import { renderCtx } from '../renderctx.js';
import { VIZ_TYPES, renderVizFull } from '../viz/index.js';
import { startReorder } from '../vizreorder.js';
import { startLegendDrag, canDragLegend } from './legenddrag.js';
import { h } from '../render.js';
import { t } from '../i18n.js';
import { S, openColorPop, getPath, setPath, delPath } from './shared.js';

export function makePreview(E) {
  const { col, doc, ui, bg, root, sheet, holder, scaler, stage, miniHold, hint } = E;

  function scale() {
    if (E.zoom !== 'fit') return parseFloat(E.zoom);
    /* « Ajuster » : la feuille tient en entier dans la zone (largeur ET hauteur), donc ni défilement ni rognage */
    if (stage.clientHeight < 50) return 1;
    const cs = getComputedStyle(stage),
      aw = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
      ah = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    return Math.max(0.1, Math.min(2, aw / (E.width + 48), ah / Math.max(1, sheet.offsetHeight)));
  }
  function draw() {
    const width = E.width;
    const r = renderVizFull(col.viz, width, {
      locale: doc.locale || 'en-GB',
      ui,
      pal: paletteOf(doc.theme, doc.colors),
      fillH: S.availH,
      rc: renderCtx(doc).forType('viz'),
    });
    holder.innerHTML = '';
    if (r && r.node) {
      holder.append(r.node);
      E.meta = r.meta || null;
      E.off = r.off || null;
      E.svgW = width;
    }
    hiliteSel();
    if (E.label.isOpen()) E.label.build(); // libellé choisi : sa barre suit le nouveau dessin
    if (miniHold.isConnected) drawMini();
    const vt = VIZ_TYPES[col.viz.kind];
    const hintMsg =
      vt && vt.editHint
        ? vt.editHint
        : holder.querySelector('[data-reorder]')
          ? 'Glisser un élément pour changer son ordre : les autres se réajustent en gardant des écarts proportionnels.'
          : vt && vt.edit
            ? 'Cliquer un segment ou un libellé pour le sélectionner · glisser l’anneau pour le tourner · glisser un libellé (verticalement, ou de l’autre côté) · glisser le point blanc pour déplacer l’ancrage du trait'
            : '';
    /* légende déplaçable (legenddrag.js) : le dire à la suite */
    const lgMsg =
      holder.querySelector('svg g.lg') && canDragLegend(col.viz.kind, col.viz.opts)
        ? t('Glisser la légende pour la déplacer (Alt : sans aimants)')
        : '';
    hint.textContent = [hintMsg && t(hintMsg), lgMsg].filter(Boolean).join(' · ');
    sheet.style.width = width + 48 + 'px';
    holder.style.width = width + 'px';
    stage.classList.toggle('fit', E.zoom === 'fit');
    const k = E.hold ? E.hold.k : scale();
    scaler.style.transform = E.hold ? `translate(${E.hold.tx}px, ${E.hold.ty}px) scale(${k})` : `scale(${k})`;
    scaler.style.marginBottom = sheet.offsetHeight * (k - 1) + 'px';
    scaler.style.marginRight = (width + 48) * (k - 1) + 'px';
    if (E.hold) holdView(k);
  }
  /* Pendant un glissement dans l'aperçu (tourner l'anneau, déplacer un libellé…), le dessin change de hauteur (un libellé change
     de colonne) : « Ajuster » changerait l'échelle et la zone recentrerait la feuille, l'anneau bougerait sous la souris et l'angle lu
     aussi, d'où un tremblement. On garde donc l'échelle du début du geste et on décale la feuille pour que le centre du dessin
     (centre de l'anneau, du sunburst) reste au même endroit de l'écran. */
  function holdView(k) {
    const svg = holder.querySelector('svg'),
      m = E.meta || {};
    if (!svg) return;
    const r = svg.getBoundingClientRect(),
      off = E.off || { x: 0, y: 0 },
      x = r.left + ((+m.cx || 0) + off.x) * k,
      y = r.top + ((+m.cy || 0) + off.y) * k,
      H = E.hold;
    if (!H.at) {
      H.at = { x, y };
      return;
    }
    H.tx += H.at.x - x;
    H.ty += H.at.y - y;
    scaler.style.transform = `translate(${H.tx}px, ${H.ty}px) scale(${k})`;
  }
  /* Aperçu réduit du panneau de l'onglet Données : la dataviz à la largeur choisie, mise à l'échelle du panneau */
  function drawMini() {
    const width = E.width;
    const r = renderVizFull(col.viz, width, {
      locale: doc.locale || 'en-GB',
      pal: paletteOf(doc.theme, doc.colors),
      fillH: S.availH,
      rc: renderCtx(doc).forType('viz'),
    });
    miniHold.innerHTML = '';
    if (!r || !r.node) return;
    const k = Math.min(1, 270 / (width + 48)),
      box = h(
        'div',
        {
          class: 'page viz-sheet ve-mini-sheet',
          style: {
            width: width + 48 + 'px',
            transform: `scale(${k})`,
            transformOrigin: '0 0',
            background: bg && bg !== 'none' ? `var(--c-${bg})` : '#fff',
          },
        },
        h('div', { class: 'col col-viz', style: { width: width + 'px' } }, r.node),
      );
    miniHold.append(h('div', { class: 've-mini-box' }, box));
    requestAnimationFrame(() => {
      miniHold.firstChild.style.height = Math.ceil(box.offsetHeight * k) + 'px';
    });
  }

  /* ----- interactions souris ----- */
  const api = {
    ui,
    select(i) {
      ui.sel = i;
      E.focusItem(`segments.${i}`);
    },
    redraw: () => E.changed(),
    meta: () => E.meta, // dessin en cours (centre de l'anneau…) : lu à chaque mouvement d'un glissement
  };
  let drag = null;
  const toPt = (e) => {
    const svg = holder.querySelector('svg');
    if (!svg) return { x: 0, y: 0 };
    const r = svg.getBoundingClientRect(),
      k = r.width / (+svg.getAttribute('width') || E.svgW) || 1,
      off = E.off || { x: 0, y: 0 }; // graphique décalé par une légende posée à sa gauche (viz/legendplace.js)
    return { x: (e.clientX - r.left) / k - off.x, y: (e.clientY - r.top) / k - off.y };
  };
  /* Clic sur un élément (barre, segment, point…) : choisir sa couleur. Un glissement (réordonner, tourner) n'ouvre rien. */
  let suppressClick = false,
    dragMoved = false,
    down0 = null;
  const bases = new Map();
  const selEls = new Set(); // éléments choisis (chemins `data-color`) : Maj ou Cmd + clic pour en ajouter
  const hiliteSel = () =>
    holder.querySelectorAll('[data-color]').forEach((n) => {
      if (selEls.has(n.getAttribute('data-color'))) {
        n.setAttribute('stroke', '#F28C28');
        n.setAttribute('stroke-width', 2.4);
      }
    });
  /* chemin d'une couleur : `a.b.c` dans les réglages, ou `ncolor:<nom>` = couleur d'un nœud calculé (sankey : `opts.nodeColors[nom].color`) */
  const colorGet = (o, p) => (p.startsWith('ncolor:') ? ((o.nodeColors || {})[p.slice(7)] || {}).color : getPath(o, p.split('.')));
  const colorSet = (o, p, key) => {
    if (!p.startsWith('ncolor:')) return setPath(o, p.split('.'), key);
    o.nodeColors = { ...(o.nodeColors || {}), [p.slice(7)]: { color: key } };
  };
  const colorAt = (ev) => {
    /* forme sous le pointeur, ou son groupe qui porte la couleur (pictogrammes : `<g data-color>` autour des tracés) */
    const n = document
      .elementsFromPoint(ev.clientX, ev.clientY)
      .map((x) => (x.closest ? x.closest('[data-color]') : null))
      .find((x) => x && holder.contains(x));
    if (!n) {
      if (selEls.size) {
        selEls.clear();
        draw();
      }
      return;
    }
    const path = n.getAttribute('data-color'),
      base = n.getAttribute('data-color-base');
    if (ev.shiftKey || ev.metaKey || ev.ctrlKey) {
      if (selEls.has(path)) selEls.delete(path);
      else selEls.add(path);
    } else {
      selEls.clear();
      selEls.add(path);
    }
    bases.set(path, base);
    draw();
    if (!selEls.size) return;
    const o = col.viz.opts,
      first = [...selEls][0];
    const cur = colorGet(o, first) || (bases.get(first) && getPath(o, bases.get(first).split('.')));
    openColorPop(root, ev.clientX, ev.clientY, cur, paletteOptions(doc), {
      series: [...selEls].some((p) => bases.get(p)),
      onPick: (key, whole) => {
        selEls.forEach((p) => {
          const b = bases.get(p);
          if (whole && b) {
            setPath(o, b.split('.'), key);
            const j = p.split('.').pop();
            (o.rows || []).forEach((r) => {
              if (r.colors) delete r.colors[j];
            });
          } else colorSet(o, p, key);
        });
        E.fctx.restructure();
      },
      onReset: () => {
        selEls.forEach((p) => {
          if (bases.get(p)) delPath(o, p.split('.'));
        });
        E.fctx.restructure();
      },
    });
  };
  /** clic dans l'aperçu : un libellé ouvre sa barre de mise en forme, sinon le choix de couleur de l'élément */
  const pickAt = (ev) => {
    const at = document.elementsFromPoint(ev.clientX, ev.clientY),
      n = at.find((x) => x.closest && x.closest('[data-text]'));
    /* étiquette déplaçable (labGrip, viz/placement.js) : son fond saisissable mène à son texte */
    const grip = !n && at.map((x) => x.closest && x.closest('[data-hit^="lab:"]')).find(Boolean);
    const tn = n ? n.closest('[data-text]') : grip && grip.querySelector('[data-text]');
    if (tn && holder.contains(tn)) {
      if (selEls.size) {
        selEls.clear();
        draw();
      }
      E.label.open(tn);
      return;
    }
    if (E.label.isOpen()) E.label.close();
    colorAt(ev);
  };
  stage.addEventListener('click', (e) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    pickAt(e);
  });
  stage.addEventListener('scroll', () => E.label.isOpen() && E.label.place());
  stage.addEventListener('pointerdown', (e) => {
    suppressClick = false;
    dragMoved = false;
    down0 = { x: e.clientX, y: e.clientY };
    /* glisser la légende (aimants, placement : legenddrag.js) ; sans glissement, le clic garde son effet */
    const lgn = e.target.closest && e.target.closest('g.lg');
    if (
      lgn &&
      e.button === 0 &&
      holder.contains(lgn) &&
      startLegendDrag(e, lgn, {
        kind: col.viz.kind,
        opts: col.viz.opts,
        holder,
        redraw: draw,
        done: (ch) => {
          suppressClick = true;
          if (ch) E.fctx.restructure();
          else draw();
        },
      })
    )
      return;
    /* réordonner à la souris (barres, lignes, frise, pictogrammes, liste) : voir vizreorder.js */
    const rn = e.target.closest && e.target.closest('[data-reorder]');
    if (
      rn &&
      e.button === 0 &&
      startReorder(e, rn, {
        opts: col.viz.opts,
        root: holder,
        redraw: draw,
        click: (ev) => {
          suppressClick = true;
          pickAt(ev);
        },
        done: (ch) => {
          if (ch) {
            suppressClick = true;
            E.changed();
          } else draw();
        },
      })
    )
      return;
    const vt = VIZ_TYPES[col.viz.kind];
    const n = e.target.closest && e.target.closest('[data-hit]');
    if (!vt || !vt.edit || !n || e.button !== 0) {
      if (vt && vt.edit && ui.sel !== -1 && !n) {
        ui.sel = -1;
        draw();
        E.focusItem('none');
      }
      return;
    }
    const [kind, i] = n.getAttribute('data-hit').split(':');
    drag = vt.edit.start({ kind, i: +i }, col.viz.opts, E.meta, api, toPt(e));
    if (drag) {
      E.hold = { k: scale(), tx: 0, ty: 0, at: null }; // cadrage figé pendant le geste (holdView)
      e.preventDefault();
      stage.setPointerCapture(e.pointerId);
    }
    draw();
  });
  stage.addEventListener('pointermove', (e) => {
    if (drag) {
      if (down0 && Math.hypot(e.clientX - down0.x, e.clientY - down0.y) > 3) dragMoved = true;
      drag.move(toPt(e));
    }
  });
  const up = (e) => {
    if (!drag) return;
    const moved = dragMoved;
    if (moved) suppressClick = true;
    const d = drag;
    drag = null;
    if (d.end) d.end();
    ui.drag = null;
    ui.sides = null; // côtés gardés pendant la rotation (viz/sticky.js)
    E.hold = null;
    E.changed();
    /* appui sans glissement sur une zone de glisser (niveau d'une ligne, segment de l'anneau…) : l'aperçu a été redessiné à
       l'appui, le navigateur n'enverra pas de clic ; c'est donc un clic (barre du libellé, choix de couleur) */
    if (!moved && e && e.type === 'pointerup') {
      suppressClick = true;
      pickAt(e);
    }
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);

  return { draw, drawMini, scale };
}
