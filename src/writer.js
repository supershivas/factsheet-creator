/* Une seule fenêtre écrit (audit R3) : quand le Factsheet creator est ouvert dans deux fenêtres (ou onglets du navigateur), elles
   partagent la même base IndexedDB et le même miroir `factsheet-creator-v1` ; sans coordination, la dernière écriture gagnait.

   - Verrou `navigator.locks` « factsheet-creator-writer » : la fenêtre qui le tient écrit ; il est demandé au lancement
     (`claimWriter`, sans attendre). Les autres passent en lecture seule (`isReadOnly()`) : wsstore.js refuse alors toute écriture,
     l'éditeur, les projets dataviz et l'accueil ne modifient rien (lecture et export PDF permis).
   - « Travailler ici » (`takeOver`) : par `BroadcastChannel`, la fenêtre lectrice demande la main ; celle qui écrit enregistre
     tout (`onYield`), passe elle-même en lecture seule, rend le verrou et répond `released` ; la lectrice se recharge (données
     fraîches) et prend le verrou au lancement. Si l'écrivaine a une modification en cours (fenêtre ouverte, éditeur, geste), elle
     répond `busy` et garde la main. Verrou libre (l'autre fenêtre est fermée) : rechargement direct.
   - Atelier (`asWriter`) : prend le verrou le temps d'une écriture ; s'il est tenu par l'éditeur, demande la main de la même façon.
   - Sans `navigator.locks` (navigateur ancien) : chaque fenêtre écrit, comme avant.
   Aucun état de document ici : seulement le rôle de la fenêtre. */
import { quiet } from '../js/errlog.js';

export const LOCK = 'factsheet-creator-writer';
const CHANNEL = 'factsheet-creator-writer';
const ANSWER_MS = 5000;

const state = { ro: false, otherGone: false };
const me = Math.random().toString(36).slice(2) + Date.now().toString(36);
let release = null, // rend le verrou (fenêtre écrivaine)
  held = null, // promesse de `navigator.locks.request` : résolue quand le verrou est rendu
  chan = null,
  onYield = null,
  notify = null;
const listeners = new Set();

const hasLocks = () => typeof navigator !== 'undefined' && !!(navigator.locks && navigator.locks.request);
/** cette fenêtre est-elle en lecture seule (une autre écrit) ? */
export const isReadOnly = () => state.ro;
/** la fenêtre écrivaine a été fermée (le verrou est sans doute libre) */
export const otherGone = () => state.otherGone;
/** appelé à chaque changement de rôle ou d'état de l'autre fenêtre ; renvoie de quoi se désabonner */
export function onRoleChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const changed = () => listeners.forEach((fn) => fn(state.ro));
/** message affiché quand un geste est refusé en lecture seule (éditeur : `ctx.note`) */
export const setBlockedNotifier = (fn) => (notify = fn);
export const BLOCKED = 'Lecture seule : Factsheet creator est ouvert dans une autre fenêtre.';
/** en lecture seule, dit pourquoi le geste est refusé et renvoie true ; sinon false */
export function blocked() {
  if (!state.ro) return false;
  if (notify) notify(BLOCKED);
  return true;
}

function channel() {
  if (chan || typeof BroadcastChannel === 'undefined') return chan;
  try {
    chan = new BroadcastChannel(CHANNEL);
  } catch (e) {
    quiet(e, 'writer:channel');
    return null;
  }
  chan.addEventListener('message', (e) => onMessage(e.data || {}));
  return chan;
}
const post = (msg) => {
  const c = channel();
  if (c) c.postMessage({ ...msg, from: me });
};

async function onMessage(m) {
  if (m.type === 'claim' && release && !state.ro) {
    /* une autre fenêtre demande la main : tout enregistrer, passer en lecture seule, rendre le verrou */
    let ok = true;
    try {
      ok = onYield ? (await onYield()) !== false : true;
    } catch (e) {
      quiet(e, 'writer:yield');
      ok = false;
    }
    if (!ok) {
      post({ type: 'busy', to: m.from });
      return;
    }
    state.ro = true;
    state.otherGone = false;
    const r = release;
    release = null;
    r();
    await held;
    post({ type: 'released', to: m.from });
    changed();
  } else if (m.type === 'bye' && state.ro) {
    state.otherGone = true;
    changed();
  } else if (m.type === 'writer' && state.ro && state.otherGone) {
    state.otherGone = false;
    changed();
  }
}

/** Lancement de l'éditeur : prend le verrou s'il est libre (sinon lecture seule). `yieldFn` : enregistre tout avant de rendre la
    main, renvoie false pour la garder (modification en cours). Renvoie true si cette fenêtre écrit. */
export async function claimWriter(yieldFn) {
  onYield = yieldFn;
  channel();
  if (!hasLocks()) return true;
  const got = await new Promise((res) => {
    held = navigator.locks
      .request(LOCK, { ifAvailable: true }, (lock) => {
        if (!lock) {
          res(false);
          return null;
        }
        res(true);
        return new Promise((r) => (release = r));
      })
      .catch((e) => {
        quiet(e, 'writer:lock');
        res(true); // verrou indisponible (contexte non sécurisé…) : on écrit, comme avant
      });
  });
  state.ro = !got;
  if (got) {
    post({ type: 'writer' });
    window.addEventListener('pagehide', () => release && post({ type: 'bye' }));
  }
  return got;
}

/** le verrou est-il tenu par une autre fenêtre ? */
async function lockHeld() {
  try {
    const q = await navigator.locks.query();
    return (q.held || []).some((l) => l.name === LOCK);
  } catch (e) {
    return true;
  }
}
/** Demande la main à la fenêtre qui écrit : 'free' (personne n'écrit), 'released' (elle a tout enregistré et rendu le verrou),
    'busy' (modification en cours chez elle) ou 'timeout' (pas de réponse) */
export async function requestHand() {
  if (!hasLocks() || !(await lockHeld())) return 'free';
  const c = channel();
  if (!c) return 'timeout';
  return new Promise((res) => {
    const done = (v) => {
      clearTimeout(timer);
      c.removeEventListener('message', on);
      res(v);
    };
    const on = (e) => {
      const m = e.data || {};
      if (m.to === me && (m.type === 'released' || m.type === 'busy')) done(m.type);
    };
    const timer = setTimeout(() => done('timeout'), ANSWER_MS);
    c.addEventListener('message', on);
    post({ type: 'claim' });
  });
}

/** « Travailler ici » (fenêtre en lecture seule) : 'reload' quand la main est prise (la page doit se recharger pour relire les
    données), sinon 'busy' ou 'timeout' */
export async function takeOver() {
  const r = await requestHand();
  return r === 'free' || r === 'released' ? 'reload' : r;
}

/** Atelier : exécute `fn` (lecture puis écriture du document actif) en tenant le verrou. S'il est tenu par l'éditeur,
    `confirm()` demande s'il faut prendre la main ; erreur `cancelled` si non, erreur expliquée si l'éditeur ne la rend pas. */
export async function asWriter(fn, { confirm, messages = {} } = {}) {
  if (!hasLocks()) return fn();
  const attempt = () => navigator.locks.request(LOCK, { ifAvailable: true }, async (lock) => (lock ? { v: await fn() } : null));
  let r = await attempt();
  if (r) return r.v;
  if (confirm && !(await confirm())) throw Object.assign(new Error(messages.cancelled || 'cancelled'), { cancelled: true });
  const a = await requestHand();
  if (a === 'busy') throw new Error(messages.busy || 'busy');
  if (a === 'timeout') throw new Error(messages.timeout || 'timeout');
  r = await attempt();
  if (!r) throw new Error(messages.timeout || 'timeout');
  return r.v;
}
