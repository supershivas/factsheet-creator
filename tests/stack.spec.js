const { test, expect } = require('@playwright/test');
const { stubExternal, seed, watchErrors } = require('./helpers');

/* Barres empilées (viz/stack.js) : textes qui ne rentrent pas reportés hors de la barre avec un trait, nom sous le segment,
   position posée à la main (`rows[i].lab[j]`), libellés verticaux à droite des colonnes. */
test('barres empilées : textes reportés, noms sous les segments, décalage manuel', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const env = { locale: 'en-GB', ui: { sel: -1, drag: null }, rc };
    const H = VIZ_TYPES.hstack,
      V = VIZ_TYPES.vstack;
    const o = { ...H.defaults(), prefix: '€', suffix: ' bn' };
    const a = H.render(o, 500, env);
    const texts = [...a.node.querySelectorAll('text')].map((n) => n.textContent);
    const tags = [...a.node.querySelectorAll('[data-text]')].map((n) => n.getAttribute('data-text'));
    const lab0 = a.meta.labels[0];
    o.rows[0].lab = { [lab0.j]: { dx: -40, dy: -20 } };
    const b = H.render(o, 500, env);
    const box = (res, k) => {
      const n = res.node.querySelector(`[data-hit="vlab:${k}"]`);
      return { x: +n.getAttribute('x'), y: +n.getAttribute('y') };
    };
    const below = H.render({ ...H.defaults(), valuesOut: 'below' }, 500, env);
    const v = V.render({ ...V.defaults(), rows: [{ label: '2024', v: [52, 27, 13, 5, 3] }] }, 500, env);
    return {
      texts,
      tags,
      n: a.meta.labels.length,
      leaders: a.node.querySelectorAll('path[fill="none"][stroke="currentColor"]').length,
      moved: [box(a, 0), box(b, 0)],
      aboveY: box(a, 0).y,
      belowY: box(below, 0).y,
      vLabels: v.meta.labels.length,
      vRight: v.meta.labels.every((L) => L.E.x > L.P.x),
    };
  });
  expect(r.texts).toContain('€52 bn'); // unités avant et après, écrites telles quelles
  expect(r.n).toBe(2); // 5 % et 3 % ne rentrent pas dans leur segment
  expect(r.leaders).toBe(2);
  expect(r.tags).toContain('series.0@seg'); // nom sous le segment, stylable dans l'aperçu
  expect(r.tags).toContain('rows.0');
  expect(r.moved[1].x - r.moved[0].x).toBeCloseTo(-40, 0);
  expect(r.moved[1].y - r.moved[0].y).toBeCloseTo(-20, 0);
  expect(r.belowY).toBeGreaterThan(r.aboveY);
  expect(r.vLabels).toBeGreaterThan(0);
  expect(r.vRight).toBe(true);
});

test('barres empilées : un libellé reporté se tire dans l’aperçu de l’éditeur', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubExternal(page);
  await seed(page, 'default');
  /* la 1re dataviz du document devient des barres empilées (données par défaut du type : deux textes reportés) */
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  await page.evaluate(() => {
    const { VIZ_TYPES } = window.FSTEST;
    const doc = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
    const walk = (x) => {
      if (!x || typeof x !== 'object') return false;
      if (x.type === 'viz' && x.viz) {
        x.viz = { ...x.viz, kind: 'hstack', opts: VIZ_TYPES.hstack.defaults() };
        return true;
      }
      return Object.values(x).some(walk);
    };
    walk(doc);
    localStorage.setItem('factsheet-creator-v1', JSON.stringify(doc));
  });
  await page.goto('/index.html');
  await page.waitForSelector('#stage .page');
  await page
    .locator('#tree .col-row', { hasText: /Dataviz/ })
    .first()
    .click();
  const open = page.locator('#props button.primary').first();
  if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
  await open.click();
  await page.locator('.ve-tab[data-tab=viz]').click();
  const lab = page.locator('#ve-stage [data-hit="vlab:0"]');
  await expect(lab).toHaveCount(1);
  const b0 = await lab.boundingBox();
  await page.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2);
  await page.mouse.down();
  await page.mouse.move(b0.x + b0.width / 2 - 30, b0.y + b0.height / 2 - 10, { steps: 6 });
  await page.mouse.up();
  const b1 = await page.locator('#ve-stage [data-hit="vlab:0"]').boundingBox();
  expect(b1.x).toBeLessThan(b0.x - 10);
  expect(errors).toEqual([]);
});

test('barres empilées : hauteur fixe tenue (épaisseur des barres, hauteur des colonnes), rangées avec les barres', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const env = { locale: 'en-GB', ui: null, rc };
    const out = {};
    for (const k of ['hstack', 'vstack']) {
      const ty = VIZ_TYPES[k],
        rows = [
          { label: 'A', v: [52, 27, 13, 5, 3] },
          { label: 'B', v: [40, 30, 20, 6, 4] },
        ];
      /* sans valeurs ni noms dans les barres : rien ne sort de la barre quand elle s'amincit, la hauteur peut être tenue exactement */
      const base = { ...ty.defaults(), rows, showValues: false, names: 'legend' };
      const nat = ty.render(base, 450, env).meta.H;
      const fix = (h, x = {}) => +ty.render({ ...base, ...x, hmode: 'fixed', hfixed: h }, 450, env).node.getAttribute('height');
      out[k] = {
        nat: Math.round(nat / 3) * 3,
        big: fix(Math.round(nat / 3) * 3 + 120),
        small: fix(Math.max(60, Math.round(nat / 3) * 3 - 12)),
        natV: Math.round(ty.render({ ...base, showValues: true, names: 'under' }, 450, env).meta.H / 3) * 3,
        withValues: fix(Math.round(ty.render({ ...base, showValues: true, names: 'under' }, 450, env).meta.H / 3) * 3 + 60, {
          showValues: true,
          names: 'under',
        }),
        family: ty.family,
        heights: ty.heights,
      };
    }
    return out;
  });
  for (const k of ['hstack', 'vstack']) {
    expect(r[k].family).toBe('compare'); // avec les autres barres dans le choix du type
    expect(r[k].heights).toContain('fixed');
    expect(r[k].big).toBeCloseTo(r[k].nat + 120, 0);
    expect(r[k].small).toBeCloseTo(Math.max(60, r[k].nat - 12), 0);
    expect(Math.abs(r[k].withValues - (r[k].natV + 60))).toBeLessThan(3); // valeurs et noms : au plus près
  }
});
