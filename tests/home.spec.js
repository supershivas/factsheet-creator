const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Écran d'accueil : les projets de ce navigateur en grille, un clic pour ouvrir ; nouveau projet nommé AAMMJJ_factsheet. */

const today = () => {
  const d = new Date(),
    p = (n) => String(n).padStart(2, '0');
  return String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '_factsheet';
};

test('accueil : grille des projets, ouverture, nouveau projet daté', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await expect(page.locator('.fs-home')).toHaveCount(0); // les tests le désactivent (helpers.js)

  // un deuxième onglet, nommé
  await page.locator('.fs-tab-add').click();
  await expect(page.locator('.fs-tab')).toHaveCount(2);
  await expect(page.locator('.fs-tab.on .fs-tab-name')).toHaveText(today());
  await page.waitForTimeout(500); // brouillons écrits (anti-rebond)

  // au lancement : l'accueil, avec les deux projets ouverts et leurs vignettes
  await page.evaluate(() => localStorage.setItem('factsheet-creator-home', '1'));
  await page.reload();
  const home = page.locator('.fs-home');
  await expect(home).toBeVisible();
  const cards = home.locator('.fh-grid').first().locator('.fh-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0).locator('.fh-thumb .page')).toHaveCount(1);
  await expect(cards.nth(1)).toContainText(today());
  await expect(page.locator('.app')).toHaveJSProperty('inert', true);

  // un clic sélectionne (panneau de droite), un double clic ouvre ; la recherche filtre
  await cards.nth(1).click();
  await expect(home.locator('.fh-side')).toBeVisible();
  await expect(home.locator('.fh-side')).toContainText(today());
  await home.locator('.fh-search').fill('zzz');
  await expect(home.locator('.fh-card')).toHaveCount(0);
  await expect(home.locator('.fh-side')).toBeHidden();
  await home.locator('.fh-search').fill('');
  await home.locator('.fh-cat[data-cat=open]').click();
  await expect(home.locator('.fh-cat[data-cat=open] .fh-count')).toHaveText('2');
  await expect(home.locator('.fh-card')).toHaveCount(2);
  await home.locator('.fh-cat[data-cat=all]').click();
  // ouvrir le premier projet : l'accueil se ferme sur son onglet
  await cards.nth(0).dblclick();
  await expect(home).toHaveCount(0);
  await expect(page.locator('.fs-tab').nth(0)).toHaveClass(/on/);
  await expect(page.locator('.app')).toHaveJSProperty('inert', false);

  // icône maison : l'accueil revient ; Échap le referme
  await page.locator('.fs-tab-home').click();
  await expect(home).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(home).toHaveCount(0);

  // nouvelle factsheet depuis l'accueil
  await page.locator('.fs-tab-home').click();
  await home.locator('.fh-acts button.primary').click();
  await expect(home).toHaveCount(0);
  await expect(page.locator('.fs-tab')).toHaveCount(3);

  // case « Afficher l'accueil au lancement »
  await page.locator('.fs-tab-home').click();
  await home.locator('.fh-pref input').uncheck();
  await page.reload();
  await page.waitForSelector('#stage .page');
  await expect(page.locator('.fs-home')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('dernier onglet fermé : retour à l’accueil', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.locator('.fs-tab-x').click();
  await expect(page.locator('.fs-home')).toBeVisible();
  await expect(page.locator('.fs-tab')).toHaveCount(0); // tout est fermé : aucun onglet, l'accueil ne se referme pas
  await expect(page.locator('.fs-home h2', { hasText: /^Open$/ })).toHaveCount(0);
  await expect(page.locator('.fs-home .fh-close')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('enregistrer dans le navigateur : copie gardée, indicateur remis à zéro, visible sur l’accueil, supprimable', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.locator('#tree .col-row').first().click();
  await page.keyboard.press('Delete');
  await expect(page.locator('.fs-tab.on .fs-tab-dot')).toHaveCount(1); // modifié
  await page.keyboard.press('Control+s');
  await expect(page.locator('.fs-tab.on .fs-tab-dot')).toHaveCount(0);
  await expect(page.locator('.fs-toast, .toast').first()).toContainText('Saved in this browser');

  // onglet fermé sans confirmation (rien à perdre) : la copie est sur l'accueil, section « Factsheets »
  await page.locator('.fs-tab-x').click();
  const home = page.locator('.fs-home');
  await expect(home).toBeVisible();
  await expect(home.locator('h2', { hasText: 'Factsheets kept in this browser' })).toHaveCount(1);
  const cell = home.locator('.fh-cell', { hasText: 'factsheet' });
  await expect(cell).toHaveCount(1);
  // supprimer la copie : elle passe dans la corbeille, sans confirmation
  await cell.hover();
  await cell.locator('.fh-del').click();
  await expect(page.locator('dialog.modal[open]')).toHaveCount(0);
  await expect(home.locator('.fh-cell')).toHaveCount(0);
  await expect(home.locator('.fh-cat[data-cat=trash] .fh-count')).toHaveText('1');
  expect(errors).toEqual([]);
});

/* Corbeille : une factsheet gardée ou un projet dataviz supprimé y reste 30 jours ; restaurer le remet à sa place, supprimer
   définitivement l'efface ; ce qui y est depuis plus de 30 jours est effacé à l'ouverture de l'accueil. */
test('corbeille : restaurer, supprimer définitivement, effacement après 30 jours', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.keyboard.press('Control+s');
  await page.locator('.fs-tab-x').click();
  const home = page.locator('.fs-home');
  const count = (k) => home.locator(`.fh-cat[data-cat=${k}] .fh-count`);
  await expect(count('saved')).toHaveText('1');
  // mise à la corbeille, puis restauration
  const cell = home.locator('.fh-cell').first();
  await cell.hover();
  await cell.locator('.fh-del').click();
  await expect(count('saved')).toHaveText('0');
  await expect(count('trash')).toHaveText('1');
  await expect(count('all')).toHaveText('0'); // la corbeille n'est pas dans « Tout »
  await home.locator('.fh-cat[data-cat=trash]').click();
  await expect(home.locator('.fh-badge', { hasText: 'Erased in 30 d' })).toHaveCount(1);
  await home.locator('.fh-card').first().click();
  await home.locator('.fh-side button.primary', { hasText: 'Restore' }).click();
  await expect(count('trash')).toHaveText('0');
  await expect(count('saved')).toHaveText('1');
  // de nouveau à la corbeille, puis supprimée définitivement
  await home.locator('.fh-cat[data-cat=saved]').click();
  await home.locator('.fh-cell').first().hover();
  await home.locator('.fh-cell').first().locator('.fh-del').click();
  await home.locator('.fh-cat[data-cat=trash]').click();
  await home.locator('.fh-card').first().click();
  await home.locator('.fh-side button.danger').click();
  await page.locator('dialog.modal[open]').getByRole('button', { name: 'Delete permanently' }).click();
  await expect(count('trash')).toHaveText('0');
  await expect(home.locator('.fh-empty')).toHaveText('The trash is empty.');
  // un élément supprimé il y a 31 jours est effacé à la réouverture de l'accueil
  await page.evaluate(
    () =>
      new Promise((res, rej) => {
        const r = indexedDB.open('factsheet-creator');
        r.onsuccess = () => {
          const tx = r.result.transaction('meta', 'readwrite');
          const data = { fileId: 'f_old', name: 'Vieille', at: 1, doc: {} };
          tx.objectStore('meta').put(
            { schemaVersion: 1, kind: 'sheet', id: 'f_old', name: 'Vieille', deletedAt: Date.now() - 31 * 864e5, data },
            'trash:sheet:f_old',
          );
          tx.objectStore('meta').put(
            {
              schemaVersion: 1,
              kind: 'sheet',
              id: 'f_new',
              name: 'Récente',
              deletedAt: Date.now() - 2 * 864e5,
              data: { ...data, fileId: 'f_new' },
            },
            'trash:sheet:f_new',
          );
          tx.oncomplete = () => {
            r.result.close();
            res();
          };
          tx.onerror = () => rej(tx.error);
        };
      }),
  );
  await page.reload();
  await expect(home).toBeVisible();
  await expect(count('trash')).toHaveText('1');
  await home.locator('.fh-cat[data-cat=trash]').click();
  await expect(home.locator('.fh-name')).toHaveText(['Récente']);
  await expect(home.locator('.fh-badge')).toHaveText(['Erased in 28 d']);
  expect(errors).toEqual([]);
});

/* Menus : présents sur l'accueil même sans document ouvert ; ceux qui agissent sur la factsheet le disent */
test('menus sur l’accueil sans document ouvert', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.locator('.fs-tab-x').click();
  await expect(page.locator('.fs-home')).toBeVisible();
  await expect(page.locator('#app-header .menu-btn', { hasText: 'File' })).toBeVisible();
  await page.locator('.menu-btn', { hasText: 'Edit' }).click();
  await expect(page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'No factsheet open' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('.fs-home')).toBeVisible(); // Échap ferme le menu, pas l'accueil
  await page.locator('.menu-btn', { hasText: 'File' }).click();
  await expect(page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'Export as PDF' })).toBeDisabled();
  await expect(page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'Reopen the last' })).toHaveCount(0);
  await page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'New factsheet' }).click();
  await expect(page.locator('.fs-home')).toHaveCount(0);
  await expect(page.locator('.fs-tab')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('export PDF : préréglages impression et écran', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.locator('.menu-btn', { hasText: 'File' }).click();
  await page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'Export as PDF' }).click();
  const dlg = page.locator('#exportDlg');
  await expect(dlg).toBeVisible();
  await dlg.locator('label.opt', { hasText: 'Screen — RGB, 72 dpi' }).locator('input').check();
  await expect(dlg.locator('#exportCustom')).toBeHidden();
  await expect(dlg.locator('#exportFormat')).toBeHidden();
  await expect(dlg.locator('label.opt', { hasText: 'Screen — RGB, 72 dpi' }).locator('input')).toBeChecked();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.locator('#exportGo').click()]);
  expect(dl.suggestedFilename()).toMatch(/^factsheet-rgb-72dpi_\d{6}_\d{4}\.pdf$/);

  await page.keyboard.press('Control+p'); // garde le dernier usage
  await expect(dlg.locator('label.opt', { hasText: 'Screen — RGB, 72 dpi' }).locator('input')).toBeChecked();
  await dlg.locator('label.opt', { hasText: 'Print — CMYK, 300 dpi, FOGRA39' }).locator('input').check();
  await expect(dlg.locator('#exportFormat')).toBeVisible();
  await expect(dlg.locator('#exportCustom')).toBeHidden();
  const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.locator('#exportGo').click()]);
  expect(dl2.suggestedFilename()).toMatch(/^factsheet-x4_\d{6}_\d{4}\.pdf$/);

  await page.keyboard.press('Control+p');
  await dlg.locator('label.opt', { hasText: 'Custom' }).first().locator('input').check();
  await expect(dlg.locator('#exportCustom')).toBeVisible();
  await page.locator('#exportCancel').click();
  expect(errors).toEqual([]);
});

test('PDF à 72 dpi plus léger qu’à 300 dpi (images)', async ({ page }) => {
  await openApp(page, 'default');
  await page.addScriptTag({ url: '/pdfexport.js' });
  const [a, b] = await page.evaluate(async () => {
    const doc = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
    const hi = await window.FSPDF.build(doc, 'net', { profile: 'rgb', dpi: 300 });
    const lo = await window.FSPDF.build(doc, 'net', { profile: 'rgb', dpi: 72 });
    return [hi.bytes.length, lo.bytes.length];
  });
  expect(b).toBeLessThan(a);
});

test('accueil : projets dataviz avec aperçu', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.locator('.menu-btn', { hasText: 'File' }).click();
  await page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'New dataviz project…' }).click();
  await page.locator('.vtp-opt[data-kind="bars"]').click();
  await page.locator('.ve-close').click();
  await page.locator('.fs-tab-home').click();
  const card = page.locator('.fs-home .fh-card', { hasText: /_dataviz/ });
  await expect(card.locator('.fh-viz svg').first()).toBeVisible();
  await card.click();
  await page.locator('.fh-side button.primary').click();
  await expect(page.locator('.ve-bar')).toBeVisible();
  expect(errors).toEqual([]);
});

/* Dupliquer depuis l'accueil : une factsheet ouverte devient une copie enregistrée dans ce navigateur, un projet dataviz un second
   projet ; la copie reste sur l'accueil, sélectionnée. */
test('accueil : dupliquer une factsheet et un projet dataviz', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.locator('.menu-btn', { hasText: 'File' }).click();
  await page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'New dataviz project…' }).click();
  await page.locator('.vtp-opt[data-kind="bars"]').click();
  await page.locator('.ve-close').click();
  await page.locator('.fs-tab-home').click();
  const home = page.locator('.fs-home');
  const tabCard = home.locator('.fh-cell', { has: page.locator('.fh-card[data-key^="tab:"]') }).first();
  const name = (await tabCard.locator('.fh-name').textContent()).trim();
  await tabCard.hover();
  await tabCard.locator('.fh-dup').click();
  const copy = home.locator('.fh-card[data-key^="rec:"]', { hasText: `${name} (copy)` });
  await expect(copy).toHaveCount(1);
  await expect(copy).toHaveClass(/on/);
  await expect(home.locator('.fh-side')).toContainText(`${name} (copy)`);
  // projet dataviz : par le panneau de droite
  await home.locator('.fh-card[data-key^="viz:"]').first().click();
  await home.locator('.fh-side button', { hasText: 'Duplicate' }).click();
  await expect(home.locator('.fh-card[data-key^="viz:"]')).toHaveCount(2);
  await expect(home.locator('.fh-card[data-key^="viz:"].on')).toContainText('(copy)');
  // la copie s'ouvre comme un projet ordinaire
  await home.locator('.fh-card[data-key^="rec:"]', { hasText: '(copy)' }).dblclick();
  await expect(page.locator('.fs-tab.on .fs-tab-name')).toHaveText(`${name} (copy)`);
  expect(errors).toEqual([]);
});
