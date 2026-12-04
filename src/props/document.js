/* Propriétés du document (rien de sélectionné) : nom, espacement, typographie, format des nombres, couleurs. */
import { h } from '../render.js';
import { t } from '../i18n.js';
import { rangeControl, resetButton } from '../controls.js';
import { DENSITIES, textSetOf } from '../tokens.js';
import { buildPalette } from '../palette.js';
import { convertDocNumbers } from '../table/tabular.js';
import { LOCALES, useLogoFamily, useHeaderImage } from '../state.js';
import { withAssets, logoFamilies, logoVariantOf } from '../assetlib.js';
import { assetBrowser, assetDialog, localEntries } from './assetgrid.js';
import { gridControls, gridColorPick, gridOf, GRID_INTRO } from '../vizgrid.js';
import { helpBtn } from '../help.js';
import { gridDemo } from '../griddemo.js';
import { richSelect } from '../colorselect.js';
import { paletteOptions } from '../editor.js';

export function documentPanel(k) {
  const { doc, ctx, root, title, card, field, pair, switchRow, struct, text } = k;
  const toggle = (key) => () => {
    doc[key] = !doc[key];
  };
  const leadOf = { lead: String(textSetOf(doc.textSet).lead) };
  /* Taille de tous les textes (menu Texte, `doc.textSet.scale`) : curseur de 80 à 120 % ; une taille hors de cette plage
     (fenêtre des styles) reste affichée dans le champ. Le glissé se regroupe en une étape d'historique (`ctx.changed`). */
  const textScale = () => {
    const pctNow = () => Math.round(textSetOf(doc.textSet).scale * 1000) / 10;
    const setScale = (v) => {
      if (!(v >= 50 && v <= 150)) return; // saisie en cours (« 9 » avant « 95 ») : rien
      doc.textSet = textSetOf({ ...textSetOf(doc.textSet), scale: v / 100 });
      reset.refresh(pctNow() === 100);
      ctx.changed();
    };
    const rg = rangeControl(h, 'docTextScale', 'Taille du texte', { min: 80, max: 120, step: 1, unit: '%' }, pctNow(), setScale);
    const reset = resetButton(h, 'Taille du texte', () => {
      rg.set(100);
      setScale(100);
    });
    reset.refresh(pctNow() === 100);
    return h(
      'div',
      { class: 'f doc-scale' },
      h('div', { class: 'hint' }, h('label', { for: 'docTextScale', textContent: t('Taille du texte') }), reset),
      rg.node,
    );
  };
  const densities = Object.fromEntries(Object.entries(DENSITIES).map(([key, d]) => [key, t(d.label)]));
  const localeSelect = () => {
    const s = h(
      'select',
      {
        onchange: (e) => {
          const before = doc.locale || 'en-GB';
          doc.locale = e.target.value;
          convertDocNumbers(doc, before, doc.locale); // les nombres des tableaux suivent la nouvelle convention
          ctx.restructure();
        },
      },
      Object.entries(LOCALES).map(([v, l]) => h('option', { value: v, textContent: l })),
    );
    s.value = doc.locale || 'en-GB';
    return s;
  };

  /* la palette est dans le panneau lui-même ; elle se redessine seule après un ajout, un import ou une suppression */
  const paletteBox = () => {
    const box = h('div');
    const draw = () => box.replaceChildren(buildPalette(ctx, draw));
    draw();
    return box;
  };

  /* toutes les images : celles du dépôt (assets/) et celles qui ne sont que dans ce navigateur (marquées) */
  const imagesBox = () => {
    const H = doc.header;
    const browser = (assets, done, open) =>
      assetBrowser({
        doc,
        assets,
        open,
        isOn: (e) =>
          e.kind === 'logos'
            ? H.logoFamily === e.folder && logoVariantOf(e.stem) === H.logoVariant
            : e.kind === 'header'
              ? !!H.images.find((i) => i.id === H.imageId && i.src === e.path)
              : false,
        onPick: (e) => {
          if (e.local) return null;
          if (e.kind === 'logos')
            return () => {
              useLogoFamily(H, e.folder, logoFamilies(assets).get(e.folder) || {});
              done();
              ctx.restructure();
            };
          if (e.kind === 'header')
            return () => {
              useHeaderImage(H, e.path, e.stem);
              done();
              ctx.restructure();
            };
          return null; /* images du corps : choisies dans la colonne image */
        },
      });
    return withAssets(h('div'), (assets) => {
      const nLocal = ['logos', 'header', 'others'].reduce((n, kd) => n + localEntries(doc, kd).length, 0);
      return h(
        'div',
        {},
        h('p', {
          class: 'hint',
          textContent: t('Logo ou image du header : un clic l’applique. Les images du corps se choisissent dans la colonne image.'),
        }),
        browser(assets, () => {}),
        nLocal
          ? h('p', {
              class: 'hint',
              textContent: t(
                'L’icône nuage barré marque une image qui n’est que dans ce navigateur : déposez-la dans assets/ sur GitHub pour la conserver.',
              ),
            })
          : null,
        h('button', {
          type: 'button',
          textContent: t('Parcourir…'),
          onclick: () => assetDialog(t('Images du document'), (close) => browser(assets, close, true)),
        }),
      );
    });
  };

  /* grilles de toutes les dataviz du document (vizgrid.js) : un choix s'écrit tout de suite dans chacune, un pas d'historique */
  const gridBox = () => {
    const vizs = () =>
      doc.sections.flatMap((sec) => sec.subs.flatMap((sub) => sub.cols.filter((c) => c.type === 'viz' && c.viz).map((c) => c.viz)));
    doc.vizGrid = gridOf(doc.vizGrid);
    const rows = gridControls({
      h,
      t,
      vizs,
      store: doc.vizGrid,
      done: () => ctx.restructure(),
      palOpts: paletteOptions(doc),
      colorPick: gridColorPick({ h, t, richSelect }),
    });
    return [
      h(
        'p',
        { class: 'hint vg-intro' },
        t('S’applique tout de suite à toutes les dataviz à grille du document et aux nouvelles ; chacune reste réglable à part.'),
        helpBtn('Grilles des dataviz', GRID_INTRO, () => gridDemo('all')),
      ),
      /* jamais un bouton (choix de couleur) dans un <label> : rangées en div */
      ...rows.map((r) =>
        h(
          'div',
          { class: 'f', 'data-grid-row': r.k },
          h(
            'div',
            { class: 'hint' },
            t(r.label),
            helpBtn(r.label, r.help, () => gridDemo(r.k)),
          ),
          r.node,
        ),
      ),
    ];
  };

  title(doc.name || 'Document', [], { icon: 'file-text', pill: t('Document') });
  root.append(
    card(
      'doc-main',
      'file-text',
      t('Document'),
      [
        field(
          'Nom du fichier',
          h('input', {
            type: 'text',
            value: doc.name || '',
            oninput: (e) => {
              doc.name = e.target.value;
              ctx.changed();
            },
          }),
        ),
        pair(
          'Espacement',
          doc,
          'density',
          densities,
          struct(() => {}),
        ),
        textScale(),
        /* crans d'interlignage de tout le document (menu Texte › Styles de paragraphe, `doc.textSet.lead`) */
        pair(
          'Interlignage',
          leadOf,
          'lead',
          { 0: t('Normal'), '-1': t('Serré'), '-2': t('Très serré') },
          struct(() => (doc.textSet = textSetOf({ ...textSetOf(doc.textSet), lead: +leadOf.lead }))),
        ),
      ],
      null,
      doc.name || '',
    ),
    card(
      'doc-footer',
      'layout-bottombar',
      t('Pied de page'),
      [
        text(doc.footer, 'recto', 'Pied de page du recto'),
        text(doc.footer, 'verso', 'Pied de page du verso'),
        h('p', { class: 'hint', textContent: t('Dans la marge basse de chaque page, au style Source. Vide = pas de pied de page.') }),
      ],
      null,
      [doc.footer.recto, doc.footer.verso].some((x) => x && x.trim()) ? t('Défini') : t('Aucun'),
    ),
    card('doc-colors', 'palette', t('Couleurs du document'), [paletteBox()]),
    card('doc-images', 'photos', t('Images du document'), [imagesBox()]),
    card('doc-grids', 'grid-dots', t('Grilles des dataviz'), gridBox()),
    card('doc-advanced', 'adjustments', t('Options avancées'), [
      switchRow('Typographie française', !!doc.frTypo, toggle('frTypo')),
      switchRow('Ordinaux et fractions', !!doc.ordinals, toggle('ordinals')),
      switchRow('Texte ajusté (veuves, orphelines)', !!doc.wrapFix, toggle('wrapFix')),
      h('p', {
        class: 'hint',
        textContent: t(
          'Typographie française : espaces insécables avant ; : ! ? % et dans les guillemets. Ordinaux : 1er, 2e en exposant, ½. Texte ajusté : pas de mot seul en dernière ligne, titres équilibrés.',
        ),
      }),
      field('Format des nombres', localeSelect()),
    ]),
    h('p', {
      class: 'hint',
      textContent: t('Sélectionnez un élément dans la structure (à gauche) ou sur la page pour modifier ses propriétés.'),
    }),
  );
}
