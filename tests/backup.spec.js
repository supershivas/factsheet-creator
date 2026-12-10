const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { docNameInput, openApp, watchErrors, clearWorkspace, DOC_KEY } = require('./helpers');

/* Sauvegarde : l'export des réglages emporte onglets, factsheets gardées et projets dataviz ; l'import les fusionne sans rien
   écraser (identifiant déjà présent = copie « (imported) ») ; stockage persistant demandé au premier enregistrement ;
   avertissement sur l'accueil quand le stockage est presque plein. */

const readDb = (page) =>
  page.evaluate(
    () =>
      new Promise((res, rej) => {
        const r = indexedDB.open('factsheet-creator');
        r.onsuccess = () => {
          const db = r.result,
            out = { recents: [], projects: [], trash: [] };
          const stores = ['recents', 'vizprojects', 'meta'].filter((s) => db.objectStoreNames.contains(s));
          if (stores.length < 3) {
            db.close();
            return res(out);
          }
          const tx = db.transaction(stores);
          tx.objectStore('recents').getAll().onsuccess = (e) => (out.recents = e.target.result);
          tx.objectStore('vizprojects').getAll().onsuccess = (e) => (out.projects = e.target.result);
          tx.objectStore('meta').getAllKeys().onsuccess = (e) =>
            (out.trash = e.target.result.filter((k) => String(k).startsWith('trash:')));
          tx.oncomplete = () => {
            db.close();
            res(out);
          };
          tx.onerror = () => rej(tx.error);
        };
        r.onerror = () => rej(r.error);
      }),
  );

async function rename(page, name) {
  const input = docNameInput(page);
  await input.fill(name);
  await input.press('Enter');
}
async function settings(page) {
  await page.locator('.app-right .icon-btn').click();
  return page.locator('dialog.settings[open]');
}
async function exportFile(page, dir) {
  const dlg = await settings(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), dlg.locator('button', { hasText: 'Export my data' }).click()]);
  const file = dir + '/export.json';
  await dl.saveAs(file);
  await dlg.locator('.panel-head .icon-btn').click();
  return file;
}
/* fichier passé par son contenu : un chemin hors du dossier de travail n'est pas toujours lu par le navigateur de test */
async function importFile(page, file) {
  const dlg = await settings(page);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), dlg.locator('button', { hasText: 'Import my data' }).click()]);
  await chooser.setFiles({ name: 'export.json', mimeType: 'application/json', buffer: fs.readFileSync(file) });
  const modal = page.locator('dialog.modal[open]');
  await expect(modal).toBeVisible();
  const text = await modal.locator('.modal-text').textContent();
  await modal.locator('button.primary').click();
  await expect(modal).toHaveCount(0);
  return text;
}

test('export complet → base vidée → import : tout revient ; double import = copies ; autre app refusée', async ({ page }, info) => {
  const errors = watchErrors(page);
  const dir = info.outputDir;
  fs.mkdirSync(dir, { recursive: true });
  await openApp(page, 'default');

  // une factsheet enregistrée (Cmd/Ctrl + S), une autre gardée à la fermeture de son onglet, un projet dataviz
  await rename(page, 'Rapport');
  await page.keyboard.press('Control+s');
  await expect.poll(async () => (await readDb(page)).recents.map((r) => r.name)).toEqual(['Rapport']);
  await page.locator('.fs-tab-add').click();
  await expect(page.locator('#fsTabs .fs-tab')).toHaveCount(2);
  await rename(page, 'Annexe');
  await page.locator('#fsTabs .fs-tab.on .fs-tab-x').click();
  await expect(page.locator('#fsTabs .fs-tab')).toHaveCount(1);
  await page.locator('.menu-btn', { hasText: 'File' }).click();
  await page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'New dataviz project…' }).click();
  await page.locator('.vtp-opt[data-kind="bars"]').click();
  await page.locator('.ve-close').click();
  await expect(page.locator('.ve')).toHaveCount(0);
  await expect.poll(async () => (await readDb(page)).projects.length).toBe(1);

  // un élément dans la corbeille : il ne doit pas partir dans l'export
  await page.evaluate(
    () =>
      new Promise((res) => {
        const r = indexedDB.open('factsheet-creator');
        r.onsuccess = () => {
          const tx = r.result.transaction('meta', 'readwrite');
          tx.objectStore('meta').put(
            { schemaVersion: 1, kind: 'sheet', id: 'fX', name: 'Jetée', deletedAt: Date.now(), data: {} },
            'trash:sheet:fX',
          );
          tx.oncomplete = () => (r.result.close(), res());
        };
      }),
  );

  const before = await readDb(page);
  expect(before.recents.map((r) => r.name).sort()).toEqual(['Annexe', 'Rapport']);
  const file = await exportFile(page, dir);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(json.app).toBe('factsheet-creator');
  const sheets = json.data['factsheet-creator-sheets'];
  expect(sheets.schemaVersion).toBe(1);
  expect(sheets.sheets.map((s) => s.name).sort()).toEqual(['Annexe', 'Rapport']);
  expect(json.data['factsheet-creator-dataviz-projects'].projects).toHaveLength(1);
  expect(json.data['factsheet-creator-workspace'].tabs).toHaveLength(1);
  expect(JSON.stringify(json)).not.toContain('Jetée');

  // base vidée (et miroir retiré) : le navigateur repart de zéro
  await clearWorkspace(page);
  await page.evaluate((k) => localStorage.removeItem(k), DOC_KEY);
  await page.reload();
  await expect(page.locator('.fs-home .fh-start')).toHaveCount(3); // première ouverture : aucune factsheet, l'accueil vide
  expect((await readDb(page)).recents).toHaveLength(0);

  // import : factsheets et projet reviennent, identiques
  expect(await importFile(page, file)).toContain('2 factsheet(s), 1 dataviz project(s)');
  const after = await readDb(page);
  expect(after.recents.map((r) => r.name).sort()).toEqual(['Annexe', 'Rapport']);
  for (const r of before.recents) {
    const back = after.recents.find((x) => x.fileId === r.fileId);
    expect(back, r.name).toBeTruthy();
    expect(back.doc).toMatchObject(r.doc); // relu par `migrate` : mêmes valeurs, plus les réglages par défaut
  }
  expect(after.projects.map((p) => p.id)).toEqual(before.projects.map((p) => p.id));
  expect(after.projects[0].items).toEqual(before.projects[0].items);

  // double import : des copies « (imported) », rien d'écrasé
  expect(await importFile(page, file)).toContain('2 factsheet(s), 1 dataviz project(s)');
  const twice = await readDb(page);
  expect(twice.recents.map((r) => r.name).sort()).toEqual(['Annexe', 'Annexe (imported)', 'Rapport', 'Rapport (imported)']);
  expect(new Set(twice.recents.map((r) => r.fileId)).size).toBe(4);
  for (const r of after.recents) expect(twice.recents.find((x) => x.fileId === r.fileId).doc).toEqual(r.doc);
  expect(twice.projects).toHaveLength(2);
  expect(twice.projects.filter((p) => / \(imported\)$/.test(p.name))).toHaveLength(1);
  expect(twice.projects.find((p) => p.id === before.projects[0].id).name).toBe(before.projects[0].name);

  // l'accueil (resté ouvert : aucun document) les montre
  await page.locator('.fh-cat[data-cat=saved]').click();
  await expect(page.locator('.fs-home .fh-card')).toHaveCount(4);

  // fichier d'une autre app : refusé, rien n'est importé
  const other = dir + '/other.json';
  fs.writeFileSync(other, JSON.stringify({ app: 'autre-app', schemaVersion: 1, data: { 'factsheet-creator-sheets': sheets } }));
  expect(await importFile(page, other)).toContain('not a Factsheet creator export');
  const notJson = dir + '/broken.json';
  fs.writeFileSync(notJson, '{ pas du json');
  expect(await importFile(page, notJson)).toContain('not a Factsheet creator export');
  expect((await readDb(page)).recents).toHaveLength(4);
  expect(errors).toEqual([]);
});

test('stockage persistant demandé au premier enregistrement ; espace utilisé ; avertissement au-delà de 80 %', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    window.__persist = 0;
    const st = navigator.storage;
    let granted = false;
    st.persist = async () => {
      window.__persist++;
      granted = true;
      return true;
    };
    st.persisted = async () => granted;
    st.estimate = async () => ({ usage: 90e6, quota: 100e6 });
  });
  await openApp(page, 'default');
  expect(await page.evaluate(() => window.__persist)).toBe(0); // rien au lancement

  // réglages : 90 % utilisés, stockage non persistant
  let dlg = await settings(page);
  await expect(dlg.locator('.settings-storage')).toContainText('90 MB of 100 MB (90 %)');
  await expect(dlg.locator('.settings-storage')).toContainText('not persistent');
  await dlg.locator('.panel-head .icon-btn').click();

  // premier enregistrement : persistance demandée une fois
  await page.keyboard.press('Control+s');
  await expect.poll(() => page.evaluate(() => window.__persist)).toBe(1);
  await page.keyboard.press('Control+s');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__persist)).toBe(1);
  dlg = await settings(page);
  await expect(dlg.locator('.settings-storage')).toContainText('Persistent storage');
  await dlg.locator('.panel-head .icon-btn').click();

  // accueil : avertissement, et « Vider la corbeille » quand elle contient quelque chose
  await page.locator('.fs-tab-home').click();
  const warn = page.locator('.fs-home .fh-full');
  await expect(warn).toContainText('Storage almost full (90 %');
  await expect(warn.locator('button', { hasText: 'Empty trash' })).toHaveCount(0); // corbeille vide : seul « Tout télécharger » reste
  await expect(warn.locator('.fh-download')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('.fs-tab-add').click();
  await page.locator('#fsTabs .fs-tab.on .fs-tab-x').click();
  await page.locator('.fs-tab-home').click();
  await page.locator('.fh-cat[data-cat=saved]').click();
  await page.locator('.fs-home .fh-cell').first().hover();
  await page.locator('.fs-home .fh-cell .fh-del').first().click();
  await page.keyboard.press('Escape');
  await page.locator('.fs-tab-home').click();
  await expect(warn.locator('button', { hasText: 'Empty trash' })).toBeVisible();
  await warn.locator('button', { hasText: 'Empty trash' }).click();
  await page.locator('dialog.modal[open] button.primary').click();
  await expect(warn.locator('button', { hasText: 'Empty trash' })).toHaveCount(0);
  expect(errors).toEqual([]);
});
