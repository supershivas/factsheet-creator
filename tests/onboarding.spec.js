const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { openApp, seed, watchErrors, stubExternal, settle, docNameInput } = require('./helpers');

/* Onboarding (session 7) : accueil vide utile, rappel des données, fenêtre « Raccourcis clavier » et « ? » de chaque carte. */

const LAST_EXPORT = 'factsheet-creator-last-export',
  SEEN = 'factsheet-creator-home-reminder',
  DAY = 864e5;
const home = (page) => page.locator('.fs-home');
const setTimes = (page, { exported, seen }) =>
  page.evaluate(
    ([a, b, ka, kb]) => {
      a == null ? localStorage.removeItem(ka) : localStorage.setItem(ka, String(a));
      b == null ? localStorage.removeItem(kb) : localStorage.setItem(kb, String(b));
    },
    [exported, seen, LAST_EXPORT, SEEN],
  );
async function showHome(page) {
  await page.evaluate(() => localStorage.setItem('factsheet-creator-home', '1'));
  await page.reload();
  await expect(home(page)).toBeVisible();
}

test('première ouverture : aucune factsheet, l’accueil vide ; la visite commence par le menu principal', async ({ page }) => {
  const errors = watchErrors(page);
  await stubExternal(page);
  await seed(page, null); // aucun document ni ancienne clé : un tout premier lancement
  await page.evaluate(() => localStorage.removeItem('factsheet-creator-tour'));
  await page.goto('/index.html');
  await expect(home(page)).toBeVisible();
  await expect(home(page).locator('.fh-start')).toHaveCount(3);
  await expect(page.locator('#fsTabs .fs-tab')).toHaveCount(0); // pas d'onglet d'exemple
  await page.waitForTimeout(900);
  await expect(page.locator('.tour-bubble')).toHaveCount(0); // jamais sur l'accueil
  // première factsheet créée : la visite démarre, menu principal en premier
  await home(page).locator('.fh-start').nth(0).click();
  await page.waitForSelector('#stage .page');
  const bubble = page.locator('.tour-bubble');
  await expect(bubble).toBeVisible();
  await expect(bubble.locator('.tour-count')).toHaveText('1 / 5');
  await expect(bubble.locator('.tour-title')).toHaveText('Main menu');
  const menus = await page.locator('.app-menus').boundingBox(),
    b = await bubble.boundingBox();
  expect(b.y).toBeGreaterThanOrEqual(menus.y + menus.height); // sous la barre de menus
  expect(errors).toEqual([]);
});

test('accueil vide : trois grandes cartes ; la corbeille ne compte pas comme un projet', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  // avec un projet ouvert : pas de cartes de départ
  await page.locator('.fs-tab-home').click();
  await expect(home(page)).toBeVisible();
  await expect(home(page).locator('.fh-start')).toHaveCount(0);
  await page.keyboard.press('Escape');
  // dernier onglet fermé : sa copie est gardée dans « Factsheets », puis mise à la corbeille
  await page.locator('.fs-tab-x').click();
  await expect(home(page)).toBeVisible();
  await expect(home(page).locator('.fh-start')).toHaveCount(0); // la copie gardée est un projet
  await home(page).locator('.fh-cat[data-cat=saved]').click();
  await home(page).locator('.fh-cell').first().hover();
  await home(page).locator('.fh-cell .fh-del').first().click();
  await home(page).locator('.fh-cat[data-cat=all]').click();

  const cards = home(page).locator('.fh-start');
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText('Create a factsheet');
  await expect(cards.nth(0)).toContainText('two-sided A4 sheet');
  await expect(cards.nth(1)).toContainText('Create a dataviz project');
  await expect(cards.nth(1)).toContainText('Charts and tables on their own');
  await expect(cards.nth(2)).toContainText('Open a .json file');
  await expect(cards.nth(2)).toContainText('Settings › Import my data');
  await expect(home(page).locator('.fh-keep')).toHaveCount(0); // rien à sauvegarder : pas de rappel
  await expect(home(page).locator('.fh-note.fh-empty')).toHaveCount(0);

  // la recherche garde son message habituel
  await home(page).locator('.fh-search').fill('zzz');
  await expect(home(page).locator('.fh-start')).toHaveCount(0);
  await home(page).locator('.fh-search').fill('');

  // « Ouvrir un fichier .json » : le sélecteur de fichier s'ouvre
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), cards.nth(2).click()]);
  expect(chooser.isMultiple()).toBe(false);
  await expect(home(page)).toBeVisible(); // sans fichier lu, l'accueil reste

  // « Créer un projet dataviz » : la fenêtre de choix du type ; Annuler ne crée rien et l'accueil reste
  await cards.nth(1).click();
  await expect(page.locator('dialog.vtp')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.vtp')).toHaveCount(0);
  await expect(home(page).locator('.fh-start')).toHaveCount(3);

  // « Créer une factsheet » : l'accueil se ferme sur un nouvel onglet
  await cards.nth(0).click();
  await expect(home(page)).toHaveCount(0);
  await expect(page.locator('.fs-tab')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('état des sauvegardes : télécharger, puis rappel plus insistant après 90 jours', async ({ page }, info) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await showHome(page);
  const keep = home(page).locator('.fh-keep');
  await expect(keep).toContainText('Your projects are kept in this browser');
  await expect(keep).toContainText('no backup yet');
  await expect(keep).not.toHaveClass(/due/);
  await expect(keep.locator('button')).toHaveCount(1); // un simple lien, ni croix ni « Plus tard »
  await expect(keep.locator('.primary')).toHaveCount(0);

  // « Télécharger une sauvegarde » : l'export complet des réglages, la date est notée
  const [dl] = await Promise.all([page.waitForEvent('download'), keep.locator('.fh-keep-link').click()]);
  expect(dl.suggestedFilename()).toBe('factsheet-creator-export.json');
  const file = info.outputDir + '/all.json';
  fs.mkdirSync(info.outputDir, { recursive: true });
  await dl.saveAs(file);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(json.app).toBe('factsheet-creator');
  expect(json.data['factsheet-creator-workspace'].tabs.length).toBeGreaterThan(0);
  expect(json.data).toHaveProperty('factsheet-creator-sheets');
  await expect(keep).toContainText('last backup:');
  const stamped = await page.evaluate((k) => +localStorage.getItem(k), LAST_EXPORT);
  expect(Date.now() - stamped).toBeLessThan(60e3);

  // sauvegarde de 89 jours : toujours discret ; de 91 jours : bouton principal et « Plus tard »
  const now = Date.now();
  await setTimes(page, { exported: now - 89 * DAY, seen: now - 200 * DAY });
  await page.reload();
  await expect(home(page).locator('.fh-keep')).not.toHaveClass(/due/);
  await setTimes(page, { exported: now - 91 * DAY, seen: now - 200 * DAY });
  await page.reload();
  const due = home(page).locator('.fh-keep.due');
  await expect(due).toBeVisible();
  await expect(due.locator('button.primary')).toContainText('Download a backup');
  // « Plus tard » repousse de 90 jours (la dernière sauvegarde reste affichée)
  await due.locator('.fh-keep-later').click();
  await expect(home(page).locator('.fh-keep')).not.toHaveClass(/due/);
  await page.reload();
  await expect(home(page).locator('.fh-keep')).not.toHaveClass(/due/);
  // jamais sauvegardé : le décompte part du premier affichage
  await setTimes(page, { exported: null, seen: now - 91 * DAY });
  await page.reload();
  await expect(home(page).locator('.fh-keep.due')).toBeVisible();
  expect(errors).toEqual([]);
});

test('état des sauvegardes : un export fait depuis les réglages le met à jour', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await showHome(page);
  await expect(home(page).locator('.fh-keep')).toContainText('no backup yet');
  await page.locator('.app-right .icon-btn').click();
  const dlg = page.locator('dialog.settings[open]');
  await Promise.all([page.waitForEvent('download'), dlg.locator('button', { hasText: 'Export my data' }).click()]);
  await dlg.locator('.panel-head .icon-btn').click();
  await expect(home(page).locator('.fh-keep')).toContainText('last backup:');
  expect(errors).toEqual([]);
});

test('stockage presque plein : un seul message (l’avertissement), avec le même bouton de téléchargement', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    navigator.storage.estimate = async () => ({ usage: 90e6, quota: 100e6 });
  });
  await openApp(page, 'default');
  await showHome(page);
  await expect(home(page).locator('.fh-full')).toBeVisible();
  await expect(home(page).locator('.fh-keep')).toHaveCount(0);
  await expect(home(page).locator('.fh-full .fh-download')).toBeVisible();
  expect(errors).toEqual([]);
});

test('lecture seule : l’accueil est grisé, le lien de sauvegarde est inactif et rien n’est écrit dans le navigateur', async ({
  page,
  context,
}) => {
  await openApp(page, 'default');
  await showHome(page);
  const page2 = await context.newPage();
  const errors2 = watchErrors(page2);
  await stubExternal(page2);
  await page2.goto('/index.html');
  await page2.waitForSelector('#stage .page');
  await settle(page2);
  await expect(page2.locator('.fs-ro-veil')).toBeVisible();
  await expect(home(page2)).toBeVisible();
  // aucune action sous le voile (editor/readonly-ui.js) : le clic n'atteint pas le rappel
  const x = await page2.locator('.fh-keep .fh-keep-link').boundingBox();
  const seenBefore = await page2.evaluate((k) => localStorage.getItem(k), SEEN);
  await page2.mouse.click(x.x + x.width / 2, x.y + x.height / 2);
  await expect(page2.locator('.fh-keep')).toHaveCount(1);
  expect(await page2.evaluate((k) => localStorage.getItem(k), SEEN)).toBe(seenBefore); // rien d'écrit par cette fenêtre
  expect(await page2.evaluate((k) => localStorage.getItem(k), LAST_EXPORT)).toBeNull();
  expect(errors2).toEqual([]);
});

test('raccourcis clavier : touche ?, menu Aide, une seule liste, jamais pendant une saisie', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  const dlg = page.locator('dialog.fs-keys');
  await page.locator('#stage').click({ position: { x: 4, y: 4 } });
  await page.keyboard.press('?');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('h2')).toHaveText('Keyboard shortcuts');
  await expect(dlg.locator('h3')).toHaveText(['File and tabs', 'Edit', 'View', 'Data grid and tables']);
  await expect(dlg.locator('dt', { hasText: 'Save in this browser' })).toBeVisible();
  await expect(dlg.locator('dd', { hasText: 'Ctrl+S' }).first()).toBeVisible();
  await expect(dlg.locator('kbd', { hasText: 'Esc' }).first()).toBeVisible(); // noms de touches traduits
  // même liste que les menus : l'indication du menu Fichier est celle de la fenêtre
  await page.keyboard.press('?'); // la même touche referme
  await expect(dlg).toHaveCount(0);
  await page.keyboard.press('?');
  await expect(dlg).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);

  // pas pendant une saisie : le ? est tapé
  const name = docNameInput(page);
  await name.focus();
  await page.keyboard.type('Quoi?');
  await expect(dlg).toHaveCount(0);
  await expect(name).toHaveValue(/Quoi\?$/);
  await name.blur();

  // menu Aide, au clavier (Entrée)
  const helpBtn = page.locator('#app-header .menu-btn', { hasText: 'Help' });
  await helpBtn.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'Search…' })).toBeFocused();
  await page.keyboard.press('ArrowDown'); // Rechercher…, Centre d'aide, puis Raccourcis clavier
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'Keyboard shortcuts' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dlg).toBeVisible();
  await dlg.locator('.panel-head .icon-btn').click();
  await expect(dlg).toHaveCount(0);

  // le menu Fichier affiche les mêmes touches que la liste
  await page.locator('.menu-btn', { hasText: 'File' }).click();
  const save = page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'Save' }).first();
  await expect(save.locator('.menu-hint')).toHaveText('Ctrl+S');
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

test('raccourcis clavier : sur l’accueil vide aussi, et en français', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default', { lang: 'fr' });
  await page.locator('.menu-btn', { hasText: 'Aide' }).click();
  await page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'Raccourcis clavier' }).click();
  const dlg = page.locator('dialog.fs-keys');
  await expect(dlg.locator('h2')).toHaveText('Raccourcis clavier');
  await expect(dlg.locator('kbd', { hasText: 'Échap' }).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('.fs-tab-home').click();
  await expect(home(page)).toBeVisible();
  await page.keyboard.press('?');
  await expect(dlg).toBeVisible();
  expect(errors).toEqual([]);
});
