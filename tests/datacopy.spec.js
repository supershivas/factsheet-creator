const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Grille de données des dataviz (vizdata.js, gridEditor) : sélection de lignes, de colonnes ou d'un bloc, copiée en texte tabulé */

async function openData(page) {
  await page
    .locator('#tree .col-row', { hasText: /Dataviz/ })
    .first()
    .click();
  const open = page.locator('#props button.primary').first();
  if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
  await open.click();
  await page.locator('.ve-tab[data-tab=data]').click();
}
const copied = (page) => page.evaluate(() => navigator.clipboard.readText());

test('copier des lignes, des colonnes (avec en-têtes), un bloc, tout le tableau', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await openData(page);
  const grid = page.locator('.ve-data table.dg');
  const cell = (i, j) => grid.locator(`td[data-ri="${i}"][data-cj="${j}"]`).locator('input, textarea, .dg-rich').first();
  /* valeur d'une cellule : champ de saisie, ou texte d'une cellule riche (libellés mis en forme, lot 5) */
  const val = (i, j) => cell(i, j).evaluate((n) => ('value' in n && n.tagName !== 'DIV' ? n.value : n.textContent));

  // lignes 1 et 2 (Maj + clic) : toutes les colonnes
  await grid.locator('[data-selrow="0"]').click();
  await grid.locator('[data-selrow="1"]').click({ modifiers: ['Shift'] });
  await expect(grid.locator('td.dg-sel').first()).toBeVisible();
  const copyBtn = page.locator('.dg-tools button', { hasText: 'Copy the selection' });
  await expect(copyBtn).toContainText('(2 ×');
  await copyBtn.click();
  const rows = (await copied(page)).split('\n');
  expect(rows).toHaveLength(2);
  expect(rows[0].split('\t')[0]).toBe(await val(0, 0));

  // colonne 2 (Cmd/Ctrl + C) : en-tête puis valeurs
  await grid.locator('[data-selcol="1"]').click();
  await grid.locator('[data-selcol="1"]').focus();
  await page.keyboard.press('ControlOrMeta+c');
  const col = (await copied(page)).split('\n');
  expect(col[1]).toBe(await val(0, 1));
  expect(col.length).toBe((await grid.locator('tbody tr').count()) + 1);

  // bloc : Maj + clic d'une cellule à l'autre
  await cell(0, 0).click();
  await cell(1, 1).click({ modifiers: ['Shift'] });
  await expect(grid.locator('td.dg-sel')).toHaveCount(4);
  await copyBtn.click();
  expect(await copied(page)).toBe(`${await val(0, 0)}\t${await val(0, 1)}\n${await val(1, 0)}\t${await val(1, 1)}`);

  // glisser d'une cellule à une autre : bloc 3 lignes × 2 colonnes, copié par Cmd/Ctrl + C
  const center = async (loc) => {
    const b = await loc.boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const [ax, ay] = await center(cell(0, 0));
  const [bx, by] = await center(cell(2, 1));
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 4 });
  await page.mouse.move(bx, by, { steps: 4 });
  await page.mouse.up();
  await expect(grid.locator('td.dg-sel')).toHaveCount(6);
  await page.keyboard.press('ControlOrMeta+c');
  expect((await copied(page)).split('\n')).toHaveLength(3);

  // glisser sur les lettres des colonnes : A et B entières
  await expect(grid.locator('[data-selcol="0"]')).toHaveText('A');
  const [cx0, cy0] = await center(grid.locator('[data-selcol="0"]'));
  const [cx1, cy1] = await center(grid.locator('[data-selcol="1"]'));
  await page.mouse.move(cx0, cy0);
  await page.mouse.down();
  await page.mouse.move(cx1, cy1, { steps: 4 });
  await page.mouse.up();
  const rowsN = await grid.locator('tbody tr').count();
  await expect(grid.locator('td.dg-sel')).toHaveCount(rowsN * 2);

  // Suppr vide les cellules de nombre de la sélection (colonne B), annulable
  await grid.locator('[data-selcol="1"]').click();
  await page.keyboard.press('Delete');
  await expect(cell(0, 1)).toHaveValue(/^0?$/); // colonne de nombres : une cellule vidée vaut 0

  // un clic simple retire la sélection
  await cell(0, 0).click();
  await expect(grid.locator('td.dg-sel')).toHaveCount(0);
  await expect(copyBtn).toBeHidden();

  // tout le tableau
  await page.locator('.dg-tools button', { hasText: 'Copy the table' }).click();
  expect((await copied(page)).split('\n').length).toBe((await grid.locator('tbody tr').count()) + 1);
  expect(errors).toEqual([]);
});

/* Poignées de déplacement : la ligne (ou colonne) prise suit le pointeur, les autres glissent en direct, Échap annule, flèches = un rang */
test('grille : déplacer une ligne et une colonne de données à la poignée', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await openData(page);
  const grid = page.locator('.ve-data table.dg');
  const labels = () =>
    grid.locator('tbody td[data-cj="0"]').evaluateAll((ns) =>
      ns.map((n) => {
        const f = n.querySelector('input, textarea');
        return f ? f.value : n.textContent.trim();
      }),
    );
  const before = await labels();
  expect(before.length).toBeGreaterThan(2);
  const grips = grid.locator('tbody .dg-grip');
  // glisser la 1re ligne sous la 3e ; pendant le geste : objet flottant, lignes décalées
  const g0 = await grips.nth(0).boundingBox();
  const rows = await grid.locator('tbody tr').evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().bottom));
  await page.mouse.move(g0.x + g0.width / 2, g0.y + g0.height / 2);
  await page.mouse.down();
  await page.mouse.move(g0.x + g0.width / 2, g0.y + 10, { steps: 3 });
  await page.mouse.move(g0.x + g0.width / 2, rows[2] - 4, { steps: 8 });
  await expect(page.locator('.dg-ghost')).toBeVisible();
  expect(
    await grid
      .locator('tbody tr')
      .nth(1)
      .evaluate((n) => n.style.transform),
  ).toContain('translateY(-');
  await page.mouse.up();
  await expect.poll(labels).toEqual([before[1], before[2], before[0], ...before.slice(3)]);
  await expect(page.locator('.dg-ghost')).toHaveCount(0);
  // Échap annule
  const now = await labels();
  const g1 = await grid.locator('tbody .dg-grip').nth(0).boundingBox();
  await page.mouse.move(g1.x + g1.width / 2, g1.y + g1.height / 2);
  await page.mouse.down();
  await page.mouse.move(g1.x + g1.width / 2, g1.y + 60, { steps: 6 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect(await labels()).toEqual(now);
  await expect(page.locator('.ve')).toHaveCount(1); // l'éditeur reste ouvert
  // clavier : flèche vers le bas = un rang
  await grid.locator('tbody .dg-grip').nth(0).focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(labels).toEqual([now[1], now[0], ...now.slice(2)]);
  // colonne de données : la 2e passe avant la 1re, avec ses valeurs
  const heads = () => grid.locator('thead tr:not(.dg-letters) th input').evaluateAll((ns) => ns.map((n) => n.value));
  const vals = () =>
    grid
      .locator('tbody tr:first-child td[data-cj="1"] input, tbody tr:first-child td[data-cj="2"] input')
      .evaluateAll((ns) => ns.map((n) => n.value));
  const h0 = await heads(),
    v0 = await vals();
  const cg = grid.locator('thead .dg-letters .dg-grip');
  expect(await cg.count()).toBeGreaterThanOrEqual(2);
  const c1 = await cg.nth(1).boundingBox(),
    c0 = await cg.nth(0).boundingBox();
  await page.mouse.move(c1.x + c1.width / 2, c1.y + c1.height / 2);
  await page.mouse.down();
  await page.mouse.move(c1.x - 10, c1.y + c1.height / 2, { steps: 3 });
  await page.mouse.move(c0.x - 30, c0.y + c0.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(heads).toEqual([h0[1], h0[0], ...h0.slice(2)]);
  expect(await vals()).toEqual([v0[1], v0[0]]);
  expect(errors).toEqual([]);
});
