import { h } from '../render.js';
import { t } from '../i18n.js';
import { isReadOnly } from '../writer.js';

/* Bulles pas à pas ancrées sur l'interface : moteur commun de la visite guidée (tour.js) et du « Me montrer » des guides du centre
   d'aide (helpcenter.js). Sans dépendance.
   - Une étape : { sel | find(), side ('right' | 'left' | 'below' | 'inside'), title, text } (textes = clés françaises du dictionnaire) ;
     `find` rend l'élément visé (menu de l'en-tête retrouvé par son libellé…) ; `prep()` facultatif, appelé avant l'étape
     (sélectionner un élément pour que sa carte soit à l'écran). Cible absente ou masquée : bulle au centre, sans anneau.
   - Éléments flottants (`position: fixed`, z-index 60-61 : sous le bandeau de lecture seule) hors des pages, jamais exportés ;
     la bulle reste dans la fenêtre visible, l'anneau est rogné à la zone d'aperçu quand la cible y est.
   - Clavier : ← / → précédent / suivant, Échap passe ; interceptés en capture (ni l'éditeur ni les réglages ne les reçoivent).
   - Jamais en lecture seule ; s'arrête si l'accueil (`stopIf`), une fenêtre (`dialog`) ou un éditeur (dataviz, tableau) apparaît. */
const GAP = 12,
  MARGIN = 8;

const visible = (el) => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

/** Lance une série de bulles ; renvoie `{ close }` (ou null si rien ne peut être montré). `onClose(done)` : `done` = parcourue jusqu'au bout. */
export function runBubbles({ steps, label = 'Visite guidée', stopIf = () => false, onClose = () => {} }) {
  if (!steps.length || isReadOnly()) return null;
  let i = 0,
    closed = false;
  const ring = h('div', { class: 'tour-ring', 'aria-hidden': 'true' });
  const count = h('span', { class: 'tour-count' });
  const title = h('strong', { class: 'tour-title' });
  const text = h('p', { class: 'tour-text' });
  const skip = h('button', { type: 'button', class: 'tour-skip', textContent: t('Passer'), onclick: () => close(false) });
  const prev = h('button', { type: 'button', class: 'tour-prev', textContent: t('Précédent'), onclick: () => go(-1) });
  const next = h('button', { type: 'button', class: 'primary tour-next', onclick: () => go(1) });
  const bubble = h(
    'div',
    { class: 'tour-bubble', role: 'dialog', 'aria-label': t(label), 'aria-live': 'polite', tabindex: '-1' },
    h('div', { class: 'tour-head' }, count, skip),
    title,
    text,
    h('div', { class: 'tour-acts' }, prev, next),
  );
  document.body.append(ring, bubble);

  const target = () => {
    const step = steps[i];
    const el = step.find ? step.find() : document.querySelector(step.sel);
    return visible(el) ? el : null;
  };
  const place = () => {
    const step = steps[i];
    const el = target();
    if (!el) {
      ring.style.display = 'none';
      bubble.style.left = bubble.style.top = '50%'; // cible absente (fenêtre très étroite, panneau replié) : bulle au centre
      bubble.style.transform = 'translate(-50%, -50%)';
      return;
    }
    bubble.style.transform = '';
    ring.style.display = '';
    const r = el.getBoundingClientRect();
    const area = el.closest('#stage') ? document.getElementById('stage').getBoundingClientRect() : null;
    const vr = area
      ? {
          left: Math.max(r.left, area.left),
          top: Math.max(r.top, area.top),
          right: Math.min(r.right, area.right),
          bottom: Math.min(r.bottom, area.bottom),
        }
      : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    Object.assign(ring.style, {
      left: vr.left + 'px',
      top: vr.top + 'px',
      width: Math.max(0, vr.right - vr.left) + 'px',
      height: Math.max(0, vr.bottom - vr.top) + 'px',
    });
    const bw = bubble.offsetWidth,
      bh = bubble.offsetHeight,
      W = window.innerWidth,
      H = window.innerHeight;
    let x, y;
    if (step.side === 'right') ((x = vr.right + GAP), (y = vr.top + GAP));
    else if (step.side === 'left') ((x = vr.left - bw - GAP), (y = vr.top + GAP));
    else if (step.side === 'below') ((x = vr.left), (y = vr.bottom + GAP));
    else ((x = (vr.left + vr.right) / 2 - bw / 2), (y = vr.top + (vr.bottom - vr.top) / 3));
    x = Math.min(Math.max(MARGIN, x), Math.max(MARGIN, W - bw - MARGIN));
    y = Math.min(Math.max(MARGIN, y), Math.max(MARGIN, H - bh - MARGIN));
    bubble.style.left = x + 'px';
    bubble.style.top = y + 'px';
  };

  function show() {
    const step = steps[i];
    if (step.prep) step.prep();
    count.textContent = `${i + 1} / ${steps.length}`;
    title.textContent = t(step.title);
    text.textContent = t(step.text);
    prev.hidden = i === 0;
    next.textContent = t(i === steps.length - 1 ? 'Terminer' : 'Suivant');
    place();
    /* la cible peut apparaître après un dessin (carte qui s'ouvre, panneau reconstruit) : on se recale une fois */
    requestAnimationFrame(() => !closed && place());
    next.focus({ preventScroll: true });
  }
  function go(d) {
    const n = i + d;
    if (n < 0) return;
    if (n >= steps.length) return close(true);
    i = n;
    show();
  }
  const onKey = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    if (k !== 'Escape' && k !== 'ArrowRight' && k !== 'ArrowLeft') return;
    e.preventDefault();
    e.stopPropagation();
    if (k === 'Escape') close(false);
    else go(k === 'ArrowRight' ? 1 : -1);
  };
  const onResize = () => place();
  const stage = document.getElementById('stage');
  /* l'accueil, une fenêtre ou un éditeur qui s'ouvre, ou le passage en lecture seule : on s'arrête (rien ne se superpose) */
  const watch = setInterval(() => {
    if (stopIf() || isReadOnly() || document.querySelector('dialog[open], .ve')) close(false);
  }, 400);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize);
  if (stage) stage.addEventListener('scroll', onResize);

  function close(done) {
    if (closed) return;
    closed = true;
    clearInterval(watch);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize);
    if (stage) stage.removeEventListener('scroll', onResize);
    ring.remove();
    bubble.remove();
    onClose(!!done);
  }
  show();
  return { close: () => close(false) };
}

/** Bouton d'un menu de l'en-tête retrouvé par son libellé français (l'en-tête est traduit : on passe par l'ordre de `FS_UI.menus`) */
export function menuButton(label) {
  const menus = (window.FS_UI && window.FS_UI.menus) || [];
  const i = menus.findIndex((m) => m.label === label);
  return i < 0 ? null : document.querySelectorAll('.app-menus .menu-btn')[i] || null;
}
