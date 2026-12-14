/* Liste à icônes : pastille ronde 0,5 pt + pictogramme + texte. */
import { VIZ } from '../tokens.js';
import { s, el, SW, pxOf, inlineMk, typeIn, colorRef } from './util.js';
import { ICONS, ICON_OPTIONS, customChoices } from './icons.js';
import { iconNode, iconImportPanel } from './picto.js';
import { t } from '../i18n.js';
import { itemTexts, styleOf, tagText, leadLh } from './labelstyle.js';

/** traits en multiples de 0,5 pt ; « Fin » = l'aspect d'avant */
const STROKE_K = { thin: 1, medium: 2, thick: 3 };
const STROKE_OPTIONS = { thin: 'Fin', medium: 'Moyen', thick: 'Épais' };

export default {
  label: 'Liste à icônes',
  leads: true, // libellés sur plusieurs lignes : la barre du libellé propose l'interlignage (serré, normal, large)
  icon: 'list-check',
  family: 'list',
  defaults: () => ({
    scale: '1',
    circle: true,
    items: [
      { icon: 'sliders', text: t('Premier élément de liste') },
      { icon: 'send', text: t('Deuxième élément de liste') },
      { icon: 'pencil', text: t('Troisième élément de liste') },
    ],
  }),
  textItems: itemTexts('items', 'text', 'Texte'),
  fields: [
    { k: 'circle', g: 'struct', t: 'bool', label: 'Cercle autour de l’icône' },
    { k: 'listCols', g: 'struct', t: 'select', label: 'Colonnes', options: { 1: '1', 2: '2', 3: '3' }, def: '1' },
    {
      k: 'rowGap',
      g: 'dims',
      t: 'select',
      label: 'Espace entre les éléments',
      options: { normal: 'Normal', tight: 'Réduit', none: 'Aucun' },
    },
    { k: 'bracket', g: 'bracket', t: 'bool', label: 'Accolade à gauche' },
    {
      k: 'bracketGap',
      g: 'bracket',
      when: (o) => !!o.bracket,
      why: 'Activez « Accolade à gauche » pour la régler.',
      t: 'select',
      label: 'Accolade : espace avant la liste',
      options: { normal: 'Normal', tight: 'Réduit', none: 'Aucun' },
    },
    {
      k: 'bracketLink',
      g: 'bracket',
      when: (o) => !!o.bracket,
      why: 'Activez « Accolade à gauche » pour la régler.',
      t: 'number',
      label: 'Accolade : trait de liaison (px)',
      min: 0,
      max: 120,
    },
    {
      k: 'circleWidth',
      g: 'dims',
      when: (o) => o.circle !== false,
      why: 'Activez « Cercle autour de l’icône » pour régler son trait.',
      t: 'select',
      label: 'Trait du cercle',
      options: STROKE_OPTIONS,
      def: 'thin',
    },
    { k: 'iconStroke', g: 'dims', t: 'select', label: 'Trait des icônes', options: STROKE_OPTIONS, def: 'thin' },
    { k: 'scale', g: 'dims', t: 'select', label: 'Taille des icônes et du texte', options: { 1: 'Normal', 1.5: 'Grand', 2: 'Très grand' } },
    {
      t: 'node',
      g: 'data',
      build: (root, ctx) => {
        const n = document.createElement('div');
        n.className = 'f';
        n.append(...iconImportPanel(root, ctx));
        return n;
      },
    },
  ],
  /** Éléments de la liste dans la grille de données (comme les autres types) : icône, texte mis en forme, couleur de l'icône (vide = celle du texte) */
  data: {
    k: 'items',
    min: 1,
    cols: [
      { k: 'icon', label: 'Icône', t: 'text', icons: true, options: (root, icons) => ({ ...ICON_OPTIONS, ...customChoices(root, icons) }) },
      { k: 'text', label: 'Texte', t: 'text', rich: 'chart' },
      { k: 'color', label: 'Couleur de l’icône', t: 'color', auto: true, def: '' },
    ],
    item: () => ({ icon: 'check', text: t('Nouvel élément'), color: '' }),
  },
  render(o, W, env) {
    const T = typeIn(env); // styles du document (menu Texte)
    const sc = +o.scale || 1,
      ring = o.circle !== false,
      C = VIZ.iconCircle * sc,
      G = (ring ? VIZ.iconGlyph : VIZ.iconCircle * 0.9) * sc,
      bodyPx = pxOf(T.body.size) * sc,
      cw = SW * (STROKE_K[o.circleWidth] ?? 1),
      iw = SW * (STROKE_K[o.iconStroke] ?? 1);
    /* style du texte posé dans l'aperçu (barre de mise en forme : `items[i].st`, tous : `names`) ; vrai style CSS du bloc, lu par l'export PDF */
    const textStyle = (it) => {
      const st = styleOf(o, it),
        px = +st.size > 0 ? pxOf(+st.size) : sc !== 1 ? bodyPx : 0,
        out = {};
      if (px) Object.assign(out, { fontSize: px + 'px', lineHeight: leadLh((T.body.lh * px) / pxOf(T.body.size), st) + 'px' });
      else if (st.lead && st.lead !== 'normal') out.lineHeight = leadLh(T.body.lh, st) + 'px'; // interlignage posé dans l'aperçu
      if (st.bold === true || st.bold === false) out.fontWeight = st.bold ? '700' : '400';
      if (st.italic) out.fontStyle = 'italic';
      if (st.underline) out.textDecoration = 'underline';
      if (st.color) out.color = colorRef(st.color);
      return Object.keys(out).length ? out : null;
    };
    /* en grille (2 ou 3 colonnes) : les éléments se suivent ligne par ligne ; réordonner les glisse vers la case la plus proche */
    const nc = Math.min(3, Math.max(1, Math.round(+o.listCols || 1)));
    const list = el('div', {
      class: 'viz-icons' + (nc > 1 ? ' vi-grid' : ''),
      style: {
        ...(o.rowGap === 'tight' ? { rowGap: '3px' } : o.rowGap === 'none' ? { rowGap: '0' } : {}),
        ...(nc > 1 ? { gridTemplateColumns: `repeat(${nc}, minmax(0, 1fr))` } : {}),
      },
    });
    (o.items || []).forEach((it, idx) => {
      const k = G / 24,
        isCustom = String(it.icon || '').startsWith('custom:');
      const ic = ICONS[it.icon] || ICONS.check;
      const svg = s(
        'svg',
        {
          width: C,
          height: C,
          viewBox: `0 0 ${C} ${C}`,
          class: 'vi-ic',
          style: it.color ? { color: colorRef(it.color) } : null, // couleur de l'icône et de son cercle (vide = couleur du texte)
          'data-color': env && env.ui ? `items.${idx}.color` : null, // choisie au clic dans l'aperçu
        },
        ring ? s('circle', { cx: C / 2, cy: C / 2, r: C / 2 - cw / 2, fill: 'none', stroke: 'currentColor', 'stroke-width': cw }) : null,
        isCustom
          ? iconNode(o, it.icon, (C - G) / 2, (C - G) / 2, G, G, it.color || 'text', env.rc.icons)
          : s('path', {
              d: ic.d,
              fill: 'none',
              stroke: 'currentColor',
              'stroke-width': iw / k,
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
              transform: `translate(${(C - G) / 2} ${(C - G) / 2}) scale(${k})`,
            }),
      );
      list.append(
        el(
          'div',
          {
            class: 'vi-row',
            style: { ...(sc !== 1 ? { minHeight: C + 'px' } : {}), ...(env && env.ui ? { cursor: 'grab' } : {}) },
            ...(env && env.ui ? { 'data-reorder': `items:${idx}`, 'data-axis': nc > 1 ? 'xy' : 'y' } : {}),
          },
          svg,
          tagText(
            el('div', {
              class: 'vi-text',
              style: textStyle(it),
              innerHTML: inlineMk(it.text, false, env.rc.typo),
            }),
            env,
            `items.${idx}`,
          ),
        ),
      );
    });
    if (o.bracket) {
      // accolade : bordures réelles (lues par l'export PDF), sur toute la hauteur de la liste
      const line = `${SW}px solid var(--c-blue)`;
      const bg = { tight: 6, none: 0 }[o.bracketGap] ?? 15,
        lk = Math.max(0, +o.bracketLink || 0);
      Object.assign(list.style, { position: 'relative', paddingLeft: 18 + bg + 'px' });
      list.append(
        el('div', {
          class: 'vi-brace',
          style: {
            position: 'absolute',
            left: '9px',
            top: '0',
            bottom: '0',
            width: '9px',
            boxSizing: 'border-box',
            borderLeft: line,
            borderTop: line,
            borderBottom: line,
            borderRadius: '6px 0 0 6px',
          },
        }),
        el('div', {
          class: 'vi-brace-tick',
          style: { position: 'absolute', left: -lk + 'px', top: '50%', width: 9 + lk + 'px', borderTop: line },
        }),
      );
    }
    return { node: list };
  },
};
