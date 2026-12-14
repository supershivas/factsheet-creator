const { test, expect } = require('@playwright/test');
const { openApp, watchErrors, DOC_KEY } = require('./helpers');

/* Lot 3 de l'audit des options (14 déc. 2026) : placement de la légende (viz/legendplace.js) — en haut ou en bas, alignée ;
   à gauche ou à droite du graphique ; libre sur le graphique — et glisser la légende dans l'aperçu avec ses aimants (vizeditor/legenddrag.js). */

const bench = async (page) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  /* polices du document : les largeurs mesurées (canvas) sont celles du rendu */
  await page.addStyleTag({ url: '/css/fonts.css' });
  await page.addStyleTag({ content: 'body { font-family: "Source Sans 3"; }' });
  await page.evaluate(async () => {
    await Promise.all(
      ['400 16px "Source Sans 3"', '600 16px "Source Sans 3"', '700 16px "Source Sans 3"'].map((f) => document.fonts.load(f)),
    );
  });
};

/* types qui dessinent une légende séparée, et le réglage qui l'affiche */
const WITH_LEGEND = {
  bars: { legend: true },
  hbars: { legend: true },
  line: { legend: true },
  scatter: { legend: true },
  survey: { legend: true },
  waffle: { legend: true },
  sunburst: { legend: true },
  bubbles: { legend: true },
  treemap: { legend: true },
  hstack: { names: 'legend' },
  vstack: { names: 'legend' },
  heatmap: {},
};

test('chaque type place sa légende partout où sa liste le permet, sans changer de largeur', async ({ page }) => {
  await bench(page);
  const out = await page.evaluate((WITH) => {
    const { VIZ_TYPES, renderViz, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const W = 420;
    const res = {};
    for (const [kind, on] of Object.entries(WITH)) {
      const t = VIZ_TYPES[kind],
        f = t.fields.find((x) => x.k === 'legendPos');
      const draw = (x) => {
        const host = document.createElement('div');
        host.style.width = W + 'px';
        host.append(renderViz({ kind, opts: { ...t.defaults(), ...on, ...x } }, W, { locale: 'en-GB', rc }));
        document.body.append(host);
        const svg = host.querySelector('svg'),
          lg = svg && [...svg.children].find((c) => c.classList.contains('lg'));
        if (!lg) return { none: true };
        const S = svg.getBoundingClientRect(),
          L = lg.getBoundingClientRect(),
          body = [...svg.children].filter((c) => c !== lg && c.tagName !== 'defs');
        const B = body.map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0 || r.height > 0);
        const bb = B.length
          ? { left: Math.min(...B.map((r) => r.left)), right: Math.max(...B.map((r) => r.right)), top: Math.min(...B.map((r) => r.top)) }
          : null;
        host.remove();
        return {
          w: +svg.getAttribute('width'),
          h: +svg.getAttribute('height'),
          place: lg.getAttribute('data-place'),
          l: L.left - S.left,
          r: S.right - L.right,
          t: L.top - S.top,
          bottom: S.bottom - L.bottom,
          lw: L.width,
          bodyLeft: bb ? bb.left - S.left : 0,
          bodyRight: bb ? S.right - bb.right : 0,
        };
      };
      const opts = Object.keys(f.options);
      const r = { opts };
      r.bottom = draw({ legendPos: 'bottom' });
      r.top = draw({ legendPos: 'top' });
      r.right = draw({ legendPos: 'bottom', legendAlign: 'right' });
      if (opts.includes('left')) r.sideL = draw({ legendPos: 'left' });
      if (opts.includes('right')) r.sideR = draw({ legendPos: 'right', legendVAlign: 'middle' });
      if (opts.includes('free')) {
        r.free00 = draw({ legendPos: 'free', legendAt: [0, 0] });
        r.free11 = draw({ legendPos: 'free', legendAt: [1, 1] });
      }
      res[kind] = r;
    }
    return res;
  }, WITH_LEGEND);

  for (const [kind, r] of Object.entries(out)) {
    const at = (x) => `${kind} ${x}`;
    expect(r.bottom.none, at('légende dessinée')).toBeFalsy();
    expect(r.bottom.place, at('bas')).toBe('bottom');
    expect(r.top.place, at('haut')).toBe('top');
    expect(r.top.t, at('haut : légende en tête')).toBeLessThan(r.bottom.t);
    /* alignée à droite : la légende touche le bord droit */
    expect(r.right.r, at('alignée à droite')).toBeLessThan(2);
    for (const k of ['sideL', 'sideR', 'free00', 'free11']) if (r[k]) expect(r[k].w, at(k + ' : largeur')).toBe(420);
    if (r.sideL) {
      expect(r.sideL.place, at('gauche')).toBe('left');
      expect(r.sideL.l, at('gauche : légende au bord')).toBeLessThan(1.5);
      expect(r.sideL.bodyLeft, at('gauche : le graphique laisse la place')).toBeGreaterThan(r.sideL.lw);
    }
    if (r.sideR) {
      expect(r.sideR.place, at('droite')).toBe('right');
      expect(r.sideR.bodyRight, at('droite : le graphique laisse la place')).toBeGreaterThan(r.sideR.lw - 1);
    }
    if (r.free00) {
      expect(r.free00.place, at('libre')).toBe('free');
      expect(r.free00.l, at('libre 0,0 : à gauche')).toBeLessThan(1.5);
      expect(r.free00.t, at('libre 0,0 : en haut')).toBeLessThan(4); // pastille centrée dans sa ligne
      expect(r.free11.r, at('libre 1,1 : à droite')).toBeLessThan(2);
      expect(r.free11.bottom, at('libre 1,1 : en bas')).toBeLessThan(4);
      /* la légende posée sur le graphique ne réserve plus de bande */
      expect(r.free00.h, at('libre : sans bande réservée')).toBeLessThanOrEqual(r.bottom.h);
    }
  }
});

test('anneau : la légende passe au-dessus de l’anneau', async ({ page }) => {
  await bench(page);
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderViz, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const pos = (x) => {
      const host = document.createElement('div');
      host.append(
        renderViz({ kind: 'donut', opts: { ...VIZ_TYPES.donut.defaults(), layout: 'legend', ...x } }, 260, { locale: 'en-GB', rc }),
      );
      document.body.append(host);
      const svg = host.querySelector('svg'),
        lg = svg.querySelector('g.lg'),
        ring = svg.querySelector('path');
      const out = { lg: lg.getBoundingClientRect().top, ring: ring.getBoundingClientRect().top, h: +svg.getAttribute('height') };
      host.remove();
      return out;
    };
    return { bottom: pos({}), top: pos({ legendPos: 'top' }) };
  });
  expect(r.bottom.lg).toBeGreaterThan(r.bottom.ring);
  expect(r.top.lg).toBeLessThan(r.top.ring);
  expect(r.top.h).toBe(r.bottom.h);
});

/** remplace la 1re dataviz du document par `viz`, recharge et ouvre l'éditeur sur l'onglet Visualisation (comme textclick.spec.js) */
async function openWith(page, viz) {
  await page.evaluate(
    ([key, viz]) => {
      const doc = JSON.parse(localStorage.getItem(key));
      const col = doc.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz);
      col.viz = { head: { title: '', source: '' }, side: { pos: 'none' }, ...viz };
      localStorage.setItem(key, JSON.stringify(doc));
    },
    [DOC_KEY, viz],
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
  await page.waitForTimeout(300);
}
async function saved(page) {
  await page.locator('.ve-bar button.primary').click();
  return page.evaluate((key) => {
    const d = JSON.parse(localStorage.getItem(key));
    return d.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.viz).viz;
  }, DOC_KEY);
}

/* éditeur : glisser la légende des barres sur le graphique la pose librement (calée sur la grille), vers un bord la range sur ce bord,
   Échap annule, Alt ignore les aimants, un simple clic sur un nom de la légende ouvre toujours sa barre de mise en forme */
test('glisser la légende dans l’aperçu : aimants, bords, Échap, clic', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await openWith(page, { kind: 'bars', opts: null });
  const d = await saved(page);
  await openWith(page, { kind: 'bars', opts: { ...d.opts, legend: true } });
  const stage = page.locator('.ve-stage');
  const lg = stage.locator('svg g.lg');
  await expect(lg).toHaveCount(1);
  const svgBox = () => stage.locator('svg').first().boundingBox();
  const drag = async (to, { esc = false, alt = false } = {}) => {
    const b = await lg.boundingBox();
    await page.mouse.move(b.x + 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + 12, b.y + b.height / 2 - 12, { steps: 3 });
    if (alt) await page.keyboard.down('Alt');
    await page.mouse.move(to.x, to.y, { steps: 6 });
    if (esc) await page.keyboard.press('Escape');
    await page.mouse.up();
    if (alt) await page.keyboard.up('Alt');
  };
  const place = () => lg.getAttribute('data-place');

  /* au milieu du graphique : libre, calée sur la grille de 6 */
  let S = await svgBox();
  await drag({ x: S.x + S.width * 0.5, y: S.y + S.height * 0.4 });
  await expect.poll(place).toBe('free');
  await expect(page.locator('.ve-lgrid')).toHaveCount(0);
  await expect(page.locator('.vt-bar')).toBeHidden(); // le glissement n'est pas un clic
  /* vers le bord gauche : rangée à gauche du graphique, à mi-hauteur */
  S = await svgBox();
  await drag({ x: S.x + 2, y: S.y + S.height * 0.5 });
  await expect.poll(place).toBe('left');
  /* Échap pendant le geste : rien ne change */
  S = await svgBox();
  await drag({ x: S.x + S.width * 0.5, y: S.y + 3 }, { esc: true });
  await expect.poll(place).toBe('left');
  let v = await saved(page);
  expect([v.opts.legendPos, v.opts.legendVAlign]).toEqual(['left', 'middle']);

  await openWith(page, v);
  /* vers le haut, côté droit : en haut, alignée à droite */
  S = await svgBox();
  await drag({ x: S.x + S.width * 0.9, y: S.y + 2 });
  await expect.poll(place).toBe('top');
  v = await saved(page);
  expect([v.opts.legendPos, v.opts.legendAlign]).toEqual(['top', 'right']);

  await openWith(page, v);
  S = await svgBox();
  await drag({ x: S.x + S.width * 0.5, y: S.y + S.height * 0.45 });
  await expect.poll(place).toBe('free');
  v = await saved(page);
  expect(v.opts.legendPos).toBe('free');
  for (const x of v.opts.legendAt) expect(Math.abs(x * 6 - Math.round(x * 6))).toBeLessThan(1e-6);

  /* sans aimants (Alt) : libre, au pixel */
  await openWith(page, v);
  S = await svgBox();
  await drag({ x: S.x + S.width * 0.37, y: S.y + S.height * 0.53 }, { alt: true });
  await expect.poll(place).toBe('free');
  /* clic simple sur un nom : la barre du libellé s'ouvre, la légende ne bouge pas */
  await stage.locator('svg g.lg text').last().click();
  await expect(page.locator('.vt-bar')).toBeVisible();
  v = await saved(page);
  expect(v.opts.legendPos).toBe('free');
  expect(v.opts.legendAt.some((x) => Math.abs(x * 6 - Math.round(x * 6)) > 1e-3)).toBe(true);
  expect(errors).toEqual([]);
});
