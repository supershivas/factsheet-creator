/* Stockage du navigateur : persistance et espace utilisé.
   Sans stockage persistant, Safari efface les données d'un site non visité depuis 7 jours et Chrome peut les évincer si le
   disque manque : on demande `navigator.storage.persist()` au premier enregistrement (Cmd/Ctrl + S, fermeture d'onglet,
   création d'un projet dataviz, import), une seule fois par session. Les réglages montrent l'espace utilisé et l'état ;
   l'accueil avertit au-delà de `FULL_RATIO` du quota. */

export const FULL_RATIO = 0.8;

let asked = null;
/** Demande le stockage persistant (une fois par session, sauf `again` : bouton des réglages) ; renvoie une promesse de l'état
    obtenu, sans jamais lever d'erreur */
export function requestPersist({ again = false } = {}) {
  if (asked && !again) return asked;
  asked = (async () => {
    try {
      const s = navigator.storage;
      if (!s || !s.persist) return false;
      if (s.persisted && (await s.persisted())) return true;
      return !!(await s.persist());
    } catch (e) {
      return false;
    }
  })();
  return asked;
}

/** { usage, quota, persisted, ratio } en octets ; null si le navigateur ne le dit pas */
export async function storageInfo() {
  try {
    const s = navigator.storage;
    if (!s || !s.estimate) return null;
    const { usage = 0, quota = 0 } = await s.estimate();
    const persisted = s.persisted ? !!(await s.persisted()) : false;
    return { usage, quota, persisted, ratio: quota > 0 ? usage / quota : 0 };
  } catch (e) {
    return null;
  }
}

/** Taille lisible : 1,2 Mo, 340 Ko… (séparateur décimal de la langue) */
export function formatBytes(n, lang = 'fr') {
  const units = lang === 'fr' ? ['o', 'Ko', 'Mo', 'Go', 'To'] : ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0,
    v = +n || 0;
  while (v >= 1000 && i < units.length - 1) {
    v /= 1000;
    i++;
  }
  const s = (i && v < 10 ? v.toFixed(1) : String(Math.round(v))).replace('.', lang === 'fr' ? ',' : '.');
  return s + ' ' + units[i];
}
