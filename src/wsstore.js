/* Stockage de l'espace de travail du Factsheet creator (onglets, brouillons, fichiers récents) dans IndexedDB.
   Le localStorage plafonne à ~5 Mo : des images en data URL le remplissent vite ; IndexedDB n'a pas cette limite.

   Base `factsheet-creator` (version 2 ; la 2 ajoute `vizprojects`) :
   - `tabs`    (clé `id`)     : { id, schemaVersion, doc, dirty, sel, view: { zoom, spacing }, collapsed: [], savedAt }
   - `meta`    (clé externe)  : 'workspace' → { schemaVersion, order: [id], active, legacySig }
   - `recents` (clé `fileId`) : { fileId, name, at, saved, doc } — factsheets gardées dans ce navigateur (jamais évincées), comprises
     dans l'export des réglages (`factsheet-creator-sheets`) et réimportées en copie si leur `fileId` existe déjà.
   - `vizprojects` (clé `id`) : projets dataviz { id, schemaVersion, name, at, active, items: [{ id, name, width, viz }] }
     (src/vizprojects.js), enregistrés à chaque modification, compris dans l'export des réglages.
   - corbeille, dans `meta` sous les clés `trash:<kind>:<id>` (pas de nouveau magasin : changer la version de la base casserait
     les autres apps de la même origine qui l'ouvrent en version 2) : { schemaVersion, kind: 'sheet' | 'viz', id, name, deletedAt,
     data } — `data` = l'enregistrement retiré de `recents` ou de `vizprojects`, tel quel. Gardée `TRASH_DAYS` jours, hors export des réglages.

   La clé `factsheet-creator-v1` du localStorage reste le miroir du document de l'onglet actif (Atelier, ancienne version de l'app,
   repli sans IndexedDB). `legacySig` est l'empreinte du dernier miroir écrit : si la clé a changé hors de l'éditeur,
   l'onglet actif l'adopte au lancement. Toute lecture d'un document passe par `migrate` (appelant).

   Fenêtre en lecture seule (une autre fenêtre de l'app écrit, src/writer.js) : toute écriture est refusée ici (`writable`), le
   miroir n'est ni écrit ni retiré. L'interface bloque les gestes avant : une erreur `readonly` dans le journal signale un oubli. */
import { quiet } from '../js/errlog.js';
import { isReadOnly } from './writer.js';

export const DB_NAME = 'factsheet-creator';
export const LEGACY_KEY = 'factsheet-creator-v1';
export const WS_SCHEMA = 1;
export const MAX_RECENTS = 10;
/** format de `factsheet-creator-sheets` dans l'export des réglages : { schemaVersion, sheets: [{ fileId, name, at, saved, doc }] } */
export const SHEETS_SCHEMA = 1;
const DB_VERSION = 2;

/** Empreinte rapide d'une chaîne (longueur + FNV-1a 32 bits) : sert à savoir si le miroir a changé hors de l'éditeur */
export function sig(s) {
  if (typeof s !== 'string') return null;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return s.length.toString(36) + '.' + (h >>> 0).toString(36);
}

/** refuse d'écrire dans une fenêtre en lecture seule */
function writable() {
  if (isReadOnly()) throw Object.assign(new Error('readonly'), { readOnly: true });
}

const req = (r) =>
  new Promise((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
const done = (tx) =>
  new Promise((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error || new Error('abort'));
  });

let dbp = null;
/** Ouvre la base ; rejette si IndexedDB est indisponible (navigation privée ancienne, stockage bloqué) */
export function openDb() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    let r;
    try {
      r = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (e) {
      rej(e);
      return;
    }
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('tabs')) db.createObjectStore('tabs', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      if (!db.objectStoreNames.contains('recents')) db.createObjectStore('recents', { keyPath: 'fileId' });
      if (!db.objectStoreNames.contains('vizprojects')) db.createObjectStore('vizprojects', { keyPath: 'id' });
    };
    let late = 0;
    r.onsuccess = () => {
      clearTimeout(late);
      const db = r.result;
      db.onversionchange = () => db.close(); // une version plus récente de l'app s'ouvre dans un autre onglet : on lui laisse la place
      res(db);
    };
    r.onerror = () => rej(r.error);
    /* passage à une nouvelle version alors qu'un autre onglet (ancienne version de l'app) tient la base : on attend qu'il se
       recharge (mise à jour automatique) ou se ferme, 4 s au plus, avant de passer en mode sans IndexedDB */
    r.onblocked = () => {
      late = setTimeout(() => rej(new Error('blocked')), 4000);
    };
  });
  dbp.catch((e) => {
    quiet(e, 'indexeddb:open');
    dbp = null;
  });
  return dbp;
}

/** Tout l'espace de travail : { meta, tabs } (tabs dans l'ordre de `meta.order`, les orphelins à la fin) */
export async function readWorkspace() {
  const db = await openDb();
  const tx = db.transaction(['meta', 'tabs'], 'readonly');
  const [meta, tabs] = await Promise.all([req(tx.objectStore('meta').get('workspace')), req(tx.objectStore('tabs').getAll())]);
  const order = (meta && Array.isArray(meta.order) && meta.order) || [];
  tabs.sort((a, b) => {
    const i = order.indexOf(a.id),
      j = order.indexOf(b.id);
    return (i < 0 ? 1e9 : i) - (j < 0 ? 1e9 : j);
  });
  return { meta: meta || null, tabs };
}

/** Écrit des onglets, en retire d'autres et met à jour `meta`, en une transaction */
export async function writeWorkspace({ put = [], remove = [], meta }) {
  writable();
  const db = await openDb();
  const tx = db.transaction(['meta', 'tabs'], 'readwrite');
  const ts = tx.objectStore('tabs');
  put.forEach((r) => ts.put(r));
  remove.forEach((id) => ts.delete(id));
  if (meta) tx.objectStore('meta').put(meta, 'workspace');
  await done(tx);
}

/* ---------- Factsheets gardées dans ce navigateur (copies locales, dans l'export des réglages) ---------- */
export async function readRecents() {
  const db = await openDb();
  const all = await req(db.transaction('recents').objectStore('recents').getAll());
  return all.sort((a, b) => b.at - a.at);
}
/** Ajoute ou met à jour une factsheet gardée dans ce navigateur (copie locale) ; aucune n'est évincée : elles ne disparaissent
    que supprimées à la main sur l'accueil. `saved` (ancien drapeau « Enregistrés ») est gardé tel quel. Renvoie la liste à jour, la plus récente d'abord. */
export async function pushRecent(entry) {
  writable();
  const db = await openDb();
  const tx = db.transaction('recents', 'readwrite'),
    st = tx.objectStore('recents');
  const prev = await req(st.get(entry.fileId));
  if (prev && prev.saved && entry.saved == null) entry.saved = true;
  st.put(entry);
  const all = (await req(st.getAll())).sort((a, b) => b.at - a.at);
  await done(tx);
  return all;
}
/** Supprime une copie locale (fichier récent ou enregistré dans le navigateur) */
export async function deleteRecent(fileId) {
  writable();
  const db = await openDb();
  const tx = db.transaction('recents', 'readwrite');
  tx.objectStore('recents').delete(fileId);
  await done(tx);
}
export async function readRecent(fileId) {
  const db = await openDb();
  return req(db.transaction('recents').objectStore('recents').get(fileId));
}
export async function clearRecents() {
  writable();
  const db = await openDb();
  const tx = db.transaction('recents', 'readwrite');
  tx.objectStore('recents').clear();
  await done(tx);
}

/* ---------- Projets dataviz (src/vizprojects.js) ---------- */
export async function readVizProjects() {
  const db = await openDb();
  const all = await req(db.transaction('vizprojects').objectStore('vizprojects').getAll());
  return all.sort((a, b) => (b.at || 0) - (a.at || 0));
}
export async function putVizProject(p) {
  writable();
  const db = await openDb();
  const tx = db.transaction('vizprojects', 'readwrite');
  tx.objectStore('vizprojects').put(p);
  await done(tx);
}
export async function deleteVizProject(id) {
  writable();
  const db = await openDb();
  const tx = db.transaction('vizprojects', 'readwrite');
  tx.objectStore('vizprojects').delete(id);
  await done(tx);
}

/* ---------- Corbeille : factsheets gardées et projets dataviz supprimés, gardés TRASH_DAYS jours ---------- */
export const TRASH_DAYS = 30;
const TRASH = 'trash:';
const TRASH_STORE = { sheet: 'recents', viz: 'vizprojects' };
const trashKey = (kind, id) => TRASH + kind + ':' + id;
const trashRange = () => IDBKeyRange.bound(TRASH, TRASH + '\uffff');
/** Met dans la corbeille une factsheet gardée (`sheet`, clé `fileId`) ou un projet dataviz (`viz`), en une transaction ; false si absent */
export async function moveToTrash(kind, id) {
  writable();
  const name = TRASH_STORE[kind],
    db = await openDb();
  const tx = db.transaction([name, 'meta'], 'readwrite'),
    st = tx.objectStore(name);
  const data = await req(st.get(id));
  if (data) {
    tx.objectStore('meta').put({ schemaVersion: 1, kind, id, name: data.name || '', deletedAt: Date.now(), data }, trashKey(kind, id));
    st.delete(id);
  }
  await done(tx);
  return !!data;
}
/** Contenu de la corbeille, le dernier supprimé d'abord */
export async function readTrash() {
  const db = await openDb();
  const all = await req(db.transaction('meta').objectStore('meta').getAll(trashRange()));
  return all.filter((e) => e && TRASH_STORE[e.kind] && e.data).sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
}
/** Remet un élément à sa place ; si un autre a repris son identifiant entre-temps (fichier rouvert), `renew(data)` en fait une copie
    à part. Renvoie l'enregistrement remis, ou null */
export async function restoreFromTrash(kind, id, renew) {
  writable();
  const name = TRASH_STORE[kind],
    db = await openDb();
  const tx = db.transaction([name, 'meta'], 'readwrite'),
    st = tx.objectStore(name),
    meta = tx.objectStore('meta');
  const e = await req(meta.get(trashKey(kind, id)));
  if (!e || !e.data) return null;
  let data = e.data;
  if (await req(st.get(id))) data = renew(data);
  st.put(data);
  meta.delete(trashKey(kind, id));
  await done(tx);
  return data;
}
/** Supprime définitivement un élément de la corbeille */
export async function deleteFromTrash(kind, id) {
  writable();
  const db = await openDb();
  const tx = db.transaction('meta', 'readwrite');
  tx.objectStore('meta').delete(trashKey(kind, id));
  await done(tx);
}
/** Vide la corbeille, ou seulement ce qui y est depuis plus de `days` jours ; renvoie le nombre d'éléments supprimés */
export async function purgeTrash(days = null) {
  writable();
  const db = await openDb();
  const tx = db.transaction('meta', 'readwrite'),
    meta = tx.objectStore('meta');
  const limit = days == null ? Infinity : Date.now() - days * 864e5;
  const keys = await req(meta.getAllKeys(trashRange())),
    vals = await req(meta.getAll(trashRange()));
  let n = 0;
  keys.forEach((k, i) => {
    if (days == null || !vals[i] || !(vals[i].deletedAt >= limit)) {
      meta.delete(k);
      n++;
    }
  });
  await done(tx);
  return n;
}

/* ---------- Miroir localStorage du document actif ---------- */
/** Écrit le miroir ; en cas d'échec (stockage plein) le retire pour qu'il ne reste jamais une copie périmée. Renvoie { ok, sig } */
export function writeMirror(doc) {
  if (isReadOnly()) return { ok: true, sig: null }; // lecture seule : le miroir appartient à la fenêtre qui écrit
  try {
    const s = JSON.stringify(doc);
    localStorage.setItem(LEGACY_KEY, s);
    return { ok: true, sig: sig(s) };
  } catch (e) {
    try {
      localStorage.removeItem(LEGACY_KEY);
    } catch (e2) {
      /* stockage plein (voulu) : rien de plus à faire */
    }
    return { ok: false, sig: null };
  }
}
/** Texte brut du miroir (null s'il n'existe pas) */
export function readMirrorText() {
  try {
    return localStorage.getItem(LEGACY_KEY);
  } catch (e) {
    return null;
  }
}

/* ---------- Accès au document de l'onglet actif (Atelier) ---------- */
/** Document (brut, non migré) de l'onglet actif, ou du miroir si IndexedDB est indisponible ou vide */
export async function readActiveDoc() {
  try {
    const { meta, tabs } = await readWorkspace();
    const tab = tabs.find((x) => meta && x.id === meta.active) || tabs[0];
    /* le miroir a changé hors de l'éditeur : c'est lui que l'éditeur adoptera au prochain lancement */
    const mirror = readMirrorText();
    if (mirror && meta && sig(mirror) !== meta.legacySig) return JSON.parse(mirror);
    if (tab) return tab.doc;
  } catch (e) {
    quiet(e, 'wsstore:readActiveDoc');
  }
  try {
    return JSON.parse(readMirrorText());
  } catch (e) {
    return null;
  }
}
/** Remplace le document de l'onglet actif (Atelier : images publiées) ; écrit aussi le miroir */
export async function writeActiveDoc(doc) {
  const m = writeMirror(doc);
  try {
    const { meta, tabs } = await readWorkspace();
    const tab = tabs.find((x) => meta && x.id === meta.active) || tabs[0];
    if (!tab) return;
    tab.doc = doc;
    tab.dirty = true;
    tab.savedAt = Date.now();
    await writeWorkspace({ put: [tab], meta: { ...meta, legacySig: m.sig } });
  } catch (e) {
    if (!m.ok) throw e;
  }
}
/** Ouvre un document dans un nouvel onglet actif (Atelier : « Ouvrir dans l'éditeur ») ; repli : remplace le miroir */
export async function openInNewTab(doc, id) {
  try {
    const { meta, tabs } = await readWorkspace();
    if (!meta) throw new Error('vide'); // pas encore d'espace de travail : le miroir sera migré en premier onglet
    const rec = {
      id,
      schemaVersion: WS_SCHEMA,
      doc,
      dirty: false,
      sel: null,
      view: { zoom: 'fit', spacing: false },
      collapsed: [],
      savedAt: Date.now(),
    };
    const m = writeMirror(doc);
    await writeWorkspace({ put: [rec], meta: { ...meta, order: [...tabs.map((x) => x.id), id], active: id, legacySig: m.sig } });
  } catch (e) {
    const m = writeMirror(doc);
    if (!m.ok) throw e;
  }
}
