/* Dataviz — nombres : unités avant / après, format du document (décimales, nombre rond sans décimales), valeur d'une cellule,
   graduations « rondes » d'un axe et leur écriture. */
import { numberFormat } from '../numfmt.js';

/** Valeur écrite avec ses unités, exactement comme saisies : « avant » (`prefix`, ex. €) + nombre + « après » (`suffix`, ex. billion) */
export const withUnit = (o, txt) => `${(o && o.prefix) || ''}${txt}${(o && o.suffix) || ''}`;
/** Nombre au format du document, `decimals` décimales ; un nombre rond une fois arrondi s'écrit sans décimales (23.0 → 23),
    sauf `keep` (graduations d'un axe à pas décimal : 0.5, 1.0, 1.5 restent alignées) */
export function fmt(v, locale, decimals, keep = false) {
  let d = Math.max(0, Math.min(6, Math.round(+decimals || 0)));
  if (d && !keep && Number.isInteger(Math.round(+v * 10 ** d) / 10 ** d)) d = 0;
  try {
    return numberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  } catch (e) {
    return String(v);
  }
}
/** Valeur positive d'une cellule (`rows[i].v[j]`), 0 si vide */
export const numVal = (r, j) => Math.max(0, +(r.v || [])[j] || 0);
/** Graduations « rondes » (pas de 1, 2 ou 5 × 10ⁿ) entre lo et hi, environ n intervalles réguliers */
export function ticks(lo, hi, n = 5) {
  if (!(hi > lo)) hi = lo + 1;
  const raw = (hi - lo) / n,
    p = 10 ** Math.floor(Math.log10(raw)),
    f = raw / p,
    step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  const a = Math.ceil(lo / step - 1e-9) * step,
    out = [];
  for (let v = a; v <= hi + step * 1e-6; v += step) out.push(+v.toFixed(10));
  return { out, step, lo: Math.min(lo, out[0] ?? lo), hi: Math.max(hi, out[out.length - 1] ?? hi) };
}
/** Valeur d'une graduation : au moins les décimales demandées, plus celles qu'exige le pas (0,5 → 1 décimale) */
export const tickFmt = (v, tk, locale, decimals) =>
  fmt(v, locale, Math.max(+decimals || 0, tk.step < 1 ? Math.min(3, Math.ceil(-Math.log10(tk.step))) : 0), tk.step < 1);
