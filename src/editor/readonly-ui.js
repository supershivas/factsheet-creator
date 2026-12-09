import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { alertBox } from '../dialogs.js';
import { isReadOnly, otherGone, onRoleChange, takeOver } from '../writer.js';

/* Fenêtre en lecture seule (src/writer.js) : l'accueil reste affiché, grisé sous un voile qui couvre tout l'écran (en-tête compris),
   et une carte centrée dit « Factsheet creator est ouvert dans une autre fenêtre — modifications désactivées » avec « Travailler ici ».
   Aucune action possible : tout le reste de la page est `inert` (`seal`) et les touches qui ne visent pas la carte n'atteignent pas
   l'éditeur. Seules les modales (`<dialog>`, couche supérieure) restent utilisables, comme le message de « Travailler ici ».
   La carte n'est pas `aria-modal` ni `role="dialog"` : la mise à jour automatique (js/app-update.js) la prendrait pour une saisie
   en cours et une fenêtre en lecture seule ne se mettrait plus jamais à jour. `onChange(ro)` : ouvrir l'accueil, redessiner. */
export function createReadOnlyUi({ onChange } = {}) {
  const text = h('p', { class: 'fs-ro-text', id: 'fsRoText' });
  const btn = h(
    'button',
    { type: 'button', class: 'primary', onclick: claim },
    ico('pencil'),
    h('span', { textContent: t('Travailler ici') }),
  );
  const card = h(
    'div',
    { class: 'fs-ro-card', role: 'alertdialog', 'aria-labelledby': 'fsRoTitle', 'aria-describedby': 'fsRoText', tabindex: -1 },
    h('div', { class: 'fs-ro-head' }, ico('lock'), h('h2', { id: 'fsRoTitle', textContent: t('Lecture seule') })),
    text,
    h('div', { class: 'fs-ro-acts' }, btn),
  );
  const veil = h('div', { class: 'fs-ro-veil', hidden: true }, card);
  document.body.append(veil);

  /* tout ce qui est sous le voile devient inerte (clics, focus, lecteurs d'écran) ; les modales restent actives */
  function seal() {
    if (!isReadOnly()) return;
    [...document.body.children].forEach((n) => {
      if (n !== veil && n.tagName !== 'DIALOG' && n.tagName !== 'SCRIPT') n.inert = true;
    });
  }
  /* touches : seule la carte (et une modale ouverte) les reçoit ; pas de preventDefault, le navigateur garde ses raccourcis */
  window.addEventListener(
    'keydown',
    (e) => {
      if (!isReadOnly() || veil.contains(e.target) || (e.target.closest && e.target.closest('dialog[open]'))) return;
      e.stopImmediatePropagation();
    },
    true,
  );

  async function claim() {
    btn.disabled = true;
    try {
      const r = await takeOver();
      if (r === 'reload') {
        location.reload(); // données fraîches : l'autre fenêtre a tout enregistré ; le verrou est pris au lancement
        return;
      }
      await alertBox(
        t(
          r === 'busy'
            ? 'L’autre fenêtre a une modification en cours (fenêtre ou éditeur ouvert). Terminez-la, puis réessayez.'
            : 'L’autre fenêtre ne répond pas. Affichez-la un instant, puis réessayez.',
        ),
      );
    } finally {
      btn.disabled = false;
    }
  }

  async function sync() {
    const ro = isReadOnly();
    veil.hidden = !ro;
    document.body.classList.toggle('fs-ro', ro);
    text.textContent = t(
      otherGone()
        ? 'L’autre fenêtre de Factsheet creator a été fermée — modifications désactivées ici'
        : 'Factsheet creator est ouvert dans une autre fenêtre — modifications désactivées',
    );
    if (!ro) return;
    document.querySelectorAll('.fs-toast').forEach((n) => n.remove());
    seal();
    if (onChange) await onChange(ro); // l'accueil s'ouvre (ajouté au body) : on le scelle à son tour
    seal();
    if (!document.querySelector('dialog[open]')) btn.focus({ preventScroll: true });
  }
  onRoleChange(sync);
  sync();
  return { sync };
}
