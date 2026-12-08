import { t } from '../i18n.js';

/* Poignée de largeur entre deux cellules voisines (colonnes d'une sous-section, chiffres clés, colonnes d'un tableau) :
   glisser la poignée `i` règle en direct les fractions des cellules i et i + 1 (collées aux douzièmes), les autres ne bougent pas.
   cells = éléments dont on lit les largeurs ; scale = pixels écran par unité (zoom de l'aperçu ou de l'éditeur) ;
   apply(fractions) range les fractions, live() redessine, done() après un vrai glissement (un clic simple n'est jamais un geste). */
export function dragSplit(e, i, cells, { scale = 1, min = 0.1, apply, live, done }) {
  const ws = cells.map((c) => c.getBoundingClientRect().width / scale),
    sum = ws.reduce((a, b) => a + b, 0) || 1,
    f0 = ws.map((w) => w / sum),
    px = e.clientX;
  let moved = false;
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();
  document.body.style.cursor = 'col-resize';
  const move = (ev) => {
    moved = true;
    const pair = f0[i] + f0[i + 1],
      before = f0.slice(0, i).reduce((a, b) => a + b, 0);
    let b = before + f0[i] + (ev.clientX - px) / scale / sum;
    const snap = Math.round(b * 12) / 12;
    if (Math.abs(b - snap) < 0.014) b = snap;
    b = Math.max(before + min, Math.min(before + pair - min, b));
    const f = f0.slice();
    f[i] = b - before;
    f[i + 1] = before + pair - b;
    apply(f.map((v) => Math.round(v * 1000) / 1000));
    if (live) live();
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    document.body.style.cursor = '';
    if (moved && done) done();
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

/* Largeur d'un panneau latéral réglable à la poignée : glisser l'arête règle `--tree-w` sur .app (min / max en pixels),
   mémorisée dans le localStorage (préférence d'affichage, hors export). La largeur par défaut reste celle du CSS. */
const TREE_W_KEY = 'factsheet-creator-tree-w';
export const TREE_W = { min: 200, max: 520 };
export function initTreeWidth(app) {
  const apply = (w) => app.style.setProperty('--tree-w', Math.round(w) + 'px');
  try {
    const w = Number(localStorage.getItem(TREE_W_KEY));
    if (w >= TREE_W.min && w <= TREE_W.max) apply(w);
  } catch (e) {
    /* voulu : préférence d'affichage, stockage indisponible */
  }
  const grip = document.createElement('div');
  grip.className = 'tree-grip';
  const tip = t('Glisser : largeur du panneau de gauche · double-clic : largeur d’origine');
  grip.title = tip;
  grip.setAttribute('aria-label', tip);
  grip.setAttribute('role', 'separator');
  grip.setAttribute('aria-orientation', 'vertical');
  grip.addEventListener('dblclick', () => {
    app.style.removeProperty('--tree-w');
    try {
      localStorage.removeItem(TREE_W_KEY);
    } catch (e) {
      /* voulu : préférence d'affichage */
    }
  });
  grip.addEventListener('pointerdown', (e) => {
    const tree = app.querySelector('.tree'),
      x0 = e.clientX,
      w0 = tree.getBoundingClientRect().width;
    let w = w0;
    e.preventDefault();
    document.body.style.cursor = 'col-resize';
    grip.classList.add('on');
    const move = (ev) => {
      w = Math.max(TREE_W.min, Math.min(TREE_W.max, w0 + ev.clientX - x0));
      apply(w);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.style.cursor = '';
      grip.classList.remove('on');
      try {
        if (w !== w0) localStorage.setItem(TREE_W_KEY, String(Math.round(w)));
      } catch (e) {
        /* voulu : préférence d'affichage, stockage plein */
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
  app.append(grip);
  return grip;
}
