/* Export PDF — fichiers de police incorporés (fonts/pdf/*.ttf, scripts/pdf-fonts.py), lus une fois par page ouverte. */

/* ---------- polices ---------- */
/* toutes les graisses (200 à 900), en romain et en italique, des deux familles : fonts/pdf/<Famille>-<graisse>[-italic].ttf (scripts/pdf-fonts.py) */
export const WEIGHTS = [200, 300, 400, 500, 600, 700, 800, 900];
export const nearest = (w) => WEIGHTS.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));
export const bytesCache = new Map();
export const fontBytes = async (name) => {
  if (!bytesCache.has(name))
    bytesCache.set(
      name,
      fetch(new URL(`fonts/pdf/${name}.ttf`, document.baseURI)).then((r) => {
        if (!r.ok) throw new Error(name);
        return r.arrayBuffer();
      }),
    );
  return bytesCache.get(name);
};
