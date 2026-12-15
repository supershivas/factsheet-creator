const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Aide qu'on interroge (session 11) : index complet, recherche (fautes, accents, synonymes), saut vers un réglage, action lancée,
   centre d'aide et « Me montrer » pas à pas, langues, accueil. */
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
const dlg = (page) => page.locator('dialog.fs-search');
const rows = (page) => page.locator('dialog.fs-search .fs-sr');
async function search(page, q) {
  if (!(await dlg(page).count())) await page.keyboard.press(`${MOD}+k`);
  await expect(dlg(page)).toBeVisible();
  await page.locator('.fs-search-q').fill(q);
}
const labels = (page) => page.locator('dialog.fs-search .fs-sr .fs-sr-lab').allTextContents();

test('index complet : chaque entrée des menus, de HELP, de CARD_HELP, des raccourcis et des guides y est', async ({ page, context }) => {
  const errors = watchErrors(page);
  /* les sources, lues dans le point d'entrée des tests (mêmes modules que l'app) */
  const src = await context.newPage();
  await src.goto('/tests/blank.html');
  const S = await src.evaluate(() => ({
    help: Object.keys(window.FSTEST.HELP),
    card: Object.keys(window.FSTEST.CARD_HELP),
    keys: window.FSTEST.SHORTCUTS.flatMap((g) => g.items.map((it) => g.title + '/' + it.label)),
    guides: window.FSTEST.GUIDES.map((g) => g.id),
  }));
  await src.close();
  await openApp(page, 'default', { lang: 'fr' });
  const ids = await page.evaluate(() => window.FS_HELP.index.entries.map((e) => e.id));
  const has = new Set(ids);
  expect(ids.length).toBe(has.size); // jamais en double
  expect(S.help.filter((k) => !has.has('help:' + k))).toEqual([]);
  expect(S.card.filter((k) => !has.has('card:' + k))).toEqual([]);
  expect(S.keys.filter((k) => !has.has('key:' + k))).toEqual([]);
  expect(S.guides.filter((k) => !has.has('guide:' + k))).toEqual([]);
  expect(S.guides.length).toBeGreaterThanOrEqual(15);
  /* menus : chaque entrée affichée, sous-menus compris (en français, libellés = clés de l'index) */
  const shown = [];
  const menus = page.locator('.app-menus .menu-btn');
  for (let i = 0; i < (await menus.count()); i++) {
    const btn = menus.nth(i);
    const top = (await btn.textContent()).trim();
    await btn.click();
    const pop = page.locator('.app-menus .menu-pop:not(.menu-subpop):not([hidden])');
    await expect(pop).toHaveCount(1);
    const direct = await pop.evaluate((el) =>
      [...el.children].filter((c) => c.classList.contains('menu-item')).map((c) => c.querySelector('span').textContent.trim()),
    );
    for (const lab of direct) shown.push(`menu:${top}/${lab}`);
    const subs = pop.locator('.menu-subwrap');
    for (let k = 0; k < (await subs.count()); k++) {
      const sub = subs.nth(k);
      const name = (await sub.locator('.menu-sub span').first().textContent()).trim();
      await sub.locator('.menu-sub').hover();
      const sp = sub.locator('.menu-subpop');
      await expect(sp).toBeVisible();
      await expect(sp.locator('.menu-item').first()).not.toHaveText('…');
      if (name === 'Ouvrir récents')
        shown.push(`menu:${top}/${name}`); // liste lue à l'ouverture : une seule entrée
      else for (const lab of await sp.locator('.menu-item span').allTextContents()) shown.push(`menu:${top}/${name}/${lab.trim()}`);
    }
    await page.keyboard.press('Escape');
  }
  expect(shown.length).toBeGreaterThan(30);
  expect(shown.filter((id) => !has.has(id))).toEqual([]);
  /* chaque réglage a un lieu : le saut est possible sans rien déclarer */
  const lost = await page.evaluate(() =>
    window.FS_HELP.index.entries.filter((e) => e.type === 'setting' && !window.FS_HELP.jump.placesOf(e).length).map((e) => e.id),
  );
  expect(lost).toEqual([]);
  expect(errors).toEqual([]);
});

test('recherche : faute de frappe, sans accent, synonymes ; flèches, Entrée, Échap', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default', { lang: 'fr' });
  await search(page, 'corbeile');
  await expect(rows(page).filter({ hasText: 'Supprimer un projet et le récupérer' })).toHaveCount(1);
  await search(page, 'echelle maximum');
  expect((await labels(page))[0]).toBe('Maximum de l’échelle');
  await search(page, 'imprimeur');
  const imp = await labels(page);
  expect(imp).toContain('Exporter un PDF pour l’imprimeur');
  expect(imp).toContain('Exporter en PDF…');
  await search(page, 'graphique');
  expect(await labels(page)).toContain('Nouveau projet dataviz…');
  await search(page, 'supprimer');
  expect(await labels(page)).toContain('Supprimer un projet et le récupérer');
  /* cas négatifs : un réglage sans rapport ne sort pas (« imprimeur » ne remonte plus « Adresse du lien », qui dit seulement « PDF ») ;
     rien d'absurde dans les 5 premiers */
  await search(page, 'imprimeur');
  await expect(page.locator('dialog.fs-search .fs-sr-h', { hasText: 'Réglages' })).toHaveCount(0);
  expect(await labels(page)).not.toContain('Adresse du lien');
  for (const [q, ok] of [
    ['imprimeur', /pdf|imprimeur/i],
    ['supprimer', /supprim|corbeille|projet|récup|effac/i],
    ['graphique', /dataviz|graphique|nouveau projet/i],
    ['couleur', /couleur|palette|fond|texte/i],
  ]) {
    await search(page, q);
    const top = (await labels(page)).slice(0, 5);
    expect(top.length, q).toBeGreaterThan(0);
    expect(
      top.filter((l) => !ok.test(l)),
      q,
    ).toEqual([]);
  }
  /* mot court : pas de correspondance floue (« lien » n'est pas « ligne ») */
  await search(page, 'lien');
  expect((await labels(page)).filter((l) => /ligne/i.test(l))).toEqual([]);
  /* groupes dans l'ordre Actions, Réglages, Guides, Raccourcis ; la première ligne est active, les flèches la déplacent */
  await search(page, 'raccourcis');
  const heads = await page.locator('dialog.fs-search .fs-sr-h').allTextContents();
  expect(heads).toEqual(
    [...heads].sort(
      (a, b) => ['Actions', 'Réglages', 'Guides', 'Raccourcis'].indexOf(a) - ['Actions', 'Réglages', 'Guides', 'Raccourcis'].indexOf(b),
    ),
  );
  await expect(rows(page).first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(rows(page).nth(1)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(dlg(page)).toHaveCount(0);
  /* raccourci : la fenêtre des raccourcis s'ouvre, la ligne surlignée */
  await search(page, 'rechercher dans l aide');
  await rows(page)
    .filter({ hasText: 'Rechercher dans l’aide' })
    .filter({ has: page.locator('kbd') })
    .click();
  await expect(page.locator('dialog.fs-keys dt.fs-keys-hl')).toHaveText('Rechercher dans l’aide');
  await page.keyboard.press('Escape');
  /* hors saisie seulement : dans un champ, Cmd/Ctrl + K ne l'ouvre pas */
  await page.locator('#props .pp-q').click();
  await page.keyboard.press(`${MOD}+k`);
  await expect(dlg(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('saut vers un réglage : carte du document, champ de dataviz, élément absent expliqué', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default', { lang: 'fr' });
  await search(page, 'grilles des dataviz');
  await expect(rows(page).first()).toContainText('Grilles des dataviz');
  await page.keyboard.press('Enter');
  await expect(dlg(page)).toHaveCount(0);
  const card = page.locator('#props [data-card-id="doc-grids"]');
  await expect(card.locator('.pp-body')).toBeVisible();
  await expect(card).toHaveClass(/fs-flash/);
  /* champ d'une colonne : la colonne est sélectionnée, sa carte ouverte, le champ surligné */
  await search(page, 'adapter à la largeur de la colonne');
  await page.keyboard.press('Enter');
  await expect(page.locator('#props .fs-flash')).toContainText('Adapter à la largeur de la colonne');
  await expect(page.locator('#props .pr-head')).toContainText('Carte');
  /* champ de l'éditeur de dataviz : l'éditeur s'ouvre sur la bonne carte */
  await search(page, 'maximum de l echelle');
  await page.keyboard.press('Enter');
  await expect(page.locator('.ve')).toBeVisible();
  await expect(page.locator('.ve .fs-flash')).toContainText('Maximum de l’échelle');
  await page.locator('.ve').getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(page.locator('.ve')).toHaveCount(0);
  /* réglage d'un type absent du document : grisé, et on dit quoi ajouter d'abord */
  await search(page, 'largeur des nœuds');
  const row = rows(page).filter({ hasText: 'Largeur des nœuds (px)' });
  await expect(row).toHaveClass(/off/);
  await expect(row.locator('.fs-sr-why')).toContainText('Ajoutez d’abord une dataviz');
  await page.keyboard.press('Enter');
  await expect(dlg(page)).toBeVisible(); // grisée : la fenêtre reste ouverte
  expect(errors).toEqual([]);
});

test('action lancée depuis la recherche ; sur l’accueil, celles qui demandent un document le disent', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default', { lang: 'fr' });
  await search(page, 'historique des modifications');
  await rows(page).filter({ hasText: 'Historique des modifications…' }).click();
  await expect(page.locator('.hist-pop')).toBeVisible();
  await page.keyboard.press('Escape');
  /* l'aide (menu, recherche, centre) est aussi sur l'accueil */
  await page.locator('.app-menus .menu-btn', { hasText: 'Fichier' }).click();
  await page.locator('.app-menus .menu-item', { hasText: 'Fermer l’onglet' }).click();
  await expect(page.locator('.fs-home')).toBeVisible();
  await search(page, 'exporter pdf');
  const pdf = page.locator('dialog.fs-search .fs-sr[data-id="menu:Fichier/Exporter en PDF…"]');
  await expect(pdf).toHaveClass(/off/);
  await expect(pdf.locator('.fs-sr-why')).toContainText('Aucune factsheet ouverte');
  await search(page, 'nouvelle factsheet');
  await rows(page).filter({ hasText: 'Nouvelle factsheet' }).first().click();
  await expect(page.locator('.fs-home')).toHaveCount(0);
  await expect(page.locator('#stage .page').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('centre d’aide : panneau non bloquant, guide et « Me montrer » pas à pas', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default', { lang: 'fr' });
  await page.locator('.app-menus .menu-btn', { hasText: 'Aide' }).click();
  await page.locator('.app-menus .menu-item', { hasText: 'Centre d’aide' }).click();
  const panel = page.locator('.fs-helpc');
  await expect(panel).toBeVisible();
  for (const th of ['Démarrer', 'Mise en page', 'Texte', 'Dataviz', 'Tableaux', 'Images', 'Export PDF', 'Données et sauvegarde'])
    await expect(panel.locator('.fs-helpc-theme h3', { hasText: th })).toHaveCount(1);
  /* l'éditeur reste utilisable à côté */
  await page.locator('#tree .tn-lab', { hasText: 'Header' }).first().click();
  await expect(page.locator('#props [data-card-id="hd-text"]')).toHaveCount(1);
  await expect(panel).toBeVisible();
  /* recherche du panneau */
  /* un seul cadre autour du champ (celui de l'étiquette) : ni bordure ni halo sur le champ lui-même */
  const q = panel.locator('.fs-helpc-q');
  await q.focus();
  const st = await q.evaluate((el) => {
    const c = getComputedStyle(el);
    return { border: c.borderTopWidth, outline: c.outlineStyle };
  });
  expect(st).toEqual({ border: '0px', outline: 'none' });
  await panel.locator('.fs-helpc-q').fill('onglet');
  await expect(panel.locator('.fs-sr').first()).toBeVisible();
  await panel.locator('.fs-helpc-q').fill('');
  /* un guide, puis ses bulles */
  await panel.locator('.fs-helpc-guide', { hasText: 'Se repérer dans l’éditeur' }).click();
  await expect(panel.locator('.fs-guide h3')).toHaveText('Se repérer dans l’éditeur');
  await panel.locator('.fs-helpc-show').click();
  const bubble = page.locator('.tour-bubble');
  await expect(bubble).toBeVisible();
  await expect(panel).toHaveClass(/is-hidden/);
  await expect(bubble.locator('.tour-count')).toHaveText('1 / 4');
  await page.keyboard.press('ArrowRight');
  await expect(bubble.locator('.tour-count')).toHaveText('2 / 4');
  await bubble.locator('.tour-next').click();
  await expect(bubble.locator('.tour-count')).toHaveText('3 / 4');
  await bubble.locator('.tour-next').click();
  await expect(bubble.locator('.tour-title')).toHaveText('Rechercher un réglage');
  const ring = await page.locator('.tour-ring').boundingBox();
  const target = await page.locator('#props .pp-search').boundingBox();
  expect(Math.abs(ring.x - target.x)).toBeLessThan(2);
  await bubble.locator('.tour-next').click(); // Terminer
  await expect(bubble).toHaveCount(0);
  await expect(panel).not.toHaveClass(/is-hidden/);
  /* une bulle qui sélectionne un élément et ouvre sa carte */
  await panel.locator('.fs-helpc-back').click();
  await panel.locator('.fs-helpc-guide', { hasText: 'Ajouter une section' }).click();
  await panel.locator('.fs-helpc-show').click();
  await bubble.locator('.tour-next').click();
  await expect(page.locator('#props [data-card-id="sub-main"] .pp-body')).toBeVisible();
  /* une fenêtre qui s'ouvre arrête les bulles */
  await page.keyboard.press('Escape');
  await expect(bubble).toHaveCount(0);
  await panel.locator('.fs-helpc-show').click();
  await expect(bubble).toBeVisible();
  await page.evaluate(() => {
    const d = document.createElement('dialog');
    document.body.append(d);
    d.showModal();
  });
  await expect(bubble).toHaveCount(0, { timeout: 3000 });
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  /* Échap referme le panneau */
  await panel.locator('.fs-helpc-q').focus();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('« Me montrer » sur l’accueil sans document : expliqué, jamais lancé', async ({ page }) => {
  await openApp(page, 'default', { lang: 'fr' });
  await page.locator('.app-menus .menu-btn', { hasText: 'Fichier' }).click();
  await page.locator('.app-menus .menu-item', { hasText: 'Fermer l’onglet' }).click();
  await expect(page.locator('.fs-home')).toBeVisible();
  await page.locator('.app-menus .menu-btn', { hasText: 'Aide' }).click();
  await page.locator('.app-menus .menu-item', { hasText: 'Centre d’aide' }).click();
  const panel = page.locator('.fs-helpc');
  await expect(panel).toBeVisible(); // au-dessus de l'accueil
  await panel.locator('.fs-helpc-guide', { hasText: 'Se repérer dans l’éditeur' }).click();
  await expect(panel.locator('.fs-helpc-show')).toHaveAttribute('aria-disabled', 'true');
  await expect(panel.locator('.fs-guide-why')).toContainText('Ouvrez d’abord une factsheet');
  await panel.locator('.fs-helpc-show').click({ force: true }); // grisé (aria-disabled) : le clic redit pourquoi, rien ne démarre
  await page.waitForTimeout(300);
  await expect(page.locator('.tour-bubble')).toHaveCount(0);
});

test('i18n : interface et recherche dans la langue affichée (anglais)', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default', { lang: 'en' });
  await page.locator('.app-menus .menu-btn', { hasText: 'Help' }).click();
  await expect(page.locator('.app-menus .menu-item', { hasText: 'Search…' })).toBeVisible();
  await page.locator('.app-menus .menu-item', { hasText: 'Search…' }).click();
  await expect(dlg(page)).toBeVisible();
  await page.locator('.fs-search-q').fill('trsh'); // faute : trash
  await expect(rows(page).filter({ hasText: 'Delete a project and get it back' })).toHaveCount(1);
  await page.locator('.fs-search-q').fill('chart'); // synonyme : dataviz
  expect(await labels(page)).toContain('New dataviz project…');
  /* cas négatifs en anglais */
  for (const [q, ok] of [
    ['printer', /pdf|printer/i],
    ['delete', /delete|remove|trash|project/i],
    ['chart', /dataviz|chart|new project/i],
    ['color', /colou?r|palette|background|text/i],
  ]) {
    await page.locator('.fs-search-q').fill(q);
    const top = (await labels(page)).slice(0, 5);
    expect(top.length, q).toBeGreaterThan(0);
    expect(
      top.filter((l) => !ok.test(l)),
      q,
    ).toEqual([]);
  }
  await page.locator('.fs-search-q').fill('printer');
  expect(await labels(page)).not.toContain('Link address');
  await page.locator('.fs-search-q').fill('maximum scale');
  const heads = await page.locator('dialog.fs-search .fs-sr-h').allTextContents();
  expect(heads).toContain('Settings');
  /* une recherche en français ne trouve pas les libellés anglais par leur français */
  await page.locator('.fs-search-q').fill('corbeille');
  await expect(rows(page).filter({ hasText: 'Delete a project and get it back' })).toHaveCount(0);
  await page.locator('.fs-search-center').click();
  const panel = page.locator('.fs-helpc');
  await expect(panel.locator('.fs-helpc-head h2')).toHaveText('Help centre');
  await panel.locator('.fs-helpc-q').fill('');
  await expect(panel.locator('.fs-helpc-theme h3', { hasText: 'Getting started' })).toHaveCount(1);
  await panel.locator('.fs-helpc-guide', { hasText: 'Export a PDF for the printer' }).click();
  await expect(panel.locator('.fs-helpc-show')).toHaveText('Show me');
  expect(errors).toEqual([]);
});
