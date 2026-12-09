/* Propriétés du header : textes, couleurs, bibliothèque d'images, logo (4 versions). */
import { exportCard } from './export-card.js';
import { h, ico, headerImage } from '../render.js';
import { t } from '../i18n.js';
import { toneKeys } from '../tokens.js';
import { LOGO_VARIANTS, DEFAULT_LOGOS, DEFAULT_IMAGE_ID, newHeaderImage, useLogoFamily, useHeaderImage, HEADER_TEXT_Y } from '../state.js';
import { withAssets, logoFamilies } from '../assetlib.js';
import { assetBrowser } from './assetgrid.js';
import { importImage } from '../imgimport.js';
import { alertBox, confirmBox, promptBox } from '../dialogs.js';
import { rangeControl, resetButton } from '../controls.js';
import { pickHeaderBg, qualityText, analyzeHeaderImage, needPx } from '../headerbg.js';
import { openCard } from './kit.js';

/** Position verticale du texte dans le header : curseur de −40 à +40 px (0 = position d'origine), retour à 0 */
function textOffset(ctx, H) {
  const now = () => +H.textY || 0;
  const set = (v) => {
    if (!Number.isFinite(v) || v < -HEADER_TEXT_Y || v > HEADER_TEXT_Y) return; // saisie en cours (« - » avant « -12 ») : rien
    if (Math.round(v)) H.textY = Math.round(v);
    else delete H.textY;
    reset.refresh(now() === 0);
    ctx.changed();
  };
  const rg = rangeControl(
    h,
    'hdTextY',
    'Position verticale du texte',
    { min: -HEADER_TEXT_Y, max: HEADER_TEXT_Y, step: 1, unit: 'px' },
    now(),
    set,
  );
  const reset = resetButton(h, 'Position verticale du texte', () => {
    rg.set(0);
    set(0);
  });
  reset.refresh(now() === 0);
  return h(
    'div',
    { class: 'f' },
    h('div', { class: 'hint' }, h('label', { for: 'hdTextY', textContent: t('Position verticale du texte') }), reset),
    rg.node,
    h('p', {
      class: 'hint',
      textContent: t('En pixels : négatif = vers le haut, positif = vers le bas. L’image et le logo ne bougent pas.'),
    }),
  );
}

/* Logo : une famille (dossier de assets/logos/) et 4 versions de même taille ; une rangée de vignettes choisit celle qui s'affiche.
   Les logos d'origine (publiés dans le dépôt) ne se retirent pas : on peut charger une autre image à leur place, puis rétablir l'original. */
function logoPicker(k, H) {
  return withAssets(h('div'), (assets) => logoBody(k, H, assets));
}
function logoBody(k, H, assets) {
  const { ctx, field, struct } = k;
  const families = logoFamilies(assets),
    v = H.logoVariant,
    orig = (families.get(H.logoFamily) || {})[v] || DEFAULT_LOGOS()[v],
    custom = H.logos[v] !== orig;
  const names = [...families.keys()].sort((a, b) => a.localeCompare(b));
  if (!names.includes(H.logoFamily)) names.unshift(H.logoFamily);
  const famSel = h(
    'select',
    {
      onchange: (e) => {
        useLogoFamily(H, e.target.value, families.get(e.target.value) || {});
        ctx.restructure();
      },
    },
    names.map((f) => h('option', { value: f, textContent: f, selected: f === H.logoFamily })),
  );
  const versions = h(
    'div',
    { class: 'logorow' },
    Object.entries(LOGO_VARIANTS).map(([key, l]) =>
      h(
        'button',
        {
          type: 'button',
          class: 'imgtile' + (key === v ? ' on' : ''),
          title: `${t(l)} — ${t(H.logos[key] !== ((families.get(H.logoFamily) || {})[key] || DEFAULT_LOGOS()[key]) ? 'personnalisé' : 'original')}`,
          onclick: () => {
            H.logoVariant = key;
            ctx.restructure();
          },
        },
        h(
          'span',
          { class: 'imgtile-pic' + (key === 'white' || key === 'negative' ? ' dark' : '') },
          h('img', { src: H.logos[key], alt: '' }),
        ),
        h('span', { class: 'imgtile-name', textContent: t(l) }),
      ),
    ),
  );
  const inp = h('input', {
    type: 'file',
    accept: 'image/*',
    hidden: true,
    onchange: async () => {
      const f = inp.files[0];
      inp.value = '';
      if (!f) return;
      /* place du logo : 138 × 42 px, image entière (doc.css `.hd-logo`) */
      const r = await importImage(f, { scope: 'header', box: () => ({ w: 138, h: 42, fit: 'contain' }) });
      if (r.error) return alertBox(t('Image illisible.'));
      if (!r.src) return;
      H.logos[v] = r.src;
      ctx.restructure();
    },
  });
  return h(
    'div',
    {},
    field('Famille de logos', famSel),
    versions,
    h(
      'div',
      { class: 'f' },
      h('div', { class: 'hint', textContent: `Logo — ${t(LOGO_VARIANTS[v])}` }),
      h(
        'div',
        { class: 'row' },
        h('button', { type: 'button', textContent: 'Charger une autre image…', onclick: () => inp.click() }),
        custom
          ? h('button', {
              type: 'button',
              textContent: 'Rétablir l’original',
              onclick: struct(() => {
                H.logos[v] = orig;
              }),
            })
          : null,
        inp,
      ),
    ),
    h('p', { class: 'hint', textContent: 'Les 4 versions ont la même taille (138 × 42 px). PNG transparent ou SVG.' }),
  );
}

/* Images du header : une bibliothèque sans limite (on démarre avec deux), la vignette cliquée est affichée */
function imageLibrary(k, H) {
  const { ctx } = k;
  const cur = headerImage(H);
  const pick = (e) => async () => {
    const inp = e.input;
    const f = inp.files[0];
    inp.value = '';
    if (!f) return;
    /* place de l'image : 132 px de haut, 144 px de large au plus, image entière (doc.css `.hd-img`) */
    const r = await importImage(f, { scope: 'header', box: () => ({ w: 144, h: 132, fit: 'contain' }) });
    if (r.error) return alertBox(t('Image illisible.'));
    if (!r.src) return;
    e.img.src = r.src;
    H.imageId = e.img.id;
    ctx.restructure();
  };
  const rename = (img) => async () => {
    const n = await promptBox(t('Nom de l’image :'), img.name);
    if (n && n.trim()) {
      img.name = n.trim();
      ctx.restructure();
    }
  };
  const remove = (img) => async () => {
    if (!(await confirmBox(t('Supprimer cette image ?'), { ok: t('Supprimer'), danger: true }))) return;
    H.images.splice(H.images.indexOf(img), 1);
    if (H.imageId === img.id) H.imageId = H.images[0].id;
    ctx.restructure();
  };
  const tile = (img) => {
    const inp = h('input', { type: 'file', accept: 'image/*', hidden: true });
    inp.addEventListener('change', pick({ input: inp, img }));
    return h(
      'div',
      { class: 'imgtile' + (cur && cur.id === img.id ? ' on' : '') },
      h(
        'button',
        {
          type: 'button',
          class: 'imgtile-pic',
          title: img.name,
          onclick: () => {
            H.imageId = img.id;
            ctx.restructure();
          },
        },
        img.src ? h('img', { src: img.src, alt: '' }) : h('span', { textContent: 'Pas d’image' }),
      ),
      h('div', { class: 'imgtile-name', textContent: img.id === DEFAULT_IMAGE_ID ? t('Image par défaut') : img.name }),
      img.id === DEFAULT_IMAGE_ID
        ? null
        : h(
            'div',
            { class: 'row imgtile-act' },
            h(
              'button',
              { type: 'button', class: 'mini', title: img.src ? 'Remplacer…' : 'Importer…', onclick: () => inp.click() },
              ico('upload'),
            ),
            h('button', { type: 'button', class: 'mini', title: 'Renommer', onclick: rename(img) }, ico('pencil')),
            h('button', { type: 'button', class: 'mini danger', title: 'Supprimer', onclick: remove(img) }, ico('x')),
          ),
      inp,
    );
  };
  const add = () => {
    const n = newHeaderImage(H.images.length + 1);
    H.images.push(n);
    H.imageId = n.id;
    ctx.restructure();
  };
  return h(
    'div',
    { class: 'f' },
    h('div', { class: 'hint', textContent: 'Image affichée (132 px de haut, largeur selon l’image) — choisissez dans la bibliothèque :' }),
    h(
      'div',
      { class: 'imggrid' },
      H.images.map(tile),
      h('button', { type: 'button', class: 'imgtile-add', onclick: add }, ico('plus'), h('span', { textContent: 'Ajouter une image' })),
    ),
    h('div', { class: 'hint', textContent: t('Bibliothèque du dépôt (assets/header/) :') }),
    withAssets(h('div'), (assets) =>
      assetBrowser({
        doc: k.doc,
        assets,
        kinds: ['header'],
        open: true,
        isOn: (e) => !!cur && cur.src === e.path,
        onPick: (e) =>
          e.local
            ? null
            : () => {
                useHeaderImage(H, e.path, e.stem);
                ctx.restructure();
              },
      }),
    ),
  );
}

/* Image de fond du header : importée (contrôle de définition, headerbg.js), cadrage vertical, retrait */
function bgImageBody(k, H) {
  const { ctx } = k,
    img = H.bgImage;
  const choose = async () => {
    if (await pickHeaderBg(H)) {
      openCard('header', 'hd-bgimg'); // la carte s'ouvre : qualité et cadrage de l'image
      ctx.restructure();
    }
  };
  if (!img)
    return [
      h('p', {
        class: 'hint',
        textContent: `${t('Image recadrée sur tout le header, sous le texte. Pour l’impression (300 ppp) : au moins')} ${needPx().w} × ${needPx().h} px.`,
      }),
      h(
        'button',
        { type: 'button', class: 'pp-btn', onclick: choose },
        ico('upload'),
        h('span', { textContent: t('Importer une image…') }),
      ),
    ];
  const a = analyzeHeaderImage(img.w, img.h);
  const now = () => H.bgPos ?? 50;
  const set = (v) => {
    if (!Number.isFinite(v) || v < 0 || v > 100) return;
    if (Math.round(v) !== 50) H.bgPos = Math.round(v);
    else delete H.bgPos;
    reset.refresh(now() === 50);
    ctx.changed();
  };
  const rg = rangeControl(h, 'hdBgPos', 'Cadrage vertical', { min: 0, max: 100, step: 1, unit: '%' }, now(), set);
  const reset = resetButton(h, 'Cadrage vertical', () => {
    rg.set(50);
    set(50);
  });
  reset.refresh(now() === 50);
  return [
    h('div', { class: 'hdbg-thumb' }, h('img', { src: img.src, alt: '', style: { objectPosition: `50% ${now()}%` } })),
    h('p', { class: 'hint hdbg-q' + (a.ok ? '' : ' warn'), textContent: qualityText(img) }),
    h(
      'div',
      { class: 'f' },
      h('div', { class: 'hint' }, h('label', { for: 'hdBgPos', textContent: t('Cadrage vertical') }), reset),
      rg.node,
    ),
    h(
      'div',
      { class: 'row' },
      h('button', { type: 'button', class: 'pp-btn', onclick: choose }, ico('replace'), h('span', { textContent: t('Remplacer…') })),
      h(
        'button',
        {
          type: 'button',
          class: 'pp-btn danger',
          onclick: async () => {
            if (!(await confirmBox(t('Retirer l’image de fond du header ?'), { ok: t('Retirer'), danger: true }))) return;
            delete H.bgImage;
            delete H.bgImageOn;
            delete H.bgPos;
            ctx.restructure();
          },
        },
        ico('trash'),
        h('span', { textContent: t('Retirer') }),
      ),
    ),
  ];
}

export function headerPanel(k) {
  const { doc, root, title, card, text, swatches, sumColor } = k;
  const H = doc.header;
  title('Header', [], { icon: 'layout-navbar', pill: t('En-tête') });
  root.append(
    card('hd-text', 'typography', t('Texte'), [
      text(H, 'overline', 'Surtitre'),
      text(H, 'title', 'Titre du header'),
      text(H, 'subtitle', 'Sous-titre du header'),
      textOffset(k.ctx, H),
    ]),
    card(
      'hd-colors',
      'palette',
      t('Couleurs'),
      [swatches('Couleur de fond', H, 'bg', toneKeys(doc)), swatches('Couleur du texte', H, 'fg', toneKeys(doc))],
      null,
      sumColor(H.bg),
    ),
    card('hd-bgimg', 'photo-scan', t('Image de fond'), bgImageBody(k, H), {
      on: !!(H.bgImageOn && H.bgImage),
      set: () => {
        if (H.bgImage) H.bgImageOn = !H.bgImageOn;
        else
          pickHeaderBg(H).then((ok) => {
            if (!ok) return;
            openCard('header', 'hd-bgimg');
            k.ctx.restructure();
          }); // pas encore d'image : l'interrupteur propose d'en importer une
      },
    }),
    card('hd-image', 'photo', t('Image'), [imageLibrary(k, H)], {
      on: H.showImage,
      set: () => {
        H.showImage = !H.showImage;
      },
    }),
    card('hd-logo', 'certificate', t('Logo'), [logoPicker(k, H)], {
      on: H.showLogo,
      set: () => {
        H.showLogo = !H.showLogo;
      },
    }),
    exportCard(k, 'header'),
  );
}
