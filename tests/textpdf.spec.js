/* Texte dans le PDF : un document qui contient chaque style de paragraphe et chaque mise en forme en ligne, en Sans et en Serif
   (avec interlettrage, justification et césure) — tests/docs.js, « text-all ». Le PDF (CMJN, PDF/X-4) doit incorporer toutes
   les graisses et les vrais italiques utilisés, le PDF pour l'écran garder le lien cliquable et ne perdre aucun caractère. Le fichier produit reste
   dans test-results/ pour un contrôle à l'œil (comparé à l'écran le 2026-12-10 : identique). */
const { test, expect } = require('@playwright/test');
const { PDFDocument, PDFName, PDFDict, PDFArray, PDFString, PDFHexString } = require('pdf-lib');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const { openApp, addBundle, watchErrors, DOC_KEY } = require('./helpers');

const str = (o) => (o instanceof PDFString || o instanceof PDFHexString ? o.decodeText() : String(o));

/** Polices des pages (sous-polices des Type0 comprises) : nom de base sans le suffixe de sous-ensemble, et incorporée ou non */
function fontsOf(pdf) {
  const out = new Map();
  const add = (f) => {
    if (String(f.lookup(PDFName.of('Subtype'))) === '/Type0') {
      const kids = f.lookup(PDFName.of('DescendantFonts'), PDFArray);
      for (let i = 0; i < kids.size(); i++) add(kids.lookup(i, PDFDict));
      return;
    }
    const base = String(f.lookup(PDFName.of('BaseFont')))
        .replace(/^\//, '')
        .replace(/-\d+$/, ''),
      desc = f.lookup(PDFName.of('FontDescriptor'));
    out.set(base, desc instanceof PDFDict && ['FontFile', 'FontFile2', 'FontFile3'].some((k) => desc.has(PDFName.of(k))));
  };
  for (const p of pdf.getPages()) {
    const fonts = p.node.Resources() && p.node.Resources().lookup(PDFName.of('Font'), PDFDict);
    if (fonts) for (const [name] of fonts.entries()) add(fonts.lookup(name, PDFDict));
  }
  return out;
}

/** Adresses des annotations de lien de chaque page */
function linksOf(pdf) {
  const out = [];
  for (const p of pdf.getPages()) {
    const annots = p.node.lookup(PDFName.of('Annots'), PDFArray);
    if (!annots) continue;
    for (let i = 0; i < annots.size(); i++) {
      const a = annots.lookup(i, PDFDict),
        act = a && a.lookup(PDFName.of('A'), PDFDict);
      if (act) out.push(str(act.lookup(PDFName.of('URI'))));
    }
  }
  return out;
}

test('PDF : tous les styles et toutes les mises en forme du texte, Sans et Serif, polices incorporées, lien, aucun caractère perdu', async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  await openApp(page, 'text-all');
  /* à l'écran : la césure de la colonne Serif suit la langue du document (anglais) */
  await expect(page.locator('#stage .page:not(.ovf-clone) .rich[lang="en"]')).toHaveCount(1);
  await addBundle(page, 'pdfexport.js');
  const build = (profile) =>
    page.evaluate(
      async ([key, profile]) => {
        const { bytes, missing } = await window.FSPDF.build(JSON.parse(localStorage.getItem(key)), 'net', { profile });
        const b64 = await new Promise((res) => {
          const fr = new FileReader();
          fr.onload = () => res(String(fr.result).split(',')[1]);
          fr.readAsDataURL(new Blob([bytes]));
        });
        return { b64, missing };
      },
      [DOC_KEY, profile],
    );
  const r = await build('x4');
  expect(r.missing).toEqual([]);
  const bytes = Buffer.from(r.b64, 'base64'),
    file = info.outputPath('texte-tous-les-styles.pdf');
  fs.writeFileSync(file, bytes);
  const pdf = await PDFDocument.load(bytes);

  /* graisses et vrais italiques : titres et chiffres (gras), étiquette (semi-gras), corps, citation et source (italique),
     colonne Serif (romain, italique, gras) ; toutes incorporées */
  const fonts = fontsOf(pdf);
  for (const name of [
    'SourceSans3-Regular',
    'SourceSans3-Italic',
    'SourceSans3-Bold',
    'SourceSerif4-Regular',
    'SourceSerif4-Italic',
    'SourceSerif4-Bold',
  ])
    expect(fonts.has(name), `${name} dans le PDF (${[...fonts.keys()]})`).toBe(true);
  for (const [name, embedded] of fonts) expect(embedded, `${name} incorporée`).toBe(true);

  /* lien : aucune annotation en PDF/X (interdites sur la page par la norme), cliquable dans le PDF pour l'écran (RVB) */
  expect(linksOf(pdf)).toEqual([]);
  const rgb = await build('rgb');
  expect(rgb.missing).toEqual([]);
  expect(linksOf(await PDFDocument.load(Buffer.from(rgb.b64, 'base64')))).toContain('https://example.org/text');

  /* texte extrait : seulement si pdftotext est installé (absent de la CI, comme dans tests/labels.spec.js) */
  if (spawnSync('pdftotext', ['-v']).error === undefined) {
    const txt = execFileSync('pdftotext', [file, '-']).toString();
    for (const w of [
      'Heading one',
      'Heading two',
      'Lead paragraph',
      'boldword',
      'italicword',
      'underword',
      'colourword',
      'highlightword',
      'struckword',
      'CAPITALWORD',
      'linkword',
      'Boldstyle text',
      'Smallstyle text',
      'Quotestyle text',
      'Captionstyle text',
      'LABELSTYLE TEXT',
      'Sourcestyle text',
      'Notestyle text',
      '42 %',
      '7 days',
      'Bulletword one',
      'Numberedword one',
      'Footnote body',
      'Serifitalic',
      'Serifbold',
      'organisations.',
    ])
      expect(txt, `« ${w} » dans le texte du PDF`).toContain(w);
  }
  expect(errors).toEqual([]);
});
