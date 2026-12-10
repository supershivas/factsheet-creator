/* Texte : collage riche (Word, Google Docs, page piégée) reconstruit en balisage du document, jamais inséré tel quel ;
   langue du document sur les champs de saisie (correcteur) et sur la césure d'un bloc. */
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { openApp, watchErrors } = require('./helpers');

const FIX = (n) => fs.readFileSync(path.join(__dirname, 'fixtures', n), 'utf8');

test('collage : Word, Google Docs et page piégée → structure seule, selon le niveau du champ', async ({ page }) => {
  const asked = [];
  page.on('request', (r) => {
    if (/evil\.example/.test(r.url())) asked.push(r.url());
  });
  await page.goto('/tests/blank.html');
  const r = await page.evaluate(
    (fx) => {
      const F = window.FSTEST,
        parse = (x) => new DOMParser().parseFromString(x, 'text/html'),
        out = {};
      for (const [n, html] of Object.entries(fx))
        for (const lv of ['full', 'inline', 'basic']) out[`${n}:${lv}`] = F.textPaste.pasteHtmlToMk(html, lv, parse, F.htmlToMk);
      out.empty = F.textPaste.pasteHtmlToMk('<p> </p><img src="x.png">', 'full', parse, F.htmlToMk);
      out.pwned = window.__pwned || 0;
      return out;
    },
    { word: FIX('word-text.html'), gdocs: FIX('gdocs-text.html'), evil: FIX('evil-text.html') },
  );
  /* Word : titre 1, gras, italique, souligné, indice, exposant, puces et liste numérotée (repères « mso-list:Ignore » retirés),
     lien ; taille, couleur et police du « Big red text » ignorées */
  expect(r['word:full']).toBe(
    [
      '# Annual report',
      'A **bold** word, an ~~italic~~ one, __underlined__ text and CO,,2,, with m^^2^^.',
      'Big red text stays plain.',
      '- First point',
      '- Second **point**',
      '1. Step one',
      '2. Step two',
      'See {a:https://example.org/report|the report}.',
    ].join('\n'),
  );
  /* champ sans paragraphes : ni titre ni liste, la mise en forme en ligne reste */
  expect(r['word:inline']).toBe(
    [
      'Annual report',
      'A **bold** word, an ~~italic~~ one, __underlined__ text and CO,,2,, with m^^2^^.',
      'Big red text stays plain.',
      'First point',
      'Second **point**',
      'Step one',
      'Step two',
      'See {a:https://example.org/report|the report}.',
    ].join('\n'),
  );
  /* champ « basic » (textes dessinés dans un graphique) : gras, italique, souligné seulement */
  expect(r['word:basic']).toContain('text and CO2 with m2.');
  expect(r['word:basic']).toContain('See the report.');
  /* Google Docs : <b style="font-weight:normal"> autour de tout n'est pas du gras ; titre 2, liste <li><p>, barré, lien mailto
     (sans le soulignement que la page lui donne) */
  expect(r['gdocs:full']).toBe(
    [
      '## Key figures',
      'Growth was **strong** ~~this year~~, see {a:mailto:press@example.org|the press office}.',
      '- Exports {s|down} up',
      '- Imports stable',
    ].join('\n'),
  );
  expect(r['gdocs:basic']).toBe(
    ['Key figures', 'Growth was **strong** ~~this year~~, see the press office.', 'Exports down up', 'Imports stable'].join('\n'),
  );
  /* page piégée : aucun script exécuté, aucune adresse demandée ; liens javascript: et adresses douteuses retirés, balisage
     forgé (data-f) ignoré ; titre 3 = paragraphe ordinaire */
  expect(r['evil:full']).toBe('Third level title\nHello world click pipe forged colour forged link');
  expect(r.empty).toBeNull();
  expect(r.pwned).toBe(0);
  expect(asked).toEqual([]);
});

test('collage dans le champ du texte : le rendu reçoit titre, gras, liste et lien ; texte brut sans HTML', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'default');
  await page
    .locator('#tree .col-row', { hasText: /^Lorem ipsum/ })
    .first()
    .click();
  const ed = page.locator('#props .re').first();
  await ed.click();
  /* langue du document (en-GB) sur le champ, pour le correcteur du navigateur */
  await expect(ed).toHaveAttribute('lang', 'en');
  await page.keyboard.press('ControlOrMeta+a');
  const paste = (data) =>
    ed.evaluate((n, d) => {
      const dt = new DataTransfer();
      for (const [k, v] of Object.entries(d)) dt.setData(k, v);
      n.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    }, data);
  await paste({ 'text/html': FIX('gdocs-text.html'), 'text/plain': 'Key figures' });
  const col = page.locator('#stage .page:not(.ovf-clone) .col-text', { hasText: 'Key figures' }).first();
  await expect(col.locator('.p-h2')).toHaveText('Key figures');
  await expect(col.locator('b', { hasText: 'strong' })).toHaveCount(1);
  await expect(col.locator('ul li')).toHaveCount(2);
  await expect(col.locator('a[href="mailto:press@example.org"]')).toHaveText('the press office');
  /* le champ montre le même texte, sans aucun style étranger (police, couleur, taille) */
  const foreign = await ed.evaluate((n) =>
    [...n.querySelectorAll('[style]')].map((e) => e.getAttribute('style')).filter((s) => /font-family|font-size|color:\s*#|rgb/.test(s)),
  );
  expect(foreign).toEqual([]);
  /* texte brut seul : inséré tel quel, un « # » reste du texte dans la ligne */
  await page.keyboard.press('ControlOrMeta+a');
  await paste({ 'text/plain': 'Plain pasted text' });
  await expect(page.locator('#stage .page:not(.ovf-clone) .col-text', { hasText: 'Plain pasted text' })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('langue : le champ suit la langue du document, la césure d’un bloc aussi (plus de « fr » en dur)', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/tests/blank.html');
  const langs = await page.evaluate(() => {
    const F = window.FSTEST;
    const out = {};
    for (const loc of ['en-GB', 'fr-BE', 'de-DE']) {
      const d = F.defaultDoc();
      d.locale = loc;
      const col = d.sections.flatMap((s) => s.subs.flatMap((b) => b.cols)).find((c) => c.type === 'text');
      col.adv = { ...(col.adv || {}), hyph: true };
      const pages = F.renderDocument(d);
      const host = document.createElement('div');
      host.append(...pages.pages.map((p) => p.el));
      const rich = host.querySelector('.rich[lang]');
      out[loc] = rich ? rich.getAttribute('lang') : null;
    }
    return out;
  });
  expect(langs).toEqual({ 'en-GB': 'en', 'fr-BE': 'fr', 'de-DE': 'de' });
  expect(errors).toEqual([]);
});
