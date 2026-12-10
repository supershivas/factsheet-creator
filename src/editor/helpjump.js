import { quiet } from '../../js/errlog.js';
import { t } from '../i18n.js';
import { HELP, CARD_HELP } from '../help.js';
import { buildProps } from '../props.js';
import { reveal } from '../cards.js';
import { search as propSearch, openCard } from '../props/kit.js';
import { defaultDoc, newSection, newSub, newCol, COL_TYPES } from '../state.js';
import { VIZ_TYPES, SIDE_FIELDS, newViz } from '../viz/index.js';
import { CARDS, groupOf } from '../vizgroups.js';

/* Saut vers un réglage depuis la recherche de l'aide : sélectionne l'élément concerné, ouvre sa carte, fait défiler jusqu'au champ
   et le surligne un instant.
   Où vit un réglage ? Rien n'est déclaré à la main : au premier besoin, le panneau de droite de chaque sorte d'élément (document,
   header, section, sous-section, une colonne de chaque type) est dessiné hors écran sur un document d'exemple, toutes cartes ouvertes
   (`reveal`), et chaque « ? » y laisse sa clé (`data-help-key`, help.js ; `data-card`, cards.js). Les réglages de l'éditeur de dataviz
   se lisent dans les champs des types (`fields`, `g:` → carte, vizgroups.js). Un champ masqué par un autre choix (ex. « Remplir ») n'est
   trouvé que par sa carte. */

const ORDER = ['doc', 'header', 'sec', 'sub', 'col'];
/* élément dont le texte est ce libellé (français, ou déjà traduit par t()) : libellé, titre de champ, option */
const byText = (root, key) => {
  const want = new Set([key, t(key)]);
  return [...root.querySelectorAll('.hint, label, option, b, span')].find((el) => want.has(el.textContent.trim())) || null;
};
const parse = (path) => {
  const q = (path || '').split(':');
  return { kind: q[0] || 'doc', si: +q[1], bi: +q[2], ci: +q[3] };
};

export function createJump(ctx) {
  let where = null; // { help: Map(clé → [lieu]), card: Map(clé → [lieu]) } ; lieu = { kind, types?: Set, cardId } ou { viz: Set, cardId }

  const add = (map, key, loc) => {
    if (!key) return;
    const list = map.get(key) || [];
    const same = list.find((x) => x.kind === loc.kind && x.cardId === loc.cardId);
    if (!same) list.push({ ...loc, types: new Set(loc.types || []), viz: new Set(loc.viz || []) });
    else {
      (loc.types || []).forEach((x) => same.types.add(x));
      (loc.viz || []).forEach((x) => same.viz.add(x));
    }
    map.set(key, list);
  };

  function discover() {
    where = { help: new Map(), card: new Map() };
    /* document d'exemple : la factsheet par défaut, plus une colonne de chaque type */
    const sample = defaultDoc();
    const types = Object.keys(COL_TYPES);
    const sec = newSection('verso');
    sec.subs = types.map((ty) => {
      const s = newSub('1');
      s.cols = [newCol(ty)];
      return s;
    });
    /* une dataviz « en boîte » en mode Remplir : ses bornes et son alignement vertical ne s'affichent qu'ainsi */
    const fill = newCol('viz');
    fill.viz = newViz('donut');
    fill.viz.opts.hmode = 'fill';
    const fsub = newSub('1');
    fsub.cols = [fill];
    sec.subs.push(fsub);
    sample.sections.push(sec);
    const si = sample.sections.length - 1;
    const targets = [
      { kind: 'doc', path: null },
      { kind: 'header', path: 'header' },
      { kind: 'sec', path: 'sec:0' },
      { kind: 'sub', path: 'sub:0:0' },
      ...types.map((ty, bi) => ({ kind: 'col', type: ty, path: `col:${si}:${bi}:0` })),
      { kind: 'col', type: 'viz', path: `col:${si}:${types.length}:0` },
    ];
    const boxes = [];
    const saved = { q: propSearch.q, focus: propSearch.focus };
    propSearch.q = '';
    propSearch.focus = false;
    reveal.on = true;
    const noop = () => {};
    try {
      for (const tg of targets) {
        /* contexte factice : le document d'exemple, aucun geste ne remonte à l'éditeur */
        const over = {
          getDoc: () => sample,
          getSel: () => tg.path,
          onDrawn: undefined,
          stage: null,
          refreshProps: noop,
          changed: noop,
          restructure: noop,
          moved: noop,
        };
        const fake = new Proxy(ctx, { get: (o, p) => (p in over ? over[p] : o[p]) });
        try {
          const box = document.createElement('div');
          buildProps(box, fake);
          const loc = (el) => ({
            kind: tg.kind,
            types: tg.type ? [tg.type] : [],
            cardId: (el.closest('[data-card-id]') || {}).dataset?.cardId,
          });
          box.querySelectorAll('[data-help-key]').forEach((b) => add(where.help, b.dataset.helpKey, loc(b)));
          box.querySelectorAll('[data-card]').forEach((c) => add(where.card, c.dataset.card, loc(c)));
          boxes.push([box, tg]);
        } catch (e) {
          quiet(e, 'helpjump:discover');
        }
      }
    } finally {
      reveal.on = false;
      propSearch.q = saved.q;
      propSearch.focus = saved.focus;
    }
    /* une entrée de HELP sans « ? » posé (libellé d'un choix segmenté, option d'une liste) : retrouvée par son texte */
    for (const k of Object.keys(HELP)) {
      if (where.help.has(k)) continue;
      for (const [box, tg] of boxes) {
        const el = byText(box, k);
        if (el)
          add(where.help, k, {
            kind: tg.kind,
            types: tg.type ? [tg.type] : [],
            cardId: (el.closest('[data-card-id]') || {}).dataset?.cardId,
            text: true,
          });
      }
    }
    /* éditeur de dataviz : cartes et champs déclarés par chaque type */
    for (const [kind, ty] of Object.entries(VIZ_TYPES)) {
      const v = { kind: 'viz', viz: [kind] };
      for (const f of ty.fields || []) {
        if (typeof f.label !== 'string' || !HELP[f.label]) continue;
        const g = groupOf(f);
        if (g === 'data') add(where.help, f.label, { ...v, cardId: 'data' }); // onglet Données de l'éditeur
        const cardId = g === 'texts' ? 'dv-head' : (CARDS.find((c) => c.g === g) || {}).id;
        if (cardId) add(where.help, f.label, { ...v, cardId });
      }
      for (const c of CARDS) if (c.g !== 'texts' && CARD_HELP[c.name]) add(where.card, c.name, { ...v, cardId: c.id });
      for (const [k, id] of [
        ['Textes', 'dv-head'],
        ['Titre et source', 'dv-head'],
        ['Titre de la dataviz', 'dv-head'],
        ['Source de la dataviz', 'dv-head'],
        ['Chiffre à côté', 'dv-side'],
        ['Réglages avancés', 'dv-debug'],
        ...(ty.panel ? [[ty.panelTitle || 'Pictogramme', 'dv-picto']] : []),
      ])
        add(CARD_HELP[k] ? where.card : where.help, k, { ...v, cardId: id });
      for (const f of SIDE_FIELDS) if (typeof f.label === 'string' && HELP[f.label]) add(where.help, f.label, { ...v, cardId: 'dv-side' });
    }
    /* les cartes de l'éditeur portent aussi leur « ? » de HELP (Structure, Étiquettes…) : même lieu que la carte du même nom */
    for (const c of CARDS)
      if (HELP[c.name] && !where.help.has(c.name))
        for (const kind of Object.keys(VIZ_TYPES)) add(where.help, c.name, { kind: 'viz', viz: [kind], cardId: c.id });
  }

  const placesOf = (entry) => {
    if (!where) discover();
    return (entry.card ? where.card : where.help).get(entry.key) || [];
  };

  /* chemin d'un élément du document qui convient à ce lieu, ou null */
  function pathFor(loc) {
    const doc = ctx.getDoc();
    if (loc.kind === 'doc') return { path: null };
    if (loc.kind === 'header') return { path: 'header' };
    if (loc.kind === 'sec') return doc.sections.length ? { path: 'sec:0' } : null;
    if (loc.kind === 'sub') {
      const si = doc.sections.findIndex((s) => s.subs.length);
      return si < 0 ? null : { path: `sub:${si}:0` };
    }
    for (const [si, sec] of doc.sections.entries())
      for (const [bi, sub] of sec.subs.entries())
        for (const [ci, col] of sub.cols.entries()) {
          if (loc.kind === 'col' && loc.types.has(col.type)) return { path: `col:${si}:${bi}:${ci}` };
          if (loc.kind === 'viz' && col.type === 'viz' && col.viz && loc.viz.has(col.viz.kind))
            return { path: `col:${si}:${bi}:${ci}`, col, sub, ci };
        }
    return null;
  }
  /* l'élément sélectionné convient-il ? */
  function current(loc) {
    const sel = ctx.getSel(),
      p = parse(sel),
      doc = ctx.getDoc();
    if (p.kind !== (loc.kind === 'viz' ? 'col' : loc.kind)) return null;
    if (p.kind !== 'col') return { path: sel };
    const sub = doc.sections[p.si] && doc.sections[p.si].subs[p.bi],
      col = sub && sub.cols[p.ci];
    if (!col) return null;
    if (loc.kind === 'col') return loc.types.has(col.type) ? { path: sel } : null;
    return col.type === 'viz' && col.viz && loc.viz.has(col.viz.kind) ? { path: sel, col, sub, ci: p.ci } : null;
  }

  /** Où aller pour ce réglage : { ok, loc, target } ou { ok: false, why } (phrase traduite : quoi sélectionner ou ajouter d'abord) */
  function locate(entry) {
    const places = placesOf(entry)
      .slice()
      .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
    for (const loc of places) {
      const c = current(loc);
      if (c) return { ok: true, loc, target: c };
    }
    for (const loc of places) {
      const c = pathFor(loc);
      if (c) return { ok: true, loc, target: c };
    }
    if (!places.length)
      return { ok: false, why: t('Ce réglage n’apparaît qu’après un autre choix : cherchez-le dans le panneau de l’élément concerné.') };
    const cols = [...new Set(places.filter((l) => l.kind === 'col').flatMap((l) => [...l.types]))];
    if (cols.length)
      return {
        ok: false,
        why: `${t('Ajoutez d’abord une colonne de ce type (carte Contenu) :')} ${cols.map((c) => t(COL_TYPES[c])).join(', ')}`,
      };
    const vizs = [...new Set(places.filter((l) => l.kind === 'viz').flatMap((l) => [...l.viz]))];
    if (vizs.length) {
      const names = vizs.slice(0, 3).map((k) => t(VIZ_TYPES[k].label));
      return { ok: false, why: `${t('Ajoutez d’abord une dataviz :')} ${names.join(', ')}${vizs.length > 3 ? '…' : ''}` };
    }
    return { ok: false, why: t('Ajoutez d’abord une section à la page.') };
  }

  const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  async function waitFor(fn, tries = 40) {
    for (let i = 0; i < tries; i++) {
      const v = fn();
      if (v) return v;
      await frame();
    }
    return null;
  }
  /** Surligne un instant un champ ou une carte (et le fait venir à l'écran) */
  function flash(el) {
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    el.classList.remove('fs-flash');
    void el.offsetWidth; // relance l'animation
    el.classList.add('fs-flash');
    setTimeout(() => el.classList.remove('fs-flash'), 2000);
  }
  /* le rang d'un champ : sa ligne de champ (libellé + contrôle), sinon le « ? » lui-même */
  const rowOf = (b) => (b ? b.closest('.f, .pp-switchrow, .f-sw') || b.closest('.hint') || b : null);

  /** Va au réglage : renvoie true si le champ (ou sa carte) a été montré */
  async function jump(entry) {
    const r = locate(entry);
    if (!r.ok) {
      ctx.note(r.why);
      return false;
    }
    const { loc, target } = r;
    if (ctx.home && ctx.home.isOpen()) ctx.home.close();
    const sel = entry.card ? `[data-card="${CSS.escape(entry.key)}"]` : `[data-help-key="${CSS.escape(entry.key)}"]`;
    if (loc.kind === 'viz' && loc.cardId === 'data') {
      ctx.select(target.path);
      ctx.editViz({ col: target.col, sub: target.sub, ci: target.ci, tab: 'data' });
      const box = await waitFor(() => document.querySelector('.ve .ve-data-in'));
      flash(box && (rowOf(box.querySelector(sel)) || box.querySelector('h3')));
      return !!box;
    }
    if (loc.kind === 'viz') {
      ctx.select(target.path);
      ctx.editViz({ col: target.col, sub: target.sub, ci: target.ci, tab: 'viz' });
      const ve = await waitFor(() => document.querySelector(`.ve [data-card-id="${loc.cardId}"]`));
      if (!ve) return false;
      if (!ve.querySelector('.pp-body')) ve.querySelector('.pp-card-h').click(); // carte repliée : on l'ouvre (accordéon)
      const card = await waitFor(() => document.querySelector(`.ve [data-card-id="${loc.cardId}"]`));
      const hit = card && (entry.card ? card : card.querySelector(sel));
      flash(entry.card ? card : rowOf(hit) || card);
      return true;
    }
    if (loc.cardId) openCard(loc.kind, loc.cardId);
    if (propSearch.q) propSearch.q = ''; // une recherche du panneau masquerait le champ
    ctx.select(target.path);
    await frame();
    const props = document.getElementById('props');
    const card = loc.cardId && props.querySelector(`[data-card-id="${loc.cardId}"]`);
    const hit = entry.card ? card : props.querySelector(sel) || byText(card || props, entry.key);
    flash(entry.card ? card : rowOf(hit) || card);
    /* champ masqué par un autre réglage de l'élément (élément de carte éteint…) : on montre sa carte et on le dit */
    if (!hit && !entry.card && card) ctx.note(t('Ce champ est masqué pour l’instant : il dépend d’un autre réglage de cette carte.'));
    return !!(hit || card);
  }

  return { locate, jump, placesOf };
}
