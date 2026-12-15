/* Projets dataviz : des dataviz sans factsheet, ouvertes dans l'éditeur de dataviz (option `solo` d'`openVizEditor`).
   Un projet = { id, schemaVersion, name, at, active, palette, items: [{ id, name, width, viz }] } : plusieurs dataviz nommées, chacune
   avec sa largeur. Un élément peut aussi être un tableau `{ id, name, width, type: 'table', table }` (projitem.js), ouvert dans
   l'éditeur de tableau (option `solo` d'`openTableEditor`). `palette` = { theme, colors, colorNames, cmyk } : les couleurs du projet, enregistrées avec lui (copiées du document
   actif à la création, ou à la première ouverture d'un projet d'avant) ; « Couleurs du document » de l'éditeur les modifie, jamais la
   factsheet ouverte. Police, densité et réglages du texte : ceux du document actif.
   Enregistrement : chaque modification écrit le projet dans IndexedDB (magasin `vizprojects` de `factsheet-creator`, wsstore.js),
   anti-rebond `SAVE_DELAY`, et tout de suite quand la page se ferme. Sans IndexedDB : `localStorage` `factsheet-creator-dataviz-projects-v1`.
   Les projets sont dans l'export des réglages (`vizProjectsExport`, menus.js).
   Ancienne dataviz seule (`localStorage` `factsheet-creator-dataviz-v1` = { schemaVersion, savedAt, width, viz }) : devenue le premier
   projet au premier passage (drapeau `factsheet-creator-dataviz-migrated`), la clé reste en place. */
import { quiet } from '../js/errlog.js';
import { newViz, VIZ_TYPES } from './viz/index.js';
import { migrateViz, uid } from './state.js';
import { openVizEditor } from './vizeditor.js';
import { openTableEditor } from './table/editor.js';
import { newTable, repairTable } from './table/model.js';
import { isTableItem, itemIcon } from './projitem.js';
import { pickVizType } from './viztypepicker.js';
import { colWidth, densityGaps, textSetOf } from './tokens.js';
import { lookOf } from './look.js';
import { openProjectHome } from './vizhome.js';
import { gridOf, applyGrid } from './vizgrid.js';
import { stripMk } from './viz/util.js';
import { confirmBox } from './dialogs.js';
import { h, ico } from './render.js';
import * as store from './wsstore.js';
import { requestPersist } from './persist.js';
import { isReadOnly, blocked } from './writer.js';
import { t } from './i18n.js';

export const SOLO_KEY = 'factsheet-creator-dataviz-v1';
const MIGRATED_KEY = 'factsheet-creator-dataviz-migrated';
const LS_KEY = 'factsheet-creator-dataviz-projects-v1';
const SCHEMA = 1;
const SAVE_DELAY = 300;

/* ---------- Lecture et migration ---------- */
function migrateItem(it, i) {
  if (it && typeof it === 'object' && it.type === 'table')
    return {
      id: typeof it.id === 'string' && it.id ? it.id : uid('v'),
      type: 'table',
      name: String(it.name || '').trim() || `${t('Tableau')} ${i + 1}`,
      width: +it.width > 0 ? +it.width : null,
      table: repairTable(it.table),
    };
  if (!it || typeof it !== 'object' || !it.viz || !VIZ_TYPES[it.viz.kind]) return null;
  return {
    id: typeof it.id === 'string' && it.id ? it.id : uid('v'),
    name: String(it.name || '').trim() || `Dataviz ${i + 1}`,
    width: +it.width > 0 ? +it.width : null,
    viz: migrateViz(it.viz),
  };
}
/** Projet lu (base, fichier d'export), migré ; null s'il est illisible */
export function migrateProject(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.items)) return null;
  const items = p.items.map(migrateItem).filter(Boolean);
  if (!items.length) return null;
  return {
    id: typeof p.id === 'string' && p.id ? p.id : uid('p'),
    schemaVersion: SCHEMA,
    name: String(p.name || '').trim() || newProjectName(),
    at: +p.at || Date.now(),
    active: items.some((x) => x.id === p.active) ? p.active : items[0].id,
    palette: p.palette && typeof p.palette === 'object' ? palOf(p.palette) : null,
    /* réglages du texte du projet (même format que `doc.textSet`) ; absent = ceux du document actif (projet d'avant l'accueil) */
    ...(p.textSet && typeof p.textSet === 'object' ? { textSet: textSetOf(p.textSet) } : {}),
    bg: typeof p.bg === 'string' && /^[a-z][\w-]*$/.test(p.bg) ? p.bg : 'none', // fond des dataviz du projet (clé de couleur, `none` = blanc)
    look: lookOf(p.look), // couleurs de texte, contours, arrondis, courbes, barres et export du projet (look.js)
    vizGrid: gridOf(p.vizGrid), // grilles de toutes les dataviz du projet (vizgrid.js)
    /* accueil du projet (vizhome.js) : catégorie ouverte, dataviz montrée seule dans l'aperçu */
    ...(typeof p.homeCat === 'string' ? { homeCat: p.homeCat } : {}),
    ...(typeof p.homeSel === 'string' ? { homeSel: p.homeSel } : {}),
    items,
  };
}
/** Ancienne dataviz seule ({ viz, width }), migrée, ou null */
export function readSolo() {
  try {
    const j = JSON.parse(localStorage.getItem(SOLO_KEY) || 'null');
    if (!j || typeof j !== 'object' || !j.viz || !VIZ_TYPES[j.viz.kind]) return null;
    return { viz: migrateViz(j.viz), width: +j.width > 0 ? +j.width : null };
  } catch (e) {
    quiet(e, 'vizsolo:readSolo');
    return null;
  }
}
const lsRead = () => {
  try {
    const a = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
    return Array.isArray(a) ? a : [];
  } catch (e) {
    return [];
  }
};
const lsWrite = (list) => {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(list));
  } catch (e) {
    /* stockage plein : le projet reste ouvert, l'export reste possible */
  }
};
let idbOk = true;
async function rawAll() {
  if (idbOk)
    try {
      return await store.readVizProjects();
    } catch (e) {
      quiet(e, 'vizsolo:read');
      idbOk = false;
    }
  return lsRead().sort((a, b) => (b.at || 0) - (a.at || 0));
}
async function rawPut(p) {
  if (isReadOnly()) return; // lecture seule : ni IndexedDB, ni repli localStorage
  if (idbOk)
    try {
      return await store.putVizProject(JSON.parse(JSON.stringify(p)));
    } catch (e) {
      quiet(e, 'vizsolo:write');
      idbOk = false;
    }
  lsWrite([p, ...lsRead().filter((x) => x.id !== p.id)]);
}
async function rawDelete(id) {
  if (isReadOnly()) return;
  if (idbOk)
    try {
      return await store.deleteVizProject(id);
    } catch (e) {
      quiet(e, 'vizsolo:delete');
      idbOk = false;
    }
  lsWrite(lsRead().filter((x) => x.id !== id));
}
/** Tous les projets, du plus récent au plus ancien (migrés) ; l'ancienne dataviz seule devient un projet au premier appel */
export async function listVizProjects() {
  let all = await rawAll();
  /* lecture seule (une autre fenêtre écrit, src/writer.js) : ni reprise de la copie de secours, ni migration — rien n'est écrit */
  if (isReadOnly()) return all.map(migrateProject).filter(Boolean);
  /* copie de secours laissée par un rechargement avant la fin de l'écriture */
  try {
    const pend = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null');
    if (pend && pend.id && Array.isArray(pend.items)) {
      const db = all.find((x) => x.id === pend.id);
      if (!db || (+pend.at || 0) >= (+db.at || 0)) {
        await rawPut(pend);
        all = [pend, ...all.filter((x) => x.id !== pend.id)];
      }
    }
    localStorage.removeItem(PENDING_KEY);
  } catch (e) {
    quiet(e, 'vizsolo:pending'); // copie de secours illisible ou non réécrite
  }
  let flag = null;
  try {
    flag = localStorage.getItem(MIGRATED_KEY);
  } catch (e) {
    /* drapeau de migration non lu (voulu) */
  }
  if (!flag) {
    const solo = readSolo();
    if (solo) {
      const p = makeProject([{ id: uid('v'), name: 'Dataviz 1', width: solo.width, viz: solo.viz }]);
      await rawPut(p);
      all = [p, ...all];
    }
    try {
      localStorage.setItem(MIGRATED_KEY, '1');
    } catch (e) {
      /* drapeau de migration non gardé (voulu : stockage plein) */
    }
  }
  return all.map(migrateProject).filter(Boolean);
}
/** Compression des images (imgcompress.js) : `fn(projet)` modifie un projet tel qu'enregistré et renvoie true s'il a changé ; seuls
    les projets changés sont réécrits (date `at` gardée). Jamais pendant qu'un projet est ouvert (sa copie en mémoire l'écraserait). */
export async function rewriteVizProjects(fn) {
  if (isReadOnly() || session) return 0;
  let n = 0;
  for (const p of await rawAll())
    if (fn(p)) {
      await rawPut(p);
      n++;
    }
  return n;
}
/** Projets tels qu'enregistrés (sans migration), pour estimer la compression de leurs images */
export const rawVizProjects = () => rawAll();
/** un projet dataviz est ouvert (son éditeur ou son accueil) */
export const vizProjectOpen = () => !!session;
/** Export des réglages : les projets tels qu'enregistrés */
export async function vizProjectsExport() {
  return { schemaVersion: SCHEMA, projects: await listVizProjects() };
}
/** Import d'un export des réglages : chaque projet passe par `migrateProject` ; un identifiant déjà présent devient une copie
    (nouvel identifiant, nom suivi de « (importé) »), rien n'est écrasé. Renvoie le nombre de projets importés */
export async function importVizProjects(list) {
  if (!Array.isArray(list)) return 0;
  if (isReadOnly()) throw new Error('readonly');
  const have = new Set((await listVizProjects()).map((x) => x.id));
  let n = 0;
  for (const raw of list) {
    const p = migrateProject(raw);
    if (!p) continue;
    if (have.has(p.id)) {
      p.id = uid('p');
      p.name = `${p.name} ${t('(importé)')}`;
    }
    have.add(p.id);
    await rawPut(p);
    n++;
  }
  return n;
}
/** Supprime un projet : dans la corbeille (30 jours, accueil) si IndexedDB est là, sinon pour de bon ; renvoie true s'il est dans la corbeille */
export async function deleteVizProject(id) {
  if (blocked()) return false;
  if (idbOk)
    try {
      if (await store.moveToTrash('viz', id)) return true;
    } catch (e) {
      quiet(e, 'vizsolo:trash');
      /* corbeille indisponible : suppression définitive */
    }
  await rawDelete(id);
  return false;
}
/** Remet un projet de la corbeille parmi les projets (nouvel identifiant si le sien a été repris) ; renvoie le projet, ou null */
export async function restoreVizProject(id) {
  if (blocked()) return null;
  return store.restoreFromTrash('viz', id, (d) => ({ ...d, id: uid('p') }));
}
/** Copie d'un projet (écran d'accueil) : nouvel identifiant, nom suivi de « (copie) », date du jour → le projet copié */
export async function duplicateVizProject(id) {
  if (blocked()) return null;
  const src = (await listVizProjects()).find((x) => x.id === id);
  if (!src) return null;
  const p = { ...JSON.parse(JSON.stringify(src)), id: uid('p'), name: `${src.name} (${t('copie')})`, at: Date.now() };
  await rawPut(p);
  return p;
}

/* ---------- Couleurs du projet ---------- */
const PAL_KEYS = ['theme', 'colors', 'colorNames', 'cmyk'];
/** copie des réglages de couleur d'un document (ou d'une palette enregistrée) */
export const palOf = (d) => ({
  colors: {},
  ...JSON.parse(JSON.stringify(Object.fromEntries(PAL_KEYS.filter((k) => d && d[k] !== undefined).map((k) => [k, d[k]])))),
});
/** document de rendu du projet : celui du document actif (police, densité, texte) avec les couleurs du projet ; ni sections ni
    header partagés, pour qu'aucune opération sur les couleurs (`remapColors`) ne touche la factsheet ouverte */
const projectDoc = (real, p) => ({
  ...real,
  sections: [],
  header: { ...(real.header || {}) },
  colors: {},
  ...palOf(p.palette),
  textSet: p.textSet !== undefined ? p.textSet : real.textSet, // styles de texte du projet (accueil du projet)
  look: p.look || null, // apparence du projet (rc.look)
});

/* ---------- Création ---------- */
export function newProjectName(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '_dataviz';
}
function makeProject(items, palette = null, textSet = null) {
  return {
    id: uid('p'),
    schemaVersion: SCHEMA,
    name: newProjectName(),
    at: Date.now(),
    active: items[0].id,
    palette,
    textSet: textSetOf(textSet), // copiés du document actif à la création, puis propres au projet
    bg: 'none',
    look: lookOf(null),
    vizGrid: {},
    items,
  };
}
const defaultWidth = (ctx) => colWidth('1-1', 0, densityGaps(ctx.getDoc().density).columns);
/** nouvelle dataviz ; `grid` = grilles réglées pour tout le projet (vizgrid.js) ; `kind` 'table' = un tableau */
const newItem = (n, width, kind = 'bars', grid = {}) => {
  if (kind === 'table') return { id: uid('v'), type: 'table', name: `${t('Tableau')} ${n}`, width, table: newTable() };
  const viz = newViz(kind);
  applyGrid(viz, grid);
  return { id: uid('v'), name: `Dataviz ${n}`, width, viz };
};

/* ---------- Nom de fichier ---------- */
const stamp = () => {
  const d = new Date(),
    p = (n) => String(n).padStart(2, '0');
  return String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes());
};
const clean = (s) =>
  stripMk(String(s || ''))
    .replace(/^#+\s*/, '')
    .replace(/[\\/:*?"<>|\n]+/g, '_')
    .replace(/\s+/g, '-')
    .trim()
    .slice(0, 60);
/** Nom de fichier : nom de la dataviz (sinon son titre, sinon « dataviz ») + type + AAMMJJ_HHMM ; l'export passe `_dataviz-<type>` */
const itemStem =
  (it) =>
  (suffix = '') =>
    (clean(it.name) || clean(it.viz && it.viz.head && it.viz.head.title) || (isTableItem(it) ? 'tableau' : 'dataviz')) +
    String(suffix).replace(/^_dataviz/, '') +
    '_' +
    stamp();

/** un projet ouvert a des modifications pas encore écrites (la mise à jour automatique attend) */
export const vizUnsaved = () => !!((session && session.dirty) || writing);
/** dernière écriture d'un projet terminée (avant de rendre la main à une autre fenêtre) */
export const vizSettled = () => lastWrite;
let lastWrite = Promise.resolve();

/* ---------- Session ouverte ---------- */
let session = null; // { ctx, p, ed, timer, switching }
/* projet dont la dernière écriture IndexedDB n'est pas finie : une fermeture de page à ce moment la perdrait, `stash` le recopie */
let writing = null;
function flush() {
  if (!session || isReadOnly()) return;
  clearTimeout(session.timer);
  session.timer = 0;
  const p = session.p;
  p.at = Date.now();
  session.dirty = false;
  writing = p;
  const at = p.at;
  const w = rawPut(p).then(() => {
    if (writing !== p || p.at !== at) return; // modifié depuis : une autre écriture suit
    writing = null;
    try {
      localStorage.removeItem(PENDING_KEY);
    } catch (e) {
      /* copie de secours non retirée (voulu : stockage bloqué) */
    }
  });
  lastWrite = w.catch(() => {}); // échec déjà signalé par rawPut
  return w;
}
const touch = (now = false) => {
  if (!session) return;
  session.dirty = true;
  if (now) return flush(); // couleurs : enregistrées tout de suite
  clearTimeout(session.timer);
  session.timer = setTimeout(flush, SAVE_DELAY);
};
/* Fermeture ou rechargement de la page : une écriture IndexedDB n'a pas le temps de finir, donc copie de secours synchrone dans le
   localStorage ; `listVizProjects` la reprend si elle est plus récente que la base (puis l'efface). */
const PENDING_KEY = 'factsheet-creator-dataviz-pending';
const stash = () => {
  if (isReadOnly()) return;
  const p = session && session.dirty ? session.p : writing;
  if (!p) return;
  try {
    p.at = Date.now();
    localStorage.setItem(PENDING_KEY, JSON.stringify(p));
  } catch (e) {
    /* copie de secours non écrite (voulu : stockage plein) */
  }
};
window.addEventListener('pagehide', stash);
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && stash());

/** Ouvre un projet (`id`), ou un nouveau projet (sans `id`) ; `item` = dataviz à afficher (sinon la dernière ouverte) */
export async function openVizProject(ctx, id = null, { item } = {}) {
  if (document.querySelector('.ve') || blocked()) return; // lecture seule : un projet ouvert s'enregistre à chaque modification
  let p = null;
  if (id) p = (await listVizProjects()).find((x) => x.id === id) || null;
  let fresh = false;
  if (!p) {
    /* nouveau projet : on choisit d'abord le type de la 1re dataviz (Annuler = pas de projet) */
    const kind = await pickVizType({ doc: ctx.getDoc(), table: true });
    if (!kind || document.querySelector('.ve')) return;
    const grid = gridOf(ctx.getDoc().vizGrid); // grilles de la factsheet ouverte, comme ses couleurs et ses textes
    p = makeProject([newItem(1, defaultWidth(ctx), kind, grid)], palOf(ctx.getDoc()), ctx.getDoc().textSet);
    p.vizGrid = grid;
    await rawPut(p);
    requestPersist(); // premier enregistrement : le navigateur ne doit plus effacer les projets de lui-même
    fresh = true;
  }
  if (!p.palette) p.palette = palOf(ctx.getDoc()); // projet d'avant les couleurs enregistrées : il garde celles d'aujourd'hui
  /* contexte de l'éditeur : le document du projet ; une modification des couleurs est enregistrée dans le projet */
  const pdoc = projectDoc(ctx.getDoc(), p);
  const savePal = () => {
    p.palette = palOf(pdoc);
    touch(true);
  };
  const vctx = { ...ctx, getDoc: () => pdoc, changed: savePal, restructure: savePal };
  session = { ctx, vctx, p, ed: null, timer: 0, switching: false };
  openItem(item || p.active, fresh ? 'data' : null);
}
/** Reprend le projet le plus récent (nouveau projet s'il n'y en a pas) */
export async function openLastVizProject(ctx) {
  const all = await listVizProjects();
  return openVizProject(ctx, all[0] ? all[0].id : null);
}

const kindOf = (it) => (isTableItem(it) ? 'table' : it.viz.kind);
/* fermeture de l'éditeur ouvert (dataviz ou tableau) : tout est déjà enregistré */
function onEditorClose() {
  home = null;
  if (session && session.switching) return;
  const { ctx } = session || {};
  flush();
  session = null;
  if (ctx && ctx.workspace && ctx.workspace.empty() && ctx.home) ctx.home.show(); // aucun document ouvert : retour à l'accueil
}
function openItem(itemId, startTab = null) {
  const { ctx, vctx, p } = session;
  const it = p.items.find((x) => x.id === itemId) || p.items[0];
  p.active = it.id;
  if (!it.width) it.width = defaultWidth(ctx);
  touch();
  if (isTableItem(it)) {
    const col = { type: 'table', table: it.table };
    session.ed = openTableEditor({
      col,
      bg: p.bg || 'none',
      width: it.width,
      ctx: vctx,
      fileStem: (x) => itemStem(it)(x),
      solo: {
        save: (tb, w) => {
          it.table = tb;
          if (w) it.width = w;
          touch();
        },
        side: () => sidebar(it),
        onClose: onEditorClose,
      },
    });
    return;
  }
  const col = { type: 'viz', viz: it.viz };
  session.ed = openVizEditor({
    col,
    bg: p.bg || 'none',
    width: it.width,
    ctx: vctx,
    fileStem: (x) => itemStem(it)(x),
    startTab,
    solo: {
      save: (viz, w) => {
        it.viz = viz;
        it.width = w;
        touch();
      },
      side: () => sidebar(it),
      onClose: onEditorClose,
    },
  });
}
/** passe à une autre dataviz du projet : l'éditeur se referme (tout est déjà enregistré) et se rouvre sur elle */
function switchTo(itemId, startTab = null) {
  if (!session || !session.ed) return;
  session.switching = true;
  session.ed.close(true);
  session.switching = false;
  openItem(itemId, startTab);
}

/* ---------- Colonne de gauche : nom du projet et ses dataviz ---------- */
function sidebar(cur) {
  const { p } = session;
  const nameIn = h('input', {
    type: 'text',
    class: 'vp-name',
    value: p.name,
    'aria-label': t('Nom du projet'),
    title: t('Nom du projet'),
    oninput: (e) => {
      p.name = e.target.value;
      touch();
    },
  });
  const typeIco = (it) => ico(itemIcon(it));
  const row = (it) => {
    if (it !== cur)
      return h(
        'li',
        {},
        h(
          'button',
          { type: 'button', class: 'vp-item', title: t('Ouvrir cette dataviz'), onclick: () => switchTo(it.id) },
          typeIco(it),
          h('span', { class: 'no-i18n', textContent: it.name }),
        ),
      );
    return h(
      'li',
      { class: 'on' },
      h(
        'div',
        { class: 'vp-item vp-cur' },
        typeIco(it),
        h('input', {
          type: 'text',
          value: it.name,
          'aria-label': t('Nom de la dataviz'),
          title: t('Nom de la dataviz (nom du fichier exporté)'),
          oninput: (e) => {
            it.name = e.target.value;
            touch();
          },
          onchange: (e) => {
            if (!e.target.value.trim()) {
              it.name = `${isTableItem(it) ? t('Tableau') : 'Dataviz'} ${p.items.indexOf(it) + 1}`;
              e.target.value = it.name;
              touch();
            }
          },
        }),
      ),
      h(
        'div',
        { class: 'vp-acts' },
        h(
          'button',
          {
            type: 'button',
            class: 'mini',
            title: t('Dupliquer la dataviz'),
            'aria-label': t('Dupliquer la dataviz'),
            onclick: () => {
              const copy = { ...JSON.parse(JSON.stringify(it)), id: uid('v'), name: `${it.name} (${t('copie')})` };
              p.items.splice(p.items.indexOf(it) + 1, 0, copy);
              touch();
              switchTo(copy.id);
            },
          },
          ico('copy'),
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'mini danger',
            title: t('Supprimer la dataviz'),
            'aria-label': t('Supprimer la dataviz'),
            disabled: p.items.length < 2,
            onclick: async () => {
              if (p.items.length < 2) return;
              if (!(await confirmBox(t('Supprimer la dataviz « {} » ?').replace('{}', it.name), { ok: t('Supprimer'), danger: true })))
                return;
              const i = p.items.indexOf(it);
              p.items.splice(i, 1);
              touch();
              switchTo(p.items[Math.max(0, i - 1)].id);
            },
          },
          ico('trash'),
        ),
      ),
    );
  };
  return h(
    'div',
    { class: 'vp-side' },
    h('div', { class: 'vp-head' }, h('span', { class: 'hint', textContent: t('Projet dataviz') }), nameIn),
    h(
      'button',
      { type: 'button', class: 'pp-btn vp-home-btn', 'aria-pressed': home ? 'true' : 'false', onclick: () => openHome(cur) },
      ico('home'),
      h('span', { textContent: t('Accueil du projet') }),
    ),
    h('ul', { class: 'vp-list', 'aria-label': t('Dataviz du projet') }, ...p.items.map(row)),
    h(
      'button',
      {
        type: 'button',
        class: 'pp-btn',
        onclick: async () => {
          const kind = await pickVizType({ doc: session.vctx.getDoc(), current: kindOf(cur), table: true }); // couleurs du projet
          if (!kind || !session) return;
          const it = newItem(p.items.length + 1, newWidth(p, cur), kind, p.vizGrid || {});
          p.items.push(it);
          touch();
          switchTo(it.id, 'data');
        },
      },
      ico('plus'),
      h('span', { textContent: t('Nouvelle dataviz ou tableau') }),
    ),
  );
}

/* ---------- Accueil du projet (vizhome.js) : catégories, réglages communs, aperçu en direct ---------- */
let home = null;
/** largeur d'une nouvelle dataviz : celle choisie dans l'accueil du projet (Export), sinon celle de la dataviz ouverte */
const newWidth = (p, cur) => lookOf(p.look).exp.width || cur.width;
function refreshSide(cur) {
  const aside = document.querySelector('.ve-side');
  if (aside && session) aside.replaceChildren(sidebar(cur));
}
function openHome(cur) {
  if (!session || document.querySelector('.vp-home')) return;
  const { p, vctx, ctx } = session,
    body = document.querySelector('.ve-body'),
    veRoot = document.querySelector('.ve');
  if (!body || !veRoot) return;
  const open = (id, startTab = null) => {
    if (home) home.close(false);
    switchTo(id, startTab);
  };
  home = openProjectHome({
    p,
    pdoc: vctx.getDoc(),
    cur,
    body,
    veRoot,
    palOf,
    touch: () => touch(),
    open,
    onClose: (reopen) => {
      home = null;
      if (reopen && session) switchTo(cur.id); // la dataviz se redessine avec les réglages du projet
    },
    refreshSide: () => refreshSide(cur),
    duplicate: (it) => {
      const copy = { ...JSON.parse(JSON.stringify(it)), id: uid('v'), name: `${it.name} (${t('copie')})` };
      p.items.splice(p.items.indexOf(it) + 1, 0, copy);
      touch();
      refreshSide(cur);
      return copy;
    },
    remove: (it) => {
      p.items.splice(p.items.indexOf(it), 1);
      if (it === cur) cur = p.items[0]; // la dataviz ouverte a disparu : on reviendra sur la première
      touch();
      refreshSide(cur);
    },
    add: async () => {
      const kind = await pickVizType({ doc: vctx.getDoc(), current: kindOf(cur), table: true });
      if (!kind || !session) return;
      const it = newItem(p.items.length + 1, newWidth(p, cur), kind, p.vizGrid || {});
      p.items.push(it);
      touch();
      open(it.id, 'data');
    },
    others: async () => (await listVizProjects()).filter((x) => x.id !== p.id),
    factsheet: () => ctx.getDoc(),
  });
  refreshSide(cur); // bouton « Accueil du projet » marqué ouvert
}
