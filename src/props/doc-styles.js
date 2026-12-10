/* Carte « Styles de paragraphe » du panneau Document et fenêtre d'un style (menu Texte › Styles de paragraphe…).
   Carte : taille de tous les textes, crans d'interlignage, césure, « Appliquer aux » (`textSet.skip`), « Ajuster pour tenir »,
   puis la liste des styles (échantillon dans sa typographie, corps / interlignage dans la page, nombre d'usages, marque « modifié ») ;
   un clic sur un style ouvre sa fenêtre.
   Fenêtre d'un style : corps, interlignage, graisse, police, couleur, interlettrage, espaces avant / après, sur un brouillon de
   `doc.textSet` dessiné par `ctx.previewAs` (le document ne change pas) ; « Appliquer » = une étape d'historique (`ctx.restructure`),
   « Annuler » ou Échap = rien ne change. Le header n'en fait jamais partie. Plan : docs/plan-revue-texte.md (T2). */
import { h, ico } from '../render.js';
import { t, getLang } from '../i18n.js';
import { PSTYLES, GROUPS } from '../textstyles.js';
import { fitText } from '../editor/fit.js';
import { rangeControl, resetButton } from '../controls.js';
import { openCard } from './kit.js';
import { colorSelect } from '../colorselect.js';
import { paletteOptions } from '../editor.js';
import { helpBtn } from '../help.js';
import {
  TYPE,
  FONT,
  LEAD_STEP,
  STYLE_SIZE,
  STYLE_LS,
  STYLE_SPACE_MAX,
  TEXT_SKIP_KEYS,
  STYLE_WEIGHTS,
  WEIGHT_NAMES,
  BASE,
  textSetOf,
  baseType,
  typeOf,
  cssVars,
  applyVars,
} from '../tokens.js';

/* éléments du document qui portent chaque style (pour compter ses usages dans la page dessinée) */
export const USES = {
  section: '.sec-title, .rich .p-h1',
  subsection: '.sub-title, .card-title, .rich .p-h2',
  lead: '.p-lead',
  body: '.rich p:not([class]), .rich li',
  bodyBold: '.p-bold',
  small: '.p-small, .tbl',
  quote: '.p-quote',
  caption: '.p-cap, .cap, .viz-title, .viz-source, .card-tag',
  label: '.p-label',
  source: '.p-source, .page-footer',
  note: '.p-note',
  figure: '.p-fig, .vf-value',
  figureSm: '.p-figsm',
};
/* ce que le style règle en plus de ses paragraphes (une ligne sous le nom, dans la fenêtre) */
const ALSO = {
  section: 'Titres de section',
  subsection: 'Titres de sous-section et de carte',
  small: 'Tableaux',
  caption: 'Titres et sources des dataviz, légendes d’image',
  source: 'Pied de page',
  figure: 'Chiffres clés',
};
/* libellés de « Appliquer aux » (clés de traduction) */
export const APPLY_TO = { text: 'Textes', figure: 'Chiffres clés', card: 'Cartes', viz: 'Dataviz', table: 'Tableaux' };
const NOTES = ['caption', 'label', 'source', 'note']; // petits textes : seuil de lisibilité plus bas
const MIN_PT = { text: 8, note: 6 };
const LOOK_KEYS = ['f', 'color', 'ls', 'before', 'after']; // réglages qui ne touchent que les paragraphes de blocs de texte

const num = (n, d = 2) => String(+(+n).toFixed(d)).replace('.', getLang() === 'fr' ? ',' : '.');
const readNum = (v) => parseFloat(String(v).replace(',', '.'));
const pt = (px) => (px * 3) / 4;
const minPt = (k) => (NOTES.includes(k) ? MIN_PT.note : MIN_PT.text);
const pageEls = (ctx) => (ctx.stage ? [...ctx.stage.querySelectorAll('.page:not(.ovf-clone)')] : []); // panneau dessiné hors écran (helpjump.js) : pas de scène
const usesIn = (pages, k) => pages.reduce((a, pg) => a + pg.querySelectorAll(USES[k]).length, 0);

/** échantillon du nom d'un style dans sa typographie (gabarit + réglages du document) */
function sample(p, ts) {
  const k = p.type,
    b = baseType(k, ts),
    st = ts.styles[k] || {};
  return h('span', {
    class: 'tsd-sample',
    textContent: t(p.n),
    style: {
      fontFamily: FONT[st.f || TYPE[k].family],
      fontWeight: b.weight,
      fontStyle: p.italic ? 'italic' : '',
      textTransform: p.upper ? 'uppercase' : '',
      letterSpacing: st.ls ? st.ls / 1000 + 'em' : p.upper ? '.08em' : '',
      color: st.color ? `var(--c-${st.color})` : '',
    },
  });
}

/* ---------------------------------------------------------------- carte du panneau Document */

/** menu Texte › Styles de paragraphe… : sélectionne le document et ouvre sa carte « Styles de paragraphe » */
export function showStylesCard(ctx) {
  openCard('doc', 'doc-styles');
  ctx.select(null);
  requestAnimationFrame(() => {
    const c = document.querySelector('#props [data-card-id="doc-styles"]');
    if (c) c.scrollIntoView({ block: 'nearest' });
  });
}

/** carte « Styles de paragraphe » ; `k` = outils du panneau (props/kit.js) */
export function stylesCard(k) {
  const { doc, ctx, card, pair, switchRow, struct } = k;
  const ts = textSetOf(doc.textSet);
  const setTs = (v) => (doc.textSet = textSetOf({ ...textSetOf(doc.textSet), ...v }));

  /* Taille de tous les textes (`textSet.scale`) : curseur de 80 à 120 % ; une taille hors de cette plage (menu, « Ajuster »)
     reste affichée dans le champ. Le glissé se regroupe en une étape d'historique (`ctx.changed`). */
  const textScale = () => {
    const pctNow = () => Math.round(textSetOf(doc.textSet).scale * 1000) / 10;
    const setScale = (v) => {
      if (!(v >= 50 && v <= 150)) return; // saisie en cours (« 9 » avant « 95 ») : rien
      setTs({ scale: v / 100 });
      reset.refresh(pctNow() === 100);
      ctx.changed();
    };
    const rg = rangeControl(h, 'docTextScale', 'Taille du texte', { min: 80, max: 120, step: 1, unit: '%' }, pctNow(), setScale);
    const reset = resetButton(h, 'Taille du texte', () => {
      rg.set(100);
      setScale(100);
    });
    reset.refresh(pctNow() === 100);
    return h(
      'div',
      { class: 'f doc-scale' },
      h(
        'div',
        { class: 'hint' },
        h('label', { for: 'docTextScale', textContent: t('Taille du texte') }),
        helpBtn('Taille du texte'),
        reset,
      ),
      rg.node,
      h(
        'button',
        { type: 'button', class: 'btn dst-fit', onclick: () => fitText(ctx) },
        ico('arrows-minimize'),
        h('span', { textContent: t('Ajuster pour tenir') }),
      ),
    );
  };
  const leadOf = { lead: String(ts.lead) };

  /* « Appliquer aux » : une case par type de colonne ; décochée = ce type garde les styles du gabarit (`textSet.skip`) */
  const applyTo = h(
    'div',
    { class: 'f dst-apply', role: 'group', 'aria-label': t('Appliquer aux') },
    h('div', { class: 'hint' }, t('Appliquer aux'), helpBtn('Appliquer aux')),
    h(
      'div',
      { class: 'dst-checks' },
      TEXT_SKIP_KEYS.map((key) => {
        const box = h('input', {
          type: 'checkbox',
          id: 'docOn-' + key,
          checked: !ts.skip.includes(key),
          onchange: struct(() => {
            const skip = textSetOf(doc.textSet).skip;
            setTs({ skip: box.checked ? skip.filter((x) => x !== key) : [...skip, key] });
          }),
        });
        return h('label', { class: 'tsd-check', for: 'docOn-' + key }, box, h('span', { textContent: t(APPLY_TO[key]) }));
      }),
    ),
  );

  /* liste des styles : un clic ouvre la fenêtre du style */
  const T = typeOf(ts);
  const pages = pageEls(ctx);
  const rows = {};
  const list = h('div', { class: 'dst-list' });
  for (const g of GROUPS) {
    const items = PSTYLES.filter((p) => p.g === g).map((p) => {
      const key = p.type,
        e = T[key],
        mod = !!ts.styles[key],
        uses = h('small', { class: 'dst-uses' });
      const row = h(
        'button',
        {
          type: 'button',
          class: 'dst-row' + (mod ? ' mod' : ''),
          dataset: { style: key },
          title: t('Modifier le style'),
          onclick: () => openStyleDialog(ctx, key),
        },
        h(
          'span',
          { class: 'dst-name' },
          sample(p, ts),
          h('small', { class: 'dst-spec', textContent: `${num(e.size, 1)} / ${num(pt(e.lh))} pt` }),
          uses,
        ),
        mod ? h('span', { class: 'dst-mod', title: t('Modifié'), 'aria-label': t('Modifié') }) : null,
        ico('chevron-right'),
      );
      rows[key] = { row, uses, mod };
      return row;
    });
    list.append(h('div', { class: 'dst-group' }, h('div', { class: 'dst-gname', textContent: t(g) }), items));
  }
  /* nombre d'usages, d'après les pages dessinées ; « Chiffre clé (petit) » caché s'il ne sert pas et n'est pas modifié */
  const showUses = (pgs) => {
    for (const [key, r] of Object.entries(rows)) {
      const n = usesIn(pgs, key);
      r.uses.textContent = n ? `${n} × ${t('dans le document')}` : t('Non utilisé');
      r.row.classList.toggle('unused', !n);
      if (key === 'figureSm') r.row.hidden = !n && !r.mod;
    }
  };
  showUses(pages);
  const off =
    ctx.onDrawn &&
    ctx.onDrawn(() => {
      if (!list.isConnected) return off();
      if (!ctx.previewing()) showUses(pageEls(ctx));
    });

  const nMod = Object.keys(ts.styles).filter((key) => PSTYLES.some((p) => p.type === key)).length;
  const resetAll = h(
    'button',
    {
      type: 'button',
      class: 'btn dst-resetall',
      disabled: !nMod,
      onclick: struct(() => setTs({ styles: {} })),
    },
    ico('restore'),
    h('span', { textContent: t('Rétablir tous les styles') }),
  );

  const sum = [ts.scale !== 1 ? Math.round(ts.scale * 100) + ' %' : '', nMod ? `${nMod} ${t(nMod > 1 ? 'modifiés' : 'modifié')}` : '']
    .filter(Boolean)
    .join(' · ');
  return card(
    'doc-styles',
    'typography',
    t('Styles de paragraphe'),
    [
      textScale(),
      /* crans d'interlignage de tout le document (`textSet.lead`) */
      pair(
        'Interlignage',
        leadOf,
        'lead',
        { 0: t('Normal'), '-1': t('Serré'), '-2': t('Très serré') },
        struct(() => setTs({ lead: +leadOf.lead })),
      ),
      switchRow('Césure automatique partout', ts.hyph, () => setTs({ hyph: !textSetOf(doc.textSet).hyph })),
      applyTo,
      h('p', { class: 'hint', textContent: t('Le header garde toujours ses styles. Cliquez sur un style pour le modifier.') }),
      list,
      resetAll,
    ],
    null,
    sum || t('Gabarit'),
  );
}

/* ---------------------------------------------------------------- fenêtre d'un style */

/** Ouvre la fenêtre d'un style (clé de TYPE) ; une seule à la fois */
export function openStyleDialog(ctx, k) {
  if (document.querySelector('dialog.tsd')) return;
  const p = PSTYLES.find((x) => x.type === k);
  if (!p) return;
  const doc = ctx.getDoc(),
    start = textSetOf(doc.textSet),
    ty = TYPE[k];
  let draft = JSON.parse(JSON.stringify(start)),
    applied = false;
  const label = (s) => `${t(p.n)} — ${t(s)}`;

  const dlg = h('dialog', { class: 'modal tsd tsd-one', 'aria-label': `${t('Style de paragraphe')} — ${t(p.n)}`, dataset: { style: k } });
  applyVars(dlg, cssVars(doc.theme, doc.colors, doc.density, doc.textSet)); // pastilles des couleurs du document

  const own = () => draft.styles[k] || {};
  /* écrit un réglage du style ; une valeur égale au gabarit (ou vide) est retirée */
  const put = (v) => {
    const styles = { ...draft.styles };
    const st = { ...own(), ...v };
    const tpl = { size: ty.size, lh: ty.lh, w: ty.weight, f: ty.family };
    for (const x of Object.keys(st)) if (st[x] == null || st[x] === '' || st[x] === tpl[x]) delete st[x];
    if (Object.keys(st).length) styles[k] = st;
    else delete styles[k];
    set({ ...draft, styles });
  };

  const numIn = (lbl, o) => h('input', { type: 'number', class: 'pp-num', 'aria-label': label(lbl), ...o });
  const step = (lbl, icon, fn) => h('button', { type: 'button', class: 'mini pp-step', 'aria-label': label(lbl), onclick: fn }, ico(icon));
  const stepper = (...n) => h('div', { class: 'pp-stepper' }, ...n);
  const row = (lbl, ctl, extra) => h('div', { class: 'tsd-ctl' }, h('span', { textContent: t(lbl) }), ctl, extra || null);

  /* corps et interlignage (pt affichés, px gardés pour l'interlignage) */
  const sizeIn = numIn('Corps (pt)', { min: STYLE_SIZE.min, max: STYLE_SIZE.max, step: 0.5 });
  const lhIn = numIn('Interlignage (pt)', { min: 3, max: 112, step: 0.375 });
  const setSize = (v) => {
    if (!(v > 0)) return sync();
    put({ size: Math.round(Math.min(STYLE_SIZE.max, Math.max(STYLE_SIZE.min, v)) * 10) / 10 });
  };
  const setLh = (px) => {
    if (!(px > 0)) return sync();
    put({ lh: Math.max(LEAD_STEP * 2, Math.round(px / LEAD_STEP) * LEAD_STEP) });
  };
  sizeIn.addEventListener('change', () => setSize(readNum(sizeIn.value)));
  lhIn.addEventListener('change', () => setLh((readNum(lhIn.value) * 4) / 3));

  /* graisse : vide = celle du gabarit (nommée dans l'option vide) */
  const wSel = h(
    'select',
    { class: 'tsd-w', 'aria-label': label('Graisse'), onchange: () => put({ w: wSel.value ? +wSel.value : null }) },
    h('option', { value: '', textContent: `${WEIGHT_NAMES[ty.weight] || ty.weight} · ${t('gabarit')}` }),
    ...STYLE_WEIGHTS.map((w) => h('option', { value: String(w), textContent: WEIGHT_NAMES[w] })),
  );

  /* police : celle du gabarit, Sans ou Serif */
  const FONTS = { sans: 'Sans', serif: 'Serif' };
  const fontSeg = h(
    'div',
    { class: 'seg seg-text tsd-font', role: 'radiogroup', 'aria-label': label('Police') },
    Object.entries(FONTS).map(([f, n]) =>
      h('button', {
        type: 'button',
        role: 'radio',
        dataset: { f },
        textContent: f === ty.family ? `${n} · ${t('gabarit')}` : n,
        onclick: () => put({ f }),
      }),
    ),
  );

  /* couleur : Auto = celle du texte (gabarit, ou couleur de la section / colonne) */
  const colorPick = colorSelect({
    value: own().color || '',
    options: { '': 'Auto', ...paletteOptions(doc) },
    text: true,
    onChange: (c) => put({ color: c || null }),
  });
  colorPick.setAttribute('aria-label', label('Couleur'));

  /* interlettrage (‰ d'em) */
  const lsIn = numIn('Interlettrage (‰)', { min: STYLE_LS.min, max: STYLE_LS.max, step: STYLE_LS.step });
  const setLs = (v) => (Number.isFinite(v) ? put({ ls: v || null }) : sync());
  lsIn.addEventListener('change', () => setLs(readNum(lsIn.value)));

  /* espaces avant / après (px, grille de 3 px) ; vide = auto (ceux du gabarit) */
  const space = (key, lbl, less, more) => {
    const inp = numIn(lbl, { min: 0, max: STYLE_SPACE_MAX, step: BASE, placeholder: t('Auto') });
    const setSp = (v) => put({ [key]: Number.isFinite(v) ? Math.min(STYLE_SPACE_MAX, Math.max(0, Math.round(v / BASE) * BASE)) : null });
    inp.addEventListener('change', () => setSp(inp.value.trim() === '' ? NaN : readNum(inp.value)));
    const cur = () => (own()[key] != null ? own()[key] : null);
    return {
      inp,
      node: stepper(
        step(less, 'minus', () => setSp(Math.max(0, (cur() ?? BASE) - BASE))),
        inp,
        step(more, 'plus', () => setSp((cur() ?? 0) + BASE)),
      ),
    };
  };
  const before = space('before', 'Espace avant (px)', 'Espace avant (px) : moins', 'Espace avant (px) : plus'),
    after = space('after', 'Espace après (px)', 'Espace après (px) : moins', 'Espace après (px) : plus');

  const status = h('div', { class: 'tsd-status', 'aria-live': 'polite' });
  const warn = h('p', { class: 'tsd-warn', hidden: true }, ico('alert-triangle'), h('span'));
  const eff = h('p', { class: 'tsd-eff hint' });
  const sampleBox = h('div', { class: 'tsd-preview' });
  const reset = h(
    'button',
    {
      type: 'button',
      class: 'btn tsd-reset',
      onclick: () => put(Object.fromEntries(['size', 'lh', 'w', ...LOOK_KEYS].map((x) => [x, null]))),
    },
    ico('restore'),
    h('span', { textContent: t('Revenir au style du gabarit') }),
  );

  function sync() {
    const b = baseType(k, draft),
      e = typeOf(draft)[k],
      st = own();
    if (document.activeElement !== sizeIn) sizeIn.value = b.size;
    if (document.activeElement !== lhIn) lhIn.value = +pt(b.lh).toFixed(2);
    wSel.value = st.w ? String(st.w) : '';
    fontSeg.querySelectorAll('button').forEach((bt) => {
      const on = bt.dataset.f === (st.f || ty.family);
      bt.classList.toggle('on', on);
      bt.setAttribute('aria-checked', String(on));
    });
    if (document.activeElement !== lsIn) lsIn.value = st.ls || 0;
    for (const [sp, key] of [
      [before, 'before'],
      [after, 'after'],
    ])
      if (document.activeElement !== sp.inp) sp.inp.value = st[key] != null ? st[key] : '';
    sampleBox.replaceChildren(sample(p, draft));
    eff.textContent = draft.scale !== 1 || draft.lead !== 0 ? `${t('Dans la page')} : ${num(e.size, 1)} / ${num(pt(e.lh))} pt` : '';
    const min = minPt(k);
    warn.hidden = e.size >= min;
    warn.lastChild.textContent = `${t('Moins de')} ${min} pt : ${t('lisibilité à l’impression')}`;
    reset.disabled = !draft.styles[k];
    dlg.classList.toggle('mod', !!draft.styles[k]);
  }
  function set(next) {
    draft = textSetOf(next);
    sync();
    const same = JSON.stringify(draft) === JSON.stringify(start);
    ctx.previewAs(same ? null : { ...ctx.getDoc(), textSet: draft });
  }
  /* après chaque dessin : place dans le recto et le verso */
  const off = ctx.onDrawn((r) => {
    status.replaceChildren(
      ...r.pages.map((pg) => {
        const o = r.overflows.find((x) => x.page === pg.key);
        return h(
          'span',
          { class: 'tsd-page' + (o ? ' over' : '') },
          h('b', { textContent: pg.key === 'recto' ? 'Recto' : 'Verso' }),
          o ? `${t('Dépasse de')} ${o.over} px` : `${t('Tient')} · ${Math.round((pg.used / pg.max) * 100)} %`,
        );
      }),
    );
  });

  const close = () => dlg.close();
  const apply = () => {
    applied = true;
    ctx.previewAs(null);
    if (JSON.stringify(draft) !== JSON.stringify(start)) {
      ctx.getDoc().textSet = draft;
      ctx.restructure();
    }
    close();
  };
  dlg.addEventListener('close', () => {
    off();
    if (!applied) ctx.previewAs(null);
    dlg.remove();
  });

  const n = usesIn(pageEls(ctx), k);
  dlg.append(
    h(
      'div',
      { class: 'tsd-head' },
      h('h2', { textContent: t(p.n) }),
      h('button', { type: 'button', class: 'mini', 'aria-label': t('Fermer'), onclick: close }, ico('x')),
    ),
    h(
      'div',
      { class: 'tsd-body' },
      sampleBox,
      h(
        'p',
        { class: 'hint' },
        [ALSO[k] ? t(ALSO[k]) : '', n ? `${n} × ${t('dans le document')}` : t('Non utilisé')].filter(Boolean).join(' · '),
      ),
      h('h3', { textContent: t('Taille') }),
      h(
        'div',
        { class: 'tsd-grid' },
        row(
          'Corps (pt)',
          stepper(
            step('Corps plus petit', 'minus', () => setSize(baseType(k, draft).size - 0.5)),
            sizeIn,
            step('Corps plus grand', 'plus', () => setSize(baseType(k, draft).size + 0.5)),
          ),
        ),
        row(
          'Interlignage (pt)',
          stepper(
            step('Interlignage plus serré', 'minus', () => setLh(baseType(k, draft).lh - LEAD_STEP)),
            lhIn,
            step('Interlignage plus large', 'plus', () => setLh(baseType(k, draft).lh + LEAD_STEP)),
          ),
        ),
      ),
      eff,
      warn,
      h('h3', { textContent: t('Caractère') }),
      h('div', { class: 'tsd-grid' }, row('Police', fontSeg), row('Graisse', wSel), row('Couleur', colorPick)),
      h(
        'div',
        { class: 'tsd-grid' },
        row(
          'Interlettrage (‰)',
          stepper(
            step('Interlettrage plus serré', 'minus', () => setLs((own().ls || 0) - STYLE_LS.step)),
            lsIn,
            step('Interlettrage plus large', 'plus', () => setLs((own().ls || 0) + STYLE_LS.step)),
          ),
        ),
      ),
      h('h3', { textContent: t('Espaces') }),
      h('div', { class: 'tsd-grid' }, row('Espace avant (px)', before.node), row('Espace après (px)', after.node)),
      h('p', {
        class: 'hint',
        textContent: t(
          'Police, couleur, interlettrage et espaces s’appliquent aux paragraphes de ce style dans les blocs de texte ; une couleur choisie pour une section, une colonne ou une cellule l’emporte, comme les réglages avancés d’un bloc.',
        ),
      }),
    ),
    h('div', { class: 'tsd-statusbar' }, status),
    h(
      'div',
      { class: 'tsd-foot' },
      reset,
      h('span', { class: 'tsd-gap' }),
      h('button', { type: 'button', class: 'btn', textContent: t('Annuler'), onclick: close }),
      h('button', { type: 'button', class: 'btn primary', textContent: t('Appliquer'), onclick: apply }),
    ),
  );
  document.body.append(dlg);
  sync();
  dlg.showModal();
  ctx.schedule(); // premier dessin : place dans les pages
}
