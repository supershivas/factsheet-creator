/* Labo : propositions pour le TEXTE (rien n'est branché dans l'éditeur ; données d'exemple en dur, rien lu ni écrit).
   Deux sujets encore à l'essai (les sujets adoptés — styles, police et taille, options avancées, listes, panneau texte — ont été
   retirés le 2026-12-15, v1.26.1 ; ils sont branchés dans l'éditeur) :
   - « Barre de texte »      : gagner de la place dans le panneau (hauteurs mesurées en direct) ;
   - « Pistes à ajouter »    : styles et options qui manquent, à retenir ou non.
   La variante A reproduit l'état actuel. */
import { h } from './render.js';
import { t } from './i18n.js';

const ic = (n) => h('i', { class: 'ti ti-' + n });
const FAM = { sans: '"Source Sans 3", "Source Sans Pro", sans-serif', serif: '"Source Serif 4", "Source Serif Pro", serif' };
const PX = 4 / 3; // 1 pt = 1,333 px ; l'app compte l'interlignage en px, la mise en page se pense en pt
const lhAuto = (pt) => Math.ceil((pt * PX * 1.3) / 3) * 3; // interlignage automatique : ~130 %, arrondi à la grille de 3 px (12 pt → 21 px)

/* ---------- Catalogue de styles : f famille, s taille (pt), lh interlignage (px), w graisse, it italique, up capitales, ls tracking (‰ em) ---------- */
const ST = {
  h1: { n: 'Titre 1', g: 'Titres', f: 'sans', s: 21, lh: 33, w: 700 },
  h2: { n: 'Titre 2', g: 'Titres', f: 'sans', s: 14, lh: 24, w: 700 },
  lead: { n: 'Chapeau', g: 'Titres', f: 'serif', s: 14, lh: 24, w: 400, nw: true },
  body: { n: 'Texte', g: 'Texte', f: 'sans', s: 12, lh: 21, w: 400 },
  bold: { n: 'Texte gras', g: 'Texte', f: 'sans', s: 12, lh: 21, w: 700, nw: true },
  small: { n: 'Texte petit', g: 'Texte', f: 'sans', s: 10, lh: 15, w: 400, nw: true },
  quote: { n: 'Citation', g: 'Texte', f: 'sans', s: 14, lh: 24, w: 400, it: true, rule: true, nw: true },
  cap: { n: 'Légende', g: 'Annotations', f: 'sans', s: 8, lh: 15, w: 600 },
  label: { n: 'Étiquette', g: 'Annotations', f: 'sans', s: 8, lh: 15, w: 700, up: true, ls: 80, nw: true },
  source: { n: 'Source', g: 'Annotations', f: 'sans', s: 8, lh: 12, w: 400, it: true, nw: true },
  note: { n: 'Note', g: 'Annotations', f: 'sans', s: 8, lh: 12, w: 400, nw: true },
  fig: { n: 'Chiffre clé', g: 'Chiffres', f: 'serif', s: 24, lh: 36, w: 700 },
  figsm: { n: 'Chiffre clé (petit)', g: 'Chiffres', f: 'serif', s: 18, lh: 24, w: 700 },
};
const CURRENT = ['body', 'h1', 'h2', 'cap', 'fig', 'figsm']; // les six styles d'aujourd'hui
/* style CSS d'un paragraphe : le style + ses réglages propres (p.o) */
function cssOf(p, scale = 1) {
  const s = ST[p.st],
    o = p.o || {},
    f = o.f || s.f,
    size = o.s || s.s;
  const lh = o.lh != null ? o.lh : o.s ? lhAuto(o.s) : s.lh;
  const css = {
    fontFamily: FAM[f],
    fontSize: size * scale + 'pt',
    lineHeight: lh * scale + 'px',
    fontWeight: String(s.w),
    fontStyle: (o.it ?? s.it) ? 'italic' : 'normal',
    textTransform: s.up ? 'uppercase' : 'none',
    letterSpacing: (o.ls ?? s.ls ?? 0) / 1000 + 'em',
    fontKerning: o.kern === 'none' ? 'none' : 'normal',
    hyphens: o.hyph ? 'auto' : 'manual',
    textAlign: o.align || 'left',
    textIndent: (o.indent || 0) + 'px',
    marginTop: (o.before || 0) + 'px',
    marginBottom: (o.after || 0) + 'px',
  };
  return css;
}
/* ---------- état par défaut ---------- */
export const barOpts = () => ({ bold: false });
export const ideasOpts = () => ({ keep: {} });

/* ---------- briques ---------- */
const card = (icon, name, body, extra) =>
  h(
    'section',
    { class: 'pp-card tx-card' },
    h('div', { class: 'pp-card-h' }, ic(icon), h('b', { textContent: name }), h('span', { class: 'pp-sp' }), extra),
    h('div', { class: 'pp-body' }, [body].flat(Infinity)),
  );
const sw = (on, fn) =>
  h('button', {
    type: 'button',
    role: 'switch',
    'aria-checked': String(!!on),
    class: 'pp-switch' + (on ? ' on' : ''),
    onclick: (e) => {
      const b = e.currentTarget;
      b.classList.toggle('on');
      fn(b.classList.contains('on'));
    },
  });
const hint = (t) => h('p', { class: 'tx-hint', textContent: t });

const frame = (...kids) => h('div', { class: 'tx' }, ...kids);

/* éditeur riche factice (barre + zone de saisie) */
const richMock = (o, { compact, burger, onBurger, noBar } = {}) => {
  const b = (i, t, on) =>
    h(
      'button',
      { type: 'button', class: 'tx-tb' + (on ? ' on' : ''), title: t, 'aria-label': t },
      typeof i === 'string' && i.startsWith('ti-') ? ic(i.slice(3)) : i,
    );
  const sel = h(
    'select',
    { class: 'tx-sel', 'aria-label': 'Style de paragraphe' },
    Object.keys(ST)
      .filter((k) => CURRENT.includes(k))
      .map((k) => h('option', { value: k, textContent: ST[k].n, selected: k === o.paras[o.sel].st })),
  );
  const bar = noBar
    ? null
    : h(
        'div',
        { class: 'tx-bar' + (compact ? ' compact' : '') },
        sel,
        b(h('b', { textContent: 'B' }), 'Gras'),
        b(h('i', { textContent: 'I' }), 'Italique'),
        b(h('u', { textContent: 'U' }), 'Souligné'),
        compact ? b('ti-dots', 'Exposant, indice…') : [b('x²', 'Exposant'), b('x₂', 'Indice')],
        b('ti-list', 'Liste à puces'),
        burger
          ? h(
              'button',
              { type: 'button', class: 'tx-tb burger', title: 'Options avancées', 'aria-label': 'Options avancées', onclick: onBurger },
              ic('menu-2'),
            )
          : null,
      );
  const area = h('div', { class: 'tx-area' + (compact ? ' compact' : ''), textContent: o.paras[o.sel].t });
  return h(
    'div',
    { class: 'tx-rich' },
    bar,
    area,
    compact ? null : h('div', { class: 'tx-hint', textContent: 'Entrée = nouveau paragraphe · Maj + Entrée = retour à la ligne' }),
  );
};

/* =====================================================================
   1. STYLES DE TEXTE
   ===================================================================== */
let heights = null;
function measure() {
  if (heights) return heights;
  const probe = h('div', { class: 'tx', style: { position: 'absolute', left: '-9999px', top: 0, visibility: 'hidden' } });
  document.body.append(probe);
  heights = {};
  ['a', 'b', 'c'].forEach((V) => {
    const n = barPanel(
      V,
      { paras: [{ st: 'body', t: 'Depuis 2021, l’Union finance des équipements et des formations pour ses partenaires.' }], sel: 0 },
      true,
    );
    probe.replaceChildren(n);
    heights[V] = Math.round(n.getBoundingClientRect().height);
  });
  probe.remove();
  return heights;
}
function barPanel(V, o, bare) {
  const body =
    V === 'a' ? richMock(o) : V === 'b' ? richMock(o, { compact: true, burger: true }) : richMock(o, { noBar: true, compact: true });
  const n = h('aside', { class: 'tx-panel' }, card('typography', 'Texte', [body]));
  return bare ? n : n;
}
export function renderBar(o, v, repaint) {
  const V = v.style,
    H = measure(),
    cur = H[V];
  const oo = { paras: [{ st: 'body', t: 'Depuis 2021, l’Union finance des équipements et des formations pour ses partenaires.' }], sel: 0 };
  const floating =
    V === 'c'
      ? h(
          'div',
          { class: 'tx-float' },
          ['B', 'I', 'U'].map((l) =>
            h('button', { type: 'button', class: 'tx-tb' + (l === 'B' ? ' on' : '') }, h(l === 'B' ? 'b' : l === 'I' ? 'i' : 'u', {}, l)),
          ),
          h('span', { class: 'tx-vr' }),
          ic('list'),
          ic('list-numbers'),
          h('span', { class: 'tx-vr' }),
          ic('menu-2'),
        )
      : null;
  const para = h(
    'div',
    { class: 'tx-page small' },
    h('div', { class: 'tx-p', style: cssOf({ st: 'h2' }) }, 'Trois priorités'),
    h(
      'div',
      { class: 'tx-blk' },
      floating,
      h(
        'div',
        { class: 'tx-p', style: cssOf({ st: 'body' }) },
        'Depuis 2021, l’Union finance des ',
        h('mark', {}, 'équipements et des formations'),
        ' pour ses partenaires.',
      ),
    ),
  );
  const rows = [
    ['a', 'Actuelle'],
    ['b', 'Compacte'],
    ['c', 'Volante'],
  ].map(([k, l]) =>
    h(
      'div',
      { class: 'tx-m' + (k === V ? ' on' : '') },
      h('span', { textContent: l }),
      h('b', { textContent: H[k] + ' px' }),
      k === 'a' ? h('em', { textContent: 'référence' }) : h('em', { textContent: `−${Math.round((1 - H[k] / H.a) * 100)} %` }),
    ),
  );
  return frame(
    h(
      'div',
      { class: 'tx-pagewrap' },
      h('div', { class: 'tx-cap', textContent: 'Hauteur occupée par la carte « Texte » (mesurée)' }),
      h('div', { class: 'tx-meter' }, rows),
      para,
    ),
    barPanel(V, oo),
  );
}

/* =====================================================================
   6. PISTES À AJOUTER
   ===================================================================== */
const S = 'font-size:10pt;line-height:15px;margin:0';
const IDEAS = {
  a: [
    {
      id: 'justify',
      icon: 'align-justified',
      t: 'Justifié + césure',
      d: 'Alignement justifié avec coupure des mots (français) : colonnes étroites sans « rivières ».',
      c: 'S',
      pdf: true,
      ex: `<p lang="fr" style="${S};text-align:justify;hyphens:auto">Les opérations civiles et militaires financées par l’enveloppe sont contrôlées chaque année par le Conseil.</p>`,
    },
    {
      id: 'indent',
      icon: 'indent-increase',
      t: 'Retrait de première ligne',
      d: 'Pour les textes longs ; remplace l’espace entre paragraphes.',
      c: 'S',
      pdf: true,
      ex: `<p style="${S};text-indent:18px">Depuis 2021, l’Union finance des équipements.<br>Le contrôle est annuel.</p>`,
    },
    {
      id: 'quote',
      icon: 'quote',
      t: 'Citation à filet',
      d: 'Filet vertical de la couleur d’accent à gauche d’une citation ; style « Citation » du catalogue.',
      c: 'S',
      pdf: true,
      ex: `<p style="${S};border-left:2px solid var(--c-blue);padding-left:9px;font-style:italic;font-size:12pt;line-height:21px">« Une affaire de confiance. »</p>`,
    },
    {
      id: 'drop',
      icon: 'letter-a',
      t: 'Lettrine',
      d: 'Première lettre agrandie sur deux ou trois lignes, pour ouvrir un texte.',
      c: 'M',
      pdf: false,
      ex: `<p style="${S}"><span style="float:left;font:700 30pt/30px 'Source Serif 4',serif;margin:2px 5px 0 0;color:var(--c-blue)">D</span>epuis 2021, l’Union finance des équipements et des formations pour ses partenaires.</p>`,
    },
    {
      id: 'rule',
      icon: 'separator',
      t: 'Filet avant / après',
      d: 'Un filet de 0,5 pt au-dessus d’un titre ou sous une source.',
      c: 'S',
      pdf: true,
      ex: `<div style="border-top:.5pt solid var(--c-blue);padding-top:6px;${S};font-weight:700">Trois priorités</div>`,
    },
    {
      id: 'cols',
      icon: 'columns-2',
      t: 'Texte sur 2 colonnes',
      d: 'Un long texte réparti sur deux colonnes dans une seule colonne de grille.',
      c: 'M',
      pdf: false,
      ex: `<p style="${S};column-count:2;column-gap:12px">Depuis 2021, l’Union finance des équipements et des formations pour ses partenaires, de l’Ukraine à l’Afrique.</p>`,
    },
  ],
  b: [
    {
      id: 'color',
      icon: 'palette',
      t: 'Couleur du texte',
      d: 'Une couleur de la palette du document pour un mot ou une phrase (pas seulement le bloc).',
      c: 'M',
      pdf: true,
      ex: `<p style="${S}">Le chiffre à retenir : <b style="color:var(--c-blue)">+ 64 %</b> en trois ans.</p>`,
    },
    {
      id: 'mark',
      icon: 'highlight',
      t: 'Surlignage',
      d: 'Fond de teinte (20 % de la couleur) derrière une expression.',
      c: 'M',
      pdf: true,
      ex: `<p style="${S}">À <span style="background:var(--c-tint-sky);padding:0 2px">retenir absolument</span> pour la suite.</p>`,
    },
    {
      id: 'caps',
      icon: 'letter-case-upper',
      t: 'Capitales / petites capitales',
      d: 'Casse au choix pour une sélection : MAJUSCULES, petites capitales.',
      c: 'S',
      pdf: true,
      ex: `<p style="${S}">Union européenne — <span style="font-variant:small-caps;font-size:11pt">Union européenne</span></p>`,
    },
    {
      id: 'strike',
      icon: 'strikethrough',
      t: 'Barré',
      d: 'Texte barré (valeur remplacée, ancienne version).',
      c: 'S',
      pdf: true,
      ex: `<p style="${S}"><s>2023</s> 2024</p>`,
    },
    {
      id: 'nums',
      icon: 'numbers',
      t: 'Chiffres tabulaires',
      d: 'Chiffres de même largeur pour aligner des colonnes de nombres ; ou chiffres elzéviriens dans le texte.',
      c: 'S',
      pdf: true,
      ex: `<p style="${S};font-variant-numeric:tabular-nums">1 111<br>8 888<br>2 024</p>`,
    },
    {
      id: 'lig',
      icon: 'ligature',
      t: 'Ligatures',
      d: 'Activer ou couper fi, fl, ff (utile dans les titres au tracking élargi).',
      c: 'S',
      pdf: false,
      ex: `<p style="${S};font-size:14pt">fi fl ff <span style="font-variant-ligatures:none">fi fl ff</span></p>`,
    },
    {
      id: 'link',
      icon: 'link',
      t: 'Lien',
      d: 'Texte cliquable (souligné, couleur d’accent), conservé dans le PDF.',
      c: 'M',
      pdf: false,
      ex: `<p style="${S}">Voir <u style="color:var(--c-blue)">eeas.europa.eu</u></p>`,
    },
    {
      id: 'ord',
      icon: 'superscript',
      t: 'Ordinaux et fractions',
      d: '1ᵉʳ, 2ᵉ, ½ : mise en forme typographique automatique.',
      c: 'S',
      pdf: true,
      ex: `<p style="${S}">1<sup>er</sup> janvier · 2<sup>e</sup> trimestre · ½</p>`,
    },
  ],
  c: [
    {
      id: 'fr',
      icon: 'language',
      t: 'Typographie française automatique',
      d: 'Espace insécable fine avant ; : ! ? et %, guillemets « » avec espaces : plus de « : » seul en début de ligne.',
      c: 'S',
      pdf: true,
      ex: `<p style="${S}">Résultat : 64 % de « oui » !</p>`,
    },
    {
      id: 'wrap',
      icon: 'text-wrap',
      t: 'Veuves, orphelines, titres équilibrés',
      d: 'Pas de mot seul sur la dernière ligne ; titres répartis également sur leurs lignes.',
      c: 'S',
      pdf: true,
      ex: `<p style="${S};font-weight:700;font-size:14pt;line-height:21px;text-wrap:balance">La Facilité européenne pour la paix</p>`,
    },
    {
      id: 'styles',
      icon: 'typography',
      t: 'Styles du document modifiables',
      d: 'Changer « Texte » ou « Source » une fois pour tous les paragraphes (comme dans InDesign) ; réglages avancés mémorisés par style.',
      c: 'L',
      pdf: true,
      ex: `<p style="${S}">Texte <b>12/15,75</b> → <b>11/15</b> partout</p>`,
    },
    {
      id: 'fit',
      icon: 'arrows-minimize',
      t: 'Ajuster le texte au cadre',
      d: 'Réduit le corps (de 0,5 pt en 0,5 pt, jusqu’à une limite) pour que le texte tienne : l’« optimisation de l’espace ».',
      c: 'M',
      pdf: true,
      ex: `<p style="${S}">Débordement → <b>12 pt</b> devient <b>11,5 pt</b></p>`,
    },
    {
      id: 'footnote',
      icon: 'asterisk',
      t: 'Appels de note et sources numérotées',
      d: 'Exposant numéroté dans le texte, note correspondante en bas de page (style « Note »).',
      c: 'L',
      pdf: true,
      ex: `<p style="${S}">Selon le Conseil<sup>1</sup>…<br><span style="font-size:8pt;line-height:12px">1. Conseil de l’UE, 2024.</span></p>`,
    },
    {
      id: 'find',
      icon: 'replace',
      t: 'Rechercher / remplacer',
      d: 'Dans tout le document, avec respect de la casse en option.',
      c: 'M',
      pdf: true,
      ex: `<p style="${S}">« FEP » → « Facilité européenne pour la paix »</p>`,
    },
    {
      id: 'count',
      icon: 'abc',
      t: 'Compteur de caractères',
      d: 'Nombre de caractères et de mots sous chaque bloc ; limite indicative par type de bloc.',
      c: 'S',
      pdf: true,
      ex: `<p style="${S}">212 caractères · 34 mots</p>`,
    },
  ],
};
export function renderIdeas(o, v, repaint) {
  const items = IDEAS[v.style],
    n = Object.values(o.keep).filter(Boolean).length;
  const lab = { S: 'Rapide', M: 'Moyen', L: 'Gros chantier' };
  return h(
    'div',
    { class: 'tx-ideas' },
    h(
      'div',
      { class: 'tx-sum' },
      ic('checklist'),
      h('b', { textContent: `${n} retenue${n > 1 ? 's' : ''}` }),
      h('span', {
        textContent:
          'Activer l’interrupteur pour celles que vous voulez ; le choix reste dans ce navigateur seulement le temps de la visite.',
      }),
    ),
    h(
      'div',
      { class: 'tx-igrid' },
      items.map((it) =>
        h(
          'article',
          { class: 'tx-idea' + (o.keep[it.id] ? ' on' : '') },
          h(
            'div',
            { class: 'tx-ih' },
            ic(it.icon),
            h('b', { textContent: it.t }),
            h('span', { class: 'pp-sp' }),
            sw(o.keep[it.id], (on) => {
              o.keep[it.id] = on;
              repaint();
            }),
          ),
          h('p', { class: 'tx-id', textContent: it.d }),
          h('div', { class: 'tx-ex', innerHTML: it.ex }),
          h(
            'div',
            { class: 'tx-tags' },
            h('span', { class: 'tag c' + it.c, textContent: lab[it.c] }),
            h('span', { class: 'tag ' + (it.pdf ? 'ok' : 'warn'), textContent: it.pdf ? 'Export PDF : prévu' : 'Export PDF : à adapter' }),
          ),
        ),
      ),
    ),
  );
}
