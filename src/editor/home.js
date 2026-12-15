import { quiet } from '../../js/errlog.js';
import { h, ico, renderDocument, measure } from '../render.js';
import { PAGE, cssVars, applyVars, paletteOf, textSetFor } from '../tokens.js';
import { renderCtx } from '../renderctx.js';
import { migrate, uid } from '../state.js';
import { readRecent, readTrash, purgeTrash, deleteFromTrash, TRASH_DAYS } from '../wsstore.js';
import { isReadOnly, blocked } from '../writer.js';
import { storageInfo, FULL_RATIO } from '../persist.js';
import { openVizProject, listVizProjects, deleteVizProject, duplicateVizProject, restoreVizProject, migrateProject } from '../vizsolo.js';
import { renderItem, itemColClass, itemTextType, layoutItems } from '../projitem.js';
import { t } from '../i18n.js';
import { formatDate } from '../dates.js';
import { confirmBox } from '../dialogs.js';

/* ---------- Écran d'accueil : les projets gardés dans ce navigateur, en grille ----------
   Affiché au lancement (case « Afficher l'accueil au lancement », `localStorage` `factsheet-creator-home` = '0' pour ne plus
   l'afficher), et depuis le menu Fichier ou l'icône maison de la barre d'onglets.
   - « Ouverts » : les onglets de l'espace de travail (un clic bascule sur l'onglet) ;
   - « Factsheets » : toutes les factsheets gardées dans ce navigateur (copies locales, la plus récente d'abord, jamais évincées)
     qui ne sont pas ouvertes (un clic les ouvre dans un onglet) ;
   - « Projets dataviz » ;
   - « Corbeille » : factsheets gardées et projets dataviz supprimés, gardés `TRASH_DAYS` jours (wsstore.js) puis effacés à
     l'ouverture de l'accueil ; restaurer, supprimer définitivement, vider. Hors de « Tout ».
   - les gestes de départ (nouvelle factsheet, nouvelle dataviz, ouvrir un fichier).
   Vignette : le recto rendu par `renderDocument` à l'échelle (une par image d'animation, pour ne pas figer l'écran).
   Superposé sous l'en-tête : la barre d'onglets et l'éditeur sont inertes tant qu'il est ouvert ; il se referme dès que l'onglet
   actif change (`close` appelé par main.js) ou à Échap. */

const PREF = 'factsheet-creator-home';
export const homeAtLaunch = () => {
  try {
    return localStorage.getItem(PREF) !== '0';
  } catch (e) {
    return true;
  }
};
const setAtLaunch = (on) => {
  try {
    localStorage.setItem(PREF, on ? '1' : '0');
  } catch (e) {
    /* préférence non gardée */
  }
};
const THUMB_W = 200; // largeur de la vignette, px

/* État des sauvegardes : une ligne discrète « Vos projets sont gardés dans ce navigateur · dernière sauvegarde : … » + lien « Télécharger une
   sauvegarde » (l'export complet des réglages). Toujours là, sans croix. Après REMIND_DAYS jours sans sauvegarde (à compter de la dernière,
   ou du premier affichage de la ligne : REMINDER_SEEN), le lien devient le bouton principal et « Plus tard » repousse d'autant. Préférences
   de ce navigateur seulement : en lecture seule (une autre fenêtre écrit) on n'y touche pas, elles ne vivent alors qu'en mémoire. */
const LAST_EXPORT = 'factsheet-creator-last-export',
  REMINDER_SEEN = 'factsheet-creator-home-reminder',
  REMIND_DAYS = 90;
const readTime = (key) => {
  try {
    return +localStorage.getItem(key) || 0;
  } catch (e) {
    return 0; // préférence non lue
  }
};

export function createHome({ ctx, ws, project }) {
  let root = null,
    muted = [],
    queue = [],
    raf = 0,
    projects = [], // projets dataviz, lus à l'ouverture de l'accueil (vizsolo.js)
    trash = [], // corbeille, lue à l'ouverture de l'accueil
    trashOk = false,
    keepSlot = null, // emplacement du rappel des données (dessiné à part : l'export le rafraîchit)
    memTimes = {}, // dates du rappel gardées en mémoire quand la fenêtre est en lecture seule
    quota = null; // espace de stockage utilisé (persist.js), lu à l'ouverture : avertissement au-delà de FULL_RATIO

  const when = (at) => formatDate(at);

  const timeOf = (key) => Math.max(readTime(key), memTimes[key] || 0);
  const stamp = (key) => {
    const now = Date.now();
    memTimes[key] = now;
    if (isReadOnly()) return;
    try {
      localStorage.setItem(key, String(now));
    } catch (e) {
      /* voulu : préférence non gardée (stockage plein ou refusé), le rappel reste valable pour cette session */
    }
  };
  const day = (at) => formatDate(at, { time: false });
  /* export complet des réglages (la coque, js/shell.js) : la date du dernier export est notée à l'événement `fs-exported` */
  const downloadAll = async () => {
    const shell = window.FS_SHELL;
    if (shell && shell.exportAll)
      try {
        await shell.exportAll();
      } catch (e) {
        quiet(e, 'home:exportAll');
      }
  };
  const downloadBtn = (label = 'Tout télécharger (.json)', cls = 'fh-download') =>
    h('button', { type: 'button', class: cls, onclick: downloadAll }, ico('download'), h('span', { textContent: t(label) }));

  /* vignette du recto : rendue plus tard (file d'attente), à l'échelle de la carte */
  function thumb(getDoc) {
    const k = THUMB_W / PAGE.w,
      box = h('div', { class: 'fh-thumb', style: { height: Math.round(PAGE.h * k) + 'px' } });
    const job = async () => {
      if (!box.isConnected) return void (box._job = job); // carte masquée (recherche, catégorie) : rendue quand elle reviendra
      try {
        const doc = await getDoc();
        if (!doc || !box.isConnected) return;
        const r = renderDocument(doc),
          page = r.pages[0];
        box.append(h('div', { class: 'fh-scale', style: { transform: `scale(${k})` } }, page.el));
        r.pages.slice(1).forEach((p) => p.el.remove());
        measure({ ...r, pages: [page] });
      } catch (e) {
        quiet(e, 'home:thumb');
        box.classList.add('empty');
      }
    };
    queue.push(job);
    return box;
  }
  /* vignette de la dernière dataviz seule : rendue à sa largeur avec les couleurs du document actif, réduite à la carte */
  function vizThumb(solo) {
    const k = Math.min(1, THUMB_W / (solo.width + 24)),
      box = h('div', { class: 'fh-thumb fh-viz', style: { height: '160px' } });
    const job = async () => {
      if (!box.isConnected) return void (box._job = job); // carte masquée (recherche, catégorie) : rendue quand elle reviendra
      try {
        const doc = solo.palette ? { ...ctx.getDoc(), ...solo.palette } : ctx.getDoc(), // couleurs du projet dataviz
          tt = itemTextType(solo.item),
          r = renderItem(solo.item, solo.width, {
            locale: doc.locale || 'en-GB',
            pal: paletteOf(doc.theme, doc.colors),
            rc: renderCtx(doc).forType(tt),
          });
        if (!r || !r.node) throw new Error('rendu impossible');
        const sheet = h(
          'div',
          { class: 'page viz-sheet fh-scale', style: { width: solo.width + 24 + 'px', padding: '12px', transform: `scale(${k})` } },
          h('div', { class: itemColClass(solo.item), style: { width: solo.width + 'px' } }, r.node),
        );
        applyVars(sheet, cssVars(doc.theme, doc.colors, doc.density, textSetFor(doc.textSet, tt)));
        box.append(sheet);
        layoutItems(sheet);
        box.style.height = Math.ceil(sheet.offsetHeight * k) + 'px'; // le cadre suit la hauteur du graphique
      } catch (e) {
        quiet(e, 'home:thumb');
        box.classList.add('empty');
      }
    };
    queue.push(job);
    return box;
  }
  function pump() {
    raf = 0;
    const job = queue.shift();
    if (!job) return;
    job().finally(() => {
      if (queue.length && root) raf = requestAnimationFrame(pump);
    });
  }

  /* ---------- vue : catégorie choisie et recherche (préférence de ce navigateur) ---------- */
  const VIEW = 'factsheet-creator-home-view';
  const CATS = [
    ['all', 'layout-grid', 'Tout'],
    ['open', 'files', 'Ouverts'],
    ['saved', 'file-text', 'Factsheets'],
    ['viz', 'chart-bar', 'Projets dataviz'],
    ['trash', 'trash', 'Corbeille'],
  ];
  const SECTION = {
    open: 'Ouverts',
    saved: 'Factsheets gardées dans ce navigateur',
    viz: 'Projets dataviz',
    trash: 'Corbeille',
  };
  const inAll = (e) => e.cat !== 'trash'; // la corbeille n'est pas dans « Tout »
  let cat = 'all',
    query = '',
    selKey = null,
    thumbs = new Map(); // vignettes déjà rendues, gardées d'un affichage à l'autre (recherche, catégorie)
  try {
    const v = JSON.parse(localStorage.getItem(VIEW) || '{}');
    const c = v.cat === 'recent' ? 'saved' : v.cat; // ancienne catégorie « Récents », fondue dans « Factsheets »
    if (CATS.some(([k]) => k === c)) cat = c;
  } catch (e) {
    /* préférence non lue */
  }
  const saveView = () => {
    try {
      localStorage.setItem(VIEW, JSON.stringify({ cat }));
    } catch (e) {
      /* préférence non gardée */
    }
  };
  const thumbOf = (key, make) => {
    if (!thumbs.has(key)) thumbs.set(key, make());
    const box = thumbs.get(key);
    if (box._job) {
      queue.push(box._job);
      box._job = null;
    }
    return box;
  };

  /** ouvre un projet : l'accueil se ferme d'abord (le changement d'onglet est refusé tant qu'une fenêtre est ouverte) */
  const go = (fn) => () => {
    close();
    fn();
  };
  /* sans document ouvert (tous les onglets fermés), l'accueil ne se ferme pas à vide : « Ouvrir… » le garde ouvert tant qu'aucun
     fichier n'est lu (le changement d'onglet le referme), et il revient après la dataviz seule (vizsolo.js) */
  const keep = (fn) => () => (ws.empty() ? fn() : go(fn)());

  /* sans document ouvert, l'accueil reste tant que la fenêtre de choix du type n'a pas abouti : Annuler y ramène, jamais un écran vide */
  const startViz = () =>
    ws.empty() ? openVizProject(ctx).then(() => document.querySelector('.ve') && close()) : go(() => openVizProject(ctx))();
  /* les trois gestes de départ : boutons de la colonne de gauche et grandes cartes de l'accueil vide */
  const starters = [
    [
      'factsheet',
      'file-plus',
      'Nouvelle factsheet',
      'Créer une factsheet',
      'Une fiche A4 recto-verso au design system, avec dataviz, tableaux et export PDF.',
      go(() => ws.newBlank()),
    ],
    [
      'viz',
      'chart-bar',
      'Nouveau projet dataviz',
      'Créer un projet dataviz',
      'Des graphiques et des tableaux seuls, à exporter en image ou en PDF, sans mise en page de fiche.',
      startViz,
    ],
    [
      'open',
      'folder-open',
      'Ouvrir…',
      'Ouvrir un fichier .json',
      'Reprenez une factsheet téléchargée depuis le menu Fichier. Une sauvegarde complète se restaure dans Réglages › Importer mes données.',
      keep(project.open),
    ],
  ];
  const startCard = ([k, icon, , title, text, run]) =>
    h(
      'button',
      { type: 'button', class: 'fh-start', 'data-start': k, onclick: run },
      ico(icon),
      h('span', { class: 'fh-start-t', textContent: t(title) }),
      h('span', { class: 'fh-start-d', textContent: t(text) }),
    );

  /* ---------- copies : la copie reste sur l'accueil, sélectionnée (factsheet : copie enregistrée dans ce navigateur, sinon nouvel onglet) ---------- */
  const copyName = (name) => `${name || t('Sans titre')} (${t('copie')})`;
  const dupDoc = (name, getDoc) => async () => {
    const d = await getDoc();
    if (!d) return;
    const copy = migrate(JSON.parse(JSON.stringify(d)));
    copy.fileId = uid('f');
    copy.name = copyName(name);
    if (ws.recentsOk() && (await ws.remember(copy, { saved: true }))) {
      selKey = 'rec:' + copy.fileId;
      if (root) build();
      ctx.note('Copie enregistrée dans ce navigateur.');
    } else go(() => ws.add(copy, { clean: false }))();
  };
  const dupViz = (p) => async () => {
    const copy = await duplicateVizProject(p.id);
    if (!copy) return;
    projects = await listVizProjects();
    selKey = 'viz:' + copy.id;
    if (root) build();
  };

  /* ---------- les projets de ce navigateur : une liste de fiches { key, cat, name, sub, badge, thumb, open, del } ---------- */
  function entries() {
    const act = ws.active(),
      savedIds = new Set((ws.recentsOk() ? ws.recents() : []).filter((r) => r.saved).map((r) => r.fileId));
    const out = ws.tabs.map((tab) => ({
      key: 'tab:' + tab.id,
      cat: 'open',
      name: ws.nameOf(tab),
      sub: tab === act ? t('Onglet actif') : t('Onglet ouvert'),
      badge: ws.isDirty(tab)
        ? t('Modifié depuis le dernier export')
        : savedIds.has(tab.doc.fileId)
          ? t('Enregistré dans ce navigateur.').replace(/\.$/, '')
          : '',
      thumb: () => thumb(() => tab.doc),
      open: go(() => ws.activate(tab.id)),
      dup: dupDoc(ws.nameOf(tab), () => tab.doc),
    }));
    const openIds = new Set(ws.tabs.map((x) => x.doc.fileId));
    const recents = (ws.recentsOk() ? ws.recents() : []).filter((r) => !openIds.has(r.fileId));
    const local = (r) => ({
      key: 'rec:' + r.fileId,
      cat: 'saved',
      name: r.name || t('Sans titre'),
      sub: when(r.at),
      thumb: () =>
        thumb(async () => {
          const x = await readRecent(r.fileId);
          return x && x.doc ? migrate(x.doc) : null;
        }),
      open: go(() => ws.openRecent(r.fileId)),
      dup: dupDoc(r.name, async () => {
        const x = await readRecent(r.fileId);
        return x && x.doc ? x.doc : null;
      }),
      delLabel: t('Mettre à la corbeille'),
      del: async () => {
        if (!(await ws.deleteRecent(r.fileId))) return;
        trashed(r.name || t('Sans titre'));
        if (selKey === 'rec:' + r.fileId) selKey = null;
        await reload();
      },
    });
    out.push(...recents.map(local));
    /* projets dataviz : vignette de la dernière dataviz ouverte, nombre de dataviz ; supprimables */
    out.push(
      ...projects.map((p) => {
        const it = p.items.find((x) => x.id === p.active) || p.items[0];
        return {
          key: 'viz:' + p.id,
          cat: 'viz',
          name: p.name,
          sub: `${p.items.length} dataviz · ${when(p.at)}`,
          thumb: () => vizThumb({ item: it, width: it.width || 454, palette: p.palette }),
          open: go(() => openVizProject(ctx, p.id)),
          dup: dupViz(p),
          delLabel: t(trashOk ? 'Mettre à la corbeille' : 'Supprimer ce projet dataviz'),
          del: async () => {
            /* sans corbeille (IndexedDB indisponible), la suppression est définitive : on demande d'abord */
            if (
              !trashOk &&
              !(await confirmBox(t('Supprimer le projet dataviz « {} » et ses dataviz ?').replace('{}', p.name), {
                ok: t('Supprimer'),
                danger: true,
              }))
            )
              return;
            if (await deleteVizProject(p.id)) trashed(p.name);
            if (selKey === 'viz:' + p.id) selKey = null;
            await reload();
          },
        };
      }),
    );
    /* corbeille : restaurer (ouvrir = remettre à sa place), supprimer définitivement */
    out.push(
      ...trash.map((x) => {
        const left = Math.max(1, Math.ceil(((x.deletedAt || 0) + TRASH_DAYS * 864e5 - Date.now()) / 864e5));
        const key = 'bin:' + x.kind + ':' + x.id;
        const p = x.kind === 'viz' ? migrateProject(x.data) : null;
        const it = p && (p.items.find((y) => y.id === p.active) || p.items[0]);
        return {
          key,
          cat: 'trash',
          name: x.name || t('Sans titre'),
          sub: `${t(x.kind === 'viz' ? 'Projet dataviz' : 'Factsheet')} · ${t('supprimé le {}').replace('{}', when(x.deletedAt))}`,
          badge: t('Effacé dans {} j').replace('{}', left),
          thumb: () =>
            it
              ? vizThumb({ item: it, width: it.width || 454, palette: p.palette })
              : thumb(async () => (x.data.doc ? migrate(x.data.doc) : null)),
          openLabel: t('Restaurer'),
          openIcon: 'restore',
          open: async () => {
            const r = x.kind === 'viz' ? await restoreVizProject(x.id) : await ws.restoreRecent(x.id);
            if (!r) return;
            selKey = (x.kind === 'viz' ? 'viz:' + r.id : 'rec:' + r.fileId) || null;
            ctx.note(t('« {} » restauré.').replace('{}', x.name || t('Sans titre')));
            await reload();
          },
          delLabel: t('Supprimer définitivement'),
          del: async () => {
            if (
              !(await confirmBox(
                t('Supprimer définitivement « {} » ? Cette action est irréversible.').replace('{}', x.name || t('Sans titre')),
                {
                  ok: t('Supprimer définitivement'),
                  danger: true,
                },
              ))
            )
              return;
            await deleteFromTrash(x.kind, x.id);
            if (selKey === key) selKey = null;
            await reload();
          },
        };
      }),
    );
    /* lecture seule (une autre fenêtre écrit) : ni copie, ni suppression ; ouvrir reste permis pour un onglet déjà ouvert */
    if (isReadOnly()) out.forEach((e) => Object.assign(e, { dup: null, del: null }));
    return out;
  }
  const trashed = (name) => ctx.note(t('« {} » est dans la corbeille ({} jours).').replace('{}', name).replace('{}', TRASH_DAYS));
  /** relit les projets dataviz et la corbeille (les plus anciens éléments de la corbeille sont effacés), puis redessine */
  async function readLists() {
    try {
      projects = await listVizProjects();
    } catch (e) {
      quiet(e, 'home:projects');
      projects = [];
    }
    try {
      if (!isReadOnly()) await purgeTrash(TRASH_DAYS);
      trash = await readTrash();
      trashOk = true;
    } catch (e) {
      quiet(e, 'home:trash');
      trash = [];
      trashOk = false;
    }
    quota = await storageInfo();
  }
  async function reload() {
    await readLists();
    if (root) build();
  }
  async function emptyTrash() {
    if (blocked()) return;
    if (
      !trash.length ||
      !(await confirmBox(t('Vider la corbeille ? Les {} éléments seront supprimés définitivement.').replace('{}', trash.length), {
        ok: t('Vider la corbeille'),
        danger: true,
      }))
    )
      return;
    try {
      await purgeTrash();
    } catch (e) {
      quiet(e, 'home:emptyTrash');
      /* corbeille illisible */
    }
    await reload();
  }

  /* carte : un clic la sélectionne (panneau de droite), double clic ou Entrée l'ouvre ; suppression à côté (jamais un bouton dans
     un bouton) */
  const cardOf = (e) => {
    const c = h(
      'button',
      {
        type: 'button',
        class: 'fh-card' + (e.key === selKey ? ' on' : ''),
        'aria-pressed': e.key === selKey ? 'true' : 'false',
        'data-key': e.key,
        onclick: () => select(e.key),
        ondblclick: e.open,
        onkeydown: (ev) => {
          if (ev.key !== 'Enter') return;
          ev.preventDefault();
          e.open();
        },
      },
      thumbOf(e.key, e.thumb),
      h(
        'span',
        { class: 'fh-meta' },
        h('span', { class: 'fh-name no-i18n', textContent: e.name }),
        e.sub ? h('span', { class: 'fh-sub', textContent: e.sub }) : null,
        e.badge ? h('span', { class: 'fh-badge', textContent: e.badge }) : null,
      ),
    );
    if (!e.del && !e.dup) return c;
    return h(
      'div',
      { class: 'fh-cell' },
      c,
      h(
        'div',
        { class: 'fh-cell-acts' },
        e.dup
          ? h(
              'button',
              { type: 'button', class: 'fh-dup', title: t('Dupliquer'), 'aria-label': t('Dupliquer'), onclick: e.dup },
              ico('copy'),
            )
          : null,
        e.del
          ? h('button', { type: 'button', class: 'fh-del', title: e.delLabel, 'aria-label': e.delLabel, onclick: e.del }, ico('trash'))
          : null,
      ),
    );
  };

  let list = [];
  function select(key) {
    selKey = selKey === key ? null : key;
    root.querySelectorAll('.fh-card').forEach((c) => {
      const on = c.dataset.key === selKey;
      c.classList.toggle('on', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    drawSide();
  }
  /* panneau de droite : le projet sélectionné et ses actions */
  const side = h('aside', { class: 'fh-side', 'aria-label': t('Projet sélectionné') });
  function drawSide() {
    const e = list.find((x) => x.key === selKey);
    side.hidden = !e;
    root.querySelector('.fh-wrap').classList.toggle('has-sel', !!e);
    if (!e) return side.replaceChildren();
    side.replaceChildren(
      ...[
        h('h2', { class: 'fh-side-h', textContent: t(SECTION[e.cat]) }),
        h('p', { class: 'fh-side-n no-i18n', textContent: e.name }),
        e.sub ? h('p', { class: 'fh-sub', textContent: e.sub }) : null,
        e.badge ? h('p', { class: 'fh-badge', textContent: e.badge }) : null,
        h(
          'div',
          { class: 'fh-side-acts' },
          h(
            'button',
            { type: 'button', class: 'primary', onclick: e.open },
            ico(e.openIcon || 'folder-open'),
            h('span', { textContent: e.openLabel || t('Ouvrir') }),
          ),
          e.dup ? h('button', { type: 'button', onclick: e.dup }, ico('copy'), h('span', { textContent: t('Dupliquer') })) : null,
          e.del
            ? h(
                'button',
                { type: 'button', class: 'danger', onclick: e.del },
                ico('trash'),
                h('span', { textContent: e.cat === 'trash' ? t('Supprimer définitivement') : t('Supprimer') }),
              )
            : null,
          h('button', { type: 'button', onclick: () => select(selKey) }, ico('x'), h('span', { textContent: t('Désélectionner') })),
        ),
        h('p', {
          class: 'hint',
          textContent:
            e.cat === 'trash'
              ? t('Double-cliquez sur une carte pour la restaurer.')
              : t('Double-cliquez sur une carte pour l’ouvrir directement.'),
        }),
      ].filter(Boolean),
    );
  }

  /* stockage presque plein : avertissement au-dessus de la grille, avec « Vider la corbeille » s'il y a de quoi */
  function fullWarning() {
    if (!quota || !(quota.ratio > FULL_RATIO)) return null;
    return h(
      'div',
      { class: 'fh-full', role: 'alert' },
      ico('database-exclamation'),
      h('p', {
        textContent: t(
          'Stockage presque plein ({} % de l’espace de ce navigateur) : un enregistrement pourrait échouer. Videz la corbeille, ou enregistrez des fichiers (.json) puis supprimez des projets.',
        ).replace('{}', Math.round(quota.ratio * 100)),
      }),
      downloadBtn(),
      ctx.compress
        ? h(
            'button',
            { type: 'button', onclick: () => ctx.compress.open() },
            ico('photo-down'),
            h('span', { textContent: t('Compresser les images…') }),
          )
        : null,
      trash.length
        ? h(
            'button',
            { type: 'button', class: 'danger', onclick: emptyTrash },
            ico('trash-x'),
            h('span', { textContent: t('Vider la corbeille') }),
          )
        : null,
    );
  }

  /* état des sauvegardes : une ligne au-dessus de la grille ; pas quand l'avertissement de stockage presque plein s'affiche (il porte déjà
     le bouton « Tout télécharger »), ni sans projet à sauvegarder */
  const backupDue = () => {
    const since = Math.max(timeOf(REMINDER_SEEN), timeOf(LAST_EXPORT));
    return !!since && Date.now() - since > REMIND_DAYS * 864e5;
  };
  function drawKeep() {
    if (!keepSlot) return;
    const full = !!(quota && quota.ratio > FULL_RATIO),
      last = timeOf(LAST_EXPORT);
    if (full || !list.some(inAll)) return keepSlot.replaceChildren();
    if (!timeOf(REMINDER_SEEN)) stamp(REMINDER_SEEN); // premier affichage : le décompte commence ici
    const due = backupDue();
    keepSlot.replaceChildren(
      h(
        'div',
        { class: 'fh-keep' + (due ? ' due' : ''), role: 'note' },
        ico('database'),
        h('p', {
          textContent:
            t('Vos projets sont gardés dans ce navigateur') +
            ' · ' +
            (last ? t('dernière sauvegarde : {}').replace('{}', day(last)) : t('pas encore de sauvegarde')),
        }),
        due
          ? h(
              'button',
              {
                type: 'button',
                class: 'fh-keep-later',
                onclick: () => {
                  stamp(REMINDER_SEEN);
                  drawKeep();
                },
              },
              t('Plus tard'),
            )
          : null,
        downloadBtn('Télécharger une sauvegarde', due ? 'fh-download primary' : 'fh-keep-link'),
      ),
    );
  }
  const grid = h('div', { class: 'fh-main' });
  function drawGrid() {
    const q = query.trim().toLowerCase(),
      shown = list.filter((e) => (cat === 'all' ? inAll(e) : e.cat === cat) && (!q || e.name.toLowerCase().includes(q)));
    const parts = [];
    if (cat === 'trash')
      parts.push(
        h(
          'div',
          { class: 'fh-trash-head' },
          h('p', {
            class: 'fh-note',
            textContent: trashOk
              ? t('Les projets supprimés restent ici {} jours, puis sont effacés.').replace('{}', TRASH_DAYS)
              : t('Corbeille indisponible dans ce navigateur : une suppression y est définitive.'),
          }),
          trash.length
            ? h(
                'button',
                { type: 'button', class: 'danger', onclick: emptyTrash },
                ico('trash-x'),
                h('span', { textContent: t('Vider la corbeille') }),
              )
            : null,
        ),
      );
    if (cat === 'all')
      for (const k of ['open', 'saved', 'viz']) {
        const xs = shown.filter((e) => e.cat === k);
        if (xs.length) parts.push(h('h2', { textContent: t(SECTION[k]) }), h('div', { class: 'fh-grid' }, ...xs.map(cardOf)));
      }
    else if (shown.length) parts.push(h('div', { class: 'fh-grid' }, ...shown.map(cardOf)));
    const blank = cat === 'all' && !q && !list.some(inAll); // aucun projet (ni onglet, ni factsheet gardée, ni projet dataviz)
    if (blank) parts.push(h('div', { class: 'fh-starts' }, ...starters.map(startCard)));
    else if (!shown.length)
      parts.push(
        h('p', {
          class: 'fh-note fh-empty',
          textContent: q
            ? t('Aucun projet ne correspond à la recherche.')
            : cat === 'trash'
              ? t('La corbeille est vide.')
              : cat === 'open'
                ? t('Aucun document ouvert : créez ou ouvrez un projet.')
                : t('Aucun projet dans cette catégorie.'),
        }),
      );
    grid.replaceChildren(...parts);
    if (selKey && !shown.some((e) => e.key === selKey)) {
      selKey = null; // le projet choisi n'est plus montré (recherche, catégorie) : panneau refermé
      drawSide();
    }
    if (!raf && queue.length) raf = requestAnimationFrame(pump);
  }

  function build() {
    list = entries();
    if (selKey && !list.some((e) => e.key === selKey)) selKey = null;
    const keys = new Set(list.map((e) => e.key));
    [...thumbs.keys()].forEach((k) => !keys.has(k) && thumbs.delete(k));
    const count = (k) => list.filter((e) => (k === 'all' ? inAll(e) : e.cat === k)).length;
    const nav = h(
      'nav',
      { class: 'fh-cats', 'aria-label': t('Catégories') },
      ...CATS.map(([k, icon, label]) =>
        h(
          'button',
          {
            type: 'button',
            class: 'fh-cat' + (k === cat ? ' on' : ''),
            'data-cat': k,
            'aria-current': k === cat ? 'true' : null,
            onclick: () => {
              cat = k;
              saveView();
              nav.querySelectorAll('.fh-cat').forEach((b) => {
                b.classList.toggle('on', b.dataset.cat === k);
                b.toggleAttribute('aria-current', b.dataset.cat === k);
              });
              title.textContent = t(label === 'Tout' ? 'Projets' : label);
              drawGrid();
            },
          },
          ico(icon),
          h('span', { class: 'fh-cat-n', textContent: t(label) }),
          h('span', { class: 'fh-count', textContent: String(count(k)) }),
        ),
      ),
    );
    keepSlot = h('div', { class: 'fh-keep-slot' });
    const title = h('h1', { textContent: t(cat === 'all' ? 'Projets' : CATS.find(([k]) => k === cat)[2]) });
    const search = h('input', {
      type: 'search',
      class: 'fh-search',
      value: query,
      placeholder: t('Rechercher un projet'),
      'aria-label': t('Rechercher un projet'),
      oninput: (e) => {
        query = e.target.value;
        drawGrid();
      },
    });
    const atLaunch = h('input', { type: 'checkbox', checked: homeAtLaunch(), onchange: (e) => setAtLaunch(e.target.checked) });
    root.replaceChildren(
      h(
        'div',
        { class: 'fh-wrap' },
        h(
          'div',
          { class: 'fh-left' },
          h(
            'div',
            { class: 'fh-acts' },
            ...starters.map(([k, icon, label, , , run], i) =>
              h(
                'button',
                { type: 'button', class: i ? '' : 'primary', 'data-start': k, onclick: run },
                ico(icon),
                h('span', { textContent: t(label) }),
              ),
            ),
          ),
          nav,
          h(
            'div',
            { class: 'fh-foot' },
            h('p', {
              class: 'fh-note',
              textContent: t(
                'Ces projets sont gardés dans ce navigateur seulement. Enregistrez un fichier (.json) pour le garder ailleurs.',
              ),
            }),
            h('label', { class: 'fh-pref' }, atLaunch, ' ' + t('Afficher l’accueil au lancement')),
          ),
        ),
        h(
          'div',
          { class: 'fh-center' },
          h(
            'div',
            { class: 'fh-head' },
            title,
            search,
            ws.empty()
              ? null
              : h(
                  'button',
                  {
                    type: 'button',
                    class: 'fh-close',
                    title: t('Fermer l’accueil (Échap)'),
                    'aria-label': t('Fermer l’accueil'),
                    onclick: close,
                  },
                  ico('x'),
                ),
          ),
          fullWarning(),
          keepSlot,
          grid,
        ),
        side,
      ),
    );
    drawGrid();
    drawSide();
    drawKeep();
  }

  const onKey = (e) => {
    /* un menu de l'en-tête ouvert : Échap ne referme que lui (js/shell.js) */
    if (e.key !== 'Escape' || !root || document.querySelector('dialog[open], .app-menus .menu-pop:not([hidden])') || ws.empty()) return;
    e.preventDefault();
    e.stopPropagation();
    close();
  };

  async function show() {
    if (root || document.querySelector('.ve')) return;
    if (ws.recentsOk() && !ws.recents().length) await ws.loadRecents();
    await readLists();
    if (root || document.querySelector('.ve')) return;
    /* région principale, pas un dialogue modal : les menus de l'en-tête restent actifs (le reste de la page est inerte, donc un seul `main` visible) */
    root = h('div', { class: 'fs-home', role: 'main', 'aria-label': t('Accueil'), tabindex: -1 });
    muted = ['fsTabs'].map((id) => document.getElementById(id)).concat([...document.querySelectorAll('body > .app')]);
    muted = muted.filter((n) => n && !n.inert);
    muted.forEach((n) => (n.inert = true));
    document.body.append(root);
    document.body.classList.add('fs-home-open');
    build();
    window.addEventListener('keydown', onKey, true);
    root.focus({ preventScroll: true });
    if (!raf) raf = requestAnimationFrame(pump);
  }
  function close() {
    if (!root) return;
    root.remove();
    root = null;
    keepSlot = null;
    queue = [];
    thumbs = new Map();
    selKey = null;
    cancelAnimationFrame(raf);
    raf = 0;
    muted.forEach((n) => (n.inert = false));
    muted = [];
    document.body.classList.remove('fs-home-open');
    window.removeEventListener('keydown', onKey, true);
    ctx.schedule();
  }
  /** relit les listes et redessine si l'accueil est ouvert (après un import) */
  async function refresh() {
    if (ws.recentsOk()) await ws.loadRecents();
    await reload();
  }
  /* un export vient d'avoir lieu (ici ou dans les réglages) : on note la date, le rappel se met à jour */
  window.addEventListener('fs-exported', () => {
    stamp(LAST_EXPORT);
    drawKeep();
  });
  return { show, close, reload: refresh, isOpen: () => !!root };
}
