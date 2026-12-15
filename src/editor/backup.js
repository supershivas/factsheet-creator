/* Sauvegarde des données du Factsheet creator (réglages de la coque, js/shell.js) :
   - export : onglets ouverts (`factsheet-creator-workspace`), factsheets gardées dans ce navigateur (`factsheet-creator-sheets`,
     magasin `recents`) et projets dataviz (`factsheet-creator-dataviz-projects`), chacun avec son `schemaVersion` ; jamais la corbeille ;
   - import : fusion sans rien écraser. Les documents (onglets, factsheets gardées, ancien miroir `factsheet-creator-v1`) deviennent
     des factsheets gardées (`ws.importSheets`, par `migrate`), les projets passent par `migrateProject` (`importVizProjects`) ; un
     identifiant déjà présent devient une copie « (importé) ». Les préférences du localStorage ne sont pas réimportées ;
   - section « Stockage » des réglages : espace utilisé, stockage persistant ou non (src/persist.js). */
import { quiet } from '../../js/errlog.js';
import { isReadOnly, BLOCKED } from '../writer.js';
import { h } from '../render.js';
import { t, getLang } from '../i18n.js';
import { alertBox } from '../dialogs.js';
import { vizProjectsExport, importVizProjects } from '../vizsolo.js';
import { requestPersist, storageInfo, formatBytes } from '../persist.js';

const K_WS = 'factsheet-creator-workspace',
  K_SHEETS = 'factsheet-creator-sheets',
  K_VIZ = 'factsheet-creator-dataviz-projects',
  K_VIZ_LS = 'factsheet-creator-dataviz-projects-v1', // projets gardés dans le localStorage (navigateur sans IndexedDB)
  K_LEGACY = 'factsheet-creator-v1'; // ancien document unique (export d'avant les onglets)

const isDoc = (d) => d && typeof d === 'object' && Array.isArray(d.sections) && d.header;

/** Documents d'un export, sans doublon de fichier (l'onglet ouvert, plus récent, l'emporte sur sa copie gardée) */
export function sheetsOf(data) {
  const out = [],
    seen = new Set();
  const add = (doc, at, saved) => {
    if (!isDoc(doc)) return;
    const id = typeof doc.fileId === 'string' && doc.fileId ? doc.fileId : null;
    if (id && seen.has(id)) return;
    if (id) seen.add(id);
    out.push({ doc, at, saved });
  };
  const ws = data[K_WS],
    sh = data[K_SHEETS];
  if (ws && Array.isArray(ws.tabs)) ws.tabs.forEach((x) => x && add(x.doc, Date.now(), true));
  if (sh && Array.isArray(sh.sheets)) sh.sheets.forEach((x) => x && add(x.doc, x.at, x.saved));
  if (!out.length) add(data[K_LEGACY], Date.now(), true);
  return out;
}
/** Projets dataviz d'un export (bruts) */
export function projectsOf(data) {
  const v = data[K_VIZ];
  if (v && Array.isArray(v.projects)) return v.projects;
  return Array.isArray(data[K_VIZ_LS]) ? data[K_VIZ_LS] : [];
}

export function createBackup(ctx) {
  const ws = () => ctx.workspace;

  async function exportData() {
    let sheets = { schemaVersion: 1, sheets: [] };
    try {
      sheets = await ws().exportSheets();
    } catch (e) {
      quiet(e, 'backup:export');
      /* magasin illisible : export des onglets et des projets quand même */
    }
    return { [K_WS]: ws().exportData(), [K_SHEETS]: sheets, [K_VIZ]: await vizProjectsExport() };
  }

  async function importData(data) {
    /* lecture seule (une autre fenêtre écrit, src/writer.js) : rien n'est importé ici */
    if (isReadOnly()) {
      await alertBox(t(BLOCKED));
      return { sheets: 0, projects: 0 };
    }
    const sheets = sheetsOf(data),
      projects = projectsOf(data);
    if (!sheets.length && !projects.length) {
      await alertBox(t('Ce fichier ne contient ni factsheet ni projet dataviz.'));
      return { sheets: 0, projects: 0 };
    }
    requestPersist();
    let ns = 0,
      np = 0,
      failed = false;
    try {
      ns = await ws().importSheets(sheets);
    } catch (e) {
      quiet(e, 'backup:importSheets');
      failed = true;
    }
    try {
      np = await importVizProjects(projects);
    } catch (e) {
      quiet(e, 'backup:importViz');
      failed = true;
    }
    if (ctx.home) await ctx.home.reload();
    let msg = t('Import terminé : {} factsheet(s), {} projet(s) dataviz, gardés dans ce navigateur (accueil).')
      .replace('{}', ns)
      .replace('{}', np);
    if (failed) msg += ' ' + t('Une partie n’a pas pu être importée (stockage indisponible ou plein).');
    await alertBox(msg);
    return { sheets: ns, projects: np };
  }

  /* section « Stockage » des réglages, mise à jour à chaque ouverture */
  const usage = h('p', { class: 'settings-storage-usage' }),
    state = h('p', { class: 'settings-storage-state' }),
    ask = h(
      'button',
      { type: 'button', class: 'btn', hidden: true },
      h('i', { class: 'ti ti-shield-lock' }),
      h('span', { textContent: t('Demander le stockage persistant') }),
    );
  /* images déjà gardées : réencodées à la demande (editor/compress-ui.js), gain estimé avant d'agir */
  const squeeze = h(
    'button',
    { type: 'button', class: 'btn', onclick: () => ctx.compress && ctx.compress.open() },
    h('i', { class: 'ti ti-photo-down' }),
    h('span', { textContent: t('Compresser les images…') }),
  );
  const node = h('div', { class: 'settings-storage' }, usage, state, ask, squeeze);
  async function refresh() {
    const info = await storageInfo();
    const lang = getLang();
    usage.textContent = info
      ? t('Espace utilisé : {} sur {} ({} %).')
          .replace('{}', formatBytes(info.usage, lang))
          .replace('{}', formatBytes(info.quota, lang))
          .replace('{}', (info.ratio * 100).toFixed(info.ratio < 0.1 ? 1 : 0).replace('.', lang === 'fr' ? ',' : '.'))
      : t('Espace utilisé inconnu dans ce navigateur.');
    const on = !!(info && info.persisted);
    node.dataset.persisted = on ? '1' : '0';
    state.textContent = on
      ? t('Stockage persistant : ce navigateur n’effacera pas ces données de lui-même.')
      : t(
          'Stockage non persistant : le navigateur peut effacer ces données s’il manque de place (Safari : après 7 jours sans visite). Exportez-les régulièrement.',
        );
    ask.hidden = on || !(navigator.storage && navigator.storage.persist);
  }
  ask.addEventListener('click', async () => {
    await requestPersist({ again: true });
    refresh();
  });

  return { exportData, importData, settings: { title: 'Stockage', node, onOpen: refresh } };
}
