const { test, expect } = require('@playwright/test');

/* Couleur des textes d'un projet dataviz : une valeur posée sur une barre claire (encre « couleur du texte », currentColor, choisie
   par inkOn) prend la couleur réglée pour les valeurs ; un blanc sur une barre foncée et un style posé au clic restent. */
test('couleur des valeurs du projet : aussi dans une barre claire, pas sur un blanc ni un style posé', async ({ page }) => {
  await page.goto('/tests/blank.html');
  await page.addScriptTag({ url: '/tests/entry.bundle.js' });
  const fills = await page.evaluate(() => {
    const NS = 'http://www.w3.org/2000/svg',
      host = document.createElement('div'),
      svg = document.createElementNS(NS, 'svg');
    const num = (fill) => {
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('style', 'font-family: var(--t-captionNum-family)');
      if (fill) t.setAttribute('fill', fill);
      svg.append(t);
      return t;
    };
    const onTint = num('currentColor'),
      onDark = num('#FFFFFF'),
      styled = num('var(--c-sky)'),
      plain = num(null);
    host.append(svg);
    FSTEST.applyLookText(host, { text: { captionNum: 'black' } });
    return [onTint, onDark, styled, plain].map((t) => t.getAttribute('fill'));
  });
  expect(fills).toEqual(['var(--c-black)', '#FFFFFF', 'var(--c-sky)', 'var(--c-black)']);
});
