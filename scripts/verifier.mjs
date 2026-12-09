#!/usr/bin/env node
/* Vérifications rapides avant de pousser : imprime « OK » ou la liste des écarts.
   Usage : node scripts/verifier.mjs (depuis la racine du dépôt). */
import { readFileSync, existsSync } from 'node:fs';
import { cspProblems } from './csp.mjs';

const errors = [];
const read = (p) => readFileSync(p, 'utf8');
const must = (ok, msg) => ok || errors.push(msg);

// 1. Les fichiers cités dans la Structure de CLAUDE.md existent.
for (const p of [
  'index.html', 'labo.html', 'atelier.html', 'version.json', 'CHANGELOG.md', 'design-tokens.json',
  'js/shell.js', 'js/dom.js', 'js/dialog.js', 'js/app-update.js', 'css/tokens.css', 'css/shell.css', 'css/mobile.css',
  'css/ui-fonts.css', 'css/tabler-icons.css', 'fonts/tabler/tabler-icons.woff2',
  'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icc/ISOcoated_v2_300_eci.icc',
  'assets/index.json', 'assets/README.md', 'scripts/assets-manifest.mjs', 'scripts/build.mjs', 'scripts/dist.mjs', 'scripts/csp.mjs',
]) must(existsSync(p), `fichier manquant : ${p}`);

// 2. version.json et la tête de CHANGELOG.md concordent.
const { version, date } = JSON.parse(read('version.json'));
const head = (read('CHANGELOG.md').match(/^## (\S+) — (\S+)/m) || []).slice(1);
must(head[0] === version && head[1] === date, `version.json (${version}, ${date}) ≠ tête de CHANGELOG.md (${head.join(', ')})`);

// 3. Images : le manifeste est valide, ses fichiers existent, tout est rangé en logos/, header/ ou others/.
{
  const m = JSON.parse(read('assets/index.json'));
  must(m.schemaVersion === 1 && Array.isArray(m.files), 'assets/index.json : format invalide (node scripts/assets-manifest.mjs)');
  for (const f of m.files || []) {
    must(/^(logos|header|others)\//.test(f), `assets/${f} : hors de logos/, header/, others/`);
    must(existsSync(`assets/${f}`), `assets/index.json cite un fichier absent : ${f} (relancer node scripts/assets-manifest.mjs)`);
  }
}

// 4. Pas de version flottante sur un CDN (toujours @x.y.z).
for (const p of ['index.html', 'labo.html', 'atelier.html']) {
  for (const m of read(p).matchAll(/https:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/((?:@[^/@"']+\/)?[^/@"']+)(@[^/"']*)?/g)) {
    must(/^@\d+\.\d+\.\d+$/.test(m[2] || ''), `${p} : version flottante pour ${m[1]}${m[2] || ''}`);
  }
  // polices et icônes hébergées dans le dépôt : aucune feuille de style ni police distante
  for (const m of read(p).matchAll(/<link[^>]*rel="stylesheet"[^>]*href="(https?:[^"]+)"/g)) must(false, `${p} : feuille de style distante (${m[1]}), à héberger dans le dépôt`);
}

// 5. Bundles construits au déploiement : ignorés par git.
for (const p of ['app.js', 'viewer3d.js', 'atelier.js', 'labo.js', 'pdfexport.js'])
  must(read('.gitignore').split('\n').includes('/' + p), `.gitignore : /${p} manquant (bundle construit au déploiement)`);

// 6. Content-Security-Policy des trois pages à jour (empreintes des scripts en ligne, aucun attribut on…=).
errors.push(...cspProblems());

if (errors.length) {
  console.error(errors.map((e) => '✗ ' + e).join('\n'));
  process.exit(1);
}
console.log('OK');
