/* ---------- Accueil d'un projet dataviz : catégories à gauche, réglages au centre, aperçu en direct à droite ----------
   Panneau posé sur l'éditeur de dataviz, à droite de la colonne du projet (pas une fenêtre modale : les éditeurs de couleur de la
   palette s'ouvrent par-dessus). Catégories : Dataviz (liste, sélection, actions), Couleurs, Textes, Formes (contours, arrondis,
   courbes, points, barres), Fond, Export. Chaque catégorie résume son réglage et signale ce qui diffère du gabarit (point), a son
   « Réinitialiser » et son « Reprendre… » (même catégorie d'un autre projet, ou de la factsheet ouverte pour couleurs et textes).
   Tout est enregistré dans le projet à chaque changement ; l'aperçu redessine les dataviz du projet (toutes, ou celle choisie).
   En refermant l'accueil, la dataviz se rouvre avec les nouveaux réglages. Ouvert par `openHome` (vizsolo.js), qui fournit `api`. */
import { textSetOf, baseType, cssVars, applyVars, paletteOf, textSetFor, VIZ, TYPE, STYLE_WEIGHTS, WEIGHT_NAMES } from './tokens.js';
import { renderCtx } from './renderctx.js';
import { buildPalette } from './palette.js';
import { lookOf, expOf, PROJECT_OPTS, LOOK_TEXT_KEYS } from './look.js';
import { paletteOptions } from './editor.js';
import { richSelect } from './colorselect.js';
import { alertBox, confirmBox, chooseBox, promptBox } from './dialogs.js';
import { gridControls, gridColorPick, commonGrid, gridOf, applyGrid, GRID_INTRO } from './vizgrid.js';
import { helpBtn } from './help.js';
import { gridDemo } from './griddemo.js';
import { UNITS } from './vizexport.js';
import { h, ico } from './render.js';
import { isTableItem, itemIcon, itemColClass, renderItem, layoutItems, vizItems } from './projitem.js';
import { t } from './i18n.js';

const TEXT_STYLES = [
  ['section', 'Titre de section'],
  ['subsection', 'Sous-section'],
  ['body', 'Texte'],
  ['small', 'Texte petit'],
  ['caption', 'Légende (axes, libellés)'],
  ['source', 'Source'],
  ['figure', 'Chiffre clé'],
];
/* textes surlignés dans l'aperçu au survol d'une ligne de style (repérage seulement : l'aperçu n'est jamais exporté) */
const HL = {
  all: 'svg text, .viz-title > *, .viz-source, .vi-text',
  section: '.viz-title > .p-h1',
  subsection: '.viz-title > .p-h2',
  body: '.viz-title > .p-body, .viz-title > .p-bold, .vi-text',
  small: '[style*="--t-small"]',
  caption: 'svg text:not([style*="captionNum"]):not([style*="t-figure"])',
  captionNum: 'svg text[style*="captionNum"]',
  source: '.viz-source',
  figure: 'svg text[style*="t-figure"], .p-figure',
};
const CATS = [
  ['viz', 'chart-bar', 'Dataviz'],
  ['colors', 'palette', 'Couleurs'],
  ['text', 'typography', 'Textes'],
  ['shapes', 'shape', 'Formes'],
  ['grid', 'grid-dots', 'Grilles'],
  ['bg', 'square', 'Fond'],
  ['export', 'download', 'Export'],
];
const FORMAT_SHORT = { 'png-t': 'PNG transparent', png: 'PNG avec fond', jpg: 'JPG', svg: 'SVG vectoriel' };
/* réglages communs des formes (look.js `PROJECT_OPTS`) : libellé et options ; '' = chaque dataviz garde le sien */
const SHAPE_OPTS = {
  curveWidth: ['Épaisseur des courbes', { thin: 'Fin', medium: 'Moyen', thick: 'Épais', xthick: 'Très épais' }, 'chart-line'],
  pointSize: ['Taille des points', { small: 'Petit', medium: 'Moyen', large: 'Grand' }, 'point'],
  barSize: ['Épaisseur des barres', { thin: 'Fine', normal: 'Normale', thick: 'Épaisse' }, 'chart-bar'],
  barSpace: ['Espace entre les barres d’un groupe', { none: 'Aucun', tight: 'Réduit', normal: 'Normal', loose: 'Large' }, 'space'],
  groupSpace: ['Espace entre les groupes de barres', { none: 'Aucun', tight: 'Réduit', normal: 'Normal', loose: 'Large' }, 'columns'],
  barCorners: ['Coins des barres', { round: 'Arrondis', both: 'Arrondis aux deux bouts', square: 'Droits' }, 'border-radius'],
  leaderShape: ['Forme des traits', { elbow: 'Coudé', straight: 'Droit', curve: 'Courbe', square: 'À angle droit' }, 'line'],
  leaderEnd: ['Bout du trait (côté élément)', { none: 'Aucun', dot: 'Point', arrow: 'Flèche' }, 'arrow-narrow-left'],
};

export function openProjectHome(api) {
  const { p, pdoc, cur, body, veRoot } = api;
  let cat = CATS.some(([k]) => k === p.homeCat) ? p.homeCat : 'viz',
    sel = p.items.some((x) => x.id === p.homeSel) ? p.homeSel : 'all', // aperçu : toutes les dataviz, ou une seule
    timer = 0;

  const refreshVars = () => applyVars(veRoot, cssVars(pdoc.theme, pdoc.colors, pdoc.density, textSetFor(pdoc.textSet, 'viz')));
  /** une modification du projet : enregistrée, résumés et aperçu à jour */
  const changed = () => {
    refreshVars();
    p.palette = api.palOf(pdoc);
    p.textSet = pdoc.textSet;
    api.touch();
    drawNav();
    clearTimeout(timer);
    timer = setTimeout(drawPreview, 120);
  };
  const look = () => lookOf(pdoc.look);
  const setLook = (fn) => {
    const d = JSON.parse(JSON.stringify(look()));
    fn(d);
    pdoc.look = p.look = lookOf(d);
    changed();
  };
  const ts = () => textSetOf(pdoc.textSet);
  const setTs = (fn) => {
    const d = JSON.parse(JSON.stringify(ts()));
    fn(d);
    pdoc.textSet = textSetOf(d);
    changed();
  };

  /* ---------- petits contrôles ---------- */
  const numIn = (value, ph, onSet, attrs = {}) =>
    h('input', {
      type: 'number',
      class: 'pp-num vp-num',
      value: value ?? '',
      placeholder: String(ph),
      ...attrs,
      onchange: (e) => onSet(e.target.value === '' ? null : +e.target.value),
    });
  const dot = (k) => h('i', { class: 'cs-dot' + (k ? '' : ' auto'), style: k ? { background: `var(--c-${k})` } : {} });
  const colorPick = (curK, onPick, autoLabel) =>
    richSelect({ value: curK || '', options: { '': autoLabel, ...paletteOptions(pdoc) }, lead: dot, onChange: onPick });
  const choice = (value, options, onChange, icon, autoLabel = 'Selon chaque dataviz') =>
    richSelect({ value: value || '', options: { '': t(autoLabel), ...options }, text: true, lead: () => ico(icon), onChange });
  const row = (label, ctrl, attrs = {}) => h('div', { class: 'vh-row', ...attrs }, h('span', { textContent: t(label) }), ctrl);
  const sub = (txt) => h('h4', { class: 'vh-sub', textContent: t(txt) });
  const hint = (txt) => h('p', { class: 'hint', textContent: t(txt) });

  /* ---------- état de chaque catégorie : modifiée ? résumé ---------- */
  const isMod = {
    viz: () => false,
    colors: () => false,
    text: () => {
      const s = ts();
      return s.scale !== 1 || Object.keys(s.styles).length > 0 || Object.keys(look().text).length > 0;
    },
    shapes: () => {
      const L = look();
      return !!(L.stroke || L.lineWidth || L.radius != null || Object.keys(PROJECT_OPTS).some((k) => L[k]));
    },
    bg: () => !!p.bg && p.bg !== 'none',
    grid: () => Object.keys(p.vizGrid || {}).length > 0,
    export: () => Object.keys(look().exp).length > 0,
  };
  const summary = {
    viz: () => h('span', { textContent: `${p.items.length} dataviz` }),
    colors: () =>
      h(
        'span',
        { class: 'vh-dots' },
        Object.keys(paletteOptions(pdoc))
          .slice(0, 7)
          .map((k) => h('i', { class: 'cs-dot', style: { background: `var(--c-${k})` } })),
      ),
    text: () => h('span', { textContent: `${Math.round(ts().scale * 100)} %` }),
    shapes: () => {
      const L = look(),
        w = { none: t('Aucun'), thin: t('Fin'), medium: t('Moyen'), thick: t('Épais') }[L.lineWidth] || t('Fin');
      return h('span', { textContent: `${w} · ${L.radius ?? VIZ.barRadius} px` });
    },
    grid: () => {
      const c = commonGrid(
        vizItems(p.items).map((x) => x.viz),
        p.vizGrid,
      );
      if (!c.n) return h('span', { textContent: t('Aucune dataviz à grille') });
      return h('span', { textContent: c.grid === null ? t('Mixte') : c.grid ? t('Affichée') : t('Masquée') });
    },
    bg: () =>
      h(
        'span',
        { class: 'vh-dots' },
        p.bg && p.bg !== 'none' ? dot(p.bg) : null,
        p.bg && p.bg !== 'none' ? paletteOptions(pdoc)[p.bg] || p.bg : t('Blanc'),
      ),
    export: () => {
      const E = look().exp;
      if (!Object.keys(E).length) return h('span', { textContent: t('Ce navigateur') });
      return h('span', {
        textContent: [E.format && t(FORMAT_SHORT[E.format]), E.dpi && `${E.dpi} dpi`].filter(Boolean).join(' · ') || t('Personnalisé'),
      });
    },
  };

  /* ---------- colonne des catégories ---------- */
  const nav = h('nav', { class: 'vh-nav', 'aria-label': t('Réglages du projet') });
  function drawNav() {
    nav.replaceChildren(
      ...CATS.map(([k, icon, label]) =>
        h(
          'button',
          {
            type: 'button',
            class: 'vh-cat' + (k === cat ? ' on' : ''),
            'data-cat': k,
            'aria-current': k === cat ? 'true' : null,
            onclick: () => {
              cat = p.homeCat = k;
              api.touch();
              drawNav();
              drawSettings();
            },
          },
          ico(icon),
          h(
            'span',
            { class: 'vh-cat-t' },
            h('span', { class: 'vh-cat-n', textContent: t(label) }),
            h('span', { class: 'vh-cat-s' }, summary[k]()),
          ),
          isMod[k]() ? h('i', { class: 'vh-mod', title: t('Modifié'), 'aria-label': t('Modifié') }) : null,
        ),
      ),
    );
  }

  /* ---------- « Reprendre… » : la même catégorie d'un autre projet (ou de la factsheet ouverte) ---------- */
  async function takeFrom(k) {
    const others = await api.others(),
      opts = others.map((o) => ({ value: o.id, label: o.name }));
    if (k === 'colors' || k === 'text') opts.unshift({ value: '@doc', label: t('Factsheet ouverte') });
    if (!opts.length) {
      await alertBox(t('Aucun autre projet dataviz dans ce navigateur.'));
      return;
    }
    const v = await chooseBox(t('Reprendre ce réglage de :'), opts, opts[0].value, t('Reprendre'));
    if (!v) return;
    const src = v === '@doc' ? null : others.find((o) => o.id === v);
    const fdoc = api.factsheet();
    if (k === 'colors') {
      const pal = src ? src.palette : api.palOf(fdoc);
      if (!pal) return;
      Object.assign(pdoc, { colors: {}, ...api.palOf(pal) });
    } else if (k === 'text') {
      pdoc.textSet = textSetOf(src ? (src.textSet ?? fdoc.textSet) : fdoc.textSet);
      const tx = src ? lookOf(src.look).text : {};
      setLook((d) => (d.text = tx));
      return drawSettings();
    } else if (k === 'shapes') {
      const L = lookOf(src.look);
      setLook((d) => {
        ['stroke', 'lineWidth', 'radius', ...Object.keys(PROJECT_OPTS)].forEach((x) => (d[x] = L[x]));
      });
      return drawSettings();
    } else if (k === 'grid') {
      p.vizGrid = gridOf(src.vizGrid);
      vizItems(p.items).forEach((x) => applyGrid(x.viz, p.vizGrid));
    } else if (k === 'bg') p.bg = src.bg || 'none';
    else if (k === 'export') {
      const E = lookOf(src.look).exp;
      setLook((d) => (d.exp = E));
      return drawSettings();
    }
    changed();
    drawSettings();
  }
  const RESET = {
    text: () => {
      setTs((d) => {
        d.styles = {};
        d.scale = 1;
      });
      setLook((d) => (d.text = {}));
    },
    shapes: () =>
      setLook((d) => {
        d.stroke = '';
        d.lineWidth = '';
        d.radius = null;
        Object.keys(PROJECT_OPTS).forEach((k) => (d[k] = ''));
      }),
    bg: () => {
      p.bg = 'none';
      changed();
    },
    export: () => setLook((d) => (d.exp = {})),
  };
  const foot = (k) =>
    h(
      'div',
      { class: 'vh-foot' },
      RESET[k]
        ? h(
            'button',
            {
              type: 'button',
              class: 'pp-btn',
              disabled: !isMod[k](),
              onclick: () => {
                RESET[k]();
                drawSettings();
              },
            },
            ico('restore'),
            h('span', { textContent: t('Réinitialiser') }),
          )
        : null,
      k !== 'viz'
        ? h(
            'button',
            { type: 'button', class: 'pp-btn', onclick: () => takeFrom(k) },
            ico('copy'),
            h('span', { textContent: t('Reprendre…') }),
          )
        : null,
    );

  /* ---------- colonne des réglages ---------- */
  const set = h('section', { class: 'vh-set', 'aria-live': 'polite' });
  const typeIco = (it) => ico(itemIcon(it));
  const B = (icon, label, onclick, cls = 'mini') =>
    h('button', { type: 'button', class: cls, title: t(label), 'aria-label': t(label), onclick }, ico(icon));

  const views = {
    /* dataviz du projet : un clic sélectionne (l'aperçu la montre seule), double clic ou « Ouvrir » l'ouvre */
    viz() {
      const list = h(
        'ul',
        { class: 'vh-list', role: 'listbox', 'aria-label': t('Dataviz du projet') },
        p.items.map((it) =>
          h(
            'li',
            {
              class: 'vh-item' + (sel === it.id ? ' on' : ''),
              role: 'option',
              'aria-selected': sel === it.id ? 'true' : 'false',
              tabindex: 0,
              'data-id': it.id,
              onclick: () => select(sel === it.id ? 'all' : it.id),
              ondblclick: () => api.open(it.id),
              onkeydown: (e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter') api.open(it.id);
                else if (e.key === ' ') {
                  e.preventDefault();
                  select(sel === it.id ? 'all' : it.id);
                }
              },
            },
            typeIco(it),
            h('span', { class: 'vh-item-n no-i18n', textContent: it.name }),
            it === cur ? h('span', { class: 'vh-tag', textContent: t('Ouverte') }) : null,
          ),
        ),
      );
      const it = p.items.find((x) => x.id === sel);
      const acts = it
        ? h(
            'div',
            { class: 'vh-acts' },
            h(
              'button',
              { type: 'button', class: 'primary', onclick: () => api.open(it.id) },
              ico('pencil'),
              h('span', { textContent: t('Ouvrir') }),
            ),
            B('forms', 'Renommer la dataviz', async () => {
              const v = await promptBox(t('Nom de la dataviz'), it.name);
              if (v == null || !v.trim()) return;
              it.name = v.trim();
              api.touch();
              api.refreshSide();
              drawSettings();
            }),
            B('copy', 'Dupliquer la dataviz', () => {
              const copy = api.duplicate(it);
              select(copy.id);
            }),
            B(
              'trash',
              'Supprimer la dataviz',
              async () => {
                if (p.items.length < 2) return;
                if (!(await confirmBox(t('Supprimer la dataviz « {} » ?').replace('{}', it.name), { ok: t('Supprimer'), danger: true })))
                  return;
                api.remove(it);
                select('all');
              },
              'mini danger',
            ),
          )
        : hint('Cliquez sur une dataviz pour la voir seule dans l’aperçu ; double-cliquez pour l’ouvrir.');
      if (it && p.items.length < 2) acts.lastChild.disabled = true;
      return [
        list,
        acts,
        h(
          'button',
          { type: 'button', class: 'pp-btn vh-new', onclick: () => api.add() },
          ico('plus'),
          h('span', { textContent: t('Nouvelle dataviz ou tableau') }),
        ),
      ];
    },
    colors() {
      const box = h('div', { class: 'vp-pal' });
      const palCtx = { getDoc: () => pdoc, changed, restructure: changed };
      const draw = () => box.replaceChildren(buildPalette(palCtx, draw));
      draw();
      return [box];
    },
    text() {
      const L = look();
      const textColor = (k, label) =>
        h(
          'span',
          { class: 'vp-col', title: `${t(label)} · ${t('Couleur')}` },
          colorPick(
            L.text[k],
            (v) =>
              setLook((d) => {
                if (v) d.text[k] = v;
                else delete d.text[k];
              }),
            t(k === 'all' ? 'Couleur du texte' : 'Comme tous les textes'),
          ),
        );
      /* graisse du style : vide = celle du gabarit (montrée dans l'option vide) */
      const weightSel = (k, label, cur, onSet) =>
        h(
          'select',
          {
            class: 'vp-w',
            'aria-label': `${t(label)} · ${t('Graisse')}`,
            title: `${t(label)} · ${t('Graisse')}`,
            onchange: (e) => onSet(e.target.value ? +e.target.value : null),
          },
          h('option', { value: '', textContent: `${t('Gabarit')} · ${WEIGHT_NAMES[TYPE[k].weight] || TYPE[k].weight}` }),
          ...STYLE_WEIGHTS.map((w) => h('option', { value: String(w), textContent: WEIGHT_NAMES[w], selected: w === cur })),
        );
      const styleRow = (k, label, withSize = true) => {
        const st = ts().styles[k] || {},
          base = withSize ? baseType(k, null) : null;
        const setSt = (prop) => (v) =>
          setTs((d) => {
            const o = (d.styles[k] ||= {});
            if (v) o[prop] = v;
            else delete o[prop];
          });
        return h(
          'div',
          {
            class: 'vp-strow',
            'data-style': k,
            onpointerenter: () => highlight(k),
            onpointerleave: () => highlight(null),
            onfocusin: () => highlight(k),
            onfocusout: () => highlight(null),
          },
          h('span', { textContent: t(label) }),
          withSize ? numIn(st.size, base.size, setSt('size'), { 'aria-label': `${t(label)} · ${t('Corps (pt)')}`, step: 0.5 }) : h('span'),
          withSize ? numIn(st.lh, base.lh, setSt('lh'), { 'aria-label': `${t(label)} · ${t('Interlignage (px)')}`, step: 1.5 }) : h('span'),
          k === 'all' ? h('span') : weightSel(k, label, st.w, setSt('w')),
          LOOK_TEXT_KEYS.includes(k) ? textColor(k, label) : h('span'),
        );
      };
      return [
        hint('Vide = style du gabarit. Corps en pt, interlignage en px. Survolez une ligne pour repérer ses textes dans l’aperçu.'),
        h(
          'label',
          { class: 'vh-row' },
          h('span', { textContent: t('Taille de tous les textes (%)') }),
          numIn(Math.round((ts().scale || 1) * 100), 100, (v) => setTs((d) => (d.scale = v ? v / 100 : 1)), {
            min: 50,
            max: 150,
            step: 5,
          }),
        ),
        h(
          'div',
          { class: 'vp-strow vp-sthead' },
          h('span'),
          h('span', { textContent: t('Corps (pt)') }),
          h('span', { textContent: t('Interlignage (px)') }),
          h('span', { textContent: t('Graisse') }),
          h('span', { textContent: t('Couleur') }),
        ),
        styleRow('all', 'Tous les textes', false),
        ...TEXT_STYLES.map(([k, label]) => styleRow(k, label)),
        styleRow('captionNum', 'Valeurs (chiffres des graphiques)', false),
      ];
    },
    shapes() {
      const L = look();
      return [
        hint('Par défaut pour toutes les dataviz du projet ; un réglage choisi dans une dataviz garde la priorité.'),
        sub('Contours et arrondis'),
        row(
          'Couleur des contours',
          colorPick(L.stroke, (v) => setLook((d) => (d.stroke = v)), t('Couleur du texte')),
          { 'data-look': 'stroke' },
        ),
        row(
          'Épaisseur des contours',
          choice(
            L.lineWidth,
            { none: t('Aucun'), thin: t('Fin'), medium: t('Moyen'), thick: t('Épais') },
            (v) => setLook((d) => (d.lineWidth = v)),
            'line',
            'Selon la dataviz (fin)',
          ),
          { 'data-look': 'width' },
        ),
        h(
          'label',
          { class: 'vh-row', 'data-look': 'radius' },
          h('span', { textContent: t('Arrondi des coins (px)') }),
          numIn(L.radius, VIZ.barRadius, (v) => setLook((d) => (d.radius = v)), {
            min: 0,
            max: 24,
            step: 1,
            'aria-label': t('Arrondi des coins (px)'),
          }),
        ),
        sub('Courbes et points'),
        ...['curveWidth', 'pointSize'].map(shapeRow),
        sub('Barres'),
        ...['barSize', 'barSpace', 'groupSpace', 'barCorners'].map(shapeRow),
        sub('Traits de repère'),
        ...['leaderShape', 'leaderEnd'].map(shapeRow),
      ];
      function shapeRow(k) {
        const [label, opts, icon] = SHAPE_OPTS[k];
        return row(
          label,
          choice(L[k], Object.fromEntries(Object.entries(opts).map(([v, l]) => [v, t(l)])), (v) => setLook((d) => (d[k] = v)), icon),
          { 'data-look': k },
        );
      }
    },
    /* grilles de toutes les dataviz du projet (vizgrid.js) : un choix s'écrit tout de suite dans chacune */
    grid() {
      p.vizGrid = gridOf(p.vizGrid);
      const rows = gridControls({
        h,
        t,
        vizs: () => vizItems(p.items).map((x) => x.viz),
        store: p.vizGrid,
        done: () => {
          changed();
          drawSettings();
        },
        palOpts: paletteOptions(pdoc),
        colorPick: gridColorPick({ h, t, richSelect }),
      });
      return [
        h(
          'p',
          { class: 'hint vg-intro' },
          t('S’applique tout de suite à toutes les dataviz à grille du projet et aux nouvelles ; chacune reste réglable à part.'),
          helpBtn('Grilles des dataviz', GRID_INTRO, () => gridDemo('all')),
        ),
        ...rows.map((r) =>
          h(
            'div',
            { class: 'vh-row', 'data-grid-row': r.k },
            h(
              'span',
              {},
              t(r.label),
              helpBtn(r.label, r.help, () => gridDemo(r.k)),
            ),
            r.node,
          ),
        ),
      ];
    },
    bg() {
      return [
        hint('Fond des dataviz du projet, dans l’aperçu et à l’export (PNG avec fond, JPG).'),
        h(
          'div',
          { class: 'vp-bg' },
          richSelect({
            value: p.bg || 'none',
            options: { none: t('Aucun (blanc)'), ...paletteOptions(pdoc) },
            text: true,
            lead: (k) => h('i', { class: 'cs-dot', style: { background: k === 'none' ? '#fff' : `var(--c-${k})` } }),
            onChange: (k) => {
              p.bg = k;
              changed();
            },
          }),
        ),
      ];
    },
    export() {
      const E = look().exp;
      const setE = (k, v) =>
        setLook((d) => {
          if (v === '' || v == null) delete d.exp[k];
          else d.exp[k] = v;
        });
      const yesNo = (k, label) =>
        row(
          label,
          choice(
            E[k] === undefined ? '' : E[k] ? 'yes' : 'no',
            { yes: t('Oui'), no: t('Non') },
            (v) => setE(k, v === '' ? '' : v === 'yes'),
            'check',
            'Celui de ce navigateur',
          ),
          { 'data-exp': k },
        );
      const wUnit = E.unit || 'px',
        wVal = E.width ? Math.round((E.width / UNITS[wUnit]) * 1000) / 1000 : null;
      return [
        hint('Valeurs proposées à l’ouverture de la fenêtre d’export pour toutes les dataviz du projet ; vide = celles de ce navigateur.'),
        row(
          'Format',
          choice(
            E.format,
            Object.fromEntries(Object.entries(FORMAT_SHORT).map(([k, l]) => [k, t(l)])),
            (v) => setE('format', v),
            'photo',
            'Celui de ce navigateur',
          ),
          { 'data-exp': 'format' },
        ),
        row(
          'Unité de la largeur',
          choice(
            E.unit,
            Object.fromEntries(Object.keys(UNITS).map((u) => [u, u])),
            (v) => setE('unit', v),
            'ruler',
            'Celle de ce navigateur',
          ),
          { 'data-exp': 'unit' },
        ),
        h(
          'label',
          { class: 'vh-row', 'data-exp': 'dpi' },
          h('span', { textContent: t('Résolution (dpi)') }),
          numIn(E.dpi, 300, (v) => setE('dpi', v ? Math.round(v) : ''), {
            min: 36,
            max: 1200,
            step: 1,
            'aria-label': t('Résolution en dpi'),
          }),
        ),
        yesNo('head', 'Inclure le titre et la source'),
        yesNo('margin', 'Marge autour de l’image'),
        sub('Largeur'),
        h(
          'label',
          { class: 'vh-row', 'data-exp': 'width' },
          h('span', { textContent: `${t('Largeur des nouvelles dataviz')} (${wUnit})` }),
          numIn(wVal, Math.round((cur.width / UNITS[wUnit]) * 1000) / 1000, (v) => setE('width', v ? v * UNITS[wUnit] : ''), {
            min: 0,
            step: 'any',
            'aria-label': t('Largeur des nouvelles dataviz'),
          }),
        ),
        E.width
          ? h(
              'button',
              {
                type: 'button',
                class: 'pp-btn',
                onclick: async () => {
                  if (!(await confirmBox(t('Donner cette largeur à toutes les dataviz du projet ?'), { ok: t('Appliquer') }))) return;
                  p.items.forEach((x) => (x.width = E.width));
                  changed();
                },
              },
              ico('arrows-horizontal'),
              h('span', { textContent: t('Appliquer à toutes les dataviz') }),
            )
          : null,
      ];
    },
  };
  function drawSettings() {
    const label = CATS.find(([k]) => k === cat)[2];
    set.replaceChildren(h('h3', { class: 'vh-h', textContent: t(label) }), ...views[cat](), foot(cat));
  }

  /* ---------- aperçu en direct ---------- */
  const prevSel = h('select', {
    class: 'vh-psel',
    'aria-label': t('Dataviz montrées dans l’aperçu'),
    onchange: (e) => select(e.target.value),
  });
  const prevBox = h('div', { class: 'vh-pbox' });
  const prev = h(
    'section',
    { class: 'vh-prev', 'aria-label': t('Aperçu') },
    h('div', { class: 'vh-phead' }, h('h3', { class: 'vh-h', textContent: t('Aperçu') }), prevSel),
    prevBox,
  );
  let hlKey = null;
  function highlight(k) {
    hlKey = k;
    prevBox.querySelectorAll('.vh-hl').forEach((n) => n.classList.remove('vh-hl'));
    if (k && HL[k])
      prevBox
        .querySelectorAll(
          HL[k]
            .split(',')
            .map((x) => '.vh-sheet ' + x.trim())
            .join(','),
        )
        .forEach((n) => n.classList.add('vh-hl'));
  }
  function drawPreview() {
    prevSel.replaceChildren(
      h('option', { value: 'all', textContent: t('Toutes les dataviz') }),
      ...p.items.map((it) => h('option', { value: it.id, textContent: it.name, selected: it.id === sel })),
    );
    prevSel.value = sel;
    const env = { locale: pdoc.locale || 'en-GB', pal: paletteOf(pdoc.theme, pdoc.colors), rc: renderCtx(pdoc).forType('viz') },
      avail = Math.max(160, prevBox.clientWidth - 2),
      list = sel === 'all' ? p.items : p.items.filter((x) => x.id === sel);
    prevBox.replaceChildren(
      ...list.map((it) => {
        const w = it.width || 454,
          k = Math.min(1, avail / (w + 24)),
          box = h('figure', { class: 'vh-pitem', 'data-id': it.id });
        try {
          const r = renderItem(it, w, isTableItem(it) ? { ...env, rc: renderCtx(pdoc).forType('table') } : env);
          if (r && r.node) {
            const sheet = h(
              'div',
              {
                class: 'page viz-sheet vh-sheet',
                style: {
                  width: w + 24 + 'px',
                  transform: `scale(${k})`,
                  background: p.bg && p.bg !== 'none' ? `var(--c-${p.bg})` : '#fff',
                },
              },
              h('div', { class: itemColClass(it), style: { width: w + 'px' } }, r.node),
            );
            const frame = h('div', { class: 'vh-frame', style: { width: Math.ceil((w + 24) * k) + 2 + 'px' } }, sheet);
            box.append(frame);
            requestAnimationFrame(() => {
              layoutItems(sheet);
              frame.style.height = Math.ceil(sheet.offsetHeight * k) + 'px';
            });
          }
        } catch (e) {
          /* dataviz illisible : son nom suffit */
        }
        box.append(
          h(
            'figcaption',
            {},
            h('span', { class: 'no-i18n', textContent: it.name }),
            h(
              'button',
              {
                type: 'button',
                class: 'mini',
                title: t('Ouvrir cette dataviz'),
                'aria-label': t('Ouvrir cette dataviz'),
                onclick: () => api.open(it.id),
              },
              ico('pencil'),
            ),
          ),
        );
        return box;
      }),
    );
    if (hlKey) highlight(hlKey);
  }
  function select(id) {
    sel = p.homeSel = id;
    api.touch();
    if (cat === 'viz') drawSettings();
    drawPreview();
  }

  /* ---------- assemblage ---------- */
  const panel = h(
    'div',
    { class: 'vp-home', role: 'region', 'aria-label': t('Accueil du projet') },
    h(
      'div',
      { class: 'vp-home-head' },
      h('h2', { class: 'no-i18n', textContent: p.name }),
      h('span', { class: 'pp-sp' }),
      h(
        'button',
        { type: 'button', class: 'primary vh-back', onclick: () => close(true) },
        ico('arrow-back-up'),
        h('span', { textContent: t('Revenir à la dataviz') }),
      ),
    ),
    h('div', { class: 'vh-cols' }, nav, set, prev),
  );
  const ro = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(drawPreview, 120);
  });
  function close(reopen) {
    clearTimeout(timer);
    ro.disconnect();
    panel.remove();
    veRoot.classList.remove('vp-home-on');
    api.onClose(reopen);
  }
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.querySelector('.ce, .cs-pop, dialog[open]')) return;
    e.preventDefault();
    e.stopPropagation(); // Échap referme l'accueil, pas l'éditeur
    close(true);
  });
  body.append(panel);
  veRoot.classList.add('vp-home-on');
  drawNav();
  drawSettings();
  drawPreview();
  ro.observe(prevBox);
  panel.querySelector('.vh-cat.on').focus();
  return { close, redraw: () => (drawNav(), drawSettings(), drawPreview()) };
}
