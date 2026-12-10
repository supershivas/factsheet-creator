/* La liste unique des raccourcis clavier du Factsheet creator : la fenêtre « Raccourcis clavier » (shortcuts-ui.js) et les indications
   des menus (menus.js, `keyOf`) en sont tirées. Les gestionnaires eux-mêmes sont dans shortcuts.js, hand.js et les éditeurs ; quand un
   raccourci change ou s'ajoute, c'est ici qu'on le déclare. `keys` : les touches équivalentes (affichées « ou »), selon la plateforme ;
   `id` : repère pour `keyOf` (facultatif). Libellés français = clés du dictionnaire (src/i18n.js). */
import { MAC, MOD, SHIFT, TAB_KEYS } from './keys.js';

export const SHORTCUTS = [
  {
    title: 'Fichier et onglets',
    items: [
      { id: 'save', keys: [MOD + 'S'], label: 'Enregistrer dans le navigateur' },
      { id: 'pdf', keys: [MOD + 'P'], label: 'Exporter en PDF' },
      { id: 'tabAdd', keys: [TAB_KEYS.add], label: 'Nouvel onglet' },
      { id: 'tabClose', keys: [TAB_KEYS.close], label: 'Fermer l’onglet' },
    ],
  },
  {
    title: 'Édition',
    items: [
      { id: 'undo', keys: [MOD + 'Z'], label: 'Annuler l’action' },
      { id: 'redo', keys: MAC ? ['⇧⌘Z'] : ['Ctrl+Y', 'Ctrl+Shift+Z'], label: 'Rétablir' },
      { id: 'copy', keys: [MOD + 'C'], label: 'Copier l’élément sélectionné' },
      { id: 'paste', keys: [MOD + 'V'], label: 'Coller l’élément ou une image' },
      { keys: [MAC ? '⌫' : 'Suppr', ...(MAC ? [] : ['Retour arrière'])], label: 'Supprimer l’élément sélectionné' },
    ],
  },
  {
    title: 'Affichage',
    items: [
      { id: 'spacing', keys: ['W'], label: 'Marges et espaces' },
      { id: 'hand', keys: ['Espace', 'H'], label: 'Outil main (déplacer l’aperçu)' },
      { keys: ['Échap'], label: 'Fermer une fenêtre, annuler un glissement' },
      { id: 'help', keys: ['?'], label: 'Raccourcis clavier' },
      { id: 'search', keys: [MOD + 'K'], label: 'Rechercher dans l’aide' },
    ],
  },
  {
    title: 'Grille de données et tableaux',
    items: [
      { keys: [SHIFT + 'clic'], label: 'Étendre la sélection' },
      { keys: [MOD + 'clic'], label: 'Ajouter à la sélection' },
      { keys: [MOD + 'C'], label: 'Copier la sélection (texte tabulé)' },
      { keys: [MAC ? '⌫' : 'Suppr'], label: 'Vider la sélection' },
      { keys: ['↑ ↓ ← →'], label: 'Déplacer une ligne ou une colonne d’un rang (poignée au focus)' },
    ],
  },
];

/** Indication de touche d'un raccourci pour un menu (la première des touches) */
export const keyOf = (id) => {
  for (const g of SHORTCUTS) for (const it of g.items) if (it.id === id) return it.keys[0];
  return '';
};
