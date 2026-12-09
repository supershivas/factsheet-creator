const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { openApp, watchErrors, DOC_KEY } = require('./helpers');

/* Projets dataviz (menu Fichier, accueil) : éditeur sans colonne, plusieurs dataviz nommées, enregistrées dans IndexedDB
   (magasin `vizprojects`), export à une largeur libre au millième. */

const projects = (page) =>
  page.evaluate(
    () =>
      new Promise((res, rej) => {
        const r = indexedDB.open('factsheet-creator');
        r.onsuccess = () => {
          const db = r.result;
          if (!db.objectStoreNames.contains('vizprojects')) return res([]);
          const g = db.transaction('vizprojects').objectStore('vizprojects').getAll();
          g.onsuccess = () => {
            db.close();
            res(g.result);
          };
          g.onerror = () => rej(g.error);
        };
        r.onerror = () => rej(r.error);
      }),
  );

async function menu(page, label) {
  await page.locator('.menu-btn', { hasText: 'File' }).click();
  await page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: label }).click();
}
/* Fichier › Ouvrir récents › le projet dataviz le plus récent */
async function openLastViz(page) {
  await page.locator('.menu-btn', { hasText: 'File' }).click();
  await page.locator('.menu-pop:not([hidden]) .menu-sub', { hasText: 'Open recent' }).click();
  await page.locator('.menu-subpop:not([hidden]) .menu-item', { hasText: '_dataviz' }).first().click();
}
async function exportDl(page) {
  const dlg = page.locator('dialog.vexp');
  const [dl] = await Promise.all([page.waitForEvent('download'), dlg.locator('button.primary').click()]);
  await expect(dlg).toHaveCount(0);
  const path = test.info().outputPath(dl.suggestedFilename());
  await dl.saveAs(path);
  return { name: dl.suggestedFilename(), bytes: fs.readFileSync(path) };
}

test('dataviz seule : ouverture, enregistrement, largeur libre et export à la taille exacte', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  const before = await page.evaluate((k) => localStorage.getItem(k), DOC_KEY);

  await menu(page, 'New dataviz project…');
  await page.locator('.vtp-opt[data-kind="bars"]').click(); // fenêtre de choix du type
  await expect(page.locator('.ve-bar')).toBeVisible();
  await expect(page.locator('.ve-bar')).not.toContainText('Cancel'); // tout est gardé : pas d'« Annuler »
  await expect(page.locator('.ve-exp')).toHaveClass(/primary/);

  // largeur libre de l'aperçu, au millième
  await page.locator('.ve-tab[data-tab=viz]').click();
  const wNum = page.locator('.ve-wnum');
  await wNum.fill('237.913');
  await wNum.press('Enter');
  await expect(page.locator('.ve-stage .col-viz')).toHaveAttribute('style', /width: 237\.913px/);
  await expect
    .poll(async () => {
      const [p] = await projects(page);
      return p && p.items[0].width;
    })
    .toBe(237.913);
  const [saved] = await projects(page);
  expect(saved.schemaVersion).toBe(1);
  expect(saved.name).toMatch(/^\d{6}_dataviz$/);
  expect(saved.items[0].viz.kind).toBe('bars');

  // SVG à la largeur exacte
  await page.locator('.ve-exp').click();
  const dlg = page.locator('dialog.vexp');
  await expect(dlg.locator('.vexp-w')).toHaveValue('237.913');
  await dlg.locator('label.opt', { hasText: 'Vector SVG' }).locator('input').check();
  await expect(dlg.locator('.tip')).toContainText('237,913 ×');
  const svg = await exportDl(page);
  expect(svg.name).toMatch(/^Dataviz-1-bars_\d{6}_\d{4}\.svg$/); // nom de la dataviz
  expect(svg.bytes.toString('utf8')).toMatch(/<svg[^>]* width="237\.913"/);

  // SVG en mm : la taille du fichier est écrite dans l'unité
  await page.locator('.ve-exp').click();
  await dlg.locator('select[aria-label="Unit"]').selectOption('mm');
  await dlg.locator('.vexp-w').fill('80');
  const mm = await exportDl(page);
  expect(mm.bytes.toString('utf8')).toMatch(/<svg[^>]* width="80mm"/);

  // PNG à 96 dpi sans marge : exactement la largeur choisie en pixels
  await page.locator('.ve-exp').click();
  await dlg.locator('select[aria-label="Unit"]').selectOption('px');
  await dlg.locator('.vexp-w').fill('300');
  await dlg.locator('label.opt', { hasText: 'Transparent PNG' }).locator('input').check();
  await dlg.locator('label.opt', { hasText: '96 dpi' }).locator('input').check();
  await dlg.locator('label.opt', { hasText: '4 px margin' }).locator('input').uncheck();
  const png = await exportDl(page);
  expect(png.bytes.readUInt32BE(16)).toBe(300);

  // résolution libre (la largeur repart de celle de l'aperçu)
  await page.locator('.ve-exp').click();
  await dlg.locator('.vexp-dpi').fill('192');
  const png2 = await exportDl(page);
  expect(png2.bytes.readUInt32BE(16)).toBe(476); // largeur de l'aperçu (237,913 px) × 2

  // Fermer garde la dataviz, sans toucher au document
  await page.locator('.ve-close').click();
  await expect(page.locator('.ve')).toHaveCount(0);
  expect(await page.evaluate((k) => localStorage.getItem(k), DOC_KEY)).toBe(before);
  await openLastViz(page);
  await expect(wNum).toHaveValue('237.913');
  await page.keyboard.press('Escape');
  await expect(page.locator('.ve')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('projet dataviz : plusieurs dataviz nommées, dupliquer, supprimer, gardées après rechargement', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await menu(page, 'New dataviz project…');
  await page.locator('.vtp-opt[data-kind="bars"]').click(); // fenêtre de choix du type
  const side = page.locator('.ve-side');
  await side.locator('.vp-name').fill('Rapport annuel');
  await side.locator('.vp-cur input').fill('Budget');
  await side.getByRole('button', { name: 'New dataviz' }).click();
  await page.locator('.vtp-opt[data-kind="bars"]').click();
  await expect(side.locator('.vp-list li')).toHaveCount(2);
  await expect(side.locator('.vp-cur input')).toHaveValue('Dataviz 2');
  // type différent pour la 2e
  await page.locator('.ve-tab[data-tab=viz]').click();
  await page.locator('.ve-typecard .pp-card-h b').click();
  await page.locator('.ve-typeopt', { hasText: /^Line/ }).first().click();
  await side.locator('.vp-acts button[aria-label="Duplicate the dataviz"]').click();
  await expect(side.locator('.vp-list li')).toHaveCount(3);
  await expect(side.locator('.vp-cur input')).toHaveValue('Dataviz 2 (copy)');
  await side.locator('.vp-acts button[aria-label="Delete the dataviz"]').click();
  await page.locator('dialog[open] button.primary').click();
  await expect(side.locator('.vp-list li')).toHaveCount(2);
  await side.locator('button.vp-item', { hasText: 'Budget' }).click();
  await expect(side.locator('.vp-cur input')).toHaveValue('Budget');
  await expect
    .poll(async () => {
      const [p] = await projects(page);
      return p ? p.name + ':' + p.items.map((x) => x.name + '/' + x.viz.kind).join(',') : '';
    })
    .toBe('Rapport annuel:Budget/bars,Dataviz 2/line');
  await page.locator('.ve-close').click();

  // rechargement : le projet est sur l'accueil, il rouvre la dernière dataviz ouverte
  await page.reload();
  await page.locator('.fs-tab-home').click();
  const card = page.locator('.fs-home .fh-card', { hasText: 'Rapport annuel' });
  await expect(card).toContainText('2 dataviz');
  await card.dblclick();
  await expect(page.locator('.ve-side .vp-cur input')).toHaveValue('Budget');
  expect(errors).toEqual([]);
});

test('ancienne dataviz seule : devient un projet dataviz', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.evaluate(() => {
    localStorage.removeItem('factsheet-creator-dataviz-migrated');
    localStorage.setItem(
      'factsheet-creator-dataviz-v1',
      JSON.stringify({
        schemaVersion: 1,
        width: 300,
        viz: { kind: 'bars', opts: { rows: [{ label: 'A', v: [3] }], series: [{ name: 'x', color: 'blue' }] } },
      }),
    );
  });
  await openLastViz(page);
  await expect(page.locator('.ve-side .vp-list li')).toHaveCount(1);
  await expect(page.locator('.ve-wnum')).toHaveValue('300');
  expect(errors).toEqual([]);
});

test('projet dataviz : ses couleurs sont enregistrées avec lui, indépendantes de la factsheet', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await menu(page, 'New dataviz project…');
  await page.locator('.vtp-opt[data-kind="bars"]').click(); // fenêtre de choix du type
  await page.locator('.ve-close').click();
  await expect.poll(async () => ((await projects(page))[0] || {}).palette && 'ok').toBe('ok');
  const [p] = await projects(page);
  expect(p.palette.theme).toBeTruthy();
  // couleur changée dans le projet seul (comme par « Couleurs du document » de l'éditeur)
  await page.evaluate(
    (id) =>
      new Promise((res, rej) => {
        const r = indexedDB.open('factsheet-creator');
        r.onsuccess = () => {
          const db = r.result,
            st = db.transaction('vizprojects', 'readwrite').objectStore('vizprojects'),
            g = st.get(id);
          g.onsuccess = () => {
            const x = g.result;
            x.palette.colors = { ...x.palette.colors, blue: '#FF0000' };
            const w = st.put(x);
            w.onsuccess = () => {
              db.close();
              res();
            };
          };
          g.onerror = () => rej(g.error);
        };
      }),
    p.id,
  );
  const docBefore = await page.evaluate((k) => localStorage.getItem(k), DOC_KEY);
  await openLastViz(page);
  await expect.poll(() => page.locator('.ve').evaluate((n) => n.style.getPropertyValue('--c-blue').trim().toUpperCase())).toBe('#FF0000');
  await page.locator('.ve-close').click();
  // la factsheet garde ses couleurs
  expect(await page.evaluate((k) => localStorage.getItem(k), DOC_KEY)).toBe(docBefore);
  await expect
    .poll(() =>
      page
        .locator('.page:not(.ovf-clone)')
        .first()
        .evaluate((n) => getComputedStyle(n).getPropertyValue('--c-blue').trim().toUpperCase()),
    )
    .not.toBe('#FF0000');
  expect(errors).toEqual([]);
});

test('projet dataviz : une couleur changée juste avant un rechargement est gardée', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await menu(page, 'New dataviz project…');
  await page.locator('.vtp-opt[data-kind="bars"]').click(); // fenêtre de choix du type
  await page.locator('.ve-tab[data-tab=viz]').click();
  await page.getByRole('button', { name: 'Expand · Colours', exact: true }).click();
  await page.locator('.ve-form button', { hasText: 'Document colours' }).click();
  await page.locator('.pal2-sw').nth(2).click({ force: true });
  const hex = page.locator('.ce-hex').first();
  await hex.fill('#12AB34');
  await hex.press('Enter');
  await page.reload(); // aussitôt : pas le temps d'attendre l'enregistrement différé
  await page.locator('.fs-tab-home').click();
  await page.locator('.fs-home .fh-card', { hasText: /_dataviz/ }).dblclick();
  await expect.poll(() => page.locator('.ve').evaluate((n) => n.style.getPropertyValue('--c-sky').trim().toUpperCase())).toBe('#12AB34');
  expect(errors).toEqual([]);
});

/* Nouvelle dataviz : choix du type dans une fenêtre (vignettes), puis l'éditeur s'ouvre sur les données ; Annuler ne crée rien */
test('nouvelle dataviz : fenêtre de choix du type, puis onglet Données', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await menu(page, 'New dataviz project…');
  await expect(page.locator('.vtp')).toBeVisible();
  expect(await page.locator('.vtp-opt').count()).toBeGreaterThan(15);
  await expect(page.locator('.vtp-opt[data-kind="sankey"] .vtp-thumb svg')).toHaveCount(1); // vignette rendue
  await page.keyboard.press('Escape'); // Annuler : pas de projet
  await expect(page.locator('.vtp')).toHaveCount(0);
  await expect(page.locator('.ve-bar')).toHaveCount(0);
  expect(await projects(page)).toEqual([]);
  await menu(page, 'New dataviz project…');
  await page.locator('.vtp-opt[data-kind="sankey"]').click();
  await expect(page.locator('.ve-bar')).toBeVisible();
  await expect(page.locator('.ve-tab[data-tab=data]')).toHaveClass(/on/);
  await expect.poll(async () => ((await projects(page))[0] || { items: [{ viz: {} }] }).items[0].viz.kind).toBe('sankey');
  // 2e dataviz du projet : même fenêtre
  await page.locator('.ve-side').getByRole('button', { name: 'New dataviz' }).click();
  await page.locator('.vtp-opt[data-kind="treemap"]').click();
  await expect(page.locator('.ve-tab[data-tab=data]')).toHaveClass(/on/);
  await expect.poll(async () => ((await projects(page))[0] || { items: [] }).items.map((x) => x.viz.kind)).toEqual(['sankey', 'treemap']);
  expect(errors).toEqual([]);
});

test('factsheet : une colonne qui devient dataviz demande son type, puis ouvre ses données', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page
    .locator('#tree .col-row')
    .filter({ hasNotText: /Dataviz|Table|Image/ })
    .first()
    .click();
  await page.locator('#props .cs.cs-text').first().click();
  await page.locator('.cs-pop .cs-opt', { hasText: /^Dataviz/ }).click();
  await expect(page.locator('.vtp')).toBeVisible();
  await page.locator('.vtp-opt[data-kind="line"]').click();
  await expect(page.locator('.ve-bar')).toBeVisible();
  await expect(page.locator('.ve-tab[data-tab=data]')).toHaveClass(/on/);
  await page.locator('.ve-tab[data-tab=viz]').click();
  await expect(page.locator('.ve-typecard .pp-card-h')).toContainText('Line');
  expect(errors).toEqual([]);
});

test('accueil du projet : dataviz en vignettes, couleurs, styles de texte et fond enregistrés avec le projet', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await menu(page, 'New dataviz project…');
  await page.locator('.vtp-opt[data-kind="bars"]').click();
  await page.locator('.ve-side').getByRole('button', { name: 'New dataviz' }).click();
  await page.locator('.vtp-opt[data-kind="line"]').click();
  await page.locator('.ve-side').getByRole('button', { name: 'Project home' }).click();
  const home = page.locator('.vp-home');
  await expect(home).toBeVisible();
  // aperçu en direct : les deux dataviz du projet ; catégorie Dataviz ouverte d'abord
  await expect(home.locator('.vh-pitem')).toHaveCount(2);
  await expect(home.locator('.vh-pitem svg').first()).toBeVisible();
  await expect(home.locator('.vh-item')).toHaveCount(2);
  // un clic sélectionne : l'aperçu ne montre que cette dataviz
  await home.locator('.vh-item').first().click();
  await expect(home.locator('.vh-pitem')).toHaveCount(1);
  await home.locator('.vh-item').first().click();
  await expect(home.locator('.vh-pitem')).toHaveCount(2);
  await home.locator('.vh-cat[data-cat=colors]').click();
  await expect(home.locator('.vp-pal .pal2-sw').first()).toBeVisible(); // palette du projet, modifiable sur place
  // corps des légendes de dataviz (axes, libellés) : 11 pt ; la catégorie Textes est marquée modifiée
  await home.locator('.vh-cat[data-cat=text]').click();
  await home.locator('[data-style="caption"] input').first().fill('11');
  await home.locator('[data-style="caption"] input').first().press('Tab');
  await expect(home.locator('.vh-cat[data-cat=text] .vh-mod')).toHaveCount(1);
  // fond : une couleur du projet
  await home.locator('.vh-cat[data-cat=bg]').click();
  await home.locator('.vp-bg .cs').click();
  await page.locator('.cs-pop .cs-opt').nth(2).click();
  await expect
    .poll(async () => {
      const [p] = await projects(page);
      return p && p.textSet && p.textSet.styles.caption && p.textSet.styles.caption.size;
    })
    .toBe(11);
  const [p] = await projects(page);
  expect(p.bg).not.toBe('none');
  // retour à la dataviz : redessinée avec le fond et les styles du projet
  await home.getByRole('button', { name: 'Back to the dataviz' }).click();
  await expect(page.locator('.vp-home')).toHaveCount(0);
  await expect(page.locator('.ve-stage .viz-sheet')).toHaveAttribute('style', new RegExp(`var\\(--c-${p.bg}\\)`));
  // un double clic sur une dataviz de la liste l'ouvre
  await page.locator('.ve-side').getByRole('button', { name: 'Project home' }).click();
  await page.locator('.vh-cat[data-cat=viz]').click();
  await page.locator('.vh-item').first().dblclick();
  await expect(page.locator('.vp-home')).toHaveCount(0);
  await expect(page.locator('.ve-side .vp-cur input')).toHaveValue('Dataviz 1');
  expect(errors).toEqual([]);
});

test('accueil du projet : couleur des textes par style, contours et arrondis par défaut', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await menu(page, 'New dataviz project…');
  await page.locator('.vtp-opt[data-kind="hbars"]').click();
  await page.locator('.ve-side').getByRole('button', { name: 'Project home' }).click();
  const home = page.locator('.vp-home');
  const pickColor = async (sel, n) => {
    await home.locator(`${sel} .cs`).click();
    await page.locator('.cs-pop .cs-opt').nth(n).click();
  };
  await home.locator('.vh-cat[data-cat=text]').click();
  await pickColor('[data-style="all"]', 2); // tous les textes
  await pickColor('[data-style="captionNum"]', 3); // valeurs
  await home.locator('.vh-cat[data-cat=shapes]').click();
  await pickColor('[data-look="stroke"]', 2); // contours
  await home.locator('[data-look="width"] .cs').click();
  await page.locator('.cs-pop .cs-opt', { hasText: 'Thick' }).click();
  await home.locator('[data-look="radius"] input').fill('0');
  await home.locator('[data-look="radius"] input').press('Tab');
  await expect.poll(async () => ((await projects(page))[0] || {}).look || {}).toMatchObject({ lineWidth: 'thick', radius: 0 });
  const [p] = await projects(page);
  expect(p.look.text.all).toBeTruthy();
  expect(p.look.text.captionNum).toBeTruthy();
  expect(p.look.stroke).toBeTruthy();
  await home.getByRole('button', { name: 'Back to the dataviz' }).click();
  await page.locator('.ve-tab[data-tab=viz]').click();
  const svg = page.locator('.ve-stage svg').first();
  // libellés à la couleur de tous les textes, valeurs à la leur, contours à la couleur et à l'épaisseur du projet, coins droits
  await expect(svg.locator(`text[fill="var(--c-${p.look.text.all})"]`).first()).toBeVisible();
  await expect(svg.locator(`text[fill="var(--c-${p.look.text.captionNum})"]`).first()).toBeVisible();
  const bar = svg.locator('path[data-color]').first();
  await expect(bar).toHaveAttribute('stroke', `var(--c-${p.look.stroke})`);
  expect(+(await bar.getAttribute('stroke-width'))).toBeGreaterThan(1);
  expect(await bar.getAttribute('d')).not.toMatch(/A[1-9.]/); // arcs de rayon nul : coins droits
  expect(errors).toEqual([]);
});

test('accueil du projet : courbes, barres et export par défaut pour toutes les dataviz', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await menu(page, 'New dataviz project…');
  await page.locator('.vtp-opt[data-kind="line"]').click();
  await page.locator('.ve-side').getByRole('button', { name: 'Project home' }).click();
  const home = page.locator('.vp-home');
  // accueil ouvert : ni onglets ni export de la dataviz
  await expect(page.locator('.ve-tabs')).toBeHidden();
  await home.locator('.vh-cat[data-cat=shapes]').click();
  const pick = async (sel, label) => {
    await home.locator(`${sel} .cs`).click();
    await page.locator('.cs-pop .cs-opt', { hasText: label }).click();
  };
  const strokeW = async () =>
    home.locator('.vh-pitem svg path[stroke-width]').evaluateAll((ns) => Math.max(...ns.map((n) => +n.getAttribute('stroke-width'))));
  const before = await strokeW();
  await pick('[data-look="curveWidth"]', 'Extra thick');
  await expect.poll(strokeW).toBeGreaterThan(before); // l'aperçu suit
  await pick('[data-look="barSize"]', 'Thick');
  await home.locator('.vh-cat[data-cat=export]').click();
  await pick('[data-exp="format"]', 'SVG');
  await home.locator('[data-exp="dpi"] input').fill('150');
  await home.locator('[data-exp="dpi"] input').press('Tab');
  await expect
    .poll(async () => ((await projects(page))[0] || {}).look || {})
    .toMatchObject({
      curveWidth: 'xthick',
      barSize: 'thick',
      exp: { format: 'svg', dpi: 150 },
    });
  // la dataviz sans réglage propre prend celui du projet
  await home.getByRole('button', { name: 'Back to the dataviz' }).click();
  await expect(page.locator('.ve-tabs')).toBeVisible();
  await page.locator('.ve-tab[data-tab=viz]').click();
  const lw = await page
    .locator('.ve-stage svg path[stroke-width]')
    .evaluateAll((ns) => Math.max(...ns.map((n) => +n.getAttribute('stroke-width'))));
  expect(lw).toBeGreaterThan(before * 3); // trait « très épais » du projet
  // la fenêtre d'export part des valeurs du projet
  await page.locator('.ve-exp').click();
  await expect(page.locator('dialog.vexp label.opt', { hasText: 'SVG' }).locator('input')).toBeChecked();
  await page.locator('dialog.vexp input[name=vexp-f]').first().check(); // PNG transparent : la résolution compte
  await expect(page.locator('dialog.vexp .vexp-dpi')).toHaveValue('150');
  expect(errors).toEqual([]);
});

test('accueil du projet : graisse de chaque style, appliquée aux textes des dataviz', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await menu(page, 'New dataviz project…');
  await page.locator('.vtp-opt[data-kind="hbars"]').click();
  await page.locator('.ve-side').getByRole('button', { name: 'Project home' }).click();
  const home = page.locator('.vp-home');
  await home.locator('.vh-cat[data-cat=text]').click();
  const weights = (sel) =>
    home.locator(`.vh-pitem svg text${sel}`).evaluateAll((ns) => [...new Set(ns.map((n) => n.getAttribute('font-weight')))].sort());
  await home.locator('[data-style=captionNum] select.vp-w').selectOption('400');
  await home.locator('[data-style=caption] select.vp-w').selectOption('300');
  await expect.poll(() => weights('[style*="captionNum"]')).toEqual(['400']);
  await expect.poll(() => weights(':not([style*="captionNum"])')).toContain('300');
  await expect
    .poll(async () => (((await projects(page))[0] || {}).textSet || {}).styles || {})
    .toMatchObject({ caption: { w: 300 }, captionNum: { w: 400 } });
  // titre de section du projet : graisse lue par la variable CSS
  await home.locator('[data-style=section] select.vp-w').selectOption('400');
  await home.getByRole('button', { name: 'Back to the dataviz' }).click();
  await page.locator('.ve-tab[data-tab=viz]').click();
  await expect.poll(() => page.locator('.ve').evaluate((n) => n.style.getPropertyValue('--t-section-weight').trim())).toBe('400');
  expect(errors).toEqual([]);
});

/* Tableau dans un projet dataviz : proposé par la fenêtre de choix, ouvert dans l'éditeur de tableau avec la colonne du projet,
   enregistré à chaque saisie, exporté en image (sans SVG), montré par l'accueil du projet et l'écran d'accueil. */
test('projet dataviz : un tableau à côté des dataviz', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await menu(page, 'New dataviz project…');
  await page.locator('.vtp-opt[data-kind="bars"]').click();
  const side = page.locator('.ve-side');
  await side.getByRole('button', { name: 'New dataviz or table' }).click();
  await expect(page.locator('.vtp-opt[data-kind="table"] .tbl')).toHaveCount(1); // vignette du tableau
  await page.locator('.vtp-opt[data-kind="table"]').click();
  await expect(page.locator('.ve.te')).toBeVisible();
  await expect(side.locator('.vp-list li')).toHaveCount(2);
  await expect(side.locator('.vp-cur input')).toHaveValue('Table 2');
  // saisie dans une cellule : enregistrée dans le projet
  const cell = page.locator('.te .tbl-cell').nth(3);
  await cell.click();
  await page.keyboard.type('Belgium');
  await page.keyboard.press('Enter');
  await expect
    .poll(async () => {
      const [p] = await projects(page);
      const tb = p && p.items.find((x) => x.type === 'table');
      return tb ? tb.table.cells.some((c) => c.text === 'Belgium') : false;
    })
    .toBe(true);
  // export : formats image seulement
  await page.locator('.te .ve-exp').click();
  const dlg = page.locator('dialog.vexp');
  await expect(dlg.locator('h3')).toHaveText('Export the table');
  await expect(dlg.getByText('SVG', { exact: false })).toHaveCount(0);
  const png = await exportDl(page);
  expect(png.name).toMatch(/^Table-2_\d{6}_\d{4}\.png$/);
  expect(png.bytes.length).toBeGreaterThan(2000);
  // passer à la dataviz puis revenir au tableau
  await side.locator('button.vp-item', { hasText: 'Dataviz 1' }).click();
  await expect(page.locator('.ve:not(.te)')).toBeVisible();
  await side.locator('button.vp-item', { hasText: 'Table 2' }).click();
  await expect(page.locator('.te .tbl-cell', { hasText: 'Belgium' })).toHaveCount(1);
  // accueil du projet : le tableau est dans la liste et dans l'aperçu
  await side.locator('.vp-home-btn').click();
  await expect(page.locator('.vp-home .vh-item', { hasText: 'Table 2' })).toHaveCount(1);
  await expect(page.locator('.vp-home .vh-pitem .tbl')).toHaveCount(1);
  await page.locator('.vp-home .vh-back').click();
  await page.locator('.te .ve-close').click();
  // rechargement : gardé ; l'écran d'accueil montre le tableau (dernier élément ouvert)
  await page.reload();
  await page.locator('.fs-tab-home').click();
  const card = page.locator('.fs-home .fh-card', { hasText: /_dataviz/ });
  await expect(card.locator('.tbl')).toHaveCount(1);
  await card.dblclick();
  await expect(page.locator('.te .tbl-cell', { hasText: 'Belgium' })).toHaveCount(1);
  expect(errors).toEqual([]);
});
