const { test, expect } = require('@playwright/test');
const { openApp, watchErrors, DOC_KEY } = require('./helpers');

/* Lot 4 de l'audit des options (14 déc. 2026) : placement et tri (viz/placement.js) — position horizontale des formes plus étroites
   que la dataviz (`ringX`), « Plus grand en premier », ordre des parts des types hiérarchiques (`hierOrder`), étiquettes déplacées
   à la main reliées à leur point (nuage de points, noms au bout des courbes). */

const bench = async (page) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  /* polices du document : les largeurs mesurées (canvas) sont celles du rendu */
  await page.addStyleTag({ url: '/css/fonts.css' });
  await page.addStyleTag({ content: 'body { font-family: "Source Sans 3"; }' });
  await page.evaluate(async () => {
    await Promise.all(
      ['400 16px "Source Sans 3"', '600 16px "Source Sans 3"', '700 16px "Source Sans 3"'].map((f) => document.fonts.load(f)),
    );
  });
};

test('rendu : position horizontale, ordre des parts, tri, étiquettes déplacées', async ({ page }) => {
  await bench(page);
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderViz, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const W = 480;
    const draw = (kind, x) => {
      const host = document.createElement('div');
      host.append(renderViz({ kind, opts: { ...VIZ_TYPES[kind].defaults(), ...x } }, W, { locale: 'en-GB', rc }));
      document.body.append(host);
      return host;
    };
    const span = (host, sel) => {
      const S = host.querySelector('svg').getBoundingClientRect(),
        B = [...host.querySelectorAll(sel)].map((n) => n.getBoundingClientRect());
      const out = { l: Math.min(...B.map((b) => b.left)) - S.left, r: S.right - Math.max(...B.map((b) => b.right)) };
      host.remove();
      return out;
    };
    const out = {};
    /* sunburst : centre du dessin (les branches sans 3e niveau laissent des trous au bord) */
    const cx = (host) => {
      const g = host.querySelector('svg > g[transform]'),
        x = +/translate\(([-\d.]+)/.exec(g.getAttribute('transform'))[1];
      host.remove();
      return x;
    };
    out.sunCx = [-100, 0, 100].map((v) => cx(draw('sunburst', { ratio: '16:9', legend: false, ringX: v })));
    for (const [kind, sel] of [['bubbles', 'circle']]) {
      out[kind] = {
        left: span(draw(kind, { ratio: '16:9', legend: false, ringX: -100 }), sel),
        mid: span(draw(kind, { ratio: '16:9', legend: false }), sel),
        right: span(draw(kind, { ratio: '16:9', legend: false, ringX: 100 }), sel),
      };
    }
    out.pictoH = {
      def: span(draw('pictoH', { ratio: '2:1' }), 'text'),
      mid: span(draw('pictoH', { ratio: '2:1', ringX: 0 }), 'text'),
    };
    /* ordre des parts : légende dans l'ordre des données, sinon par valeur */
    const rows = [
      { l1: 'Small', value: 5 },
      { l1: 'Big', value: 50 },
      { l1: 'Mid', value: 20 },
    ];
    const names = (h) => {
      const t = [...h.querySelectorAll('g.lg text')].map((n) => n.textContent);
      h.remove();
      return t;
    };
    out.order = {
      value: names(draw('treemap', { rows, legend: true })),
      data: names(draw('treemap', { rows, legend: true, hierOrder: 'data' })),
      sun: names(draw('sunburst', { rows, legend: true, hierOrder: 'data' })),
    };
    /* « Plus grand en premier » */
    const sorted = {};
    for (const kind of ['bars', 'hbars', 'hstack', 'pictoV', 'waffle']) {
      const t = VIZ_TYPES[kind],
        o = t.defaults(),
        a = t.actions.find((x) => x.label === 'Plus grand en premier');
      if (kind === 'hstack')
        o.rows = [
          { label: 'a', v: [1, 2] },
          { label: 'b', v: [9, 9] },
          { label: 'c', v: [3, 3] },
        ];
      a.run(o);
      const val = (r) => (Array.isArray(r.v) ? r.v.reduce((x, y) => x + (+y || 0), 0) : +r.value || 0);
      sorted[kind] = o.rows.every((r, i) => !i || val(o.rows[i - 1]) >= val(r));
    }
    out.sorted = sorted;
    /* étiquettes déplacées : un trait les relie à leur point */
    const sc = VIZ_TYPES.scatter.defaults();
    sc.rows[0].lab = { dx: 40, dy: -30 };
    const hs = draw('scatter', { ...sc, showLabels: true });
    out.scatterLeader = hs.querySelectorAll('path.lab-leader').length;
    hs.remove();
    const ln = VIZ_TYPES.line.defaults();
    ln.series[0].lab = { dx: -60, dy: 20 };
    const hl = draw('line', { ...ln, legendPos: 'end' });
    out.lineLeader = hl.querySelectorAll('path.lab-leader').length;
    hl.remove();
    const h0 = draw('scatter', { ...VIZ_TYPES.scatter.defaults(), showLabels: true });
    out.noLeader = h0.querySelectorAll('path.lab-leader').length;
    return out;
  });
  const [l, m, rr] = r.sunCx;
  expect(m).toBe(240);
  expect(l + rr).toBeCloseTo(480, 3);
  expect(l).toBeLessThan(200);
  for (const k of ['bubbles']) {
    expect(r[k].left.l, k + ' à gauche').toBeLessThan(8); // bulles : le cercle englobant n'est pas dessiné
    expect(r[k].right.r, k + ' à droite').toBeLessThan(8);
    expect(Math.abs(r[k].mid.l - r[k].mid.r), k + ' centré').toBeLessThan(3);
    expect(r[k].mid.l, k + ' : de la place de chaque côté').toBeGreaterThan(20);
  }
  expect(r.pictoH.def.l, 'pictogrammes : à gauche d’origine').toBeLessThan(2);
  expect(Math.abs(r.pictoH.mid.l - r.pictoH.mid.r), 'pictogrammes centrés').toBeLessThan(25);
  expect(r.order.value).toEqual(['Big', 'Mid', 'Small']);
  expect(r.order.data).toEqual(['Small', 'Big', 'Mid']);
  expect(r.order.sun).toEqual(['Small', 'Big', 'Mid']);
  expect(r.sorted).toEqual({ bars: true, hbars: true, hstack: true, pictoV: true, waffle: true });
  expect(r.scatterLeader).toBe(1);
  expect(r.lineLeader).toBe(1);
  expect(r.noLeader).toBe(0);
});

/** remplace la 1re dataviz du document par `viz`, recharge et ouvre l'éditeur sur l'onglet Visualisation (comme textclick.spec.js) */
async function openWith(page, viz) {
  await page.evaluate(
    ([key, viz]) => {
      const doc = JSON.parse(localStorage.getItem(key));
      const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
      col.viz = { head: { title: '', source: '' }, side: { pos: 'none' }, ...viz };
      localStorage.setItem(key, JSON.stringify(doc));
    },
    [DOC_KEY, viz],
  );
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
  await page.waitForTimeout(300);
}
async function saved(page) {
  await page.locator('.ve-bar button.primary').click();
  return page.evaluate((key) => {
    const d = JSON.parse(localStorage.getItem(key));
    return d.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz).viz;
  }, DOC_KEY);
}

test('éditeur : tirer le nom d’un point, la poignée du sunburst ; un clic reste un clic', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await openWith(page, { kind: 'scatter', opts: null });
  let v = await saved(page);
  await openWith(page, { kind: 'scatter', opts: { ...v.opts, showLabels: true } });
  const name = page.locator('.ve-stage [data-hit^="lab:"]').first();
  await expect(name).toBeVisible();
  const hit = await name.getAttribute('data-hit');
  let b = await name.boundingBox();
  await page.mouse.move(b.x + 4, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 30, b.y + b.height / 2 + 25, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('.ve-stage path.lab-leader')).toHaveCount(1);
  await expect(page.locator('.vt-bar')).toBeHidden();
  /* clic simple : barre du libellé */
  b = await page.locator(`.ve-stage [data-hit="${hit}"]`).boundingBox();
  await page.mouse.click(b.x + 4, b.y + b.height / 2);
  await expect(page.locator('.vt-bar')).toBeVisible();
  v = await saved(page);
  const lab = v.opts.rows[+hit.split(':')[1]].lab;
  /* vers la droite et le bas (en px du SVG : l'aperçu est zoomé) */
  expect(lab.dx).toBeGreaterThan(5);
  expect(lab.dy).toBeGreaterThan(5);

  /* sunburst en 16:9 : la poignée du centre le pousse à droite */
  await openWith(page, { kind: 'sunburst', opts: null });
  v = await saved(page);
  await openWith(page, { kind: 'sunburst', opts: { ...v.opts, ratio: '16:9' } });
  const grip = page.locator('.ve-stage .move-grip');
  await expect(grip).toHaveCount(1);
  b = await grip.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 2000, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  v = await saved(page);
  expect(v.opts.ringX).toBe(100);
  expect(errors).toEqual([]);
});
