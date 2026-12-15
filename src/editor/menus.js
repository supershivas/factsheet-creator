import { quiet } from '../../js/errlog.js';
import { TEXT_SCALE_MIN, TEXT_SCALE_MAX, textSetOf, textSetIsDefault } from '../tokens.js';
import { h } from '../render.js';
import { formatDate } from '../dates.js';
import { openPalette } from '../palette.js';
import { openMedia } from '../media.js';
import { LOCALES } from '../state.js';
import { initI18n, getLang, LANGS } from '../i18n.js';
import { showStylesCard } from '../props/doc-styles.js';
import { fitText, pctLabel } from './fit.js';
import { keyOf } from './shortcut-list.js';
import { openShortcuts } from './shortcuts-ui.js';
import { openVizProject, listVizProjects } from '../vizsolo.js';
import { createBackup } from './backup.js';
import { isReadOnly } from '../writer.js';

/* Langue de l'interface (anglais par défaut) : sélecteur des réglages, renvoyé pour `declareMenus` */
export function initLang(ctx) {
  const langSel = h(
    'select',
    { 'aria-label': 'Langue' },
    Object.entries(LANGS).map(([k, l]) => h('option', { value: k, textContent: l })),
  );
  langSel.value = getLang();
  const i18n = initI18n(() => ctx.restructure());
  langSel.addEventListener('change', () => i18n.set(langSel.value));
  return langSel;
}

/* Menu Texte : gestes rapides sur le texte de tout le document (`doc.textSet`, voir tokens.js) ; le détail (taille exacte,
   interlignage, styles, « Appliquer aux ») est dans la fenêtre « Styles de paragraphe » ; l'interlignage aussi dans la carte Document. */
const SCALE_STEP = 0.05;
function textItems(ctx) {
  const cur = () => textSetOf(ctx.getDoc().textSet);
  const set = (patch) => {
    const doc = ctx.getDoc();
    doc.textSet = textSetOf({ ...textSetOf(doc.textSet), ...patch });
    ctx.restructure();
  };
  /* ±5 % sur la grille de 5 % (92,5 % → 90 % ou 95 %) */
  const stepScale = (dir) => {
    const n = cur().scale / SCALE_STEP,
      k = dir < 0 ? Math.ceil(n - 1e-6) - 1 : Math.floor(n + 1e-6) + 1;
    return Math.min(TEXT_SCALE_MAX, Math.max(TEXT_SCALE_MIN, Math.round(k * SCALE_STEP * 1000) / 1000));
  };
  const now = pctLabel(cur().scale);
  return [
    { label: 'Styles de paragraphe…', icon: 'typography', run: () => showStylesCard(ctx) },
    '-',
    { label: 'Ajuster pour tenir', icon: 'arrows-minimize', run: () => fitText(ctx) },
    {
      label: 'Réduire le texte',
      icon: 'text-decrease',
      hint: now,
      run: () => set({ scale: stepScale(-1) }),
      disabled: () => cur().scale <= TEXT_SCALE_MIN,
    },
    {
      label: 'Agrandir le texte',
      icon: 'text-increase',
      run: () => set({ scale: stepScale(1) }),
      disabled: () => cur().scale >= TEXT_SCALE_MAX,
    },
    '-',
    { label: 'Césure automatique partout', checked: () => cur().hyph, run: () => set({ hyph: !cur().hyph }) },
    {
      label: 'Réinitialiser le texte',
      icon: 'restore',
      run: () => set({ scale: 1, lead: 0, hyph: false, styles: {}, skip: [] }),
      disabled: () => textSetIsDefault(ctx.getDoc().textSet),
    },
  ];
}

/* Fichier / Édition / Texte / Affichage : menus de l'en-tête (rendus par js/shell.js, lus dans `window.FS_UI` par index.html) ;
   la langue est dans les réglages. Chaque menu ne garde que l'essentiel ; les listes (récents, zoom, densité, format des nombres)
   sont dans des sous-menus. Les menus restent sur l'accueil : sans document ouvert, ceux qui agissent sur la factsheet le disent. */
const MAX_RECENT_ITEMS = 10;
export function declareMenus({ ctx, history, historyUi, preview, spacing, hand, project, exporter, langSel, ws, home, tour }) {
  const when = (at) => formatDate(at, { year: false });
  const noDoc = () => !!(ws.empty && ws.empty());
  const backup = createBackup(ctx);
  /* depuis l'accueil, un geste qui ouvre un éditeur le referme d'abord (comme ses propres boutons) */
  const leaveHome = (fn) => () => {
    if (home && home.isOpen() && !noDoc()) home.close();
    fn();
  };
  /* l'accueil se ferme toujours : sans document, il revient à la fermeture de l'éditeur de dataviz (vizsolo.js) */
  const openViz = (id) => async () => {
    if (ws.busy()) return;
    if (home && home.isOpen()) home.close();
    await openVizProject(ctx, id);
    if (noDoc() && home && !document.querySelector('.ve')) home.show(); // type non choisi (Annuler) sans document : retour à l'accueil
  };
  /* Ouvrir récents : factsheets gardées dans ce navigateur et projets dataviz, les plus récents d'abord ; le reste est sur l'accueil */
  const recentItems = async () => {
    const sheets = ws.recentsOk()
      ? ws.recents().map((r) => ({
          at: r.at,
          label: r.name || 'Sans titre',
          icon: 'file-text',
          run: leaveHome(() => ws.openRecent(r.fileId)),
        }))
      : [];
    let vizs = [];
    try {
      vizs = (await listVizProjects()).map((p) => ({ at: p.at, label: p.name, icon: 'chart-bar', run: openViz(p.id) }));
    } catch (e) {
      quiet(e, 'menus:recents');
      /* projets dataviz illisibles : la liste garde les factsheets */
    }
    const all = [...sheets, ...vizs].sort((a, b) => (b.at || 0) - (a.at || 0));
    if (!all.length) return [{ label: 'Aucun projet récent', icon: 'clock', disabled: () => true }];
    return [
      ...all.slice(0, MAX_RECENT_ITEMS).map((x) => ({ ...x, hint: when(x.at) })),
      '-',
      { label: 'Tous les projets…', icon: 'layout-grid', run: () => home && home.show() },
    ];
  };
  /* menus qui agissent sur la factsheet : sans document ouvert, une ligne le dit et propose d'en créer une ; `all` garde la liste
     complète pour l'index de l'aide (helpindex.js), qui la montre grisée sur l'accueil */
  const docOnly = (items) => {
    const fn = () =>
      noDoc()
        ? [
            { label: 'Aucune factsheet ouverte', icon: 'info-circle', disabled: () => true },
            { label: 'Nouvelle factsheet', icon: 'file-plus', hint: keyOf('tabAdd'), run: project.newBlank },
          ]
        : typeof items === 'function'
          ? items()
          : items;
    fn.all = items;
    return fn;
  };
  const zoomItem = (label, v) => ({
    label,
    checked: () => preview.getZoom() === v,
    run: () => {
      preview.setZoom(v);
      preview.schedule();
    },
  });
  window.FS_UI = {
    menus: [
      {
        label: 'Fichier',
        items: () => [
          { label: 'Accueil', icon: 'home', run: () => home && home.show() },
          '-',
          { label: 'Nouvelle factsheet', icon: 'file-plus', hint: keyOf('tabAdd'), run: project.newBlank },
          /* projets dataviz (src/vizsolo.js) : des dataviz nommées, sans factsheet à remplir */
          { label: 'Nouveau projet dataviz…', icon: 'chart-bar', run: openViz(null) },
          { label: 'Ouvrir un fichier…', icon: 'folder-open', run: () => !ws.busy() && project.open() },
          { label: 'Ouvrir récents', icon: 'clock', items: recentItems },
          '-',
          { label: 'Enregistrer', icon: 'device-floppy', hint: keyOf('save'), run: () => ws.saveLocal(), disabled: noDoc },
          { label: 'Télécharger le fichier (.json)', icon: 'file-download', run: project.save, disabled: noDoc },
          /* un seul export : la fenêtre propose l'usage (impression, écran, personnalisé) et garde le dernier choisi */
          { label: 'Exporter en PDF…', icon: 'file-type-pdf', hint: keyOf('pdf'), run: () => exporter.openExport(), disabled: noDoc },
          '-',
          { label: 'Fermer l’onglet', icon: 'x', hint: keyOf('tabClose'), run: () => ws.close(), disabled: noDoc },
        ],
      },
      {
        label: 'Édition',
        items: docOnly([
          {
            label: 'Annuler l’action',
            icon: 'arrow-back-up',
            hint: keyOf('undo'),
            run: () => history.undo(),
            disabled: () => !history.canUndo(),
          },
          {
            label: 'Rétablir',
            icon: 'arrow-forward-up',
            hint: keyOf('redo'),
            run: () => history.redo(),
            disabled: () => !history.canRedo(),
          },
          { label: 'Historique des modifications…', icon: 'history', run: () => historyUi.toggleHistory() },
          '-',
          /* copier-coller de structure (editor/clip.js) : section, sous-section ou colonne sélectionnée, vers n'importe quel onglet */
          {
            label: 'Copier l’élément sélectionné',
            icon: 'clipboard-copy',
            hint: keyOf('copy'),
            run: () => ctx.clip.copy(),
            disabled: () => !ctx.clip.canCopy(),
          },
          { label: 'Coller l’élément', icon: 'clipboard-plus', hint: keyOf('paste'), run: () => ctx.clip.paste() },
          { label: 'Importer un élément (.json)…', icon: 'file-import', run: () => ctx.clip.pickFile(), disabled: noDoc },
          '-',
          { label: 'Couleurs du document…', icon: 'palette', run: () => openPalette(historyUi.histBtn, ctx) },
          { label: 'Médias importés…', icon: 'photo', run: () => openMedia(ctx) },
          /* images déjà gardées réencodées si cela gagne vraiment de la place (editor/compress-ui.js) */
          { label: 'Compresser les images…', icon: 'photo-down', run: () => ctx.compress.open() },
          {
            label: 'Format des nombres',
            icon: 'decimal',
            items: () =>
              Object.entries(LOCALES).map(([k, l]) => ({
                label: l,
                checked: () => ctx.getDoc().locale === k,
                run: () => {
                  ctx.getDoc().locale = k;
                  ctx.restructure();
                },
              })),
          },
        ]),
      },
      { label: 'Texte', items: docOnly(() => textItems(ctx)) },
      {
        label: 'Affichage',
        items: docOnly([
          {
            label: 'Zoom',
            icon: 'zoom-in',
            items: [
              zoomItem('Ajuster', 'fit'),
              zoomItem('50 %', '0.5'),
              zoomItem('75 %', '0.75'),
              zoomItem('100 %', '1'),
              zoomItem('200 %', '2'),
              zoomItem('400 %', '4'),
            ],
          },
          { label: 'Marges et espaces', icon: 'ruler-measure', checked: () => spacing.isOn(), run: () => spacing.toggle() },
          '-',
          { label: 'Outil main (Espace ou H)', icon: 'hand-stop', checked: () => hand.tool(), run: () => hand.toggle() },
          { label: 'Aperçu 3D', icon: '3d-cube-sphere', run: () => exporter.open3d() },
        ]),
      },
      /* aide : présente sur l'accueil comme dans l'éditeur (la touche ? ouvre la même fenêtre) ; recherche et centre d'aide :
         editor/helpsearch.js, editor/helpcenter.js (`ctx.help`, posé après la déclaration des menus) */
      {
        label: 'Aide',
        items: [
          { label: 'Rechercher…', icon: 'search', hint: keyOf('search'), run: () => ctx.help && ctx.help.openSearch() },
          { label: 'Centre d’aide', icon: 'lifebuoy', run: () => ctx.help && ctx.help.openCenter() },
          '-',
          { label: 'Raccourcis clavier', icon: 'keyboard', hint: keyOf('help'), run: () => openShortcuts() },
          /* la visite guidée parle de l'éditeur : sans document ouvert (accueil) ou en lecture seule, elle est grisée */
          {
            label: 'Visite guidée',
            icon: 'route',
            run: () => tour.start(),
            disabled: () => noDoc() || isReadOnly() || (home && home.isOpen()) || !!document.querySelector('.ve, .v3d'),
          },
        ],
      },
    ],
    center: historyUi.centerEl,
    settings: [{ title: 'Langue', node: langSel }, backup.settings],
    /* export et import des réglages (js/shell.js) : onglets, factsheets gardées et projets dataviz sont dans IndexedDB (backup.js) */
    exportData: backup.exportData,
    importData: backup.importData,
  };
}
