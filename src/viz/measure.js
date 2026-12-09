/* Dataviz — mesure du texte et mise en lignes : largeur d'un texte (`mw`, canvas à taille de référence fixe), tenir dans une
   largeur (réduction puis ellipse), libellés sur plusieurs lignes, texte riche (**gras**…) coupé en lignes et dessiné en SVG.
   Piège : ne jamais mesurer à « taille × 100 » ni imposer `textLength` (CLAUDE.md, « Pièges connus »). */
import { FONT } from '../tokens.js';
import { s, colorRef } from './svg.js';

/* ---------- Mesure ---------- */
const mctx = document.createElement('canvas').getContext('2d');
const REF = 200;
export function mw(text, weight, family, sizePx) {
  /* taille de référence fixe : certains navigateurs plafonnent la taille de police du canvas (~2000 px), ce qui sous-mesurait les grands textes (ex. 32 px × 100) */
  mctx.font = `${weight} ${REF}px ${family}`;
  return (mctx.measureText(text).width * sizePx) / REF;
}
export const SANS = FONT.sans,
  SERIF = FONT.serif;

/* ---------- Tenir dans la place disponible : réduction ponctuelle de la taille, puis ellipse en dernier recours ---------- */
export function fitSize(text, weight, family, size, maxW, minK = 0.6) {
  const w = mw(text, weight, family, size);
  return !w || w <= maxW ? size : Math.max(size * minK, ((size * maxW) / w) * 0.98);
}
export function ellipsize(text, weight, family, size, maxW) {
  if (mw(text, weight, family, size) <= maxW + 0.5) return text;
  let t = String(text);
  while (t.length > 1 && mw(t + '…', weight, family, size) > maxW) t = t.slice(0, -1);
  return t + '…';
}
/** { size, text } : texte d'une ligne qui ne dépasse jamais maxW */
export function fitText(text, weight, family, size, maxW, minK = 0.6) {
  const sz = fitSize(text, weight, family, size, maxW, minK);
  return { size: sz, text: ellipsize(text, weight, family, sz, maxW) };
}

/* ---------- Libellés sur plusieurs lignes (catégories des barres) : jamais coupés ni réduits ---------- */
/** Lignes d'un libellé : retours à la ligne saisis (Maj + Entrée dans les données), puis passage à la ligne sur maxW ;
    un mot plus large que maxW est coupé en morceaux. Le corps ne change jamais. */
export function wrapLabel(text, weight, size, maxW) {
  const out = [],
    fits = (x) => mw(x, weight, SANS, size) <= maxW;
  const pieces = (w) => {
    if (fits(w)) return [w];
    const res = [];
    let cur = '';
    for (const ch of w) {
      if (cur && !fits(cur + ch)) {
        res.push(cur);
        cur = ch;
      } else cur += ch;
    }
    if (cur) res.push(cur);
    return res;
  };
  for (const para of String(text || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')) {
    let cur = '';
    for (const w of para.split(/\s+/).filter(Boolean).flatMap(pieces)) {
      const next = cur ? cur + ' ' + w : w;
      if (cur && !fits(next)) {
        out.push(cur);
        cur = w;
      } else cur = next;
    }
    out.push(cur);
  }
  while (out.length > 1 && !out[out.length - 1]) out.pop();
  while (out.length > 1 && !out[0]) out.shift();
  return out;
}
/** Largeur naturelle d'un libellé : sa plus longue ligne saisie */
export const labelW = (text, weight, size) =>
  Math.max(
    0,
    ...String(text || '')
      .split(/\r?\n/)
      .map((l) => mw(l.trim(), weight, SANS, size)),
  );
/** Interligne des libellés de graphique (grille de 1,5 px) */
export const labelLh = (size) => Math.round((size * 1.2) / 1.5) * 1.5;
/** Pose les lignes d'un libellé, centrées verticalement sur yMid ; anchor : start | middle | end */
export function drawLabel(svg, lines, x, yMid, lh, size, weight, anchor = 'start') {
  const top = yMid - (lines.length * lh) / 2;
  lines.forEach((l, i) => {
    if (l)
      svg.append(
        s(
          'text',
          {
            x,
            y: top + i * lh + lh / 2 + 0.33 * size,
            'text-anchor': anchor === 'start' ? null : anchor,
            'font-size': size,
            'font-weight': weight,
          },
          l,
        ),
      );
  });
}

/* ---------- Texte riche (**gras**) ---------- */
function paragraphs(text) {
  const paras = [[]];
  let cur = [];
  const flush = () => {
    if (cur.length) {
      paras[paras.length - 1].push(cur);
      cur = [];
    }
  };
  let b = false,
    i = false,
    u = false;
  const stack = []; // accolades ouvertes ({c:clé|…} couleur, {up|…} capitales ; les autres gardent seulement leur texte)
  String(text || '')
    .replace(/\r\n?|\u2028/g, '\n') // Maj + Entrée dans un champ mis en forme = retour à la ligne
    .replace(/\{n\|[^{}]*\}/g, '') // appel de note : absent d'un texte dessiné
    .split(/(\*\*|__|~~|\^\^|,,|\{[a-z]+(?::[^|{}]*)?\||\})/)
    .forEach((seg) => {
      if (seg === '**') {
        b = !b;
        return;
      }
      if (seg === '__') {
        u = !u;
        return;
      }
      if (seg === '~~') {
        i = !i;
        return;
      }
      if (seg === '^^' || seg === ',,') return; // exposant, indice : texte simple
      const m = seg.match(/^\{([a-z]+)(?::([^|{}]*))?\|$/);
      if (m) {
        stack.push({ k: m[1], v: m[2] });
        return;
      }
      if (seg === '}' && stack.length) {
        stack.pop();
        return;
      }
      const col = [...stack].reverse().find((f) => f.k === 'c'),
        up = stack.some((f) => f.k === 'up');
      for (const part of seg.match(/\n|[^\S\n]+|\S+/g) || []) {
        if (part === '\n') {
          flush();
          paras.push([]);
        } else if (/^\s+$/.test(part)) flush();
        else cur.push({ t: up ? part.toUpperCase() : part, b, i, u, ...(col ? { c: col.v } : {}) });
      }
    });
  flush();
  return paras;
}
export const runsW = (runs, size) => runs.reduce((a, r) => a + mw(r.t, r.b ? 700 : 400, SANS, size), 0);

/** Coupe un mot plus large que maxW en morceaux qui tiennent */
function splitWord(runs, size, maxW) {
  const out = [];
  let cur = [],
    cw = 0;
  for (const r of runs)
    for (const ch of r.t) {
      const c = mw(ch, r.b ? 700 : 400, SANS, size);
      if (cur.length && cw + c > maxW) {
        out.push(cur);
        cur = [];
        cw = 0;
      }
      const l = cur[cur.length - 1];
      if (l && l.b === r.b && l.i === r.i && l.u === r.u) l.t += ch;
      else cur.push({ ...r, t: ch });
      cw += c;
    }
  if (cur.length) out.push(cur);
  return out;
}

/** Retourne des lignes [{runs:[{t,b}], head}] : titre en gras puis texte, césure sur maxW */
export function textLines(title, text, size, maxW) {
  const out = [],
    sp = mw(' ', 400, SANS, size);
  const add = (src, head) => {
    for (const words of paragraphs(src)) {
      if (!words.length) continue;
      let cur = [],
        cw = 0;
      for (let w of words.flatMap((x) => (maxW > 0 && runsW(x, size) > maxW ? splitWord(x, size, maxW) : [x]))) {
        const w1 = runsW(w, size);
        if (!cur.length) {
          cur = [...w];
          cw = w1;
        } else if (cw + sp + w1 <= maxW) {
          cur.push({ t: ' ', b: false }, ...w);
          cw += sp + w1;
        } else {
          out.push({ runs: cur, head });
          cur = [...w];
          cw = w1;
        }
      }
      out.push({ runs: cur, head });
    }
  };
  if (title && title.trim()) add('**' + title.replace(/\*\*|__|~~|\^\^|,,/g, '') + '**', true);
  if (text && text.trim()) add(text, false);
  return out;
}

/** <g> de lignes : x, haut y0, interligne lh. align: start | middle | end */
export function drawLines(lines, x, y0, lh, size, align = 'start') {
  const g = s('g', { 'font-size': size });
  lines.forEach((l, i) => {
    const t = s('text', { x, y: y0 + i * lh + lh / 2 + 0.33 * size, 'text-anchor': align, style: { whiteSpace: 'pre' } });
    for (const r of l.runs)
      t.append(
        s(
          'tspan',
          {
            'font-weight': r.b ? 700 : 400,
            'font-style': r.i ? 'italic' : null,
            'text-decoration': r.u ? 'underline' : null,
            fill: r.c ? colorRef(r.c) : null,
          },
          r.t,
        ),
      );
    g.append(t);
  });
  return g;
}

/* ---------- Texte riche dans un style du document (libellés de l'anneau) ---------- */
/** Lignes d'un texte riche (**gras**, ~~italique~~, __souligné__, {c:clé|couleur}, {up|capitales}, retours à la ligne) dans un style :
    spec = { size (px), lh (px), family (mesure), fam (CSS du dessin, null = hérité), weight, bold (tout en gras) }.
    Passage à la ligne sur maxW, mot trop long coupé ; chaque ligne garde son style et sa largeur `w`. */
export function richLines(text, spec, maxW) {
  const family = spec.family || SANS,
    wt = (r) => (r.b || spec.bold ? Math.max(700, spec.weight || 400) : spec.weight || 400),
    rw = (r) => mw(r.t, wt(r), family, spec.size),
    W = (runs) => runs.reduce((a, r) => a + rw(r), 0),
    sp = mw(' ', spec.weight || 400, family, spec.size);
  const split = (runs) => {
    const out = [];
    let cur = [],
      cw = 0;
    for (const r of runs)
      for (const ch of r.t) {
        const c = mw(ch, wt(r), family, spec.size);
        if (cur.length && cw + c > maxW) {
          out.push(cur);
          cur = [];
          cw = 0;
        }
        const l = cur[cur.length - 1];
        if (l && l.b === r.b && l.i === r.i && l.u === r.u && l.c === r.c) l.t += ch;
        else cur.push({ ...r, t: ch });
        cw += c;
      }
    if (cur.length) out.push(cur);
    return out;
  };
  const lines = [],
    line = (runs, w) => lines.push({ runs, w, size: spec.size, lh: spec.lh, fam: spec.fam || null, wt });
  for (const words of paragraphs(text)) {
    if (!words.length) continue;
    let cur = [],
      cw = 0;
    for (const w of words.flatMap((x) => (maxW > 0 && W(x) > maxW ? split(x) : [x]))) {
      const w1 = W(w);
      if (!cur.length) {
        cur = [...w];
        cw = w1;
      } else if (cw + sp + w1 <= maxW) {
        cur.push({ t: ' ', b: false }, ...w);
        cw += sp + w1;
      } else {
        line(cur, cw);
        cur = [...w];
        cw = w1;
      }
    }
    line(cur, cw);
  }
  return lines;
}
/** <g> des lignes de richLines, empilées depuis y0 (chaque ligne a son corps et son interligne) ; align : start | middle | end */
export function drawRich(lines, x, y0, align = 'start') {
  const g = s('g');
  let y = y0;
  for (const l of lines) {
    const t = s('text', {
      x,
      y: y + l.lh / 2 + 0.33 * l.size,
      'font-size': l.size,
      'text-anchor': align === 'start' ? null : align,
      'data-text': l.tag || null, // ligne d'un libellé cliquable dans l'éditeur (chemin posé par le type, ex. anneau)
      style: { whiteSpace: 'pre', ...(l.fam ? { fontFamily: l.fam } : {}), ...(l.tag ? { cursor: 'text' } : {}) },
    });
    for (const r of l.runs)
      t.append(
        s(
          'tspan',
          {
            'font-weight': l.wt(r),
            'font-style': r.i ? 'italic' : null,
            'text-decoration': r.u ? 'underline' : null,
            fill: r.c ? colorRef(r.c) : null,
          },
          r.t,
        ),
      );
    g.append(t);
    y += l.lh;
  }
  return g;
}
