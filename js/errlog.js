/* Journal local des erreurs : les 20 dernières, gardées dans ce navigateur (aucun service externe).
   Clé `factsheet-creator-errors` : hors de l'export des réglages (js/shell.js l'exclut), jamais envoyée nulle part.
   Importé par la coque (js/shell.js) et par les bundles (src/) : chaque copie du module écrit dans le même localStorage. */
export const ERR_KEY = 'factsheet-creator-errors';
export const ERR_MAX = 20;

export function readErrors() {
  try {
    const l = JSON.parse(localStorage.getItem(ERR_KEY));
    return Array.isArray(l) ? l.filter((e) => e && typeof e === 'object').slice(-ERR_MAX) : [];
  } catch {
    return [];
  }
}

export function clearErrors() {
  try {
    localStorage.removeItem(ERR_KEY);
  } catch {
    /* stockage indisponible : rien à effacer */
  }
}

const text = (v, n) => String(v == null ? '' : v).slice(0, n);

/* kind : 'error' (window.onerror), 'promise' (unhandledrejection), 'quiet' (catch rattrapé par quiet()) */
export function logError(kind, err, where = '') {
  try {
    const e = err && typeof err === 'object' ? err : { message: err };
    const entry = {
      at: new Date().toISOString(),
      kind,
      where: text(where, 80),
      msg: text(e.message || e, 300),
      stack: text(e.stack, 800),
      page: text(location.pathname.split('/').pop() || 'index.html', 40),
    };
    const list = readErrors();
    const last = list[list.length - 1];
    if (last && last.kind === kind && last.where === entry.where && last.msg === entry.msg) {
      last.n = (last.n || 1) + 1;
      last.at = entry.at; // même erreur en boucle : une seule ligne
    } else list.push(entry);
    localStorage.setItem(ERR_KEY, JSON.stringify(list.slice(-ERR_MAX)));
  } catch {
    /* journal plein ou indisponible : une erreur du journal ne doit jamais en causer une autre */
  }
}

/* À mettre dans un catch qui cache une vraie panne (lecture de la base, document illisible…) : l'erreur est gardée
   pour la section « Diagnostic » des réglages, l'app continue comme avant. Les catch voulus (stockage plein) restent muets. */
export function quiet(e, where = '') {
  logError('quiet', e, where);
}

/* À appeler une fois par page (idempotent) : erreurs non rattrapées et promesses rejetées sans catch */
export function installErrorLog() {
  if (window.__fsErrLog) return;
  window.__fsErrLog = true;
  window.addEventListener('error', (ev) => {
    if (!ev.error && /ResizeObserver loop/.test(ev.message || '')) return; // bruit du navigateur, sans effet
    logError('error', ev.error || ev.message, ev.filename ? `${ev.filename.split('/').pop().split('?')[0]}:${ev.lineno}` : '');
  });
  window.addEventListener('unhandledrejection', (ev) => logError('promise', ev.reason, ''));
}
