const { test, expect } = require('@playwright/test');
const { docNameInput, openApp, watchErrors, stubExternal, settle, DOC_KEY } = require('./helpers');

/* Une seule fenêtre écrit (src/writer.js) : deux pages du même contexte partagent IndexedDB, le localStorage et le verrou
   « factsheet-creator-writer ». La seconde s'ouvre en lecture seule ; « Travailler ici » échange les rôles sans rien perdre. */

const bar = (page) => page.locator('.fs-ro-veil');
const workHere = (page) => page.locator('.fs-ro-card button');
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
  /* la seconde ne montre que l'accueil, grisé : tout le reste est inerte, la carte est centrée et a le focus */
  await expect(page2.locator('.fs-home')).toBeVisible();
  await expect(workHere(page2)).toBeFocused();
  for (const sel of ['#app-header', '#fsTabs', 'body > .app', '.fs-home'])
    await expect(page2.locator(sel).first()).toHaveJSProperty('inert', true);
  const box = await page2.locator('.fs-ro-card').boundingBox(),
    vp = page2.viewportSize();
  expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(2);
  expect(Math.abs(box.y + box.height / 2 - vp.height / 2)).toBeLessThan(2);
  /* aucune action : ni clic (le voile les prend), ni raccourci */
  const newBtn = await page2.locator('.fh-acts button.primary').boundingBox();
  await page2.mouse.click(newBtn.x + newBtn.width / 2, newBtn.y + newBtn.height / 2);
  await page2.keyboard.press('Alt+n');
  await page2.keyboard.press('Escape');
  await expect(tabs(page2)).toHaveCount(1);
  await expect(page2.locator('.fs-home')).toBeVisible();
  await expect(docNameInput(page2)).toHaveValue('Écrit par A');
  await page2.waitForTimeout(600);
  expect(await dbNames(page2)).toEqual(['Écrit par A']);
  expect(await mirrorName(page2)).toBe('Écrit par A');

  /* la première modifie encore juste avant de rendre la main : rien ne doit se perdre (anti-rebond vidé au passage de main) */
  await rename(page, 'Dernier mot de A');
  expect(await page.evaluate(() => window.FS_UI.unsaved())).toBe(true); // la mise à jour automatique attendrait
  await workHere(page2).click();
  await expect(bar(page)).toBeVisible();
  await expect(page.locator('.fs-home')).toBeVisible(); // la première passe à son tour sur l'accueil grisé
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
  await workHere(page).click();
  await page.waitForSelector('#stage .page');
  await expect(bar(page)).toBeHidden();
  await expect(bar(page2)).toBeVisible();
  await expect(docNameInput(page)).toHaveValue('Écrit par B');
  expect(errors).toEqual([]);
  expect(errors2).toEqual([]);
});

test('lecture seule : « Travailler ici » refusé si l’autre fenêtre a une fenêtre ouverte ; le message reste utilisable', async ({
  page,
  context,
}) => {
  await openApp(page, 'chars');
  const { page: page2, errors } = await openSecond(context);
  /* le voile n'est pas une modale pour la mise à jour automatique (js/app-update.js) : la fenêtre en lecture seule se met à jour */
  expect(await page2.evaluate(() => !!document.querySelector('dialog[open], [role="dialog"], [aria-modal="true"]'))).toBe(false);
  await page.keyboard.press('Control+p'); // la première a la fenêtre d'export ouverte : elle garde la main
  await expect(page.locator('#exportDlg')).toBeVisible();
  await workHere(page2).click();
  const msg = page2.locator('dialog.modal[open]');
  await expect(msg).toContainText(/edit in progress|modification en cours/);
  await msg.locator('button').first().click(); // la modale, au-dessus du voile, répond
  await expect(msg).toHaveCount(0);
  await expect(bar(page2)).toBeVisible();
  await expect(bar(page)).toBeHidden();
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
