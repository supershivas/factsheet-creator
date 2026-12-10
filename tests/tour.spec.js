const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Visite guidée (session 8) : parcours complet, Passer / Échap, relance depuis le menu Aide. */
const PREF = 'factsheet-creator-tour';
const bubble = (page) => page.locator('.tour-bubble');
const unseen = async (page) => {
  await page.evaluate((k) => localStorage.removeItem(k), PREF);
  await page.reload();
  await page.waitForSelector('#stage .page');
};

test('premier lancement : 5 étapes, flèches, Terminer ; ne revient pas', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await expect(bubble(page)).toHaveCount(0); // seed : déjà vue
  await unseen(page);
  await expect(bubble(page)).toBeVisible();
  await expect(bubble(page).locator('.tour-count')).toHaveText('1 / 5');
  await page.keyboard.press('ArrowRight');
  await expect(bubble(page).locator('.tour-count')).toHaveText('2 / 5');
  await page.keyboard.press('ArrowLeft');
  await expect(bubble(page).locator('.tour-count')).toHaveText('1 / 5');
  await expect(bubble(page).locator('.tour-prev')).toBeHidden();
  const vp = page.viewportSize();
  for (let n = 2; n <= 5; n++) {
    await bubble(page).locator('.tour-next').click();
    await expect(bubble(page).locator('.tour-count')).toHaveText(`${n} / 5`);
    const b = await bubble(page).boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(vp.width);
    expect(b.y + b.height).toBeLessThanOrEqual(vp.height);
    expect((await bubble(page).locator('.tour-next').boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  await expect(bubble(page).locator('.tour-next')).toHaveText('Done');
  await bubble(page).locator('.tour-next').click();
  await expect(bubble(page)).toHaveCount(0);
  await page.reload();
  await page.waitForSelector('#stage .page');
  await page.waitForTimeout(900);
  await expect(bubble(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Passer et Échap ferment la visite', async ({ page }) => {
  await openApp(page, 'default');
  await unseen(page);
  await expect(bubble(page)).toBeVisible();
  await bubble(page).locator('.tour-skip').click();
  await expect(bubble(page)).toHaveCount(0);
  await unseen(page);
  await expect(bubble(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bubble(page)).toHaveCount(0);
});

test('relance depuis Aide › Visite guidée', async ({ page }) => {
  await openApp(page, 'default');
  await page.locator('.app-menus .menu-btn', { hasText: 'Help' }).click();
  await page.locator('.menu-item', { hasText: 'Guided tour' }).click();
  await expect(bubble(page)).toBeVisible();
  await expect(bubble(page).locator('.tour-count')).toHaveText('1 / 5');
});

test('pas de visite sur l’accueil', async ({ page }) => {
  await openApp(page, 'default');
  await page.evaluate(
    ([k]) => {
      localStorage.removeItem(k);
      localStorage.setItem('factsheet-creator-home', '1');
    },
    [PREF],
  );
  await page.reload();
  await expect(page.locator('.fs-home')).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(bubble(page)).toHaveCount(0);
});
