const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

/* Barre d'un libellé (vizeditor/labelbar.js, 14 déc. 2026) : déplaçable par sa poignée, champ de texte à la hauteur de son
   contenu (8 lignes au plus), interlignage serré / normal / large (`st.lead`, viz/labelstyle.js) pour les types à libellés
   sur plusieurs lignes (`leads: true`). */

test('interlignage : chaque type qui le propose en tient compte au dessin', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const LONG = 'Un libellé très long qui doit forcément passer sur plusieurs lignes dans la place disponible';
    const longify = (o) => {
      for (const v of Object.values(o))
        if (Array.isArray(v))
          v.forEach((it) => {
            if (it && typeof it === 'object')
              for (const kk of ['label', 'title', 'text', 'name']) if (typeof it[kk] === 'string') it[kk] = LONG;
          });
      return o;
    };
    const out = {};
    for (const [k, vt] of Object.entries(VIZ_TYPES)) {
      if (!vt.leads) continue;
      const sig = (lead) => {
        const o = longify(JSON.parse(JSON.stringify(vt.defaults())));
        o.names = { lead };
        o.namesOf = Object.fromEntries(['title', 'text'].map((c) => [c, { lead }]));
        const host = document.createElement('div');
        host.append(vt.render(o, 400, { locale: 'en-GB', rc, ui: { sel: -1 } }).node);
        document.body.append(host);
        const svg = host.querySelector('svg');
        const h = svg ? +svg.getAttribute('height') : 0;
        const ys = [...host.querySelectorAll('text,tspan')].map((n) => n.getAttribute('y')).join(',');
        const css = (host.innerHTML.match(/line-height:[^;"]*/g) || []).join(',');
        host.remove();
        return { key: h + '|' + ys + '|' + css, h };
      };
      const tight = sig('tight'),
        loose = sig('loose');
      out[k] = tight.key !== loose.key;
    }
    return out;
  });
  expect(Object.keys(r).sort()).toEqual(['bars', 'donut', 'hbars', 'heatmap', 'hstack', 'icons', 'timeline', 'vstack']);
  for (const [k, changed] of Object.entries(r)) expect(changed, k).toBe(true);
});

test('barre d’un libellé : poignée, hauteur du champ, interlignage', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page
    .locator('#tree .col-row', { hasText: /Dataviz/ })
    .first()
    .click();
  const open = page.locator('#props button.primary').first();
  if (!(await open.count())) await page.locator('#props .pp-chev').first().click();
  await open.click();
  await page.locator('.ve-tab[data-tab=viz]').click();
  await page.locator('.ve-typecard .pp-card-h b').click();
  await page
    .locator('.ve-typeopt', { hasText: /^Timeline/ })
    .first()
    .click();
  await page.locator('.ve-stage [data-text="rows.0"]').first().click({ force: true }); // zone de réordonnancement par-dessus : le clic passe au texte (pickAt)
  const bar = page.locator('.vt-bar');
  await expect(bar).toBeVisible();
  /* interlignage : trois crans, « normal » allumé, « large » s'enregistre */
  await expect(bar.locator('button[aria-label="Normal line spacing"]')).toHaveAttribute('aria-pressed', 'true');
  await bar.locator('button[aria-label="Wide line spacing"]').click();
  await expect(bar.locator('button[aria-label="Wide line spacing"]')).toHaveAttribute('aria-pressed', 'true');
  /* champ de texte : grandit avec les lignes, 8 lignes au plus */
  const ta = bar.locator('textarea.vt-in').first();
  const h1 = (await ta.boundingBox()).height;
  await ta.fill('1\n2\n3\n4');
  const h4 = (await ta.boundingBox()).height;
  expect(h4).toBeGreaterThan(h1 + 30);
  await ta.fill(Array.from({ length: 14 }, (_, i) => String(i + 1)).join('\n'));
  const h14 = (await ta.boundingBox()).height;
  expect(h14).toBeLessThan(8 * 18 + 30);
  expect(await ta.evaluate((n) => getComputedStyle(n).overflowY)).toBe('auto');
  /* poignée : la barre suit le pointeur et reste où on l'a posée, même après une retouche */
  const g = await bar.locator('.vt-grip').boundingBox(),
    b0 = await bar.boundingBox();
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  const dx = b0.x > 400 ? -120 : 120, // vers le milieu de l'écran : jamais bloquée par un bord
    dy = b0.y > 400 ? -90 : 90;
  await page.mouse.move(g.x + g.width / 2 + dx, g.y + g.height / 2 + dy, { steps: 6 });
  await page.mouse.up();
  const b1 = await bar.boundingBox();
  expect(Math.round(b1.x - b0.x)).toBe(dx);
  expect(Math.round(b1.y - b0.y)).toBe(dy);
  await bar.locator('button[aria-label="Bold"]').click();
  const b2 = await bar.boundingBox();
  expect(Math.round(b2.x)).toBe(Math.round(b1.x));
  expect(Math.round(b2.y)).toBe(Math.round(b1.y));
  await page.keyboard.press('Escape');
  await expect(bar).toBeHidden();
  expect(errors).toEqual([]);
});
