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

test('export d’une colonne en JSON, puis import par le menu, le panneau ou un dépôt sur l’aperçu', async ({ page }) => {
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
  const docOf = () => page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')));
  const ask = page.locator('dialog.modal[open]');
  /* 1. Fichier › Ouvrir un fichier… : collé à la sélection (la colonne), avec la question qui rappelle ce qu'on importe */
  const subs = async () => (await docOf()).sections[0].subs.length;
  const before = await subs();
  let chooser = page.waitForEvent('filechooser');
  await page.locator('#app-header .menu-btn', { hasText: 'File' }).click();
  await page.locator('[role=menuitem]', { hasText: 'Open a file…' }).click();
  await (await chooser).setFiles(file);
  await expect(ask).toContainText('Import Column');
  await expect(ask).toContainText('.json');
  await ask.locator('input[value="sub"]').check();
  await ask.locator('button.primary').click();
  await expect.poll(subs).toBe(before + 1);

  /* 2. bouton « Importer… » du panneau d'une sous-section : la colonne s'ajoute à sa fin */
  await page.locator('#tree .tn[data-path="sub:0:0"]').first().click();
  const cols = async () => (await docOf()).sections[0].subs[0].cols.length;
  const n0 = await cols();
  chooser = page.waitForEvent('filechooser');
  await page.locator('.pr-head button[aria-label="Import an element (.json)…"]').click();
  await (await chooser).setFiles(file);
  await expect(ask.locator('input[value="append"]')).toBeChecked();
  await ask.locator('button.primary').click();
  await expect.poll(cols).toBe(n0 + 1);

  /* 3. fichier déposé sur l'aperçu, sur la moitié gauche d'une colonne : « insérer à gauche » proposé d'emblée */
  const text = fs.readFileSync(file, 'utf8');
  const drop = (sel, fx) =>
    page.evaluate(
      ([text, sel, fx]) => {
        const el = document.querySelector(`#stage .page:not(.ovf-clone) [data-sel="${sel}"]`),
          r = el.getBoundingClientRect(),
          dt = new DataTransfer();
        dt.items.add(new File([text], 'element.json', { type: 'application/json' }));
        const at = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + r.width * fx, clientY: r.top + r.height / 2 };
        el.dispatchEvent(new DragEvent('dragover', at));
        const lit = el.classList.contains('el-drop');
        el.dispatchEvent(new DragEvent('drop', at));
        return lit;
      },
      [text, sel, fx],
    );
  expect(await drop('col:0:0:1', 0.2)).toBe(true); // cernée pendant le survol
  await expect(ask.locator('input[value="insert-before"]')).toBeChecked();
  await ask.locator('button.primary').click();
  await expect.poll(cols).toBe(n0 + 2);
  await expect(page.locator('#tree .tn.sel')).toHaveAttribute('data-path', 'col:0:0:1');
  await expect(page.locator('#stage .el-drop')).toHaveCount(0);
  expect(errors).toEqual([]);
});
