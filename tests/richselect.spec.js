const { test, expect } = require('@playwright/test');
const { openApp, watchErrors, DOC_KEY } = require('./helpers');

/* Listes déroulantes à icônes (richSelect) : dès qu'un libellé est long, une seule colonne et aucun texte coupé (14 déc. 2026). */

for (const lang of ['en', 'fr'])
  test(`listes à icônes de l’anneau : une colonne, aucun libellé coupé (${lang})`, async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page, 'default');
    await page.evaluate(
      ([key, lg]) => {
        localStorage.setItem('factsheet-creator-lang', lg);
        const doc = JSON.parse(localStorage.getItem(key));
        const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
        col.viz = { kind: 'donut', opts: null, head: { title: '', source: '' }, side: { pos: 'none' } };
        localStorage.setItem(key, JSON.stringify(doc));
      },
      [DOC_KEY, lang],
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
    await page.locator('.ve-form .pp-q').fill(' '); // recherche vide : toutes les cartes ouvertes
    const btns = page.locator('.ve button.cs.cs-text');
    const n = await btns.count();
    expect(n).toBeGreaterThan(1);
    for (let i = 0; i < n; i++) {
      if (await btns.nth(i).isDisabled()) continue; // champ inactif (dépend d'un autre réglage)
      await btns.nth(i).scrollIntoViewIfNeeded();
      await btns.nth(i).click();
      const r = await page.evaluate(() => {
        const pop = document.querySelector('.cs-pop');
        const spans = [...pop.querySelectorAll('.cs-opt span')];
        const long = spans.some((s) => s.textContent.length > 14);
        return {
          cut: spans.filter((s) => s.scrollWidth > s.clientWidth + 1).map((s) => s.textContent),
          cols: getComputedStyle(pop).gridTemplateColumns.split(' ').length,
          long,
        };
      });
      expect(r.cut).toEqual([]);
      if (r.long) expect(r.cols).toBe(1);
      await page.keyboard.press('Escape');
    }
    expect(errors).toEqual([]);
  });
