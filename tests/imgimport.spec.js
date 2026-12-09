const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Import d'image (src/imgimport.js) : réduction à 300 ppp pour la place visée en pleine largeur, contrôle avant import,
   avertissement de l'aperçu pour toute image sous 300 ppp à sa taille réelle. */

test('réduction : 300 ppp si la place occupait toute la largeur, proportions gardées, jamais agrandie', async ({ page }) => {
  await page.goto('/tests/blank.html');
  const r = await page.evaluate(() => {
    const { reduceFor, FULL_W, pppIn } = window.FSTEST.imgimport;
    const k = (iw, ih, scope, b) => Math.ceil(iw * reduceFor(iw, ih, FULL_W[scope], b) - 1e-6);
    return {
      full: FULL_W,
      width: k(4000, 2000, 'body', null), // largeur seule : 690 px × 300/96
      fit: k(4000, 2000, 'body', { w: 220, h: 110, fit: 'width' }),
      pano: k(4000, 1000, 'body', { w: 690, h: 517, fit: 'cover' }), // panorama recadré en 4:3 : sa hauteur fixe le besoin
      small: k(800, 600, 'body', null), // jamais agrandie
      logo: k(4000, 1200, 'header', { w: 138, h: 42, fit: 'contain' }), // page entière, marges comprises
      ppp: pppIn(2157, 1079, 690, 345, 'cover'),
    };
  });
  expect(r.full).toEqual({ body: 690, header: 794 });
  expect(r.width).toBe(2157);
  expect(r.fit).toBe(2157);
  expect(r.pano).toBe(4000);
  expect(r.small).toBe(800);
  expect(r.logo).toBe(2482);
  expect(r.ppp).toBe(300);
});

/* PNG de w × h px fabriqué dans la page */
async function png(page, w, h) {
  const b64 = await page.evaluate(
    ([w, h]) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      g.fillStyle = '#3a6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff';
      g.fillRect(w / 4, h / 4, w / 2, h / 2);
      return c.toDataURL('image/png').split(',')[1];
    },
    [w, h],
  );
  return { name: `test-${w}x${h}.png`, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}

/** Une sous-section d'une seule colonne image, pleine largeur, sélectionnée */
async function fullWidthImage(page) {
  await openApp(page, 'default');
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
    const sub = d.sections[0].subs[0];
    sub.layout = '1';
    delete sub.widths;
    sub.cols = [sub.cols[0]];
    Object.assign(sub.cols[0], { type: 'image', src: null, imgMode: 'fit' });
    localStorage.setItem('factsheet-creator-v1', JSON.stringify(d));
  });
  await page.reload();
  await page.waitForSelector('#stage .page');
  await page.locator('#stage .page:not(.ovf-clone) [data-sel="col:0:0:0"]').click();
  await expect(page.locator('#props').getByRole('button', { name: 'Import…' })).toBeVisible();
}
const storedSrc = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')).sections[0].subs[0].cols[0].src);
const sizeOf = (page, src) =>
  page.evaluate(
    (s) =>
      new Promise((res) => {
        const im = new Image();
        im.onload = () => res([im.naturalWidth, im.naturalHeight]);
        im.src = s;
      }),
    src,
  );

test('une grande image est réduite à 300 ppp pleine largeur, sans avertissement', async ({ page }) => {
  const errors = watchErrors(page);
  await fullWidthImage(page);
  const file = await png(page, 4000, 2000);
  await page.locator('#props input[type=file]').first().setInputFiles(file);
  await expect.poll(() => storedSrc(page)).toMatch(/^data:image\/png/);
  expect(await sizeOf(page, await storedSrc(page))).toEqual([2157, 1079]);
  await expect(page.locator('#props .img-quality')).toContainText(/2157 × 1079 px · 3\d\d dpi at the current size — enough for print/);
  await expect(page.locator('.warnings .img-warn')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('une image trop petite demande confirmation, puis l’aperçu la signale', async ({ page }) => {
  const errors = watchErrors(page);
  await fullWidthImage(page);
  const file = await png(page, 600, 300);
  /* refusée : rien ne change */
  await page.locator('#props input[type=file]').first().setInputFiles(file);
  const dlg = page.locator('dialog.modal[open]');
  /* colonne de 664 px (retrait de la section) : 600 px → 86 ppp */
  await expect(dlg).toContainText('600 × 300 px — 86 dpi');
  await expect(dlg).toContainText('2075 × 1038 px');
  await dlg.getByRole('button', { name: 'Cancel' }).click();
  expect(await storedSrc(page)).toBeNull();
  /* acceptée : gardée telle quelle, signalée sous la barre */
  await page.locator('#props input[type=file]').first().setInputFiles(file);
  await page.locator('dialog.modal[open]').getByRole('button', { name: 'Use anyway' }).click();
  await expect.poll(() => storedSrc(page)).toMatch(/^data:image\/png/);
  expect(await sizeOf(page, await storedSrc(page))).toEqual([600, 300]);
  const warn = page.locator('.warnings .img-warn');
  await expect(warn).toHaveCount(1);
  await expect(warn).toContainText('86 dpi');
  await expect(page.locator('#props .img-quality')).toContainText('blurry');
  /* « Aller à l'image » sélectionne la colonne */
  await page.locator('#stage .page:not(.ovf-clone) .hd').click();
  await warn.getByRole('button', { name: 'Go to the image' }).click();
  await expect(page.locator('#props .img-quality')).toBeVisible();
  expect(errors).toEqual([]);
});
