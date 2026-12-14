/* Côté d'un libellé (droite ou gauche d'un anneau, d'un sunburst) pendant qu'on le tourne à la souris.
   Sans marge, un segment dont le milieu frôle le haut ou le bas fait passer son libellé d'une colonne à l'autre à chaque degré,
   et le dessin tremble. Pendant le geste (`ui.drag === 'rotate'`), un libellé garde son côté tant que son milieu reste
   à moins de STICKY_DEG du haut ou du bas ; le dessin hors geste (document, PDF) n'en tient jamais compte. */
export const STICKY_DEG = 10;

/** side : côté naturel (1 = droite, -1 = gauche) ; mid : angle du milieu, en degrés (0 = haut, sens horaire) ; key : identifiant stable du libellé */
export function stickySide(ui, key, mid, side) {
  if (!ui || ui.drag !== 'rotate') return side;
  const mem = ui.sides || (ui.sides = {}),
    prev = mem[key],
    m = ((mid % 360) + 360) % 360;
  if (prev && prev !== side && Math.min(m, Math.abs(180 - m), 360 - m) < STICKY_DEG) side = prev;
  mem[key] = side;
  return side;
}
