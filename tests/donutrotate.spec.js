const { test, expect } = require('@playwright/test');
const { openApp, watchErrors, DOC_KEY } = require('./helpers');

/* Tourner un anneau à la souris : les libellés ne tremblent pas (14 déc. 2026).
   Cause du tremblement : un libellé dont le segment frôlait le haut ou le bas changeait de colonne à chaque degré ; le dessin
   changeait de hauteur, « Ajuster » changeait l'échelle et recentrait la feuille, l'anneau bougeait sous la souris, l'angle lu aussi.
   Remède : cadrage figé pendant le geste (vizeditor/preview.js, holdView) et côté gardé près du haut et du bas (viz/sticky.js). */

async function openDonut(page, opts) {
  await openApp(page, 'default');
  await page.evaluate(
    ([key, o]) => {
      const doc = JSON.parse(localStorage.getItem(key));
      const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
      col.viz = { kind: 'donut', opts: o, head: { title: '', source: '' }, side: { pos: 'none' } };
      localStorage.setItem(key, JSON.stringify(doc));
    },
    [DOC_KEY, opts],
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
}

/** centre de l'anneau à l'écran, rayon moyen, et côté de chaque libellé (1 = droite du centre, -1 = gauche) */
const look = (page) =>
  page.evaluate(() => {
    const ring = [...document.querySelectorAll('.ve-stage [data-hit^="ring:"]')].map((n) => n.getBoundingClientRect());
    const L = Math.min(...ring.map((r) => r.left)),
      R = Math.max(...ring.map((r) => r.right)),
      T = Math.min(...ring.map((r) => r.top)),
      B = Math.max(...ring.map((r) => r.bottom));
    const cx = (L + R) / 2,
      cy = (T + B) / 2;
    const sides = {};
    for (const n of document.querySelectorAll('.ve-stage [data-text^="segments."]')) {
      const r = n.getBoundingClientRect(),
        k = n.getAttribute('data-text').split('@')[0];
      if (!(k in sides)) sides[k] = r.left + r.width / 2 > cx ? 1 : -1;
    }
    return { cx, cy, r: ((R - L) / 2) * 0.88, sides };
  });

test('anneau : tourner pas à pas ne fait pas changer un libellé de côté plus d’une fois, l’anneau reste sous la souris', async ({
  page,
}) => {
  const errors = watchErrors(page);
  /* 7 segments aux libellés de longueurs très différentes : les colonnes de gauche et de droite n'ont pas la même hauteur */
  const segments = [30, 6, 18, 4, 22, 9, 11].map((value, i) => ({
    value,
    title: `Segment ${i + 1}`,
    text: i % 2 ? 'Un texte assez long pour tenir sur trois ou quatre lignes dans la colonne des libellés' : 'Court',
  }));
  await openDonut(page, { style: 'donut', layout: 'around', ringAlign: 'center', segments });
  const s0 = await look(page);
  await page.mouse.move(s0.cx + s0.r, s0.cy);
  await page.mouse.down();
  const flips = {},
    drift = [];
  let prev = null;
  /* un demi-tour, par pas de 2° : chaque milieu de segment passe au plus une fois le haut ou le bas */
  for (let k = 1; k <= 90; k++) {
    const a = (k * 2 * Math.PI) / 180;
    await page.mouse.move(s0.cx + s0.r * Math.cos(a), s0.cy + s0.r * Math.sin(a));
    const s = await look(page);
    drift.push(Math.hypot(s.cx - s0.cx, s.cy - s0.cy));
    if (prev) for (const key of Object.keys(s.sides)) if (prev[key] && prev[key] !== s.sides[key]) flips[key] = (flips[key] || 0) + 1;
    prev = s.sides;
  }
  await page.mouse.up();
  expect(Math.max(...drift)).toBeLessThan(2);
  expect(Math.max(0, ...Object.values(flips))).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
