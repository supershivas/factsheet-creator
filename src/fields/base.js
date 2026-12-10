/* Champs du panneau — briques de base : liens (bouton, Cmd/Ctrl + K), champ sur plusieurs lignes, chemins `a.b.c`. */
import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { promptBox } from '../dialogs.js';
import { docLang } from '../textstyles.js';

/** Lien dans un champ de texte simple (input ou textarea) : entoure la sélection de `{a:adresse|texte}` (voir inlineMk) ; sans sélection, insère l'adresse comme texte du lien.
    Appelé par le bouton « Lien » des champs, et par Cmd/Ctrl + K dans tous les champs texte (`linkShortcut`). */
export async function insertLink(el) {
  const a = el.selectionStart ?? el.value.length,
    b = el.selectionEnd ?? a;
  const url = ((await promptBox(t('Adresse du lien (https://…)'), 'https://')) || '').trim();
  if (!/^(https?:\/\/|mailto:)\S+$/i.test(url) || url === 'https://') return;
  const sel = el.value.slice(a, b) || url,
    mk = `{a:${url.replace(/[|{}]/g, encodeURIComponent)}|${sel.replace(/[{}]/g, '')}}`;
  el.value = el.value.slice(0, a) + mk + el.value.slice(b);
  el.focus();
  el.setSelectionRange(a + mk.length, a + mk.length);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
/** Bouton « Lien » à poser à côté d'un champ texte simple */
export function linkButton(getEl) {
  return h(
    'button',
    {
      type: 'button',
      class: 'mini',
      title: t('Insérer un lien (Cmd/Ctrl + K)'),
      'aria-label': t('Insérer un lien'),
      onclick: () => insertLink(getEl()),
    },
    ico('link'),
  );
}
let linkKeys = false;
/** Cmd/Ctrl + K dans n'importe quel champ texte de l'interface (hors éditeur riche, qui a son bouton) ouvre la saisie d'un lien */
export function linkShortcut() {
  if (linkKeys) return;
  linkKeys = true;
  document.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
    const el = e.target;
    if (
      !el ||
      !(el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type === 'text')) ||
      el.closest('.modal, dialog') ||
      el.dataset.plain
    )
      return;
    e.preventDefault();
    insertLink(el);
  });
}

/** Langue des champs de saisie = celle du document (`doc.locale`), pour que le correcteur du navigateur et ses coupures suivent la
    langue du texte et non celle de l'interface : posée au focus sur tout champ de texte (champ simple, zone multiligne, texte riche).
    `getLocale` lit le document du moment (il change avec l'onglet) ; sans document, rien n'est posé. */
export function fieldLang(getLocale) {
  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (!el || el.nodeType !== 1) return;
    const field =
      el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && (el.type === 'text' || el.type === 'search'));
    if (!field) return;
    const loc = getLocale();
    if (loc) el.lang = docLang(loc);
  });
}

/** Champ texte qui accepte les retours à la ligne (Entrée) et grandit avec son contenu : titres, légendes, textes de cartes… */
export function multiline(h2, value, onInput, placeholder = '') {
  const ta = h2('textarea', {
    class: 'ml',
    rows: 1,
    value: value ?? '',
    placeholder,
    spellcheck: true,
    oninput: (e) => {
      fit();
      onInput(e);
    },
  });
  const fit = () => {
    ta.style.height = 'auto';
    ta.style.height = ta.scrollHeight + 2 + 'px';
  };
  requestAnimationFrame(fit);
  new ResizeObserver(fit).observe(ta);
  return ta;
}

/* ---------- Formulaires générés depuis la définition d'une dataviz ---------- */
export const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
export const setP = (o, p, v) => {
  const ks = p.split('.'),
    last = ks.pop();
  const t = ks.reduce((a, k) => (a[k] == null ? (a[k] = {}) : a[k]), o);
  t[last] = v;
};
