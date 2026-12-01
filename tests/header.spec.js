/* Header : position verticale du texte dans son cadre (`header.textY`), l'image et le logo ne bougent pas. */
const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

const pos = (page) =>
  page.evaluate(() => {
    const hd = document.querySelector('#stage .page:not(.ovf-clone) .hd'),
      k = hd.getBoundingClientRect().height / hd.offsetHeight,
      top = (sel) => (hd.querySelector(sel).getBoundingClientRect().top - hd.getBoundingClientRect().top) / k;
    return { text: top('.hd-text'), logo: top('.hd-logo') };
  });

test('header : texte déplacé verticalement par le curseur, logo immobile, retour à 0, valeur bornée à l’ouverture', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  const before = await pos(page);
  await page
    .locator('#tree .tn', { hasText: /Header/i })
    .first()
    .click();
  const num = page.locator('#hdTextY');
  await num.fill('-12');
  await expect.poll(async () => Math.round((await pos(page)).text - before.text)).toBe(-12);
  expect(Math.round((await pos(page)).logo - before.logo)).toBe(0);
  await page
    .locator('#props .f', { has: page.locator('label[for=hdTextY]') })
    .getByRole('button')
    .first()
    .click(); // ↺
  await expect.poll(async () => Math.round((await pos(page)).text - before.text)).toBe(0);
  expect(errors).toEqual([]);
});

test('header : textY borné par migrate', async ({ page }) => {
  await page.goto('/tests/blank.html');
  const out = await page.evaluate(() => {
    const F = window.FSTEST,
      m = (v) => {
        const d = F.defaultDoc();
        d.header.textY = v;
        return F.migrate(JSON.parse(JSON.stringify(d))).header.textY;
      };
    return [m(-200), m(12.4), m('x'), m(0)];
  });
  expect(out).toEqual([-40, 12, undefined, undefined]);
});

/* Image de fond du header : définition contrôlée à l'import (avertissement sous 300 ppp), posée sous le texte, fond perdu au PDF */
test('header : image de fond importée avec contrôle de définition, rendue et exportée', async ({ page }) => {
  const { addBundle, DOC_KEY } = require('./helpers');
  const errors = watchErrors(page);
  await openApp(page, 'default');
  const png = (w, h) =>
    page.evaluate(
      ([w, h]) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d');
        g.fillStyle = '#3a6ea5';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#f2c94c';
        g.fillRect(0, 0, w / 2, h / 2);
        return c.toDataURL('image/png').split(',')[1];
      },
      [w, h],
    );
  const small = Buffer.from(await png(600, 180), 'base64'),
    big = Buffer.from(await png(2800, 900), 'base64');
  await page
    .locator('#tree .tn', { hasText: /Header/i })
    .first()
    .click();
  const card = page.locator('#props .pp-card', { hasText: 'Background image' });
  // image trop petite : avertissement, puis « Utiliser quand même »
  let chooser = page.waitForEvent('filechooser');
  await card.getByRole('switch').click();
  await (await chooser).setFiles({ name: 'petite.png', mimeType: 'image/png', buffer: small });
  const dlg = page.locator('dialog.modal[open]');
  await expect(dlg).toContainText(/\d{4} × 786 px/);
  await dlg.getByRole('button', { name: 'Use anyway' }).click();
  await expect(page.locator('#stage .page:not(.ovf-clone) .hd img.hd-bgimg')).toHaveCount(1);
  await expect(page.locator('#props .hdbg-q')).toContainText('too low');
  // image suffisante : pas d'avertissement, réduite à 300 ppp
  chooser = page.waitForEvent('filechooser');
  await page.locator('#props').getByRole('button', { name: 'Replace…' }).click();
  await (await chooser).setFiles({ name: 'grande.png', mimeType: 'image/png', buffer: big });
  await expect(page.locator('#props .hdbg-q')).toContainText('enough for print');
  await expect(page.locator('dialog.modal[open]')).toHaveCount(0);
  const bi = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).header.bgImage, DOC_KEY);
  expect(bi.w).toBeLessThanOrEqual(2800);
  expect(bi.h).toBeGreaterThanOrEqual(786);
  // export PDF avec fond perdu
  await addBundle(page, 'pdfexport.js');
  const n = await page.evaluate(async (key) => {
    const doc = JSON.parse(localStorage.getItem(key));
    const { bytes } = await window.FSPDF.build(doc, 'bleed', { profile: 'x1a' });
    return bytes.length;
  }, DOC_KEY);
  expect(n).toBeGreaterThan(20000);
  expect(errors).toEqual([]);
});

test('header : image de fond distante refusée par migrate', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const H = await page.evaluate(() => {
    const d = window.FSTEST.defaultDoc();
    d.header.bgImage = { src: 'https://evil.example/pixel.png', w: 10, h: 10 };
    d.header.bgImageOn = true;
    return window.FSTEST.migrate(JSON.parse(JSON.stringify(d))).header;
  });
  expect(H.bgImage).toBeUndefined();
  expect(H.bgImageOn).toBeUndefined();
});
