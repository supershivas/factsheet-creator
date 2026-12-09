const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Chaque carte du panneau de droite a son « ? » (src/help.js, CARD_HELP) : le document sans sélection, chaque élément de l'arbre et
   chaque type de dataviz, dans les deux langues (l'aide est retrouvée par le libellé français, même quand le titre est traduit). */

async function openCards(page) {
  for (let k = 0; k < 30; k++) {
    const c = page.locator('#props .pp-chev[aria-expanded=false]').first();
    if (!(await c.count())) break;
    await c.click({ modifiers: ['Shift'], force: true });
  }
}
const noHelp = (page, scope) =>
  page.evaluate(
    (sel) =>
      [...document.querySelectorAll(sel + ' .pp-card')]
        .filter((c) => !c.querySelector('.pp-card-h .hlp'))
        .map((c) => c.querySelector('.pp-card-h b').textContent),
    scope,
  );

for (const [doc, lang] of [
  ['default', 'en'],
  ['default', 'fr'],
  ['table', 'en'],
]) {
  test(`cartes du panneau : toutes ont leur « ? » (${doc}, ${lang})`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await openApp(page, doc, { lang });
    const missing = [];
    await openCards(page);
    (await noHelp(page, '#props')).forEach((n) => missing.push('document › ' + n));
    const rows = page.locator('#tree .tn, #tree .col-row, #tree [data-path]');
    const n = await rows.count();
    expect(n).toBeGreaterThan(5);
    for (let i = 0; i < n; i++) {
      await rows.nth(i).click({ force: true });
      await openCards(page);
      (await noHelp(page, '#props')).forEach((c) => missing.push(`élément ${i} › ${c}`));
    }
    expect(missing).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('cartes de l’éditeur de dataviz : toutes ont leur « ? », pour chaque type', async ({ page }) => {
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
  const typeHead = page.locator('.ve-typecard .pp-card-h b');
  await typeHead.click();
  const n = await page.locator('.ve-typeopt').count();
  expect(n).toBeGreaterThan(10);
  const missing = [];
  for (let i = 0; i < n; i++) {
    if (!(await page.locator('.ve-typeopt').first().isVisible())) await typeHead.click();
    const opt = page.locator('.ve-typeopt').nth(i);
    const type = (await opt.textContent()).trim();
    await opt.click();
    for (let k = 0; k < 40; k++) {
      const c = page.locator('.ve-form .pp-chev[aria-expanded=false]').first();
      if (!(await c.count())) break;
      await c.click({ modifiers: ['Shift'] });
    }
    (await noHelp(page, '.ve-form')).forEach((c) => missing.push(`${type} › ${c}`));
    await page.locator('.ve-tab[data-tab=viz]').click();
  }
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test('le « ? » d’une carte affiche son texte en anglais', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page, 'default');
  await page.locator('#props .pp-card-h', { hasText: 'Document' }).first().locator('.hlp').hover();
  await expect(page.locator('.hlp-tip')).toContainText('Settings for the whole document');
});
