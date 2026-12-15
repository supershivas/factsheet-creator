const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Compression des images (R8, src/imgcompress.js, src/editor/compress-ui.js) : format choisi d'après le contenu à l'import,
   proposition pour les images déjà gardées (annulable), avertissement de stockage presque plein. */

/* Image fabriquée dans la page : 'photo' (bruit et dégradés, sans transparence), 'flat' (aplats), 'alpha' (photo détourée) */
const makeUrl = (page, kind, w, h) =>
  page.evaluate(
    ([kind, w, h]) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      if (kind === 'flat') {
        g.fillStyle = '#36a';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#fc0';
        g.fillRect(w / 4, h / 4, w / 2, h / 2);
      } else {
        const im = g.createImageData(w, h);
        let s = 7;
        for (let i = 0, p = 0; p < w * h; p++, i += 4) {
          s = (s * 1103515245 + 12345) & 0x7fffffff;
          const x = p % w,
            y = (p / w) | 0,
            n = (s >> 16) % 40;
          im.data[i] = (x * 255) / w + n;
          im.data[i + 1] = (y * 255) / h + n;
          im.data[i + 2] = 128 + n;
          im.data[i + 3] = kind === 'alpha' && x < w / 3 ? 0 : 255;
        }
        g.putImageData(im, 0, 0);
      }
      return c.toDataURL('image/png');
    },
    [kind, w, h],
  );
const dimsOf = (page, src) =>
  page.evaluate(
    (s) =>
      new Promise((res) => {
        const im = new Image();
        im.onload = () => res([im.naturalWidth, im.naturalHeight]);
        im.src = s;
      }),
    src,
  );

test('import : une photo en PNG devient un JPEG plus léger ; transparence et aplats restent en PNG ; dimensions inchangées', async ({
  page,
}) => {
  await page.goto('/tests/blank.html');
  const out = {};
  for (const kind of ['photo', 'flat', 'alpha']) {
    const url = await makeUrl(page, kind, 1200, 800);
    out[kind] = await page.evaluate(async (url) => {
      const { imgimport } = window.FSTEST;
      const im = new Image();
      await new Promise((r) => {
        im.onload = r;
        im.src = url;
      });
      const src = imgimport.shrink(im, 'image/png', 1);
      return { fmt: /^data:image\/(\w+)/.exec(src)[1], before: url.length, after: src.length, src };
    }, url);
    expect(await dimsOf(page, out[kind].src)).toEqual([1200, 800]);
  }
  expect(out.photo.fmt).toBe('jpeg');
  expect(out.photo.after).toBeLessThan(out.photo.before * 0.5);
  expect(out.flat.fmt).toBe('png');
  expect(out.alpha.fmt).toBe('png');
  /* transparence gardée : le premier pixel reste transparent */
  const a = await page.evaluate(
    (s) =>
      new Promise((res) => {
        const im = new Image();
        im.onload = () => {
          const c = document.createElement('canvas');
          c.width = im.naturalWidth;
          c.height = im.naturalHeight;
          const g = c.getContext('2d');
          g.drawImage(im, 0, 0);
          res(g.getImageData(0, 0, 1, 1).data[3]);
        };
        im.src = s;
      }),
    out.alpha.src,
  );
  expect(a).toBe(0);
  /* réduite (définition visée) : toujours compressée selon son contenu */
  const reduced = await page.evaluate(
    async (url) => {
      const im = new Image();
      await new Promise((r) => {
        im.onload = r;
        im.src = url;
      });
      return window.FSTEST.imgimport.shrink(im, 'image/png', 0.5).slice(0, 16);
    },
    await makeUrl(page, 'photo', 1200, 800),
  );
  expect(reduced).toBe('data:image/jpeg;');
});

test('images déjà gardées : proposées à la compression avec le gain, annulable pour le document ouvert', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  const big = await makeUrl(page, 'photo', 1400, 900);
  await page.evaluate((src) => {
    const d = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
    const sub = d.sections[0].subs[0];
    sub.layout = '1';
    delete sub.widths;
    sub.cols = [Object.assign(sub.cols[0], { type: 'image', src, imgMode: 'fit' })];
    localStorage.setItem('factsheet-creator-v1', JSON.stringify(d));
  }, big);
  await page.reload();
  await page.waitForSelector('#stage .page img');
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')).sections[0].subs[0].cols[0].src);

  await page.locator('.app-menus').getByText('Edit', { exact: true }).click();
  await page.getByRole('menuitem', { name: 'Compress images…' }).click();
  const dlg = page.locator('dialog.cmp-dlg[open]');
  await expect(dlg).toContainText('Estimated saving');
  await expect(dlg).toContainText(/This document — 1 image\(s\): .* → .* \(−\d+%\)/);
  await dlg.getByRole('button', { name: 'This document only' }).click();
  await expect(dlg).toHaveCount(0);
  await expect.poll(stored).toMatch(/^data:image\/jpeg/);
  const after = await stored();
  expect(after.length).toBeLessThan(big.length * 0.5);
  expect(await dimsOf(page, after)).toEqual([1400, 900]);
  await expect(page.locator('.fs-toast')).toContainText('Images compressed');

  /* Annuler rétablit l'image d'origine */
  await page.locator('.fs-toast button').click();
  await expect.poll(stored).toBe(big);

  /* rien à gagner une fois compressée : la fenêtre le dit */
  await page.locator('.app-menus').getByText('Edit', { exact: true }).click();
  await page.getByRole('menuitem', { name: 'Compress images…' }).click();
  await dlg.getByRole('button', { name: 'Compress everything' }).click();
  await expect.poll(stored).toMatch(/^data:image\/jpeg/);
  await page.locator('.app-menus').getByText('Edit', { exact: true }).click();
  await page.getByRole('menuitem', { name: 'Compress images…' }).click();
  await expect(dlg).toContainText('Nothing to gain');
  await dlg.getByRole('button', { name: 'OK' }).click();
  expect(errors).toEqual([]);
});

test('stockage presque plein : bouton dans la barre des onglets et sur l’accueil, qui ouvre la compression', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    if (navigator.storage) navigator.storage.estimate = async () => ({ usage: 85e6, quota: 100e6 });
  });
  await openApp(page, 'default');
  const full = page.locator('.fs-ws-full');
  await expect(full).toBeVisible();
  await expect(full).toContainText('Storage 85% full');
  await full.click();
  const dlg = page.locator('dialog.cmp-dlg[open]');
  await expect(dlg).toContainText('Storage almost full (85%');
  await dlg.getByRole('button', { name: /Cancel|OK/ }).click();
  await page.locator('.fs-tab-home').click();
  await expect(page.locator('.fh-full')).toBeVisible();
  await page.locator('.fh-full').getByRole('button', { name: 'Compress images…' }).click();
  await expect(dlg).toBeVisible();
  expect(errors).toEqual([]);
});
