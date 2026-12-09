const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Cartes du panneau de l'éditeur de dataviz : aucun élément ne doit dépasser le bord droit de sa carte, pour aucun type, même quand un
   champ contient un texte très long qui ne peut pas passer à la ligne (police plus large sur une autre machine, libellé traduit). */
test('cartes de l’éditeur de dataviz : rien ne dépasse, quel que soit le type', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page, 'default', { lang: 'fr' });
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
  const faults = [];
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
    const found = await page.evaluate(() => {
      const LONG = 'Texte_très_long_sans_espace_'.repeat(12);
      const out = [];
      for (const card of document.querySelectorAll('.ve-form .pp-card')) {
        // libellé de choix et texte de champ très longs, sans espace
        card.querySelectorAll('.cs-lab, .f > .hint label').forEach((l) => (l.textContent = LONG));
        card.querySelectorAll('.pp-btn span').forEach((l) => (l.textContent = LONG));
        const right = card.getBoundingClientRect().right;
        for (const el of card.querySelectorAll(
          '.pp-body .cs, .pp-body select, .pp-body input, .pp-body textarea, .pp-body button, .pp-body .f',
        )) {
          const r = el.getBoundingClientRect();
          if (r.width && r.right > right + 0.5)
            out.push(
              `${(card.querySelector('.pp-card-h b') || {}).textContent} › ${el.tagName.toLowerCase()}.${el.className} (${Math.round(r.right - right)} px)`,
            );
        }
      }
      return out;
    });
    found.forEach((f) => faults.push(`${type} : ${f}`));
    await page.locator('.ve-tab[data-tab=viz]').click(); // repeint le panneau (textes d'origine)
  }
  expect(faults).toEqual([]);
  expect(errors).toEqual([]);
});
