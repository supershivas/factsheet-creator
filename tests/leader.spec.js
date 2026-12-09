const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Traits de repère (viz/leader.js) : dans l'éditeur, le libellé sélectionné montre une poignée sur le coude ; la tirer règle l'angle
   de ce seul trait (clé `leaderAngle` du segment). */
test('anneau : poignée du coude d’un libellé, réglage de ce seul trait', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page, 'default');
  await page
    .locator('#tree .col-row', { hasText: /Dataviz/ })
    .first()
    .click();
  const open = page.locator('#props button.primary').first();
  if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
  await open.click();
  await page.locator('.ve-tab[data-tab=viz]').click();
  await page.locator('.ve-typecard .pp-card-h b').click();
  await page
    .locator('.ve-typeopt', { hasText: /^Donut/ })
    .first()
    .click();
  // la colonne du document est étroite (anneau en mode légende) : aperçu élargi pour avoir les libellés autour
  await page.locator('.ve-wnum').fill('760');
  await page.locator('.ve-wnum').press('Enter');
  const paths = () =>
    page.locator('#ve-stage path[fill="none"][stroke="currentColor"]').evaluateAll((ps) => ps.map((p) => p.getAttribute('d')));
  let handle = null;
  for (let i = 0; i < 6 && !handle; i++) {
    const lab = page.locator(`#ve-stage [data-hit="label:${i}"]`);
    if (!(await lab.count())) continue;
    const bb = await lab.boundingBox();
    await page.mouse.click(bb.x + 8, bb.y + bb.height / 2);
    const hd = page.locator(`#ve-stage [data-hit="leader:${i}"]`),
      an = page.locator(`#ve-stage [data-hit="anchor:${i}"]`);
    if (!(await hd.count()) || !(await an.count())) continue;
    const [a, b] = [await hd.boundingBox(), await an.boundingBox()];
    if (Math.hypot(a.x - b.x, a.y - b.y) > 14) handle = hd; // poignée du coude bien séparée du point d'ancrage
  }
  expect(handle).not.toBeNull();
  if (await page.locator('.vt-bar').isVisible()) await page.keyboard.press('Escape'); // barre de style du libellé cliqué
  const before = await paths();
  const hb = await handle.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(hb.x + hb.width / 2 - 12, hb.y + hb.height / 2, { steps: 6 });
  await page.mouse.up();
  const after = await paths();
  expect(after.length).toBe(before.length);
  expect(after.filter((d, i) => d !== before[i]).length).toBe(1);
  expect(errors).toEqual([]);
});
