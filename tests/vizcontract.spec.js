const { test, expect } = require('@playwright/test');

/* Contrat commun des dataviz (audit du 29 nov. 2026, lot 0) : pour chaque type,
   - grid      : les données se saisissent dans la grille tableur (`t: 'table'` ou `data`) ;
   - text      : chaque libellé d'élément est cliquable dans l'aperçu (`data-text="<liste>.<i>"`), pas seulement « Tous les libellés » ;
   - color     : au moins une couleur se choisit dans l'aperçu (`data-color`) ;
   - noStyle   : aucun champ de réglage dans la carte Textes (elle ne porte que les textes) : le style se règle dans l'aperçu.
   GAPS liste les manques connus, type par type. Le test exige l'égalité exacte : un manque corrigé doit être retiré de la liste
   (elle se vide lot après lot), un nouveau type ou une régression la fait échouer. */
const GAPS = {
  bars: [],
  hbars: [],
  hstack: [],
  vstack: [],
  line: [],
  heatmap: [],
  donut: [],
  waffle: [],
  pictoH: [],
  pictoV: [],
  pictoBars: [],
  pictoCols: [],
  scatter: [],
  survey: [],
  timeline: [],
  sankey: [],
  sunburst: [],
  bubbles: [],
  treemap: [],
  icons: [],
};

test('contrat des dataviz : grille, libellés et couleurs dans l’aperçu, pas de style dans Textes', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const gaps = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const out = {};
    for (const [kind, ty] of Object.entries(VIZ_TYPES)) {
      const o = { ...ty.defaults(), showLabels: true, legend: true }; // noms et légende affichés (masqués par défaut dans certains types)
      const res = ty.render(o, 400, { locale: 'en-GB', ui: { sel: -1, drag: null }, rc });
      const host = document.createElement('div');
      if (res && res.node) host.append(res.node);
      document.body.append(host);
      const texts = [...host.querySelectorAll('[data-text]')].map((n) => n.getAttribute('data-text'));
      const miss = [];
      if (!(ty.data || (ty.fields || []).some((f) => f.t === 'table'))) miss.push('grid');
      if (!texts.some((p) => /^([\w.]+\.\d+(@\w+)?|node:.+)$/.test(p))) miss.push('text'); // élément, élément@canal ou nœud calculé
      if (!host.querySelector('[data-color]')) miss.push('color');
      if ((ty.fields || []).some((f) => f.g === 'texts')) miss.push('noStyle'); // la carte Textes ne porte que le titre, la source et les textes (`textItems`)
      out[kind] = miss;
      host.remove();
    }
    return out;
  });
  expect(gaps).toEqual(GAPS);
});

/* Lot 1 de l'audit des options (13 déc. 2026) : dans l'éditeur, tout texte dessiné a une prise (`data-text` ou `data-opt`) — libellé,
   valeur, graduation, nom de colonne posé dans le graphique, texte d'un réglage ou texte calculé (style seulement). */
test('contrat des dataviz : aucun texte dessiné sans prise dans l’éditeur', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const orphans = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const ALL = {
      showLabels: true,
      legend: true,
      showValues: true,
      showTotal: true,
      showPercent: true,
      groupLabels: true,
      axisValues: true,
      xTitle: 'X',
      yTitle: 'Y',
      refLine: true,
      refValue: 1,
      refText: 'ref',
    };
    const VARIANTS = [
      ...Object.keys(VIZ_TYPES).map((k) => [k, {}]),
      ['bars', { legendPos: 'inside' }],
      ['hbars', { legendPos: 'inside' }],
      ['hbars', { style: 'panels' }],
      ['bars', { style: 'stacked' }],
      ['bars', { style: 'grouped', valuesIn: true }],
      ['hbars', { style: 'stacked' }],
      ['hbars', { style: 'stacked', labelIn: true }],
      ['line', { legendPos: 'end' }],
      ['donut', { layout: 'legend', segValues: 'value' }],
      ['donut', { layout: 'around', segValues: 'pct' }],
      ['hstack', { names: 'legend' }],
      ['vstack', { names: 'legend' }],
      ['sankey', { orientation: 'vertical' }],
      ['bars', { labelAngle: '45' }],
      ['line', { labelAngle: '90' }],
      ['sunburst', { startAngle: 120 }],
    ];
    const out = {};
    for (const [kind, extra] of VARIANTS) {
      const ty = VIZ_TYPES[kind];
      const res = ty.render({ ...ty.defaults(), ...ALL, ...extra }, 400, { locale: 'en-GB', ui: { sel: -1, drag: null }, rc });
      const host = document.createElement('div');
      if (res && res.node) host.append(res.node);
      document.body.append(host);
      const miss = [...host.querySelectorAll('svg text')]
        .filter((n) => n.textContent.trim() && !n.closest('[data-text]') && !n.closest('[data-opt]'))
        .map((n) => n.textContent.trim());
      if (miss.length) out[`${kind} ${JSON.stringify(extra)}`] = [...new Set(miss)].slice(0, 6);
      host.remove();
    }
    return out;
  });
  expect(orphans).toEqual({});
});

/* Cartes harmonisées (lot 1) : accolade « évolution » des barres horizontales, valeurs dans la légende de la gaufre */
test('barres horizontales : accolade réservée à droite et texte dessiné ; absente en panneaux', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const d = VIZ_TYPES.hbars.defaults(),
      co = { on: true, value: '+64 %', text: 'texte' };
    const texts = (o) =>
      [...VIZ_TYPES.hbars.render(o, 460, { locale: 'fr-FR', rc }).node.querySelectorAll('text')].map((t) => t.textContent);
    const fields = VIZ_TYPES.hbars.fields
      .filter((f) => f.g === 'bracket')
      .map((f) => [f.k, f.when({ ...d, callout: co, style: 'panels' })]);
    return { on: texts({ ...d, callout: co }), off: texts(d), panels: texts({ ...d, style: 'panels', callout: co }), fields };
  });
  expect(r.on).toContain('+64 %');
  expect(r.off).not.toContain('+64 %');
  expect(r.panels).not.toContain('+64 %');
  expect(r.fields).toEqual([
    ['callout.on', false],
    ['callout.calc', false],
    ['callout.value', false],
    ['callout.text', false],
  ]);
});

test('gaufre : valeurs, décimales et unité dans la légende', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const txt = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const o = { ...VIZ_TYPES.waffle.defaults(), legend: true, showValues: true, decimals: 1, suffix: ' %' };
    return VIZ_TYPES.waffle.render(o, 300, { locale: 'fr-FR', rc }).node.textContent;
  });
  // nombre rond : pas de décimales nulles (14,0 → 14)
  expect(txt).toMatch(/14 %/);
  expect(txt).toMatch(/86 %/);
  expect(txt).not.toMatch(/,0 %/);
});

test('valeurs : un nombre rond s’écrit sans décimales, sauf les graduations à pas décimal', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { fmt, tickFmt } = window.FSTEST.vizUtil;
    return [
      fmt(23, 'en-GB', 1),
      fmt(22.96, 'en-GB', 1),
      fmt(23.5, 'fr-FR', 1),
      fmt(23.5, 'en-GB', 2),
      fmt(1200, 'fr-FR', 2),
      tickFmt(1, { step: 0.5 }, 'en-GB', 0),
      tickFmt(20, { step: 10 }, 'en-GB', 1),
    ];
  });
  expect(r).toEqual(['23', '23', '23,5', '23.50', '1\u202f200', '1.0', '20']);
});

/* Comparaisons : décochées pour une nouvelle dataviz ; valeur calculée entre la 1re et la dernière ligne (% ou brut), le texte saisi prime */
test('accolade : décochée par défaut, écart calculé en % ou brut, valeur saisie prioritaire', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc, newViz } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const txt = (kind, o) => VIZ_TYPES[kind].render(o, 460, { locale: 'en-GB', rc }).node.textContent;
    const rows = [
      { label: 'A', v: [50] },
      { label: 'B', v: [60] },
      { label: 'C', v: [75] },
    ];
    const base = (kind, callout) => ({
      ...VIZ_TYPES[kind].defaults(),
      rows,
      series: [{ name: 'S', color: 'blue' }],
      decimals: 0,
      suffix: ' M€',
      callout,
    });
    return {
      offBars: !!(newViz('bars').opts.callout || {}).on,
      offHbars: !!(newViz('hbars').opts.callout || {}).on,
      donutLink: newViz('donut').opts.linkExtra,
      pct: txt('bars', base('bars', { on: true, calc: 'pct', value: '', text: '' })),
      abs: txt('hbars', base('hbars', { on: true, calc: 'abs', value: '', text: '' })),
      manual: txt('bars', base('bars', { on: true, calc: 'pct', value: 'x2', text: '' })),
    };
  });
  expect(r.offBars).toBe(false);
  expect(r.offHbars).toBe(false);
  expect(r.donutLink).toBe(0);
  expect(r.pct).toContain('+50%');
  expect(r.abs).toContain('+25 M€');
  expect(r.manual).toContain('x2');
  expect(r.manual).not.toContain('+50%');
});

/* Lot 5 : texte riche dans les cellules de libellé, retour à la ligne des courbes, données reprises entre gaufre, pictogrammes et anneau */
test('lot 5 : cellules riches, libellés mis en forme dessinés, retours à la ligne des courbes', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc, tableAdapter, recordsAdapter } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz'),
      env = { locale: 'en-GB', rc };
    const richCols = {};
    for (const k of ['bars', 'hbars', 'line']) {
      const f = VIZ_TYPES[k].fields.find((x) => x.t === 'table');
      richCols[k] = tableAdapter(f, VIZ_TYPES[k].defaults(), { blue: 'Blue' }, ['blue'], []).cols[0].rich;
    }
    for (const k of ['pictoH', 'scatter', 'waffle', 'timeline']) {
      const ty = VIZ_TYPES[k];
      richCols[k] = recordsAdapter(ty.data, ty.defaults(), { blue: 'Blue' }, []).cols.filter((c) => c.rich).length;
    }
    const svgOf = (k, o, W = 420) => VIZ_TYPES[k].render(o, W, env).node;
    const bars = svgOf('bars', {
      ...VIZ_TYPES.bars.defaults(),
      rows: [
        { label: '**Big** one', v: [3] },
        { label: 'Two', v: [5] },
      ],
    });
    const waf = svgOf('waffle', {
      ...VIZ_TYPES.waffle.defaults(),
      legend: true,
      rows: [
        { label: '~~Italic~~ part', value: 30, color: 'blue' },
        { label: 'Rest', value: 70, color: 'sky' },
      ],
    });
    const lineO = { ...VIZ_TYPES.line.defaults() };
    lineO.rows = lineO.rows.map((x, i) => ({ ...x, label: i === 0 ? 'First\nline' : x.label }));
    const line = svgOf('line', lineO);
    return {
      richCols,
      barsBold: !!bars.querySelector('tspan[font-weight="700"]') && !bars.textContent.includes('**'),
      wafItalic: !!waf.querySelector('.lg tspan[font-style="italic"]') && !waf.textContent.includes('~~'),
      lineTwo:
        [...line.querySelectorAll('text')].some((t) => t.textContent === 'First') &&
        [...line.querySelectorAll('text')].some((t) => t.textContent === 'line'),
    };
  });
  expect(r.richCols).toEqual({ bars: 'chart', hbars: 'chart', line: 'chart', pictoH: 1, scatter: 1, waffle: 1, timeline: 2 });
  expect(r.barsBold).toBe(true);
  expect(r.wafItalic).toBe(true);
  expect(r.lineTwo).toBe(true);
});

test('lot 5 : gaufre, pictogrammes et anneau reprennent libellés, valeurs et couleurs', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { newViz, switchKind } = window.FSTEST;
    let v = newViz('waffle');
    v.opts.rows = [
      { label: 'Damaged', value: 14, color: 'yellow', mark: 'cross', markColor: 'blue' },
      { label: 'Other', value: 86, color: 'sky', mark: 'none', markColor: 'yellow' },
      { label: 'Third', value: 5, color: '', mark: 'none', markColor: 'yellow' },
    ];
    const seg = (v = switchKind(v, 'donut')).opts.segments,
      donut = JSON.parse(JSON.stringify(seg)); // état juste après le changement de type
    seg[0].title = 'Kept title';
    seg[1].value = 80;
    const picto = (v = switchKind(v, 'pictoH')).opts.rows;
    const back = (v = switchKind(v, 'waffle')).opts.rows;
    const donut2 = (v = switchKind(v, 'donut')).opts.segments;
    return { donut, picto, back, donut2 };
  });
  expect(r.donut.map((s) => [s.text, s.value, s.color])).toEqual([
    ['Damaged', 14, 'yellow'],
    ['Other', 86, 'sky'],
    ['Third', 5, 'sky'],
  ]);
  expect(r.donut.every((s) => !s.title || s.title === 'Kept title')).toBe(true);
  expect(r.picto.map((x) => [x.label, x.value])).toEqual([
    ['Damaged', 14],
    ['Other', 80],
    ['Third', 5],
  ]);
  expect(r.back[0]).toMatchObject({ label: 'Damaged', value: 14, mark: 'cross', markColor: 'blue' }); // repère gardé (passage précédent)
  expect(r.back[1].value).toBe(80);
  expect(r.donut2[0].title).toBe('Kept title'); // titre du segment gardé
});

/* Lot 6 : les textes des réglages dessinés dans le graphique sont cliquables dans l'éditeur (`opt:<clé>`, `side`) */
test('lot 6 : titres d’axes, repère, accolade, centre et titres de l’anneau, chiffre à côté cliquables', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc, newViz } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz'),
      env = { locale: 'en-GB', rc, ui: { sel: -1, drag: null } };
    const tags = (kind, o) =>
      [...VIZ_TYPES[kind].render(o, 460, env).node.querySelectorAll('[data-text^="opt:"]')].map((n) => n.getAttribute('data-text'));
    const bars = tags('bars', {
      ...VIZ_TYPES.bars.defaults(),
      xTitle: 'X',
      yTitle: 'Y',
      refLine: true,
      refValue: 30,
      refText: 'Goal',
      callout: { on: true, calc: 'pct', value: '', text: 'since' },
    });
    const hb = tags('hbars', { ...VIZ_TYPES.hbars.defaults(), refLine: true, refValue: 30, refText: 'Goal' });
    const sc = tags('scatter', { ...VIZ_TYPES.scatter.defaults(), refLineX: true, refX: 10, refTextX: 'X ref' });
    const donut = tags('donut', VIZ_TYPES.donut.defaults());
    const cmp = tags('donut', { ...VIZ_TYPES.donut.defaults(), compare: true, cmpTitle1: '2024', cmpTitle2: '2025' });
    const plain = [
      ...VIZ_TYPES.bars
        .render({ ...VIZ_TYPES.bars.defaults(), xTitle: 'X' }, 460, { locale: 'en-GB', rc })
        .node.querySelectorAll('[data-text]'),
    ].length;
    return { bars, hb, sc, donut, cmp, plain };
  });
  expect(r.bars).toEqual(expect.arrayContaining(['opt:xTitle', 'opt:yTitle', 'opt:refText', 'opt:callout.value', 'opt:callout.text']));
  expect(r.hb).toContain('opt:refText');
  expect(r.sc).toEqual(expect.arrayContaining(['opt:xTitle', 'opt:yTitle', 'opt:refTextX']));
  expect(r.donut).toContain('opt:totalTpl');
  expect(r.cmp).toEqual(expect.arrayContaining(['opt:cmpTitle1', 'opt:cmpTitle2']));
  expect(r.plain).toBe(0); // hors éditeur : aucun repère
});

test('liste d’icônes : éléments dans la grille (icône, texte, couleur), couleur de l’icône dessinée', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc, recordsAdapter } = window.FSTEST;
    const ty = VIZ_TYPES.icons,
      o = ty.defaults();
    o.items[1].color = 'yellow';
    const ad = recordsAdapter(ty.data, o, { blue: 'Blue', yellow: 'Yellow' }, []);
    const node = ty.render(o, 300, { locale: 'en-GB', rc: renderCtx(defaultDoc()).forType('viz'), ui: { sel: -1 } }).node;
    return {
      cols: ad.cols.map((c) => [c.isIcon, !!c.rich, c.isColor]),
      color: node.querySelectorAll('svg.vi-ic')[1].style.color,
      paths: [...node.querySelectorAll('[data-color]')].map((n) => n.getAttribute('data-color')),
      list: (ty.fields || []).some((f) => f.t === 'list'),
    };
  });
  expect(r.cols).toEqual([
    [true, false, false],
    [false, true, false],
    [false, false, true],
  ]);
  expect(r.color).toBe('var(--c-yellow)');
  expect(r.paths).toEqual(['items.0.color', 'items.1.color', 'items.2.color']);
  expect(r.list).toBe(false);
});

/* Point 1 (décembre) : style des textes de réglage (`namesOf['opt:<clé>']`, applyOptStyle), gardé hors de l'éditeur (export) */
test('textes de réglage : style appliqué au rendu, aussi hors de l’éditeur', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { renderCtx, defaultDoc, newViz } = window.FSTEST;
    const v = newViz('bars');
    Object.assign(v.opts, {
      xTitle: 'Years',
      namesOf: { 'opt:xTitle': { italic: true, size: 12, color: 'yellow', bold: false } },
    });
    v.side = { pos: 'right', value: '42 %', text: 'share', share: 60, align: 'top', scale: '1' };
    v.opts.namesOf.side = { color: 'sky', italic: true };
    const host = document.createElement('div');
    document.body.append(host);
    const node = window.FSTEST.renderViz(v, 460, { locale: 'en-GB', rc: renderCtx(defaultDoc()).forType('viz') });
    host.append(node);
    const x = node.querySelector('[data-opt="xTitle"]'),
      side = node.querySelector('[data-opt="side"]');
    return {
      x: x && [x.getAttribute('font-style'), x.getAttribute('font-size'), x.getAttribute('fill'), x.getAttribute('font-weight')],
      side: side && [side.style.color, side.style.fontStyle],
      ui: node.querySelectorAll('[data-text]').length,
    };
  });
  expect(r.x).toEqual(['italic', '16', 'var(--c-yellow)', '400']);
  expect(r.side).toEqual(['var(--c-sky)', 'italic']);
  expect(r.ui).toBe(0);
});

/* Point 2 (décembre) : heatmap — mise en forme des lignes au clic sur le nom (row.st), anciens row.fmt convertis, noms en texte riche */
test('heatmap : ancienne mise en forme de ligne convertie, noms mis en forme, valeurs à la taille du nom', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc, newCol, migrate } = window.FSTEST;
    const d = defaultDoc(),
      o = VIZ_TYPES.heatmap.defaults();
    o.rows[0].fmt = { bold: true, size: 'large' };
    o.rows[1].fmt = { bold: false, align: 'right' };
    d.sections[0].subs[1].cols[0] = {
      ...newCol('viz'),
      viz: { kind: 'heatmap', opts: o, head: { title: '', source: '' }, side: { pos: 'none' } },
    };
    const rows = migrate(JSON.parse(JSON.stringify(d))).sections[0].subs[1].cols[0].viz.opts.rows;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const o2 = VIZ_TYPES.heatmap.defaults();
    o2.rows[0].label = '**Bold** part';
    o2.rows[1].st = { size: 12 };
    const node = VIZ_TYPES.heatmap.render(o2, 520, { locale: 'en-GB', rc }).node;
    return {
      r0: [rows[0].fmt, rows[0].st],
      r1: [rows[1].fmt, rows[1].st],
      rich: !!node.querySelector('tspan[font-weight="700"]') && !node.textContent.includes('**'),
      bigName: +[...node.querySelectorAll('.hm-name')].find((n) => n.textContent === o2.rows[1].label).getAttribute('font-size'),
    };
  });
  expect(r.r0).toEqual([undefined, { bold: true, size: 9.5 }]);
  expect(r.r1).toEqual([{ align: 'right' }, { bold: false }]);
  expect(r.rich).toBe(true);
  expect(r.bigName).toBe(16); // 12 pt
});

test('anneau : décalage vertical (ringY) par rapport aux textes, textes descendus si l’anneau monterait trop haut', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const D = VIZ_TYPES.donut;
    const go = (extra) => {
      const out = D.render({ ...D.defaults(), layout: 'around', ...extra }, 700, { locale: 'en-GB', rc });
      return { cy: out.meta.cy, top: Math.min(...out.meta.items.map((i) => i.top)) };
    };
    return { base: go({}), down: go({ ringY: 80 }), up: go({ ringY: -80 }) };
  });
  expect(r.down.cy).toBeCloseTo(r.base.cy + 80, 1);
  expect(r.down.top).toBeCloseTo(r.base.top, 1); // les textes ne bougent pas
  // l'anneau est déjà en haut : il ne peut pas monter, ce sont les textes qui descendent
  expect(r.up.cy).toBeCloseTo(r.base.cy, 1);
  expect(r.up.top).toBeGreaterThan(r.base.top + 60);
});

test('unité avant la valeur (prefix) : écrite telle quelle dans chaque type qui a le champ', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const out = {};
    for (const [k, ty] of Object.entries(VIZ_TYPES)) {
      if (!(ty.fields || []).some((f) => f.k === 'prefix')) continue;
      const o = { ...ty.defaults(), prefix: '¤P', suffix: ' bn', showValues: true, legend: true, showTotal: true, axisValues: true };
      const txt = ty.render(o, 500, { locale: 'en-GB', rc }).node.textContent;
      out[k] = /¤P[−+-]?\d[\d.,  ]* bn/.test(txt);
    }
    return out;
  });
  expect(Object.keys(r).length).toBeGreaterThanOrEqual(11);
  expect(Object.entries(r).filter(([, ok]) => !ok)).toEqual([]);
});

test('traits de repère de l’anneau : 4 formes, bout du trait, réglage par libellé (poignée)', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const D = VIZ_TYPES.donut;
    const draw = (extra, segExtra) => {
      const o = { ...D.defaults(), layout: 'around', ...extra };
      if (segExtra) o.segments = o.segments.map((g, i) => (i === 1 ? { ...g, ...segExtra } : g));
      const node = D.render(o, 700, { locale: 'en-GB', rc }).node;
      return {
        d: [...node.querySelectorAll('path[fill="none"][stroke="currentColor"]')].map((p) => p.getAttribute('d')),
        filled: node.querySelectorAll('path[fill="currentColor"]').length,
        dots: node.querySelectorAll('circle[fill="currentColor"]').length,
      };
    };
    return {
      elbow: draw({}),
      straight: draw({ leaderShape: 'straight' }),
      curve: draw({ leaderShape: 'curve' }),
      square: draw({ leaderShape: 'square' }),
      arrow: draw({ leaderEnd: 'arrow' }),
      dot: draw({ leaderEnd: 'dot' }),
      perLabel: draw({}, { leaderAngle: 20 }),
    };
  });
  const n = r.elbow.d.length;
  expect(n).toBeGreaterThan(2);
  expect(r.curve.d.every((d) => /C/.test(d))).toBe(true);
  expect(r.straight.d.join()).not.toEqual(r.elbow.d.join());
  expect(r.square.d.join()).not.toEqual(r.elbow.d.join());
  expect(r.elbow.filled).toBe(0); // pas de flèche par défaut
  expect(r.arrow.filled).toBe(n);
  expect(r.dot.dots).toBe(n);
  // réglage d'un seul libellé : un seul trait change
  expect(r.perLabel.d.filter((d, i) => d !== r.elbow.d[i]).length).toBe(1);
});
