/* Contrôle du dictionnaire FR → EN (src/i18n.js) : échoue sur une clé en double ou une clé qui commence ou finit par une espace
   (la recherche se fait sur le texte nettoyé : une telle clé ne serait jamais trouvée). */
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Compile src/i18n.js en mémoire : { dict, warnings } (les avertissements d'esbuild signalent les clés en double). */
async function load() {
  const res = await build({ entryPoints: [path.join(root, 'src/i18n.js')], bundle: true, format: 'esm', write: false, logLevel: 'silent' });
  const mod = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].text).toString('base64'));
  return { dict: mod.DICT, warnings: res.warnings };
}

/** Mots français « propres au français » : ceux des clés du dictionnaire qui n'apparaissent dans aucune traduction anglaise
    (« source », « section », « page » existent dans les deux langues et sont donc exclus). Sert aux tests Playwright. */
export async function frenchOnlyWords() {
  const { dict } = await load();
  const words = s => (s.toLowerCase().match(/[\p{L}]{3,}/gu) || []);
  const fr = new Set(), en = new Set();
  for (const d of Object.values(dict)) for (const [k, v] of Object.entries(d)) { words(k).forEach(w => fr.add(w)); words(v).forEach(w => en.add(w)); }
  return [...fr].filter(w => !en.has(w)).sort();
}

export async function checkI18n() {
  const problems = [];
  const { dict, warnings } = await load();
  /* un objet littéral avec deux fois la même clé : l'exécution garde la dernière, seul esbuild le voit */
  for (const w of warnings) {
    if (/^Duplicate key/.test(w.text)) problems.push(`${w.text} (src/i18n.js:${w.location ? w.location.line : '?'})`);
  }
  for (const [lang, d] of Object.entries(dict)) {
    for (const key of Object.keys(d)) {
      if (key !== key.trim()) problems.push(`Clé ${lang} avec une espace au début ou à la fin : ${JSON.stringify(key)}`);
    }
  }
  return problems;
}

/** Texte des scripts qui peuvent employer une clé : src/ (hors i18n.js) et js/ ; les pages HTML sont lues à part (`htmlTexts`). */
function sources() {
  const out = [];
  const walk = (dir) => {
    for (const n of readdirSync(dir)) {
      const f = path.join(dir, n);
      if (statSync(f).isDirectory()) walk(f);
      else if (n.endsWith('.js') && f !== path.join(root, 'src/i18n.js')) out.push(readFileSync(f, 'utf8'));
    }
  };
  walk(path.join(root, 'src'));
  walk(path.join(root, 'js'));
  return out.join('\n');
}
const PAGES = ['index.html', 'labo.html', 'atelier.html'];
const htmlTexts = () => PAGES.flatMap((f) => readFileSync(path.join(root, f), 'utf8').split(/<[^>]*>/));

/** Clés du dictionnaire jamais utilisées : une clé est « utilisée » si son texte figure en entier comme chaîne littérale
    ('…', "…", `…`) dans les sources, ou comme texte d'un élément des pages HTML. Une clé construite à l'exécution
    (concaténation) apparaît donc ici à tort : c'est un avertissement à lire, pas une erreur (tests : DYNAMIC_KEYS pour la lister). */
const DYNAMIC_KEYS = new Set([]);
export async function unusedKeys() {
  const { dict } = await load();
  const hay = sources() + '\n' + PAGES.map((f) => readFileSync(path.join(root, f), 'utf8')).join('\n'); // attributs des pages HTML compris
  const variants = (k) => [k, k.replace(/'/g, "\\'"), k.replace(/"/g, '\\"'), k.replace(/\n/g, '\\n')];
  /* texte des pages HTML : chaque morceau entre deux balises (le texte autour d'un <b> est un morceau à part) */
  const pieces = new Set(htmlTexts().map((x) => x.replace(/\s+/g, ' ').trim()));
  const used = (k) => pieces.has(k) || variants(k).some((v) => ["'", '"', '`'].some((q) => hay.includes(q + v + q) || hay.includes(q + v + ' ')) || hay.includes('="' + v + '"'));
  const out = [];
  for (const [lang, d] of Object.entries(dict)) for (const k of Object.keys(d)) if (!DYNAMIC_KEYS.has(k) && !used(k)) out.push(`${lang}: ${JSON.stringify(k)}`);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = await checkI18n();
  if (problems.length) { console.error('Dictionnaire de traduction invalide :\n- ' + problems.join('\n- ')); process.exit(1); }
  console.log('Dictionnaire de traduction : OK');
  const dead = await unusedKeys();
  if (dead.length) console.warn(`${dead.length} clé(s) jamais utilisée(s) :\n- ` + dead.join('\n- '));
}
