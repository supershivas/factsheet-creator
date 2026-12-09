/* Grille de données des dataviz — adaptateurs : comment lire et écrire les données d'un type de dataviz.
   « libellé × colonnes » (barres, courbes…) : `tableAdapter` ; « enregistrements » (lignes = objets décrits par le type) : `recordsAdapter`.
   Contrat d'un adaptateur : voir l'en-tête de src/vizdata.js. */
import { t } from '../i18n.js';
import { pictoChoices } from '../viz/picto.js';
import { num } from '../dataparse.js';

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
