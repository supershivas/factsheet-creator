const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Éditeur riche du panneau (fields/rich.js, `.re`) : une ligne au départ, puis il grandit avec son texte, sans défiler (15 déc. 2026). */
test('éditeur riche : hauteur à la mesure du texte, sans barre de défilement', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page
    .locator('#tree .col-row', { hasText: /^Lorem ipsum/ })
    .first()
    .click();
  const ed = page.locator('#props .re').first();
  await expect(ed).toBeVisible();
  await ed.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Une ligne');
  const h1 = (await ed.boundingBox()).height;
  expect(h1).toBeLessThan(60);
  for (let i = 0; i < 20; i++) (await page.keyboard.press('Enter'), await page.keyboard.type('Ligne ' + i));
  const box = await ed.evaluate((n) => ({ h: n.getBoundingClientRect().height, sh: n.scrollHeight, ch: n.clientHeight }));
  expect(box.h).toBeGreaterThan(h1 + 300);
  expect(box.sh).toBeLessThanOrEqual(box.ch + 1);
  expect(errors).toEqual([]);
});
