/* Rendu du document en pages A4 (HTML). Aucune valeur de mise en page en dur :
   tout vient de tokens.js via les variables CSS (--s*, --gap-*, --t-*, --c-*). */
import {
  PAGE,
  GRID,
  HEADER,
  GAP,
  STROKE,
  cssVars,
  applyVars,
  subColWidth,
  insetW,
  boxStroke,
  boxRadius,
  densityGaps,
  paletteOf,
  typeVars,
  FONT,
} from './tokens.js';
import { renderCtx } from './renderctx.js';
import { IMAGE_RATIOS } from './state.js';
import { renderViz, composeSide } from './viz/index.js';
import { inlineMk, s, stripInline } from './viz/util.js';
import { parseLine, PREFIX_RE, applyAdv, blockStyle, docLang, styleOf } from './textstyles.js';
import { renderFigure } from './figure.js';
import { renderCard } from './card.js';
import { renderTable, layoutTable } from './table/render.js';

import { h } from '../js/dom.js';
export const ico = (name) => h('i', { class: 'ti ti-' + name });
export { h };

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** balisage en ligne → HTML, avec la typographie automatique du rendu (env.rc) */
/* espaces (dont insécables, souvent laissées par la saisie du navigateur) collées au bord du texte mais à l'intérieur d'un balisage
   (« ~~\u00A0Mot~~ ») : retirées comme celles du bord, sinon la ligne commence décalée d'une espace (écran et PDF) */
const OPEN_MK = String.raw`(?:\*\*|~~|__|\^\^|,,|\{(?:[cha]:[^|{}]*|s|up|sc)\|)`,
  CLOSE_MK = String.raw`(?:\*\*|~~|__|\^\^|,,|\})`,
  EDGE_L = new RegExp(`^(${OPEN_MK}*)[^\\S\u2028]+`),
  EDGE_R = new RegExp(`[^\\S\u2028]+(${CLOSE_MK}*)$`);
export const trimEdges = (t) => {
  let x = String(t ?? '');
  for (let i = 0; i < 5; i++) {
    const y = x.replace(EDGE_L, '$1').replace(EDGE_R, '$1');
    if (y === x) break;
    x = y;
  }
  return x;
};
export const inline = (t, env) => inlineMk(trimEdges(t), false, env && env.rc.typo);

/** Aspect d'un style de paragraphe réglé pour tout le document (`doc.textSet.styles[k]` : police, couleur, interlettrage, espaces
    avant / après ; carte « Styles de paragraphe ») sur un paragraphe ou un élément de liste d'un bloc de texte. Posé avant les
    réglages du bloc (`applyAdv`), qui l'emportent ; la couleur cède à une couleur de texte choisie pour la section, la
    sous-section, la colonne ou la cellule (`env.fgOn`). `first` : premier élément du bloc (pas d'espace avant). */
function styleLook(el, k, env, first) {
  const st = env && env.rc && env.rc.textSet && env.rc.textSet.styles[k];
  if (!st) return el;
  const s = el.style;
  if (st.f) s.fontFamily = FONT[st.f];
  if (st.color && !env.fgOn) s.color = `var(--c-${st.color})`;
  if (st.ls) s.letterSpacing = st.ls / 1000 + 'em';
  if (st.before != null && !first) s.marginTop = st.before + 'px';
  if (st.after != null) {
    s.marginBottom = st.after + 'px';
    el.dataset.after = '';
  }
  return el;
}

/** Titre de section ou de sous-section : police, couleur et interlettrage de son style (`section`, `subsection`) ; pas d'espaces
    (ceux des titres suivent l'espacement du document) */
function titleLook(el, k, env) {
  const st = env.rc.textSet && env.rc.textSet.styles[k];
  if (!st) return el;
  if (st.f) el.style.fontFamily = FONT[st.f];
  if (st.color && !env.fgOn) el.style.color = `var(--c-${st.color})`;
  if (st.ls) el.style.letterSpacing = st.ls / 1000 + 'em';
  return el;
}

/** Texte à balisage léger → éléments <p> / <ul> ; env : environnement de rendu (env.rc) */
export function richText(text, align, adv, env) {
  const al = (adv && adv.align) || align;
  const root = h('div', { class: 'rich', style: al && al !== 'left' ? { textAlign: al } : {} });
  blockStyle(adv, root, env && env.rc.locale);
  let ul = null,
    ol = null,
    num = 0;
  /* appel de note : exposant ; dans un document (`env.notes`), numérotation sur tout le document et notes réunies au bas du verso
     (renderDocument) ; hors document (éditeurs, Labo), la note suit le bloc */
  const notes = env && Array.isArray(env.notes) ? env.notes : [],
    own = !(env && Array.isArray(env.notes));
  const note = (t) =>
    String(t).replace(/\{n\|([^{}]*)\}/g, (m, body) => {
      notes.push(body);
      return `^^${notes.length}^^`;
    });
  for (const raw of String(text || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')) {
    const line = raw.trim();
    if (!line) {
      ul = ol = null;
      continue;
    }
    const hm = parseLine(line); // style de paragraphe : # Titre 1 … ##### Chiffre clé (petit), @source, @citation…
    if (hm.key) {
      ul = ol = null;
      const first = !root.childElementCount;
      root.append(
        applyAdv(
          styleLook(h('p', { class: 'p-' + hm.key, innerHTML: inline(note(hm.text), env) }), styleOf(hm.key).type, env, first),
          adv,
          false,
        ),
      );
      continue;
    }
    const m = line.match(/^[-•]\s+(.*)$/),
      n = line.match(/^(\d{1,2})\.\s+(.*)$/);
    if (m) {
      ol = null;
      if (!ul) {
        ul = h('ul');
        root.append(ul);
      }
      ul.append(
        applyAdv(
          styleLook(h('li', { innerHTML: inline(note(m[1]), env) }), 'body', env, root.childElementCount === 1 && !ul.childElementCount),
          adv,
          true,
        ),
      );
    } else if (n) {
      // liste numérotée : repère en vrai élément (l'export PDF lit le texte, pas les pseudo-éléments)
      ul = null;
      if (!ol) {
        ol = h('ol');
        root.append(ol);
        num = +n[1] || 1;
      }
      ol.append(
        applyAdv(
          styleLook(
            h(
              'li',
              {},
              h('span', { class: 'mk', textContent: num++ + '.' }),
              h('span', { class: 'lt', innerHTML: inline(note(n[2]), env) }),
            ),
            'body',
            env,
            root.childElementCount === 1 && ol.childElementCount === 0,
          ),
          adv,
          true,
        ),
      );
    } else {
      ul = ol = null;
      const first = !root.childElementCount;
      root.append(applyAdv(styleLook(h('p', { innerHTML: inline(note(line), env) }), 'body', env, first), adv, true));
    }
  }
  /* espace après le dernier paragraphe du bloc : jamais (il agrandirait la colonne) */
  const lastEl = root.lastElementChild,
    tail = lastEl && (lastEl.matches('ul, ol') ? lastEl.lastElementChild : lastEl);
  if (tail && tail.dataset.after != null && !(adv && adv.after > 0)) tail.style.marginBottom = '';
  if (own) notes.forEach((body, i) => root.append(h('p', { class: 'p-note rich-note', innerHTML: inline(`^^${i + 1}^^ ${body}`, env) })));
  return root;
}

/** Image du header actuellement choisie dans la bibliothèque */
export const headerImage = (H) => (H.images || []).find((i) => i.id === H.imageId) || (H.images || [])[0] || null;

function renderHeader(doc, env) {
  const H = doc.header,
    sel = { 'data-sel': 'header' };
  const el = h('header', { class: 'hd', style: { background: `var(--c-${H.bg})`, color: `var(--c-${H.fg})` }, dataset: { sel: 'header' } });
  /* image de fond (headerbg.js) : un vrai <img> sous le texte, recadré (cover), avec fond perdu à l'export (`bleed-img`, pdf.js) */
  if (H.bgImageOn && H.bgImage && H.bgImage.src)
    el.append(h('img', { class: 'hd-bgimg bleed-img', src: H.bgImage.src, alt: '', style: { objectPosition: `50% ${H.bgPos ?? 50}%` } }));
  const inner = h('div', { class: 'hd-inner' });
  const img = headerImage(H),
    logo = (H.logos || {})[H.logoVariant];
  if (H.showImage)
    inner.append(
      img && img.src ? h('img', { class: 'hd-img', src: img.src, alt: '' }) : h('div', { class: 'hd-img ph', textContent: 'image' }),
    );
  const top = h(
    'div',
    { class: 'hd-top' },
    h('div', { class: 'hd-over', innerHTML: inline(H.overline, env) }),
    h('div', { class: 'hd-rule' }),
  );
  const bottom = h(
    'div',
    { class: 'hd-bottom' },
    h('div', { class: 'hd-title', innerHTML: inline(H.title, env) }),
    H.subtitle && H.subtitle.trim() ? h('div', { class: 'hd-sub', innerHTML: inline(H.subtitle, env) }) : null,
  );
  /* décalage vertical réglé dans les propriétés du header (`textY`, px) : position relative, l'image et le logo ne bougent pas */
  inner.append(h('div', { class: 'hd-text', style: +H.textY ? { position: 'relative', top: +H.textY + 'px' } : {} }, top, bottom));
  if (H.showLogo)
    inner.append(logo ? h('img', { class: 'hd-logo', src: logo, alt: '' }) : h('div', { class: 'hd-logo ph', textContent: 'logo' }));
  el.append(inner);
  return el;
}

/* Cadre : contour (trait 0,5 pt, coins de 3 px) et/ou fond de couleur. Un fond sans contour garde le même retrait (trait transparent),
   donc le même calcul de largeur : le retrait intérieur est déduit des largeurs transmises aux enfants (voir insetW). */
const hasFill = (o) => !!o.fillColor && o.fillColor !== 'none';
const hasHatch = (o) => !!o.hatch && o.hatch !== 'none';
export const isBox = (o) => !!(o.stroke || hasFill(o) || hasHatch(o));
const strokeStyle = (node) => (o) => {
  if (!isBox(o)) return;
  node.classList.add('stroked');
  node.style.setProperty('--bw', boxStroke(o) + 'px'); // épaisseur et coins propres au cadre (jamais hérités d'un cadre parent)
  node.style.setProperty('--rad', boxRadius(o) + 'px');
  // le pointillé remplace la bordure pleine (qui reste, transparente, pour garder le retrait) ; `sides` : côtés du contour (haut, droite, bas, gauche)
  const sd = sidesOf(o);
  node.style.setProperty('--stroke-color', o.stroke && !o.dash ? `var(--c-${o.strokeColor || 'text'})` : 'transparent');
  if (o.stroke && !o.dash && !sd.every(Boolean))
    ['Top', 'Right', 'Bottom', 'Left'].forEach((n, i) => {
      if (!sd[i]) node.style['border' + n + 'Color'] = 'transparent';
    });
  if (hasFill(o)) node.style.background = `var(--c-${o.fillColor})`;
  if (hasHatch(o)) {
    // hachures : bandes en vrais éléments SVG (taillées par overflow), sous le contenu
    node.classList.add('hatched');
    node.prepend(h('div', { class: 'hatch', 'aria-hidden': 'true' }, hatchSvg(o)));
  }
  if (o.stroke && o.dash) {
    // contour en pointillés : un trait SVG (la bordure CSS ne règle ni le tiret ni l'espace), calé sur la taille réelle dans measure()
    node.classList.add('dashed');
    const sw = boxStroke(o),
      all = sd.every(Boolean),
      common = {
        fill: 'none',
        stroke: `var(--c-${o.strokeColor || 'text'})`,
        'stroke-width': sw,
        'stroke-dasharray': `${num(o.dashLen, 6, 1, 48)} ${num(o.dashGap, 4, 1, 48)}`,
      };
    const marks = all
      ? [s('rect', { ...common, 'data-side': 'all', rx: Math.max(0, boxRadius(o) - sw / 2) })]
      : ['t', 'r', 'b', 'l'].filter((_, i) => sd[i]).map((k) => s('line', { ...common, 'data-side': k }));
    node.append(h('div', { class: 'dash', 'aria-hidden': 'true' }, s('svg', { width: 0, height: 0 }, ...marks)));
  }
};

/** côtés du contour [haut, droite, bas, gauche] : tous par défaut */
export const sidesOf = (o) => ['t', 'r', 'b', 'l'].map((k) => !o.sides || o.sides[k] !== false);
const num = (v, def, min, max) => Math.max(min, Math.min(max, v == null || isNaN(+v) ? def : +v));
/** Bandes de largeur `hatchW`, espacées de `hatchGap`, inclinées de `hatchAngle` ° (0 = horizontal, 45 = montant) : elles couvrent toute la page, donc tout contenant */
function hatchSvg(o) {
  const w = num(o.hatchW, 12, 1, 96),
    P = w + num(o.hatchGap, 12, 1, 192),
    a = (num(o.hatchAngle, 45, 0, 180) * Math.PI) / 180,
    dx = Math.cos(a),
    dy = -Math.sin(a),
    nx = -dy,
    ny = dx,
    L = Math.hypot(PAGE.w, PAGE.h),
    proj = [0, PAGE.w * nx, PAGE.h * ny, PAGE.w * nx + PAGE.h * ny],
    lo = Math.min(...proj) - w,
    hi = Math.max(...proj) + w,
    lines = [];
  for (let k = Math.floor(lo / P); k * P <= hi; k++) {
    const px = nx * k * P,
      py = ny * k * P;
    lines.push(
      s('line', {
        x1: +(px - dx * L).toFixed(2),
        y1: +(py - dy * L).toFixed(2),
        x2: +(px + dx * L).toFixed(2),
        y2: +(py + dy * L).toFixed(2),
        stroke: `var(--c-${o.hatch})`,
        'stroke-width': w,
      }),
    );
  }
  return s('svg', { width: PAGE.w, height: PAGE.h, viewBox: `0 0 ${PAGE.w} ${PAGE.h}` }, ...lines);
}

/** Cadrage d'une image recadrée (`imgPos` { x, y } en %, props/imgframe.js) → object-position ; l'export PDF le lit (drawImg) */
export const posCss = (p) => `${p.x}% ${p.y}%`;
/** Image selon le mode choisi : ratio fixe (défaut), « fit » = largeur de la colonne et proportions de l'image, ou taille personnalisée */
function renderImage(col, w) {
  const mode = col.imgMode || 'ratio';
  const img = col.src
    ? h('img', {
        src: col.src,
        alt: '',
        style: col.imgPos ? { objectPosition: posCss(col.imgPos) } : {},
        onload: (e) => {
          const n = Math.round((e.target.naturalWidth / e.target.naturalHeight) * 1000) / 1000;
          if (n && col.natural !== n) {
            col.natural = n;
            document.dispatchEvent(new Event('fs-natural'));
          }
        },
      })
    : null;
  if (mode === 'fit') {
    const box = h(
      'div',
      { class: 'img-box fit' + (col.src ? ' has' : ''), style: { aspectRatio: String(col.natural || 4 / 3) } },
      img || h('span', { textContent: 'image' }),
    );
    return box;
  }
  if (mode === 'custom') {
    const pct = Math.max(5, Math.min(100, +col.imgW || 100)),
      hgt = Math.max(3, Math.round((+col.imgH || 150) / 3) * 3);
    const box = h(
      'div',
      {
        class: 'img-box custom',
        style: {
          width: pct + '%',
          height: hgt + 'px',
          marginLeft: col.align === 'center' || col.align === 'right' ? 'auto' : '0',
          marginRight: col.align === 'center' ? 'auto' : '0',
        },
      },
      img || h('span', { textContent: 'image' }),
    );
    if (img) img.style.objectFit = col.imgFit === 'contain' ? 'contain' : 'cover';
    return box;
  }
  const r = IMAGE_RATIOS[col.ratio] || 4 / 3;
  return h('div', { class: 'img-box', style: { height: Math.round(w / r / 3) * 3 + 'px' } }, img || h('span', { textContent: 'image' }));
}

/** w = largeur de la colonne (avant son propre retrait) */
function renderCol(col, w, path, env) {
  const wrap = h('div', { class: `col col-${col.type}`, dataset: { sel: path } });
  /* type exclu des réglages du texte (menu Texte, « Appliquer aux ») : la colonne garde les styles du gabarit, en CSS et au calcul */
  if (env.rc.forType(col.type) !== env.rc) {
    env = { ...env, rc: env.rc.plain };
    applyVars(wrap, typeVars(null));
    wrap.classList.add('ts-off');
  }
  applyFg(wrap, col);
  env = fgEnv(env, col);
  const al = { top: 'start', center: 'center', bottom: 'end' }[col.valign] || 'start';
  if (isBox(col) && col.type !== 'card') {
    strokeStyle(wrap)(col);
    wrap.style.justifyContent = { start: 'flex-start', center: 'center', end: 'flex-end' }[al];
    w = insetW(w, col);
    if (col.type === 'figure') wrap.style.alignSelf = al; // cadre ajusté au contenu : c'est le cadre qui se place (haut, centre, bas) dans la rangée
  } else wrap.style.alignSelf = al;
  const strip = (x) =>
    stripInline(x)
      .replace(/\*\*|__|~~|\^\^|,,/g, '')
      .replace(PREFIX_RE, '')
      .split('\n')
      .find((l) => l.trim()) || '';
  const side = (label, core) => composeSide(col.side, w, env, { pct: '', value: '', total: '', label }, core).node;
  if (col.type === 'text')
    wrap.append(
      side(strip(col.text), (ww) => ({
        node:
          col.side && col.side.pos !== 'none'
            ? h('div', { style: { width: ww + 'px' } }, richText(col.text, col.align, col.adv, env))
            : richText(col.text, col.align, col.adv, env),
      })),
    );
  else if (col.type === 'image') {
    const ib = renderImage(col, w); // une image au ratio fixe suit la hauteur réglée à la poignée de la colonne
    if (+col.minH > 0 && (col.imgMode || 'ratio') === 'ratio' && ib.classList && ib.classList.contains('img-box'))
      ib.style.height = col.minH + 'px';
    wrap.append(ib);
    if (col.caption && col.caption.trim()) wrap.append(h('div', { class: 'cap', innerHTML: inline(col.caption, env) }));
  } else if (col.type === 'card' && col.card) {
    wrap.append(side(strip(col.card.content && col.card.content.title), (ww) => ({ node: renderCard(col.card, ww, env) })));
  } else if (col.type === 'figure') {
    wrap.append(renderFigure(col.figure || {}, w, col.align, env));
  } else if (col.type === 'empty') {
    wrap.style.alignSelf = 'stretch'; // colonne vide : une place réservée, sans contenu ; elle prend la hauteur de la rangée (cliquable dans l'aperçu, rien dessiné)
  } else if (col.type === 'table' && col.table) {
    wrap.append(renderTable(col.table, env));
  } else if (col.type === 'viz') {
    const node = renderViz(col.viz, w, env);
    wrap.append(node || h('div', { class: 'viz-ph' }, h('span', { textContent: 'dataviz' })));
    if (node && env.fills && col.viz.opts && (col.viz.opts.hmode === 'fill' || col.viz.opts.hmode === 'match'))
      env.fills.push({ page: env.page, col, w, node, wrap, env, mode: col.viz.opts.hmode });
  } else {
    /* type inconnu (fichier enregistré par une version plus récente) : emplacement vide, le contenu reste dans le fichier */
    wrap.append(h('div', { class: 'viz-ph' }, h('span', { textContent: String(col.type || '?') })));
  }
  /* textes de la colonne : « libre » = posé où l'on veut (x et largeur en % de la colonne, y en px, déplaçable à la souris) ;
     « au-dessus » / « en dessous » = dans le flux, sur toute la largeur, avant ou après le contenu */
  if (Array.isArray(col.texts) && col.texts.length) {
    const above = [],
      below = [];
    col.texts.forEach((tx, i) => {
      if (!String(tx.text || '').trim()) return;
      if (tx.mode === 'above' || tx.mode === 'below') {
        (tx.mode === 'above' ? above : below).push(
          h(
            'div',
            {
              class: 'col-text-flow',
              style: { marginTop: tx.mode === 'below' ? '9px' : '0', marginBottom: tx.mode === 'above' ? '9px' : '0' },
            },
            richText(tx.text, tx.align || 'left', tx.adv, env),
          ),
        );
        return;
      }
      wrap.style.position = 'relative';
      const st = { position: 'absolute', left: (+tx.x || 0) + '%', width: (+tx.w || 50) + '%', zIndex: 2 };
      if (tx.y == null) st.bottom = '0';
      else st.top = (+tx.y || 0) + 'px';
      wrap.append(
        h(
          'div',
          { class: 'col-text-free', style: st, dataset: { free: `${path}:${i}` } },
          richText(tx.text, tx.align || 'left', tx.adv, env),
          h('div', { class: 'free-grip' }),
        ),
      );
    });
    if (above.length) wrap.prepend(...above);
    if (below.length) wrap.append(...below);
  }
  if (col.type !== 'viz' && +col.minH > 0) {
    // hauteur minimale réglée à la poignée : le contenu se place dans la colonne selon valign
    Object.assign(wrap.style, {
      minHeight: col.minH + 'px',
      display: 'flex',
      flexDirection: 'column',
      alignSelf: col.type === 'figure' ? al : isBox(col) ? 'stretch' : 'start', // chiffre clé : jamais étiré à la rangée, le cadre se place selon valign
      justifyContent: { start: 'flex-start', center: 'center', end: 'flex-end' }[al],
    });
  }
  return wrap;
}

/** W = largeur disponible pour la sous-section (déjà réduite par le contour de la section) */
function renderSub(sub, si, bi, env, W) {
  const L = GRID.layouts[sub.layout] || GRID.layouts['1'];
  const el = h('div', { class: 'sub', dataset: { sel: `sub:${si}:${bi}` } });
  if (bi > 0) el.append(h('div', { class: 'sub-rule' })); // filet entre sous-sections (vrai élément : l'export PDF le lit)
  strokeStyle(el)(sub);
  applyFg(el, sub);
  env = fgEnv(env, sub);
  if (isBox(sub)) W = insetW(W, sub);
  if (sub.title && sub.title.trim() && sub.showTitle !== false)
    el.append(titleLook(h('h3', { class: 'sub-title', innerHTML: inline(sub.title, env) }), 'subsection', env));
  const custom = sub.layout === 'custom' && Array.isArray(sub.widths) && sub.widths.length === sub.cols.length;
  const cols = h('div', {
    class: 'cols',
    style: {
      gridTemplateColumns: custom ? sub.widths.map((f) => `minmax(0, ${f}fr)`).join(' ') : `repeat(${L.cols}, minmax(0, 1fr))`,
      position: 'relative',
    },
  });
  let x = 0;
  sub.cols.forEach((c, i) => {
    const cw = subColWidth(sub, i, env.rc.gutter, W),
      node = renderCol(c, cw, `col:${si}:${bi}:${i}`, env);
    node.style.gridColumn = custom ? 'span 1' : `span ${L.spans[i]}`;
    cols.append(node);
    x += cw;
    /* poignée entre deux colonnes : glisser = largeurs personnalisées (editor/handles.js), invisible hors de l'aperçu */
    if (i < sub.cols.length - 1) {
      cols.append(
        h('div', {
          class: 'col-split',
          dataset: { split: i },
          style: { position: 'absolute', top: '0', bottom: '0', left: x + 'px', width: env.rc.gutter + 'px' },
        }),
      );
      x += env.rc.gutter;
    }
  });
  el.append(cols);
  return el;
}

/** Largeur réelle (px) de la colonne ci de la sous-section bi de la section si : tient compte des contours emboîtés */
export function columnWidth(doc, si, bi, ci) {
  const sec = doc.sections[si],
    sub = sec && sec.subs[bi],
    col = sub && sub.cols[ci];
  if (!col) return GRID.contentW;
  let W = GRID.contentW;
  if (isBox(sec)) W = insetW(W, sec);
  if (isBox(sub)) W = insetW(W, sub);
  const w = subColWidth(sub, ci, densityGaps(doc.density).columns, W);
  return isBox(col) && col.type !== 'card' ? insetW(w, col) : w;
}

/** Couleur du texte d'une section, sous-section ou colonne (`fg`, absent ou `none` = celle du niveau au-dessus) : `color` et `--c-text`, pour que cartes, contours et dataviz la suivent */
const hasFg = (o) => !!(o && o.fg && o.fg !== 'none');
/** environnement d'un élément dont la couleur du texte est choisie : la couleur d'un style de paragraphe lui cède (`styleLook`) */
const fgEnv = (env, o) => (hasFg(o) && !env.fgOn ? { ...env, fgOn: true } : env);
function applyFg(el, o) {
  if (!hasFg(o)) return;
  el.style.color = `var(--c-${o.fg})`;
  el.style.setProperty('--c-text', `var(--c-${o.fg})`);
}
const isBand = (s) => !!(s.bg && s.bg !== 'none');
/** couleur du filet entre sous-sections par défaut : blanc sur un fond de section, bleu léger (teinte 20 %) sur fond blanc */
export const defaultRuleColor = (s) => (!isBand(s) || s.bg === 'white' ? 'tint-blue' : 'white');

/** pos : { key: 'recto'|'verso', first, last, prevBand }
    Règles d'espacement : un fond de section touche le fond précédent (pas de bande blanche), le premier fond
    d'une page va jusqu'au bord haut (ou colle au header), le dernier jusqu'au bord bas (voir measure()). */
function renderSection(sec, si, env, pos) {
  const band = isBand(sec),
    style = {},
    gap = env.rc.gap;
  const firstGap = pos.key === 'recto' ? gap.headerToBody : PAGE.marginTop;
  /* filet entre deux sections sur fond blanc : espace au-dessus (15 / 18 / 24) + espace sous le filet (18 / 24 / 30), selon la densité ; sans filet, l'écart habituel */
  const ruled = !pos.first && sec.secRule !== false && band === pos.prevBand;
  const rulePad = ruled && !band;
  style.marginTop =
    (pos.first
      ? band
        ? 0
        : firstGap
      : band && pos.prevBand
        ? 0
        : rulePad
          ? gap.sectionRuleAbove + gap.sectionRuleBelow
          : gap.sectionBefore) + 'px';
  if (band) {
    style.background = `var(--c-${sec.bg})`;
    style.paddingTop = (pos.first ? firstGap : gap.bandPad) + 'px';
    style.paddingBottom = (pos.last ? PAGE.marginBottom : gap.bandPad) + 'px';
  }
  const cls = [
    'sec',
    band && 'sec-band',
    pos.first && 'sec-first',
    pos.last && 'sec-last',
    sec.subRules === false && 'sec-norules',
    pos.last && sec.alignBottom && 'sec-bottom',
  ]
    .filter(Boolean)
    .join(' ');
  const el = h('section', { class: cls, style, dataset: { sel: `sec:${si}`, ...(sec.bottomFit === 'fit' ? { bottomFit: '1' } : {}) } });
  el.style.setProperty('--rule', `var(--c-${sec.ruleColor || defaultRuleColor(sec)})`);
  applyFg(el, sec);
  env = fgEnv(env, sec);
  /* filet entre sections (vrai élément : l'export PDF le lit) : à `sectionRuleBelow` au-dessus du titre entre deux sections sur fond blanc, ou à la jonction de deux bandes de couleur ;
     entre un fond blanc et une bande, le changement de fond sert déjà de séparation */
  if (ruled)
    el.prepend(h('div', { class: 'sec-rule', style: { top: band ? '0px' : `calc(${-gap.sectionRuleBelow}px - var(--stroke) / 2)` } }));
  let host = el,
    W = GRID.contentW;
  if (isBox(sec)) {
    host = h('div', { class: 'sec-box' });
    strokeStyle(host)(sec);
    el.append(host);
    W = insetW(W, sec);
  }
  if (sec.title && sec.title.trim() && sec.showTitle !== false)
    host.append(titleLook(h('h2', { class: 'sec-title', innerHTML: inline(sec.title, env) }), 'section', env));
  sec.subs.forEach((sub, bi) => host.append(renderSub(sub, si, bi, env, W)));
  return el;
}

/** → { pages: [{el, key, content, top, max, used, overflow}], warnings: [] } */
export function renderDocument(doc) {
  const vars = cssVars(doc.theme, doc.colors, doc.density, doc.textSet);
  const env = { locale: doc.locale || 'en-GB', pal: paletteOf(doc.theme, doc.colors), fills: [], page: '', rc: renderCtx(doc), notes: [] };
  const pages = [];
  for (const key of ['recto', 'verso']) {
    env.page = key;
    const page = h('div', { class: `page page-${key}${doc.wrapFix ? ' wrapfix' : ''}`, dataset: { page: key } });
    applyVars(page, vars);
    /* césure automatique partout (menu Texte) : langue des coupures = celle du format des nombres */
    if (env.rc.textSet.hyph) {
      page.classList.add('hyph');
      page.setAttribute('lang', docLang(doc.locale));
    }
    const top = key === 'recto' ? HEADER.h : 0;
    if (key === 'recto') page.append(renderHeader(doc, env));
    const content = h('div', { class: 'content', style: { top: top + 'px' } });
    const list = doc.sections.map((s, si) => ({ s, si })).filter((x) => x.s.page === key);
    list.forEach((x, k) =>
      content.append(
        renderSection(x.s, x.si, env, { key, first: k === 0, last: k === list.length - 1, prevBand: k > 0 && isBand(list[k - 1].s) }),
      ),
    );
    page.append(content);
    const ft = String((doc.footer && doc.footer[key]) || '').trim();
    if (ft) {
      const fe = h('div', { class: 'page-footer', innerHTML: inline(ft, env) });
      const ls = list.length && list[list.length - 1].s;
      if (ls && isBand(ls)) applyFg(fe, ls); // sur la dernière bande, le pied de page prend la couleur de son texte
      page.append(fe);
    }
    const lastBand = list.length && isBand(list[list.length - 1].s);
    pages.push({ el: page, key, content, top, lastBand, max: PAGE.h - top - (lastBand ? 0 : PAGE.marginBottom) });
  }
  /* notes de bas de page de tout le document (appels {n|…} des textes et des tableaux, numérotés dans l'ordre de lecture) :
     à la fin de la dernière section du verso, poussées juste au-dessus du pied de page par measure() */
  if (env.notes.length) {
    const vp = pages.find((p) => p.key === 'verso'),
      host = (vp && vp.content.querySelector(':scope > .sec-last')) || (vp && vp.content);
    if (host)
      host.append(
        h(
          'div',
          { class: 'rich doc-notes' },
          env.notes.map((body, i) => h('p', { class: 'p-note rich-note', innerHTML: inline(`^^${i + 1}^^ ${body}`, env) })),
        ),
      );
  }
  return { pages, warnings: [], fills: env.fills };
}

/** hauteur du graphique lui-même (sans titre ni source) : celle du conteneur `data-viz-h`, sinon l'attribut `height` du SVG, sinon celle de l'élément */
export function vizChartH(n) {
  const bx = n.dataset && n.dataset.vizH ? n : n.querySelector && n.querySelector('[data-viz-h]');
  if (bx) return +bx.dataset.vizH;
  const sv = n.tagName.toLowerCase() === 'svg' ? n : n.querySelector('svg');
  return +(sv && sv.getAttribute('height')) || n.offsetHeight || 0;
}
/** Hauteur que doit avoir le graphique pour égaler la colonne voisine la plus haute de sa rangée (null s'il n'y a pas de voisine) :
    on masque la dataviz, la rangée prend alors la hauteur des autres colonnes, moins les marges de la colonne et le titre/source de la dataviz */
export function matchTarget(wrap, node) {
  const row = wrap.parentElement;
  if (!row || row.children.length < 2) return null;
  const chart = vizChartH(node),
    extra = Math.max(0, (node.offsetHeight || chart) - chart),
    cs = getComputedStyle(wrap);
  const own = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((a, k) => a + (parseFloat(cs[k]) || 0), 0);
  const prev = node.style.display;
  node.style.display = 'none';
  const rowH = row.offsetHeight;
  node.style.display = prev;
  const target = rowH - own - extra;
  return target >= 60 ? Math.floor(target / 3) * 3 : null;
}
/** Hauteur de la voisine la plus haute de la rangée, pour une colonne qui n'est pas une dataviz (null sans voisine) :
    on vide la colonne le temps de mesurer, la rangée prend alors la hauteur des autres */
export function matchColTarget(wrap) {
  const row = wrap.parentElement;
  if (!row || row.children.length < 2) return null;
  const kids = [...wrap.children],
    prev = wrap.style.minHeight;
  kids.forEach((k) => {
    k._d = k.style.display;
    k.style.display = 'none';
  });
  wrap.style.minHeight = '0px';
  const rowH = row.offsetHeight;
  kids.forEach((k) => {
    k.style.display = k._d;
  });
  wrap.style.minHeight = prev;
  return rowH >= 30 ? Math.round(rowH / 3) * 3 : null;
}
/** Dataviz en mode « Adapter à la colonne voisine » : redessinées à la hauteur de la voisine la plus haute */
function matchRows(fills) {
  for (const f of fills) {
    if (f.mode !== 'match') continue;
    const o = f.col.viz.opts,
      t = matchTarget(f.wrap, f.node);
    if (!t) continue;
    const target = Math.max(o.hmin || 90, Math.min(o.hmax || 900, t)),
      n = renderViz(f.col.viz, f.w, { ...f.env, fills: null, fillH: target });
    if (n) {
      f.node.replaceWith(n);
      f.node = n;
    }
  }
}

/** À appeler une fois les pages dans le DOM (mesures réelles). */
/** Dataviz en mode « Remplir la place disponible » : elles se partagent l'espace libre de leur page (quelques passes, bornées par hmin/hmax) */
function fillPage(p, fills) {
  const mine = fills.filter((f) => f.page === p.key && f.mode === 'fill');
  if (!mine.length) return;
  const chartH = (f) => vizChartH(f.node);
  mine.forEach((f) => {
    f.h = chartH(f);
  });
  for (let pass = 0; pass < 6; pass++) {
    const free = p.max - p.content.offsetHeight;
    if (free >= 0 && free < 3.5) break;
    let moved = 0;
    for (const f of mine) {
      const o = f.col.viz.opts,
        target = Math.max(o.hmin || 90, Math.min(o.hmax || 900, f.h + free / mine.length));
      if (Math.abs(target - f.h) < 0.5) continue;
      const n = renderViz(f.col.viz, f.w, { ...f.env, fills: null, fillH: target });
      if (!n) continue;
      f.node.replaceWith(n);
      f.node = n;
      f.h = chartH(f);
      moved++;
    }
    if (!moved) break;
  }
}

export function measure(result) {
  const warnings = [],
    overflows = []; // [{ page, over (px au-delà de la limite), hidden (px hors de la feuille, donc coupés), secs: [{ si, state: 'out' | 'cut' }] }]
  if (result.fills && result.fills.length) matchRows(result.fills);
  for (const p of result.pages) {
    if (result.fills && result.fills.length) fillPage(p, result.fills);
    p.used = p.content.offsetHeight;
    p.overflow = p.used > p.max + 0.5;
    if (p.overflow)
      warnings.push(
        `${p.key === 'recto' ? 'Recto' : 'Verso'} : le contenu dépasse de ${Math.ceil(p.used - p.max)} px — déplacez une section vers l’autre page ou raccourcissez-la.`,
      );
    // le dernier fond de la page descend jusqu'au bas de page (et au fond perdu à l'export)
    const last = p.content.querySelector('.sec-last');
    const lastIsBand = last && last.classList.contains('sec-band');
    if (last && last.classList.contains('sec-bottom') && !p.overflow) {
      /* « aligner en bas de la page » : le contenu s'arrête au-dessus de la marge basse. Fond sur toute la hauteur disponible (`bottomFit` faux)
         ou seulement sur la hauteur de la section, qui descend alors en bas de page (marge ajoutée au-dessus) */
      const bottom = lastIsBand ? PAGE.h - p.top : p.max,
        fit = last.dataset.bottomFit === '1';
      if (fit)
        last.style.marginTop = (parseFloat(last.style.marginTop) || 0) + Math.max(0, bottom - (last.offsetTop + last.offsetHeight)) + 'px';
      else last.style.minHeight = Math.max(0, bottom - last.offsetTop) + 'px';
    } else if (lastIsBand) last.style.minHeight = Math.max(0, PAGE.h - p.top - last.offsetTop) + 'px';
    /* notes de bas de page (verso) : descendues au bas de la dernière section, juste au-dessus de la marge basse et du pied de page */
    const notesEl = p.content.querySelector('.doc-notes');
    if (notesEl && last && !p.overflow) {
      if (!last.style.minHeight) last.style.minHeight = Math.max(0, p.max - last.offsetTop) + 'px';
      const k = p.el.getBoundingClientRect().height / (p.el.offsetHeight || 1) || 1, // zoom de l'aperçu
        cs = getComputedStyle(last),
        inner = last.getBoundingClientRect().bottom / k - (parseFloat(cs.paddingBottom) || 0), // bande : son rembourrage bas = la marge basse
        free = inner - notesEl.getBoundingClientRect().bottom / k;
      if (free > 0.5) notesEl.style.marginTop = (parseFloat(getComputedStyle(notesEl).marginTop) || 0) + free + 'px';
    }
    if (p.overflow) {
      /* sections qui sortent de la limite : 'out' = entièrement au-delà, 'cut' = coupée par la limite */
      const secs = [];
      p.content.querySelectorAll(':scope > .sec').forEach((s) => {
        const si = +String(s.dataset.sel || '').split(':')[1],
          top = s.offsetTop,
          bot = top + s.offsetHeight;
        if (top >= p.max - 0.5) secs.push({ si, state: 'out' });
        else if (bot > p.max + 0.5) secs.push({ si, state: 'cut' });
      });
      overflows.push({ page: p.key, over: Math.ceil(p.used - p.max), hidden: Math.max(0, Math.ceil(p.top + p.used - PAGE.h)), secs });
    }
    p.el.querySelectorAll('.tbl').forEach(layoutTable); // traits des tableaux : calés sur les tailles réelles des lignes et colonnes
    p.el.querySelectorAll('.dash').forEach((d) => {
      // cadre des pointillés : taille réelle du contenant, trait centré sur la bordure
      const box = d.parentElement,
        svg = d.firstChild,
        m = (parseFloat(svg.firstChild.getAttribute('stroke-width')) || STROKE.px) / 2,
        bw = box.offsetWidth,
        bh = box.offsetHeight;
      svg.setAttribute('width', bw);
      svg.setAttribute('height', bh);
      for (const e of svg.children) {
        const k = e.dataset.side,
          set = (o) => Object.entries(o).forEach(([a, v]) => e.setAttribute(a, v));
        if (k === 'all') set({ x: m, y: m, width: Math.max(0, bw - 2 * m), height: Math.max(0, bh - 2 * m) });
        else if (k === 't') set({ x1: 0, y1: m, x2: bw, y2: m });
        else if (k === 'b') set({ x1: 0, y1: bh - m, x2: bw, y2: bh - m });
        else if (k === 'l') set({ x1: m, y1: 0, x2: m, y2: bh });
        else set({ x1: bw - m, y1: 0, x2: bw - m, y2: bh });
      }
    });
    if (p.key === 'recto') {
      const top = p.el.querySelector('.hd-top'),
        bot = p.el.querySelector('.hd-bottom'),
        inner = p.el.querySelector('.hd-inner');
      /* le texte est calé sur la bande de 132 px de l'image, mais il peut déborder dessous : seul le bas du header (moins GAP.boxPad × 2) est une vraie limite */
      const hd = p.el.querySelector('.hd'),
        room = inner && hd ? inner.clientHeight + (hd.clientHeight - inner.clientHeight) / 2 - GAP.boxPad : 0;
      if (top && bot && inner && bot.offsetTop + bot.offsetHeight > room + 0.5)
        warnings.push('Header : titre trop long, il ne tient pas dans la hauteur du header.');
    }
  }
  result.warnings = warnings;
  result.overflows = overflows;
  return result;
}
