/* Champs du panneau — ancien champ tableau d'une dataviz (`t: 'table'` hors de la grille de données) : collage, lignes et colonnes. */
import { ico } from '../render.js';
import { t } from '../i18n.js';

const SERIES_COLORS = ['sky', 'yellow', 'blue', 'slate', 'grey'];

function parseTable(text) {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .filter((l) => l.trim());
  if (!lines.length) return null;
  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  const cells = lines.map((l) => l.split(sep).map((c) => c.trim()));
  const num = (c) => {
    const n = parseFloat(String(c).replace(/\s/g, '').replace(',', '.'));
    return isNaN(n) ? null : n;
  };
  let header = null;
  if (cells[0].slice(1).some((c) => c !== '' && num(c) === null)) header = cells.shift();
  const nser = Math.max(1, ...cells.map((c) => c.length - 1));
  return { header, nser, rows: cells.map((c) => ({ label: c[0] || '', v: Array.from({ length: nser }, (_, j) => num(c[j + 1]) ?? 0) })) };
}

export function tableField(f, obj, ctx, palOpts, h2) {
  const rows = obj[f.k],
    series = obj[f.series];
  const fix = () =>
    rows.forEach((r) => {
      r.v = Array.from({ length: series.length }, (_, j) => +(r.v || [])[j] || 0);
    });
  const box = h2('div', {}, h2('div', { class: 'hint', textContent: f.label }));
  series.forEach((sr, j) => {
    const cs = h2(
      'select',
      {
        onchange: (e) => {
          sr.color = e.target.value;
          ctx.changed();
        },
      },
      Object.entries(palOpts).map(([v, l]) => h2('option', { value: v, textContent: l })),
    );
    cs.value = sr.color;
    box.append(
      h2(
        'div',
        { class: 'row', style: { marginBottom: '6px' } },
        cs,
        h2('input', {
          type: 'text',
          value: sr.name || '',
          placeholder: `${t('Colonne')} ${j + 1}`,
          oninput: (e) => {
            sr.name = e.target.value;
            ctx.changed();
          },
        }),
        series.length > 1
          ? h2(
              'button',
              {
                type: 'button',
                class: 'mini danger',
                title: 'Supprimer',
                onclick: () => {
                  series.splice(j, 1);
                  fix();
                  ctx.restructure();
                },
              },
              ico('x'),
            )
          : null,
      ),
    );
  });
  if (series.length < (f.maxSeries || 4))
    box.append(
      h2('button', {
        type: 'button',
        textContent: '+ Colonne',
        onclick: () => {
          series.push({ name: `${t('Colonne')} ${series.length + 1}`, color: SERIES_COLORS[series.length % SERIES_COLORS.length] });
          fix();
          ctx.restructure();
        },
      }),
    );
  const grid = h2('div', { class: 'tgrid', style: { gridTemplateColumns: `1fr ${series.map(() => '58px').join(' ')} 24px` } });
  grid.append(
    h2('span', { class: 'hint', textContent: 'Libellé' }),
    ...series.map((sr) => h2('span', { class: 'hint', textContent: sr.name || '—' })),
    h2('span'),
  );
  rows.forEach((r, i) => {
    grid.append(
      h2('input', {
        type: 'text',
        value: r.label || '',
        oninput: (e) => {
          r.label = e.target.value;
          ctx.changed();
        },
      }),
      ...series.map((_, j) =>
        h2('input', {
          type: 'text',
          inputMode: 'decimal',
          value: (r.v || [])[j] ?? 0,
          oninput: (e) => {
            const n = parseFloat(String(e.target.value).replace(',', '.'));
            (r.v || (r.v = []))[j] = isNaN(n) ? 0 : n;
            ctx.changed();
          },
        }),
      ),
      rows.length > 1
        ? h2(
            'button',
            {
              type: 'button',
              class: 'mini danger',
              title: 'Supprimer',
              onclick: () => {
                rows.splice(i, 1);
                ctx.restructure();
              },
            },
            ico('x'),
          )
        : h2('span'),
    );
  });
  box.append(
    grid,
    h2('button', {
      type: 'button',
      textContent: '+ Ligne',
      onclick: () => {
        rows.push({ label: '', v: series.map(() => 0) });
        ctx.restructure();
      },
    }),
  );
  const ta = h2('textarea', {
    placeholder:
      'Collez un tableau depuis Excel ou un CSV : libellé ⇥ colonne 1 ⇥ colonne 2…  (la 1re ligne peut contenir les noms de colonnes)',
    style: { minHeight: '56px' },
  });
  box.append(
    h2(
      'details',
      { open: false },
      h2('summary', { textContent: 'Coller un tableau' }),
      h2(
        'div',
        { class: 'body' },
        ta,
        h2('button', {
          type: 'button',
          textContent: 'Remplacer les données',
          onclick: () => {
            const p = parseTable(ta.value);
            if (!p) return;
            const max = f.maxSeries || 4,
              n = Math.min(p.nser, max);
            const ns = Array.from({ length: n }, (_, j) => ({
              name: (p.header && p.header[j + 1]) || (series[j] && series[j].name) || `${t('Colonne')} ${j + 1}`,
              color: (series[j] && series[j].color) || SERIES_COLORS[j % SERIES_COLORS.length],
            }));
            series.splice(0, series.length, ...ns);
            rows.splice(0, rows.length, ...p.rows.map((r) => ({ label: r.label, v: r.v.slice(0, n) })));
            ctx.restructure();
          },
        }),
      ),
    ),
  );
  return box;
}
