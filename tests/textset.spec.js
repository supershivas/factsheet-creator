const { test, expect } = require('@playwright/test');
const { stubExternal, watchErrors, seed, openApp } = require('./helpers');

/* Menu Texte : taille de tous les textes, crans d'interlignage (grille de 1,5 px), césure partout, retour au gabarit (doc.textSet). */
async function load(page, patch = '') {
  await stubExternal(page);
  await seed(page, 'default');
  await page.evaluate((src) => {
    const k = 'factsheet-creator-v1',
      d = JSON.parse(localStorage.getItem(k));
    new Function('d', src)(d);
    localStorage.setItem(k, JSON.stringify(d));
  }, patch);
  await page.goto('/index.html');
  await page.waitForSelector('.page-recto');
  await page.waitForTimeout(400);
}
const pick = async (page, item) => {
  await page.locator('.menu-btn', { hasText: /^Text$/ }).click();
  await page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: item }).first().click();
  await page.waitForTimeout(300);
};
/* carte « Styles de paragraphe » du document (menu Texte › Styles de paragraphe…) */
const stylesCard = async (page) => {
  await pick(page, 'Paragraph styles');
  const c = page.locator('#props [data-card-id="doc-styles"]');
  await expect(c.locator('.dst-row[data-style=body]')).toBeVisible();
  return c;
};
/* fenêtre d'un style, ouverte depuis la carte */
const styleDialog = async (page, k) => {
  const c = await stylesCard(page);
  await c.locator(`.dst-row[data-style=${k}]`).click();
  const dlg = page.locator('dialog.tsd');
  await expect(dlg).toBeVisible();
  return dlg;
};
const fillTab = async (loc, v) => {
  await loc.fill(String(v));
  await loc.press('Tab');
};
/* interlignage de tout le document : carte « Styles de paragraphe » */
const lineSpacing = async (page, label) => {
  await stylesCard(page);
  await page
    .locator('#props .f', { hasText: 'Line spacing' })
    .locator('button', { hasText: new RegExp('^' + label + '$') })
    .click();
  await page.waitForTimeout(300);
};
/* « Appliquer aux » : cases de la carte des styles (chaque case = une étape d'historique) */
const applyTo = async (page, changes) => {
  await stylesCard(page);
  for (const [k, on] of Object.entries(changes)) {
    await page.locator(`#props #docOn-${k}`).setChecked(on);
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(300);
};
/* corps et interlignage (px) du premier paragraphe courant, d'un titre de section et du titre du header */
const sizes = (page) =>
  page.evaluate(() => {
    const pg = document.querySelector('.page-recto:not(.ovf-clone)'),
      cs = (sel) => {
        const e = pg.querySelector(sel);
        const c = getComputedStyle(e);
        return { fs: parseFloat(c.fontSize), lh: parseFloat(c.lineHeight) };
      };
    return {
      body: cs('.rich p:not([class])'),
      sec: cs('.sec-title'),
      title: cs('.hd-title'),
      hyph: pg.classList.contains('hyph'),
      lang: pg.lang,
    };
  });

test('taille des textes, interlignage, césure et réinitialisation', async ({ page }) => {
  const errors = watchErrors(page);
  await load(page);
  const s0 = await sizes(page);
  expect(s0.body).toEqual({ fs: 16, lh: 21 }); // 12 pt / 21 px
  await pick(page, 'Smaller text');
  await pick(page, 'Smaller text');
  let s = await sizes(page);
  expect(s.body.fs).toBeCloseTo(14.4, 1); // 10,8 pt
  expect(s.body.lh).toBe(19.5); // 18,9 → grille de 1,5 px
  expect(s.sec.fs).toBeCloseTo(s0.sec.fs * 0.9, 0);
  expect(s.title).toEqual(s0.title); // le header ne bouge jamais
  await lineSpacing(page, 'Tight');
  s = await sizes(page);
  expect(s.body.lh).toBe(18); // un cran de 1,5 px
  await pick(page, 'Automatic hyphenation everywhere');
  s = await sizes(page);
  expect(s.hyph).toBe(true);
  expect(s.lang).toBe('en');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')).textSet);
  expect(saved).toEqual({ scale: 0.9, lead: -1, hyph: true, styles: {}, skip: [] });
  await pick(page, 'Reset text settings');
  s = await sizes(page);
  expect(s.body).toEqual(s0.body);
  expect(s.hyph).toBe(false);
  await page.locator('.menu-btn', { hasText: /^Text$/ }).click();
  await expect(page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'Reset text settings' })).toBeDisabled();
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

test('taille choisie à la main et chiffres clés suivent l’échelle ; réglage invalide ramené au gabarit', async ({ page }) => {
  const errors = watchErrors(page);
  await load(
    page,
    `const c = d.sections.flatMap((x) => x.subs).flatMap((x) => x.cols).find((x) => x.type === 'text');
     c.adv = { s: 10 };
     d.textSet = { scale: 0.8, lead: 'x', hyph: 1 };`,
  );
  const r = await page.evaluate(() => {
    const pg = document.querySelector('.page-recto:not(.ovf-clone)'),
      p = [...pg.querySelectorAll('.rich p')].find((e) => e.style.fontSize),
      c = getComputedStyle(p),
      plain = getComputedStyle(
        [...pg.querySelectorAll('.rich p:not([class])')].find((e) => !e.closest('.rich[style*="font"]') && !e.style.fontSize),
      );
    return {
      fs: parseFloat(c.fontSize),
      lh: parseFloat(c.lineHeight),
      bodyLh: parseFloat(plain.lineHeight),
      hyph: pg.classList.contains('hyph'),
    };
  });
  expect(r.fs).toBeCloseTo((10 * 0.8 * 4) / 3, 1); // 8 pt
  expect(r.lh % 1.5).toBe(0);
  expect(r.bodyLh).toBe(16.5); // 21 × 0,8 = 16,8 → 16,5 ; cran invalide = interlignage normal
  expect(r.hyph).toBe(false);
  expect(errors).toEqual([]);
});

/* Carte « Styles de paragraphe » et fenêtre d'un style : aperçu en direct sans toucher au document, Appliquer = une étape
   d'historique, Échap annule */
const docTextSet = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')).textSet);
test('styles de paragraphe : carte, aperçu, appliquer, annuler, revenir au gabarit', async ({ page }) => {
  const errors = watchErrors(page);
  await load(page);
  const s0 = await sizes(page);
  const card = await stylesCard(page);
  await expect(card.locator('[data-style=overline], [data-style=title], [data-style=subtitle]')).toHaveCount(0); // pas de header
  await expect(card.locator('.dst-row[data-style=body] .dst-uses')).toContainText('in the document');
  await expect(card.locator('.dst-row[data-style=figureSm]')).toBeHidden(); // inutilisé et non modifié
  let dlg = await styleDialog(page, 'body');
  await expect(dlg.locator('.tsd-page')).toHaveCount(2);
  const size = () => dlg.locator('.pp-stepper input').first();
  await fillTab(size(), 10);
  await page.waitForTimeout(300);
  let s = await sizes(page);
  expect(s.body.fs).toBeCloseTo((10 * 4) / 3, 1);
  expect(s.body.lh).toBe(18); // 21 × 10/12 = 17,5 → 18
  expect(s.title).toEqual(s0.title);
  expect((await docTextSet(page)).styles).toEqual({}); // aperçu seulement
  await expect(dlg).toHaveClass(/\bmod\b/);
  /* Échap : rien n'a changé */
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);
  await page.waitForTimeout(300);
  expect((await sizes(page)).body).toEqual(s0.body);
  /* Appliquer */
  dlg = await styleDialog(page, 'body');
  await fillTab(size(), 10);
  await dlg.getByRole('button', { name: 'Apply' }).click();
  await expect(dlg).toHaveCount(0);
  dlg = await styleDialog(page, 'source');
  await fillTab(dlg.locator('.pp-stepper input').nth(1), 7.5);
  await dlg.getByRole('button', { name: 'Apply' }).click();
  await page.waitForTimeout(400);
  expect((await docTextSet(page)).styles).toEqual({ body: { size: 10 }, source: { lh: 10.5 } });
  s = await sizes(page);
  expect(s.body.fs).toBeCloseTo((10 * 4) / 3, 1);
  await expect(page.locator('#props .dst-row[data-style=body]')).toHaveClass(/mod/);
  /* une étape d'historique par fenêtre */
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
  await page.waitForTimeout(400);
  expect((await docTextSet(page)).styles).toEqual({ body: { size: 10 } });
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Shift+z' : 'Control+y');
  await page.waitForTimeout(400);
  /* retour au gabarit d'un style */
  dlg = await styleDialog(page, 'body');
  await dlg.locator('.tsd-reset').click();
  await expect(dlg).not.toHaveClass(/\bmod\b/);
  await dlg.getByRole('button', { name: 'Apply' }).click();
  await page.waitForTimeout(400);
  expect((await docTextSet(page)).styles).toEqual({ source: { lh: 10.5 } });
  /* tout rétablir */
  await page.locator('#props .dst-resetall').click();
  await page.waitForTimeout(400);
  expect((await docTextSet(page)).styles).toEqual({});
  await expect(page.locator('#props .dst-resetall')).toBeDisabled();
  expect(errors).toEqual([]);
});

/* Police, couleur, interlettrage, espaces d'un style : sur les paragraphes de ce style ; la couleur cède à celle d'une colonne */
test('styles de paragraphe : police, couleur, interlettrage et espaces', async ({ page }) => {
  const errors = watchErrors(page);
  await load(
    page,
    `const cols = d.sections.flatMap((x) => x.subs).flatMap((x) => x.cols).filter((x) => x.type === 'text');
     cols[0].text = 'Premier paragraphe\\nDeuxième paragraphe\\n@source Source du bloc';
     cols[1].text = 'Texte coloré par la colonne';
     cols[1].fg = 'accent';`,
  );
  const dlg = await styleDialog(page, 'body');
  await dlg.locator('.tsd-font button[data-f=serif]').click();
  await dlg.locator('.cs').click();
  await page.locator('.cs-pop .cs-opt').nth(1).click(); // première couleur de la palette
  await fillTab(dlg.locator('.pp-stepper input').nth(2), 20); // interlettrage
  await fillTab(dlg.locator('.pp-stepper input').nth(3), 12); // espace avant
  await fillTab(dlg.locator('.pp-stepper input').nth(4), 9); // espace après
  await dlg.getByRole('button', { name: 'Apply' }).click();
  await page.waitForTimeout(400);
  const st = (await docTextSet(page)).styles.body;
  expect(st).toMatchObject({ f: 'serif', ls: 20, before: 12, after: 9 });
  expect(typeof st.color).toBe('string');
  const r = await page.evaluate((color) => {
    const pg = document.querySelector('.page-recto:not(.ovf-clone)');
    const ps = [...pg.querySelectorAll('.rich p:not([class])')];
    const a = ps.find((p) => p.textContent === 'Premier paragraphe'),
      b = ps.find((p) => p.textContent === 'Deuxième paragraphe'),
      c = ps.find((p) => p.textContent.startsWith('Texte coloré')),
      src = [...pg.querySelectorAll('.rich .p-source')].find((p) => p.textContent === 'Source du bloc');
    const cs = (e) => getComputedStyle(e);
    const probe = document.createElement('span');
    probe.style.color = `var(--c-${color})`;
    pg.append(probe);
    const want = cs(probe).color;
    probe.remove();
    return {
      font: cs(a).fontFamily,
      ls: parseFloat(cs(a).letterSpacing) / parseFloat(cs(a).fontSize),
      firstTop: parseFloat(cs(a).marginTop),
      secondTop: parseFloat(cs(b).marginTop),
      afterA: parseFloat(cs(a).marginBottom),
      colorA: cs(a).color,
      colorC: cs(c).color,
      colColor: cs(c.closest('[data-sel]')).color,
      srcFont: cs(src).fontFamily,
      lastAfter: parseFloat(cs(b).marginBottom),
      want,
    };
  }, st.color);
  expect(r.font).toContain('Source Serif');
  expect(r.ls).toBeCloseTo(0.02, 3);
  expect(r.firstTop).toBe(0); // pas d'espace avant le premier paragraphe du bloc
  expect(r.secondTop).toBe(12);
  expect(r.afterA).toBe(9);
  expect(r.colorC).toBe(r.colColor); // la couleur de la colonne l'emporte
  expect(r.colorA).toBe(r.want); // couleur du style
  expect(r.srcFont).not.toContain('Source Serif'); // un autre style n'est pas touché
  expect(errors).toEqual([]);
});

/* Phase 3 : les textes des graphiques suivent l'échelle ; un type décoché dans « Appliquer aux » garde les styles du gabarit */
const vizSizes = (page) =>
  page.evaluate(() => {
    const pg = [...document.querySelectorAll('.page:not(.ovf-clone)')];
    const all = (sel) => pg.flatMap((p) => [...p.querySelectorAll(sel)]);
    const svgText = all('.col-viz svg text').map((t) => +t.getAttribute('font-size') || parseFloat(getComputedStyle(t).fontSize));
    const fig = all('.vf-value')[0];
    return {
      viz: Math.max(...svgText),
      vizMin: Math.min(...svgText),
      fig: fig ? parseFloat(getComputedStyle(fig).fontSize) : null,
      body: parseFloat(getComputedStyle(all('.col-text .rich p:not([class])')[0]).fontSize),
      excluded: all('.ts-off').length,
    };
  });
test('dataviz et chiffres clés suivent l’échelle ; « Appliquer aux » les en exclut', async ({ page }) => {
  const errors = watchErrors(page);
  await load(page);
  const v0 = await vizSizes(page);
  expect(v0.excluded).toBe(0);
  for (let i = 0; i < 4; i++) await pick(page, 'Smaller text');
  const v1 = await vizSizes(page);
  expect(v1.vizMin / v0.vizMin).toBeCloseTo(0.8, 1);
  expect(v1.fig / v0.fig).toBeLessThan(0.9);
  expect(v1.body / v0.body).toBeCloseTo(0.8, 1);
  /* décocher Dataviz puis Chiffres clés : ils reviennent au gabarit, le texte reste à 80 % */
  await applyTo(page, { viz: false, figure: false });
  const v2 = await vizSizes(page);
  expect(v2.vizMin).toBeCloseTo(v0.vizMin, 2);
  expect(v2.viz).toBeCloseTo(v0.viz, 2);
  expect(v2.fig).toBeCloseTo(v0.fig, 2);
  expect(v2.body).toBeCloseTo(v1.body, 2);
  expect(v2.excluded).toBeGreaterThan(0);
  expect((await docTextSet(page)).skip).toEqual(['figure', 'viz']);
  /* la carte montre les mêmes cases */
  await expect(page.locator('#props #docOn-viz')).not.toBeChecked();
  await expect(page.locator('#props #docOn-text')).toBeChecked();
  await page.locator('#props #docOn-viz').check();
  await page.waitForTimeout(400);
  expect((await vizSizes(page)).vizMin / v0.vizMin).toBeCloseTo(0.8, 1);
  await pick(page, 'Reset text settings');
  expect((await vizSizes(page)).viz).toBeCloseTo(v0.viz, 2);
  expect(errors).toEqual([]);
});

/* Phase 4 : contenu qui dépasse → « Gagner de la place » (espacement, interlignage, −5 %), « Ajuster pour tenir » ; annulables */
const longText = `const c = d.sections.flatMap((x) => x.subs).flatMap((x) => x.cols).find((x) => x.type === 'text');
  c.text += '\\n' + Array(2).fill('Lorem ipsum dolor sit amet, consectetuer adipiscing elit, sed diam nonummy nibh euismod tincidunt ut laoreet dolore magna aliquam erat volutpat.').join(' ');`;
const overflowing = (page) => page.evaluate(() => document.querySelectorAll('#warnings .ovf-save').length > 0);
test('gagner de la place et ajuster pour tenir', async ({ page }) => {
  const errors = watchErrors(page);
  await load(page, longText);
  expect(await overflowing(page)).toBe(true);
  /* alertes : pastille dans la barre, liste en surimpression ; jamais de décalage de la zone d'aperçu */
  const stageTop = async () => (await page.locator('#stage').boundingBox()).y;
  const top0 = await stageTop();
  await expect(page.locator('#warnBadge')).toBeVisible();
  await expect(page.locator('#warnBadge')).toHaveClass(/over/);
  await expect(page.locator('#warnings')).toBeHidden(); // ne s'ouvre jamais d'elle-même
  await page.locator('#warnBadge').click();
  await expect(page.locator('#warnings')).toBeVisible();
  expect(await stageTop()).toBe(top0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#warnings')).toBeHidden();
  const save = page.locator('#warnings .ovf-save button', { hasText: 'Save space' });
  await page.locator('#warnBadge').click(); // la liste des alertes s'ouvre depuis la pastille de la barre
  await save.click();
  await page.waitForTimeout(400);
  let d = await page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')));
  expect(d.density).toBe('tight');
  if (await overflowing(page)) {
    await save.click();
    await page.waitForTimeout(400);
    d = await page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')));
    expect(d.textSet.lead).toBe(-1);
  }
  /* annuler les gestes, puis « Ajuster pour tenir » depuis l'alerte */
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  expect(await overflowing(page)).toBe(true);
  if (await page.locator('#warnings').isHidden()) await page.locator('#warnBadge').click();
  await page.locator('#warnings .ovf-save button', { hasText: 'Fit text to page' }).click();
  await page.waitForTimeout(500);
  d = await page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')));
  expect(d.textSet.scale).toBeLessThan(1);
  expect(d.textSet.scale).toBeGreaterThanOrEqual(0.8);
  expect(await overflowing(page)).toBe(false);
  expect(await stageTop()).toBe(top0); // les alertes disparues ne font pas remonter la page
  await expect(page.locator('.fs-toast')).toContainText('Text fitted at');
  /* la taille trouvée est la plus grande : un cran au-dessus dépasse */
  await pick(page, 'Larger text');
  expect(await overflowing(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('ajuster pour tenir : un document qui tient revient à 100 %', async ({ page }) => {
  const errors = watchErrors(page);
  await load(page, `d.textSet = { scale: 0.85 };`);
  await pick(page, 'Fit to page');
  await page.waitForTimeout(400);
  const d = await page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')));
  expect(d.textSet.scale).toBe(1);
  /* le bouton de la carte : même calcul */
  await pick(page, 'Smaller text');
  await stylesCard(page);
  await page.locator('#props .dst-fit').click();
  await page.waitForTimeout(400);
  await expect(page.locator('#props .doc-scale input[type=range]')).toHaveValue('100');
  expect(errors).toEqual([]);
});

test('carte des styles : curseur de taille du texte (80–120 %) et retour à 100 %', async ({ page }) => {
  const errors = watchErrors(page);
  await load(page);
  const s0 = await sizes(page);
  await stylesCard(page);
  const range = page.locator('#props .doc-scale input[type=range]');
  await expect(range).toHaveAttribute('min', '80');
  await expect(range).toHaveAttribute('max', '120');
  await expect(range).toHaveValue('100');
  await range.fill('90');
  await page.waitForTimeout(400);
  let s = await sizes(page);
  expect(s.body.fs).toBeCloseTo(14.4, 1);
  expect(s.title).toEqual(s0.title);
  await page.locator('#props .doc-scale input[type=number]').fill('110');
  await page.waitForTimeout(400);
  expect((await sizes(page)).body.fs).toBeCloseTo(17.6, 1);
  /* le menu met le curseur à jour */
  await pick(page, 'Smaller text');
  await expect(page.locator('#props .doc-scale input[type=range]')).toHaveValue('105');
  await page.locator('#props .doc-scale .pp-reset').click();
  await page.waitForTimeout(400);
  expect((await sizes(page)).body).toEqual(s0.body);
  await expect(page.locator('#props .doc-scale input[type=range]')).toHaveValue('100');
  expect(errors).toEqual([]);
});

test('styles de paragraphe : graisse d’un style, appliquée aux pages et gardée dans le document', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  let dlg = await styleDialog(page, 'section');
  await expect(dlg.locator('select.tsd-w')).toHaveValue('');
  await dlg.locator('select.tsd-w').selectOption('400');
  await expect(dlg.locator('.tsd-sample')).toHaveCSS('font-weight', '400');
  await dlg.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('#stage .page:not(.ovf-clone) .sec-title').first()).toHaveCSS('font-weight', '400');
  const doc = await page.evaluate(() => JSON.parse(localStorage.getItem('factsheet-creator-v1')));
  expect(doc.textSet.styles.section).toEqual({ w: 400 });
  await expect(page.locator('#props .dst-row[data-style=section] .tsd-sample')).toHaveCSS('font-weight', '400');
  // revenir au gabarit : la graisse repart avec le reste
  dlg = await styleDialog(page, 'section');
  await dlg.locator('.tsd-reset').click();
  await expect(dlg.locator('select.tsd-w')).toHaveValue('');
  await dlg.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('#stage .page:not(.ovf-clone) .sec-title').first()).toHaveCSS('font-weight', '700');
  expect(errors).toEqual([]);
});
