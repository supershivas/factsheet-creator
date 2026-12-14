const { test, expect } = require('@playwright/test');
const { openApp, watchErrors, DOC_KEY } = require('./helpers');

/* Lot 2 de l'audit des options (14 déc. 2026) : rotation et orientation — angle de départ du sunburst (champ et geste),
   sens de remplissage de la gaufre et de l'enquête, Sankey de haut en bas, libellés inclinés sous l'axe (barres, courbes). */

const bench = async (page) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
};

test('rendu : sunburst tourné, gaufre et enquête dans le sens choisi, Sankey vertical, libellés inclinés', async ({ page }) => {
  await bench(page);
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const draw = (k, x, W = 400) => {
      const host = document.createElement('div');
      host.append(VIZ_TYPES[k].render({ ...VIZ_TYPES[k].defaults(), ...x }, W, { locale: 'en-GB', rc, ui: { sel: -1 } }).node);
      document.body.append(host);
      return host;
    };
    const out = {};
    /* sunburst : le 1er arc ne part plus du même point ; zone de geste `ring` */
    const d0 = draw('sunburst', {}).querySelector('path[data-color]').getAttribute('d'),
      s90 = draw('sunburst', { startAngle: 90 });
    out.sunTurned = s90.querySelector('path[data-color]').getAttribute('d') !== d0;
    out.sunHit = !!s90.querySelector('[data-hit="ring:0"]');
    /* gaufre : cases de la 1re catégorie */
    const first = (host) =>
      [...host.querySelectorAll('rect[data-color="rows.0.color"]')].map((n) => [+n.getAttribute('x'), +n.getAttribute('y')]);
    const wRows = first(draw('waffle', {})),
      wCols = first(draw('waffle', { fill: 'cols' })),
      wUp = first(draw('waffle', { fill: 'colsUp' }));
    out.waffle = {
      rowsTop: Math.min(...wRows.map((p) => p[1])) < 5,
      colsLeft: Math.max(...wCols.map((p) => p[0])) < Math.max(...wRows.map((p) => p[0])),
      upBottom: Math.max(...wUp.map((p) => p[1])) > Math.max(...wCols.map((p) => p[1])) - 1,
      same: wRows.length === wCols.length && wCols.length === wUp.length,
    };
    /* enquête : en bandes, la 1re réponse occupe le haut du nuage */
    const ys = (host, c) => [...host.querySelectorAll(`circle[data-color="${c}"]`)].map((n) => +n.getAttribute('cy'));
    const sv = (x) => {
      const h = draw('survey', x),
        c0 = h.querySelector('circle[data-color]').getAttribute('data-color'),
        all = [...h.querySelectorAll('circle')].map((n) => +n.getAttribute('cy'));
      return { mean: ys(h, c0).reduce((a, b) => a + b, 0) / ys(h, c0).length, mid: (Math.min(...all) + Math.max(...all)) / 2 };
    };
    const bands = sv({ fillOrder: 'bands', perRow: 1 });
    out.surveyBandsTop = bands.mean < bands.mid;
    /* Sankey de haut en bas : nœuds plus larges que hauts, noms cliquables */
    const sk = draw('sankey', { orientation: 'vertical', ratio: '1:1' });
    const rects = [...sk.querySelectorAll('rect[data-color^="ncolor:"]')];
    out.sankeyFlat = rects.every((n) => +n.getAttribute('width') >= +n.getAttribute('height'));
    out.sankeyNames = sk.querySelectorAll('[data-text^="node:"]').length;
    /* barres : libellés tournés, le 1er reste dans la largeur */
    const long = (d) => ({
      ...d,
      labelAngle: '45',
      rows: d.rows.map((r, i) => ({ ...r, label: i ? 'Cohesion policy' : 'Agriculture and fisheries' })),
    });
    for (const k of ['bars', 'line']) {
      const h = draw(k, long(VIZ_TYPES[k].defaults()), 320),
        g = h.querySelector('[data-text="rows.0"]');
      out[k] = {
        rotated: /rotate\(-45\)/.test(g.getAttribute('transform') || ''),
        left: Math.round(g.getBoundingClientRect().left - h.getBoundingClientRect().left),
      };
    }
    return out;
  });
  expect(r.sunTurned).toBe(true);
  expect(r.sunHit).toBe(true);
  expect(r.waffle).toEqual({ rowsTop: true, colsLeft: true, upBottom: true, same: true });
  expect(r.surveyBandsTop).toBe(true);
  expect(r.sankeyFlat).toBe(true);
  expect(r.sankeyNames).toBeGreaterThan(5);
  for (const k of ['bars', 'line']) {
    expect(r[k].rotated).toBe(true);
    expect(r[k].left).toBeGreaterThanOrEqual(-1);
  }
});

test('sunburst : glisser l’aperçu le fait tourner (angle de départ enregistré)', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.evaluate((key) => {
    const doc = JSON.parse(localStorage.getItem(key));
    const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
    col.viz = { kind: 'sunburst', opts: null, head: { title: '', source: '' }, side: { pos: 'none' } };
    localStorage.setItem(key, JSON.stringify(doc));
  }, DOC_KEY);
  await page.reload();
  await page.waitForSelector('#stage .page');
  await page
    .locator('#tree .col-row', { hasText: /Dataviz/ })
    .first()
    .click();
  const open = page.locator('#props button.primary').first();
  if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
  await open.click();
  await page.locator('.ve-tab[data-tab=viz]').click();
  const svg = page.locator('.ve-stage svg').first();
  const b = await svg.boundingBox();
  const cx = b.x + b.width / 2,
    cy = b.y + b.width / 2;
  /* sur l'anneau extérieur, à droite du centre, puis vers le bas : un quart de tour */
  const r = b.width * 0.42;
  await page.mouse.move(cx + r, cy);
  await page.mouse.down();
  for (let k = 1; k <= 10; k++) await page.mouse.move(cx + r * Math.cos((k * Math.PI) / 20), cy + r * Math.sin((k * Math.PI) / 20));
  await page.mouse.up();
  await page.locator('.ve-bar button.primary').click();
  const a = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
    return d.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz).viz.opts.startAngle;
  });
  expect(a).toBeGreaterThan(60);
  expect(a).toBeLessThan(120);
  expect(errors).toEqual([]);
});
