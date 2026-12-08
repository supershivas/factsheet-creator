import { quiet } from '../../js/errlog.js';
import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { isReadOnly } from '../writer.js';

/* Visite guidée : 4 bulles ancrées (arborescence, aperçu, panneau de droite, Fichier › Exporter en PDF), sans dépendance.
   - Montrée une seule fois : préférence `localStorage` `factsheet-creator-tour` = '1' posée au départ (tests : `seed`) ;
     relançable par le menu Aide › « Visite guidée » (`start`).
   - `maybeStart` ne démarre que quand un document est ouvert et visible : pas sur l'accueil, pas pendant une fenêtre ou
     l'éditeur de dataviz, jamais dans une fenêtre en lecture seule (une autre fenêtre écrit : la préférence n'est pas touchée).
   - La bulle est un élément flottant (`position: fixed`) hors des pages : jamais exportée ; elle reste dans la fenêtre visible.
   - Clavier : ← / → précédent / suivant, Échap passe ; le focus reste sur la bulle (lecteurs d'écran : `role="dialog"`). */
const PREF = 'factsheet-creator-tour';
const GAP = 12,
  MARGIN = 8;

const seen = () => {
  try {
    return localStorage.getItem(PREF) === '1';
  } catch (e) {
    return true; // stockage illisible : on ne harcèle pas
  }
};
const markSeen = () => {
  try {
    localStorage.setItem(PREF, '1');
  } catch (e) {
    /* voulu : préférence non gardée (stockage plein ou bloqué), la visite se relance par le menu */
  }
};

/* Les 4 étapes : cible (sélecteur), côté préféré de la bulle, texte (clés françaises du dictionnaire) */
const STEPS = [
  {
    sel: '#tree',
    side: 'right',
    title: 'Structure de la page',
    text: 'L’arborescence liste les sections, sous-sections et colonnes de la page : cliquez pour sélectionner, glissez pour réorganiser.',
  },
  {
    sel: '#stage .page:not(.ovf-clone)',
    side: 'inside',
    title: 'Aperçu',
    text: 'Cliquez un élément de la page pour le modifier : ses réglages s’affichent à droite.',
  },
  {
    sel: '#props',
    side: 'left',
    title: 'Réglages et recherche',
    text: 'Le panneau de droite règle l’élément sélectionné ; la recherche en haut retrouve un réglage par son nom.',
  },
  {
    sel: '.app-menus .menu-btn',
    side: 'below',
    title: 'Exporter en PDF',
    text: 'Fichier › Exporter en PDF… (ou ⌘/Ctrl + P) : impression CMJN, écran RVB ou réglages personnalisés.',
  },
];

export function createTour({ ctx, ws, home }) {
  let layer = null;

  const visible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const canRun = () => !isReadOnly() && !(home && home.isOpen()) && !ws.empty() && !ws.busy();

  function close() {
    if (!layer) return;
    layer.cleanup();
    layer = null;
  }

  function start() {
    if (layer || isReadOnly()) return;
    markSeen();
    let i = 0;
    const ring = h('div', { class: 'tour-ring', 'aria-hidden': 'true' });
    const count = h('span', { class: 'tour-count' });
    const title = h('strong', { class: 'tour-title' });
    const text = h('p', { class: 'tour-text' });
    const skip = h('button', { type: 'button', class: 'tour-skip', textContent: t('Passer'), onclick: close });
    const prev = h('button', { type: 'button', class: 'tour-prev', textContent: t('Précédent'), onclick: () => go(-1) });
    const next = h('button', { type: 'button', class: 'primary tour-next', onclick: () => go(1) });
    const bubble = h(
      'div',
      { class: 'tour-bubble', role: 'dialog', 'aria-label': t('Visite guidée'), 'aria-live': 'polite', tabindex: '-1' },
      h('div', { class: 'tour-head' }, count, skip),
      title,
      text,
      h('div', { class: 'tour-acts' }, prev, next),
    );
    document.body.append(ring, bubble);

    const place = () => {
      const step = STEPS[i];
      const target = document.querySelector(step.sel);
      if (!visible(target)) {
        ring.style.display = 'none';
        bubble.style.left = bubble.style.top = '50%'; // cible absente (fenêtre très étroite) : bulle au centre
        bubble.style.transform = 'translate(-50%, -50%)';
        return;
      }
      bubble.style.transform = '';
      ring.style.display = '';
      /* l'anneau est rogné au rectangle visible de la cible (page défilée) */
      const r = target.getBoundingClientRect();
      const area = target.closest('#stage') ? document.getElementById('stage').getBoundingClientRect() : null;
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
      /* rognage à la zone visible : jamais hors de la fenêtre */
      x = Math.min(Math.max(MARGIN, x), Math.max(MARGIN, W - bw - MARGIN));
      y = Math.min(Math.max(MARGIN, y), Math.max(MARGIN, H - bh - MARGIN));
      bubble.style.left = x + 'px';
      bubble.style.top = y + 'px';
    };

    function show() {
      const step = STEPS[i];
      count.textContent = `${i + 1} / ${STEPS.length}`;
      title.textContent = t(step.title);
      text.textContent = t(step.text);
      prev.hidden = i === 0;
      next.textContent = t(i === STEPS.length - 1 ? 'Terminer' : 'Suivant');
      place();
      next.focus({ preventScroll: true });
    }
    function go(d) {
      const n = i + d;
      if (n < 0) return;
      if (n >= STEPS.length) return close();
      i = n;
      show();
    }
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const k = e.key;
      if (k !== 'Escape' && k !== 'ArrowRight' && k !== 'ArrowLeft') return;
      e.preventDefault();
      e.stopPropagation(); // ni l'éditeur ni les réglages ne reçoivent la touche
      if (k === 'Escape') close();
      else go(k === 'ArrowRight' ? 1 : -1);
    };
    const onResize = () => place();
    /* un autre onglet, l'accueil ou une fenêtre qui s'ouvre : la visite s'arrête (rien ne se superpose) */
    const watch = setInterval(() => {
      if ((home && home.isOpen()) || isReadOnly() || document.querySelector('dialog[open], .ve')) close();
    }, 400);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);
    document.getElementById('stage').addEventListener('scroll', onResize);
    layer = {
      cleanup() {
        clearInterval(watch);
        window.removeEventListener('keydown', onKey, true);
        window.removeEventListener('resize', onResize);
        const st = document.getElementById('stage');
        if (st) st.removeEventListener('scroll', onResize);
        ring.remove();
        bubble.remove();
      },
    };
    show();
  }

  /* au premier document ouvert : appelé au lancement et à chaque changement d'onglet (l'accueil se ferme) */
  function maybeStart() {
    if (seen() || layer) return;
    setTimeout(() => {
      try {
        if (!seen() && !layer && canRun() && visible(document.getElementById('stage'))) start();
      } catch (e) {
        quiet(e, 'tour:start');
      }
    }, 600); // le temps que la page soit dessinée
  }

  return { start, close, maybeStart, isOpen: () => !!layer };
}
