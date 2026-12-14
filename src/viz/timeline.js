/* Frise chronologique : verticale ou horizontale. Une ligne de 0,5 pt, un repère rond par événement (couleur au choix),
   date en chiffres Source Serif, titre en gras puis texte qui passe à la ligne ; « Alterner » répartit les événements de part et d'autre. */
import { VIZ } from '../tokens.js';
import { reorderHit, s, SW, colorRef, pxOf, fmt, mw, SANS, SERIF, textLines, drawLines, heightOf, typeIn } from './util.js';
import { t } from '../i18n.js';
import { itemTexts, styleOf, tagText, applyText, leadLh } from './labelstyle.js';

/** Valeurs d'origine : trait 0,5 pt, repères de 5 px de rayon */
const LOOK = { lineWidth: 'thin', markSize: 'medium' };
const GAP_K = { none: 0, tight: 0.5, normal: 1, loose: 2 }; // écart entre les événements (`rowGap`, même clé que la liste à icônes)
const WIDTH_K = { thin: 1, medium: 2, thick: 3, xthick: 5 }; // mêmes crans que les courbes, en multiples de 0,5 pt
const MARK_R = { small: 3.5, medium: 5, large: 7 };

export default {
  label: 'Frise chronologique',
  leads: true, // libellés sur plusieurs lignes : la barre du libellé propose l'interlignage (serré, normal, large)
  icon: 'timeline',
  family: 'trend',
  heights: ['auto', 'fixed', 'fill'],
  textItems: itemTexts('rows', [
    ['title', 'Titre'],
    ['text', 'Texte'],
  ]),
  defaults: () => ({
    orientation: 'vertical',
    alternate: false,
    showDates: true,
    tail: 'dashed',
    rows: [
      ['2021', 'Launch', 'The programme is announced.'],
      ['2022', 'First results', 'Early adopters report a clear impact on their daily work.'],
      ['2023', 'Extension', 'Three new member states join.'],
      ['2025', 'Review', 'An independent evaluation concludes the first phase.'],
    ].map(([date, title, text]) => ({ date, title, text, color: 'blue' })),
  }),
  fields: [
    { k: 'orientation', g: 'struct', t: 'select', label: 'Orientation', options: { vertical: 'Verticale', horizontal: 'Horizontale' } },
    { k: 'alternate', g: 'struct', t: 'bool', label: 'Alterner les événements de part et d’autre de la ligne' },
    { k: 'showDates', g: 'labels', t: 'bool', label: 'Afficher les dates' },
    {
      k: 'tail',
      g: 'struct',
      t: 'select',
      label: 'Extrémités de la ligne',
      options: {
        dashed: 'Prolongées, en pointillés',
        solid: 'Prolongées, en trait plein',
        none: 'Aucune : la ligne commence au premier cercle',
      },
    },
    {
      k: 'lineWidth',
      g: 'dims',
      t: 'select',
      label: 'Épaisseur du trait',
      options: { thin: 'Fin', medium: 'Moyen', thick: 'Épais', xthick: 'Très épais' },
      def: LOOK.lineWidth,
    },
    {
      k: 'markSize',
      g: 'dims',
      t: 'select',
      label: 'Taille des repères',
      options: { small: 'Petit', medium: 'Moyen', large: 'Grand' },
      def: LOOK.markSize,
    },
    {
      k: 'rowGap',
      g: 'dims',
      t: 'select',
      label: 'Espace entre les événements',
      options: { none: 'Aucun', tight: 'Réduit', normal: 'Normal', loose: 'Large' },
      def: 'normal',
    },
  ],
  data: {
    k: 'rows',
    min: 1,
    cols: [
      { k: 'date', label: 'Date', t: 'text' },
      { k: 'title', label: 'Titre', t: 'text', ml: true, rich: 'chart' },
      { k: 'text', label: 'Texte', t: 'text', ml: true, rich: 'chart' },
      { k: 'color', label: 'Couleur', t: 'color', def: 'blue' },
    ],
    item: () => ({ date: '', title: '', text: '', color: 'blue' }),
  },
  dataHint: 'Une ligne par événement, dans l’ordre d’affichage. Entrée = retour à la ligne dans le titre et le texte.',
  render(o, W, env) {
    const T = typeIn(env); // styles du document (menu Texte)
    const items = (o.rows || []).filter((r) => r.date || r.title || r.text),
      capPx = pxOf(T.caption.size),
      lh = T.caption.lh,
      numPx = pxOf(T.captionNum.size);
    const R = MARK_R[o.markSize] ?? MARK_R[LOOK.markSize],
      lw = SW * (WIDTH_K[o.lineWidth] ?? WIDTH_K[LOOK.lineWidth]);
    const showDates = o.showDates !== false,
      horizontal = o.orientation === 'horizontal';
    const mk = (H) => s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
    if (!items.length) {
      const v = mk(40);
      v.append(s('text', { x: 0, y: capPx, 'font-size': capPx }, t('Aucune donnée')));
      return { node: v };
    }
    const dateNode = (txt, x, y, anchor) =>
      s(
        'text',
        {
          x,
          y: y + lh / 2 + 0.33 * numPx,
          'text-anchor': anchor,
          'font-size': numPx,
          'font-weight': 700,
          style: { fontFamily: 'var(--t-captionNum-family)' },
        },
        txt,
      );
    const dot = (cx, cy, color, it) =>
      s('circle', {
        cx,
        cy,
        r: R,
        fill: colorRef(color || 'blue'),
        stroke: 'currentColor',
        'stroke-width': SW,
        'data-color': env.ui && it ? `rows.${idxOf(it)}.color` : null, // couleur de l'événement, cliquable dans l'aperçu
      });
    /* bloc d'un événement : titre (gras) puis texte, au style posé dans l'aperçu (`rows[i].st`, tous : `names`) ; corps et interligne à l'échelle */
    const block = (it, maxW) => {
      const st = styleOf(o, it),
        px = +st.size > 0 ? pxOf(+st.size) : capPx,
        blh = leadLh((lh * px) / capPx, st); // interlignage posé dans l'aperçu (serré, normal, large)
      let lines = textLines(it.title || '', it.text || '', px, maxW);
      if (st.bold === true || st.bold === false) lines = lines.map((l) => ({ ...l, runs: l.runs.map((r) => ({ ...r, b: st.bold })) }));
      const dateH = showDates && it.date ? lh : 0;
      return { lines, dateH, px, blh, st, h: dateH + lines.length * blh };
    };
    const idxOf = (it) => (o.rows || []).indexOf(it);
    /* texte et date posés, marqués cliquables dans l'éditeur (date : canal `date`) */
    const textNode = (it, b, x, y, anchor) =>
      tagText(applyText(drawLines(b.lines, x, y, b.blh, b.px, anchor), { ...b.st, bold: undefined }), env, `rows.${idxOf(it)}`);
    const dateOf = (it, x, y, anchor) => {
      const st = styleOf(o, it, 'date'),
        n = dateNode(it.date, x, y, anchor);
      if (+st.size > 0) n.setAttribute('font-size', pxOf(+st.size));
      return tagText(applyText(n, st), env, `rows.${idxOf(it)}`, 'date');
    };
    const stretch = (natural) =>
      o.hmode === 'fixed' || o.hmode === 'fill' || o.hmode === 'match' ? Math.max(0, heightOf(o, W, env, natural) - natural) : 0;

    /* extrémités de la ligne : prolongée en pointillés (un tiers plein puis des tirets, pour dire « ça continue »), prolongée en trait plein, ou aucune
       (la ligne commence au premier cercle et finit au dernier) */
    const tail = o.tail || 'dashed',
      TL = 24;
    const line = (svg, x1, y1, x2, y2, dash) =>
      svg.append(s('line', { x1, y1, x2, y2, stroke: 'currentColor', 'stroke-width': lw, 'stroke-dasharray': dash || null }));
    const tailSeg = (svg, xa, ya, xb, yb) => {
      // a : côté du cercle, b : extrémité
      if (Math.hypot(xb - xa, yb - ya) < 1) return;
      if (tail === 'solid') {
        line(svg, xa, ya, xb, yb);
        return;
      }
      const xm = xa + (xb - xa) * 0.35,
        ym = ya + (yb - ya) * 0.35;
      line(svg, xa, ya, xm, ym);
      line(svg, xm, ym, xb, yb, '3 3');
    };

    const gapK = GAP_K[o.rowGap] ?? 1; // écart entre les événements (12 px en vertical, 10 px entre textes en horizontal)
    if (!horizontal) {
      const alt = o.alternate && W >= 240,
        lineX = alt ? W / 2 : R + 1,
        side = alt ? W / 2 - R - 12 : W - (2 * R + 14) - 1,
        top = tail === 'none' ? 0 : TL;
      const laid = [];
      const end = { l: 0, r: 0 };
      let prevY = -1e9;
      items.forEach((it, i) => {
        const left = alt && i % 2 === 1,
          b = block(it, side),
          h = b.h,
          k = left ? 'l' : 'r';
        const y = Math.max(end[k], prevY + lh * 1.6);
        end[k] = y + h + 12 * gapK;
        prevY = y;
        laid.push({ it, b, left, y, h });
      });
      const n = laid.length,
        natural = Math.max(...laid.map((l) => l.y + l.h)) + top,
        extra = stretch(natural);
      const yOf = (l, i) => l.y + top + (n > 1 ? (extra * i) / (n - 1) : 0),
        d0 = yOf(laid[0], 0) + lh / 2,
        d1 = yOf(laid[n - 1], n - 1) + lh / 2;
      const H = Math.max(natural + extra, tail === 'none' ? 0 : d1 + TL),
        svg = mk(H);
      if (n > 1) line(svg, lineX, d0, lineX, d1);
      if (tail !== 'none') {
        tailSeg(svg, lineX, d0 - R, lineX, 0);
        tailSeg(svg, lineX, d1 + R, lineX, d1 + TL);
      }
      laid.forEach((l, i) => {
        const y = yOf(l, i),
          x = l.left ? lineX - R - 10 : lineX + R + 10,
          anchor = l.left ? 'end' : 'start';
        svg.append(dot(lineX, y + lh / 2, l.it.color, l.it));
        if (l.b.dateH) svg.append(dateOf(l.it, x, y, anchor));
        svg.append(textNode(l.it, l.b, x, y + l.b.dateH, anchor));
      });
      laid.forEach((l, i) =>
        svg.append(reorderHit(env, 'rows', (o.rows || []).indexOf(l.it), 'y', 0, yOf(l, i) - 4, W, Math.max(l.h, lh) + 8)),
      );
      return { node: svg };
    }

    /* horizontale : une colonne par événement, la ligne en haut (ou au milieu quand on alterne) */
    const n = items.length,
      none = tail === 'none' && n > 1;
    const xs = items.map((_, i) => (none ? R + 1 + (i * (W - 2 * R - 2)) / (n - 1) : (W / n) * (i + 0.5))); // sans extrémités : le 1er cercle est au début de la ligne
    const pitch = none ? (W - 2 * R - 2) / (n - 1) : W / n,
      alt = o.alternate && n > 1,
      tw = Math.max(36, (alt ? 2 * pitch : pitch) - 10 * gapK); // en alternance, deux colonnes voisines d'un même côté sont à 2 pas
    const anchorAt = (i) => (none && i === 0 ? 'start' : none && i === n - 1 ? 'end' : 'middle'),
      tx = (i, a) => (a === 'start' ? 0 : a === 'end' ? W : xs[i]);
    /* un texte centré sur sa colonne ne doit jamais sortir de la dataviz : largeur limitée par la distance au bord le plus proche */
    const twAt = (i) =>
      anchorAt(i) !== 'middle' ? Math.max(36, Math.min(tw, W)) : Math.max(36, Math.min(tw, 2 * Math.min(xs[i], W - xs[i]) - 4));
    const blocks = items.map((it, i) => block(it, twAt(i))),
      hOf = (b) => b.h;
    const up = alt ? Math.max(0, ...blocks.filter((_, i) => i % 2 === 1).map(hOf)) : showDates ? lh : 0,
      down = Math.max(0, ...blocks.filter((_, i) => !alt || i % 2 === 0).map((b) => (alt ? hOf(b) : b.lines.length * b.blh)));
    const lineY = up + (up ? 10 : 0) + R + 1,
      natural = lineY + R + 8 + down,
      extra = stretch(natural),
      H = natural + extra;
    const svg = mk(H);
    if (n > 1) line(svg, xs[0], lineY, xs[n - 1], lineY);
    if (tail !== 'none') {
      tailSeg(svg, xs[0] - R, lineY, 0, lineY);
      tailSeg(svg, xs[n - 1] + R, lineY, W, lineY);
    }
    items.forEach((it, i) => {
      const b = blocks[i],
        above = alt && i % 2 === 1,
        an = anchorAt(i),
        x = tx(i, an);
      svg.append(dot(xs[i], lineY, it.color, it));
      if (alt) {
        const y0 = above ? lineY - R - 8 - hOf(b) : lineY + R + 8;
        if (b.dateH) svg.append(dateOf(it, x, y0, an));
        svg.append(textNode(it, b, x, y0 + b.dateH, an));
      } else {
        if (b.dateH) svg.append(dateOf(it, x, lineY - R - 8 - lh, an));
        svg.append(textNode(it, b, x, lineY + R + 8, an));
      }
    });
    items.forEach((it, i) => svg.append(reorderHit(env, 'rows', (o.rows || []).indexOf(it), 'x', xs[i] - pitch / 2, 0, pitch, H)));
    return { node: svg };
  },
};
