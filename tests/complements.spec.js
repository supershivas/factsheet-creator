const { test, expect } = require('@playwright/test');

/* Lot 5 de l'audit des options (14 déc. 2026) : compléments par type — valeurs et noms extérieurs du sunburst, titres d'axes des
   barres horizontales, axe et repère des barres empilées (hors 100 %), forme et contour des points (courbes, nuage, enquête),
   écarts de la frise et des pictogrammes simples, liste à icônes en grille. */

const bench = async (page) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  await page.addStyleTag({ url: '/css/fonts.css' });
  await page.addStyleTag({ url: '/css/tokens.css' });
  await page.addStyleTag({ url: '/css/doc.css' });
  await page.addStyleTag({ content: 'body { font-family: "Source Sans 3"; }' });
  await page.evaluate(async () => {
    await Promise.all(['400 16px "Source Sans 3"', '700 16px "Source Sans 3"'].map((f) => document.fonts.load(f)));
  });
};

test('rendu des compléments du lot 5', async ({ page }) => {
  await bench(page);
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderViz, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const W = 480;
    const draw = (kind, x, ui) => {
      const host = document.createElement('div');
      host.style.width = W + 'px';
      const o = { ...VIZ_TYPES[kind].defaults(), ...x };
      const node = ui
        ? VIZ_TYPES[kind].render(o, W, { locale: 'en-GB', rc, ui: { sel: -1 } }).node
        : renderViz({ kind, opts: o }, W, { locale: 'en-GB', rc });
      host.append(node);
      document.body.append(host);
      return host;
    };
    const texts = (host) => [...host.querySelectorAll('text')].map((n) => n.textContent);
    const out = {};
    /* sunburst : noms des petites parts dehors, avec un trait ; valeurs sous les noms */
    let h = draw('sunburst', { showLabels: true, outerLabels: true, showValues: true, ratio: '1:1' });
    out.sunOut = h.querySelectorAll('.sb-out text').length;
    out.sunOutPaths = h.querySelectorAll('.sb-out path').length;
    out.sunVals = texts(h).some((t) => /1[\s ,.]?400/.test(t));
    h.remove();
    h = draw('sunburst', { showLabels: true, ratio: '1:1' });
    out.sunNoOut = h.querySelectorAll('.sb-out').length;
    h.remove();
    /* barres horizontales : titres d'axes */
    h = draw('hbars', { xTitle: 'Valeur X', yTitle: 'Pays Y' });
    out.hbarsTitles = texts(h).filter((t) => t === 'Valeur X' || t === 'Pays Y').length;
    h.remove();
    /* barres empilées : axe et repère hors 100 % ; rien à 100 % */
    for (const kind of ['vstack', 'hstack']) {
      h = draw(kind, { full: false, axisValues: true, grid: 'normal', refLine: true, refValue: '50', refText: 'Seuil' }, true);
      out[kind] = {
        seuil: texts(h).includes('Seuil'),
        ref: h.querySelectorAll('.viz-ref').length,
        axis: texts(h).includes('50') || texts(h).includes('40'),
      };
      h.remove();
      h = draw(kind, { full: true, axisValues: true, refLine: true, refValue: '50', refText: 'Seuil' }, true);
      out[kind].full = h.querySelectorAll('.viz-ref').length;
      h.remove();
    }
    /* points : forme et contour, même clé dans les trois types */
    const shapes = {};
    for (const kind of ['line', 'scatter', 'survey']) {
      h = draw(kind, { pointShape: 'diamond', pointStroke: 'hollow' });
      shapes[kind] = {
        circles: h.querySelectorAll('svg circle[data-color], svg circle[fill]').length,
        hollow: [...h.querySelectorAll('svg path[fill="none"]')].filter((n) => /^M[\d.-]+,[\d.-]+L/.test(n.getAttribute('d') || '')).length,
      };
      h.remove();
    }
    out.shapes = shapes;
    /* frise verticale : plus d'écart = plus haute ; pictogramme simple horizontal : idem */
    const H = (kind, x) => {
      const n = draw(kind, x),
        v = n.querySelector('svg').getBoundingClientRect().height;
      n.remove();
      return v;
    };
    out.timeline = [H('timeline', { rowGap: 'none' }), H('timeline', { rowGap: 'loose' })];
    const iconGapX = (gap) => {
      const n = draw('pictoV', { iconGap: gap, ratio: '2:1' }, true),
        g = [...n.querySelectorAll('svg [data-color]')].map((e) => e.getBoundingClientRect().width);
      n.remove();
      return Math.max(...g);
    };
    out.picto = [iconGapX('tight'), iconGapX('wide')];
    /* liste à icônes : 2 colonnes = deux éléments sur la même ligne */
    h = draw('icons', { listCols: '2' });
    const rows = [...h.querySelectorAll('.vi-row')].map((n) => Math.round(n.getBoundingClientRect().top));
    out.iconsGrid = rows[0] === rows[1] && rows[2] > rows[0];
    h.remove();
    h = draw('icons', {});
    const rows1 = [...h.querySelectorAll('.vi-row')].map((n) => Math.round(n.getBoundingClientRect().top));
    out.iconsList = rows1[1] > rows1[0];
    h.remove();
    return out;
  });
  expect(r.sunOut).toBeGreaterThan(0);
  expect(r.sunOutPaths).toBe(r.sunOut);
  expect(r.sunVals).toBe(true);
  expect(r.sunNoOut).toBe(0);
  expect(r.hbarsTitles).toBe(2);
  for (const k of ['vstack', 'hstack']) {
    expect(r[k].seuil, k).toBe(true);
    expect(r[k].ref, k).toBe(1);
    expect(r[k].axis, k).toBe(true);
    expect(r[k].full, k).toBe(0);
  }
  for (const k of ['line', 'scatter', 'survey']) {
    expect(r.shapes[k].circles, k).toBe(0);
    expect(r.shapes[k].hollow, k).toBeGreaterThan(0);
  }
  expect(r.timeline[1]).toBeGreaterThan(r.timeline[0]);
  expect(r.picto[0]).toBeGreaterThan(r.picto[1]);
  expect(r.iconsGrid).toBe(true);
  expect(r.iconsList).toBe(true);
});
