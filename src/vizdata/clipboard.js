/* Grille de données des dataviz — presse-papiers et fichiers : collage d'un tableau (Excel, Sheets, CSV), import CSV / TSV / JSON
   avec aperçu avant import, export CSV, copie de tout le tableau. Le texte collé n'est jamais inséré tel quel : tout passe par
   l'aperçu (`importPreview`) puis `ad.load`. */
import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { alertBox } from '../dialogs.js';
import { num, parseMatrix, fileToMatrix, padMatrix, headerRows, autoRoles, readImport, decimalOf } from '../dataparse.js';
import { numberFormat } from '../numfmt.js';

export const toCSV = (m) =>
  m.map((r) => r.map((c) => (/[",;\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(',')).join('\n');

/** La 1re ligne est un en-tête (ancienne règle, gardée pour compatibilité) : voir `headerRows` pour la détection complète */
export const hasHeader = (m, numericCols, dec = '.') =>
  m.length > 1 &&
  (headerRows(padMatrix(m), dec) > 0 || numericCols.some((j) => m[0][j] !== undefined && m[0][j] !== '' && num(m[0][j], dec) === null));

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

/** Outils autour de la grille : zone de dépôt et import de fichier, collage d'un tableau, export CSV, copie de tout le tableau.
    `sel` = sélection de la grille (selection.js), pour copier les cellules telles qu'affichées. */
export function dataTools(ad, ctx, { downloadName, locale, rebuild, sel }) {
  const { allRows, allCols, cellText } = sel;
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
  const pasteBtn = h('button', {
    type: 'button',
    class: 'pp-btn',
    textContent: t('Remplacer les données'),
    onclick: () => {
      const m = parseMatrix(ta.value);
      if (m) apply(m);
    },
  });
  return { apply, drop, ta, pasteBtn, tools };
}
