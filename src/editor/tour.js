import { quiet } from '../../js/errlog.js';
import { runBubbles } from './bubbles.js';
import { isReadOnly } from '../writer.js';

/* Visite guidée : 5 bulles ancrées (menu principal, arborescence, aperçu, panneau de droite, Fichier › Exporter en PDF), sans dépendance.
   - Montrée une seule fois : préférence `localStorage` `factsheet-creator-tour` = '1' posée au départ (tests : `seed`) ;
     relançable par le menu Aide › « Visite guidée » (`start`).
   - `maybeStart` ne démarre que quand un document est ouvert et visible : pas sur l'accueil, pas pendant une fenêtre ou
     l'éditeur de dataviz, jamais dans une fenêtre en lecture seule (une autre fenêtre écrit : la préférence n'est pas touchée).
   - Bulles, clavier et arrêt quand une fenêtre s'ouvre : moteur commun `runBubbles` (bubbles.js), partagé avec le « Me montrer »
     des guides du centre d'aide. */
const PREF = 'factsheet-creator-tour';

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

/* Les 5 étapes : cible (sélecteur), côté préféré de la bulle, texte (clés françaises du dictionnaire) */
const STEPS = [
  {
    sel: '.app-menus',
    side: 'below',
    title: 'Menu principal',
    text: 'Fichier pour créer, ouvrir, enregistrer et exporter ; Édition, Texte et Affichage pour le document ; Aide pour chercher une action (⌘/Ctrl + K) ou relancer cette visite.',
  },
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

export function createTour({ ws, home }) {
  let run = null;

  const visible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const canRun = () => !isReadOnly() && !(home && home.isOpen()) && !ws.empty() && !ws.busy();

  function close() {
    if (run) run.close();
    run = null;
  }

  function start() {
    if (run || isReadOnly()) return;
    markSeen();
    run = runBubbles({
      steps: STEPS,
      label: 'Visite guidée',
      stopIf: () => !!(home && home.isOpen()),
      onClose: () => {
        run = null;
      },
    });
  }

  /* au premier document ouvert : appelé au lancement et à chaque changement d'onglet (l'accueil se ferme) */
  function maybeStart() {
    if (seen() || run) return;
    setTimeout(() => {
      try {
        if (!seen() && !run && canRun() && visible(document.getElementById('stage'))) start();
      } catch (e) {
        quiet(e, 'tour:start');
      }
    }, 600); // le temps que la page soit dessinée
  }

  return { start, close, maybeStart, isOpen: () => !!run };
}
