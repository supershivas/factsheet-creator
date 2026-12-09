const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Grilles des dataviz réglées pour tout un document (options générales) ou tout un projet dataviz (accueil du projet) : un choix
   s'écrit tout de suite dans chaque dataviz à grille (vizgrid.js), annulable, et sert aux nouvelles dataviz. */

const docOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')));
const vizs = (doc) => doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols.filter((c) => c.type === 'viz').map((c) => c.viz)));
const gridCard = async (page) => {
  await page.keyboard.press('Escape'); // rien de sélectionné : propriétés du document
  const h = page.locator('#props .pp-card-h', { hasText: 'Dataviz grids' }).locator('b');
  await h.click();
  return page.locator('#props');
};

test('factsheet : grilles de toutes les dataviz depuis les options du document, annulables', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  const card = await gridCard(page);
  // la fiche d'exemple a ses grilles masquées : on les affiche partout
  await card.locator('select[data-grid=grid]').selectOption('true');
  await expect.poll(async () => vizs(await docOf(page)).some((v) => v.opts.grid === true)).toBe(true);
  await card.locator('select[data-grid=gridStyle]').selectOption('dashed');
  await expect
    .poll(async () =>
      vizs(await docOf(page))
        .filter((v) => v.opts.grid !== undefined)
        .map((v) => v.opts.gridStyle),
    )
    .toEqual(expect.arrayContaining(['dashed']));
  const d1 = await docOf(page);
  expect(vizs(d1).every((v) => v.opts.grid === undefined || v.opts.gridStyle === 'dashed')).toBe(true);
  expect(d1.vizGrid).toEqual({ grid: true, gridStyle: 'dashed' });
  await expect(page.locator('#stage .page:not(.ovf-clone) svg line[stroke-dasharray="4 3"]').first()).toBeAttached();
  // grille masquée partout
  await card.locator('select[data-grid=grid]').selectOption('false');
  await expect.poll(async () => vizs(await docOf(page)).some((v) => v.opts.grid === true)).toBe(false);
  await expect(page.locator('#stage .page:not(.ovf-clone) svg line[stroke-dasharray="4 3"]')).toHaveCount(0);
  // annuler : la grille revient
  await page.keyboard.press('Control+z');
  await expect(page.locator('#stage .page:not(.ovf-clone) svg line[stroke-dasharray="4 3"]').first()).toBeAttached();
  expect(errors).toEqual([]);
});

test('projet dataviz : catégorie Grilles, appliquée aux dataviz du projet et aux nouvelles', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.locator('.menu-btn', { hasText: 'File' }).click();
  await page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'New dataviz project…' }).click();
  await page.locator('.vtp-opt[data-kind="bars"]').click();
  await page.locator('.ve-side').getByRole('button', { name: 'Project home' }).click();
  const home = page.locator('.vp-home');
  await home.locator('.vh-cat[data-cat=grid]').click();
  await home.locator('select[data-grid=gridStyle]').selectOption('dotted');
  await expect(home.locator('.vh-pitem svg line[stroke-dasharray="1 3"]').first()).toBeAttached(); // l'aperçu suit
  await expect(home.locator('.vh-cat[data-cat=grid] .vh-mod')).toHaveCount(1);
  // une nouvelle dataviz du projet reprend la grille
  await home.locator('.vh-cat[data-cat=viz]').click();
  await home.locator('.vh-new').click();
  await page.locator('.vtp-opt[data-kind="line"]').click();
  const all = await page.evaluate(
    () =>
      new Promise((res) => {
        const r = indexedDB.open('factsheet-creator');
        r.onsuccess = () => {
          const q = r.result.transaction('vizprojects').objectStore('vizprojects').getAll();
          q.onsuccess = () => res(q.result);
        };
      }),
  );
  await expect
    .poll(async () => {
      const ps = await page.evaluate(
        () =>
          new Promise((res) => {
            const r = indexedDB.open('factsheet-creator');
            r.onsuccess = () => {
              const q = r.result.transaction('vizprojects').objectStore('vizprojects').getAll();
              q.onsuccess = () => res(q.result);
            };
          }),
      );
      return ps[0] && ps[0].items.map((x) => x.viz.opts.gridStyle);
    })
    .toEqual(['dotted', 'dotted']);
  expect(all.length).toBe(1);
  expect(errors).toEqual([]);
});

/* Infobulles de la carte : un « ? » par réglage et un pour la carte, avec une animation miniature et l'état en cours. */
test('factsheet : infobulles animées des grilles des dataviz', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  const card = await gridCard(page);
  await card.locator('.vg-intro .hlp').hover();
  await expect(page.locator('.hlp-tip .gd-all svg')).toHaveCount(2);
  for (const k of ['grid', 'gridStyle', 'gridTone', 'gridCount', 'color']) {
    await card.locator(`[data-grid-row=${k}] .hlp`).hover();
    await expect(page.locator('.hlp-tip .gd-' + k + ' svg')).toHaveCount(1);
    await expect(page.locator('.hlp-tip .gd-st').first()).not.toHaveText('');
  }
  expect(errors).toEqual([]);
});
