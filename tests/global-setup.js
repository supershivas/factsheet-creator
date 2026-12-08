/* Avant les tests : compile les bundles de l'app (ignorés par git, comme en déploiement) et le point d'entrée des tests
   (tests/entry.js → tests/entry.bundle.js). */
const { build } = require('esbuild');
const path = require('path');

module.exports = async () => {
  const { buildAll } = await import('../scripts/build.mjs');
  if (await buildAll()) throw new Error('esbuild a émis un avertissement en compilant les bundles');
  await build({
    entryPoints: [path.join(__dirname, 'entry.js')],
    outfile: path.join(__dirname, 'entry.bundle.js'),
    bundle: true,
    format: 'iife',
    logLevel: 'warning',
  });
};
