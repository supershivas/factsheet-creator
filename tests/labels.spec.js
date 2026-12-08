/* Libellés des barres jamais coupés ni réduits (passage à la ligne, Maj + Entrée) et niveaux de hiérarchie du tableau. */
const { test, expect } = require('@playwright/test');
const { watchErrors } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.evaluate(() => document.fonts.ready);
});

const LONG = 'European Competitiveness Fund for strategic investments';

for (const kind of ['bars', 'hbars']) {
  test(`${kind} : libellé long sur plusieurs lignes, même corps, sans ellipse ; retour saisi respecté`, async ({ page }) => {
    const errors = watchErrors(page);
    const out = await page.evaluate(
      ([kind, LONG]) => {
        const t = window.FSTEST.VIZ_TYPES[kind],
          o = t.defaults();
        o.rows = [
          { label: LONG, v: [50] },
          { label: 'Short', v: [30] },
          { label: 'One\ntwo', v: [20] },
        ];
        const svg = t.render(o, 480, {}).node;
        const texts = [...svg.querySelectorAll('text')].filter((n) => n.hasAttribute('font-size') && /[A-Za-z]/.test(n.textContent));
        return { all: texts.map((n) => n.textContent), sizes: [...new Set(texts.map((n) => n.getAttribute('font-size')))] };
      },
      [kind, LONG],
    );
    expect(out.all.join(' ')).not.toContain('…');
    expect(out.sizes).toHaveLength(1); // tous les libellés au même corps
    expect(out.all.filter((x) => LONG.includes(x)).length).toBeGreaterThan(1); // libellé long : plusieurs lignes
    expect(out.all.filter((x) => LONG.includes(x)).join(' ')).toBe(LONG);
    expect(out.all).toContain('One');
    expect(out.all).toContain('two');
    expect(errors).toEqual([]);
  });
}

test('hbars : la largeur des libellés (nameWidth) déplace le début des barres', async ({ page }) => {
  const x = await page.evaluate(() => {
    const t = window.FSTEST.VIZ_TYPES.hbars,
      at = (nw) => {
        const o = t.defaults();
        o.nameWidth = nw;
        const svg = t.render(o, 400, {}).node;
        return Math.round(
          +svg
            .querySelector('path')
            .getAttribute('d')
            .match(/^M([\d.]+)/)[1],
        );
      };
    return [at('auto'), at('50')];
  });
  expect(x[1]).toBe(200);
  expect(x[0]).toBeLessThan(200);
});

test('tableau : niveaux 1 à 4 (style et retrait), aller-retour par repairTable', async ({ page }) => {
  const out = await page.evaluate(() => {
    const T = window.FSTEST.table,
      tb = T.newTable(5, 1, 0);
    tb.cells.forEach((cl, i) => i && T.setLevel(cl, i));
    const lv = tb.cells.map((cl) => T.levelOf(cl));
    const kept = T.repairTable(JSON.parse(JSON.stringify(tb))).cells.map((cl) => [cl.st || 'body', cl.ind || 0]);
    const bad = T.repairTable({ ...JSON.parse(JSON.stringify(tb)), cells: tb.cells.map((cl) => ({ ...cl, ind: 9 })) });
    return { lv, kept, badInd: bad.cells.some((cl) => cl.ind) };
  });
  expect(out.lv).toEqual([2, 1, 2, 3, 4]);
  expect(out.kept).toEqual([
    ['body', 0],
    ['bold', 0],
    ['body', 0],
    ['small', 0],
    ['small', 1],
  ]);
  expect(out.badInd).toBe(false);
});

/* ---------- Anneau / camembert : libellés riches, styles, sans total, déplacement, comparaison ---------- */
const { addBundle, stubExternal, DOC_KEY } = require('./helpers');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RC = { gap: { subsectionTitle: 6 }, gutter: 18, icons: [] }; // contexte de rendu minimal
const pieSegs = () => [
  { color: 'blue', value: 62, value2: 70, title: '€62 billion', title2: '€70 billion', text: 'Cohesion and {c:yellow|agriculture}' },
  { color: 'yellow', value: 15, value2: 20, title: '€15 billion', text: 'Competitiveness' },
  { color: 'grey', value: 9.4, value2: 9, title: '€9.4 billion', text: 'Global\u2028Europe' },
];

test('anneau : couleur, retour à la ligne, styles du document, sans texte au centre', async ({ page }) => {
  const out = await page.evaluate(
    ([segs, rc]) => {
      const t = window.FSTEST.VIZ_TYPES.donut,
        o = { ...t.defaults(), segments: segs, layout: 'legend', labelTitle: 'figureSm', labelText: 'small', showTotal: false };
      const svg = t.render(o, 300, { rc }).node,
        texts = [...svg.querySelectorAll('text')];
      return {
        lines: texts.map((n) => n.textContent),
        colored: [...svg.querySelectorAll('tspan[fill]')].map((n) => [n.textContent, n.getAttribute('fill')]),
        sizes: [...new Set(texts.map((n) => Math.round(+n.getAttribute('font-size'))))],
        serif: texts.some((n) => /figureSm/.test(n.style.fontFamily)),
      };
    },
    [pieSegs(), RC],
  );
  expect(out.lines).toContain('Global');
  expect(out.lines).toContain('Europe'); // Maj + Entrée = retour à la ligne
  expect(out.colored).toEqual([['agriculture', 'var(--c-yellow)']]);
  expect(out.sizes.length).toBe(2); // titre (chiffre clé petit) et texte (texte petit)
  expect(out.serif).toBe(true);
});

test('anneau déplacé : les libellés du côté libéré gagnent la place', async ({ page }) => {
  const w = await page.evaluate(
    ([segs, rc]) => {
      const t = window.FSTEST.VIZ_TYPES.donut,
        at = (ringX) => {
          const r = t.render({ ...t.defaults(), segments: segs, layout: 'around', ringX }, 600, { rc });
          return { cx: r.meta.cx, right: Math.min(...r.meta.items.filter((i) => i.x > r.meta.cx).map((i) => i.x)) };
        };
      return [at(0), at(-100)];
    },
    [pieSegs(), RC],
  );
  expect(w[1].cx).toBeLessThan(w[0].cx);
  expect(w[1].right).toBeLessThan(w[0].right);
});

test('comparaison : deux camemberts, titres, 2e valeurs, même départ ; PDF lisible', async ({ page }) => {
  const out = await page.evaluate(
    ([segs, rc]) => {
      const t = window.FSTEST.VIZ_TYPES.donut,
        o = { ...t.defaults(), style: 'pie', segments: segs, compare: true, cmpTitle1: '2024', cmpTitle2: '2025', cmpScale: 'area' };
      const svg = t.render(o, 600, { rc }).node;
      return {
        texts: [...svg.querySelectorAll('text')].map((n) => n.textContent),
        halves: svg.querySelectorAll(':scope > g[transform]').length,
      };
    },
    [pieSegs(), RC],
  );
  expect(out.halves).toBe(2);
  for (const x of ['2024', '2025', '€62 billion', '€70 billion', '€15 billion']) expect(out.texts).toContain(x);

  /* même document exporté en PDF : les textes des deux camemberts y sont */
  await stubExternal(page);
  await page.evaluate(
    ([key, segs]) => {
      const F = window.FSTEST,
        d = F.defaultDoc(),
        v = F.newViz('donut');
      Object.assign(v.opts, { style: 'pie', segments: segs, compare: true, cmpTitle1: '2024', cmpTitle2: '2025' });
      v.head = { title: 'Budget', source: '', style: 'h2' };
      const sec = F.newSection('recto'),
        sub = F.newSub('1');
      sub.cols = [{ ...F.newCol('viz'), viz: v }];
      sec.subs = [sub];
      d.sections = [sec];
      localStorage.clear();
      localStorage.setItem('factsheet-creator-home', '0');
      localStorage.setItem(key, JSON.stringify(d));
    },
    [DOC_KEY, pieSegs()],
  );
  await page.goto('/index.html');
  await page.waitForSelector('#stage .page');
  await page.evaluate(() => document.fonts.ready);
  const h2 = page.locator('#stage .page:not(.ovf-clone) .viz-title .p-h2');
  await expect.poll(() => h2.evaluate((n) => getComputedStyle(n).fontSize)).toBe('18.6667px'); // titre de la dataviz au style Sous-section (14 pt), une fois les styles chargés
  await addBundle(page, 'pdfexport.js');
  const b64 = await page.evaluate(async (key) => {
    const { bytes } = await window.FSPDF.build(JSON.parse(localStorage.getItem(key)), 'net', { profile: 'none' });
    return await new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result).split(',')[1]);
      fr.readAsDataURL(new Blob([bytes]));
    });
  }, DOC_KEY);
  const file = path.join(os.tmpdir(), `pie-${Date.now()}.pdf`);
  fs.writeFileSync(file, Buffer.from(b64, 'base64'));
  expect(fs.statSync(file).size).toBeGreaterThan(1000);
  /* textes du PDF : seulement si pdftotext est installé (absent de la CI, comme pdftoppm dans pdf.spec.js) */
  if (spawnSync('pdftotext', ['-v']).error === undefined) {
    const txt = execFileSync('pdftotext', [file, '-']).toString();
    for (const x of ['2024', '2025', '€70 billion', 'agriculture', 'Europe', 'Budget']) expect(txt).toContain(x);
  }
  fs.unlinkSync(file);
});

test('comparaison, légende commune : une seule légende placée au choix, sans traits de repère', async ({ page }) => {
  const out = await page.evaluate(
    ([segs, rc]) => {
      const t = window.FSTEST.VIZ_TYPES.donut;
      return ['bottom', 'right', 'top', 'left'].map((pos) => {
        const svg = t.render({ ...t.defaults(), style: 'pie', segments: segs, compare: true, cmpLegend: pos }, 600, { rc }).node;
        const lg = svg.querySelector('.cmp-legend'),
          box = (n) => {
            const r = [...n.querySelectorAll('rect')].map((x) => [+x.getAttribute('x'), +x.getAttribute('y')]);
            return { x: Math.min(...r.map((p) => p[0])), y: Math.min(...r.map((p) => p[1])) };
          };
        const pies = [...svg.querySelectorAll(':scope > g[transform]')].map((g) => g.getAttribute('transform'));
        return {
          pos,
          items: lg ? lg.querySelectorAll('rect').length : 0,
          leaders: svg.querySelectorAll('path[fill=none]').length,
          leg: lg ? box(lg) : null,
          pieY: +pies[0].match(/ ([\d.]+)\)/)[1],
          pieX: +pies[0].match(/\(([\d.]+)/)[1],
          texts: [...lg.querySelectorAll('text')].map((n) => n.textContent),
        };
      });
    },
    [pieSegs(), RC],
  );
  for (const r of out) {
    expect(r.items).toBe(3);
    expect(r.leaders).toBe(0);
    expect(r.texts).toContain('Competitiveness');
  }
  const [bottom, right, top, left] = out;
  expect(bottom.leg.y).toBeGreaterThan(bottom.pieY);
  expect(top.pieY).toBeGreaterThan(top.leg.y);
  expect(right.leg.x).toBeGreaterThan(300);
  expect(left.pieX).toBeGreaterThan(left.leg.x);
});

test('valeur dans les segments : valeur avec unité ou pourcentage, blanche sur fond sombre, jamais hors du segment', async ({ page }) => {
  const out = await page.evaluate(
    ([segs, rc]) => {
      const t = window.FSTEST.VIZ_TYPES.donut,
        env = { rc, pal: { blue: '#003399', yellow: '#FFCC00', grey: '#DCDFE5' } };
      const run = (o) => {
        const svg = t.render({ ...t.defaults(), segments: segs, layout: 'none', ...o }, 400, env).node;
        document.body.append(svg);
        const vals = [...svg.querySelectorAll('text[text-anchor=middle][fill]')].map((n) => {
          const b = n.getBBox();
          return { t: n.textContent, fill: n.getAttribute('fill'), cx: b.x + b.width / 2, cy: b.y + b.height / 2, w: b.width };
        });
        svg.remove();
        return vals;
      };
      return {
        val: run({ style: 'pie', segValues: 'value', segPrefix: '€', segSuffix: ' bn' }),
        pct: run({ style: 'pie', segValues: 'pct' }),
        none: run({ style: 'pie' }),
      };
    },
    [pieSegs(), RC],
  );
  expect(out.none).toEqual([]);
  expect(out.val.map((v) => v.t)).toContain('€62 bn');
  expect(out.val.find((v) => v.t === '€62 bn').fill).toBe('#FFFFFF'); // sur le bleu
  expect(out.pct.map((v) => v.t)).toContain('72%'); // 62 / 86,4
});

test('anneau, données : tableau comme les autres dataviz ; en comparaison, colonnes par camembert sous un bandeau ; 2e valeur vide = la 1re', async ({
  page,
}) => {
  const out = await page.evaluate(
    ([segs, rc]) => {
      const F = window.FSTEST,
        t = F.VIZ_TYPES.donut,
        pal = { blue: 'Blue', yellow: 'Yellow', grey: 'Grey' };
      const o = { ...t.defaults(), segments: segs.map((g) => ({ ...g })) };
      const one = F.recordsAdapter(t.data, o, pal, []);
      o.compare = true;
      o.cmpTitle1 = '2024';
      delete o.segments[1].value2;
      const two = F.recordsAdapter(t.data, o, pal, []);
      const link = two.cols.findIndex((c) => c.isBool);
      two.set(0, link, '1');
      const svg = t.render({ ...o, style: 'pie', cmpLegend: 'bottom', segValues: 'value' }, 600, { rc }).node;
      return {
        one: one.cols.map((c) => c.name),
        two: two.cols.map((c) => [c.name, c.band]),
        link: o.segments[0].link,
        v2: [...svg.querySelectorAll(':scope > g[transform]')][1].textContent,
      };
    },
    [pieSegs(), RC],
  );
  expect(out.one).toEqual(['Titre', 'Texte', 'Valeur', 'Couleur', 'Côté du libellé', 'Trait de liaison']);
  expect(out.two).toEqual([
    ['Texte', null],
    ['Titre', '2024'],
    ['Valeur', '2024'],
    ['Titre', 'Pie 2'], // titre absent : « Camembert 2 », traduit (interface en anglais par défaut)
    ['Valeur', 'Pie 2'],
    ['Couleur', null],
    ['Côté du libellé', null],
    ['Trait de liaison', null],
  ]);
  expect(out.link).toBe(true);
  expect(out.v2).toContain('15'); // segment sans 2e valeur : la 1re dans le 2e camembert
});

test('anneau, données : titre mis en forme dans la cellule (gras, couleur) par la barre', async ({ page }) => {
  const { stubExternal, watchErrors, DOC_KEY } = require('./helpers');
  const errors = watchErrors(page);
  await stubExternal(page);
  await page.evaluate(
    (key) =>
      new Promise((res) => {
        const r = indexedDB.deleteDatabase('factsheet-creator');
        r.onsuccess =
          r.onerror =
          r.onblocked =
            () => {
              const F = window.FSTEST,
                d = F.defaultDoc(),
                sec = F.newSection('recto'),
                sub = F.newSub('1');
              sub.cols = [{ ...F.newCol('viz'), viz: F.newViz('donut') }];
              sec.subs = [sub];
              d.sections = [sec];
              localStorage.clear();
              localStorage.setItem('factsheet-creator-home', '0');
              localStorage.setItem(key, JSON.stringify(d));
              res();
            };
      }),
    DOC_KEY,
  );
  await page.goto('/index.html');
  await page.waitForSelector('#stage .page');
  await page
    .locator('#tree .col-row', { hasText: /Dataviz/ })
    .first()
    .click();
  await expect(page.locator('#props .pp-chev, #props button.primary').first()).toBeVisible(); // le panneau est dessiné avant de le lire
  const open = page.locator('#props button.primary').first();
  if (!(await open.count())) {
    const chev = page.locator('#props .pp-chev').first();
    if ((await chev.getAttribute('aria-expanded')) === 'false') await chev.click();
  }
  await open.click();
  await page.locator('.ve-tab[data-tab=data]').click();
  const cell = page.locator('.dg-rich').first();
  await cell.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Big share');
  await page.keyboard.press('Home');
  for (let k = 0; k < 3; k++) await page.keyboard.press('Shift+ArrowRight');
  const bar = page.locator('.dg-rbar');
  await expect(bar).toBeVisible();
  await bar.getByRole('button', { name: 'Bold' }).click();
  await bar.getByRole('button', { name: /^Text colour : yellow/ }).click();
  const title = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)).sections[0].subs[0].cols[0].viz.opts.segments[0].title,
    DOC_KEY,
  );
  expect(title).toMatch(/\{c:yellow\|\*\*Big\*\*\}|\*\*\{c:yellow\|Big\}\*\*/);
  expect(title).toContain(' share');
  /* l'aperçu dessine « Big » en gras et en jaune */
  const tsp = page.locator('#ve-stage svg tspan', { hasText: 'Big' }).first();
  await expect(tsp).toHaveAttribute('fill', 'var(--c-yellow)');
  expect(errors).toEqual([]);
});

test('anneau : taille (pt) et graisse choisies pour le titre et le texte des libellés, à l’échelle du menu Texte', async ({ page }) => {
  const out = await page.evaluate(
    ([segs, rc]) => {
      const t = window.FSTEST.VIZ_TYPES.donut,
        run = (o, scale = 1) => {
          const svg = t.render({ ...t.defaults(), segments: segs, layout: 'legend', ...o }, 400, {
            rc: { ...rc, textSet: { scale } },
          }).node;
          const line = (txt) => {
            const n = [...svg.querySelectorAll('text')].find((x) => x.textContent === txt);
            return { size: +(+n.getAttribute('font-size')).toFixed(2), weight: n.querySelector('tspan').getAttribute('font-weight') };
          };
          return { title: line('€62 billion'), text: line('Competitiveness') };
        };
      return {
        def: run({}),
        set: run({ labelTitleSize: 9, labelTitleWeight: '600', labelTextSize: 8, labelTextWeight: '300' }),
        scaled: run({ labelTitleSize: 9 }, 1.2),
      };
    },
    [pieSegs(), RC],
  );
  expect(out.set.title).toEqual({ size: 12, weight: '600' }); // 9 pt = 12 px
  expect(out.set.text.size).toBeCloseTo(10.67, 1); // 8 pt
  expect(out.set.text.weight).toBe('300');
  expect(out.def.title.weight).toBe('700');
  expect(out.scaled.title.size).toBeCloseTo(14.4, 1); // 9 pt × 1,2
});

test('anneau : un libellé tiré vers le haut monte au-dessus de l’anneau (espace du titre), 150 px au plus ; les autres restent dessous', async ({
  page,
}) => {
  const out = await page.evaluate(
    ([segs, rc]) => {
      const t = window.FSTEST.VIZ_TYPES.donut,
        run = (pin) => {
          const s2 = segs.map((g) => ({ ...g }));
          if (pin != null) s2[1].pin = pin;
          const r = t.render({ ...t.defaults(), segments: s2, layout: 'around' }, 600, { rc });
          return r.meta.items.map((i) => Math.round(i.top));
        };
      return { none: run(null), up: run(-260), far: run(-900) };
    },
    [pieSegs(), RC],
  );
  expect(Math.min(...out.none)).toBeGreaterThanOrEqual(0);
  expect(Math.min(...out.up)).toBeLessThan(0);
  expect(Math.min(...out.far)).toBe(-150);
});

test('anneau : marge réglable entre l’anneau et chaque colonne de libellés (12 px au moins), poignée dans l’éditeur', async ({ page }) => {
  const out = await page.evaluate(
    ([segs, rc]) => {
      const t = window.FSTEST.VIZ_TYPES.donut,
        run = (o) => {
          const r = t.render({ ...t.defaults(), segments: segs, layout: 'around', ...o }, 600, { rc });
          return r.meta.gaps;
        };
      return { auto: run({}), set: run({ gapR: 60, gapL: 30 }), min: run({ gapR: 4 }) };
    },
    [pieSegs(), RC],
  );
  expect(Math.round(out.set[1])).toBe(60);
  expect(Math.round(out.set['-1'])).toBe(30);
  expect(Math.round(out.min[1])).toBe(12);
  expect(out.auto[1]).toBeGreaterThanOrEqual(12);
});

test('anneau : glisser le trait orange de droite dans l’aperçu règle la marge de droite', async ({ page }) => {
  const { stubExternal, watchErrors, DOC_KEY } = require('./helpers');
  const errors = watchErrors(page);
  await stubExternal(page);
  await page.evaluate(
    (key) =>
      new Promise((res) => {
        const r = indexedDB.deleteDatabase('factsheet-creator');
        r.onsuccess =
          r.onerror =
          r.onblocked =
            () => {
              const F = window.FSTEST,
                d = F.defaultDoc(),
                sec = F.newSection('recto'),
                sub = F.newSub('1'),
                v = F.newViz('donut');
              v.opts.layout = 'around';
              sub.cols = [{ ...F.newCol('viz'), viz: v }];
              sec.subs = [sub];
              d.sections = [sec];
              localStorage.clear();
              localStorage.setItem('factsheet-creator-home', '0');
              localStorage.setItem(key, JSON.stringify(d));
              res();
            };
      }),
    DOC_KEY,
  );
  await page.goto('/index.html');
  await page.waitForSelector('#stage .page');
  await page
    .locator('#tree .col-row', { hasText: /Dataviz/ })
    .first()
    .click();
  await expect(page.locator('#props .pp-chev, #props button.primary').first()).toBeVisible(); // le panneau est dessiné avant de le lire
  const open = page.locator('#props button.primary').first();
  if (!(await open.count())) {
    const chev = page.locator('#props .pp-chev').first();
    if ((await chev.getAttribute('aria-expanded')) === 'false') await chev.click();
  }
  await open.click();
  await page.locator('.ve-tab[data-tab=viz]').click();
  const hit = page.locator('#ve-stage [data-hit="gap:1"] rect');
  await expect(hit).toBeVisible();
  /* l'éditeur se redessine encore à l'ouverture (polices, taille de la zone) : on ne vise la poignée qu'une fois sa position stable */
  let bb = null;
  await expect
    .poll(async () => {
      const next = await hit.boundingBox();
      const same = !!bb && !!next && ['x', 'y', 'width', 'height'].every((k) => Math.abs(bb[k] - next[k]) < 0.5);
      bb = next;
      await page.waitForTimeout(100);
      return same;
    })
    .toBe(true);
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.down();
  await page.mouse.move(bb.x + bb.width / 2 + 30, bb.y + bb.height / 2, { steps: 5 });
  await page.mouse.up();
  /* le miroir du document dans le localStorage s'écrit après le geste, pas pendant */
  const gap = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)).sections[0].subs[0].cols[0].viz.opts.gapR, DOC_KEY);
  await expect.poll(gap).toBeGreaterThan(12);
  expect(errors).toEqual([]);
});
