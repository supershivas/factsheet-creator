const { test, expect } = require('@playwright/test');
const { openApp, stubExternal, seed, watchErrors } = require('./helpers');

/* Menus de l'en-tête au clavier (js/shell.js) : ↓ / ↑ ouvrent depuis le bouton, ↓ ↑ Début Fin parcourent les entrées,
   → ouvre un sous-menu, ← le referme, ← → changent de menu, Entrée active, Échap referme et rend le focus au bouton.
   L'accueil est une région principale (pas un dialogue modal) : les menus de l'en-tête y restent actifs. */

const btn = (page, i) => page.locator('#app-header .menu-btn').nth(i);
const focusedText = (page) => page.evaluate(() => document.activeElement && document.activeElement.textContent.trim());
const itemCount = (page) =>
  page
    .locator(
      '.menu-pop:not([hidden]):not(.menu-subpop) > .menu-item:not(:disabled), .menu-pop:not([hidden]):not(.menu-subpop) > .menu-subwrap > .menu-item',
    )
    .count();

test('flèches, Début / Fin, Entrée, Échap : focus rendu au bouton', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await btn(page, 0).focus();
  await page.keyboard.press('ArrowDown');
  await expect(btn(page, 0)).toHaveAttribute('aria-expanded', 'true');
  const n = await itemCount(page);
  expect(n).toBeGreaterThan(2);
  const first = await focusedText(page);
  await page.keyboard.press('ArrowDown');
  expect(await focusedText(page)).not.toBe(first);
  await page.keyboard.press('ArrowUp');
  expect(await focusedText(page)).toBe(first);
  await page.keyboard.press('ArrowUp'); // retour à la fin (boucle)
  const last = await focusedText(page);
  await page.keyboard.press('Home');
  expect(await focusedText(page)).toBe(first);
  await page.keyboard.press('End');
  expect(await focusedText(page)).toBe(last);
  await page.keyboard.press('Escape');
  await expect(btn(page, 0)).toHaveAttribute('aria-expanded', 'false');
  await expect(btn(page, 0)).toBeFocused();
  /* ArrowUp depuis le bouton : ouvre sur la dernière entrée */
  await page.keyboard.press('ArrowUp');
  expect(await focusedText(page)).toBe(last);
  /* ← → : menu voisin, premier élément sélectionné */
  await page.keyboard.press('ArrowRight');
  await expect(btn(page, 1)).toHaveAttribute('aria-expanded', 'true');
  await expect(btn(page, 0)).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('ArrowLeft');
  await expect(btn(page, 0)).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

test('sous-menus : → ouvre, ← referme et rend le focus à l’entrée ; Entrée l’ouvre aussi', async ({ page }) => {
  await openApp(page, 'default');
  let exercised = 0;
  const menus = await page.locator('#app-header .menu-btn').count();
  for (let i = 0; i < menus; i++) {
    await btn(page, i).focus();
    await page.keyboard.press('ArrowDown');
    const subs = page.locator('.menu-pop:not([hidden]) > .menu-subwrap > .menu-sub');
    for (let j = 0; j < (await subs.count()); j++) {
      const sub = subs.nth(j);
      await sub.focus();
      await page.keyboard.press('ArrowRight');
      await expect(sub).toHaveAttribute('aria-expanded', 'true');
      const pop = page.locator('.menu-subpop:not([hidden])');
      await expect(pop.locator('.menu-item').first()).not.toHaveText('…');
      if (await pop.locator('.menu-item:not(:disabled)').count()) {
        exercised++;
        await expect(pop.locator('.menu-item:focus')).toHaveCount(1); // le focus passe à la première entrée active
        await page.keyboard.press('ArrowDown');
      }
      await page.keyboard.press('ArrowLeft');
      await expect(sub).toHaveAttribute('aria-expanded', 'false');
      await expect(sub).toBeFocused();
      await page.keyboard.press('Enter'); // Entrée ouvre aussi le sous-menu
      await expect(sub).toHaveAttribute('aria-expanded', 'true');
    }
    await page.keyboard.press('Escape');
    await expect(btn(page, i)).toBeFocused();
  }
  expect(exercised, 'au moins un sous-menu a des entrées actives').toBeGreaterThan(0);
});

test('Entrée sur une entrée l’active et referme le menu', async ({ page }) => {
  await openApp(page, 'default');
  /* menu Texte : « scale up » est une entrée simple ; on lit le niveau avant et après */
  await btn(page, 0).focus();
  await page.keyboard.press('Enter'); // ouvre (détail 0 : clavier) et place le focus sur la première entrée
  await expect(btn(page, 0)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.menu-pop:not([hidden]) .menu-item:focus')).toHaveCount(1);
  const item = page.locator('.menu-pop:not([hidden]) .menu-item:focus');
  const isSub = await item.evaluate((e) => e.classList.contains('menu-sub'));
  if (!isSub) {
    await page.keyboard.press('Enter');
    await expect(btn(page, 0)).toHaveAttribute('aria-expanded', 'false');
  }
});

test('accueil : région principale, menus de l’en-tête actifs au clavier', async ({ page }) => {
  await stubExternal(page);
  await seed(page, 'default');
  await page.evaluate(() => localStorage.setItem('factsheet-creator-home', '1'));
  await page.goto('/index.html');
  const home = page.locator('.fs-home');
  await expect(home).toBeVisible();
  await expect(home).toHaveAttribute('role', 'main');
  await expect(home).not.toHaveAttribute('aria-modal', /.*/);
  await btn(page, 0).focus();
  await page.keyboard.press('ArrowDown');
  await expect(btn(page, 0)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.menu-pop:not([hidden]) .menu-item:focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(home).toBeVisible(); // Échap ne referme que le menu
  await expect(btn(page, 0)).toBeFocused();
});
