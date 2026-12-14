const { test, expect } = require('@playwright/test');
const { openApp, watchErrors, DOC_KEY } = require('./helpers');

/* Lot 1 de l'audit des options (13 déc. 2026) : textes cliquables partout dans l'aperçu de l'éditeur de dataviz —
   graduations, valeurs (réécrites au clic), noms de colonnes posés dans le graphique, légende du nuage de points,
   textes de la heatmap, total du sunburst. Voir docs/architecture/dataviz.md (« Textes cliquables partout »). */

/** remplace la 1re dataviz du document par `viz`, recharge et ouvre l'éditeur sur l'onglet Visualisation */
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
/** réglages enregistrés de la dataviz (après « Terminé ») */
async function saved(page) {
  await page.locator('.ve-bar button.primary').click();
  return page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
    return d.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz).viz;
  });
}

test('graduations : style commun au clic, sans champ de texte, réserve de l’axe agrandie', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await openWith(page, { kind: 'bars', opts: null });
  const d = await saved(page);
  await openWith(page, { kind: 'bars', opts: { ...d.opts, axisValues: true } }); // valeurs d'axe affichées
  const tick = page.locator('.ve-stage [data-text="opt:ticks"]');
  await expect(tick.first()).toBeVisible();
  const x0 = +(await tick.first().getAttribute('x'));
  await tick.first().click({ force: true });
  await expect(page.locator('.vt-bar')).toBeVisible();
  await expect(page.locator('.vt-bar .vt-scope.on')).toHaveText('All tick labels');
  await expect(page.locator('.vt-edit .vt-in')).toHaveCount(0); // style seulement
  for (let k = 0; k < 4; k++) await page.locator('.vt-bar button[aria-label="Increase size"]').click();
  await page.locator('.vt-bar button[aria-label="Bold"]').click();
  await expect.poll(async () => +(await tick.first().getAttribute('x'))).toBeGreaterThan(x0); // la réserve suit la taille
  await expect(tick.first()).toHaveAttribute('font-weight', '700');
  await page.keyboard.press('Escape');
  const v = await saved(page);
  expect(v.opts.namesOf['opt:ticks'].bold).toBe(true);
  expect(errors).toEqual([]);
});

test('valeurs : réécrites au clic dans la heatmap, les pictogrammes et la treemap ; écarts et notes de la heatmap cliquables', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await openWith(page, { kind: 'heatmap', opts: null });
  await page.locator('.ve-stage [data-text="val:rows.1.v.1"]').first().click({ force: true });
  await expect(page.locator('.vt-bar .vt-scope.on')).toHaveText('All values');
  await page.locator('.vt-edit .vt-in').fill('500');
  await expect(page.locator('.ve-stage svg')).toContainText('500');
  await page.keyboard.press('Escape');
  /* écarts, « référence », note de la légende : cliquables */
  await expect(page.locator('.ve-stage [data-text="opt:deltas"]').first()).toBeAttached();
  await expect(page.locator('.ve-stage [data-text="opt:refText"]').first()).toBeAttached();
  await expect(page.locator('.ve-stage [data-text="opt:legendScale"]').first()).toBeAttached();
  await page.locator('.ve-stage [data-text="opt:legendNoteText"]').first().click({ force: true });
  await page.locator('.vt-edit .vt-in').fill('My note');
  await expect(page.locator('.ve-stage svg')).toContainText('My note');
  await page.keyboard.press('Escape');
  let v = await saved(page);
  expect(v.opts.rows[1].v[1]).toBe(500);
  expect(v.opts.legendNoteText).toBe('My note');

  await openWith(page, { kind: 'pictoBars', opts: null });
  await page.locator('.ve-stage [data-text="val:rows.0.value"]').first().click({ force: true });
  await page.locator('.vt-edit .vt-in').fill('70');
  await page.keyboard.press('Escape');
  v = await saved(page);
  expect(v.opts.rows[0].value).toBe(70);

  await openWith(page, { kind: 'treemap', opts: null });
  const leaf = page.locator('.ve-stage [data-text^="val:rows."]').first();
  const path = (await leaf.getAttribute('data-text')).slice(4).split('.');
  await leaf.click({ force: true });
  await page.locator('.vt-edit .vt-in').fill('321');
  await page.keyboard.press('Escape');
  v = await saved(page);
  expect(v.opts.rows[+path[1]].value).toBe(321);

  expect(errors).toEqual([]);
});

test('libellés qui portent une valeur : champ « Valeur » dans la barre (anneau, gaufre, sunburst) ; total du sunburst stylé seulement', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await openWith(page, { kind: 'donut', opts: null });
  await page.locator('.ve-stage [data-text="segments.0@title"]').first().click({ force: true });
  const val = page.locator('.vt-edit .vt-field', { hasText: 'Value' }).locator('.vt-in');
  await expect(val).toHaveCount(1);
  await val.fill('200');
  await page.keyboard.press('Escape');
  let v = await saved(page);
  expect(v.opts.segments[0].value).toBe(200);

  await openWith(page, { kind: 'waffle', opts: null });
  v = await saved(page);
  await openWith(page, { kind: 'waffle', opts: { ...v.opts, legend: true } });
  await page.locator('.ve-stage [data-text="rows.0"]').first().click({ force: true });
  await page.locator('.vt-edit .vt-field', { hasText: 'Value' }).locator('.vt-in').fill('20');
  await page.keyboard.press('Escape');
  v = await saved(page);
  expect(v.opts.rows[0].value).toBe(20);

  /* sunburst : feuille portée par une seule ligne (valeur), total du centre stylé seulement */
  await openWith(page, { kind: 'sunburst', opts: null });
  await page.locator('.ve-stage [data-text="node:Europe / France"]').first().click({ force: true });
  await page.locator('.vt-edit .vt-field', { hasText: 'Value' }).locator('.vt-in').fill('99');
  await page.keyboard.press('Escape');
  await page.locator('.ve-stage [data-text="opt:total"]').click({ force: true });
  await expect(page.locator('.vt-edit .vt-in')).toHaveCount(0);
  await page.locator('.vt-bar button[aria-label="Italic"]').click();
  await page.keyboard.press('Escape');
  v = await saved(page);
  expect(v.opts.rows.find((r) => r.l2 === 'France').value).toBe(99);
  expect(v.opts.namesOf['opt:total'].italic).toBe(true);
  expect(errors).toEqual([]);
});

test('noms des colonnes posés dans le graphique et légende du nuage de points : réécrits au clic', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  /* courbes, noms au bout */
  await openWith(page, { kind: 'line', opts: null });
  let v = await saved(page);
  await openWith(page, { kind: 'line', opts: { ...v.opts, legendPos: 'end' } });
  await page.locator('.ve-stage [data-text="series.0@leg"]').first().click({ force: true });
  await page.locator('.vt-edit .vt-in').fill('Renamed');
  await page.locator('.vt-bar button[aria-label="Italic"]').click();
  await expect(page.locator('.ve-stage [data-text="series.0@leg"]').first()).toHaveAttribute('font-style', 'italic');
  await page.keyboard.press('Escape');
  v = await saved(page);
  expect(v.opts.series[0].name).toBe('Renamed');

  /* nuage de points : nom du groupe en légende, renommé dans toutes ses lignes */
  await openWith(page, { kind: 'scatter', opts: null });
  await page.locator('.ve-stage [data-text="node:Europe"]').first().click({ force: true });
  const inp = page.locator('.vt-edit .vt-in');
  await inp.fill('EU');
  await inp.press('Enter');
  await expect(page.locator('.ve-stage [data-text="node:EU"]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  v = await saved(page);
  expect(v.opts.rows.some((r) => r.group === 'Europe')).toBe(false);
  expect(v.opts.rows.filter((r) => r.group === 'EU').length).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});
