/* Anneau — styles des libellés (titre et texte) : style du document, anciens réglages de taille et graisse, style posé dans l'aperçu. */
import { pxOf, SERIF, SANS, richLines } from '../util.js';
import { styleOf, wrapStyled } from '../labelstyle.js';
import { LEAD } from './shared.js';

/** Style d'une partie des libellés (titre ou texte) d'après un style du document (`T` = styles du rendu, menu Texte).
    Défauts (titre « Texte gras », texte « Texte ») : corps du texte courant et interlignage `leading`, comme avant les styles. */
export function labelSpec(T, key, LH, title) {
  const BODY = pxOf(T.body.size);
  if (key === 'bold' || key === 'body') return { size: BODY, lh: LH, family: SANS, weight: 400, bold: key === 'bold' };
  if (key === 'small' || key === 'caption') {
    const size = pxOf(T[key].size);
    return {
      size,
      lh: Math.max(Math.ceil((size * 1.15) / 1.5) * 1.5, Math.round((LH * (size / BODY)) / 1.5) * 1.5),
      family: SANS,
      weight: 400,
      bold: title,
    };
  }
  const ty = T[key] || T.bodyBold,
    size = pxOf(ty.size),
    serif = ty.family === 'serif';
  return {
    size,
    lh: Math.max(ty.lh, Math.ceil((size * 1.05) / 1.5) * 1.5),
    family: serif ? SERIF : SANS,
    fam: serif ? `var(--t-${key}-family)` : null,
    weight: ty.weight,
    bold: false,
  };
}

/** Réglages fins d'une partie des libellés (titre ou texte) : taille en pt (`…Size`, 0 = celle du style) à l'échelle du menu Texte,
    graisse (`…Weight`, auto = celle du style) ; l'interlignage suit la taille avec le même rapport que le texte courant (`leading`). */
const WEIGHTS = { 300: 'Léger', 400: 'Normal', 500: 'Medium', 600: 'Demi-gras', 700: 'Gras', 800: 'Extra-gras' };
function tuneSpec(spec, size, weight, T, LH, scale) {
  const out = { ...spec };
  if (+size > 0) {
    const px = pxOf(+size * scale),
      ratio = LH / pxOf(T.body.size);
    out.size = px;
    out.lh = Math.max(Math.ceil((px * 1.05) / 1.5) * 1.5, Math.round((px * ratio) / 1.5) * 1.5);
  }
  if (WEIGHTS[weight]) {
    out.weight = +weight;
    out.bold = false; // la graisse choisie remplace le gras du style ; un mot en **gras** reste au moins gras
  }
  return out;
}
/** Style posé dans l'aperçu (barre de mise en forme, canal `title` ou `text` : viz/labelstyle.js) sur un style de libellé :
    corps en pt (interlignage au même rapport), gras forcé ou retiré ; italique, souligné et couleur passent par `wrapStyled`. */
function styledSpec(spec, st, base) {
  const out = { ...spec };
  if (+st.size > 0) {
    const px = pxOf(+st.size),
      ratio = spec.lh / spec.size;
    out.size = px;
    out.lh = Math.max(Math.ceil((px * 1.05) / 1.5) * 1.5, Math.round((px * ratio) / 1.5) * 1.5);
  }
  if (st.bold === true || st.bold === false) {
    out.weight = st.bold ? 700 : 400;
    out.bold = false;
  }
  /* interlignage posé dans l'aperçu (serré, normal, large) : au rapport des crans de l'anneau, à partir de celui de la dataviz (`leading`) */
  if (LEAD[st.lead] && st.lead !== (base || 'normal'))
    out.lh = Math.max(Math.ceil(out.size / 1.5) * 1.5, Math.round((out.lh * LEAD[st.lead]) / LEAD[base || 'normal'] / 1.5) * 1.5);
  return out;
}
/** Styles du titre et du texte des libellés d'un anneau (style du document, anciens réglages de taille et graisse,
    puis style de tous les libellés du canal et du segment, posés dans l'aperçu). `specOf(g, 'title' | 'text')` ; `lines(g, chan, maxW, tag)`. */
export function labelSpecs(o, T, LH, env) {
  const scale = (env && env.rc && env.rc.textSet && env.rc.textSet.scale) || 1;
  const titleSpec = tuneSpec(labelSpec(T, o.labelTitle || 'bold', LH, true), o.labelTitleSize, o.labelTitleWeight, T, LH, scale),
    textSpec = tuneSpec(labelSpec(T, o.labelText || 'body', LH, false), o.labelTextSize, o.labelTextWeight, T, LH, scale);
  const specOf = (g, chan) =>
    styledSpec(chan === 'title' ? titleSpec : textSpec, styleOf(o, g, chan), LEAD[o.leading] ? o.leading : 'normal');
  /** lignes d'une partie du libellé ; `tag` (éditeur) = chemin cliquable posé sur chaque ligne (`data-text`, drawRich) */
  const lines = (g, chan, maxW, tag) => {
    const txt = g[chan];
    if (!String(txt || '').trim()) return [];
    const out = richLines(wrapStyled(txt, styleOf(o, g, chan)), specOf(g, chan), maxW);
    if (tag && env && env.ui) out.forEach((l) => (l.tag = `${tag}@${chan}`));
    return out;
  };
  return { titleSpec, textSpec, specOf, lines };
}
