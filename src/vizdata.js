/* Onglet « Données » de l'éditeur de dataviz : tableau éditable (saisie, collage depuis Excel/Sheets, import CSV/TSV/JSON, export CSV).
   Un adaptateur décrit comment lire et écrire les données d'un type :
   { cols: [{ name, label, type, node?, onRename?, onDelete? }], rows(), get(i, j), set(i, j, v), addRow(), delRow(i), addCol?(), load(matrix, hasHeader) } */
import { h, ico } from './render.js';
import { t } from './i18n.js';
import { colorSelect } from './colorselect.js';
import { iconSelect } from './iconselect.js';
import { pictoChoices } from './viz/picto.js';
import { ctxIcons } from './viz/icons.js';
import { alertBox, confirmBox } from './dialogs.js';
import { num, parseMatrix, fileToMatrix, padMatrix, headerRows, autoRoles, readImport, decimalOf } from './dataparse.js';
import { numberFormat } from './numfmt.js';
import { switchControl } from './controls.js';
import { mkToHtml, htmlToMk, wrapInline } from './editor.js';
import { stripMk } from './viz/util.js';

export { parseMatrix, fileToMatrix, num };
export const toCSV = (m) =>
  m.map((r) => r.map((c) => (/[",;\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(',')).join('\n');

/** La 1re ligne est un en-tête (ancienne règle, gardée pour compatibilité) : voir `headerRows` pour la détection complète */
export const hasHeader = (m, numericCols, dec = '.') =>
  m.length > 1 &&
  (headerRows(padMatrix(m), dec) > 0 || numericCols.some((j) => m[0][j] !== undefined && m[0][j] !== '' && num(m[0][j], dec) === null));

/** Type d'une ligne (heatmap : `row.kind`, absent = ligne ordinaire). Gras et taille d'une ligne : au clic sur son nom dans l'aperçu (`row.st`) */
function rowFmtCols() {
  return [
    {
      name: t('Type de ligne'),
      type: 'text',
      isFmt: true,
      select: { row: t('Ligne'), heading: t('Titre'), total: t('Total') },
      get: (r) => (r.kind === 'heading' || r.kind === 'total' ? r.kind : 'row'),
      set: (r, v) => {
        if (v === 'heading' || v === 'total') r.kind = v;
        else delete r.kind;
      },
    },
  ];
}

/** Niveau d'une ligne de n'importe quel tableau de données : `row.level` 0 à 3 (absent = 0), libre quelles que soient les lignes voisines */
const rowLevels = (rows) => ({
  get: (i) => Math.max(0, Math.min(3, Math.round(+rows[i].level || 0))),
  max: () => 3,
  set: (i, l) => {
    if (l > 0) rows[i].level = l;
    else delete rows[i].level;
  },
});

/** Déplace l'élément `from` au rang `to` (sur place) ; rend le tableau */
const moveIn = (arr, from, to) => {
  if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return arr;
  const [x] = arr.splice(from, 1);
  arr.splice(to, 0, x);
  return arr;
};

/* ---------- Adaptateur « libellé × séries » (barres, courbes…) ---------- */
/** icons : bibliothèque d'icônes du document (ctxIcons) */
export function tableAdapter(f, obj, palOpts, SERIES_COLORS, icons) {
  const rows = obj[f.k],
    series = obj[f.series],
    max = f.maxSeries || 4,
    blank = !!f.blank, // heatmap : une cellule vide reste vide (null = « en attente »), au lieu de 0
    cell = (x) => (blank && (x === null || x === undefined || x === '') ? null : +x || 0),
    serName = t(f.serLabel || 'Colonne');
  const fix = () =>
    rows.forEach((r) => {
      r.v = Array.from({ length: series.length }, (_, j) => cell((r.v || [])[j]));
    });
  const ns = series.length,
    parse = (v) => num(v, self.dec),
    /* colonnes après les séries : icône (barres verticales), mise en forme de la ligne (heatmap : type, gras, taille) */
    extras = [
      ...(f.icons
        ? [
            {
              name: t('Icône'),
              type: 'text',
              isIcon: true,
              select: { none: t('Aucune'), ...pictoChoices(obj, icons) },
              get: (r) => r.icon || 'none',
              set: (r, v) => (r.icon = v),
            },
          ]
        : []),
      ...(f.rowFmt ? rowFmtCols() : []),
    ];
  const self = {
    palette: Object.keys(palOpts || {}).filter((k) => !k.startsWith('tint-')), // couleurs offertes au texte des cellules mises en forme
    dec: '.', // séparateur décimal du document (`gridEditor` le pose d'après `doc.locale`)
    table: true,
    maxData: max,
    blank,
    root: obj,
    cols: [
      {
        name: t('Libellé'),
        type: 'text',
        ml: f.softBreak ? 'soft' : false, // `soft` : Maj + Entrée = retour à la ligne dans le libellé
        rich: f.rich ? 'chart' : null, // texte mis en forme dans la cellule (gras, italique, souligné, couleur), comme l'anneau
      },
      ...series.map((sr, j) => ({
        name: sr.name || '',
        type: 'number',
        group: f.levels ? sr.group || '' : null, // heatmap : groupe de colonnes
        hidden: f.hide ? !!sr.hidden : null, // heatmap : colonne masquée (gardée dans les données)
        onHide: f.hide
          ? (on) => {
              if (on) sr.hidden = true;
              else delete sr.hidden;
            }
          : null,
        onGroup: f.levels
          ? (v) => {
              if (v.trim()) sr.group = v;
              else delete sr.group;
            }
          : null,
        color: sr.color,
        palOpts: f.noColor ? null : palOpts, // heatmap : la couleur vient de l'échelle, pas de la colonne
        onColor: (v) => {
          sr.color = v;
        },
        onRename: (v) => {
          sr.name = v;
        },
        dash: f.dash ? sr.dash === 'dashed' : null, // courbes : trait plein ou en tirets
        onDash: f.dash
          ? (on) => {
              if (on) sr.dash = 'dashed';
              else delete sr.dash;
            }
          : null,
        onDelete:
          series.length > 1
            ? () => {
                series.splice(j, 1);
                fix();
              }
            : null,
      })),
      ...extras,
    ],
    rows: () => rows.length,
    get: (i, j) =>
      j === 0 ? rows[i].label || '' : j > ns ? extras[j - ns - 1].get(rows[i]) : String((rows[i].v || [])[j - 1] ?? (blank ? '' : 0)),
    set(i, j, v) {
      if (j === 0) rows[i].label = v;
      else if (j > ns) extras[j - ns - 1].set(rows[i], v);
      else {
        const n = parse(v);
        (rows[i].v || (rows[i].v = []))[j - 1] = n === null ? (blank ? null : 0) : n;
      }
    },
    /* heatmap : lignes et colonnes masquées (gardées dans les données, absentes du dessin) */
    hide: f.hide
      ? {
          get: (i) => !!rows[i].hidden,
          set: (i, on) => {
            if (on) rows[i].hidden = true;
            else delete rows[i].hidden;
          },
          count: () => ({ rows: rows.filter((r) => r.hidden).length, cols: series.filter((x) => x.hidden).length }),
          showAll: () => {
            rows.forEach((r) => delete r.hidden);
            series.forEach((x) => delete x.hidden);
          },
        }
      : null,
    /* niveau des lignes (0 = donnée principale … 3, affiché de 1 à 4), chaque ligne se règle librement ; seule la heatmap le dessine */
    levels: rowLevels(rows),
    addRow: () => rows.push({ label: '', v: series.map(() => (blank ? null : 0)) }),
    delRow: (i) => {
      if (rows.length > 1) rows.splice(i, 1);
    },
    moveRow: (from, to) => moveIn(rows, from, to),
    /* colonne de données (j ≥ 1 : la colonne de libellés ne bouge pas) : la série, ses valeurs, les couleurs posées par cellule
       et la colonne de référence de la heatmap (`refCol`, rang de la série) suivent */
    canMoveCol: (j) => j >= 1 && series.length > 1,
    moveCol: (fromJ, toJ) => {
      const a = fromJ - 1,
        b = toJ - 1;
      if (a < 0 || b < 0 || a === b || a >= series.length || b >= series.length) return;
      const order = moveIn(
        series.map((_, k) => k),
        a,
        b,
      ); // order[nouveau rang] = ancien rang
      moveIn(series, a, b);
      rows.forEach((r) => {
        if (Array.isArray(r.v)) r.v = order.map((k) => r.v[k]);
        for (const key of ['colors', 'lab'])
          // couleurs et libellés posés à la main (barres empilées), par colonne
          if (r[key] && typeof r[key] === 'object') {
            const c = {};
            order.forEach((k, n) => {
              if (r[key][k] != null) c[n] = r[key][k];
            });
            r[key] = c;
          }
      });
      const ref = obj.refCol ?? (blank ? '0' : null); // heatmap : référence absente = 1re colonne
      if (ref != null && /^\d+$/.test(String(ref))) obj.refCol = String(order.indexOf(+ref));
    },
    addCol:
      series.length < max
        ? () => {
            series.push({ name: `${serName} ${series.length + 1}`, color: SERIES_COLORS[series.length % SERIES_COLORS.length] });
            fix();
          }
        : null,
    colLabel: '+ ' + serName,
    /* inverser lignes et colonnes : les libellés deviennent les noms de séries et inversement ; masquage gardé, niveaux, types, groupes et couleurs perdus */
    transpose: {
      blocked: () =>
        rows.length > max ? t('Inverser donnerait {n} colonnes : {max} au plus.').replace('{n}', rows.length).replace('{max}', max) : '',
      lossy: () => rows.some((r) => r.kind || r.fmt || r.level) || series.some((x) => x.group),
      run() {
        const oldRows = rows.slice(),
          oldSeries = series.slice();
        series.splice(
          0,
          series.length,
          ...oldRows.map((r, i) => ({
            name: r.label || '',
            color: SERIES_COLORS[i % SERIES_COLORS.length],
            ...(f.hide && r.hidden ? { hidden: true } : {}),
          })),
        );
        rows.splice(
          0,
          rows.length,
          ...oldSeries.map((x, j) => ({
            label: x.name || '',
            v: oldRows.map((r) => cell((r.v || [])[j])),
            ...(f.hide && x.hidden ? { hidden: true } : {}),
          })),
        );
      },
    },
    load(m, head, { groups } = {}) {
      const body = head ? m.slice(1) : m,
        nser = Math.min(max, Math.max(1, ...body.map((c) => c.length - 1)));
      const ns = Array.from({ length: nser }, (_, j) => {
        const g = f.levels ? (groups ? groups[j] : series[j] && series[j].group) : null; // groupes lus à l'import, sinon gardés
        return {
          name: (head && m[0][j + 1]) || (series[j] && series[j].name) || `${serName} ${j + 1}`,
          color: (series[j] && series[j].color) || SERIES_COLORS[j % SERIES_COLORS.length],
          ...(series[j] && series[j].dash ? { dash: series[j].dash } : {}),
          ...(g ? { group: g } : {}),
          ...(f.hide && series[j] && series[j].hidden ? { hidden: true } : {}),
        };
      });
      series.splice(0, series.length, ...ns);
      /* une ligne de même libellé garde sa mise en forme (type, gras, taille) */
      const keep = new Map(
        rows
          .filter((r) => r.kind || r.fmt || r.level || r.hidden)
          .map((r) => [r.label, { kind: r.kind, fmt: r.fmt, level: r.level, hidden: r.hidden }]),
      );
      rows.splice(
        0,
        rows.length,
        ...body.map((c) => {
          const label = String(c[0] ?? ''),
            k = keep.get(label);
          return {
            label,
            v: Array.from({ length: nser }, (_, j) => parse(c[j + 1]) ?? (blank ? null : 0)),
            ...(k && k.kind ? { kind: k.kind } : {}),
            ...(k && k.fmt ? { fmt: k.fmt } : {}),
            ...(k && k.level ? { level: k.level } : {}),
            ...(k && k.hidden ? { hidden: true } : {}),
          };
        }),
      );
    },
    numericCols: Array.from({ length: Math.max(0, series.length) }, (_, j) => j + 1),
    toMatrix: () => [
      ['', ...series.map((s) => s.name || '')],
      ...rows.map((r) => [r.label || '', ...series.map((_, j) => (r.v || [])[j] ?? (blank ? '' : 0))]),
    ],
  };
  return self;
}

/* ---------- Adaptateur « enregistrements » : lignes = objets, colonnes décrites par le type de dataviz ---------- */
export function recordsAdapter(spec, obj, palOpts, icons) {
  const rows = obj[spec.k] || (obj[spec.k] = []),
    cols = typeof spec.cols === 'function' ? spec.cols(obj) : spec.cols; // colonnes selon les réglages (ex. anneau : 2e valeur en comparaison)
  const truthy = (v) => v === true || /^(1|true|oui|yes|vrai|x)$/i.test(String(v ?? '').trim());
  const conv = (c, v) =>
    c.t === 'number'
      ? c.blank && String(v ?? '').trim() === ''
        ? null
        : (num(v, self.dec) ?? 0)
      : c.t === 'color'
        ? palOpts[v]
          ? v
          : c.auto
            ? ''
            : c.def || 'blue'
        : c.t === 'bool'
          ? truthy(v)
          : String(v ?? '');
  const blank = () => Object.fromEntries(cols.map((c) => [c.k, c.def ?? (c.t === 'number' ? 0 : '')]));
  const self = {
    root: obj, // réglages de la dataviz (icônes importées : choix d'icône de la grille)
    dec: '.',
    table: false,
    names: cols.flatMap((c) => [c.label, t(c.label), c.k]),
    cols: cols.map((c) => ({
      name: c.label,
      type: c.t === 'number' ? 'number' : 'text',
      ml: !!c.ml,
      select:
        c.t === 'color'
          ? c.auto
            ? { '': t('Auto'), ...palOpts }
            : palOpts
          : (typeof c.options === 'function' ? c.options(obj, icons) : c.options) || null,
      isColor: c.t === 'color',
      isIcon: !!c.icons,
      isBool: c.t === 'bool', // réglage d'affichage de la ligne : interrupteur en fin de ligne
      band: c.band || null,
      rich: c.rich || null, // texte mis en forme dans la cellule (barre gras, italique, souligné, couleur, capitales) // en-tête commun au-dessus de colonnes voisines (ex. « 2024 » sur Titre et Valeur du 1er camembert)
      placeholder: c.placeholder ? t(c.placeholder) : null,
    })),
    rows: () => rows.length,
    get: (i, j) => (cols[j].t === 'bool' ? (rows[i][cols[j].k] ? '1' : '') : String(rows[i][cols[j].k] ?? cols[j].def ?? '')),
    set: (i, j, v) => {
      const x = conv(cols[j], v);
      if (x === null || (cols[j].t === 'bool' && !x)) delete rows[i][cols[j].k];
      else rows[i][cols[j].k] = x;
    },
    addRow: () => rows.push(spec.item ? spec.item(rows.length) : blank()),
    delRow: (i) => {
      if (rows.length > (spec.min || 1)) rows.splice(i, 1);
    },
    moveRow: (from, to) => moveIn(rows, from, to),
    addCol: null,
    levels: rowLevels(rows),
    load(m, head) {
      const body = head ? m.slice(1) : m;
      /* une ligne de même premier champ garde son niveau */
      const keep = new Map(rows.filter((r) => r.level).map((r) => [String(r[cols[0].k] ?? ''), r.level]));
      /* colonnes retrouvées par leur nom (clé, libellé, libellé traduit) ; deux colonnes de même libellé (comparaison) prennent chacune la sienne */
      const used = new Set();
      const idx = cols.map((c, j) => {
        if (!head) return j;
        const keys = [c.label, t(c.label), c.k].map((x) => x.toLowerCase());
        const n = m[0].findIndex((x, q) => !used.has(q) && keys.includes(String(x).toLowerCase()));
        if (n >= 0) used.add(n);
        return n < 0 ? j : n;
      });
      rows.splice(
        0,
        rows.length,
        ...body.map((r) => {
          const o = Object.fromEntries(cols.map((c, j) => [c.k, conv(c, r[idx[j]] ?? c.def ?? '')])),
            l = keep.get(String(o[cols[0].k] ?? ''));
          if (l) o.level = l;
          return o;
        }),
      );
    },
    palette: Object.keys(palOpts || {}).filter((k) => !k.startsWith('tint-')), // couleurs offertes au texte des cellules mises en forme
    numericCols: cols.map((c, j) => (c.t === 'number' ? j : -1)).filter((j) => j >= 0),
    toMatrix: () => [cols.map((c) => c.label), ...rows.map((r) => cols.map((c) => r[c.k] ?? ''))],
  };
  return self;
}

/* ---------- Aperçu avant import ---------- */
/** Fenêtre d'aperçu d'un tableau collé ou importé : matrice lue, lignes d'en-tête (0, 1, 2), rôle de chaque colonne
    (libellé / donnée / ignorer), séparateur décimal, nombres tels qu'interprétés et cellules non lues.
    Rend { matrix, head } pour `ad.load`, ou null (annulé). */
export function importPreview(m0, ad, locale) {
  return new Promise((resolve) => {
    const m = padMatrix(m0),
      w = m[0] ? m[0].length : 0,
      docDec = decimalOf(locale),
      loc = locale || 'en-GB';
    const st = { dec: 'auto', head: Math.min(2, headerRows(m, docDec, ad.names || [])), touched: false };
    const decOf = () => (st.dec === 'auto' ? docDec : st.dec);
    st.roles = autoRoles(m, st.head, docDec, ad.table);
    let result = null;
    const nf = (v) => {
      try {
        return numberFormat(loc, { maximumFractionDigits: 6 }).format(v);
      } catch (e) {
        return String(v);
      }
    };
    const ROLE = ad.table ? { label: t('Libellé'), data: t('Donnée'), skip: t('Ignorer') } : { data: t('Donnée'), skip: t('Ignorer') };
    const summary = h('p', { class: 'imp-sum', 'aria-live': 'polite' });
    const scroll = h('div', { class: 'dg-scroll imp-scroll' });
    const headBtns = [0, 1, 2].map((n) =>
      h('button', {
        type: 'button',
        class: 'imp-seg',
        textContent: String(n),
        'data-head': n,
        onclick: () => {
          st.head = n;
          if (!st.touched) st.roles = autoRoles(m, n, decOf(), ad.table);
          draw();
        },
      }),
    );
    const decSel = h(
      'select',
      {
        class: 'imp-dec',
        onchange: (e) => {
          st.dec = e.target.value;
          draw();
        },
      },
      h('option', { value: 'auto', textContent: `${t('Format du document')} (${docDec === ',' ? '1 025,5' : '1,025.5'})` }),
      h('option', { value: '.', textContent: t('Point (1,025.5)') }),
      h('option', { value: ',', textContent: t('Virgule (1 025,5 ou 1.025,5)') }),
    );
    const draw = () => {
      headBtns.forEach((b, n) => {
        b.classList.toggle('on', n === st.head);
        b.setAttribute('aria-pressed', String(n === st.head));
      });
      const res = readImport(m, { head: st.head, roles: st.roles, dec: decOf(), table: ad.table });
      const table = h('table', { class: 'dg imp' });
      table.append(
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            h('th', { class: 'dg-n' }),
            ...st.roles.map((r, j) => {
              const sel = h(
                'select',
                {
                  'aria-label': `${t('Rôle de la colonne')} ${j + 1}`,
                  'data-role': j,
                  onchange: (e) => {
                    st.roles[j] = e.target.value;
                    st.touched = true;
                    draw();
                  },
                },
                Object.entries(ROLE).map(([k, l]) => h('option', { value: k, textContent: l })),
              );
              sel.value = r in ROLE ? r : 'data';
              return h('th', { class: 'imp-role-' + r }, sel);
            }),
          ),
        ),
      );
      const body = h('tbody');
      m.forEach((row, i) => {
        const isHead = i < st.head,
          info = isHead ? null : res.cells[i - st.head];
        body.append(
          h(
            'tr',
            { class: isHead ? 'imp-h' : '' },
            h('td', { class: 'dg-n', textContent: isHead ? t('En-tête') : String(i - st.head + 1) }),
            ...row.map((raw, j) => {
              const role = st.roles[j],
                c = info && info[j];
              if (isHead || !c || c.v === null) {
                const bad = !!(c && c.bad);
                return h(
                  'td',
                  { class: `imp-c imp-role-${role}${bad ? ' bad' : ''}`, title: bad ? t('Non lu : ce n’est pas un nombre') : null },
                  bad ? ico('alert-triangle') : null,
                  h('span', { textContent: raw }),
                );
              }
              const shown = nf(c.v);
              return h(
                'td',
                { class: `imp-c imp-num imp-role-${role}`, 'data-v': c.v },
                h('span', { textContent: shown }),
                shown !== raw ? h('small', { textContent: raw }) : null,
              );
            }),
          ),
        );
      });
      table.append(body);
      scroll.replaceChildren(table);
      const nRows = Math.max(0, res.matrix.length - (st.head ? 1 : 0)),
        nData = res.dataCols.length;
      const parts = [t('{r} lignes, {c} colonnes de données.').replace('{r}', nRows).replace('{c}', nData)];
      if (res.bad)
        parts.push(
          (ad.blank || !ad.table ? t('{n} cellules non lues (laissées vides).') : t('{n} cellules non lues (comptées 0).')).replace(
            '{n}',
            res.bad,
          ),
        );
      if (ad.table && ad.maxData && nData > ad.maxData)
        parts.push(t('{n} colonnes de données au plus : les suivantes seront ignorées.').replace('{n}', ad.maxData));
      if (ad.table && res.groups)
        parts.push(t('Groupes de colonnes : {g}.').replace('{g}', [...new Set(res.groups.filter(Boolean))].join(', ')));
      if (ad.table && !res.roles.includes('label')) parts.push(t('Aucune colonne de libellés : les lignes resteront sans nom.'));
      summary.textContent = parts.join(' ');
      summary.classList.toggle('warn', !!res.bad);
      okBtn.disabled = !nData || !nRows;
      result = res;
    };
    const okBtn = h('button', { type: 'submit', class: 'btn primary', textContent: t('Importer') });
    const dlg = h('dialog', { class: 'modal dg-imp', 'aria-label': t('Aperçu de l’import') });
    const form = h(
      'form',
      {
        method: 'dialog',
        class: 'modal-form',
        onsubmit: () => {
          dlg.dataset.ok = '1';
        },
      },
      h(
        'div',
        { class: 'imp-body' },
        h('h2', { textContent: t('Aperçu de l’import') }),
        h(
          'div',
          { class: 'imp-tools' },
          h('span', { class: 'imp-lab', textContent: t('Lignes d’en-tête') }),
          h('div', { class: 'imp-segs', role: 'group', 'aria-label': t('Lignes d’en-tête') }, ...headBtns),
          h('label', { class: 'imp-lab' }, h('span', { textContent: t('Séparateur décimal') }), decSel),
        ),
        scroll,
        summary,
      ),
      h(
        'div',
        { class: 'modal-actions' },
        h('button', { type: 'button', class: 'btn', textContent: t('Annuler'), onclick: () => dlg.close() }),
        okBtn,
      ),
    );
    dlg.append(form);
    dlg.addEventListener('close', () => {
      dlg.remove();
      resolve(dlg.dataset.ok && result ? { matrix: result.matrix, head: st.head > 0, groups: result.groups } : null);
    });
    draw();
    document.body.append(dlg);
    dlg.showModal();
    okBtn.focus();
  });
}

/** « 2 lignes, 1 colonne » masquées */
export const hiddenText = ({ rows, cols }) =>
  [rows ? `${rows} ${rows > 1 ? t('lignes') : t('ligne')}` : '', cols ? `${cols} ${cols > 1 ? t('colonnes') : t('colonne')}` : '']
    .filter(Boolean)
    .join(', ');

/** Bouton œil : masquer / réafficher une ligne ou une colonne (les données restent) */
const eyeBtn = (hidden, onToggle) =>
  h(
    'button',
    {
      type: 'button',
      class: 'mini dg-eye' + (hidden ? ' on' : ''),
      title: hidden ? t('Réafficher') : t('Masquer'),
      'aria-label': hidden ? t('Réafficher') : t('Masquer'),
      'aria-pressed': String(hidden),
      onclick: onToggle,
    },
    ico(hidden ? 'eye-off' : 'eye'),
  );

/* ---------- Interface ---------- */
/* ---------- Glisser-déposer d'une ligne ou d'une colonne de la grille (poignée) ----------
   Même geste que partout (editor/dnd.js) : au-delà de 5 px, la ligne (ou colonne) prise suit le pointeur avec une ombre, les autres
   glissent en direct pour lui faire place (animation), sa place d'arrivée est en pointillés ; relâcher valide, Échap annule ;
   un clic simple n'est jamais un glissement. `items[i]` = éléments de la ligne (ou colonne) i. */
function trackDrag(e, { axis, from, items, onDrop }) {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  const y = axis === 'y',
    rects = items.map((els) => els[0].getBoundingClientRect()),
    pos = (i) => (y ? rects[i].top : rects[i].left),
    size = (i) => (y ? rects[i].height : rects[i].width),
    mid = (i) => pos(i) + size(i) / 2,
    p0 = y ? e.clientY : e.clientX,
    x0 = e.clientX,
    y0 = e.clientY;
  let active = false,
    to = from,
    ghost = null;
  const all = items.flat();
  const activate = () => {
    active = true;
    document.body.classList.add('dragging');
    /* l'objet pris : copie des cellules, à leur taille, dans un tableau flottant */
    const r = rects[from],
      grid = h('div', {
        class: 'dg-ghost-grid',
        style: {
          /* ligne : une piste par cellule, à sa largeur ; colonne : une piste par cellule, à sa hauteur */
          [y ? 'gridTemplateColumns' : 'gridTemplateRows']: (y ? [...items[from][0].children] : items[from])
            .map((el) => (y ? el.getBoundingClientRect().width : el.getBoundingClientRect().height) + 'px')
            .join(' '),
        },
      });
    if (y)
      items[from][0].querySelectorAll(':scope > td, :scope > th').forEach((c) => {
        const cl = c.cloneNode(true);
        c.querySelectorAll('input, textarea').forEach((inp, k) => {
          const q = cl.querySelectorAll('input, textarea')[k];
          if (q) q.setAttribute('value', inp.value);
        });
        grid.append(h('div', { class: 'dg-ghost-cell' }, ...cl.childNodes));
      });
    else
      items[from].forEach((c) => {
        const cl = c.cloneNode(true);
        c.querySelectorAll('input, textarea').forEach((inp, k) => {
          const q = cl.querySelectorAll('input, textarea')[k];
          if (q) q.setAttribute('value', inp.value);
        });
        grid.append(h('div', { class: 'dg-ghost-cell' }, ...cl.childNodes));
      });
    ghost = h(
      'div',
      { class: 'drag-obj dg-ghost', style: { width: (y ? r.width : size(from)) + 'px', left: r.left + 'px', top: r.top + 'px' } },
      grid,
    );
    document.body.append(ghost);
    all.forEach((el) => (el.style.transition = 'transform .16s ease'));
    items[from].forEach((el) => el.classList.add('dg-slot'));
  };
  const layout = () => {
    const sz = size(from);
    items.forEach((els, i) => {
      let d = 0;
      if (i === from) {
        for (let k = Math.min(from, to); k <= Math.max(from, to); k++) if (k !== from) d += (to > from ? 1 : -1) * size(k);
      } else if (to > from && i > from && i <= to) d = -sz;
      else if (to < from && i >= to && i < from) d = sz;
      els.forEach((el) => (el.style.transform = d ? `translate${y ? 'Y' : 'X'}(${d}px)` : ''));
    });
  };
  const move = (ev) => {
    if (!active) {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      activate();
    }
    const d = (y ? ev.clientY : ev.clientX) - p0;
    ghost.style.transform = `translate${y ? 'Y' : 'X'}(${d}px)`;
    const c = mid(from) + d;
    let t = from;
    for (let i = 0; i < items.length; i++) {
      if (i < from && c < mid(i)) t = Math.min(t, i);
      if (i > from && c > mid(i)) t = Math.max(t, i);
    }
    if (t !== to) {
      to = t;
      layout();
    }
  };
  const end = (commit) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('keydown', key, true);
    document.body.classList.remove('dragging');
    if (ghost) ghost.remove();
    all.forEach((el) => {
      el.style.transition = '';
      el.style.transform = '';
      el.classList.remove('dg-slot');
    });
    if (active && commit && to !== from) onDrop(to);
  };
  const up = () => end(true),
    cancel = () => end(false),
    key = (ev) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopPropagation();
      end(false);
    };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('keydown', key, true);
}

export function gridEditor(ad, ctx, { downloadName = 'data', locale } = {}) {
  const rebuild = () => ctx.restructure();
  ad.dec = decimalOf(locale);
  /* collage ou import d'un tableau entier : aperçu d'abord, rien ne change avant « Importer » */
  const apply = async (m) => {
    if (!m || !m.length) return;
    const r = await importPreview(m, ad, locale);
    if (!r) return;
    ad.load(r.matrix, r.head, { groups: r.groups || undefined });
    rebuild();
  };

  const file = h('input', {
    type: 'file',
    accept: '.csv,.tsv,.txt,.json,text/csv,application/json',
    hidden: true,
    onchange: async () => {
      const f = file.files[0];
      file.value = '';
      if (!f) return;
      try {
        apply(fileToMatrix(f.name, await f.text()));
      } catch (e) {
        alertBox(t('Fichier illisible.'));
      }
    },
  });
  const ta = h('textarea', {
    placeholder: t('Collez ici un tableau copié depuis Excel, Sheets ou un CSV (la 1re ligne peut contenir les en-têtes)'),
    style: { minHeight: '64px' },
  });
  const drop = h(
    'div',
    { class: 'dg-drop' },
    ico('upload'),
    h('span', { textContent: t('Glissez un fichier CSV, TSV ou JSON ici, ou') }),
    h('button', { type: 'button', textContent: t('importez-le…'), onclick: () => file.click() }),
    file,
  );
  ['dragenter', 'dragover'].forEach((ev) =>
    drop.addEventListener(ev, (e) => {
      e.preventDefault();
      drop.classList.add('on');
    }),
  );
  ['dragleave', 'drop'].forEach((ev) =>
    drop.addEventListener(ev, (e) => {
      e.preventDefault();
      drop.classList.remove('on');
    }),
  );
  drop.addEventListener('drop', async (e) => {
    const f = e.dataTransfer.files[0];
    if (!f) return;
    try {
      apply(fileToMatrix(f.name, await f.text()));
    } catch (x) {
      alertBox(t('Fichier illisible.'));
    }
  });

  const tools = h(
    'div',
    { class: 'row dg-tools' },
    h(
      'button',
      {
        type: 'button',
        class: 'pp-btn',
        onclick: () => {
          const b = new Blob(['﻿' + toCSV(ad.toMatrix())], { type: 'text/csv' }),
            a = h('a', { href: URL.createObjectURL(b), download: downloadName + '.csv' });
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        },
      },
      ico('download'),
      h('span', { textContent: t('Exporter en CSV') }),
    ),
  );
  /* copier tout le tableau (en-têtes compris) */
  tools.append(
    h(
      'button',
      {
        type: 'button',
        class: 'pp-btn',
        onclick: async () => {
          const C = allCols(),
            tsv = [
              C.map((j) => String(ad.cols[j].name || ad.cols[j].label || '')).join('\t'),
              ...allRows().map((i) => C.map((j) => cellText(i, j)).join('\t')),
            ].join('\n');
          try {
            await navigator.clipboard.writeText(tsv);
            ctx.note && ctx.note(t('Tableau copié.'));
          } catch (e) {
            alertBox(t('Copie impossible : utilisez Cmd/Ctrl + C.'));
          }
        },
      },
      ico('clipboard-copy'),
      h('span', { textContent: t('Copier le tableau') }),
    ),
  );

  /* tableau */
  const table = h('table', { class: 'dg' + (ad.cols.some((c) => c.ml || c.rich) ? ' dg-top' : '') }); // cellules sur plusieurs lignes : tout aligné en haut
  /* barre de mise en forme des cellules `rich` : une seule, posée au-dessus de la cellule qui a le focus */
  let richFor = null; // { ed, save }
  const richBar = h('div', { class: 'dg-rbar', role: 'toolbar', 'aria-label': t('Mise en forme'), hidden: true });
  const rb = (label, title, fn, style) =>
    h(
      'button',
      {
        type: 'button',
        class: 'mini',
        title: t(title),
        'aria-label': t(title),
        style,
        onmousedown: (e) => e.preventDefault(), // la sélection reste dans la cellule
        onclick: () => {
          if (!richFor) return;
          richFor.ed.focus();
          fn(richFor.ed);
          richFor.save();
        },
      },
      label,
    );
  richBar.append(
    rb('B', 'Gras', () => document.execCommand('bold'), { fontWeight: 800 }),
    rb('I', 'Italique', () => document.execCommand('italic'), { fontStyle: 'italic' }),
    rb('U', 'Souligné', () => document.execCommand('underline'), { textDecoration: 'underline' }),
    rb(h('span', { textContent: 'AA' }), 'Capitales', (ed) => wrapInline(ed, 'up', '', true)),
    ...(ad.palette || []).map((k) =>
      rb(h('span', { class: 'dg-rsw', style: { background: `var(--c-${k})` } }), `${t('Couleur du texte')} : ${k}`, (ed) =>
        wrapInline(ed, 'c', k),
      ),
    ),
    rb(ico('x'), 'Couleur par défaut', (ed) => wrapInline(ed, 'c', null)),
  );
  const placeRich = () => {
    if (!richFor || !richFor.ed.isConnected) return;
    const r = richFor.ed.getBoundingClientRect();
    richBar.style.left = Math.max(8, r.left) + 'px';
    richBar.style.top = Math.max(8, r.top - (richBar.offsetHeight || 32) - 4) + 'px';
  };
  /* ----- sélection de lignes, de colonnes ou d'un bloc, pour copier (Cmd/Ctrl + C ou « Copier la sélection ») -----
     Clic sur un numéro de ligne / la poignée d'une colonne : la sélectionne ; Maj + clic : étend ; Cmd/Ctrl + clic : ajoute ou retire.
     Maj + clic dans une cellule : bloc entre la cellule qui avait le focus et celle-ci. Copie en texte tabulé (Excel, Sheets) ;
     une sélection de colonnes emporte leurs en-têtes. */
  const allRows = () => [...Array(ad.rows()).keys()],
    allCols = () => ad.cols.map((_, j) => j);
  const sel = { mode: null, rows: new Set(), cols: new Set(), anchor: null }; // mode : 'rows' | 'cols' | 'block' | null
  let lastCell = null; // [i, j] de la dernière cellule qui a eu le focus (ancre du Maj + clic)
  const range = (a, b) => {
    const out = [];
    for (let k = Math.min(a, b); k <= Math.max(a, b); k++) out.push(k);
    return out;
  };
  const selRows = () => (sel.mode === 'cols' ? allRows() : [...sel.rows].sort((a, b) => a - b)),
    selCols = () => (sel.mode === 'rows' ? allCols() : [...sel.cols].sort((a, b) => a - b));
  const hasSel = () => !!sel.mode && selRows().length > 0 && selCols().length > 0;
  function pick(mode, k, e) {
    const set = mode === 'rows' ? sel.rows : sel.cols;
    if (sel.mode !== mode) {
      sel.mode = mode;
      sel.rows.clear();
      sel.cols.clear();
      sel.anchor = null;
    }
    if (e && e.shiftKey && sel.anchor != null) range(sel.anchor, k).forEach((x) => set.add(x));
    else if (e && (e.metaKey || e.ctrlKey)) set.has(k) ? set.delete(k) : set.add(k);
    else {
      set.clear();
      set.add(k);
    }
    if (!(e && e.shiftKey)) sel.anchor = k;
    if (!set.size) sel.mode = null;
    paintSel();
  }
  function clearSel() {
    if (!sel.mode) return;
    sel.mode = null;
    sel.rows.clear();
    sel.cols.clear();
    paintSel();
  }
  const cellText = (i, j) => {
    const c = ad.cols[j],
      v = String(ad.get(i, j) ?? '');
    return (c.rich || c.ml ? stripMk(v) : v).replace(/\r?\n|\u2028/g, ' ').replace(/\t/g, ' ');
  };
  const selTSV = () => {
    const R = selRows(),
      C = selCols(),
      lines = R.map((i) => C.map((j) => cellText(i, j)).join('\t'));
    if (sel.mode === 'cols') lines.unshift(C.map((j) => String(ad.cols[j].name || ad.cols[j].label || '')).join('\t'));
    return lines.join('\n');
  };
  const copyBtn = h(
    'button',
    {
      type: 'button',
      class: 'pp-btn',
      style: { display: 'none' }, // `.pp-btn` est en flex : l'attribut hidden ne suffirait pas
      onclick: async () => {
        if (!hasSel()) return;
        try {
          await navigator.clipboard.writeText(selTSV());
          ctx.note && ctx.note(t('Sélection copiée.'));
        } catch (e) {
          alertBox(t('Copie impossible : utilisez Cmd/Ctrl + C.'));
        }
      },
    },
    ico('copy'),
    h('span'),
  );
  function paintSel() {
    const R = new Set(selRows()),
      C = new Set(selCols()),
      on = hasSel();
    table
      .querySelectorAll('td[data-ri]')
      .forEach((td) => td.classList.toggle('dg-sel', on && R.has(+td.dataset.ri) && C.has(+td.dataset.cj)));
    table.querySelectorAll('[data-selrow]').forEach((b) => b.classList.toggle('on', on && sel.mode !== 'cols' && R.has(+b.dataset.selrow)));
    table.querySelectorAll('[data-selcol]').forEach((b) => b.classList.toggle('on', on && sel.mode !== 'rows' && C.has(+b.dataset.selcol)));
    copyBtn.style.display = on ? '' : 'none';
    if (on) copyBtn.lastChild.textContent = `${t('Copier la sélection')} (${R.size} × ${C.size})`;
  }
  /* rangée de lettres, comme un tableur : A, B, C… (clic ou glisser = colonnes) ; le coin sélectionne tout */
  /* poignées de déplacement : ligne (à côté de son numéro) et colonne de données (à côté de sa lettre) ; flèches du clavier = un rang */
  const rowItems = () => [...table.querySelectorAll(':scope > tbody > tr')].map((tr) => [tr]);
  const colItems = () => {
    const trs = [...table.querySelectorAll(':scope > thead > tr, :scope > tbody > tr')].filter(
      (tr) => ![...tr.children].some((c) => c.colSpan > 1), // bandeau d'en-tête commun : il ne suit pas
    );
    return ad.cols.map((_, j) => trs.map((tr) => tr.children[j + 1]).filter(Boolean));
  };
  const moveTo = (kind, from, to) => {
    if (kind === 'row') ad.moveRow(from, to);
    else ad.moveCol(from, to);
    rebuild();
  };
  const grip = (kind, k) =>
    h(
      'button',
      {
        type: 'button',
        class: 'dg-grip',
        title: t(
          kind === 'row' ? 'Glisser pour déplacer la ligne (flèches : un rang)' : 'Glisser pour déplacer la colonne (flèches : un rang)',
        ),
        'aria-label': t(kind === 'row' ? 'Déplacer la ligne' : 'Déplacer la colonne'),
        onpointerdown: (e) => {
          if (kind === 'row') trackDrag(e, { axis: 'y', from: k, items: rowItems(), onDrop: (to) => moveTo('row', k, to) });
          else {
            const all = colItems(),
              first = ad.cols.findIndex((_, j) => ad.canMoveCol(j)); // la colonne de libellés reste en place
            trackDrag(e, { axis: 'x', from: k - first, items: all.slice(first), onDrop: (to) => moveTo('col', k, to + first) });
          }
        },
        onkeydown: (e) => {
          const d = kind === 'row' ? { ArrowUp: -1, ArrowDown: 1 }[e.key] : { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!d) return;
          e.preventDefault();
          const to = k + d,
            ok = kind === 'row' ? to >= 0 && to < ad.rows() : to < ad.cols.length && ad.canMoveCol(to);
          if (ok) moveTo(kind, k, to);
        },
      },
      ico(kind === 'row' ? 'grip-vertical' : 'grip-horizontal'),
    );
  const letter = (j) => {
    let x = '';
    for (let n = j + 1; n > 0; n = Math.floor((n - 1) / 26)) x = String.fromCharCode(65 + ((n - 1) % 26)) + x;
    return x;
  };
  const letters = h(
    'tr',
    { class: 'dg-letters' },
    h(
      'th',
      { class: 'dg-n' },
      h('button', {
        type: 'button',
        class: 'dg-selall',
        title: t('Tout sélectionner'),
        'aria-label': t('Tout sélectionner'),
        onclick: () => {
          sel.mode = 'cols';
          sel.rows.clear();
          sel.cols = new Set(allCols());
          sel.anchor = 0;
          paintSel();
          focusGrid();
        },
      }),
    ),
    ...ad.cols.map((c, j) =>
      h(
        'th',
        { class: c.hidden ? 'dg-off' : '' },
        ad.moveCol && ad.canMoveCol(j) ? grip('col', j) : null,
        h('button', {
          type: 'button',
          class: 'dg-selcol',
          dataset: { selcol: j },
          textContent: letter(j),
          title: t('Sélectionner la colonne (glisser : plusieurs ; Maj : étendre ; Cmd/Ctrl : ajouter)'),
          'aria-label': `${t('Sélectionner la colonne')} ${letter(j)}`,
          onclick: (e) => e.detail === 0 && pick('cols', j, e), // clavier (la souris passe par mousedown)
        }),
      ),
    ),
    h('th', { class: 'dg-n' }),
  );
  const head = h(
    'tr',
    {},
    h('th', { class: 'dg-n' }),
    ...ad.cols.map((c, j) => {
      const th = h(
        'th',
        {},
        c.onRename
          ? h(
              'div',
              { class: 'dg-h' },
              c.palOpts
                ? colorSelect({
                    value: c.color,
                    options: c.palOpts,
                    onChange: (v) => {
                      c.onColor(v);
                      ctx.changed();
                    },
                  })
                : null,
              c.onDash
                ? h(
                    'button',
                    {
                      type: 'button',
                      class: 'mini' + (c.dash ? ' on' : ''),
                      title: t('Trait en tirets'),
                      'aria-label': t('Trait en tirets'),
                      'aria-pressed': String(!!c.dash),
                      onclick: (e) => {
                        const on = !c.dash;
                        c.dash = on;
                        c.onDash(on);
                        e.currentTarget.classList.toggle('on', on);
                        e.currentTarget.setAttribute('aria-pressed', String(on));
                        ctx.changed();
                      },
                    },
                    ico('line-dashed'),
                  )
                : null,
              c.onGroup
                ? h('input', {
                    type: 'text',
                    class: 'dg-group',
                    value: c.group,
                    placeholder: t('Groupe'),
                    title: t('Groupe de colonnes : les colonnes voisines de même groupe sont réunies sous un en-tête commun'),
                    oninput: (e) => {
                      c.onGroup(e.target.value);
                      ctx.changed();
                    },
                  })
                : null,
              h('input', {
                type: 'text',
                value: c.name,
                placeholder: `${t('Colonne')} ${j}`,
                oninput: (e) => {
                  c.onRename(e.target.value);
                  ctx.changed();
                },
              }),
              c.onHide
                ? eyeBtn(c.hidden, () => {
                    c.onHide(!c.hidden);
                    rebuild();
                  })
                : null,
              c.onDelete
                ? h(
                    'button',
                    {
                      type: 'button',
                      class: 'mini danger',
                      title: t('Supprimer'),
                      onclick: () => {
                        c.onDelete();
                        rebuild();
                      },
                    },
                    ico('x'),
                  )
                : null,
            )
          : h('span', { textContent: c.name }),
      );
      if (c.hidden) th.classList.add('dg-off');
      return th;
    }),
    h('th', { class: 'dg-n' }),
  );
  /* bandeau d'en-têtes communs (`band`) : une cellule par suite de colonnes voisines de même bandeau */
  let band = null;
  if (ad.cols.some((c) => c.band)) {
    band = h('tr', { class: 'dg-band' }, h('th', { class: 'dg-n' }));
    for (let j = 0; j < ad.cols.length;) {
      const b = ad.cols[j].band || '';
      let k = j;
      while (k + 1 < ad.cols.length && (ad.cols[k + 1].band || '') === b) k++;
      band.append(h('th', { colSpan: k - j + 1, class: b ? 'dg-band-on' : '', textContent: b }));
      j = k + 1;
    }
    band.append(h('th', { class: 'dg-n' }));
  }
  table.append(h('thead', {}, letters, band, head));
  const body = h('tbody');
  const rawCell = (i, j) => {
    const c = ad.cols[j],
      v = ad.get(i, j);
    const common = { 'data-r': i, 'data-c': j, ...(c.placeholder ? { placeholder: c.placeholder } : {}) };
    if (c.isIcon)
      return h(
        'td',
        {},
        iconSelect({
          value: v || 'none',
          options: c.select,
          text: true,
          root: ad.root,
          icons: ctxIcons(ctx),
          refresh: () => ctx.restructure && ctx.restructure(),
          onChange: (nv) => {
            ad.set(i, j, nv);
            ctx.changed();
          },
        }),
      );
    if (c.isBool) {
      const sw = switchControl(h, `dg-${i}-${j}-${Math.random().toString(36).slice(2, 6)}`, c.name, v === '1', (on) => {
        ad.set(i, j, on ? '1' : '');
        ctx.changed();
      });
      sw.node.title = t(c.name);
      return h('td', { class: 'dg-sw' }, sw.node);
    }
    if (c.isColor)
      return h(
        'td',
        {},
        colorSelect({
          value: v,
          options: c.select,
          text: true,
          onChange: (nv) => {
            ad.set(i, j, nv);
            ctx.changed();
          },
        }),
      );
    if (c.select) {
      const s = h(
        'select',
        {
          ...common,
          onchange: (e) => {
            ad.set(i, j, e.target.value);
            ctx.changed();
          },
        },
        Object.entries(c.select).map(([k, l]) => h('option', { value: k, textContent: l })),
      );
      s.value = v;
      return h('td', {}, s);
    }
    /* colonne `rich` : texte mis en forme, saisi dans la cellule (Entrée = retour à la ligne), stocké en balisage léger (htmlToMk) */
    if (c.rich) {
      const ed = h('div', {
        ...common,
        class: 'dg-rich',
        contentEditable: 'true',
        spellcheck: 'true',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': c.name,
        innerHTML: v ? mkToHtml(v) : '',
      });
      if (c.placeholder) ed.dataset.ph = c.placeholder;
      const save = () => {
        ad.set(i, j, htmlToMk(ed));
        ctx.changed();
        placeRich();
      };
      ed.addEventListener('input', save);
      /* nom d'une ligne (1re colonne) : Tab descend d'un niveau, Maj + Tab remonte, comme dans un champ simple */
      ed.addEventListener('keydown', (e) => {
        if (j !== 0 || !ad.levels || e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
        const l = ad.levels.get(i) + (e.shiftKey ? -1 : 1);
        if (l >= 0 && l <= ad.levels.max(i)) {
          e.preventDefault();
          setLevel(i, l);
        }
      });
      ed.addEventListener('focus', () => {
        richFor = { ed, save };
        richBar.hidden = false;
        placeRich();
        document.addEventListener('scroll', placeRich, true); // la barre suit la cellule quand le panneau défile
      });
      ed.addEventListener('blur', () => {
        if (richFor && richFor.ed === ed) richFor = null;
        richBar.hidden = true;
        document.removeEventListener('scroll', placeRich, true);
      });
      /* collage : un tableau entier passe par l'import, sinon du texte brut (jamais le HTML du presse-papiers) */
      ed.addEventListener('paste', (e) => {
        const txt = (e.clipboardData || window.clipboardData).getData('text/plain');
        e.preventDefault();
        const m = /\t/.test(txt) ? parseMatrix(txt) : null;
        if (m && i === 0 && j === 0) return apply(m);
        document.execCommand('insertText', false, txt);
      });
      return h('td', {}, ed);
    }
    /* colonne `ml` : texte sur plusieurs lignes (Entrée = retour à la ligne), la cellule grandit avec son contenu */
    const mk = c.ml
      ? (p) => {
          const ta = h('textarea', {
            ...p,
            class: 'dg-ml',
            rows: 1,
            value: v,
            title: c.ml === 'soft' ? t('Maj + Entrée : retour à la ligne') : null,
          });
          const fit = () => {
            ta.style.height = 'auto';
            ta.style.height = ta.scrollHeight + 'px';
          };
          ta.addEventListener('input', fit);
          requestAnimationFrame(fit);
          return ta;
        }
      : (p) => h('input', { ...p, type: 'text', inputMode: c.type === 'number' ? 'decimal' : 'text', value: v });
    const inp = mk({
      ...common,
      oninput: (e) => {
        ad.set(i, j, e.target.value);
        ctx.changed();
      },
      onkeydown: (e) => {
        const go = (di, dj) => {
          const n = table.querySelector(`[data-r="${i + di}"][data-c="${j + dj}"]`);
          if (n) {
            e.preventDefault();
            n.focus();
            n.select && n.select();
          }
        };
        if (c.ml === 'soft') {
          /* libellé : Maj + Entrée = retour à la ligne ; Entrée descend comme dans une cellule simple ; flèches dans le texte s'il a plusieurs lignes */
          if (e.key === 'Enter' && e.shiftKey) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            go(1, 0);
            return;
          }
          if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.value.includes('\n')) return;
        } else if (c.ml) return; // cellule multiligne : Entrée et flèches restent dans le texte
        if (j === 0 && ad.levels && e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) {
          /* nom d'une ligne : Tab descend d'un niveau, Maj+Tab remonte (aux bornes 1 et 4, le focus avance) */
          const l = ad.levels.get(i) + (e.shiftKey ? -1 : 1);
          if (l >= 0 && l <= ad.levels.max(i)) {
            e.preventDefault();
            setLevel(i, l);
          }
          return;
        }
        if (e.key === 'Enter' || e.key === 'ArrowDown') go(1, 0);
        else if (e.key === 'ArrowUp') go(-1, 0);
      },
      onpaste: (e) => {
        const txt = (e.clipboardData || window.clipboardData).getData('text/plain');
        if (!/[\t\n]/.test(txt.trim())) return;
        const m = parseMatrix(txt);
        if (!m) return;
        e.preventDefault();
        if (i === 0 && j === 0) {
          apply(m);
          return;
        }
        m.forEach((r, di) => {
          while (ad.rows() <= i + di) ad.addRow();
          r.forEach((val, dj) => {
            if (j + dj < ad.cols.length) ad.set(i + di, j + dj, val);
          });
        });
        rebuild();
      },
    });
    return h('td', {}, inp);
  };
  /* première colonne : niveau de la ligne (boutons de retrait, nom décalé), pour tous les types de dataviz */
  const cell = (i, j) => {
    const td = rawCell(i, j);
    if (j !== 0 || !ad.levels) return td;
    const field = td.querySelector('input, textarea, .dg-rich'); // cellule riche (noms mis en forme) comprise
    const body = field && field.parentNode === td ? field : h('div', { class: 'dg-lvl-body' }, ...td.childNodes);
    const out = h(
        'button',
        {
          type: 'button',
          class: 'mini dg-lvl-btn',
          title: t('Remonter d’un niveau (1 à 4)'),
          'aria-label': t('Remonter d’un niveau'),
          onclick: () => setLevel(i, ad.levels.get(i) - 1),
        },
        ico('indent-decrease'),
      ),
      inBtn = h(
        'button',
        {
          type: 'button',
          class: 'mini dg-lvl-btn',
          title: t('Descendre d’un niveau (1 à 4)'),
          'aria-label': t('Descendre d’un niveau'),
          onclick: () => setLevel(i, ad.levels.get(i) + 1),
        },
        ico('indent-increase'),
      );
    lvlUps[i] = () => {
      const l = ad.levels.get(i);
      if (field) {
        field.style.paddingLeft = 8 + l * 14 + 'px';
        field.dataset.level = l;
        field.title = `${t('Niveau')} ${l + 1}` + (ad.cols[0].ml === 'soft' ? ' · ' + t('Maj + Entrée : retour à la ligne') : '');
      } else {
        body.style.paddingLeft = l * 14 + 'px';
        body.title = `${t('Niveau')} ${l + 1}`;
      }
      out.disabled = l <= 0;
      inBtn.disabled = l >= ad.levels.max(i);
    };
    lvlUps[i]();
    td.replaceChildren(h('div', { class: 'dg-lvl' }, out, inBtn, body));
    return td;
  };
  /* niveau d'une ligne changé sur place (sans reconstruire le tableau : le focus reste) ; les lignes suivantes revoient leur maximum */
  const lvlUps = [];
  const setLevel = (i, l) => {
    if (l < 0 || l > ad.levels.max(i)) return;
    ad.levels.set(i, l);
    lvlUps.forEach((u) => u && u());
    ctx.changed();
  };
  for (let i = 0; i < ad.rows(); i++) {
    body.append(
      h(
        'tr',
        { class: ad.hide && ad.hide.get(i) ? 'dg-off' : '' },
        h(
          'td',
          { class: 'dg-n' },
          ad.moveRow && ad.rows() > 1 ? grip('row', i) : null,
          h('button', {
            type: 'button',
            class: 'dg-selrow',
            dataset: { selrow: i },
            textContent: String(i + 1),
            title: t('Sélectionner la ligne (glisser : plusieurs ; Maj : étendre ; Cmd/Ctrl : ajouter)'),
            onclick: (e) => e.detail === 0 && pick('rows', i, e), // clavier (la souris passe par mousedown)
          }),
        ),
        ...ad.cols.map((_, j) => {
          const td = cell(i, j);
          if (ad.cols[j].hidden) td.classList.add('dg-off');
          td.dataset.ri = i;
          td.dataset.cj = j;
          return td;
        }),
        h(
          'td',
          { class: 'dg-n dg-acts' },
          ad.hide
            ? eyeBtn(ad.hide.get(i), () => {
                ad.hide.set(i, !ad.hide.get(i));
                rebuild();
              })
            : null,
          ad.rows() > 1
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'mini danger',
                  title: t('Supprimer'),
                  onclick: () => {
                    ad.delRow(i);
                    rebuild();
                  },
                },
                ico('x'),
              )
            : null,
        ),
      ),
    );
  }
  table.append(body);
  const adds = h(
    'div',
    { class: 'row' },
    h(
      'button',
      {
        type: 'button',
        class: 'pp-btn',
        onclick: () => {
          ad.addRow();
          rebuild();
        },
      },
      ico('plus'),
      h('span', { textContent: t('+ Ligne') }),
    ),
    ad.addCol
      ? h(
          'button',
          {
            type: 'button',
            class: 'pp-btn',
            onclick: () => {
              ad.addCol();
              rebuild();
            },
          },
          ico('plus'),
          h('span', { textContent: ad.colLabel }),
        )
      : null,
    ad.transpose
      ? h(
          'button',
          {
            type: 'button',
            class: 'pp-btn',
            title: t('Les lignes deviennent des colonnes et inversement'),
            onclick: async () => {
              const why = ad.transpose.blocked();
              if (why) return alertBox(why);
              if (
                ad.transpose.lossy() &&
                !(await confirmBox(t('Inverser fait perdre les niveaux, types de ligne et groupes de colonnes. Continuer ?'), {
                  ok: t('Inverser'),
                }))
              )
                return;
              ad.transpose.run();
              rebuild();
            },
          },
          ico('arrows-exchange'),
          h('span', { textContent: t('Inverser lignes et colonnes') }),
        )
      : null,
    ad.hide && (ad.hide.count().rows || ad.hide.count().cols)
      ? h(
          'button',
          {
            type: 'button',
            class: 'pp-btn',
            onclick: () => {
              ad.hide.showAll();
              rebuild();
            },
          },
          ico('eye'),
          h('span', { textContent: `${t('Tout réafficher')} (${hiddenText(ad.hide.count())})` }),
        )
      : null,
  );

  const pasteBtn = h('button', {
    type: 'button',
    class: 'pp-btn',
    textContent: t('Remplacer les données'),
    onclick: () => {
      const m = parseMatrix(ta.value);
      if (m) apply(m);
    },
  });
  /* Sélection à la souris, comme un tableur :
     - glisser d'une cellule à une autre = bloc (le champ quitte l'édition dès qu'on sort de la cellule de départ) ;
       un clic simple reste une saisie dans la cellule et retire la sélection ; Maj + clic = bloc depuis la dernière cellule ;
     - lettre d'une colonne / numéro d'une ligne : clic = la sélectionne, glisser = plusieurs, Maj = étendre, Cmd/Ctrl = ajouter.
     Après une sélection, le tableau prend le focus : Cmd/Ctrl + C copie, Suppr efface les cellules de texte et de nombre. */
  table.tabIndex = -1;
  const focusGrid = () => {
    const a = document.activeElement;
    if (a && a !== table && table.contains(a) && a.blur) a.blur();
    table.focus({ preventScroll: true });
  };
  table.addEventListener('focusin', (e) => {
    const td = e.target.closest && e.target.closest('td[data-ri]');
    if (td) lastCell = [+td.dataset.ri, +td.dataset.cj];
  });
  let drag = null; // { kind: 'cell' | 'rows' | 'cols', i, j, moved }
  const block = (i0, j0, i1, j1) => {
    sel.mode = 'block';
    sel.rows = new Set(range(i0, i1));
    sel.cols = new Set(range(j0, j1));
    paintSel();
  };
  table.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const rb = e.target.closest && e.target.closest('[data-selrow]'),
      cb = e.target.closest && e.target.closest('[data-selcol]');
    if (rb || cb) {
      e.preventDefault();
      const kind = rb ? 'rows' : 'cols',
        k = +(rb ? rb.dataset.selrow : cb.dataset.selcol);
      pick(kind, k, e);
      drag = { kind, k, moved: false, toggle: e.metaKey || e.ctrlKey };
      focusGrid();
      return;
    }
    const td = e.target.closest && e.target.closest('td[data-ri]');
    if (!td) return;
    const i = +td.dataset.ri,
      j = +td.dataset.cj;
    if (e.shiftKey && lastCell) {
      e.preventDefault(); // pas de sélection de texte dans le champ
      block(lastCell[0], lastCell[1], i, j);
      focusGrid();
      return;
    }
    clearSel();
    drag = { kind: 'cell', i, j, moved: false };
  });
  table.addEventListener('mouseover', (e) => {
    if (!drag) return;
    if (drag.kind === 'cell') {
      const td = e.target.closest && e.target.closest('td[data-ri]');
      if (!td) return;
      const i = +td.dataset.ri,
        j = +td.dataset.cj;
      if (!drag.moved && i === drag.i && j === drag.j) return;
      if (!drag.moved) {
        drag.moved = true;
        table.classList.add('dg-dragging');
        focusGrid();
      }
      const ws = window.getSelection && window.getSelection();
      if (ws) ws.removeAllRanges();
      block(drag.i, drag.j, i, j);
      return;
    }
    /* glisser sur les numéros de ligne ou les lettres de colonne */
    const n = e.target.closest && e.target.closest(drag.kind === 'rows' ? '[data-selrow]' : '[data-selcol]');
    if (!n) return;
    const k = +(drag.kind === 'rows' ? n.dataset.selrow : n.dataset.selcol);
    if (k === drag.k && !drag.moved) return;
    drag.moved = true;
    const set = drag.kind === 'rows' ? sel.rows : sel.cols;
    if (!drag.toggle) set.clear();
    range(drag.k, k).forEach((x) => set.add(x));
    sel.mode = drag.kind;
    paintSel();
  });
  const endDrag = () => {
    if (!drag) return;
    drag = null;
    table.classList.remove('dg-dragging');
  };
  document.addEventListener('mouseup', endDrag);
  /* Suppr / Retour arrière sur une sélection (le tableau a le focus) : vide les cellules de texte et de nombre, un pas d'historique */
  table.addEventListener('keydown', (e) => {
    if (e.target !== table || !hasSel() || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
    e.preventDefault();
    let n = 0;
    for (const i of selRows())
      for (const j of selCols()) {
        const c = ad.cols[j];
        if (c.select || c.isColor || c.isBool || c.isIcon || c.rich) continue;
        ad.set(i, j, '');
        n++;
      }
    if (n) rebuild();
  });
  /* Cmd/Ctrl + C : la sélection du tableau, sauf si du texte est choisi dans un champ (copie habituelle) */
  table.addEventListener('copy', (e) => {
    if (!hasSel()) return;
    const a = document.activeElement;
    if (a && /INPUT|TEXTAREA/.test(a.tagName) && a.selectionStart !== a.selectionEnd) return; // texte choisi dans un champ : copie habituelle
    e.preventDefault();
    e.clipboardData.setData('text/plain', selTSV());
  });
  tools.prepend(copyBtn);
  /* cellules sur plusieurs lignes : leur hauteur suit le contenu à la largeur réelle (mesurée trop tôt, la colonne était plus étroite) */
  let lastW = 0;
  new ResizeObserver(() => {
    const w = table.offsetWidth;
    if (!w || w === lastW) return;
    lastW = w;
    table.querySelectorAll('textarea.dg-ml').forEach((ta) => {
      ta.style.height = 'auto';
      ta.style.height = ta.scrollHeight + 'px';
    });
  }).observe(table);
  return h(
    'div',
    { class: 'dg-wrap' },
    drop,
    h('details', {}, h('summary', { textContent: t('Coller un tableau') }), h('div', { class: 'body' }, ta, pasteBtn)),
    h('div', { class: 'dg-scroll' }, table),
    richBar,
    adds,
    tools,
  );
}
