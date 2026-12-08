#!/usr/bin/env node
/* `npm run build` — compile les cinq bundles de l'app à la racine (ignorés par git : jamais commités).
   Le déploiement (.github/workflows/pages.yml) et les tests (tests/global-setup.js) les reconstruisent.
   Un avertissement d'esbuild fait échouer la compilation : il ne doit pas y en avoir. */
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BUNDLES = {
  'app.js': 'src/main.js',
  'viewer3d.js': 'src/viewer3d.js',
  'atelier.js': 'src/atelier.js',
  'labo.js': 'src/labo.js',
  'pdfexport.js': 'src/pdf/pdf.js',
};

export async function buildAll(outdir = root) {
  let warnings = 0;
  await Promise.all(
    Object.entries(BUNDLES).map(async ([out, entry]) => {
      const r = await build({
        absWorkingDir: root,
        entryPoints: [entry],
        outfile: path.join(outdir, out),
        bundle: true,
        minify: true,
        format: 'iife',
        logLevel: 'warning',
      });
      warnings += r.warnings.length;
    }),
  );
  return warnings;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t = Date.now();
  const warnings = await buildAll().catch(() => process.exit(1));
  if (warnings) {
    console.error(`\n✗ esbuild a émis ${warnings} avertissement(s) (voir ci-dessus) : corrigez-les.`);
    process.exit(1);
  }
  console.log(`Bundles compilés (${Object.keys(BUNDLES).join(', ')}) en ${Date.now() - t} ms`);
}
