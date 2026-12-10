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
  await page.locator('#warnBadge').click(); // la liste des alertes s'ouvre depuis la pastille de la barre
  await warn.getByRole('button', { name: 'Go to the image' }).click();
  await expect(page.locator('#warnings')).toBeHidden(); // « Aller à… » referme la liste
  await expect(page.locator('#props .img-quality')).toBeVisible();
  expect(errors).toEqual([]);
});

/* ----- lot 2 : formats acceptés, SVG nettoyés ----- */
const EVIL_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 120 60" onload="alert(1)">' +
  '<script>alert(2)</script><rect width="120" height="60" fill="#36a" onclick="alert(3)"/>' +
  '<image href="https://evil.test/pixel.png" width="1" height="1"/>' +
  '<image xlink:href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==" width="10" height="10"/>' +
  '<a href="javascript:alert(4)"><circle cx="30" cy="30" r="10"/></a></svg>';

test('formats : HEIC, PDF, TIFF refusés avec un conseil ; type absent lu à l’extension', async ({ page }) => {
  await page.goto('/tests/blank.html');
  const r = await page.evaluate(() => {
    const { formatOf, refusal, ACCEPT } = window.FSTEST.imgimport;
    const f = (name, type = '') => new File(['x'], name, { type });
    return {
      png: formatOf(f('a.png', 'image/png')),
      avif: formatOf(f('a.avif', 'image/avif')),
      svgNoType: formatOf(f('logo.SVG')),
      jpgNoType: formatOf(f('photo.jpeg')),
      heic: formatOf(f('IMG_0001.HEIC', 'image/heic')),
      tiff: formatOf(f('scan.tif', 'image/tiff')),
      pdf: formatOf(f('logo.pdf', 'application/pdf')),
      heicMsg: refusal(f('IMG_0001.HEIC', 'image/heic')),
      pdfMsg: refusal(f('logo.pdf', 'application/pdf')),
      accept: ACCEPT,
    };
  });
  expect([r.png, r.avif, r.jpgNoType]).toEqual(['raster', 'raster', 'raster']);
  expect(r.svgNoType).toBe('svg');
  expect([r.heic, r.tiff, r.pdf]).toEqual([null, null, null]);
  expect(r.heicMsg).toMatch(/\(HEIC\)/);
  expect(r.heicMsg).toMatch(/JPEG/);
  expect(r.pdfMsg).toMatch(/SVG/);
  expect(r.accept).not.toMatch(/image\/\*/);
  expect(r.accept).toMatch(/image\/svg\+xml/);
});

test('SVG nettoyé : ni script ni ressource externe, image incorporée gardée, taille tirée du viewBox, sans changer un SVG propre', async ({
  page,
}) => {
  await page.goto('/tests/blank.html');
  const r = await page.evaluate((evil) => {
    const { cleanSvgSrc, svgText, svgDataUrl } = window.FSTEST.svgimage;
    const { defaultDoc, migrate } = window.FSTEST;
    const dirty = svgDataUrl(evil);
    const once = cleanSvgSrc(dirty),
      twice = cleanSvgSrc(once),
      text = svgText(once);
    /* à la lecture d'un document : colonne, logo, image du header */
    const j = JSON.parse(JSON.stringify(defaultDoc()));
    const col = j.sections[0].subs[0].cols[0];
    col.type = 'image';
    col.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(evil);
    j.header.logos.mono = dirty;
    j.header.images.push({ id: 'img-evil', name: 'evil', src: dirty }, { id: 'img-bad', name: 'bad', src: 'data:image/svg+xml,<oops' });
    const d = migrate(j);
    const all = [d.sections[0].subs[0].cols[0].src, d.header.logos.mono, ...d.header.images.map((i) => i.src)]
      .filter((s) => /^data:image\/svg/.test(s))
      .map(svgText)
      .join('\n');
    /* un SVG propre garde sa chaîne ; un SVG dont le seul défaut est un gestionnaire `on…` est bien réécrit */
    const clean = svgDataUrl('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'),
      onlyHandler = cleanSvgSrc(
        svgDataUrl('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" onload="alert(1)"><rect width="10" height="10"/></svg>'),
      );
    return {
      text,
      untouched: cleanSvgSrc(clean) === clean,
      onlyHandler: svgText(onlyHandler),
      stable: once === twice,
      docEvil: /script|onload|onclick|evil\.test|javascript:/i.test(all),
      kept: d.header.images.some((i) => i.id === 'img-evil'),
      dropped: !d.header.images.some((i) => i.id === 'img-bad'),
    };
  }, EVIL_SVG);
  expect(r.text).not.toMatch(/<script|onload|onclick|evil\.test|javascript:/i);
  expect(r.text).toMatch(/data:image\/png;base64/); // image incorporée gardée
  expect(r.text).toMatch(/width="120"/);
  expect(r.text).toMatch(/height="60"/);
  expect(r.stable).toBe(true);
  expect(r.untouched).toBe(true);
  expect(r.onlyHandler).not.toMatch(/onload/);
  expect(r.docEvil).toBe(false);
  expect(r.kept && r.dropped).toBe(true);
});

test('import : un SVG est nettoyé, une photo HEIC est refusée avec un conseil', async ({ page }) => {
  const errors = watchErrors(page);
  await fullWidthImage(page);
  /* HEIC (type que Chrome ne lit pas) : message, rien ne change */
  await page
    .locator('#props input[type=file]')
    .first()
    .setInputFiles({ name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: Buffer.from('not really heic') });
  const dlg = page.locator('dialog.modal[open]');
  await expect(dlg).toContainText('Unsupported format (HEIC)');
  await expect(dlg).toContainText('export it as JPEG');
  await dlg.getByRole('button', { name: 'OK' }).click();
  expect(await storedSrc(page)).toBeNull();
  /* SVG : gardé en vectoriel, nettoyé */
  await page
    .locator('#props input[type=file]')
    .first()
    .setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(EVIL_SVG) });
  await expect.poll(() => storedSrc(page)).toMatch(/^data:image\/svg\+xml;base64,/);
  const text = await page.evaluate(
    (s) => new TextDecoder().decode(Uint8Array.from(atob(s.split(',')[1]), (c) => c.charCodeAt(0))),
    await storedSrc(page),
  );
  expect(text).not.toMatch(/<script|onload|evil\.test|javascript:/i);
  await expect(page.locator('#stage .page:not(.ovf-clone) [data-sel="col:0:0:0"] img')).toHaveJSProperty('naturalWidth', 120);
  expect(errors).toEqual([]);
});

/* ----- lot 3 : glisser-déposer et coller une image ----- */
/** DataTransfer de la page portant une image PNG de w × h px (glisser ou presse-papiers) */
const pngTransfer = (page, w, h, name = 'drop.png') =>
  page.evaluateHandle(
    async ([w, h, name]) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d').fillRect(0, 0, w, h);
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const dt = new DataTransfer();
      dt.items.add(new File([blob], name, { type: 'image/png' }));
      return dt;
    },
    [w, h, name],
  );
const stored = (page, fn) => page.evaluate(`(${fn})(JSON.parse(localStorage.getItem('factsheet-creator-v1')))`);

test('glisser : une image déposée sur sa colonne s’y place ; ailleurs, le dépôt est expliqué', async ({ page }) => {
  const errors = watchErrors(page);
  await fullWidthImage(page);
  const col = page.locator('#stage .page:not(.ovf-clone) [data-sel="col:0:0:0"]');
  const dt = await pngTransfer(page, 3000, 1500);
  /* survol : la place est cernée */
  await col.dispatchEvent('dragover', { dataTransfer: dt });
  await expect(col).toHaveClass(/img-drop/);
  await col.dispatchEvent('drop', { dataTransfer: dt });
  await expect.poll(() => storedSrc(page)).toMatch(/^data:image\/png/);
  await expect(col).not.toHaveClass(/img-drop/);
  await expect(page.locator('#props .img-quality')).toContainText('2157 × 1079 px');
  /* une colonne de texte n'est pas une place d'image */
  const text = page.locator('#stage .page:not(.ovf-clone) .col[data-sel^="col:"]', { has: page.locator('.rich') }).first();
  await text.dispatchEvent('drop', { dataTransfer: await pngTransfer(page, 40, 40) });
  const dlg = page.locator('dialog.modal[open]');
  await expect(dlg).toContainText('Drop the image on an image column, a card, the logo or the header image.');
  await dlg.getByRole('button', { name: 'OK' }).click();
  expect(errors).toEqual([]);
});

test('glisser : le logo du header est remplacé (version affichée)', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  const logo = page.locator('#stage .page:not(.ovf-clone) .hd-logo');
  await logo.dispatchEvent('drop', { dataTransfer: await pngTransfer(page, 600, 180, 'logo.png') });
  await expect.poll(() => stored(page, (d) => d.header.logos[d.header.logoVariant || 'default'].slice(0, 15))).toBe('data:image/png;');
  await expect(logo).toHaveAttribute('src', /^data:image\/png/);
  expect(errors).toEqual([]);
});

test('coller : une image du presse-papiers va à la colonne sélectionnée, ou dit quoi sélectionner', async ({ page }) => {
  const errors = watchErrors(page);
  await fullWidthImage(page);
  const paste = (dt) =>
    page.evaluate((dt) => document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true })), dt);
  await paste(await pngTransfer(page, 2500, 1250, 'image.png'));
  await expect.poll(() => storedSrc(page)).toMatch(/^data:image\/png/);
  /* sélection qui n'accepte pas d'image : une section */
  await page.locator('#stage .page:not(.ovf-clone) .sec[data-sel="sec:1"]').click({ position: { x: 4, y: 4 } });
  await paste(await pngTransfer(page, 40, 40));
  const dlg = page.locator('dialog.modal[open]');
  await expect(dlg).toContainText('first select an image column, a card or the header');
  await dlg.getByRole('button', { name: 'OK' }).click();
  expect(errors).toEqual([]);
});

test('glisser sur le champ image du panneau', async ({ page }) => {
  const errors = watchErrors(page);
  await fullWidthImage(page);
  await expect(page.locator('#props .img-pick')).toContainText('Or drop an image on the preview, or paste it');
  await page.locator('#props .img-pick').dispatchEvent('drop', { dataTransfer: await pngTransfer(page, 3000, 1500) });
  await expect.poll(() => storedSrc(page)).toMatch(/^data:image\/png/);
  expect(errors).toEqual([]);
});

/* ----- lot 4 : cadrage d'une image recadrée, image déjà dans le document ----- */
/** Une colonne image pleine largeur en format fixe 16:9, sélectionnée */
async function croppedImage(page) {
  await openApp(page, 'default');
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
    const sub = d.sections[0].subs[0];
    sub.layout = '1';
    delete sub.widths;
    sub.cols = [sub.cols[0]];
    Object.assign(sub.cols[0], { type: 'image', src: null, imgMode: 'ratio', ratio: '16:9' });
    localStorage.setItem('factsheet-creator-v1', JSON.stringify(d));
  });
  await page.reload();
  await page.waitForSelector('#stage .page');
  await page.locator('#stage .page:not(.ovf-clone) [data-sel="col:0:0:0"]').click();
}
const storedPos = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')).sections[0].subs[0].cols[0].imgPos || null);

test('cadrage : la zone gardée se glisse ou se règle au clavier, Échap annule, l’aperçu et le document suivent', async ({ page }) => {
  const errors = watchErrors(page);
  await croppedImage(page);
  /* image en hauteur dans un cadre 16:9 : seul le cadrage vertical a un sens */
  await page
    .locator('#props input[type=file]')
    .first()
    .setInputFiles(await png(page, 3000, 6000));
  const pic = page.locator('#props .img-frame .frame-pic');
  await expect(pic).toBeVisible();
  const img = page.locator('#stage .page:not(.ovf-clone) [data-sel="col:0:0:0"] img');
  /* clavier : pas de 5 %, Maj = 10 % ; l'horizontal reste centré */
  await pic.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => storedPos(page)).toEqual({ x: 50, y: 65 });
  await expect(img).toHaveCSS('object-position', '50% 65%');
  /* glisser tout en haut, puis Échap : retour à 65 % */
  const box = await pic.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 1, { steps: 4 });
  await expect.poll(() => storedPos(page)).toEqual({ x: 50, y: 0 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect.poll(() => storedPos(page)).toEqual({ x: 50, y: 65 });
  /* glisser tout en bas, relâché : gardé */
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 1, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => storedPos(page)).toEqual({ x: 50, y: 100 });
  await expect(img).toHaveCSS('object-position', '50% 100%');
  /* Centrer : le cadrage disparaît du document */
  await page.locator('#props .img-frame').getByRole('button', { name: 'Center the image' }).click();
  await expect.poll(() => storedPos(page)).toBeNull();
  expect(errors).toEqual([]);
});

test('cadrage : absent quand l’image n’est pas recadrée ; borné à la lecture du document', async ({ page }) => {
  const errors = watchErrors(page);
  await fullWidthImage(page); // « ajustée » : l'image entière est montrée
  await page
    .locator('#props input[type=file]')
    .first()
    .setInputFiles(await png(page, 3000, 1500));
  await expect.poll(() => storedSrc(page)).toMatch(/^data:image\/png/);
  await expect(page.locator('#props .img-pick')).toBeVisible();
  await expect(page.locator('#props .img-frame')).toBeHidden();
  expect(errors).toEqual([]);
  /* migrate : valeurs bornées, centré ou illisible = absent, carte comprise */
  await page.goto('/tests/blank.html');
  const r = await page.evaluate(() => {
    const { defaultDoc, migrate } = window.FSTEST;
    const j = JSON.parse(JSON.stringify(defaultDoc()));
    const cols = j.sections[0].subs[0].cols;
    const pos = [{ x: 140, y: -3.4 }, { x: 50, y: 50 }, 'n’importe quoi'];
    cols.forEach((c, i) => (c.imgPos = pos[i % 3]));
    if (cols[0].card) cols[0].card.imgPos = { x: '20', y: 80.6 };
    const d = migrate(j);
    return d.sections[0].subs[0].cols.map((c) => [c.imgPos ?? null, c.card ? (c.card.imgPos ?? null) : 'no-card']);
  });
  expect(r[0][0]).toEqual({ x: 100, y: 0 });
  if (r[0][1] !== 'no-card') expect(r[0][1]).toEqual({ x: 20, y: 81 });
  if (r[1]) expect(r[1][0]).toBeNull();
  if (r[2]) expect(r[2][0]).toBeNull();
});

test('« Choisir… » : une image déjà dans le document se réutilise telle quelle', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  const pngUrl = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 3000;
    c.height = 1500;
    c.getContext('2d').fillRect(0, 0, 3000, 1500);
    return c.toDataURL('image/png');
  });
  await page.evaluate((src) => {
    const d = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
    const sub = d.sections[0].subs[0];
    sub.layout = '1-1';
    delete sub.widths;
    sub.cols = [
      { ...sub.cols[0], type: 'image', src, imgMode: 'fit' },
      { ...sub.cols[0], type: 'image', src: null, imgMode: 'fit' },
    ];
    localStorage.setItem('factsheet-creator-v1', JSON.stringify(d));
  }, pngUrl);
  await page.reload();
  await page.waitForSelector('#stage .page');
  await page.locator('#stage .page:not(.ovf-clone) [data-sel="col:0:0:1"]').click();
  await page.locator('#props').getByRole('button', { name: 'Choose an image already in the document or in the repository' }).click();
  const dlg = page.locator('dialog.assets-dlg[open]');
  await expect(dlg).toContainText('In this document');
  await dlg.locator('.assetfolder', { hasText: 'In this document' }).locator('.imgtile-pic').first().click();
  await expect(dlg).toHaveCount(0);
  const same = await page.evaluate(() => {
    const cols = JSON.parse(localStorage.getItem('factsheet-creator-v1')).sections[0].subs[0].cols;
    return cols[1].src === cols[0].src;
  });
  expect(same).toBe(true);
  expect(errors).toEqual([]);
});
