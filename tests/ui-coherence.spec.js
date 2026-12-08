const { test, expect } = require('@playwright/test');
const { openApp } = require('./helpers');
/* Cohérence de l'interface (1.9.1) : jauges expliquées, panneau de gauche réglable et mémorisé, rouge réservé à l'action. */
test('jauges : infobulle de remplissage ; panneau de gauche réglable et mémorisé ; sélection en neutre', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page, 'default');
  await expect(page.locator('#gauges .gauge').first()).toHaveAttribute('title', /Front fill : \d+ %/);
  await expect(page.locator('#gauges .gauge.over')).toHaveCount(0); // factsheet par défaut : pas de dépassement
  const w0 = (await page.locator('#tree').boundingBox()).width;
  const g = await page.locator('.tree-grip').boundingBox();
  await page.mouse.move(g.x + 3, g.y + 200);
  await page.mouse.down();
  await page.mouse.move(g.x + 83, g.y + 200, { steps: 4 });
  await page.mouse.up();
  const w1 = (await page.locator('#tree').boundingBox()).width;
  expect(Math.round(w1 - w0)).toBe(80);
  expect(await page.evaluate(() => localStorage.getItem('factsheet-creator-tree-w'))).toBe(String(Math.round(w1)));
  await page.reload();
  await page.waitForSelector('#stage .page');
  expect(Math.round((await page.locator('#tree').boundingBox()).width)).toBe(Math.round(w1));
  await page.locator('#tree .tn.sel, #tree .tn').first().click();
  const bc = await page
    .locator('#tree .tn.sel')
    .first()
    .evaluate((n) => getComputedStyle(n).borderTopColor);
  expect(bc).not.toBe('rgb(192, 57, 43)'); // jamais l'accent rouge
  expect(await page.locator('#fsTabs ~ * .fs-name, .app-header .fs-name').count()).toBe(0); // nom retiré de l'en-tête
});
