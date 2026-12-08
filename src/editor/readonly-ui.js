import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { alertBox } from '../dialogs.js';
import { isReadOnly, otherGone, onRoleChange, takeOver } from '../writer.js';

/* Bandeau de la fenêtre en lecture seule (src/writer.js) : « Factsheet creator est ouvert dans une autre fenêtre — modifications
   désactivées » et « Travailler ici ». Fixe (hors de la mise en page : la taille de #stage ne change pas), au-dessus de l'accueil,
   sous les toasts. `body.fs-ro` grise les contrôles du panneau de droite et masque ce qui ne sert qu'à modifier (css/app.css) ;
   les modifications passées malgré tout sont annulées par l'éditeur (main.js). `onChange()` : redessiner ce qui dépend du rôle. */
export function createReadOnlyUi({ onChange } = {}) {
  const text = h('span', { class: 'fs-ro-text' });
  const btn = h(
    'button',
    { type: 'button', class: 'primary', onclick: claim },
    ico('pencil'),
    h('span', { textContent: t('Travailler ici') }),
  );
  const bar = h('div', { class: 'fs-ro-bar', role: 'status', hidden: true }, ico('lock'), text, btn);
  document.body.append(bar);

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

  function sync() {
    const ro = isReadOnly();
    bar.hidden = !ro;
    document.body.classList.toggle('fs-ro', ro);
    text.textContent = t(
      otherGone()
        ? 'L’autre fenêtre de Factsheet creator a été fermée — modifications désactivées ici'
        : 'Factsheet creator est ouvert dans une autre fenêtre — modifications désactivées',
    );
    if (onChange) onChange(ro);
  }
  onRoleChange(sync);
  sync();
  return { sync };
}
