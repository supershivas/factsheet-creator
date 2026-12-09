const { test, expect } = require('@playwright/test');
const { stubExternal, seed } = require('./helpers');

/* Atelier : un jeton expiré ne doit pas cacher les projets publiés (le dépôt est public, la lecture se refait sans jeton). */
test('jeton expiré : les projets publiés restent listés', async ({ page }) => {
  await stubExternal(page);
  const calls = [];
  await page.route(/api\.github\.com/, (route) => {
    const req = route.request(),
      url = req.url(),
      auth = req.headers()['authorization'];
    calls.push({ url, auth: !!auth });
    if (auth) return route.fulfill({ status: 401, contentType: 'application/json', body: '{"message":"Bad credentials"}' });
    const list = /contents\/projects/.test(url)
      ? [{ type: 'file', name: 'demo-projet.json', path: 'projects/demo-projet.json', size: 10 }]
      : [];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(/contents\//.test(url) ? list : {}) });
  });
  await seed(page, 'default', { lang: 'fr' });
  await page.evaluate(() => localStorage.setItem('gsc-tools-github-token', 'jeton-expire'));
  await page.goto('/atelier.html');
  await expect(page.getByText('demo-projet')).toBeVisible();
  await expect(page.getByText('Jeton invalide ou expiré.')).toBeVisible(); // l'écriture reste refusée, et dite
  expect(calls.some((c) => /contents\/projects/.test(c.url) && !c.auth)).toBe(true);
});
