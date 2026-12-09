/* Image déposée sur l'aperçu ou collée (Cmd/Ctrl + V) : un fichier image va à la place qu'il vise, par le chemin d'import commun
   (`importImage`, imgimport.js : formats, SVG nettoyé, réduction à 300 ppp, contrôle de définition).
   Places : colonne image (`col.src`), carte (`card.src`, image de la carte activée), logo du header (version affichée),
   image du header (ajoutée à la bibliothèque et affichée). Glisser : la place survolée est cernée (`.img-drop`, contour de l'aperçu,
   hors export) ; ailleurs, le curseur dit que le dépôt est refusé, et un dépôt hors place l'explique. Coller : la place est l'élément
   sélectionné ; le copier-coller de structure (clip.js) passe la main ici quand le presse-papiers porte une image.
   Un fichier lâché à côté de l'aperçu n'ouvre jamais l'image dans l'onglet (le document serait quitté).
   Un fichier .json (élément exporté, carte Exporter) déposé sur l'aperçu : la colonne, sous-section ou section survolée est cernée
   (`.el-drop`) ; au dépôt, `ctx.clip.importFile` place l'élément à ce niveau ou à celui de son parent (le contenu du fichier n'est
   lisible qu'au dépôt), du côté visé par le pointeur (`point`). */
import { t } from '../i18n.js';
import { alertBox } from '../dialogs.js';
import { importImage, boxInStage } from '../imgimport.js';
import { newHeaderImage } from '../state.js';
import { blocked as writerBlocked } from '../writer.js';

const HD_BOX = { logo: { w: 138, h: 42, fit: 'contain' }, himg: { w: 144, h: 132, fit: 'contain' } }; // doc.css `.hd-logo`, `.hd-img`
const NOWHERE = 'Déposez l’image sur une colonne image, une carte, le logo ou l’image du header.';
const PASTE_WHERE = 'Pour coller une image, sélectionnez d’abord une colonne image, une carte ou le header.';

/** Fichiers du glisser ou du presse-papiers */
const hasFiles = (dt) => !!dt && [...(dt.types || [])].includes('Files');
const firstFile = (dt) => (dt && dt.files && dt.files[0]) || null;
const isJsonType = (type) => type === 'application/json';
/** Le glisser porte-t-il un .json ? (pendant le survol, le navigateur ne donne que le type, pas le nom) */
const dragsJson = (dt) => !!dt && [...(dt.items || [])].some((i) => i.kind === 'file' && isJsonType(i.type));
const jsonFile = (dt) => (dt && dt.files ? [...dt.files].find((f) => isJsonType(f.type) || /\.json$/i.test(f.name)) : null) || null;
const imageFile = (dt) => (dt && dt.files ? [...dt.files].find((f) => /^image\//.test(f.type)) : null) || null;

export function createImageDrop(ctx, ws) {
  const stage = ctx.stage;
  /** Place d'une image : { kind: 'col' | 'card' | 'logo' | 'himg', path, el (élément de l'aperçu à cerner) } ou null */
  function targetOfPath(path, el = null) {
    const doc = ctx.getDoc();
    if (path === 'header') return { kind: 'himg', path };
    const m = /^col:(\d+):(\d+):(\d+)$/.exec(path || '');
    if (!m) return null;
    const col = ((((doc.sections[+m[1]] || {}).subs || [])[+m[2]] || {}).cols || [])[+m[3]];
    if (!col || (col.type !== 'image' && col.type !== 'card')) return null;
    return { kind: col.type === 'image' ? 'col' : 'card', path, col, el };
  }
  function targetOfEl(node) {
    const page = node && node.closest && node.closest('.page:not(.ovf-clone)');
    if (!page) return null;
    const logo = node.closest('.hd-logo'),
      himg = node.closest('.hd-img');
    if (logo) return { kind: 'logo', path: 'header', el: logo };
    if (himg) return { kind: 'himg', path: 'header', el: himg };
    const colEl = node.closest('[data-sel^="col:"]');
    return colEl ? targetOfPath(colEl.dataset.sel, colEl) : null;
  }
  const busy = () =>
    ws.busy() || !!document.querySelector('dialog[open], .modal[open], .ve, .v3d, .ce') || document.body.classList.contains('ve-open');

  /** Importe `file` à la place `tg`, puis sélectionne l'élément */
  async function place(tg, file) {
    if (writerBlocked()) return false;
    const box =
      tg.kind === 'col'
        ? () => boxInStage(stage, tg.path, '.img-box')
        : tg.kind === 'card'
          ? () => boxInStage(stage, tg.path, '.card-img, .card-img-empty')
          : () => HD_BOX[tg.kind];
    const r = await importImage(file, { scope: tg.kind === 'logo' || tg.kind === 'himg' ? 'header' : 'body', box });
    if (!r.src) return false;
    const doc = ctx.getDoc(),
      H = doc.header;
    if (tg.kind === 'col') {
      tg.col.src = r.src;
      tg.col.natural = null;
      delete tg.col.imgPos; // nouvelle image : cadrage centré
    } else if (tg.kind === 'card') {
      tg.col.card.src = r.src;
      delete tg.col.card.imgPos;
      tg.col.card.image = true; // une image déposée sur une carte s'affiche
      tg.col.card.auto = false;
    } else if (tg.kind === 'logo') H.logos[H.logoVariant || 'default'] = r.src;
    else {
      const n = { ...newHeaderImage(H.images.length), name: file.name.replace(/\.[^.]+$/, '').slice(0, 40) || t('Image'), src: r.src };
      H.images.push(n);
      H.imageId = n.id;
    }
    ctx.restructure();
    ctx.select(tg.path);
    ctx.note(t(tg.kind === 'logo' ? 'Logo remplacé.' : 'Image importée.'));
    return true;
  }

  /** Élément de la structure sous le pointeur (colonne, sous-section, section, header) : cible d'un .json déposé */
  const structOfEl = (node) => {
    const page = node && node.closest && node.closest('.page:not(.ovf-clone)');
    return page ? node.closest('[data-sel^="col:"], [data-sel^="sub:"], [data-sel^="sec:"], [data-sel="header"]') : null;
  };

  /* ----- glisser un fichier sur l'aperçu ----- */
  let lit = null,
    litCls = '';
  const light = (el, cls = 'img-drop') => {
    if (lit === el && litCls === cls) return;
    if (lit) lit.classList.remove(litCls);
    lit = el;
    litCls = cls;
    if (lit) lit.classList.add(cls);
  };
  stage.addEventListener('dragover', (e) => {
    if (!hasFiles(e.dataTransfer)) return;
    e.preventDefault(); // sinon le navigateur ouvrirait le fichier
    if (dragsJson(e.dataTransfer)) {
      const el = busy() ? null : structOfEl(e.target);
      light(el, 'el-drop');
      e.dataTransfer.dropEffect = el ? 'copy' : 'none';
      return;
    }
    const tg = busy() ? null : targetOfEl(e.target);
    light(tg ? tg.el : null);
    e.dataTransfer.dropEffect = tg ? 'copy' : 'none';
  });
  stage.addEventListener('dragleave', (e) => {
    if (!stage.contains(e.relatedTarget)) light(null);
  });
  stage.addEventListener('drop', async (e) => {
    if (!hasFiles(e.dataTransfer)) return;
    e.preventDefault();
    light(null);
    if (busy()) return;
    const json = jsonFile(e.dataTransfer);
    if (json && ctx.clip) {
      const el = structOfEl(e.target);
      if (!el) return void alertBox(t('Déposez l’élément sur une section, une sous-section ou une colonne de l’aperçu.'));
      await ctx.clip.importFile(json, { path: el.dataset.sel, point: { x: e.clientX, y: e.clientY } });
      return;
    }
    const tg = targetOfEl(e.target),
      file = firstFile(e.dataTransfer);
    if (!file) return;
    if (!tg) return void alertBox(t(NOWHERE));
    await place(tg, file);
  });
  /* à côté de l'aperçu (panneaux, en-tête) : le fichier n'est jamais ouvert par le navigateur ; les zones qui acceptent un fichier
     (grille de données, image du panneau) traitent l'événement avant */
  for (const ev of ['dragover', 'drop'])
    window.addEventListener(ev, (e) => {
      if (hasFiles(e.dataTransfer) && !e.defaultPrevented) {
        e.preventDefault();
        if (ev === 'dragover') e.dataTransfer.dropEffect = 'none';
      }
    });
  window.addEventListener('dragend', () => light(null));

  /** Coller : une image du presse-papiers (événement `paste`) va à l'élément sélectionné ; true si l'événement est pris */
  function paste(e) {
    const file = imageFile(e.clipboardData);
    if (!file) return false;
    e.preventDefault();
    pasteFile(file);
    return true;
  }
  /** Image collée (événement ou menu Édition › Coller) : vers l'élément sélectionné */
  async function pasteFile(file) {
    const tg = targetOfPath(ctx.getSel());
    if (!tg) {
      await alertBox(t(PASTE_WHERE));
      return false;
    }
    return place(tg, file);
  }

  return { paste, pasteFile, place, targetOfPath };
}
