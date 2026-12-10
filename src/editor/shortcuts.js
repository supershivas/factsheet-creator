/* Raccourcis clavier de l'éditeur (liste affichée à l'utilisateur : shortcut-list.js, à tenir à jour), inactifs pendant une saisie ou quand une fenêtre est ouverte.
   Suppr / Retour arrière : supprime l'élément sélectionné.
   Cmd/Ctrl + Z : annuler ; + Maj (ou Ctrl + Y) : rétablir — un champ de saisie garde son propre annuler.
   Cmd/Ctrl + C / V (hors saisie, sans texte sélectionné) : copier-coller de structure, événements copy / paste écoutés par editor/clip.js.
   Cmd/Ctrl + P : fenêtre d'export PDF, partout (l'impression du navigateur ne donne pas le document).
   ? : fenêtre « Raccourcis clavier ».
   W : affiche / masque « Marges et espaces ».
   Alt (⌥) + N : nouvel onglet ; Alt (⌥) + W : fermer l'onglet. Ctrl/Cmd + T et + W sont réservés par Firefox et Chrome
   (la page ne reçoit jamais ces touches) ; Alt + N / W ne correspondent à aucun menu de Firefox. Lettre selon la disposition du clavier (`letterOf` : `e.key`, AZERTY compris ;
   repli sur `e.code` quand ⌥ produit un autre caractère sur Mac). AltGr (= Ctrl + Alt sous Windows) n'est pas concerné. */
import { openShortcuts, SHORTCUTS_DIALOG } from './shortcuts-ui.js';
/** Lettre de la touche selon la disposition du clavier (AZERTY, QWERTY…) : le caractère produit s'il s'agit d'une lettre ;
    sinon (Mac : ⌥ + lettre donne un autre caractère) la touche physique */
export const letterOf = (e) =>
  /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : '';
export function initShortcuts(ctx, history, exporter, ws, spacing) {
  /* ? (Maj + / selon la disposition : on lit le caractère produit) : fenêtre « Raccourcis clavier », hors saisie ; la même touche la referme */
  window.addEventListener('keydown', (e) => {
    if (e.key !== '?' || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    const tag = e.target.tagName || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || e.target.isContentEditable) return;
    const other = [...document.querySelectorAll('dialog[open]')].some((d) => !d.matches(SHORTCUTS_DIALOG));
    if (other) return;
    e.preventDefault();
    openShortcuts();
  });
  /* W (sans modificateur) : affiche / masque « Marges et espaces ». Caractère produit (`e.key`), pas touche physique : sur AZERTY, la touche W est ailleurs que sur QWERTY */
  window.addEventListener('keydown', (e) => {
    if (letterOf(e) !== 'w' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat || !spacing) return;
    const tag = e.target.tagName || '';
    if (
      /INPUT|TEXTAREA|SELECT/.test(tag) ||
      e.target.isContentEditable ||
      ws.busy() ||
      document.querySelector('dialog[open], .ve, .v3d, .ce')
    )
      return;
    e.preventDefault();
    spacing.toggle();
  });
  window.addEventListener('keydown', (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (letterOf(e) !== 'n' && letterOf(e) !== 'w')) return;
    const tag = e.target.tagName || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || e.target.isContentEditable || ws.busy()) return;
    e.preventDefault();
    if (letterOf(e) === 'n') ws.newBlank();
    else ws.close();
  });
  window.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'p') return;
    e.preventDefault();
    /* une fenêtre, l'éditeur de dataviz ou l'aperçu 3D est ouvert : on ne superpose pas l'export */
    if (!document.querySelector('dialog[open], .ve, .v3d, .ce') && !(ws.empty && ws.empty())) exporter.openExport(); // sans document : rien à exporter
  });
  /* Cmd/Ctrl + S : enregistrer dans le navigateur (jamais la page web du navigateur) */
  window.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || letterOf(e) !== 's') return;
    e.preventDefault();
    if (!document.querySelector('dialog[open], .ve, .v3d, .ce, .fs-home')) ws.saveLocal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    const a = document.activeElement,
      tag = e.target.tagName || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || e.target.isContentEditable || (a && a.isContentEditable)) return;
    const selected = ctx.getSel();
    if (document.querySelector('dialog[open], .ve, .v3d, .ce') || !selected || selected === 'header') return;
    e.preventDefault();
    ctx.remove(selected);
  });
  window.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const tg = e.target,
      tag = tg.tagName || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || tg.isContentEditable || document.querySelector('dialog[open], .ve, .v3d')) return;
    const k = e.key.toLowerCase();
    if (k === 'z') {
      e.preventDefault();
      e.shiftKey ? history.redo() : history.undo();
    } else if (k === 'y') {
      e.preventDefault();
      history.redo();
    }
  });
}
