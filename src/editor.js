/* Panneau d'édition : tout est éditable, mais jamais les tailles / espacements / layout.
   Les champs vivent dans src/fields/ : `base.js` (image, liens, champ sur plusieurs lignes, chemins `a.b.c`), `rich.js` (éditeur de
   texte riche), `build.js` (formulaire généré `buildFields`, champs dépendants), `table.js` (ancien champ tableau d'une dataviz).
   Ce fichier les réexporte : les imports depuis editor.js restent valables. */
import { t } from './i18n.js';
import { paletteKeys, sectionBgs, colorLabel } from './tokens.js';

export { insertLink, linkButton, linkShortcut, fieldLang, multiline, getP, setP } from './fields/base.js';
export { mkToHtml, htmlToMk, wrapInline, richEditor } from './fields/rich.js';
export { buildFields } from './fields/build.js';

export const paletteOptions = (doc) => Object.fromEntries([...paletteKeys(doc), ...sectionBgs(doc)].map((k) => [k, t(colorLabel(doc, k))]));
