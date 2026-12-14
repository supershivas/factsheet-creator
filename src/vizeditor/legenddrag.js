/* Éditeur de dataviz — glisser la légende dans l'aperçu (placement : viz/legendplace.js).
   Un appui sur la légende ne devient un glissement qu'au-delà de 4 px : un clic simple garde son effet (barre du libellé, couleur).
   Aimants logiques sur une grille virtuelle : près d'un bord, la légende se range en haut ou en bas (alignée à gauche, au centre ou
   à droite selon le tiers visé) ou à gauche / à droite du graphique ; ailleurs, elle se pose librement sur le graphique, calée sur une
   grille de 6 × 6 (bords et centre compris). Sans aimants (réglage « Aimants… » décoché, ou Alt maintenue) : position libre, au pixel.
   Pendant le geste l'aperçu se redessine à chaque pas ; Échap annule (body.dragging : l'éditeur l'ignore). */
import { VIZ_TYPES } from '../viz/index.js';

const GRID = 6;
const EDGE = 0.1; // bande des bords (part de la largeur ou de la hauteur) où l'aimant range la légende
const KEYS = ['legendPos', 'legendAlign', 'legendVAlign', 'legendAt'];

/** positions permises par le type (liste « Position de la légende » ; `inside`, `end` : pas de légende séparée) */
function placesOf(kind, o) {
  const f = ((VIZ_TYPES[kind] || {}).fields || []).find((x) => x.k === 'legendPos');
  if (!f || (f.when && !f.when(o))) return null;
  return new Set(Object.keys(f.options || {}));
}

export const canDragLegend = (kind, o) => {
  const p = placesOf(kind, o);
  return !!p && p.size > 1;
};

/** `e` = appui sur la légende `lg` (g.lg de l'aperçu). Renvoie false si la légende ne se déplace pas dans ce type. */
export function startLegendDrag(e, lg, { kind, opts, holder, redraw, done }) {
  const places = placesOf(kind, opts);
  if (!places || places.size < 2) return false;
  const svg0 = lg.ownerSVGElement;
  if (!svg0) return false;
  const B = svg0.getBoundingClientRect(), // repère figé : les bandes des bords ne bougent pas pendant que l'aperçu se redessine
    l0 = lg.getBoundingClientRect(),
    grab = { x: e.clientX - l0.left, y: e.clientY - l0.top },
    saved = Object.fromEntries(KEYS.map((k) => [k, opts[k]])),
    x0 = e.clientX,
    y0 = e.clientY;
  let on = false,
    guide = null;

  const current = () => holder.querySelector('svg g.lg');
  const target = (ev) => {
    const px = (ev.clientX - B.left) / B.width,
      py = (ev.clientY - B.top) / B.height,
      third = (v, a, b, c) => (v < 1 / 3 ? a : v > 2 / 3 ? c : b),
      snap = opts.legendSnap !== false && !ev.altKey;
    if (snap || !places.has('free')) {
      if (py < EDGE && places.has('top')) return { legendPos: 'top', legendAlign: third(px, 'left', 'center', 'right') };
      if (py > 1 - EDGE && places.has('bottom')) return { legendPos: 'bottom', legendAlign: third(px, 'left', 'center', 'right') };
      if (px < EDGE && places.has('left')) return { legendPos: 'left', legendVAlign: third(py, 'top', 'middle', 'bottom') };
      if (px > 1 - EDGE && places.has('right')) return { legendPos: 'right', legendVAlign: third(py, 'top', 'middle', 'bottom') };
      if (!places.has('free')) return { legendPos: py < 0.5 && places.has('top') ? 'top' : 'bottom' };
    }
    /* libre : coin haut gauche de la légende, en part de la course possible dans le graphique tel qu'il est dessiné */
    const svg = holder.querySelector('svg'),
      R = svg ? svg.getBoundingClientRect() : B,
      cur = current(),
      L = cur ? cur.getBoundingClientRect() : l0,
      gx = Math.min(grab.x, L.width),
      gy = Math.min(grab.y, L.height),
      fit = (v, span) => Math.max(0, Math.min(1, span > 0 ? v / span : 0)),
      round = (v) => (snap ? Math.round(v * GRID) / GRID : Math.round(v * 1000) / 1000);
    return {
      legendPos: 'free',
      legendAt: [round(fit(ev.clientX - gx - R.left, R.width - L.width)), round(fit(ev.clientY - gy - R.top, R.height - L.height))],
    };
  };
  /* repère visuel : grille virtuelle et bande visée, posés sur le repère figé */
  const showGuide = (tg, snap) => {
    if (!guide) {
      guide = document.createElement('div');
      guide.className = 've-lgrid';
      Object.assign(guide.style, { left: B.left + 'px', top: B.top + 'px', width: B.width + 'px', height: B.height + 'px' });
      document.body.append(guide);
    }
    guide.classList.toggle('free', tg.legendPos === 'free');
    guide.classList.toggle('nosnap', !snap);
    guide.dataset.zone = tg.legendPos;
  };
  const apply = (tg) => {
    for (const k of KEYS) if (k in tg) opts[k] = tg[k];
    if (tg.legendPos !== 'free') delete opts.legendAt;
    redraw();
  };
  const move = (ev) => {
    if (!on) {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) <= 4) return;
      on = true;
      document.body.classList.add('dragging');
      document.body.style.cursor = 'grabbing';
    }
    ev.preventDefault();
    const tg = target(ev);
    showGuide(tg, opts.legendSnap !== false && !ev.altKey);
    apply(tg);
  };
  const stop = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    window.removeEventListener('keydown', esc, true);
    document.body.classList.remove('dragging');
    document.body.style.cursor = '';
    if (guide) guide.remove();
  };
  const up = () => {
    stop();
    if (on) done(KEYS.some((k) => JSON.stringify(opts[k]) !== JSON.stringify(saved[k])));
  };
  const esc = (ev) => {
    if (ev.key !== 'Escape' || !on) return;
    ev.stopPropagation();
    ev.preventDefault();
    for (const k of KEYS) {
      if (saved[k] === undefined) delete opts[k];
      else opts[k] = saved[k];
    }
    stop();
    redraw();
    done(false);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  window.addEventListener('keydown', esc, true);
  return { dragging: () => on };
}
