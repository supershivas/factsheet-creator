/* Champs du panneau — briques de base : lecture d'une image, liens (bouton, Cmd/Ctrl + K), champ sur plusieurs lignes, chemins `a.b.c`. */
import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { promptBox } from '../dialogs.js';

/* Lecture + réduction d'une image (PNG conservé pour la transparence des logos) */
export function readImage(file, max = 1600) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      if (/svg/.test(file.type)) return res(fr.result);
      const im = new Image();
      im.onerror = rej;
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.round(im.width * k);
        c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res(/png|gif|webp/.test(file.type) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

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
