const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Carte « Exporter » de chaque élément : PNG transparent, SVG et PDF d'une section, du header et d'une colonne. */
async function exportOf(page, format) {
  const card = page.locator('#props .pp-card', { has: page.locator('.pp-card-h b', { hasText: /^(Exporter|Export)$/ }) });
  if (!(await card.locator('button.primary').isVisible())) await card.locator('.pp-card-h').click();
  await card.locator('.cs').first().click();
  await page.locator('[role=option]').nth(['png-t', 'png', 'jpg', 'svg', 'pdf'].indexOf(format)).click();
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#props button.primary', { hasText: /Télécharger|Download/ }).click(),
  ]);
  const path = test.info().outputPath(dl.suggestedFilename());
  await dl.saveAs(path);
  return { name: dl.suggestedFilename(), bytes: fs.readFileSync(path) };
}

test('export d’un élément : PNG, SVG, PDF', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page
    .locator('#tree .tn', { hasText: /Header/i })
    .first()
    .click();
  const png = await exportOf(page, 'png-t');
  expect(png.name).toMatch(/_header-transparent_\d{6}_\d{4}\.png$/);
  expect([...png.bytes.subarray(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
  const pdf = await exportOf(page, 'pdf');
  expect(pdf.name).toMatch(/_header-x4_\d{6}_\d{4}\.pdf$/);
  expect(pdf.bytes.subarray(0, 5).toString()).toBe('%PDF-');
  expect((pdf.bytes.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length).toBe(1);
  const svg = await exportOf(page, 'svg');
  expect(svg.bytes.toString()).toContain('<svg');
  /* fond perdu : page plus grande que le format fini (TrimBox) */
  await page
    .locator('#props .pp-card', { has: page.locator('.pp-card-h b', { hasText: /^(Exporter|Export)$/ }) })
    .locator('.pp-switch')
    .click();
  const bleed = await exportOf(page, 'pdf');
  expect(bleed.name).toMatch(/_header-bleed-x4_\d{6}_\d{4}\.pdf$/);
  const txt = bleed.bytes.toString('latin1');
  const box = (k) => (txt.match(new RegExp('/' + k + '\\s*\\[([^\\]]+)\\]')) || [])[1].trim().split(/\s+/).map(Number);
  const [, , mw, mh] = box('MediaBox'),
    [tx, ty, tw, th] = box('TrimBox');
  expect(mw).toBeGreaterThan(tw + 8);
  expect(mh).toBeGreaterThan(th + 8);
  expect(tx).toBeGreaterThan(8);
  const bpng = await exportOf(page, 'png');
  expect(bpng.name).toMatch(/_header-bleed_\d{6}_\d{4}\.png$/);
  await page
    .locator('#props .pp-card', { has: page.locator('.pp-card-h b', { hasText: /^(Exporter|Export)$/ }) })
    .locator('.pp-switch')
    .click();
  /* une section et une colonne : PNG non vide */
  await page.locator('#tree .tn[data-path="sec:0"]').first().click();
  const sec = await exportOf(page, 'png');
  expect(sec.name).toMatch(/_section-1_\d{6}_\d{4}\.png$/);
  expect(sec.bytes.length).toBeGreaterThan(5000);
  expect(errors).toEqual([]);
});

/* Export dans un cadre : le choix « Cadre » change le bouton en « Aperçu et téléchargement… », la fenêtre d'aperçu télécharge
   une image aux pixels exacts du cadre, un PDF de la forme du cadre, et dit la taille du plus petit texte. */
test('export d’un élément dans un cadre 16:9', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.locator('#tree .tn[data-path="sec:0"]').first().click();
  const card = page.locator('#props .pp-card', { has: page.locator('.pp-card-h b', { hasText: /^(Exporter|Export)$/ }) });
  if (!(await card.locator('button.primary').isVisible())) await card.locator('.pp-card-h').click();
  const pick = async (n, i) => {
    await card.locator('.cs').nth(n).click();
    await page.locator('[role=option]').nth(i).click();
  };
  const viaDialog = async () => {
    await card.locator('button.primary', { hasText: /Aperçu|Preview/ }).click();
    const dlg = page.locator('dialog.dg-frame');
    await expect(dlg.locator('.fr-warn')).toContainText(/px/);
    const [dl] = await Promise.all([page.waitForEvent('download'), dlg.locator('button.primary').click()]);
    await expect(dlg).toHaveCount(0);
    const path = test.info().outputPath(dl.suggestedFilename());
    await dl.saveAs(path);
    return { name: dl.suggestedFilename(), bytes: fs.readFileSync(path) };
  };
  await pick(0, 0); // PNG transparent
  await pick(1, 1); // 16:9
  const png = await viaDialog();
  expect(png.name).toMatch(/_section-1-16x9-transparent_\d{6}_\d{4}\.png$/);
  expect([png.bytes.readUInt32BE(16), png.bytes.readUInt32BE(20)]).toEqual([1920, 1080]);
  await pick(0, 4); // PDF
  const pdf = await viaDialog();
  expect(pdf.name).toMatch(/_section-1-16x9-x4_\d{6}_\d{4}\.pdf$/);
  const [, , mw, mh] = (pdf.bytes.toString('latin1').match(/\/MediaBox\s*\[([^\]]+)\]/) || [])[1].trim().split(/\s+/).map(Number);
  expect(mw / mh).toBeCloseTo(16 / 9, 2);
  /* retour à la taille actuelle : le bouton télécharge directement */
  await pick(1, 0);
  await expect(card.locator('button.primary')).toHaveText(/Télécharger PDF|Download PDF/);
  expect(errors).toEqual([]);
});

test('export d’une colonne en JSON, puis réouverture : collée à la sélection', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  const card = page.locator('#props .pp-card', { has: page.locator('.pp-card-h b', { hasText: /^(Exporter|Export)$/ }) });
  const formats = async () => {
    if (!(await card.locator('button.primary').isVisible())) await card.locator('.pp-card-h').click();
    await card.locator('.cs').first().click();
  };
  /* pas de JSON pour le header : rien où le recoller */
  await page
    .locator('#tree .tn', { hasText: /Header/i })
    .first()
    .click();
  await formats();
  await expect(page.locator('[role=option]', { hasText: 'JSON' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('#tree .tn[data-path="col:0:0:0"]').first().click();
  await formats();
  await page.locator('[role=option]', { hasText: 'JSON' }).click();
  await expect(card.locator('.cs')).toHaveCount(1); // ni cadre ni résolution
  const [dl] = await Promise.all([page.waitForEvent('download'), card.locator('button.primary').click()]);
  expect(dl.suggestedFilename()).toMatch(/_colonne-1-1-1_\d{6}_\d{4}\.json$/);
  /* chemin sans apostrophe typographique : le dossier du test en a une, et le fichier n'arrivait pas au champ */
  const file = require('path').join(require('os').tmpdir(), `element-${process.pid}.json`);
  await dl.saveAs(file);
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(j.app).toBe('factsheet-creator');
  expect(j.clip).toBe('col');
  /* Fichier › Ouvrir un fichier… : l'élément se colle à la colonne sélectionnée, ici dans une nouvelle sous-section */
  const subs = () => page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')).sections[0].subs.length);
  const before = await subs();
  await page.locator('body > input[type=file][accept=".json,application/json"]').setInputFiles(file);
  await page.locator('dialog.modal[open] input[value="sub"]').check();
  await page.locator('dialog.modal[open] button.primary').click();
  await expect.poll(subs).toBe(before + 1);
  expect(errors).toEqual([]);
});
