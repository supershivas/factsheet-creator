const { test, expect } = require('@playwright/test');
const { openApp, watchErrors, DOC_KEY } = require('./helpers');
async function openViz(page, type) {
  await page
    .locator('#tree .col-row', { hasText: /Dataviz/ })
    .first()
    .click();
  const open = page.locator('#props button.primary').first();
  if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
  await open.click();
  await page.locator('.ve-tab[data-tab=viz]').click();
  await page.locator('.ve-typecard .pp-card-h b').click();
  await page.locator('.ve-typeopt', { hasText: type }).first().click();
}
/* Style des libellés : barre de mise en forme au-dessus du libellé cliqué dans l'aperçu (vizeditor.js, viz/labelstyle.js) */
test('barre de mise en forme d’un libellé : gras, taille, couleur, Échap', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  for (const [type, name] of [
    [/^Bars \(/, 'v'],
    [/^Horizontal bars/, 'h'],
    [/^Line/, 'l'],
    [/^Treemap/, 'tm'],
  ]) {
    if (name !== 'v') {
      await page.locator('.ve-typecard .pp-card-h b').click();
      await page.locator('.ve-typeopt', { hasText: type }).first().click();
    } else await openViz(page, type);
    const lab = page.locator('.ve-stage [data-text="rows.1"]').first();
    if (await lab.count()) {
      const bb = await lab.boundingBox();
      await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await expect(page.locator('.vt-bar')).toBeVisible();
      const bold = page.locator('.vt-bar button[aria-label="Bold"]');
      if ((await bold.getAttribute('aria-pressed')) !== 'true') await bold.click(); // le style suit le libellé d'un type à l'autre
      await page.locator('.vt-bar button[aria-label="Increase size"]').click();
      await page.locator('.vt-bar button[aria-label="Increase size"]').click();
      await page.locator('.vt-bar .vt-color').click();
      await page.locator('.cpop .cpop-sw').nth(1).click();
      await expect(page.locator('.vt-bar')).toBeVisible();
      await expect(page.locator('.ve-stage [data-text="rows.1"] tspan[font-weight="700"][fill]').first()).toBeVisible();
      await expect(page.locator('.vt-size')).toHaveValue(/\d/);
    }
  }
  if (await page.locator('.vt-bar').isVisible()) await page.keyboard.press('Escape');
  await expect(page.locator('.vt-bar')).toBeHidden();
  // la carte Textes ne porte plus de réglage de style
  await expect(page.locator('.ve-form').getByText('Bold labels')).toHaveCount(0);
  // « Tous les libellés » : un réglage pour tous, qui efface les styles propres de la même clé
  await page.locator('.ve-typecard .pp-card-h b').click();
  await page
    .locator('.ve-typeopt', { hasText: /^Horizontal bars/ })
    .first()
    .click();
  const l0 = page.locator('.ve-stage [data-text="rows.0"]').first();
  const b0 = await l0.boundingBox();
  await page.mouse.click(b0.x + b0.width / 2, b0.y + b0.height / 2);
  await page.locator('.vt-bar .vt-scope', { hasText: 'All labels' }).click();
  const italic = page.locator('.vt-bar button[aria-label="Italic"]');
  await italic.click();
  await expect(italic).toHaveAttribute('aria-pressed', 'true');
  /* chaque libellé est en italique, sur toutes ses lignes (un libellé long passe sur deux lignes selon les polices de la machine :
     on compte les libellés, pas les tspan) */
  await expect
    .poll(() =>
      page.locator('.ve-stage [data-text^="rows."]').evaluateAll(
        (ls) =>
          ls.length > 0 &&
          ls.every((l) => {
            const ts = [...l.querySelectorAll('tspan')];
            return ts.length > 0 && ts.every((t) => t.getAttribute('font-style') === 'italic');
          }),
      ),
    )
    .toBe(true);
  // rétablir l'origine : plus aucun style
  await page.locator('.vt-bar button[aria-label="Restore the original style of all labels"]').click();
  await expect(page.locator('.ve-stage [data-text^="rows."] tspan[font-style="italic"]')).toHaveCount(0);
  await expect(page.locator('.ve-stage [data-text^="rows."] tspan[font-weight="700"]')).toHaveCount(0);
  await page.keyboard.press('Escape'); // Échap ferme d'abord la barre
  await expect(page.locator('.vt-bar')).toBeHidden();
  await expect(page.locator('.ve')).toHaveCount(1);
  expect(errors).toEqual([]);
});
/* Canaux (anneau : titres et textes) : un titre gras par son style perd le gras ; « Tous les libellés » ne touche que les titres */
test('anneau : titre et texte des libellés réglés à part dans l’aperçu', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await openViz(page, /^Donut/);
  const title = page.locator('.ve-stage [data-text="segments.0@title"]').first();
  await expect(title).toHaveCount(1);
  await title.click();
  const bold = page.locator('.vt-bar button[aria-label="Bold"]');
  await expect(bold).toHaveAttribute('aria-pressed', 'true'); // titre gras par son style
  await bold.click();
  await expect(page.locator('.ve-stage [data-text="segments.0@title"] tspan').first()).toHaveAttribute('font-weight', '400');
  await expect(page.locator('.ve-stage [data-text="segments.1@title"] tspan').first()).toHaveAttribute('font-weight', '700');
  // tous les titres : couleur ; les textes ne bougent pas
  await page.locator('.vt-bar .vt-scope', { hasText: 'All labels' }).click();
  await page.locator('.vt-bar .vt-color').click();
  await page.locator('.cpop .cpop-sw').nth(1).click();
  const nT = await page.locator('.ve-stage [data-text$="@title"]').count();
  await expect(page.locator('.ve-stage [data-text$="@title"]:has(tspan[fill])')).toHaveCount(nT);
  await expect(page.locator('.ve-stage [data-text$="@text"] tspan[fill]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.vt-bar')).toBeHidden();
  expect(errors).toEqual([]);
});
/* Contrat dans l'éditeur (lots 3 et 4 de l'audit) : pour chaque type, un libellé d'élément ouvre la barre de mise en forme (« Ce libellé »)
   et une couleur de l'aperçu ouvre le choix de couleur, qui change le dessin */
test('chaque type : libellé et couleur réglables depuis l’aperçu', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await openApp(page, 'default');
  for (const kind of ['timeline', 'sankey', 'treemap', 'bubbles', 'sunburst', 'pictoH', 'scatter', 'survey', 'icons']) {
    await page.evaluate(
      ([key, kind]) => {
        const doc = JSON.parse(localStorage.getItem(key));
        const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
        col.viz = { kind, opts: null, head: { title: '', source: '' }, side: { pos: 'none' } };
        localStorage.setItem(key, JSON.stringify(doc));
      },
      [DOC_KEY, kind],
    );
    await page.reload();
    await page.waitForSelector('#stage .page');
    await page
      .locator('#tree .col-row', { hasText: /Dataviz/ })
      .first()
      .click();
    const open = page.locator('#props button.primary').first();
    if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
    await open.click();
    await page.locator('.ve-tab[data-tab=viz]').click();
    await page.waitForTimeout(400); // aperçu redessiné après le chargement des polices et l'ajustement du zoom
    const lab = page.locator('.ve-stage [data-text]:not([data-text="*"])').filter({ visible: true }).first();
    if (kind !== 'scatter' && kind !== 'survey') {
      await expect(lab, kind).toHaveCount(1);
      await lab.click({ force: true }); // un calque de glisser (réordonner) est posé par-dessus : clic à l'emplacement du libellé
      await expect(page.locator('.vt-bar'), kind).toBeVisible();
      await expect(page.locator('.vt-bar .vt-scope', { hasText: 'This label' }), kind).toHaveCount(1);
      await expect(page.locator('.vt-bar'), kind).not.toContainText('null');
      await page.locator('.vt-bar button[aria-label="Italic"]').click();
      await expect(page.locator('.ve-stage [font-style="italic"], .ve-stage [style*="italic"]').first(), kind).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('.vt-bar')).toBeHidden();
      await page.waitForTimeout(300);
    }
    let path = null,
      before;
    {
      // toutes les formes colorées, liste d'icônes comprise
      const sw = page.locator('.ve-stage [data-color]').filter({ visible: true }).first();
      await expect(sw, kind).toHaveCount(1);
      /* un point à l'intérieur de la forme (le centre du cadre d'un arc de soleil tombe hors de l'arc) */
      const pt = await sw.evaluate((el) => {
        const shape = el.matches('path, rect, circle')
            ? el
            : [...el.querySelectorAll('path, rect, circle')].find((x) => !x.closest('clipPath')),
          b = shape.getBBox(),
          m = shape.getScreenCTM(),
          svg = shape.ownerSVGElement;
        const at = [0.5, ...Array.from({ length: 11 }, (_, k) => (k + 1) / 12)]; // le centre d'abord
        for (const i of at)
          for (const j of at) {
            const p = svg.createSVGPoint();
            p.x = b.x + b.width * i;
            p.y = b.y + b.height * j;
            if (!shape.isPointInFill || shape.isPointInFill(p)) {
              const q = p.matrixTransform(m);
              return { x: q.x, y: q.y };
            }
          }
        return null;
      });
      path = await page.evaluate(({ x, y }) => {
        const n = document
          .elementsFromPoint(x, y)
          .map((e) => (e.closest ? e.closest('[data-color]') : null))
          .find(Boolean);
        return n && n.getAttribute('data-color');
      }, pt); // l'élément réellement sous le point (celui que l'éditeur choisit)
      expect(path, kind).toBeTruthy();
      before = await page.evaluate((p) => {
        const doc = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
        const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
        return p.split('.').reduce((o, k) => (o == null ? o : o[k]), col.viz.opts) || '';
      }, path);
      await page.mouse.click(pt.x, pt.y);
      await expect(page.locator('.cpop'), kind).toBeVisible();
      await page.locator('.cpop .cpop-sw:not(.on)').nth(1).click(); // une autre couleur que l'actuelle
    }
    await page.locator('.ve-bar button.primary').click();
    await expect(page.locator('.ve-bar')).toHaveCount(0);
    if (path) {
      const after = await page.evaluate((p) => {
        const doc = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
        const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
        return p.split('.').reduce((o, k) => (o == null ? o : o[k]), col.viz.opts) || '';
      }, path);
      expect(after, kind).toBeTruthy();
      expect(after, kind).not.toBe(before);
    }
  }
  expect(errors).toEqual([]);
});
/* Tous les onglets fermés : accueil sans bouton fermer, gardé au rechargement (editor/workspace.js, onglet fantôme) */
test('tout fermer : l’accueil reste, aucun onglet, même après rechargement', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page
    .locator('.fs-tab button[aria-label]')
    .filter({ has: page.locator('.ti-x') })
    .first()
    .click()
    .catch(() => {});
  const dlg = page.locator('dialog[open] button.danger');
  if (await dlg.count()) await dlg.click();
  await expect(page.locator('.fs-home')).toBeVisible();
  await expect(page.locator('.fs-tab')).toHaveCount(0);
  await expect(page.locator('.fh-close')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.fs-home')).toBeVisible();
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(page.locator('.fs-home')).toBeVisible();
  await expect(page.locator('.fs-tab')).toHaveCount(0);
  await page.locator('.fs-home button.primary').click();
  await expect(page.locator('.fs-home')).toBeHidden();
  await expect(page.locator('.fs-tab')).toHaveCount(1);
  expect(errors).toEqual([]);
});

/* Textes modifiables au clic : la barre du libellé porte son texte (réécrit pendant la frappe), un style du document, les valeurs et les nœuds */
test('aperçu : texte, valeur, nœud et style réécrits depuis la barre', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  const setKind = async (kind) => {
    await page.evaluate(
      ([key, kind]) => {
        const doc = JSON.parse(localStorage.getItem(key));
        const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
        col.viz = { kind, opts: null, head: { title: 'Titre de test', source: 'Source de test' }, side: { pos: 'none' } };
        localStorage.setItem(key, JSON.stringify(doc));
      },
      [DOC_KEY, kind],
    );
    await page.reload();
    await page.waitForSelector('#stage .page');
    await page
      .locator('#tree .col-row', { hasText: /Dataviz/ })
      .first()
      .click();
    const open = page.locator('#props button.primary').first();
    if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
    await open.click();
    await page.locator('.ve-tab[data-tab=viz]').click();
    await page.waitForTimeout(400);
  };
  const vizOpts = () =>
    page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
      return d.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz).viz;
    });
  await setKind('hbars');
  // libellé : texte réécrit pendant la frappe, le focus reste dans le champ
  await page.locator('.ve-stage [data-text="rows.0"]').first().click({ force: true });
  const inp = page.locator('.vt-edit .vt-in').first();
  await expect(inp).toHaveValue(/criterion/);
  await inp.fill('Brand new label');
  await expect(page.locator('.ve-stage svg')).toContainText('Brand new label');
  await expect(inp).toBeFocused();
  // style du document : « Titre de section » grossit le libellé
  await page.locator('.vt-bar .vt-style').selectOption('section');
  await expect
    .poll(async () => +(await page.locator('.ve-stage [data-text="rows.0"] [font-size]').first().getAttribute('font-size')))
    .toBeGreaterThan(20);
  await page.keyboard.press('Escape');
  // valeur d'une cellule
  await page.locator('.ve-stage [data-text^="val:rows.1.v.0"]').first().click({ force: true });
  await page.locator('.vt-edit .vt-in').fill('33');
  await expect(page.locator('.ve-stage svg')).toContainText('33%');
  await page.keyboard.press('Escape');
  // titre de la dataviz
  await page.locator('.ve-stage [data-text="head@title"]').click();
  await page.locator('.vt-edit .vt-in').fill('Autre titre');
  await expect(page.locator('.ve-stage .viz-title')).toContainText('Autre titre');
  await page.keyboard.press('Escape');
  await page.locator('.ve-bar button.primary').click();
  let v = await vizOpts();
  expect(v.opts.rows[0].label).toBe('Brand new label');
  expect(v.opts.rows[1].v[0]).toBe(33);
  expect(v.head.title).toBe('Autre titre');
  // nœud calculé (sankey) : renommé dans toutes les lignes, son style le suit
  await setKind('sankey');
  await page.locator('.ve-stage [data-text="node:Budget"]').first().click({ force: true });
  await page.locator('.vt-bar button[aria-label="Italic"]').click();
  const nIn = page.locator('.vt-edit .vt-in');
  await nIn.fill('Total');
  await nIn.press('Enter');
  await expect(page.locator('.ve-stage [data-text="node:Total"]')).toHaveCount(1);
  await expect(page.locator('.ve-stage [data-text="node:Total"]')).toHaveAttribute('font-style', 'italic');
  await page.keyboard.press('Escape');
  await page.locator('.ve-bar button.primary').click();
  v = await vizOpts();
  expect(v.opts.rows.filter((r) => r.source === 'Total').length).toBeGreaterThan(0);
  expect(v.opts.rows.some((r) => r.source === 'Budget' || r.target === 'Budget')).toBe(false);
  expect(v.opts.nodeSt.Total.italic).toBe(true);
  expect(errors).toEqual([]);
});

test('lot 6 : titre d’axe et texte du centre de l’anneau réécrits au clic', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  for (const [kind, sel, txt, key] of [
    ['scatter', '[data-text="opt:xTitle"]', 'New axis title', 'xTitle'],
    ['donut', '[data-text="opt:totalTpl"]', 'Total', 'totalTpl'],
  ]) {
    await page.evaluate(
      ([key, kind]) => {
        const doc = JSON.parse(localStorage.getItem(key));
        const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
        col.viz = { kind, opts: null, head: { title: '', source: '' }, side: { pos: 'none' } };
        localStorage.setItem(key, JSON.stringify(doc));
      },
      [DOC_KEY, kind],
    );
    await page.reload();
    await page.waitForSelector('#stage .page');
    await page
      .locator('#tree .col-row', { hasText: /Dataviz/ })
      .first()
      .click();
    const open = page.locator('#props button.primary').first();
    if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
    await open.click();
    await page.locator('.ve-tab[data-tab=viz]').click();
    await page.waitForTimeout(400);
    const target = page.locator(`.ve-stage ${sel} text, .ve-stage text${sel}`).first(); // une ligne du texte (le centre de l'anneau en a plusieurs)
    await target.click({ force: true });
    const inp = page.locator('.vt-edit .vt-in');
    await expect(inp).toHaveCount(1);
    await inp.fill(txt);
    await expect(page.locator(`.ve-stage ${sel}`).first()).toContainText(txt);
    /* style du texte de réglage : italique, sur tous ses textes */
    await expect(page.locator('.vt-bar .vt-scope', { hasText: 'This text' })).toHaveCount(1);
    await page.locator('.vt-bar button[aria-label="Italic"]').click();
    await expect(
      page.locator(`.ve-stage ${sel} text[font-style="italic"], .ve-stage text${sel}[font-style="italic"]`).first(),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('.ve-bar button.primary').click();
    const v = await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
      return d.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz).viz.opts;
    });
    expect(v[key]).toBe(txt);
  }
  expect(errors).toEqual([]);
});

test('valeurs chiffrées : style de toutes les valeurs réglé au clic sur une valeur', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.evaluate((key) => {
    const doc = JSON.parse(localStorage.getItem(key));
    const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
    col.viz = { kind: 'hbars', opts: null, head: { title: '', source: '' }, side: { pos: 'none' } };
    localStorage.setItem(key, JSON.stringify(doc));
  }, DOC_KEY);
  await page.reload();
  await page.waitForSelector('#stage .page');
  await page
    .locator('#tree .col-row', { hasText: /Dataviz/ })
    .first()
    .click();
  const open = page.locator('#props button.primary').first();
  if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
  await open.click();
  await page.locator('.ve-tab[data-tab=viz]').click();
  await page.waitForTimeout(400);
  const vals = page.locator('.ve-stage [data-text^="val:"]');
  const size0 = +(await vals.first().getAttribute('font-size'));
  await vals.first().click({ force: true });
  await expect(page.locator('.vt-bar .vt-scope', { hasText: 'All values' })).toHaveCount(1);
  await expect(page.locator('.vt-edit .vt-in')).toHaveCount(1); // le nombre reste modifiable
  await page.locator('.vt-bar button[aria-label="Italic"]').click();
  await page.locator('.vt-bar button[aria-label="Increase size"]').click();
  const n = await vals.count();
  await expect(page.locator('.ve-stage [data-text^="val:"][font-style="italic"]')).toHaveCount(n);
  expect(+(await vals.nth(1).getAttribute('font-size'))).toBeGreaterThan(size0);
  await page.keyboard.press('Escape');
  await page.locator('.ve-bar button.primary').click();
  const st = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
    return d.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz).viz.opts.namesOf;
  });
  expect(st.val.italic).toBe(true);
  expect(st.val.size).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('sankey : couleur d’un nœud choisie au clic, ses flux la suivent, elle suit un renommage', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.evaluate((key) => {
    const doc = JSON.parse(localStorage.getItem(key));
    const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
    col.viz = { kind: 'sankey', opts: null, head: { title: '', source: '' }, side: { pos: 'none' } };
    localStorage.setItem(key, JSON.stringify(doc));
  }, DOC_KEY);
  await page.reload();
  await page.waitForSelector('#stage .page');
  await page
    .locator('#tree .col-row', { hasText: /Dataviz/ })
    .first()
    .click();
  const open = page.locator('#props button.primary').first();
  if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
  await open.click();
  await page.locator('.ve-tab[data-tab=viz]').click();
  await page.waitForTimeout(400);
  const node = page.locator('.ve-stage [data-color="ncolor:Budget"]');
  await node.click({ force: true });
  await expect(page.locator('.cpop')).toBeVisible();
  const pick = page.locator('.cpop .cpop-sw:not(.on)').nth(2);
  await pick.click();
  const fill = await page.locator('.ve-stage [data-color="ncolor:Budget"]').getAttribute('fill');
  // flux sans couleur propre partant du nœud : même couleur
  const links = await page
    .locator('.ve-stage path[stroke]')
    .evaluateAll((ns, f) => ns.filter((n) => n.getAttribute('stroke') === f).length, fill);
  expect(links).toBeGreaterThan(0);
  // renommer le nœud : la couleur le suit
  await page.locator('.ve-stage [data-text="node:Budget"]').first().click({ force: true });
  await page.locator('.vt-edit .vt-in').fill('Total');
  await page.locator('.vt-edit .vt-in').press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.locator('.ve-stage [data-color="ncolor:Total"]')).toHaveAttribute('fill', fill);
  await page.locator('.ve-bar button.primary').click();
  const nc = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
    return d.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz).viz.opts.nodeColors;
  });
  expect(Object.keys(nc)).toEqual(['Total']);
  expect(`var(--c-${nc.Total.color})`).toBe(fill);
  expect(errors).toEqual([]);
});

test('grille, axe et repère : couleur choisie au clic sur le trait', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page.evaluate((key) => {
    const doc = JSON.parse(localStorage.getItem(key));
    const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
    col.viz = { kind: 'hbars', opts: null, head: { title: '', source: '' }, side: { pos: 'none' } };
    localStorage.setItem(key, JSON.stringify(doc));
  }, DOC_KEY);
  await page.reload();
  await page.waitForSelector('#stage .page');
  await page
    .locator('#tree .col-row', { hasText: /Dataviz/ })
    .first()
    .click();
  const open = page.locator('#props button.primary').first();
  if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
  await open.click();
  await page.locator('.ve-tab[data-tab=viz]').click();
  // repère affiché (carte Axes et grille)
  await page.locator('.ve-form .pp-q').fill(' ');
  await page.locator('.ve-form .pp-switchrow', { hasText: 'Reference line' }).locator('button[role=switch]').click();
  await page.locator('.ve-form .pp-q').fill(' ');
  await page.locator('.ve-form button', { hasText: 'Average of the data' }).click(); // repère à la moyenne des données
  await page.locator('.ve-form .pp-q').fill('');
  await page.waitForTimeout(300);
  const picks = {};
  for (const kind of ['axis', 'grid', 'ref']) {
    const g = page.locator(`.ve-stage [data-color="lines.${kind}.color"]`).first();
    await expect(g, kind).toHaveCount(1);
    await g.click({ force: true });
    await expect(page.locator('.cpop'), kind).toBeVisible();
    await page.locator('.cpop .cpop-sw:not(.on)').nth(1).click();
    picks[kind] = await page.locator(`.ve-stage [data-color="lines.${kind}.color"] line`).first().getAttribute('stroke');
    expect(picks[kind], kind).toMatch(/^var\(--c-/);
  }
  await page.locator('.ve-bar button.primary').click();
  const lines = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('factsheet-creator-v1'));
    return d.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz).viz.opts.lines;
  });
  for (const kind of ['axis', 'grid', 'ref']) expect(`var(--c-${lines[kind].color})`).toBe(picks[kind]);
  // la page (hors éditeur) dessine les traits à ces couleurs, sans zone de clic
  await expect(page.locator('#stage .page:not(.ovf-clone) [data-color^="lines."]')).toHaveCount(0);
  expect(await page.locator(`#stage .page:not(.ovf-clone) line[stroke="${picks.axis}"]`).count()).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
