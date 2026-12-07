const { test, expect } = require('@playwright/test');
const { openApp } = require('./helpers');
/* Éléments flottants du survol (boutons « + », poignée, guide) : rognés à la zone d'aperçu, jamais sur les panneaux (aperçu zoomé et défilé). */
test('survol : les boutons d’ajout ne passent pas sur les panneaux', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page, 'default');
  const st = page.locator('#stage');
  const b = await st.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + 300);
  for (let i = 0; i < 8; i++) {
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -200);
    await page.keyboard.up('Control');
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(500);
  await st.evaluate((s) => {
    s.scrollLeft = s.scrollWidth * 0.3;
    s.scrollTop = s.scrollHeight * 0.25;
  });
  await page.waitForTimeout(300);
  // dernière section du recto : on la fait venir à l'écran, bord gauche coupé
  await page.evaluate(() => {
    const secs = [...document.querySelectorAll('#stage .page:not(.ovf-clone)')][0].querySelectorAll('.sec, [data-sel^="sec:"]');
    const last = secs[secs.length - 1];
    const s = document.getElementById('stage'),
      r = last.getBoundingClientRect(),
      sr = s.getBoundingClientRect();
    s.scrollTop += r.bottom - sr.bottom + 250;
  });
  await page.waitForTimeout(300);
  const lr = await page.evaluate(() => {
    const secs = [...document.querySelectorAll('#stage .page:not(.ovf-clone)')][0].querySelectorAll('[data-sel^="sec:"]');
    const r = secs[secs.length - 1].getBoundingClientRect();
    return { y: r.bottom - 40 };
  });
  await page.mouse.move(b.x + 60, lr.y);
  await page.mouse.move(b.x + 30, lr.y + 5);
  await page.waitForTimeout(400);
  const vis = await page.evaluate(() => {
    const st = document.getElementById('stage'),
      sr = st.getBoundingClientRect(),
      L = sr.left + st.clientLeft,
      R = L + st.clientWidth;
    return [...document.querySelectorAll('.hv-add, .hv-grip, .hv-guide')]
      .filter((e) => getComputedStyle(e).display !== 'none' && e.style.visibility !== 'hidden')
      .map((e) => {
        const r = e.getBoundingClientRect(),
          m = /inset\(([\d.]+)px ([\d.]+)px ([\d.]+)px ([\d.]+)px\)/.exec(e.style.clipPath) || [0, 0, 0, 0, 0];
        return { left: r.left + +m[4] - L, right: R - (r.right - +m[2]) };
      });
  });
  expect(vis.length).toBeGreaterThan(0);
  for (const v of vis) {
    expect(v.left).toBeGreaterThanOrEqual(-0.5);
    expect(v.right).toBeGreaterThanOrEqual(-0.5);
  }
});
