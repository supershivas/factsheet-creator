import { getLang } from './i18n.js';

/** Date lisible dans la langue de l'interface (menus, accueil) : « 8 déc. 14:05 » ; `year: false` sans l'année, `time: false` sans l'heure. */
export function formatDate(at, { year = true, time = true } = {}) {
  const opts = { day: 'numeric', month: 'short' };
  if (year) opts.year = 'numeric';
  if (time) Object.assign(opts, { hour: '2-digit', minute: '2-digit' });
  return new Date(at).toLocaleString(getLang() === 'fr' ? 'fr-FR' : 'en-GB', opts);
}
