/* Anneau — constantes et petites fonctions communes (angles, colonnes de libellés, réglages manuels effacés). */
import { clearLeader } from '../leader.js';
import { VIZ } from '../../tokens.js';

export const LEAD = { tight: 15, normal: 18, loose: 21 }; // interlignage des textes (px) : « normal » = 18, un peu plus serré que le corps de texte (21)
export const rad = (d) => (d * Math.PI) / 180;

export function resolveColumn(items, topLim, gap) {
  // empile sans chevauchement, du haut vers le bas
  items.sort((a, b) => a.want - b.want);
  let prev = -1e9;
  for (const it of items) {
    it.top = Math.max(it.want, prev === -1e9 ? topLim : prev + gap, topLim);
    prev = it.top + it.h;
  }
}

export function clearManual(o) {
  (o.segments || []).forEach((g) => {
    delete g.pin;
    delete g.anchorT;
    delete g.side;
    clearLeader(g);
  });
}
export const norm = (a) => ((a % 360) + 360) % 360;
export const hasLabel = (g) => !!(String(g.title || '').trim() || String(g.text || '').trim()); // un segment sans titre ni texte n'a ni libellé ni trait de repère
export const ORANGE = '#F28C28';
export const GAP_MIN = 12; // longueur minimale du trait de repère entre l'anneau et sa colonne de libellés (px)
export const UP_MAX = 150; // px qu'un libellé tiré vers le haut peut monter au-dessus de l'anneau (espace du titre de la dataviz)
/* Réglages d'apparence (audit des options, lot 5a) : la valeur d'origine est le `def` de chaque champ, aucune clé n'est écrite dans `defaults()` ni `migrate`. */
export const RING_PCT = { thin: 0.1, normal: VIZ.ringPct, thick: 0.24 }; // épaisseur de l'anneau / rayon extérieur
export const SEG_GAP = { none: 0, thin: 2, wide: 5 }; // largeur (px) du liseré de la couleur du fond entre les segments
