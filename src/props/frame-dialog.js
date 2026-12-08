/* Fenêtre « Exporter dans un cadre » : réglages du cadre (format, taille, marge, alignement, fond) à gauche, aperçu en direct à droite.
   L'élément est rendu une seule fois (elementSvg) ; l'aperçu est recomposé à chaque réglage avec le même calcul que l'export (frameLayout).
   Les réglages sont ceux de la carte « Exporter » (objet `p`, gardé par `save`) : la carte et la fenêtre restent d'accord. */
import { quiet } from '../../js/errlog.js';
import { h, ico } from '../render.js';
import { t, getLang } from '../i18n.js';
import { richSelect } from '../colorselect.js';
import { toneKeys, colorLabel } from '../tokens.js';
import { elementSvg } from '../raster.js';
import { FRAMES, frameSize, frameLayout, frameBgCss } from '../frame.js';

const MAX_W = 560,
  MAX_H = 420;
const ALIGN = [
  ['Haut gauche', 0, 0],
  ['Haut', 0.5, 0],
  ['Haut droite', 1, 0],
  ['Gauche', 0, 0.5],
  ['Centre', 0.5, 0.5],
  ['Droite', 1, 0.5],
  ['Bas gauche', 0, 1],
  ['Bas', 0.5, 1],
  ['Bas droite', 1, 1],
];
/* plus petit texte lisible une fois exporté : en pixels de l'image (cadre en px) ou en points (cadre en mm) */
const MIN_PX = 12,
  MIN_PT = 6;
const fmt = (n) => String(Math.round(n * 10) / 10).replace('.', getLang() === 'fr' ? ',' : '.');

/** → promesse : true si le fichier a été téléchargé ; `download(p)` lance l'export */
export function openFrameDialog({ ctx, path, p, save, formatLabel, download }) {
  const doc = ctx.getDoc();
  if (!FRAMES[p.frame] || p.frame === 'native') p.frame = '16x9';
  const opaque = p.format === 'jpg' || p.format === 'png',
    raster = p.format !== 'svg' && p.format !== 'pdf';
  if (opaque && (!p.bg || p.bg === 'none')) p.bg = 'white';
  return new Promise((resolve) => {
    let el = null; // { src, ew, eh, minFont } : l'élément rendu une fois
    const set = (k, v) => {
      p[k] = v;
      save(p);
      draw();
    };

    /* aperçu */
    const img = h('img', { class: 'fr-el', alt: '' });
    const box = h('div', { class: 'fr-frame' }, img);
    const stage = h('div', { class: 'fr-stage' }, box);
    const sizeNote = h('p', { class: 'hint fr-size' });
    const warn = h('p', { class: 'hint fr-warn', role: 'status' });

    /* réglages */
    const side = h('div', { class: 'fr-side' });
    const go = h(
      'button',
      { type: 'submit', class: 'btn primary' },
      ico('download'),
      h('span', { textContent: t('Télécharger') + ' ' + formatLabel }),
    );

    function controls() {
      const frameSel = richSelect({
        value: p.frame,
        options: Object.fromEntries(
          Object.entries(FRAMES)
            .filter(([k]) => k !== 'native')
            .map(([k, o]) => [k, o.label]),
        ),
        text: true,
        lead: () => ico('aspect-ratio'),
        onChange: (v) => {
          if (v === 'custom' && !(+p.cw && +p.ch)) {
            const cur = frameSize(p);
            Object.assign(p, cur ? { cw: cur.ow, ch: cur.oh, cunit: cur.unit } : { cw: 1200, ch: 800, cunit: 'px' });
          }
          set('frame', v);
          controls();
        },
      });
      const num = (k) =>
        h('input', {
          type: 'number',
          min: 1,
          step: 'any',
          value: p[k],
          'aria-label': k === 'cw' ? t('Largeur') : t('Hauteur'),
          oninput: (e) => {
            const v = +e.target.value;
            if (v > 0) set(k, v);
          },
        });
      const seg = (key, choices, onPick) =>
        h(
          'div',
          { class: 'seg seg-text' },
          Object.entries(choices).map(([v, l]) =>
            h('button', {
              type: 'button',
              class: String(p[key]) === v ? 'on' : '',
              'aria-pressed': String(String(p[key]) === v),
              textContent: l,
              onclick: () => {
                onPick(v);
                controls();
              },
            }),
          ),
        );
      const custom =
        p.frame === 'custom'
          ? h(
              'div',
              { class: 'fr-custom' },
              num('cw'),
              h('span', { textContent: '×' }),
              num('ch'),
              seg('cunit', { px: 'px', mm: 'mm' }, (v) => set('cunit', v)),
            )
          : null;
      const sz = frameSize(p, p.dpi);
      const dpiSeg =
        raster && sz && sz.unit === 'mm'
          ? h(
              'div',
              { class: 'f' },
              h('div', { class: 'hint', textContent: t('Résolution') }),
              seg('dpi', { 150: '150 dpi', 300: '300 dpi' }, (v) => set('dpi', +v)),
            )
          : null;
      const margin = h('input', {
        type: 'range',
        min: 0,
        max: 30,
        step: 1,
        value: Math.round((p.margin ?? 0.06) * 100),
        'aria-label': t('Marge'),
        oninput: (e) => {
          marginVal.textContent = e.target.value + ' %';
          set('margin', +e.target.value / 100);
        },
      });
      const marginVal = h('span', { class: 'fr-val', textContent: Math.round((p.margin ?? 0.06) * 100) + ' %' });
      const ax = p.ax ?? 0.5,
        ay = p.ay ?? 0.5;
      const align = h(
        'div',
        { class: 'fr-align', role: 'group', 'aria-label': t('Alignement') },
        ALIGN.map(([name, x, y]) => {
          const on = x === ax && y === ay;
          return h('button', {
            type: 'button',
            class: on ? 'on' : '',
            title: t(name),
            'aria-label': t(name),
            'aria-pressed': String(on),
            onclick: () => {
              p.ax = x;
              set('ay', y);
              controls();
            },
          });
        }),
      );
      const vars = Object.fromEntries(toneKeys(doc).map((k) => [k, frameBgCss(doc, k)]));
      const bgs = [...(opaque ? [] : ['none']), ...toneKeys(doc)];
      const swatches = h(
        'div',
        { class: 'swrow fr-bg' },
        bgs.map((k) =>
          h('button', {
            type: 'button',
            class: 'hv-sw' + (k === 'none' ? ' none' : '') + ((p.bg || 'none') === k ? ' on' : ''),
            style: k === 'none' ? {} : { background: vars[k] || '#fff' },
            title: k === 'none' ? t('Aucun (transparent)') : t(colorLabel(doc, k)),
            'aria-label': k === 'none' ? t('Aucun (transparent)') : t(colorLabel(doc, k)),
            onclick: () => {
              set('bg', k);
              controls();
            },
          }),
        ),
      );
      side.replaceChildren(
        ...[
          h('div', { class: 'f' }, h('div', { class: 'hint', textContent: t('Cadre') }), frameSel, custom),
          sizeNote,
          dpiSeg,
          h(
            'div',
            { class: 'f' },
            h('div', { class: 'hint', textContent: t('Marge') }),
            h('div', { class: 'fr-range' }, margin, marginVal),
          ),
          h('div', { class: 'f' }, h('div', { class: 'hint', textContent: t('Alignement') }), align),
          h('div', { class: 'f' }, h('div', { class: 'hint', textContent: t('Fond') }), swatches),
        ].filter(Boolean),
      );
    }

    function draw() {
      const sz = frameSize(p, p.dpi);
      if (!sz) return;
      const k = Math.min(MAX_W / sz.w, MAX_H / sz.h);
      const bg = frameBgCss(doc, p.bg);
      Object.assign(box.style, { width: sz.w * k + 'px', height: sz.h * k + 'px', background: bg || '' });
      box.classList.toggle('clear', !bg);
      const px = (n) => Math.round(n).toLocaleString();
      sizeNote.textContent =
        sz.unit === 'mm'
          ? `${fmt(sz.ow)} × ${fmt(sz.oh)} mm` + (raster ? ` · ${px(sz.w * sz.raster)} × ${px(sz.h * sz.raster)} px` : '')
          : `${px(sz.ow)} × ${px(sz.oh)} px`;
      if (!el) return;
      const L = frameLayout(el.ew, el.eh, { ...sz, margin: p.margin ?? 0.06, ax: p.ax ?? 0.5, ay: p.ay ?? 0.5 });
      Object.assign(img.style, {
        left: L.x * k + 'px',
        top: L.y * k + 'px',
        width: el.ew * L.s * k + 'px',
        height: el.eh * L.s * k + 'px',
      });
      /* lisibilité : corps du plus petit texte une fois exporté */
      warn.textContent = '';
      warn.classList.remove('warn');
      if (el.minFont) {
        const out = el.minFont * L.s * (sz.unit === 'mm' ? 0.75 : 1),
          unit = sz.unit === 'mm' ? 'pt' : 'px',
          low = out < (sz.unit === 'mm' ? MIN_PT : MIN_PX);
        warn.textContent =
          t('Plus petit texte une fois exporté :') +
          ` ${fmt(out)} ${unit}` +
          (low ? ' — ' + t('difficile à lire. Réduisez la marge ou choisissez un cadre plus proche de la forme de l’élément.') : '');
        warn.classList.toggle('warn', low);
      }
    }

    const dlg = h('dialog', { class: 'modal dg-frame', 'aria-label': t('Exporter dans un cadre') });
    let done = false;
    dlg.append(
      h(
        'form',
        {
          method: 'dialog',
          class: 'modal-form',
          onsubmit: async (e) => {
            e.preventDefault();
            go.disabled = true;
            try {
              done = (await download(p)) !== false;
            } finally {
              go.disabled = false;
            }
            if (done) dlg.close();
          },
        },
        h(
          'div',
          { class: 'fr-body' },
          h('h2', { textContent: t('Exporter dans un cadre') + ' — ' + formatLabel }),
          h('div', { class: 'fr-main' }, side, h('div', { class: 'fr-view' }, stage, warn)),
        ),
        h(
          'div',
          { class: 'modal-actions' },
          h('button', { type: 'button', class: 'btn', textContent: t('Annuler'), onclick: () => dlg.close() }),
          go,
        ),
      ),
    );
    dlg.addEventListener('close', () => {
      dlg.remove();
      resolve(done);
    });
    controls();
    draw();
    document.body.append(dlg);
    dlg.showModal();
    go.focus();
    stage.classList.add('loading');
    elementSvg(doc, path, { transparent: true })
      .then(({ svg, width, height, minFont }) => {
        el = { ew: width, eh: height, minFont };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        stage.classList.remove('loading');
        draw();
      })
      .catch((e) => {
        console.error('aperçu du cadre', e);
        quiet(e, 'export:frame');
        stage.classList.remove('loading');
        warn.textContent = t('Aperçu indisponible dans ce navigateur.');
      });
  });
}
