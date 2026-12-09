/* Grille de données des dataviz — déplacement d'une ligne ou d'une colonne à la poignée (`trackDrag`). */
import { h } from '../render.js';

/* ---------- Glisser-déposer d'une ligne ou d'une colonne de la grille (poignée) ----------
   Même geste que partout (editor/dnd.js) : au-delà de 5 px, la ligne (ou colonne) prise suit le pointeur avec une ombre, les autres
   glissent en direct pour lui faire place (animation), sa place d'arrivée est en pointillés ; relâcher valide, Échap annule ;
   un clic simple n'est jamais un glissement. `items[i]` = éléments de la ligne (ou colonne) i. */
export function trackDrag(e, { axis, from, items, onDrop }) {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  const y = axis === 'y',
    rects = items.map((els) => els[0].getBoundingClientRect()),
    pos = (i) => (y ? rects[i].top : rects[i].left),
    size = (i) => (y ? rects[i].height : rects[i].width),
    mid = (i) => pos(i) + size(i) / 2,
    p0 = y ? e.clientY : e.clientX,
    x0 = e.clientX,
    y0 = e.clientY;
  let active = false,
    to = from,
    ghost = null;
  const all = items.flat();
  const activate = () => {
    active = true;
    document.body.classList.add('dragging');
    /* l'objet pris : copie des cellules, à leur taille, dans un tableau flottant */
    const r = rects[from],
      grid = h('div', {
        class: 'dg-ghost-grid',
        style: {
          /* ligne : une piste par cellule, à sa largeur ; colonne : une piste par cellule, à sa hauteur */
          [y ? 'gridTemplateColumns' : 'gridTemplateRows']: (y ? [...items[from][0].children] : items[from])
            .map((el) => (y ? el.getBoundingClientRect().width : el.getBoundingClientRect().height) + 'px')
            .join(' '),
        },
      });
    if (y)
      items[from][0].querySelectorAll(':scope > td, :scope > th').forEach((c) => {
        const cl = c.cloneNode(true);
        c.querySelectorAll('input, textarea').forEach((inp, k) => {
          const q = cl.querySelectorAll('input, textarea')[k];
          if (q) q.setAttribute('value', inp.value);
        });
        grid.append(h('div', { class: 'dg-ghost-cell' }, ...cl.childNodes));
      });
    else
      items[from].forEach((c) => {
        const cl = c.cloneNode(true);
        c.querySelectorAll('input, textarea').forEach((inp, k) => {
          const q = cl.querySelectorAll('input, textarea')[k];
          if (q) q.setAttribute('value', inp.value);
        });
        grid.append(h('div', { class: 'dg-ghost-cell' }, ...cl.childNodes));
      });
    ghost = h(
      'div',
      { class: 'drag-obj dg-ghost', style: { width: (y ? r.width : size(from)) + 'px', left: r.left + 'px', top: r.top + 'px' } },
      grid,
    );
    document.body.append(ghost);
    all.forEach((el) => (el.style.transition = 'transform .16s ease'));
    items[from].forEach((el) => el.classList.add('dg-slot'));
  };
  const layout = () => {
    const sz = size(from);
    items.forEach((els, i) => {
      let d = 0;
      if (i === from) {
        for (let k = Math.min(from, to); k <= Math.max(from, to); k++) if (k !== from) d += (to > from ? 1 : -1) * size(k);
      } else if (to > from && i > from && i <= to) d = -sz;
      else if (to < from && i >= to && i < from) d = sz;
      els.forEach((el) => (el.style.transform = d ? `translate${y ? 'Y' : 'X'}(${d}px)` : ''));
    });
  };
  const move = (ev) => {
    if (!active) {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      activate();
    }
    const d = (y ? ev.clientY : ev.clientX) - p0;
    ghost.style.transform = `translate${y ? 'Y' : 'X'}(${d}px)`;
    const c = mid(from) + d;
    let t = from;
    for (let i = 0; i < items.length; i++) {
      if (i < from && c < mid(i)) t = Math.min(t, i);
      if (i > from && c > mid(i)) t = Math.max(t, i);
    }
    if (t !== to) {
      to = t;
      layout();
    }
  };
  const end = (commit) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('keydown', key, true);
    document.body.classList.remove('dragging');
    if (ghost) ghost.remove();
    all.forEach((el) => {
      el.style.transition = '';
      el.style.transform = '';
      el.classList.remove('dg-slot');
    });
    if (active && commit && to !== from) onDrop(to);
  };
  const up = () => end(true),
    cancel = () => end(false),
    key = (ev) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopPropagation();
      end(false);
    };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('keydown', key, true);
}
