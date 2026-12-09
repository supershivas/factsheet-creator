/* `npm run check` — filet de sécurité avant un push :
   1. mise en forme Prettier de src/, js/, css/ et tests/ (hors fichiers synchronisés : .prettierignore) ;
   2. dictionnaire de traduction valide (clés uniques, sans espace en bordure) ; avertissement (sans échec) listant les clés jamais utilisées dans src/ et js/ ;
   3. compilation de tous les bundles, sans aucun avertissement d'esbuild (scripts/build.mjs échoue sinon) ;
   4. bundles hors du dépôt : ils sont construits au déploiement, jamais commités. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { checkI18n, unusedKeys } from './check-i18n.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
import { BUNDLES } from './build.mjs';
const fail = msg => { console.error(`\n✗ ${msg}`); process.exit(1); };

console.log('1/4 Mise en forme (Prettier)');
const fmt = spawnSync('npx', ['prettier', '--check', 'src', 'js', 'css', 'tests'], { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' });
if (fmt.status !== 0) fail('Fichiers mal formatés :\n' + (fmt.stdout || '') + (fmt.stderr || '') + '\nLancez « npx prettier --write src js css tests ».');
console.log('  OK');

console.log('2/4 Traductions');
const problems = await checkI18n();
if (problems.length) fail('Dictionnaire de traduction invalide :\n- ' + problems.join('\n- '));
const dead = await unusedKeys();
if (dead.length) console.warn(`  ⚠ ${dead.length} clé(s) de src/i18n.js jamais utilisée(s) (à retirer, ou à déclarer dans DYNAMIC_KEYS de scripts/check-i18n.mjs si construite à l’exécution) :\n    - ` + dead.join('\n    - '));
console.log('  OK');

console.log('3/4 Compilation');
const run = spawnSync('npm', ['run', 'build'], { cwd: root, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' }, shell: process.platform === 'win32' });
process.stdout.write((run.stdout || '') + (run.stderr || ''));
if (run.status !== 0) fail('npm run build a échoué (erreur ou avertissement d’esbuild, voir ci-dessus).');
console.log('  OK');

console.log('4/4 Bundles hors du dépôt');
const tracked = spawnSync('git', ['ls-files', '--', ...Object.keys(BUNDLES)], { cwd: root, encoding: 'utf8' }).stdout.trim();
if (tracked) fail(`Bundle(s) suivi(s) par git : ${tracked.split('\n').join(', ')}. Ils sont construits au déploiement : « git rm --cached » puis commit.`);
console.log('  OK\n\n✓ npm run check : tout est en ordre');
