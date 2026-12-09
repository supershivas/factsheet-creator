/* Éditeur de dataviz — panneau de droite : cartes de réglages générées depuis `fields` du type (onglet Visualisation),
   grille de données et miniature (onglet Données), copier / coller / rétablir les réglages, export de débogage.
   Squelette des cartes : docs/architecture/dataviz.md (« Squelette de cartes de l’éditeur de dataviz »). `E` = état partagé de l'éditeur ouvert (vizeditor.js). */
import { h, ico } from '../render.js';
import { openPalette } from '../palette.js';
import { buildFields, paletteOptions, richEditor, linkButton, getP, setP } from '../editor.js';
import { cssVars, applyVars, textSetFor } from '../tokens.js';
import { ctxIcons } from '../viz/icons.js';
import { VIZ_TYPES, VIZ_FAMILIES, switchKind, newSide, SIDE_FIELDS, HEAD_STYLE_FIELD } from '../viz/index.js';
import { cardEl, searchBox, applyFilter } from '../cards.js';
import { helpBtn } from '../help.js';
import { typoOf, stripMk } from '../viz/util.js';
import { gridEditor, tableAdapter, recordsAdapter } from '../vizdata.js';
import { t } from '../i18n.js';
import { projectDefs } from '../look.js';
import { CARDS, groupOf, fieldsOf, subsections, SUBS } from '../vizgroups.js';
import { S, MARKUP, SERIES_COLORS } from './shared.js';

export function makePanel(E) {
  const { col, doc, ctx, ui, root, form, dataPane, miniHold, main, fctx, fileStem } = E;
  const { shut, accs, search } = S;
  const textBoxes = new Map(); // élément → son champ dans la carte Textes
  /* La fenêtre des couleurs agit sur le document : l'éditeur se redessine avec les nouvelles couleurs */
  const palCtx = {
    getDoc: ctx.getDoc,
    changed: () => {
      applyVars(root, cssVars(doc.theme, doc.colors, doc.density, textSetFor(doc.textSet, 'viz')));
      E.draw();
      ctx.changed();
    },
    restructure: () => {
      applyVars(root, cssVars(doc.theme, doc.colors, doc.density, textSetFor(doc.textSet, 'viz')));
      buildForm();
      E.draw();
    },
  };
  const refreshForm = () => buildForm();
  const card = (id, icon, name, nodes, sum, headExtra) =>
    cardEl(id, icon, name, nodes, { shut, refresh: refreshForm, acc: accs[col.viz.kind], sum, q: search.q, headExtra });

  /* ----- confort (audit lot 6) : rétablir une carte, copier / coller les réglages ----- */
  const SETTINGS_G = new Set(['struct', 'dims', 'axes', 'labels', 'texts', 'colors', 'bracket']);
  const settingsOf = (ty) => (ty.fields || []).filter((f) => f.k && f.t !== 'node' && SETTINGS_G.has(groupOf(f)));
  /** champs d'une carte dont la valeur a quitté la valeur d'origine : [{ obj, f, v }] (valeur d'origine = réglages par défaut du type) */
  const changedIn = (list, obj, dflt) =>
    list
      .map((f) => [f, f.def ?? dflt[f.k]])
      .filter(([f, d]) => d !== undefined && getP(obj, f.k) !== undefined && String(getP(obj, f.k)) !== String(d))
      .map(([f, d]) => ({ obj, f, v: d }));
  /* bouton de l'en-tête : masqué tant que rien n'a changé, mis à jour à chaque modification sans reconstruire le panneau */
  const resetUps = [];
  const resetCard = (name, list, obj, dflt) => {
    const mods = () => changedIn(list, obj, dflt);
    const b = h(
      'button',
      {
        type: 'button',
        class: 'mini pp-reset pp-reset-card',
        title: `${t('Rétablir la carte')} · ${name}`,
        'aria-label': `${t('Rétablir la carte')} · ${name}`,
        onclick: () => {
          mods().forEach(({ obj: o, f, v }) => setP(o, f.k, v));
          fctx.restructure();
        },
      },
      ico('rotate-2'),
    );
    const upd = () => (b.hidden = !mods().length);
    upd();
    resetUps.push(upd);
    return b;
  };
  const valid = (f, v) => {
    if (f.t === 'select' && f.options && typeof f.options === 'object') return String(v) in f.options;
    if (f.t === 'number') return typeof v === 'number' && (f.min == null || v >= f.min) && (f.max == null || v <= f.max);
    if (f.t === 'bool') return typeof v === 'boolean';
    return typeof v === 'string' || typeof v === 'number';
  };
  const copySettings = () => {
    const ty = VIZ_TYPES[col.viz.kind],
      values = {};
    settingsOf(ty).forEach((f) => {
      const v = getP(col.viz.opts, f.k);
      if (v !== undefined) values[f.k] = v;
    });
    S.clip = { kind: col.viz.kind, label: ty.label, values, side: { ...(col.viz.side || {}) } };
    S.pasteMsg = `${t('Réglages copiés')} · ${Object.keys(values).length}`;
    buildForm();
  };
  /* Rétablir l'aspect d'origine : chaque réglage d'apparence revient à sa valeur d'origine (`def`, sinon `defaults()` du type) ;
     les données et les textes saisis (titres d'axes, unité) ne bougent pas ; un seul pas d'historique */
  const resetLook = () => {
    const ty = VIZ_TYPES[col.viz.kind],
      dflt = ty.defaults ? ty.defaults() : {},
      list = settingsOf(ty).filter((f) => !['text', 'area', 'lines'].includes(f.t));
    const mods = changedIn(list, col.viz.opts, dflt);
    mods.forEach(({ obj, f, v }) => setP(obj, f.k, v));
    S.pasteMsg = `${t('Aspect d’origine rétabli')} · ${mods.length}`;
    fctx.restructure();
  };
  const pasteSettings = () => {
    if (!S.clip) return;
    const ty = VIZ_TYPES[col.viz.kind];
    let n = 0;
    settingsOf(ty).forEach((f) => {
      if (f.k in S.clip.values && valid(f, S.clip.values[f.k])) {
        setP(col.viz.opts, f.k, S.clip.values[f.k]);
        n++;
      }
    });
    const side = col.viz.side || (col.viz.side = newSide(col.viz.kind));
    SIDE_FIELDS.forEach((f) => {
      if (f.k in S.clip.side && valid(f, S.clip.side[f.k])) {
        side[f.k] = S.clip.side[f.k];
        n++;
      }
    });
    S.pasteMsg = `${t('Réglages collés')} · ${n}`;
    fctx.restructure();
  };
  /* Titre et source : un champ simple par défaut (une ligne) ; l'éditeur riche (gras, styles de paragraphe…) s'ouvre avec le bouton, ou d'office si le texte est déjà mis en forme */
  const softField = (obj, k, label, opts) => {
    const box = h('div', { class: 'f' }),
      val = () => obj[k] || '';
    let rich = MARKUP.test(val()) || val().includes('\n');
    const draw = () =>
      box.replaceChildren(
        h(
          'div',
          { class: 'hint pp-fh' },
          label,
          helpBtn(label),
          h('span', { class: 'pp-sp' }),
          rich ? null : linkButton(() => box.querySelector('input')),
          h(
            'button',
            {
              type: 'button',
              class: 'mini' + (rich ? ' on' : ''),
              title: t('Mise en forme'),
              'aria-label': t('Mise en forme'),
              'aria-pressed': String(rich),
              onclick: () => {
                rich = !rich;
                draw();
              },
            },
            ico('typography'),
          ),
        ),
        rich
          ? richEditor(
              val(),
              (v) => {
                obj[k] = v;
                fctx.changed();
              },
              { ...opts, typo: typoOf(doc) },
            )
          : h('input', {
              type: 'text',
              value: val(),
              oninput: (e) => {
                obj[k] = e.target.value;
                fctx.changed();
              },
            }),
      );
    draw();
    return box;
  };
  /* Choix du type : sa propre carte repliable en tête de colonne, dont l'en-tête affiche le type courant (icône + nom) ;
     repliée par défaut et après chaque choix, pour ne pas alourdir la page */
  const typeCard = () => {
    const cur = VIZ_TYPES[col.viz.kind],
      list = h('div', { class: 've-typelist', role: 'listbox' });
    for (const [fk, fl] of Object.entries(VIZ_FAMILIES)) {
      const items = Object.entries(VIZ_TYPES).filter(([, v]) => v.family === fk);
      if (!items.length) continue;
      list.append(
        h('div', { class: 've-typefam', textContent: t(fl) }),
        ...items.map(([k, v]) =>
          h(
            'button',
            {
              type: 'button',
              role: 'option',
              class: 've-typeopt' + (col.viz.kind === k ? ' on' : ''),
              'aria-selected': String(col.viz.kind === k),
              onclick: () => {
                shut.add('dv-type');
                if (col.viz.kind !== k) {
                  col.viz = switchKind(col.viz, k);
                  ui.sel = -1;
                  fctx.restructure();
                } else buildForm();
              },
            },
            ico(v.icon || 'chart-bar'),
            h('span', { textContent: t(v.label) }),
          ),
        ),
      );
    }
    const el = cardEl('dv-type', cur.icon || 'chart-bar', `${t('Type')} · ${t(cur.label)}`, [list], { shut, refresh: refreshForm });
    el.classList.add('ve-typecard');
    return el;
  };
  /* Résumés des cartes repliées : le titre lui-même (première ligne, sans balisage), la position du chiffre à côté */
  const headSummary = (hd) => {
    const first = String(hd.title || hd.source || '')
      .split('\n')[0]
      .replace(/^(#{1,5}|@\w+)\s+/, '');
    return stripMk(first).trim() || t('Aucun');
  };
  const sideSummary = (sd) => {
    const pos = SIDE_FIELDS[0].options[sd && sd.pos];
    return !pos || sd.pos === 'none' ? t('Aucun') : sd.pos === 'top' ? t(pos) : `${t(pos)} · ${sd.share} %`;
  };
  function buildForm() {
    const top = form.scrollTop;
    form.innerHTML = '';
    dataPane.innerHTML = '';
    resetUps.length = 0;
    const ty = VIZ_TYPES[col.viz.kind],
      fields = ty.fields || [],
      F = (g) => fieldsOf(fields, g);
    const head = col.viz.head || (col.viz.head = { title: '', source: '' });
    const dataFields = F('data'),
      hasData = !!ty.data || dataFields.length > 0;
    if (!hasData) S.tab = 'viz';
    E.syncTabs(hasData);
    main.classList.toggle('is-data', S.tab === 'data');
    /* ↺ : valeur d'origine = celle des réglages par défaut du type (`reset`, jamais lue pour l'affichage) */
    const dflt = ty.defaults ? ty.defaults() : {};
    /* projet dataviz : un réglage par défaut du projet (accueil du projet, look.js) devient la valeur par défaut du champ */
    const pdef = projectDefs(doc.look, col.viz.kind);
    const gen = (list) =>
      buildFields(
        list
          .map((f) => (f.k && pdef[f.k] !== undefined ? { ...f, def: pdef[f.k] } : f))
          .map((f) => (f.k && f.def === undefined && f.t !== 'text' && dflt[f.k] !== undefined ? { ...f, reset: dflt[f.k] } : f)),
        col.viz.opts,
        fctx,
        paletteOptions(doc),
        h,
      );
    if (S.tab === 'data') {
      const nodes = [];
      for (const f of dataFields) {
        if (f.t === 'table')
          nodes.push(
            gridEditor(tableAdapter(f, col.viz.opts, paletteOptions(doc), SERIES_COLORS, ctxIcons(fctx)), fctx, {
              downloadName: col.viz.kind,
              locale: doc.locale || 'en-GB',
            }),
          );
        else nodes.push(...gen([f]));
      }
      if (ty.data)
        nodes.push(
          gridEditor(recordsAdapter(ty.data, col.viz.opts, paletteOptions(doc), ctxIcons(fctx)), fctx, {
            downloadName: col.viz.kind,
            locale: doc.locale || 'en-GB',
          }),
          ty.dataHint ? h('p', { class: 'hint', textContent: t(ty.dataHint) }) : null,
        );
      dataPane.append(
        h(
          'div',
          { class: 've-data-in' },
          h('h3', {}, ico('table'), h('span', { textContent: t('Données') })),
          ...nodes.flat().filter(Boolean),
        ),
      );
      form.append(
        h('div', { class: 've-sech', textContent: t('Aperçu') }),
        miniHold,
        h(
          'button',
          {
            type: 'button',
            class: 'pp-btn',
            onclick: () => {
              S.tab = 'viz';
              buildForm();
              E.draw();
            },
          },
          ico('chart-line'),
          h('span', { textContent: t('Retour à l’aperçu') }),
        ),
      );
      E.drawMini();
    } else {
      /* squelette fixe : une carte sans contenu est masquée, jamais déplacée (docs/architecture/dataviz.md) */
      const has = { 'dv-struct': F('struct').length > 0 || !!ty.actions };
      for (const c of CARDS) if (c.g !== 'struct' && c.g !== 'texts') has[c.id] = c.g === 'colors' || F(c.g).length > 0; // Textes : fusionnée avec le titre et la source (dv-head)
      const ids = ['dv-head', ty.panel && 'dv-picto', ...CARDS.map((c) => c.id).filter((id) => has[id]), 'dv-side', 'dv-debug'].filter(
        Boolean,
      );
      const acc = (accs[col.viz.kind] ||= { cur: null, first: null });
      acc.first = has['dv-struct'] ? 'dv-struct' : 'dv-labels'; // ouverte au départ : Structure, sinon Étiquettes
      if (acc.cur && !ids.includes(acc.cur)) acc.cur = null;
      /* contenu d'une carte : ses champs dans l'ordre de FIELD_ORDER ; les actions de l'anneau terminent Structure, le bouton des couleurs du document termine Couleurs */
      const actions = () =>
        ty.actions
          ? h(
              'div',
              { class: 'pp-actions' },
              ty.actions.map((a) =>
                h(
                  'button',
                  {
                    type: 'button',
                    class: 'pp-btn',
                    title: a.title || '',
                    onclick: () => {
                      a.run(col.viz.opts);
                      ui.sel = -1;
                      fctx.restructure();
                    },
                  },
                  a.icon ? ico(a.icon) : null,
                  h('span', { textContent: a.label }),
                ),
              ),
            )
          : null;
      const paletteBtn = () =>
        h(
          'button',
          { type: 'button', class: 'pp-btn', onclick: (e) => openPalette(e.currentTarget, palCtx) },
          ico('palette'),
          h('span', { textContent: t('Couleurs du document') }),
        );
      /* cartes denses : sous-sections (titre + filet, `role="group"`), les actions de l'anneau terminent la dernière */
      let subSeq = 0;
      const cardNodes = (g) => {
        const extra = g === 'struct' ? actions() : g === 'colors' ? paletteBtn() : null;
        const groups = subsections(F(g), g === 'struct' && ty.actions ? ty.actions.length : 0);
        if (groups.length === 1 && !groups[0].s) return [...gen(groups[0].fields), extra];
        const boxes = groups.map(({ s, fields: fs }, i) => {
          const id = 'dvs' + ++subSeq;
          const body = gen(fs);
          if (i === groups.length - 1 && extra) body.push(extra);
          return h(
            'div',
            { class: 'pp-subgroup', role: s ? 'group' : null, 'aria-labelledby': s ? id : null },
            s ? h('div', { class: 'pp-sub', id, textContent: t(SUBS[s]) }) : null,
            ...body,
          );
        });
        return boxes;
      };
      /* carte Textes : tout le texte de la dataviz (titre, source, libellés du type) puis la mise en forme propre au type (`g: 'texts'`) */
      const sub = (name, nodes) => {
        const id = 'dvs' + ++subSeq;
        return h(
          'div',
          { class: 'pp-subgroup', role: 'group', 'aria-labelledby': id },
          h('div', { class: 'pp-sub', id, textContent: t(name) }),
          ...nodes,
        );
      };
      const items = ty.textItems ? ty.textItems(col.viz.opts) : [];
      textBoxes.clear();
      const textNodes = [
        sub('Titre et source', [
          softField(head, 'title', 'Titre de la dataviz', {}),
          ...buildFields([HEAD_STYLE_FIELD], head, fctx, {}, h),
          softField(head, 'source', 'Source de la dataviz', { bullets: false }),
        ]),
      ];
      {
        const labs = items.map((it) => {
            const box = softField(it.obj, it.k, it.label, { bullets: false });
            if (!textBoxes.has(it.obj)) textBoxes.set(it.obj, box); // « Modifier le texte » de la barre du libellé
            return box;
          }),
          fmtNodes = F('texts').length ? cardNodes('texts').filter(Boolean) : [];
        // réglages en sous-sections (cartes denses) : gardent leurs titres ; sinon rangés avec les libellés
        if (fmtNodes.some((n) => n.classList.contains('pp-subgroup')))
          textNodes.push(labs.length ? sub('Libellés', labs) : null, ...fmtNodes);
        else if (labs.length || fmtNodes.length) textNodes.push(sub('Libellés', [...labs, ...fmtNodes]));
      }
      form.append(
        searchBox(search, refreshForm),
        typeCard(),
        ...[
          card(
            'dv-head',
            'typography',
            t('Textes'),
            textNodes,
            headSummary(head),
            F('texts').length ? resetCard(t('Textes'), F('texts'), col.viz.opts, dflt) : null,
          ),
          ty.panel ? card('dv-picto', 'mood-smile', t(ty.panelTitle || 'Pictogramme'), ty.panel(col.viz.opts, fctx)) : null,
          ...CARDS.map((c) =>
            has[c.id] ? card(c.id, c.icon, t(c.name), cardNodes(c.g), '', resetCard(t(c.name), F(c.g), col.viz.opts, dflt)) : null,
          ),
          card(
            'dv-side',
            'number',
            t('Chiffre à côté'),
            buildFields(SIDE_FIELDS, col.viz.side || (col.viz.side = newSide(col.viz.kind)), fctx, {}, h),
            sideSummary(col.viz.side),
            resetCard(t('Chiffre à côté'), SIDE_FIELDS, col.viz.side, newSide(col.viz.kind)),
          ),
          card('dv-debug', 'bug', t('Réglages avancés'), [
            h('p', {
              class: 'hint',
              textContent: t(
                'Copie les réglages de cette dataviz (Structure, Dimensions, Axes et grille, Étiquettes, Couleurs, Accolade, Chiffre à côté) pour les coller dans une autre, même d’un autre type : seuls les réglages communs sont repris.',
              ),
            }),
            h(
              'div',
              { class: 'pp-actions' },
              h(
                'button',
                { type: 'button', class: 'pp-btn', onclick: copySettings },
                ico('copy'),
                h('span', { textContent: t('Copier les réglages') }),
              ),
              h(
                'button',
                { type: 'button', class: 'pp-btn', 'aria-disabled': String(!S.clip), onclick: pasteSettings },
                ico('clipboard'),
                h('span', { textContent: t('Coller les réglages') }),
              ),
            ),
            S.clip || S.pasteMsg
              ? h('p', { class: 'hint', role: 'status', textContent: S.pasteMsg || `${t('Réglages copiés depuis')} ${t(S.clip.label)}` })
              : null,
            h('p', {
              class: 'hint',
              textContent: t(
                'Remet tous les réglages d’apparence (Structure, Dimensions, Axes et grille, Étiquettes, Couleurs, Accolade) à leur valeur d’origine, sans toucher aux données ni aux textes saisis.',
              ),
            }),
            h(
              'button',
              { type: 'button', class: 'pp-btn', onclick: resetLook },
              ico('rotate-2'),
              h('span', { textContent: t('Rétablir l’aspect d’origine') }),
            ),
            h('p', {
              class: 'hint',
              textContent: t('Exporte la dataviz et les réglages du document (thème, couleurs, densité) pour le débogage.'),
            }),
            h(
              'button',
              { type: 'button', class: 'pp-btn', onclick: exportDebug },
              ico('download'),
              h('span', { textContent: t('Exporter pour le débogage (JSON)') }),
            ),
          ]),
        ].filter(Boolean),
      );
    }
    applyFilter(form, search);
    form.scrollTop = top;
  }
  /* Outil de débogage : la dataviz (`col.viz`) et les réglages qui influencent son rendu, dans un seul JSON */
  function exportDebug() {
    const dump = {
      format: 'factsheet-creator-dataviz-debug',
      exportedAt: new Date().toISOString(),
      kind: col.viz.kind,
      previewWidth: Math.round(E.width),
      settings: { locale: doc.locale, density: doc.density, theme: doc.theme, colors: doc.colors },
      viz: col.viz,
    };
    const a = h('a', {
      href: URL.createObjectURL(new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' })),
      download: (fileStem ? fileStem('_dataviz-' + col.viz.kind) : 'dataviz-' + col.viz.kind) + '.json',
    });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const focusItem = (path) => {
    form.querySelectorAll('.col-card.sel').forEach((n) => n.classList.remove('sel'));
    const n = form.querySelector(`[data-path="${path}"]`);
    if (n) {
      n.classList.add('sel');
      n.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };

  return { buildForm, focusItem, resetUps };
}
