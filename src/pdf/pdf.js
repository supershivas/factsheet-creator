/* Export PDF (seul chemin d'export) : les pages sont rendues comme à l'écran (render.js) dans un conteneur caché, puis relues élément
   par élément (fonds, filets, texte mot à mot, SVG des dataviz, images) et réécrites en opérateurs PDF vectoriels avec pdf-lib,
   en DeviceCMYK, ou en DeviceRGB pour le profil « RVB (écran) » (`rgb: true` dans PDF_PROFILES).
   - couleurs CMJN : valeurs exactes de la palette (cmyk.js), conversion simple pour le reste ; noir et gris = noir seul
   - couleurs RVB : celles de l'écran, sans conversion ni profil
   - texte : polices incorporées (fonts/pdf/*.ttf, instances statiques de Source Sans 3 / Source Serif 4), positions relevées dans le navigateur
   - images : rastérisées à 300 ppi (ou `opts.dpi` : 72 pour l'écran) puis converties en CMJN ou gardées en RVB (le canal alpha devient un masque)
   - fond perdu et traits de coupe : modes de export.js, avec TrimBox et BleedBox ; le débord des fonds est décidé par bleedFor
   - profil (PDF_PROFILES, export.js) : PDF/X-4 (transparences conservées) ou PDF/X-1a (transparences aplaties sur le fond situé
     sous l'élément), avec profil de sortie FOGRA39 incorporé (icc/ISOcoated_v2_300_eci.icc, ECI), métadonnées XMP et identifiant ;
     les liens cliquables ne sont gardés que hors PDF/X (annotations interdites dans la page)
   - caractères absents des polices : non dessinés, renvoyés dans `missing` pour prévenir avant le téléchargement.
   Ce fichier prépare le document, crée les pages et assemble le PDF ; le reste est à côté : `geom.js` (unités, matrices, tracés SVG),
   `fonts.js`, `ink.js` (encres, pixels d'image), `pdfx.js` (PDF/X), et pour chaque page `painter.js` (tracés, transparence, rognage),
   `text.js`, `images.js`, `svg.js`, `html.js` (parcours), qui partagent le contexte de page `G`. */
import {
  PDFDocument,
  PDFString,
  pushGraphicsState,
  popGraphicsState,
  concatTransformationMatrix,
  moveTo,
  lineTo,
  closePath,
  fill,
  stroke,
  clip,
  endPath,
  setLineWidth,
} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { renderDocument, measure } from '../render.js';
import { loadFonts } from '../viz/util.js';
import { cleanSvgTree } from '../viz/picto.js';
import { bleedSides } from '../bleed.js';
import { EXPORT_MODES, PDF_PROFILES, A4, BLEED_MM, sheetSize } from '../export.js';
import { frameLayout, hexRgb } from '../frame.js';
import { PT_PER_MM, KX, KY, apply } from './geom.js';
import { nearest, fontBytes } from './fonts.js';
import { makeInk, svgVector } from './ink.js';
export { svgVector };
import { makePdfX } from './pdfx.js';
import { makePainter } from './painter.js';
import { makeText } from './text.js';
import { makeImages } from './images.js';
import { makeSvg } from './svg.js';
import { makeHtml } from './html.js';

/** → { bytes, missing } ; opts : { profile: 'none' | 'x4' | 'x1a' | 'rgb', onProgress } */
export async function buildPdf(doc, mode = 'net', opts = {}) {
  /* opts.only : chemin d'un élément (`header`, `sec:0`, `sub:0:1`, `col:0:1:2`) → une seule page de la taille de l'élément, sans fond perdu ni repères */
  const only = opts.only || null;
  /* opts.frame (avec only) : l'élément placé dans un cadre { w, h (px CSS), margin, ax, ay, bg (#hex ou null) }, sans fond perdu (frame.js) */
  const frame = only && opts.frame ? opts.frame : null;
  if (only) mode = opts.bleed && !frame ? 'bleed' : 'net';
  const profile = PDF_PROFILES[opts.profile] ? opts.profile : 'none',
    flat = profile === 'x1a',
    pdfx = !!PDF_PROFILES[profile].icc,
    onProgress = opts.onProgress || (() => {});
  /* résolution des images (opts.dpi, 300 par défaut ; 72 pour l'écran) ; une image SVG non vectorisable est rastérisée 4 fois plus fin */
  const dpi = Math.min(600, Math.max(36, +opts.dpi || 300)),
    SCALE = dpi / 96,
    svgScale = SCALE * 4; // SVG non vectorisable : rastérisé plus fin (une image vectorielle n'a pas de résolution « native »)
  const missing = new Set();
  const m = EXPORT_MODES[mode] || EXPORT_MODES.net,
    size = sheetSize(mode),
    sheetW = size.w * PT_PER_MM,
    sheetH = size.h * PT_PER_MM,
    off = m.offset * PT_PER_MM;
  await loadFonts();
  const ink = makeInk(doc, !!PDF_PROFILES[profile].rgb),
    resolve = ink.resolve;
  const stage = document.createElement('div');
  Object.assign(stage.style, { position: 'absolute', left: '-20000px', top: '0' });
  document.body.append(stage);
  try {
    const result = renderDocument(doc);
    result.pages.forEach((p) => stage.append(p.el));
    measure(result);
    const imgs = [...stage.querySelectorAll('img')];
    await Promise.all(imgs.map((i) => (i.decode ? i.decode().catch(() => {}) : null)));
    /* <img> en SVG (logos, images du header) : relu pour être écrit en vectoriel (sinon rastérisé, flou à l'agrandissement).
       Seulement un SVG fait de formes simples (tracés, symboles, styles par classe) ; dégradé, masque, filtre, texte… → image haute définition. */
    const svgVec = new Map();
    await Promise.all(
      imgs.map(async (im) => {
        const src = im.currentSrc || im.src || '';
        if (!/^data:image\/svg\+xml|\.svg(\?|#|$)/i.test(src)) return;
        try {
          const text = await (await fetch(src)).text();
          const sv = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
          if (!sv || sv.localName !== 'svg' || sv.querySelector('parsererror')) return;
          /* images incorporées gardées : un SVG qui en contient n'est pas vectorisable (svgVector) et sort en image entière,
             au lieu d'être tracé sans elles */
          cleanSvgTree(sv, { keepDataImages: true });
          if (svgVector(sv)) svgVec.set(im, sv);
        } catch (e) {
          /* illisible : image */
        }
      }),
    );
    const svgImg = new Map(); // <image> d'un SVG (drapeaux, images importées) : chargées avant le parcours
    await Promise.all(
      [...stage.querySelectorAll('svg image')].map(async (n) => {
        const im = new Image();
        im.src = n.getAttribute('href') || '';
        try {
          await im.decode();
        } catch (e) {
          /* illisible : ignorée */
        }
        svgImg.set(n, im);
      }),
    );

    const pdf = await PDFDocument.create();
    pdf.registerFontkit(fontkit);
    pdf.setTitle(doc.name || 'factsheet');
    pdf.setProducer(`Factsheet creator (PDF ${ink.n === 3 ? 'RVB' : 'CMJN'})`);
    pdf.setCreator('Factsheet creator');
    const fonts = new Map();
    const fontFor = async (fam, weight, italic) => {
      const name = (fam === 'serif' ? 'SourceSerif4' : 'SourceSans3') + '-' + nearest(weight) + (italic ? '-italic' : '');
      if (!fonts.has(name)) {
        const bytes = await fontBytes(name),
          fk = fontkit.create(new Uint8Array(bytes)),
          embedded = await pdf.embedFont(bytes, { subset: true });
        fonts.set(name, {
          embedded,
          asc: fk.ascent / fk.unitsPerEm,
          desc: -fk.descent / fk.unitsPerEm,
          chars: new Set(embedded.getCharacterSet()),
        });
      }
      return fonts.get(name);
    };
    /* le texte est d'abord collecté (polices asynchrones), puis dessiné : on prépare toutes les polices utiles avant le rendu */
    const families = new Set();
    for (const el of stage.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      families.add(
        `${/serif 4/i.test(cs.fontFamily) ? 'serif' : 'sans'}|${nearest(+cs.fontWeight || 400)}|${cs.fontStyle === 'italic' || cs.fontStyle.startsWith('oblique')}`,
      );
    }
    for (const k of families) {
      const [f, w, it] = k.split('|');
      await fontFor(f, +w, it === 'true');
    }

    const imgCache = new Map();
    let pageNo = 0;
    let todo = result.pages;
    if (only) {
      const hit = result.pages.map((q) => ({ ...q, root: q.el.querySelector(`[data-sel="${only}"]`) })).find((q) => q.root);
      if (!hit) throw new Error('élément introuvable : ' + only);
      todo = [hit];
    }
    for (const p of todo) {
      onProgress(++pageNo, todo.length);
      const root = only ? p.root : p.el,
        P = root.getBoundingClientRect();
      /* un élément seul : la page est la sienne, agrandie du fond perdu là où son fond touche le bord de la feuille */
      const bl = (only && !frame && opts.bleed && bleedSides(root, p.el)) || { l: 0, r: 0, t: 0, b: 0 },
        offX = only ? bl.l * KX : off,
        offY = only ? bl.t * KY : off;
      const fl = frame ? frameLayout(P.width, P.height, frame) : null;
      const Wp = fl ? fl.w * KX : only ? (P.width + bl.l + bl.r) * KX : sheetW,
        Hp = fl ? fl.h * KY : only ? (P.height + bl.t + bl.b) * KY : sheetH,
        gsCache = new Map(),
        page = pdf.addPage([Wp, Hp]);
      /* repères : px relatifs à la page du document → points sur la feuille */
      const He = fl ? P.height * KY : Hp,
        base = [KX, 0, 0, -KY, offX, He - offY];
      /* cadre : fond, puis tout le dessin de l'élément (pdf-lib compris) sous une matrice qui le met à l'échelle et le place,
         rogné à son rectangle comme l'image exportée */
      const fm = fl ? [fl.s, 0, 0, fl.s, fl.x * KX, Hp - fl.y * KY - fl.s * He] : null;
      if (fl) {
        const bgc = hexRgb(frame.bg);
        const pre = [pushGraphicsState()];
        if (bgc) pre.push(ink.fill(resolve(bgc)), moveTo(0, 0), lineTo(Wp, 0), lineTo(Wp, Hp), lineTo(0, Hp), closePath(), fill());
        pre.push(
          concatTransformationMatrix(...fm),
          moveTo(0, 0),
          lineTo(P.width * KX, 0),
          lineTo(P.width * KX, He),
          lineTo(0, He),
          closePath(),
          clip(),
          endPath(),
        );
        page.pushOperators(...pre);
      }
      /* contexte de la page : lu par les modules de dessin (painter, text, images, svg, html), créés dans cet ordre */
      const G = {
        pdf,
        page,
        ink,
        resolve,
        flat,
        pdfx,
        P,
        base,
        root,
        stage,
        svgVec,
        svgImg,
        imgCache,
        gsCache,
        fontFor,
        missing,
        SCALE,
        svgScale,
        curClip: null,
      };
      G.bleedFor = (el) => (m.bleed ? bleedSides(el, p.el) : null);
      Object.assign(G, makePainter(G));
      Object.assign(G, makeText(G));
      Object.assign(G, makeImages(G));
      Object.assign(G, makeSvg(G));
      Object.assign(G, makeHtml(G));
      const { flush, toPt, links } = G;

      /* Le texte est dessiné après le reste de la page : l'ordre n'a pas d'importance (aucun élément ne recouvre du texte) sauf pour les SVG, où il suit. */
      G.walk(root);
      flush();
      await G.flushText();
      flush();
      if (fl) page.pushOperators(popGraphicsState());
      /* les zones de lien sont dans le repère de la page, hors matrice du cadre */
      const linkPt = (x, y) => (fm ? apply(fm, ...toPt(x, y)) : toPt(x, y));
      for (const l of links) {
        const [x1, y1] = linkPt(l.x, l.y + l.h),
          [x2, y2] = linkPt(l.x + l.w, l.y);
        const ref = pdf.context.register(
          pdf.context.obj({
            Type: 'Annot',
            Subtype: 'Link',
            Rect: [x1, y1, x2, y2],
            Border: [0, 0, 0],
            A: { Type: 'Action', S: 'URI', URI: PDFString.of(l.url) },
          }),
        );
        page.node.addAnnot(ref);
      }
      /* traits de coupe : repère (toutes les encres en CMJN, noir en RVB), 0,25 pt, à 3 mm du format fini */
      if (m.marks) {
        const L = 3 * PT_PER_MM,
          gap = BLEED_MM * PT_PER_MM,
          X = [off, off + A4.w * PT_PER_MM],
          Y = [off, off + A4.h * PT_PER_MM],
          mk = [];
        mk.push(pushGraphicsState(), ink.stroke(ink.registration), setLineWidth(0.25));
        X.forEach((x, xi) =>
          Y.forEach((y, yi) => {
            const sx = xi ? 1 : -1,
              sy = yi ? 1 : -1;
            const hx = sx < 0 ? x - gap - L : x + gap;
            mk.push(moveTo(hx, y), lineTo(hx + L, y), stroke());
            const vy = sy < 0 ? y - gap - L : y + gap;
            mk.push(moveTo(x, vy), lineTo(x, vy + L), stroke());
          }),
        );
        mk.push(popGraphicsState());
        page.pushOperators(...mk);
      }
      if (fl) {
        page.setTrimBox(0, 0, Wp, Hp);
        page.setBleedBox(0, 0, Wp, Hp);
      } else if (only) {
        page.setTrimBox(offX, bl.b * KY, P.width * KX, P.height * KY);
        page.setBleedBox(0, 0, Wp, Hp);
      } else {
        page.setTrimBox(off, off, A4.w * PT_PER_MM, A4.h * PT_PER_MM);
        page.setBleedBox(
          off - (m.bleed ? BLEED_MM * PT_PER_MM : 0),
          off - (m.bleed ? BLEED_MM * PT_PER_MM : 0),
          A4.w * PT_PER_MM + (m.bleed ? 2 * BLEED_MM * PT_PER_MM : 0),
          A4.h * PT_PER_MM + (m.bleed ? 2 * BLEED_MM * PT_PER_MM : 0),
        );
      }
    }
    if (pdfx) await makePdfX(pdf, profile, doc.name || 'factsheet');
    const bytes = await pdf.save({ useObjectStreams: false });
    /* pdf-lib écrit toujours « %PDF-1.7 » : PDF/X-4 exige 1.6, PDF/X-1a:2003 1.4 (même longueur : les décalages de la table xref restent justes) */
    if (pdfx) bytes[7] = (profile === 'x1a' ? '4' : '6').charCodeAt(0);
    return { bytes, missing: [...missing] };
  } finally {
    stage.remove();
  }
}

window.FSPDF = { build: buildPdf };
