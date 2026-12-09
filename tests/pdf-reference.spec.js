/* PDF de référence (audit R11) : la factsheet par défaut exportée comme un utilisateur le ferait pour l'imprimeur —
   menu Fichier › Exporter en PDF, usage « Impression — CMJN, 300 dpi, FOGRA39 », format « Fond perdu 3 mm » —
   puis sa structure lue par pdf-lib : nombre de pages, boîtes (MediaBox, TrimBox, BleedBox), version PDF/X-4,
   profil de sortie FOGRA39 incorporé (ICC CMJN), métadonnées Info / XMP, polices toutes incorporées, couleurs CMJN seulement.
   Pas de validateur PDF/X libre : ce test garde la structure ; le fichier produit (dossier test-results) reste à passer
   une fois dans le contrôle en amont d'Acrobat quand l'export change (CLAUDE.md, « Pièges connus »). */
const { test, expect } = require('@playwright/test');
const {
  PDFDocument,
  PDFName,
  PDFDict,
  PDFArray,
  PDFString,
  PDFHexString,
  PDFStream,
  PDFRawStream,
  decodePDFRawStream,
} = require('pdf-lib');
const fs = require('fs');
const { openApp, watchErrors } = require('./helpers');

const PT = 72 / 25.4,
  A4 = { w: 210, h: 297 },
  BLEED = 3; // mm
const near = (a, b, tol = 0.02) => Math.abs(a - b) <= tol;
const box = (b) => [b.x, b.y, b.width, b.height];
function expectBox(actual, mm, label) {
  box(actual).forEach((v, i) => expect(near(v, mm[i] * PT), `${label} [${i}] : ${v} pt ≠ ${mm[i] * PT} pt`).toBe(true));
}
const text = (o) => (o instanceof PDFString || o instanceof PDFHexString ? o.decodeText() : String(o));
const streamBytes = (s) => (s instanceof PDFRawStream ? decodePDFRawStream(s).decode() : s.getContents());

/** Polices des ressources de chaque page, sous-polices des Type0 comprises : [{ page, name, base, subtype, desc }] */
function fontsOf(pdf) {
  const out = [];
  const add = (page, name, f) => {
    const subtype = String(f.lookup(PDFName.of('Subtype'))),
      base = String(f.lookup(PDFName.of('BaseFont')));
    if (subtype === '/Type0') {
      const kids = f.lookup(PDFName.of('DescendantFonts'), PDFArray);
      for (let i = 0; i < kids.size(); i++) add(page, name, kids.lookup(i, PDFDict));
      return;
    }
    out.push({ page, name, base, subtype, desc: f.lookup(PDFName.of('FontDescriptor')) });
  };
  pdf.getPages().forEach((p, i) => {
    const res = p.node.Resources(),
      fonts = res && res.lookup(PDFName.of('Font'), PDFDict);
    if (fonts) for (const [name] of fonts.entries()) add(i + 1, String(name), fonts.lookup(name, PDFDict));
  });
  return out;
}

/** Nombre d'opérateurs de couleur CMJN (k/K) et RVB (rg/RG) dans les flux de contenu des pages */
function colourOps(pdf) {
  const n = { cmyk: 0, rgb: 0 };
  for (const p of pdf.getPages()) {
    const c = p.node.Contents(),
      list = c instanceof PDFArray ? c.asArray().map((r) => pdf.context.lookup(r)) : [c];
    for (const st of list) {
      const s = Buffer.from(streamBytes(st)).toString('latin1');
      n.cmyk += (s.match(/(^|\s)[kK](?=\s|$)/g) || []).length;
      n.rgb += (s.match(/(^|\s)(rg|RG)(?=\s|$)/g) || []).length;
    }
  }
  return n;
}

test('PDF de référence : factsheet par défaut, impression CMJN 300 dpi FOGRA39, fond perdu 3 mm', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await openApp(page, 'default');

  /* le chemin de l'utilisateur : menu Fichier › Exporter en PDF, usage Impression, format avec fond perdu */
  await page.locator('.menu-btn', { hasText: 'File' }).click();
  await page.locator('.menu-pop:not([hidden]) .menu-item', { hasText: 'Export as PDF' }).click();
  const dlg = page.locator('#exportDlg');
  await expect(dlg).toBeVisible();
  await dlg.locator('label.opt', { hasText: 'Print — CMYK, 300 dpi, FOGRA39' }).locator('input').check();
  await dlg.locator('#exportOpts label.opt', { hasText: '3 mm' }).first().locator('input').check();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120_000 }), page.locator('#exportGo').click()]);
  expect(dl.suggestedFilename()).toMatch(/^factsheet-bleed-x4_\d{6}_\d{4}\.pdf$/);
  const file = info.outputPath('reference-default-bleed-x4.pdf');
  await dl.saveAs(file);
  const bytes = fs.readFileSync(file),
    raw = bytes.toString('latin1'),
    pdf = await PDFDocument.load(bytes, { updateMetadata: false });

  /* version et pages */
  expect(raw.slice(0, 8), 'en-tête PDF/X-4').toBe('%PDF-1.6');
  expect(pdf.getPageCount(), 'recto et verso').toBe(2);

  /* boîtes : feuille = A4 + 3 mm de chaque côté, format fini (TrimBox) au centre, fond perdu (BleedBox) = la feuille */
  for (const [i, p] of pdf.getPages().entries()) {
    const sheet = [0, 0, A4.w + 2 * BLEED, A4.h + 2 * BLEED];
    expectBox(p.getMediaBox(), sheet, `page ${i + 1} MediaBox`);
    expectBox(p.getTrimBox(), [BLEED, BLEED, A4.w, A4.h], `page ${i + 1} TrimBox`);
    expectBox(p.getBleedBox(), sheet, `page ${i + 1} BleedBox`);
    expect(p.node.has(PDFName.of('TrimBox')), `page ${i + 1} : TrimBox écrite (pas déduite)`).toBe(true);
    expect(p.node.has(PDFName.of('BleedBox')), `page ${i + 1} : BleedBox écrite (pas déduite)`).toBe(true);
  }

  /* profil de sortie : un seul OutputIntent GTS_PDFX, FOGRA39, profil ICC CMJN incorporé */
  const intents = pdf.catalog.lookup(PDFName.of('OutputIntents'), PDFArray);
  expect(intents.size(), 'un seul profil de sortie').toBe(1);
  const oi = intents.lookup(0, PDFDict);
  expect(String(oi.lookup(PDFName.of('S')))).toBe('/GTS_PDFX');
  expect(text(oi.lookup(PDFName.of('OutputConditionIdentifier')))).toBe('FOGRA39');
  expect(text(oi.lookup(PDFName.of('RegistryName')))).toBe('http://www.color.org');
  const icc = oi.lookup(PDFName.of('DestOutputProfile'));
  expect(icc instanceof PDFStream, 'DestOutputProfile : flux ICC incorporé').toBe(true);
  expect(String(icc.dict.lookup(PDFName.of('N'))), 'ICC à 4 composantes').toBe('4');
  const iccBytes = Buffer.from(streamBytes(icc));
  expect(iccBytes.slice(36, 40).toString('latin1'), 'signature ICC').toBe('acsp');
  expect(iccBytes.slice(16, 20).toString('latin1'), 'espace du profil').toBe('CMYK');
  expect(iccBytes.slice(12, 16).toString('latin1'), 'classe du profil : sortie').toBe('prtr');

  /* métadonnées PDF/X : Info (version, Trapped) et XMP, identifiant du trailer */
  const infoDict = pdf.getInfoDict();
  expect(text(infoDict.lookup(PDFName.of('GTS_PDFXVersion')))).toBe('PDF/X-4');
  expect(String(infoDict.lookup(PDFName.of('Trapped')))).toBe('/False');
  expect(pdf.getTitle(), 'titre du document').toBeTruthy();
  const meta = pdf.catalog.lookup(PDFName.of('Metadata'));
  expect(meta instanceof PDFStream, 'flux XMP').toBe(true);
  expect(Buffer.from(streamBytes(meta)).toString('utf8')).toContain('<pdfxid:GTS_PDFXVersion>PDF/X-4</pdfxid:GTS_PDFXVersion>');
  expect(raw, '/ID du trailer').toMatch(/\/ID\s*\[\s*</);

  /* polices : toutes incorporées (fichier de police dans le descripteur, aucune des 14 polices standard non incorporées), familles du document */
  const fonts = fontsOf(pdf);
  expect(fonts.length, 'polices utilisées').toBeGreaterThan(0);
  for (const f of fonts) {
    const where = `page ${f.page} ${f.name} ${f.base}`;
    expect(f.desc instanceof PDFDict, `${where} : descripteur de police`).toBe(true);
    const file2 = ['FontFile', 'FontFile2', 'FontFile3'].some((k) => f.desc.has(PDFName.of(k)));
    expect(file2, `${where} : police incorporée`).toBe(true);
  }
  const families = new Set(fonts.map((f) => f.base.replace(/-.*$/, '')));
  expect(
    [...families].some((n) => /SourceSans/i.test(n)),
    `Source Sans 3 présente (${[...families]})`,
  ).toBe(true);
  expect(
    [...families].some((n) => /SourceSerif/i.test(n)),
    `Source Serif 4 présente (${[...families]})`,
  ).toBe(true);

  /* couleurs : CMJN uniquement */
  const ops = colourOps(pdf);
  expect(ops.cmyk, 'opérateurs CMJN').toBeGreaterThan(0);
  expect(ops.rgb, 'aucun opérateur RVB').toBe(0);

  expect(errors).toEqual([]);
});
