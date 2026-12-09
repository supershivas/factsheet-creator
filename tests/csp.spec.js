const { test, expect } = require('@playwright/test');
const { stubExternal, seed, DOC_KEY, addBundle } = require('./helpers');

/* Content-Security-Policy (balise <meta> des trois pages, scripts/csp.mjs) : la politique est bien là, rien de ce que
   l'app fait n'est refusé (chargement, export PDF, aperçu 3D), l'Atelier atteint l'API GitHub et rien d'autre. */

/** Relève les refus de la politique dès le chargement de la page (événement securitypolicyviolation). */
const recordViolations = (page) =>
  page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
const violations = (page) => page.evaluate(() => window.__csp);

test('chaque page déclare sa Content-Security-Policy avant tout script', async ({ request }) => {
  for (const f of ['index.html', 'atelier.html', 'labo.html']) {
    const html = await (await request.get(`/${f}`)).text();
    const meta = html.indexOf('http-equiv="Content-Security-Policy"');
    expect(meta, f).toBeGreaterThan(0);
    expect(meta, f).toBeLessThan(html.indexOf('<script'));
    expect(html, f).toContain("object-src 'none'");
    expect(html, f).not.toMatch(/\son[a-z]+="/); // attributs onclick / onerror refusés par la politique
  }
});

for (const [file, ready] of [
  ['index.html', '#stage .page'],
  ['atelier.html', '#atelier > *'],
  ['labo.html', '#labo > *'],
]) {
  test(`aucun refus de la politique au chargement — ${file}`, async ({ page }) => {
    await stubExternal(page);
    await recordViolations(page);
    await seed(page, 'default');
    await page.goto(`/${file}`);
    await expect(page.locator(ready).first()).toBeVisible();
    await expect(page.locator('#boot')).toBeHidden();
    await page.waitForLoadState('networkidle');
    expect(await violations(page)).toEqual([]);
  });
}

test('export PDF et aperçu 3D sans refus de la politique', async ({ page }) => {
  await stubExternal(page);
  await recordViolations(page);
  await seed(page, 'default');
  await page.goto('/index.html');
  await page.waitForSelector('#stage .page');
  await addBundle(page, 'pdfexport.js');
  const size = await page.evaluate(async (key) => {
    const { bytes } = await window.FSPDF.build(JSON.parse(localStorage.getItem(key)), 'bleed', { profile: 'x4' });
    return bytes.length;
  }, DOC_KEY);
  expect(size).toBeGreaterThan(10_000);
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('menuitem', { name: '3D preview' }).click();
  await expect(page.locator('.v3d')).toBeVisible();
  await expect(page.locator('.v3d-msg')).toBeHidden({ timeout: 60_000 }); // pages dessinées (foreignObject) et scène prête
  expect(await violations(page)).toEqual([]);
});

test('l’Atelier atteint l’API GitHub, pas un autre hôte', async ({ page }) => {
  await stubExternal(page); // l'API est simulée : seule compte la décision de la politique, prise avant le réseau
  await recordViolations(page);
  await seed(page, 'default');
  await page.goto('/atelier.html');
  await expect(page.locator('#boot')).toBeHidden();
  const r = await page.evaluate(async () => {
    const tryFetch = (u) =>
      fetch(u).then(
        (x) => x.status,
        () => 'refusé',
      );
    return {
      github: await tryFetch('https://api.github.com/repos/supershivas/factsheet-creator'),
      other: await tryFetch('https://example.com/'),
    };
  });
  expect(r).toEqual({ github: 200, other: 'refusé' });
  expect(await violations(page)).toEqual(['connect-src https://example.com/']);
});
