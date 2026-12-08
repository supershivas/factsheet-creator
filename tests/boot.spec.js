const { test, expect } = require('@playwright/test');
const fs = require('fs');
const { stubExternal, seed } = require('./helpers');

/* Écran de chargement (dans le HTML servi) et journal local des erreurs (réglages › Diagnostic). */

const openSettings = async (page) => {
  await page.getByRole('button', { name: /Settings|Réglages/ }).click();
  await expect(page.locator('dialog.settings')).toBeVisible();
};

test('l’écran de chargement est dans le HTML servi', async ({ request }) => {
  for (const f of ['index.html', 'atelier.html', 'labo.html']) {
    const html = await (await request.get(`/${f}`)).text();
    expect(html, f).toContain('id="boot"');
    expect(html, f).toContain('Factsheet creator');
  }
});

for (const [file, ids] of [
  ['index.html', '#stage .page'],
  ['atelier.html', '#atelier > *'],
  ['labo.html', '#labo > *'],
]) {
  test(`l’écran de chargement disparaît une fois la page prête — ${file}`, async ({ page }) => {
    await stubExternal(page);
    await seed(page, 'default');
    await page.goto(`/${file}`);
    await expect(page.locator(ids).first()).toBeVisible();
    await expect(page.locator('#boot')).toBeHidden();
  });
}

for (const [file, bundle] of [
  ['index.html', 'app.js'],
  ['atelier.html', 'atelier.js'],
  ['labo.html', 'labo.js'],
]) {
  test(`${bundle} introuvable : message d’erreur et bouton Recharger — ${file}`, async ({ page }) => {
    await stubExternal(page);
    await seed(page, 'default');
    await page.route(`**/${bundle}*`, (route) => route.abort());
    await page.goto(`/${file}`);
    const boot = page.locator('#boot');
    await expect(boot).toBeVisible();
    await expect(boot).toHaveClass(/failed/);
    await expect(page.locator('#bootMsg')).toContainText(/could not|pas pu/);
    await expect(page.locator('#bootDetail')).toContainText(bundle);
    await expect(page.locator('#bootReload')).toBeVisible();
    await expect(page.locator('.boot-bar')).toBeHidden(); // la barre cède la place au message
  });
}

test('une erreur provoquée apparaît dans Diagnostic, hors de l’export', async ({ page }) => {
  await stubExternal(page);
  await seed(page, 'default');
  await page.goto('/index.html');
  await page.waitForSelector('#stage .page');
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error('panne-provoquee');
    });
    Promise.reject(new Error('rejet-provoque'));
  });
  await page.waitForTimeout(200);
  await openSettings(page);
  const list = page.locator('.settings-diag-list');
  await expect(list).toContainText('panne-provoquee');
  await expect(list).toContainText('rejet-provoque');
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('dialog.settings button', { hasText: /Export my data|Exporter mes données/ }).click(),
  ]);
  const json = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  expect(Object.keys(json.data).some((k) => k === 'factsheet-creator-errors')).toBe(false);
  // le journal garde au plus 20 erreurs, une répétition immédiate n'ajoute qu'une ligne
  await page.evaluate(async () => {
    const m = await import('/js/errlog.js');
    for (let i = 0; i < 30; i++) m.quiet(new Error('e' + i), 'test');
    for (let i = 0; i < 5; i++) m.quiet(new Error('boucle'), 'test');
  });
  const n = await page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-errors')).length);
  expect(n).toBe(20);
  await page.locator('dialog.settings .icon-btn').click();
  await openSettings(page);
  await expect(list.locator('li').first()).toContainText('boucle');
  await expect(list.locator('li').first()).toContainText('×5');
  await page.locator('dialog.settings button', { hasText: /Clear|Effacer/ }).click();
  await expect(page.locator('.settings-diag')).toContainText(/No errors recorded|Aucune erreur enregistrée/);
});

test('une panne de lecture rattrapée par quiet() est journalisée', async ({ page }) => {
  await stubExternal(page);
  await seed(page, 'default');
  await page.goto('/index.html');
  await page.waitForSelector('#stage .page');
  const msg = await page.evaluate(async () => {
    const { quiet } = await import('/js/errlog.js');
    try {
      JSON.parse('{pas du json');
    } catch (e) {
      quiet(e, 'test:lecture');
    }
    const l = JSON.parse(localStorage.getItem('factsheet-creator-errors'));
    return l[l.length - 1];
  });
  expect(msg.kind).toBe('quiet');
  expect(msg.where).toBe('test:lecture');
});
