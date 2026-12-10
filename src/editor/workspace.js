import { quiet } from '../../js/errlog.js';
import { migrate, blankDoc, newDefaultDoc, storage, uid } from '../state.js';
import { t } from '../i18n.js';
import { confirmBox, alertBox } from '../dialogs.js';
import * as store from '../wsstore.js';
import { newHistState } from './history.js';
import { requestPersist } from '../persist.js';
import { isReadOnly, blocked } from '../writer.js';

/* ---------- Espace de travail : plusieurs documents ouverts, un par onglet ----------
   Un onglet = { id, doc, sel, collapsed, hist, view: { zoom, spacing, sx, sy }, cleanSnap, dirtyInit }.
   - `doc` : le document (toujours passé par `migrate` à la lecture) ; `sel` : chemin sélectionné ; `collapsed` : cartes repliées
     de la structure ; `hist` : historique propre à l'onglet (editor/history.js) ; `view` : zoom, filigrane « Marges et espaces »
     et défilement de l'aperçu.
   - « Modifié depuis le dernier export (.json) » : l'instantané courant de l'historique diffère de `cleanSnap`, celui du dernier
     export ou de l'ouverture (annuler jusqu'à l'état exporté efface donc l'indicateur). `dirtyInit` : état relu au lancement.
   Tous les onglets fermés : un onglet fantôme (`ghost`, document vierge) reste actif pour que `ctx.getDoc()` réponde toujours ;
   il n'est ni affiché, ni enregistré, ni exporté, et l'accueil reste ouvert par-dessus (`ws.empty()`). Ouvrir ou créer un document le retire.
   Les modules de l'éditeur ne gardent aucune référence au document : ils lisent `ctx.getDoc()` / `ctx.tab()` à chaque appel.
   Brouillons : chaque modification écrit le document dans IndexedDB (src/wsstore.js, anti-rebond `SAVE_DELAY`) et le miroir
   `factsheet-creator-v1` (document actif). Sans IndexedDB : onglets en mémoire, seul le document actif est gardé (miroir).
   Fenêtre en lecture seule (une autre fenêtre écrit, src/writer.js) : rien n'est écrit (ni brouillon, ni miroir, ni copie locale) ;
   on peut passer d'un onglet à l'autre, mais ni en ouvrir, ni en fermer, ni enregistrer. */

const SAVE_DELAY = 300;

const viewOf = (v) => ({
  zoom: (v && typeof v.zoom === 'string' && v.zoom) || 'fit',
  spacing: !!(v && v.spacing),
  sx: 0,
  sy: 0,
  restoreScroll: false,
});
const parseDoc = (text) => {
  try {
    const j = JSON.parse(text);
    if (j && Array.isArray(j.sections) && j.header) return j;
  } catch (e) {
    /* texte qui n'est pas un document (voulu : pas dans le journal) */
  }
  return null;
};

/** Lit l'espace de travail enregistré (ou le crée depuis l'ancienne clé `factsheet-creator-v1`). Ne lève jamais d'erreur. */
export async function loadWorkspace() {
  const mirrorText = store.readMirrorText();
  try {
    const { meta, tabs } = await store.readWorkspace();
    /* tous les onglets fermés à la dernière session : aucun document ouvert, l'accueil s'affiche */
    if (meta && !tabs.length && Array.isArray(meta.order) && !meta.order.length)
      return { persistent: true, records: [], active: null, views: {}, write: [] };
    if (meta && tabs.length) {
      const active = tabs.find((x) => x.id === meta.active) || tabs[0];
      /* le miroir a changé hors de l'éditeur (Atelier, ancienne version de l'app, session sans IndexedDB) : l'onglet actif l'adopte */
      if (mirrorText && store.sig(mirrorText) !== meta.legacySig && JSON.stringify(active.doc) !== mirrorText) {
        const m = parseDoc(mirrorText);
        if (m) {
          active.doc = m;
          active.dirty = true;
          return { persistent: true, records: tabs, active: active.id, views: meta.views || {}, write: [active.id] };
        }
      }
      return { persistent: true, records: tabs, active: active.id, views: meta.views || {}, write: [] };
    }
    /* première ouverture avec les onglets : l'ancien document devient le premier onglet (la clé reste en place) ;
       sans ancien document, aucun onglet : l'accueil vide montre ses cartes de départ (pas de factsheet d'exemple) */
    const legacy = parseDoc(mirrorText);
    if (!legacy) return { persistent: true, records: [], active: null, views: {}, write: [] };
    const id = uid('t');
    return {
      persistent: true,
      records: [{ id, doc: legacy, dirty: false }],
      active: id,
      views: {},
      write: [id],
    };
  } catch (e) {
    quiet(e, 'workspace:indexeddb');
    /* IndexedDB indisponible : comportement d'avant (un document, dans le localStorage) ; sans document, l'accueil vide */
    const legacy = parseDoc(mirrorText);
    if (!legacy) return { persistent: false, records: [], active: null, views: {}, write: [] };
    const id = uid('t');
    return {
      persistent: false,
      records: [{ id, doc: legacy, dirty: false }],
      active: id,
      views: {},
      write: [],
    };
  }
}

/** `init` : résultat de `loadWorkspace`. `onSwitch()` redessine l'éditeur pour l'onglet actif ; `onStatus()` met à jour la barre d'onglets. */
export function createWorkspace(ctx, init, { onSwitch, onStatus, onEmpty }) {
  const tabs = [];
  let activeId = null,
    legacySig = null,
    timer = 0,
    writing = 0, // écritures IndexedDB en cours
    lastError = false,
    recents = [],
    recentsOk = init.persistent;
  const pending = new Set(); // onglets dont le document est à réécrire

  const makeTab = (id, doc, { dirty = false, view, sel = null, collapsed = [] } = {}) => {
    if (!doc.fileId) doc.fileId = uid('f');
    return {
      id,
      doc,
      sel,
      collapsed: new Set(collapsed),
      hist: newHistState(),
      view: viewOf(view),
      cleanSnap: undefined,
      dirtyInit: dirty,
    };
  };
  const makeGhost = () => Object.assign(makeTab(uid('t'), blankDoc()), { ghost: true });
  const real = () => tabs.filter((x) => !x.ghost);
  for (const r of init.records) {
    let doc;
    try {
      doc = migrate(r.doc);
    } catch (e) {
      quiet(e, 'workspace:tab');
      continue; // onglet illisible : ignoré (son enregistrement reste dans la base)
    }
    const v = init.views[r.id] || {};
    tabs.push(makeTab(r.id, doc, { dirty: !!r.dirty, view: v, sel: v.sel || null, collapsed: v.collapsed || [] }));
  }
  if (!tabs.length) tabs.push(init.records.length ? makeTab(uid('t'), newDefaultDoc()) : makeGhost());
  activeId = (tabs.find((x) => x.id === init.active) || tabs[0]).id;

  const get = (id) => tabs.find((x) => x.id === id) || null;
  const active = () => get(activeId);
  const nameOf = (tab) => String((tab && tab.doc.name) || '').trim() || t('Sans titre');

  function isDirty(tab) {
    if (tab.cleanSnap === undefined) {
      if (!tab.hist.stack.length) return tab.dirtyInit;
      tab.cleanSnap = tab.dirtyInit ? null : tab.hist.stack[0];
    }
    return tab.hist.stack[tab.hist.i] !== tab.cleanSnap;
  }

  /* ----- enregistrement ----- */
  const metaRecord = () => ({
    schemaVersion: store.WS_SCHEMA,
    order: real().map((x) => x.id),
    active: active() && active().ghost ? null : activeId,
    legacySig,
    views: Object.fromEntries(
      real().map((x) => [x.id, { sel: x.sel, zoom: x.view.zoom, spacing: x.view.spacing, collapsed: [...x.collapsed] }]),
    ),
  });
  const tabRecord = (tab) => ({
    id: tab.id,
    schemaVersion: store.WS_SCHEMA,
    doc: tab.doc,
    dirty: isDirty(tab),
    savedAt: Date.now(),
  });
  function setOk(ok) {
    const was = storage.ok;
    storage.ok = ok;
    lastError = !ok;
    if (was !== ok) ctx.schedule(); // l'avertissement « stockage plein » est dans l'aperçu
    onStatus();
  }
  async function flush(removed = []) {
    clearTimeout(timer);
    timer = 0;
    if (!init.persistent || isReadOnly()) return;
    const put = [...pending]
      .map(get)
      .filter((x) => x && !x.ghost)
      .map(tabRecord);
    pending.clear();
    writing++;
    try {
      await store.writeWorkspace({ put, remove: removed, meta: metaRecord() });
      setOk(true);
    } catch (e) {
      quiet(e, 'workspace:write');
      put.forEach((r) => pending.add(r.id)); // on réessaiera à la prochaine modification
      setOk(false);
    } finally {
      writing--;
    }
  }
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(flush, SAVE_DELAY);
  };
  /* miroir du document actif : écrit tout de suite (comme avant les onglets) */
  function mirror() {
    if (active().ghost || isReadOnly()) return; // aucun document ouvert : le miroir garde le dernier ; lecture seule : pas le nôtre
    const m = store.writeMirror(active().doc);
    legacySig = m.sig;
    if (!init.persistent) setOk(m.ok);
  }

  function switchTo(id) {
    const tab = get(id);
    if (!tab || id === activeId) return false;
    const cur = active();
    if (cur) {
      cur.view.sx = ctx.stage.scrollLeft;
      cur.view.sy = ctx.stage.scrollTop;
    }
    ctx.preview(null);
    activeId = id;
    tab.view.restoreScroll = true;
    mirror();
    later();
    onSwitch();
    return true;
  }

  const ws = {
    persistent: init.persistent,
    /** onglets affichés (sans l'onglet fantôme) */
    get tabs() {
      return real();
    },
    /** aucun document ouvert (tous les onglets fermés) */
    empty: () => !!active().ghost,
    get,
    active,
    nameOf,
    isDirty,
    flush,
    /** des modifications ne sont pas encore écrites (anti-rebond, écriture en cours) : la mise à jour automatique attend */
    unsaved: () => !isReadOnly() && init.persistent && (!!timer || pending.size > 0 || writing > 0),
    /** l'onglet actif a changé de document : miroir + brouillon (anti-rebond) */
    touch(tab = active()) {
      if (isReadOnly()) return onStatus();
      if (tab === active()) mirror();
      pending.add(tab.id);
      later();
      onStatus();
    },
    /** zoom, sélection, filigrane, cartes repliées : enregistrés avec la liste des onglets (sans réécrire les documents) */
    viewChanged: later,
    /** un pas d'historique vient d'être enregistré ou rejoué */
    historyChanged() {
      const tab = active();
      if (tab.cleanSnap === undefined && tab.hist.stack.length === 1) tab.cleanSnap = tab.dirtyInit ? null : tab.hist.stack[0];
      onStatus();
    },
    /** export .json de l'onglet actif : l'indicateur « modifié » repart de zéro, la copie locale des fichiers récents est mise à jour */
    markExported() {
      const tab = active();
      tab.cleanSnap = tab.hist.stack[tab.hist.i] ?? null;
      tab.dirtyInit = false;
      pending.add(tab.id);
      flush();
      ws.remember(tab.doc);
    },
    /** une modification est-elle en cours (geste, fenêtre, éditeur de dataviz) ? On ne change pas d'onglet à ce moment-là */
    busy: () =>
      !!document.querySelector('dialog[open], .ve, .v3d, .ce') || document.body.classList.contains('dragging') || ctx.previewing(),
    activate(id) {
      if (ws.busy()) return false;
      return switchTo(id);
    },
    /** nouvel onglet (document neuf ou ouvert) ; `clean` : pas « modifié » au départ */
    add(doc, { clean = true } = {}) {
      if (ws.busy() || blocked()) return null;
      const tab = makeTab(uid('t'), doc, { dirty: !clean });
      const prev = active(),
        i = tabs.indexOf(prev);
      tabs.splice(i + 1, 0, tab);
      pending.add(tab.id);
      switchTo(tab.id);
      if (prev.ghost) tabs.splice(tabs.indexOf(prev), 1); // premier document après « tout fermé » : le fantôme disparaît
      return tab;
    },
    newBlank: () => ws.add(blankDoc()),
    /** ferme un onglet : une copie est gardée dans ce navigateur (« Factsheets » de l'accueil, jamais évincée) ;
        confirmation seulement si cette copie échoue et que l'onglet est modifié. Le dernier onglet fermé laisse place à l'accueil (onglet fantôme) */
    async close(id = activeId) {
      const tab = get(id);
      if (!tab || tab.ghost || ws.busy() || blocked()) return false;
      const kept = await ws.remember(tab.doc, { saved: true });
      if (
        !kept &&
        isDirty(tab) &&
        !(await confirmBox(
          `« ${nameOf(tab)} » — ${t('Impossible de garder une copie dans ce navigateur (stockage indisponible ou plein). Fermer l’onglet quand même ? Son brouillon sera supprimé.')}`,
          { ok: t('Fermer l’onglet'), danger: true },
        ))
      )
        return false;
      const i = tabs.indexOf(tab);
      if (i < 0) return false;
      const last = tabs.length === 1;
      if (last) {
        tabs.push(makeGhost());
      }
      const wasActive = id === activeId;
      tabs.splice(i, 1);
      pending.delete(id);
      if (wasActive) {
        activeId = null;
        switchTo((tabs[i] || tabs[i - 1]).id);
      }
      await flush([id]);
      onStatus();
      if (kept) ctx.note(`« ${nameOf(tab)} » — ${t('gardé dans ce navigateur (accueil › Factsheets).')}`);
      if (last && onEmpty) onEmpty(); // dernier onglet fermé : retour à l'accueil
      return true;
    },
    /** ouvre un document lu dans un fichier ou une copie locale ; un fichier déjà ouvert bascule sur son onglet */
    async openDoc(json) {
      if (ws.busy()) return;
      const doc = migrate(json);
      const same = tabs.find((x) => x.doc.fileId === doc.fileId);
      if (same) {
        const differs = JSON.stringify(same.doc) !== JSON.stringify(doc);
        switchTo(same.id);
        if (!differs) {
          ctx.note('Ce fichier est déjà ouvert : son onglet est affiché.');
          ws.remember(doc);
          return;
        }
        if (blocked()) return;
        if (
          !(await confirmBox(
            t('Ce fichier est déjà ouvert dans un onglet, avec un contenu différent. Ouvrir aussi cette version dans un nouvel onglet ?'),
            { ok: t('Ouvrir une copie') },
          ))
        )
          return;
        doc.fileId = uid('f');
      }
      ws.add(doc);
      ws.remember(doc);
    },

    /* ----- fichiers récents : copies locales (IndexedDB), hors export des réglages ----- */
    recents: () => recents,
    recentsOk: () => recentsOk,
    async loadRecents() {
      if (!init.persistent) return;
      try {
        recents = (await store.readRecents()).map(({ fileId, name, at, saved }) => ({ fileId, name, at, saved: !!saved }));
      } catch (e) {
        quiet(e, 'workspace:recents');
        recentsOk = false;
      }
    },
    /** copie locale du document (fichiers récents) ; `saved` : « Enregistrer dans le navigateur », jamais évincée de la liste */
    async remember(doc, { saved } = {}) {
      if (!recentsOk || isReadOnly()) return false;
      try {
        const entry = { fileId: doc.fileId, name: String(doc.name || '').trim(), at: Date.now(), doc: JSON.parse(JSON.stringify(doc)) };
        if (saved) {
          entry.saved = true;
          requestPersist(); // Cmd/Ctrl + S, fermeture d'onglet : stockage persistant demandé au premier enregistrement
        }
        const list = await store.pushRecent(entry);
        recents = list.map(({ fileId, name, at, saved: s }) => ({ fileId, name, at, saved: !!s }));
        return true;
      } catch (e) {
        /* stockage plein : la liste reste celle d'avant (voulu : pas dans le journal) */
        return false;
      }
    },
    /** « Enregistrer dans le navigateur » : copie gardée dans ce navigateur (sans fichier .json) ; l'indicateur « modifié » repart de zéro */
    async saveLocal() {
      if (blocked()) return false;
      const tab = active();
      if (!recentsOk || !(await ws.remember(tab.doc, { saved: true }))) {
        alertBox(t('Impossible d’enregistrer dans ce navigateur (stockage indisponible ou plein). Enregistrez un fichier (.json).'));
        return false;
      }
      tab.cleanSnap = tab.hist.stack[tab.hist.i] ?? null;
      tab.dirtyInit = false;
      pending.add(tab.id);
      flush();
      onStatus();
      ctx.note(t('Enregistré dans ce navigateur.'));
      return true;
    },
    /** met une factsheet gardée dans la corbeille (30 jours) ; true si c'est fait */
    async deleteRecent(fileId) {
      if (blocked()) return false;
      try {
        await store.moveToTrash('sheet', fileId);
        recents = recents.filter((r) => r.fileId !== fileId);
        return true;
      } catch (e) {
        quiet(e, 'workspace:trash');
        return false;
      }
    },
    /** remet une factsheet de la corbeille parmi les factsheets gardées (copie à part si son fichier a été rouvert entre-temps) */
    async restoreRecent(fileId) {
      if (blocked()) return null;
      const r = await store.restoreFromTrash('sheet', fileId, (data) => {
        const fid = uid('f');
        return { ...data, fileId: fid, doc: { ...data.doc, fileId: fid }, at: Date.now() };
      });
      await ws.loadRecents();
      return r;
    },
    async openRecent(fileId) {
      let r = null;
      try {
        r = await store.readRecent(fileId);
      } catch (e) {
        quiet(e, 'workspace:openRecent');
      }
      if (!r || !r.doc) {
        alertBox(t('Cette copie locale n’existe plus.'));
        return;
      }
      await ws.openDoc(r.doc);
    },
    async clearRecents() {
      if (blocked()) return;
      try {
        await store.clearRecents();
        recents = [];
      } catch (e) {
        quiet(e, 'workspace:clearRecents');
      }
    },

    /** état affiché dans la barre d'onglets */
    status() {
      if (isReadOnly()) return { kind: 'readonly', dirty: isDirty(active()) };
      if (!init.persistent) return { kind: storage.ok ? 'local' : 'error', dirty: isDirty(active()) };
      return { kind: lastError ? 'error' : 'saved', dirty: isDirty(active()) };
    },

    /** export des réglages : les factsheets gardées dans ce navigateur (magasin `recents`), documents compris */
    async exportSheets() {
      if (!init.persistent) return { schemaVersion: store.SHEETS_SCHEMA, sheets: [] };
      const all = await store.readRecents();
      return {
        schemaVersion: store.SHEETS_SCHEMA,
        sheets: all.map(({ fileId, name, at, saved, doc }) => ({ fileId, name, at, saved: !!saved, doc })),
      };
    },
    /** import : des documents (bruts) deviennent des factsheets gardées dans ce navigateur, chacun par `migrate` ; un fichier déjà
        présent (onglet ou copie locale) devient une copie (nouveau `fileId`, nom suivi de « (importé) »). Renvoie le nombre importé ;
        lève une erreur si ce navigateur ne peut pas garder de copie */
    async importSheets(list) {
      if (!list.length) return 0;
      if (isReadOnly()) throw new Error('readonly');
      if (!recentsOk) throw new Error('stockage');
      const have = new Set([...(await store.readRecents()).map((r) => r.fileId), ...real().map((x) => x.doc.fileId)]);
      let n = 0;
      for (const { doc: raw, at, saved } of list) {
        let doc;
        try {
          doc = migrate(JSON.parse(JSON.stringify(raw)));
        } catch (e) {
          quiet(e, 'workspace:import');
          continue; // document illisible : ignoré
        }
        if (have.has(doc.fileId)) {
          doc.fileId = uid('f');
          doc.name = `${String(doc.name || '').trim() || t('Sans titre')} ${t('(importé)')}`;
        }
        have.add(doc.fileId);
        await store.pushRecent({
          fileId: doc.fileId,
          name: String(doc.name || '').trim(),
          at: +at || Date.now(),
          saved: saved !== false,
          doc,
        });
        n++;
      }
      await ws.loadRecents();
      return n;
    },

    /** export des réglages (js/shell.js) : tous les onglets, documents compris */
    exportData() {
      return {
        schemaVersion: store.WS_SCHEMA,
        active: activeId,
        tabs: real().map((x) => ({ id: x.id, name: x.doc.name || '', dirty: isDirty(x), doc: x.doc })),
      };
    },
  };

  /* fermer la page : on n'attend pas l'anti-rebond */
  const now = () => {
    if (timer || pending.size) flush();
  };
  window.addEventListener('pagehide', now);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') now();
  });
  /* lancement : documents migrés ou adoptés écrits tout de suite ; le miroir (document actif migré) et la liste des onglets aussi */
  (init.write || []).forEach((id) => get(id) && pending.add(id));
  mirror();
  flush();
  return ws;
}
