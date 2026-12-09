const { test, expect } = require('@playwright/test');
const { docNameInput, openApp, watchErrors, stubExternal, settle, DOC_KEY } = require('./helpers');

/* Une seule fenêtre écrit (src/writer.js) : deux pages du même contexte partagent IndexedDB, le localStorage et le verrou
   « factsheet-creator-writer ». La seconde s'ouvre en lecture seule ; « Travailler ici » échange les rôles sans rien perdre. */

const bar = (page) => page.locator('.fs-ro-bar');
const tabs = (page) => page.locator('#fsTabs .fs-tab');
const mirrorName = (page) => page.evaluate((key) => (JSON.parse(localStorage.getItem(key)) || {}).name, DOC_KEY);
const dbNames = (page) =>
  page.evaluate(
    () =>
      new Promise((res, rej) => {
        const r = indexedDB.open('factsheet-creator');
        r.onerror = () => rej(r.error);
        r.onsuccess = () => {
          const db = r.result;
          const q = db.transaction('tabs').objectStore('tabs').getAll();
          q.onsuccess = () => {
            db.close();
            res(q.result.map((x) => x.doc.name));
          };
        };
      }),
  );
async function rename(page, name) {
  const input = docNameInput(page);
  await input.fill(name);
  await input.blur();
}
async function openSecond(context) {
  const page = await context.newPage();
  const errors = watchErrors(page);
  await stubExternal(page);
  await page.goto('/index.html');
  await page.waitForSelector('#stage .page');
  await settle(page);
  return { page, errors };
}

test('deux fenêtres : la seconde est en lecture seule, « Travailler ici » échange les rôles sans perte', async ({ page, context }) => {
  const errors = watchErrors(page);
  await openApp(page, 'chars');
  await rename(page, 'Écrit par A');
  await expect.poll(() => dbNames(page)).toEqual(['Écrit par A']);
  await expect(bar(page)).toBeHidden();

  const { page: page2, errors: errors2 } = await openSecond(context);
  await expect(bar(page2)).toBeVisible();
  await expect(bar(page2)).toContainText('open in another window');
  await expect(page2.locator('#fsTabs .fs-ws-status')).toContainText(/Read-only|Lecture seule/);
  await expect(page2.locator('.fs-tab-add')).toBeHidden();
  /* la seconde montre le document, mais ne modifie rien : changement annulé, ni brouillon ni miroir */
  await expect(docNameInput(page2)).toHaveValue('Écrit par A');
  const nodes = await page2.locator('#tree .tn').count();
  await page2.locator('#tree .tn').nth(1).click();
  await page2.keyboard.press('Delete'); // suppression : refusée, rien ne bouge
  await expect(page2.locator('.fs-toast')).toContainText(/Read-only|Lecture seule/);
  await expect(page2.locator('#tree .tn')).toHaveCount(nodes);
  await page2.keyboard.press('Alt+n'); // nouvel onglet : refusé
  await expect(tabs(page2)).toHaveCount(1);
  await page2.waitForTimeout(600);
  expect(await dbNames(page2)).toEqual(['Écrit par A']);
  expect(await mirrorName(page2)).toBe('Écrit par A');

  /* la première modifie encore juste avant de rendre la main : rien ne doit se perdre (anti-rebond vidé au passage de main) */
  await rename(page, 'Dernier mot de A');
  expect(await page.evaluate(() => window.FS_UI.unsaved())).toBe(true); // la mise à jour automatique attendrait
  await page2.locator('.fs-ro-bar button').click();
  await expect(bar(page)).toBeVisible();
  await page2.waitForSelector('#stage .page');
  await expect(bar(page2)).toBeHidden();
  await expect(docNameInput(page2)).toHaveValue('Dernier mot de A');
  expect(await page.evaluate(() => window.FS_UI.unsaved())).toBe(false);

  /* rôles échangés : la seconde écrit, la première est en lecture seule */
  await rename(page2, 'Écrit par B');
  await expect.poll(() => dbNames(page2)).toEqual(['Écrit par B']);
  await expect(docNameInput(page)).toHaveValue('Dernier mot de A');
  await page.waitForTimeout(600);
  expect(await dbNames(page)).toEqual(['Écrit par B']);
  expect(await mirrorName(page)).toBe('Écrit par B');

  /* et retour : la première reprend la main et voit le travail de la seconde */
  await page.locator('.fs-ro-bar button').click();
  await page.waitForSelector('#stage .page');
  await expect(bar(page)).toBeHidden();
  await expect(bar(page2)).toBeVisible();
  await expect(docNameInput(page)).toHaveValue('Écrit par B');
  expect(errors).toEqual([]);
  expect(errors2).toEqual([]);
});

test('lecture seule : l’accueil ne crée ni ne supprime rien ; l’export PDF reste ouvert', async ({ page, context }) => {
  await openApp(page, 'chars');
  const { page: page2, errors } = await openSecond(context);
  await expect(bar(page2)).toBeVisible();
  /* accueil : ni création ni copie ni suppression */
  await page2.locator('.fs-tab-home').click();
  await expect(page2.locator('.fs-home')).toBeVisible();
  await expect(page2.locator('.fh-cell-acts')).toHaveCount(0);
  await page2.locator('.fh-acts button.primary').click();
  await expect(tabs(page2)).toHaveCount(1);
  await page2.keyboard.press('Escape');
  /* export PDF : la fenêtre s'ouvre */
  await page2.keyboard.press('Control+p');
  await expect(page2.locator('#exportDlg')).toBeVisible();
  await page2.locator('#exportCancel').click();
  /* le bandeau reste affiché */
  await expect(bar(page2)).toBeVisible();
  expect(errors).toEqual([]);
});

test('mise à jour automatique : un onglet laissé sur l’accueil se recharge (sinon il garderait une version sans verrou)', async ({
  page,
}) => {
  await openApp(page, 'chars');
  await page.locator('.fs-tab-home').click();
  await expect(page.locator('.fs-home')).toBeVisible();
  await page.route('**/version.json*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: '99.0.0' }) }),
  );
  const reloaded = page.waitForEvent('load');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // retour au premier plan : nouvelle version lue
  await reloaded;
  await expect(page.getByText(/v99\.0\.0/)).toBeVisible();
});
