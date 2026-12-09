#!/usr/bin/env node
/* `npm run dist` — assemble dist/, le seul dossier publié par GitHub Pages : uniquement ce que l'app sert
   (pages, CSS, JS, bundles, polices, profil ICC, images, icônes, version, changelog, projets publiés par l'Atelier).
   À lancer après `npm run build` et `node scripts/assets-manifest.mjs` (le workflow le fait). */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { BUNDLES } from './build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist');
const FILES = [
  'index.html', 'labo.html', 'atelier.html', 'version.json', 'CHANGELOG.md',
  'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'favicon-labo.svg', 'favicon-labo-32.png', 'favicon-atelier.svg', 'favicon-atelier-32.png',
  ...Object.keys(BUNDLES),
];
const DIRS = ['css', 'js', 'fonts', /* fonts/ : polices du document, polices de l'interface (ui/) et webfont Tabler (tabler/) */ 'icc', 'assets', 'projects']; // projects/ : absent tant que l'Atelier n'a rien publié
const SKIP = /(^|\/)(\.[^/]*|README\.md)$/; // .keep, .DS_Store, notes de rangement

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
const missing = FILES.filter((f) => !existsSync(path.join(root, f)));
if (missing.length) {
  console.error(`✗ dist : fichier(s) manquant(s) : ${missing.join(', ')} (npm run build ?)`);
  process.exit(1);
}
for (const f of FILES) cpSync(path.join(root, f), path.join(out, f));
for (const d of DIRS) {
  if (!existsSync(path.join(root, d))) continue;
  cpSync(path.join(root, d), path.join(out, d), { recursive: true, filter: (src) => !SKIP.test(path.relative(root, src).split(path.sep).join('/')) });
}
console.log(`dist/ prêt : ${FILES.length} fichiers, dossiers ${DIRS.filter((d) => existsSync(path.join(root, d))).join(', ')}`);
