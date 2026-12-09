/* Carte « Exporter » commune au header, aux sections, sous-sections et colonnes : l'élément seul en PNG, JPG, SVG ou PDF (ctx.exporter.exportElement),
   à sa taille ou dans un cadre standard (16:9, 4:3…, frame.js) réglé dans la fenêtre d'aperçu (frame-dialog.js). */
import { quiet } from '../../js/errlog.js';
import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { PDF_PROFILES } from '../export.js';
import { richSelect } from '../colorselect.js';
import { alertBox } from '../dialogs.js';
import { FRAMES, frameSize } from '../frame.js';
import { openFrameDialog } from './frame-dialog.js';

const KEY = 'factsheet-creator-element-export';
const FORMATS = {
  'png-t': { label: 'PNG transparent', icon: 'photo', ext: 'PNG' },
  png: { label: 'PNG avec fond', icon: 'photo', ext: 'PNG' },
  jpg: { label: 'JPG', icon: 'file-type-jpg', ext: 'JPG' },
  svg: { label: 'SVG', icon: 'file-type-svg', ext: 'SVG' },
  pdf: { label: 'PDF', icon: 'file-type-pdf', ext: 'PDF' },
  /* l'élément lui-même (clip de clip.js) : réimportable par « Ouvrir un fichier… », hors header (rien où le coller) */
  json: { label: 'JSON (réimportable)', icon: 'braces', ext: 'JSON' },
};
const DPIS = { 150: '150 dpi', 300: '300 dpi' };
const pref = () => {
  let p = {};
  try {
    p = JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch (e) {
    /* préférences non lues */
  }
  return {
    format: FORMATS[p.format] ? p.format : 'png-t',
    dpi: DPIS[p.dpi] ? +p.dpi : 300,
    profile: PDF_PROFILES[p.profile] ? p.profile : 'x4',
    bleed: p.bleed === true,
    /* cadre (frame.js) : clé de FRAMES, taille du cadre personnalisé, marge (fraction du petit côté), alignement, fond */
    frame: FRAMES[p.frame] ? p.frame : 'native',
    cw: +p.cw > 0 ? +p.cw : 1200,
    ch: +p.ch > 0 ? +p.ch : 800,
    cunit: p.cunit === 'mm' ? 'mm' : 'px',
    margin: Number.isFinite(+p.margin) && p.margin !== null ? Math.max(0, Math.min(0.3, +p.margin)) : 0.06,
    ax: [0, 0.5, 1].includes(p.ax) ? p.ax : 0.5,
    ay: [0, 0.5, 1].includes(p.ay) ? p.ay : 0.5,
    bg: typeof p.bg === 'string' ? p.bg : 'none',
  };
};
const save = (p) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch (e) {
    /* préférence non gardée */
  }
};

export function exportCard(k, path) {
  const { ctx, card, pair, field } = k;
  const p = pref();
  if (p.format === 'json' && path === 'header') p.format = 'png-t';
  const json = p.format === 'json';
  const f = FORMATS[p.format],
    framed = !json && p.frame !== 'native',
    size = frameSize(p, p.dpi),
    raster = !json && p.format !== 'svg' && p.format !== 'pdf';
  const set = (key) => (v) => {
    p[key] = key === 'dpi' ? +v : v;
    save(p);
    ctx.refreshProps();
  };
  /* bouton contextuel : à la taille de l'élément, il télécharge ; dans un cadre, il ouvre l'aperçu, qui porte le téléchargement */
  const go = h(
    'button',
    { type: 'button', class: 'pp-btn primary' },
    ico(framed ? 'eye' : 'download'),
    h('span', { textContent: framed ? t('Aperçu et téléchargement…') : t('Télécharger') + ' ' + f.ext }),
  );
  const download = async (q) => {
    try {
      return await ctx.exporter.exportElement(path, q);
    } catch (e) {
      console.error('export élément', e);
      quiet(e, 'export:element');
      await alertBox(t('Impossible d’exporter cet élément dans ce navigateur.') + ' (' + ((e && e.message) || '') + ')');
      return false;
    }
  };
  go.onclick = async () => {
    go.disabled = true;
    try {
      if (json) ctx.clip.saveFile(path);
      else if (framed) {
        await openFrameDialog({ ctx, path, p, save, formatLabel: f.ext, download });
        ctx.refreshProps();
      } else await download(p);
    } finally {
      go.disabled = false;
    }
  };
  const notes = {
    'png-t': 'Fond transparent, à placer sur un autre document.',
    png: 'Image avec le fond blanc de la page.',
    jpg: 'Image sans transparence, légère.',
    svg: 'Autonome, ouvrable dans un navigateur. Le contenu est du HTML intégré : pour un SVG modifiable dans Illustrator, exporter la dataviz depuis son éditeur.',
    pdf: 'Une page de la taille de l’élément, textes et formes vectoriels.',
    json: 'L’élément modifiable, avec ses images et ses couleurs : à rouvrir par Fichier › Ouvrir un fichier…, il se colle à la sélection.',
  };
  return card(
    'export',
    'download',
    t('Exporter'),
    [
      h(
        'div',
        { class: 'f' },
        h('div', { class: 'hint', textContent: t('Format') }),
        richSelect({
          value: p.format,
          options: Object.fromEntries(
            Object.entries(FORMATS)
              .filter(([key]) => key !== 'json' || path !== 'header')
              .map(([key, o]) => [key, o.label]),
          ),
          text: true,
          lead: (key) => ico(FORMATS[key].icon),
          onChange: set('format'),
        }),
      ),
      json
        ? null
        : h(
            'div',
            { class: 'f' },
            h('div', { class: 'hint', textContent: t('Cadre') }),
            richSelect({
              value: p.frame,
              options: Object.fromEntries(Object.entries(FRAMES).map(([key, o]) => [key, o.label])),
              text: true,
              lead: (key) => ico(key === 'native' ? 'crop' : 'aspect-ratio'),
              onChange: set('frame'),
            }),
          ),
      framed && size
        ? h('p', {
            class: 'hint',
            textContent:
              (size.unit === 'mm' ? `${size.ow} × ${size.oh} mm` : `${size.ow} × ${size.oh} px`) +
              ' · ' +
              t('marge, alignement et fond dans l’aperçu.'),
          })
        : null,
      raster && (!framed || (size && size.unit === 'mm')) ? pair('Résolution', p, 'dpi', DPIS, () => (save(p), ctx.refreshProps())) : null,
      p.format === 'pdf'
        ? field(
            'Profil du PDF',
            h(
              'select',
              { onchange: (e) => set('profile')(e.target.value) },
              Object.entries(PDF_PROFILES).map(([v, o]) => h('option', { value: v, selected: v === p.profile, textContent: t(o.label) })),
            ),
          )
        : null,
      /* le fond perdu n'a de sens que pour un fond qui touche le bord de la feuille : le header et les bandes de section */
      !framed && !json && (path === 'header' || path.startsWith('sec:'))
        ? [
            k.switchRow(t('Fond perdu 3 mm'), p.bleed, () => {
              p.bleed = !p.bleed;
              save(p);
            }),
            h('p', {
              class: 'hint',
              textContent: t('Le fond coloré déborde de 3 mm sur les bords de la page (sans effet si l’élément n’a pas de fond).'),
            }),
          ]
        : null,
      h('p', {
        class: 'hint',
        textContent: t(framed && p.format === 'pdf' ? 'Une page de la taille du cadre, textes et formes vectoriels.' : notes[p.format]),
      }),
      go,
    ]
      .flat()
      .filter(Boolean),
    null,
    f.ext,
  );
}
