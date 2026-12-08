#!/usr/bin/env node
/* Content-Security-Policy des trois pages (balise <meta> en tête de chaque page).
   Les scripts en ligne (écran de chargement, démarrage) sont autorisés un par un par leur empreinte SHA-256 :
   après toute retouche d'un <script> en ligne, lancer `node scripts/csp.mjs --write` (verifier.mjs refuse un écart).
   Aucun attribut on…= (onclick, onerror) : la politique les refuse, passer par addEventListener. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PAGES = ['index.html', 'labo.html', 'atelier.html'];

/* Sources autorisées, au plus juste :
   - polices et feuille de l'interface : Google Fonts (css + fichiers), icônes Tabler sur jsDelivr ;
   - styles en ligne : indispensables (attributs style des pages, des SVG et de l'éditeur) ;
   - images : le site, data: (images importées, logos) et blob: (aperçu d'un fichier choisi) ;
   - connexions : le site, data: / blob: (relecture d'une image en mémoire) et l'API GitHub (publication de l'Atelier). */
const policy = (hashes) =>
  [
    "default-src 'self'",
    `script-src 'self' ${hashes.map((h) => `'sha256-${h}'`).join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
    "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net",
    "img-src 'self' data: blob:",
    "connect-src 'self' data: blob: https://api.github.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');

const inlineScripts = (html) => [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const sha = (s) => createHash('sha256').update(s, 'utf8').digest('base64');
const META = /<meta http-equiv="Content-Security-Policy" content="[^"]*">\n?/;

export const expectedMeta = (html) => `<meta http-equiv="Content-Security-Policy" content="${policy([...new Set(inlineScripts(html).map(sha))])}">`;

/** Écarts entre la politique attendue et celle de chaque page (liste vide = tout est en ordre). */
export function cspProblems() {
  const out = [];
  for (const p of PAGES) {
    const html = readFileSync(path.join(root, p), 'utf8');
    const m = html.match(META);
    if (!m) out.push(`${p} : pas de Content-Security-Policy (node scripts/csp.mjs --write)`);
    else if (m[0].trim() !== expectedMeta(html)) out.push(`${p} : Content-Security-Policy périmée, un script en ligne a changé (node scripts/csp.mjs --write)`);
    else if (html.indexOf(m[0]) > html.search(/<(script|link)\b/)) out.push(`${p} : la Content-Security-Policy doit précéder tout <script> et <link>`);
    const attr = html.match(/\son[a-z]+="/);
    if (attr) out.push(`${p} : attribut${attr[0]}…" refusé par la Content-Security-Policy (addEventListener)`);
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--write')) {
    for (const p of PAGES) {
      const file = path.join(root, p);
      let html = readFileSync(file, 'utf8').replace(META, '');
      html = html.replace(/(<meta name="viewport"[^>]*>\n)/, `$1${expectedMeta(html)}\n`);
      writeFileSync(file, html);
    }
  }
  const problems = cspProblems();
  if (problems.length) {
    console.error(problems.map((e) => '✗ ' + e).join('\n'));
    process.exit(1);
  }
  console.log('Content-Security-Policy : OK');
}
