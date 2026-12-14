/* Éditeur de dataviz — barre de mise en forme d'un libellé : clic sur un libellé de l'aperçu (`data-text` = chemin de l'élément).
   Le style posé ici (`item.st`) ne vaut que pour ce libellé ; une clé égale au réglage de tous les libellés (carte Textes, `names`)
   est retirée, pour que le libellé continue de suivre la carte. Règles : docs/architecture/dataviz.md (« Style des libellés »).
   `E` = état partagé de l'éditeur ouvert (vizeditor.js). */
import { h, ico } from '../render.js';
import { paletteOptions } from '../editor.js';
import { renderCtx } from '../renderctx.js';
import { VIZ_TYPES, newSide, SIDE_FIELDS, HEAD_STYLE_FIELD } from '../viz/index.js';
import { num, decimalOf } from '../dataparse.js';
import { t } from '../i18n.js';
import { styleOf, splitText, allOf, ownOf } from '../viz/labelstyle.js';
import { S, STYLE_PRESETS, openColorPop, getPath, setPath } from './shared.js';

/** portée affichée pour les textes de réglage qui sont une famille de textes (style commun) */
const OPT_SCOPE = {
  ticks: 'Toutes les graduations',
  legendScale: 'Tous les libellés de la légende',
  deltas: 'Tous les écarts',
  total: 'Total',
  legendNoteText: 'Note de la légende',
};

export function makeLabelBar(E) {
  const { col, doc, root, holder, stage, fctx } = E;
  let textSel = null; // libellé choisi dans l'aperçu (chemin `data-text`), barre de mise en forme ouverte
  const tbar = h('div', { class: 'vt-bar', role: 'toolbar', 'aria-label': t('Mise en forme du libellé'), hidden: true }),
    tring = h('div', { class: 'vt-ring', hidden: true });
  const edRow = h('div', { class: 'vt-edit' }), // champs du texte (réécrit pendant la frappe)
    toolRow = h('div', { class: 'vt-tools' }); // portée, style, gras, taille, couleur…
  /* poignée : la barre se déplace et reste où on l'a posée jusqu'à sa fermeture (`pinned`, px de l'écran) */
  const grip = h('div', { class: 'vt-grip', title: t('Déplacer la barre'), 'aria-hidden': 'true' }, ico('grip-horizontal'));
  let pinned = null;
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const r = tbar.getBoundingClientRect(),
      dx = e.clientX - r.left,
      dy = e.clientY - r.top;
    grip.setPointerCapture(e.pointerId);
    tbar.classList.add('moving');
    const move = (ev) => {
      const b = tbar.getBoundingClientRect();
      pinned = {
        left: Math.max(4, Math.min(window.innerWidth - b.width - 4, ev.clientX - dx)),
        top: Math.max(4, Math.min(window.innerHeight - b.height - 4, ev.clientY - dy)),
      };
      Object.assign(tbar.style, { left: pinned.left + 'px', top: pinned.top + 'px' });
    };
    const up = () => {
      tbar.classList.remove('moving');
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', up);
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
  });
  tbar.append(grip, edRow, toolRow);
  root.append(tring, tbar);
  /** hauteur d'un champ de texte : celle de son contenu, 8 lignes au plus (au-delà, il défile) */
  const fitArea = (ta) => {
    const cs = getComputedStyle(ta),
      lh = parseFloat(cs.lineHeight) || 18,
      pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth),
      max = Math.ceil(lh * 8 + pad);
    ta.style.height = 'auto';
    const want = ta.scrollHeight + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    ta.style.height = Math.min(want, max) + 'px';
    ta.style.overflowY = want > max ? 'auto' : 'hidden';
  };
  /* `textSel` = chemin de l'élément (`rows.2`) ou `*` (libellés sans élément propre : treemap, bulles…, toujours « Tous les libellés »),
     `textIdx` = rang du nœud cliqué parmi ceux de même chemin, `tScope` = 'one' (ce libellé) | 'all' (tous, `opts.names`) */
  let textIdx = 0,
    tScope = 'one';
  const textNode = () => {
    if (!textSel) return null;
    const ns = holder.querySelectorAll(`[data-text="${CSS.escape(textSel)}"]`);
    return ns[textIdx] || ns[0] || null;
  };
  /* canal du libellé choisi (`segments.2@title` → chemin `segments.2`, canal `title` ; voir viz/labelstyle.js) */
  const textPart = () => {
    const p = splitText(textSel || '');
    if (p.path.startsWith('val:'))
      p.chan = 'val'; // valeur d'une cellule : style de toutes les valeurs (`namesOf.val`, look.js)
    else if (p.path.startsWith('opt:'))
      p.chan = p.path; // texte d'un réglage : `namesOf['opt:<clé>']` (applyOptStyle)
    else if (p.path === 'side') p.chan = 'side'; // chiffre à côté : `namesOf.side`
    return p;
  };
  /* élément d'un chemin ; `node:<nom>` = nœud calculé (sankey, treemap…) : élément virtuel dont le style vit dans `opts.nodeSt[nom]` */
  const itemAt = (path) => {
    if (path.startsWith('node:')) {
      const key = path.slice(5),
        o = col.viz.opts;
      return { node: key, get st() { return (o.nodeSt || {})[key]; } }; // prettier-ignore
    }
    if (path === 'head') return col.viz.head || (col.viz.head = { title: '', source: '' }); // titre et source de la dataviz
    if (path === 'side') return col.viz.side || (col.viz.side = newSide(col.viz.kind)); // chiffre à côté
    if (path.startsWith('val:') || path.startsWith('opt:')) return null; // valeur d'une cellule, texte d'un réglage : le texte seulement
    return getPath(col.viz.opts, path.split('.'));
  };
  const textItem = () => {
    const { path } = textPart();
    return path && path !== '*' ? itemAt(path) : null;
  };
  /* un seul réglage possible (pas de « ce libellé » / « tous ») : tous les libellés sans élément, les valeurs, les textes de réglage */
  const scopeAll = () => {
    const p = textPart().path;
    return p === '*' || p === 'side' || p.startsWith('val:') || p.startsWith('opt:') || tScope === 'all';
  };
  /** éléments qui portent un libellé dessiné du même canal (pour retirer leurs styles propres) */
  const labelItems = () => {
    const chan = textPart().chan;
    return [...new Set([...holder.querySelectorAll('[data-text]')].map((n) => n.getAttribute('data-text')))]
      .map(splitText)
      .filter((p) => p.path !== '*' && p.chan === chan)
      .map((p) => itemAt(p.path))
      .filter((x) => x && typeof x === 'object');
  };
  /** style propre d'un élément pour le canal courant : lecture, écriture (objet vide = retiré) */
  const ownSt = (it) => ownOf(it, textPart().chan);
  const putOwn = (it, st) => {
    const chan = textPart().chan,
      empty = !st || !Object.keys(st).length;
    if (it.node !== undefined) {
      const o = col.viz.opts,
        m = { ...(o.nodeSt || {}) };
      if (empty) delete m[it.node];
      else m[it.node] = st;
      if (Object.keys(m).length) o.nodeSt = m;
      else delete o.nodeSt;
      return;
    }
    if (!chan) {
      if (empty) delete it.st;
      else it.st = st;
      return;
    }
    const m = { ...(it.stOf || {}) };
    if (empty) delete m[chan];
    else m[chan] = st;
    if (Object.keys(m).length) it.stOf = m;
    else delete it.stOf;
  };
  const putAll = (st) => {
    const o = col.viz.opts,
      chan = textPart().chan,
      empty = !st || !Object.keys(st).length;
    if (!chan) {
      if (empty) delete o.names;
      else o.names = st;
      return;
    }
    const m = { ...(o.namesOf || {}) };
    if (empty) delete m[chan];
    else m[chan] = st;
    if (Object.keys(m).length) o.namesOf = m;
    else delete o.namesOf;
  };
  /** anciens réglages du type qui jouaient le même rôle (`legacyNames` : { canal: { size: clé, bold: clé } }) : retirés quand on règle tous les libellés */
  const dropLegacy = (k) => {
    const L = ((VIZ_TYPES[col.viz.kind] || {}).legacyNames || {})[textPart().chan || ''];
    if (!L) return;
    for (const [sk, ok] of Object.entries(L)) if (!k || k === sk) delete col.viz.opts[ok];
  };
  const dropOwn = (it, k) => {
    const st = ownSt(it);
    if (!st) return;
    const n = { ...st };
    if (k) delete n[k];
    putOwn(it, k ? n : null);
  };
  /** le libellé cliqué est-il dessiné en gras (style de base compris) ? */
  const nodeBold = () => {
    const n = textNode(),
      x = n && (n.querySelector('tspan') || n.querySelector('text') || n);
    return !!x && (parseInt(getComputedStyle(x).fontWeight, 10) || 400) >= 700;
  };
  const basePt = () => {
    const ty = renderCtx(doc).forType('viz').type,
      k = textPart().chan === 'val' ? 'captionNum' : 'caption'; // valeurs : corps des chiffres des graphiques
    return +((ty && ty[k] && ty[k].size) || 9);
  };
  function closeTbar() {
    textSel = null;
    pinned = null;
    edFor = null;
    edRow.replaceChildren();
    tbar.hidden = true;
    tring.hidden = true;
    document.querySelectorAll('.cpop').forEach((n) => n.remove());
    if (edDirty) {
      edDirty = false;
      E.buildForm(); // la carte Textes et les données montrent les textes réécrits dans l'aperçu
    }
  }
  /* `bold: false` est gardé (retire le gras d'un libellé gras par son style de base) ; les autres valeurs vides sont retirées */
  const blank = (k, v) => v === undefined || v === '' || v === 0 || (v === false && k !== 'bold');
  function applySt(k, v) {
    if (scopeAll()) {
      /* tous les libellés : réglage commun ; les styles propres de cette clé s'effacent pour que tous suivent */
      const names = { ...(allOf(col.viz.opts, textPart().chan) || {}) };
      if (blank(k, v)) delete names[k];
      else names[k] = v;
      putAll(names);
      dropLegacy(k);
      labelItems().forEach((x) => dropOwn(x, k));
      return;
    }
    const it = textItem();
    if (!it) return;
    const all = (allOf(col.viz.opts, textPart().chan) || {})[k],
      st = { ...(ownSt(it) || {}) };
    if (blank(k, v) || v === all) delete st[k];
    else st[k] = v;
    putOwn(it, st);
  }
  function setSt(k, v) {
    applySt(k, v);
    fctx.changed();
  }
  /** style de paragraphe du document appliqué au libellé (corps et gras du style, lus dans les réglages du texte du document) */
  function setPreset(key) {
    const ty = renderCtx(doc).forType('viz').type,
      sty = key && ty[key];
    applySt('size', sty ? sty.size : undefined);
    applySt('bold', sty ? sty.weight >= 700 : undefined);
    fctx.changed();
  }

  /* ----- textes réécrits dans la barre : libellés, noms de colonnes, nœuds, titre et source, valeurs ----- */
  let edFor = null, // chemin dont les champs sont affichés (gardés pendant la frappe : le focus reste)
    edDirty = false;
  const KEY_LABEL = { label: 'Libellé', answer: 'Réponse', name: 'Nom', title: 'Titre', text: 'Texte', date: 'Date', source: 'Source' };
  const decOf = () => decimalOf(doc.locale || 'en-GB');
  /** nouveau nom d'un nœud calculé : réécrit dans les données (`renameNode` du type), son style le suit */
  function renameNodeTo(old, name) {
    const ty = VIZ_TYPES[col.viz.kind] || {},
      v = String(name || '').trim();
    if (!ty.renameNode || !v) return;
    const parts = old.split(' / '),
      nk = [...parts.slice(0, -1), v].join(' / ');
    if (nk === old) return;
    const o = col.viz.opts;
    ty.renameNode(o, old, v);
    /* style et couleur du nœud (et de ses descendants dans les hiérarchiques) suivent le nouveau nom */
    for (const bag of ['nodeSt', 'nodeColors'])
      if (o[bag]) {
        const m = {};
        for (const [k, v] of Object.entries(o[bag])) m[k === old ? nk : k.startsWith(old + ' / ') ? nk + k.slice(old.length) : k] = v;
        o[bag] = m;
      }
    textSel = edFor = 'node:' + nk;
    textIdx = 0;
  }
  /** champs du texte choisi : [{ label, get, set, multi, num, onCommit }] */
  function textFields() {
    const { path, chan } = textPart(),
      o = col.viz.opts;
    if (!path || path === '*') return [];
    if (path === 'val:*') return []; // valeur calculée (total, somme d'un groupe) : son style seulement
    if (path.startsWith('val:')) {
      const p = path.slice(4).split('.');
      return [
        {
          label: 'Valeur',
          num: true,
          get: () => {
            const v = getPath(o, p);
            return v == null ? '' : String(v).replace('.', decOf());
          },
          set: (v) => {
            const n = num(v, decOf());
            if (n !== null) setPath(o, p, n);
          },
        },
      ];
    }
    /* texte d'un réglage dessiné dans le graphique (titre d'axe, repère, accolade, centre de l'anneau…) : libellé et aide du champ */
    if (path.startsWith('opt:')) {
      const key = path.slice(4),
        f = ((VIZ_TYPES[col.viz.kind] || {}).fields || []).find((x) => x.k === key);
      if (!f) return []; // texte dessiné sans réglage (graduations, libellés de la légende de la heatmap, total) : son style seulement
      const ph = typeof f.placeholder === 'function' ? f.placeholder(o) : f.placeholder;
      return [
        {
          label: f.label || key,
          multi: true,
          placeholder: ph ? String(ph) : '',
          get: () => String(getPath(o, key.split('.')) ?? ''),
          set: (v) => setPath(o, key.split('.'), v),
        },
      ];
    }
    if (path === 'side') {
      const sd = textItem();
      return SIDE_FIELDS.filter((f) => f.k === 'value' || f.k === 'text').map((f) => ({
        label: f.label,
        multi: true,
        get: () => String(sd[f.k] ?? ''),
        set: (v) => (sd[f.k] = v),
      }));
    }
    const it = textItem();
    if (!it) return [];
    if (it.node !== undefined) {
      const out = (VIZ_TYPES[col.viz.kind] || {}).renameNode
        ? [{ label: 'Nom', get: () => it.node.split(' / ').pop(), onCommit: (v) => renameNodeTo(it.node, v) }]
        : [];
      /* feuille d'un type hiérarchique portée par une seule ligne : sa valeur se réécrit aussi */
      const leaf = (o.rows || []).filter(
        (r) =>
          'l1' in r &&
          [r.l1, r.l2, r.l3]
            .map((x) => String(x || '').trim())
            .filter(Boolean)
            .join(' / ') === it.node,
      );
      if (leaf.length === 1) out.push(numField(leaf[0], 'value'));
      return out;
    }
    let keys;
    if (path === 'head') keys = [chan];
    else if (chan === 'head' || chan === 'leg') keys = ['name'];
    else if (chan) keys = [chan];
    else if ('label' in it) keys = ['label'];
    else if ('answer' in it) keys = ['answer'];
    else keys = ['title', 'text'].filter((k) => k in it); // frise (titre et texte), liste d'icônes (texte)
    if (!keys.length && 'name' in it) keys = ['name'];
    return [
      ...keys.map((k) => ({
        label: KEY_LABEL[k] || k,
        multi: k !== 'name' && k !== 'date' && k !== 'answer',
        get: () => String(it[k] ?? ''),
        set: (v) => (it[k] = v),
      })),
      /* valeur de l'élément (segment, case, pictogramme, réponse) : réécrite au clic sur son libellé */
      ...['value', 'count']
        .filter((k) => typeof it[k] === 'number' && !path.startsWith('series.'))
        .slice(0, 1)
        .map((k) => numField(it, k)),
    ];
  }
  /** champ d'un nombre des données (séparateur décimal du document) */
  function numField(obj, k) {
    return {
      label: 'Valeur',
      num: true,
      get: () => (obj[k] == null ? '' : String(obj[k]).replace('.', decOf())),
      set: (v) => {
        const n = num(v, decOf());
        if (n !== null) obj[k] = n;
      },
    };
  }
  function buildEditRow() {
    edFor = textSel;
    edRow.replaceChildren(
      ...textFields().map((f) => {
        const multi = !!f.multi,
          inp = h(multi ? 'textarea' : 'input', {
            class: 'vt-in' + (f.num ? ' num' : ''),
            ...(multi ? { rows: 1 } : { type: 'text', inputMode: f.num ? 'decimal' : null }),
            value: f.get(),
            'aria-label': t(f.label),
            placeholder: f.placeholder || t(f.label),
          });
        if (multi) inp.value = f.get();
        if (f.set)
          inp.addEventListener('input', () => {
            if (multi) fitArea(inp);
            f.set(inp.value);
            edDirty = true;
            fctx.changed();
          });
        if (f.onCommit)
          inp.addEventListener('change', () => {
            f.onCommit(inp.value);
            edDirty = true;
            fctx.changed();
          });
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') return; // Échap ferme la barre (géré par l'éditeur)
          e.stopPropagation(); // la frappe ne déclenche aucun raccourci de l'éditeur
          if (e.key === 'Enter' && !(multi && e.shiftKey)) {
            e.preventDefault();
            inp.blur(); // Entrée valide ; Maj + Entrée : retour à la ligne
          }
        });
        return h('label', { class: 'vt-field' }, h('span', { textContent: t(f.label) }), inp);
      }),
    );
    requestAnimationFrame(() => edRow.querySelectorAll('textarea.vt-in').forEach(fitArea)); // hauteur une fois la barre affichée
  }
  function placeTbar() {
    const n = textNode();
    if (!n || S.tab !== 'viz') {
      if (textSel && !n) closeTbar();
      else {
        tbar.hidden = true;
        tring.hidden = true;
      }
      return;
    }
    const r = n.getBoundingClientRect(),
      sr = stage.getBoundingClientRect();
    Object.assign(tring.style, { left: r.left - 3 + 'px', top: r.top - 3 + 'px', width: r.width + 6 + 'px', height: r.height + 6 + 'px' });
    tring.hidden = false;
    tbar.hidden = false;
    if (pinned) {
      /* barre déplacée à la main : elle reste là, dans l'écran */
      const b = tbar.getBoundingClientRect();
      Object.assign(tbar.style, {
        left: Math.max(4, Math.min(window.innerWidth - b.width - 4, pinned.left)) + 'px',
        top: Math.max(4, Math.min(window.innerHeight - b.height - 4, pinned.top)) + 'px',
      });
      return;
    }
    const b = tbar.getBoundingClientRect();
    let top = r.top - b.height - 10;
    if (top < sr.top + 4) top = r.bottom + 10; // pas de place au-dessus : en dessous
    Object.assign(tbar.style, {
      left: Math.max(sr.left + 4, Math.min(sr.right - b.width - 4, r.left + r.width / 2 - b.width / 2)) + 'px',
      top: top + 'px',
    });
  }
  function buildTbar() {
    const it = textItem(),
      chan = textPart().chan,
      path = textPart().path;
    if (!it && path !== '*' && !path.startsWith('val:') && !path.startsWith('opt:')) return closeTbar();
    if (edFor !== textSel) buildEditRow();
    const closeBtn = () =>
      h('button', { type: 'button', class: 'vt-b', title: t('Fermer (Échap)'), 'aria-label': t('Fermer'), onclick: closeTbar }, ico('x'));
    /* titre ou source de la dataviz : leur texte, et le style du titre ; valeur d'une cellule : son nombre */
    if (path === 'head') {
      const hd = col.viz.head || {};
      toolRow.replaceChildren(
        ...[
          path === 'head' && chan === 'title'
            ? h(
                'select',
                {
                  class: 'vt-style',
                  'aria-label': t(HEAD_STYLE_FIELD.label),
                  title: t(HEAD_STYLE_FIELD.label),
                  onchange: (e) => {
                    hd.style = e.target.value;
                    edDirty = true;
                    fctx.changed();
                  },
                },
                ...Object.entries(HEAD_STYLE_FIELD.options).map(([k, l]) =>
                  h('option', { value: k, textContent: t(l), selected: (hd.style || HEAD_STYLE_FIELD.def) === k }),
                ),
              )
            : h('span', {
                class: 'hint vt-note',
                textContent: t(
                  path === 'head'
                    ? 'Source de la dataviz'
                    : path === 'side'
                      ? 'Chiffre à côté'
                      : path.startsWith('opt:')
                        ? 'Texte de la dataviz (réglage)'
                        : 'Valeur de la cellule (onglet Données)',
                ),
              }),
          h('span', { class: 'pp-sp' }),
          closeBtn(),
        ].filter(Boolean),
      );
      placeTbar();
      return;
    }
    const all = scopeAll(),
      eff = styleOf(col.viz.opts, all ? null : it, chan),
      own = ownSt(it) || {},
      legacy = (VIZ_TYPES[col.viz.kind] || {}).legacyNames || {},
      anyStyle =
        !!allOf(col.viz.opts, chan) ||
        labelItems().some((x) => ownSt(x)) ||
        Object.values(legacy[chan] || {}).some((k) => col.viz.opts[k] !== undefined);
    eff.bold = nodeBold(); // gras tel que dessiné (le style de base des titres de l'anneau est gras)
    const tog = (k, icon, label) =>
      h(
        'button',
        {
          type: 'button',
          class: 'vt-b' + (eff[k] ? ' on' : ''),
          title: t(label),
          'aria-label': t(label),
          'aria-pressed': String(!!eff[k]),
          onclick: () => setSt(k, !eff[k]),
        },
        ico(icon),
      );
    const cur = +eff.size || basePt();
    const size = h('input', {
      type: 'number',
      class: 'vt-size',
      min: 5,
      max: 28,
      step: 0.5,
      value: eff.size ? String(eff.size) : '',
      placeholder: String(basePt()),
      title: t('Taille (pt)'),
      'aria-label': t('Taille (pt)'),
      onchange: (e) => {
        const v = parseFloat(e.target.value);
        setSt('size', isFinite(v) && v > 0 ? Math.max(5, Math.min(28, v)) : undefined);
      },
    });
    const step = (d, icon, label) =>
      h(
        'button',
        {
          type: 'button',
          class: 'vt-b',
          title: t(label),
          'aria-label': t(label),
          onclick: () => setSt('size', Math.max(5, Math.min(28, Math.round((cur + d) * 2) / 2))),
        },
        ico(icon),
      );
    const colorBtn = h(
      'button',
      {
        type: 'button',
        class: 'vt-b vt-color',
        title: t('Couleur du libellé'),
        'aria-label': t('Couleur du libellé'),
        onclick: (e) => {
          const r = e.currentTarget.getBoundingClientRect();
          openColorPop(root, r.left - 8, r.bottom - 4, eff.color || '', paletteOptions(doc), {
            series: false,
            onPick: (key) => setSt('color', key),
          });
        },
      },
      h('i', { class: 'cs-dot' + (eff.color ? '' : ' auto'), style: eff.color ? { background: `var(--c-${eff.color})` } : {} }),
    );
    const sep = () => h('span', { class: 'vt-sep', 'aria-hidden': 'true' });
    /* interlignage (serré, normal, large) : pour un texte qui peut tenir sur plusieurs lignes ; base = celle du type (`leadBase`, anneau : ancien `leading`) */
    const vtk = VIZ_TYPES[col.viz.kind] || {},
      leadNow = eff.lead || (vtk.leadBase ? vtk.leadBase(col.viz.opts) : 'normal'),
      leadRow =
        !vtk.leads || path.startsWith('val:') || path === 'side' || !textFields().some((f) => f.multi)
          ? []
          : [
              ['tight', 'baseline-density-small', 'Interlignage serré'],
              ['normal', 'baseline-density-medium', 'Interlignage normal'],
              ['loose', 'baseline-density-large', 'Interlignage large'],
            ].map(([k, icon, label]) =>
              h(
                'button',
                {
                  type: 'button',
                  class: 'vt-b' + (leadNow === k ? ' on' : ''),
                  title: t(label),
                  'aria-label': t(label),
                  'aria-pressed': String(leadNow === k),
                  onclick: () => setSt('lead', k),
                },
                ico(icon),
              ),
            );
    /* portée : ce libellé ou tous les libellés (les libellés sans élément propre n'ont que « Tous ») */
    const scopeBtn = (k, label) =>
      h('button', {
        type: 'button',
        class: 'vt-scope' + (tScope === k ? ' on' : ''),
        'aria-pressed': String(tScope === k),
        textContent: t(label),
        onclick: () => {
          tScope = k;
          buildTbar();
        },
      });
    const scope = path.startsWith('val:')
      ? h('span', { class: 'vt-scope on', textContent: t('Toutes les valeurs') })
      : path.startsWith('opt:') || path === 'side'
        ? h('span', { class: 'vt-scope on', textContent: t(path === 'side' ? 'Chiffre à côté' : OPT_SCOPE[path.slice(4)] || 'Ce texte') })
        : textPart().path === '*'
          ? h('span', { class: 'vt-scope on', textContent: t('Tous les libellés') })
          : h(
              'span',
              { class: 'vt-seg', role: 'group', 'aria-label': t('Appliquer à') },
              scopeBtn('one', 'Ce libellé'),
              scopeBtn('all', 'Tous les libellés'),
            );
    /* style de paragraphe du document posé sur le libellé (corps et gras) ; « Auto » = style du type */
    const ty = renderCtx(doc).forType('viz').type,
      preset =
        STYLE_PRESETS.find(([k]) => k && ty[k] && +eff.size === +ty[k].size && !!eff.bold === ty[k].weight >= 700) || STYLE_PRESETS[0];
    const styleSel = h(
      'select',
      { class: 'vt-style', 'aria-label': t('Style'), title: t('Style'), onchange: (e) => setPreset(e.target.value) },
      ...STYLE_PRESETS.map(([k, l]) => h('option', { value: k, textContent: t(l), selected: k === preset[0] })),
    );
    toolRow.replaceChildren(
      ...[
        scope,
        sep(),
        ...(path.startsWith('val:') || path === 'side' ? [] : [styleSel, sep()]),
        sep(),
        tog('bold', 'bold', 'Gras'),
        tog('italic', 'italic', 'Italique'),
        tog('underline', 'underline', 'Souligné'),
        sep(),
        ...(path === 'side' // le chiffre à côté a sa taille dans sa carte (« Taille du chiffre »)
          ? []
          : [step(-0.5, 'minus', 'Réduire la taille'), size, step(0.5, 'plus', 'Agrandir la taille')]),
        ...(leadRow.length ? [sep(), ...leadRow] : []),
        sep(),
        colorBtn,
        sep(),
        h(
          'button',
          {
            type: 'button',
            class: 'vt-b',
            title: t(all ? 'Rétablir le style d’origine de tous les libellés' : 'Revenir au style de tous les libellés'),
            'aria-label': t(all ? 'Rétablir le style d’origine de tous les libellés' : 'Revenir au style de tous les libellés'),
            'aria-disabled': String(all ? !anyStyle : !Object.keys(own).length),
            onclick: () => {
              if (all) {
                if (!anyStyle) return;
                putAll(null);
                dropLegacy();
                labelItems().forEach((x) => dropOwn(x));
              } else {
                if (!ownSt(it)) return;
                putOwn(it, null);
              }
              fctx.changed();
            },
          },
          ico('rotate-2'),
        ),
        closeBtn(),
      ].filter(Boolean), // jamais de `null` passé à replaceChildren (il deviendrait le texte « null »)
    );
    placeTbar();
  }

  return {
    isOpen: () => !!textSel,
    /** ouvre la barre sur un nœud `[data-text]` de l'aperçu */
    open(tn) {
      textSel = tn.getAttribute('data-text');
      textIdx = [...holder.querySelectorAll(`[data-text="${CSS.escape(textSel)}"]`)].indexOf(tn);
      buildTbar();
    },
    close: closeTbar,
    build: buildTbar,
    place: placeTbar,
  };
}
