/* Anneau : segments proportionnels, total au centre (Source Serif 4),
   libellés autour de l'anneau avec traits de repère (colonnes larges)
   ou en légende sous l'anneau (colonnes étroites). Logique reprise de donut-export.
   Le type est défini ici (réglages, données, rendu) ; le reste est dans src/viz/donut/ : `shared.js`, `labels.js` (styles des libellés),
   `compare.js` (deux anneaux comparés), `fields.js` (champs du panneau), `edit.js` (glisser dans l'éditeur). */
import { leaderGeom, leaderEndNode, leaderHandleNode } from './leader.js';
import { VIZ, TYPE } from '../tokens.js';
import {
  s,
  SW,
  lineAttrs,
  colorRef,
  pxOf,
  fmt,
  mw,
  SERIF,
  SANS,
  round3,
  drawRich,
  typeIn,
  inkOn,
  stripMk,
  radiusOf,
  tagOpt,
} from './util.js';
import { t } from '../i18n.js';
import { itemTexts } from './labelstyle.js';
import { DONUT_FIELDS } from './donut/fields.js';
import { clearManual, LEAD, RING_PCT, rad, SEG_GAP, ORANGE, norm, hasLabel, GAP_MIN, UP_MAX, resolveColumn } from './donut/shared.js';
import { DONUT_EDIT } from './donut/edit.js';
import { stickySide } from './sticky.js';
import { renderCompare } from './donut/compare.js';
import { labelSpecs } from './donut/labels.js';

const DONUT = {
  label: 'Anneau / camembert',
  /** aspect des anciens défauts (trait de liaison de 24 px) : fiche d'exemple et documents de référence seulement, jamais à la migration */
  legacyLook: { linkExtra: 24 },
  /** anciens réglages de « tous les libellés » (carte Textes avant le réglage dans l'aperçu) : lus au dessin, retirés quand on règle le canal */
  legacyNames: {
    title: { size: 'labelTitleSize', bold: 'labelTitleWeight' },
    text: { size: 'labelTextSize', bold: 'labelTextWeight' },
  },
  /** interlignage de base des libellés (ancien réglage de la carte, `leading`) : cran affiché par la barre du libellé tant qu'aucun n'est posé */
  leadBase: (o) => (o && ['tight', 'loose'].includes(o.leading) ? o.leading : 'normal'),
  leads: true, // libellés sur plusieurs lignes : la barre du libellé propose l'interlignage (serré, normal, large)
  icon: 'chart-donut',
  family: 'part',
  boxed: true,
  heights: ['auto', 'fixed', 'fill'],
  textItems: itemTexts('segments', [
    ['title', 'Titre'],
    ['text', 'Texte'],
  ]),
  /* aspect d'avant les libellés à 10 pt (fiches existantes, fiche par défaut, documents de test : `withAxesOrigin`) ; les nouveaux anneaux
     ont des libellés en Texte petit (10 pt, comme un bloc de texte un peu plus présent que les axes des graphiques) et un total en Chiffre clé petit */
  origin: { labelTitle: 'bold', labelText: 'body', totalStyle: 'figure' },
  defaults: () => ({
    style: 'donut',
    labelTitle: 'small',
    labelText: 'small',
    totalStyle: 'figureSm',
    linkExtra: 0, // trait de liaison : décoché par défaut (comme toute comparaison)
    linkColor: 'blue',
    totalTpl: '€{total}\nbillion',
    decimals: 1,
    layout: 'auto',
    orient: 'largest',
    largestAngle: 210,
    startAngle: 0,
    segments: [
      {
        color: 'grey',
        value: 114.4,
        title: '€114.4 billion',
        text: 'provided from or guaranteed by the EU budget (including **€43.9 billion** within Ukraine Facility and **€16.9 billion** from Ukraine Support Loan)',
      },
      { color: 'blue', value: 77.9, title: '€77.9 billion', text: 'in military support from Member States' },
      { color: 'slate', value: 17, title: '€17 billion', text: 'in support for Ukrainian refugees in the EU' },
      {
        color: 'yellow',
        value: 15.5,
        title: '€15.5 billion',
        text: 'of grants, loans and guarantees provided by EU Member States for non-military support',
      },
      { color: 'sky', value: 3.8, title: '€3.8 billion', text: 'in proceeds from immobilised Russian assets' },
    ],
  }),
  fields: DONUT_FIELDS,
  /* Données : un tableau comme les autres dataviz (une ligne = un segment, sens horaire) ; réglages d'affichage de la ligne en fin de ligne.
     En comparaison, la 2e valeur et le 2e titre s'ajoutent après la valeur (vides = ceux du 1er camembert). */
  /** données reprises au changement de type entre gaufre, pictogrammes et anneau (switchKind) : liste, libellé, valeur, couleur */
  shared: { k: 'segments', label: 'text', value: 'value', color: 'color' }, // le texte du segment ↔ le libellé ; son titre reste celui de l'anneau
  data: {
    k: 'segments',
    min: 1,
    max: 10,
    item: () => ({ color: 'sky', value: 10, title: t('Titre'), text: t('Texte') }),
    cols: (o) => {
      const common = [
        { k: 'color', t: 'color', label: 'Couleur' },
        { k: 'side', t: 'select', label: 'Côté du libellé', def: 'auto', options: { auto: 'Auto', left: 'Gauche', right: 'Droite' } },
        { k: 'link', t: 'bool', label: 'Trait de liaison' },
      ];
      if (!(o && o.compare))
        return [
          { k: 'title', t: 'text', label: 'Titre', ml: true, rich: 'chart' },
          { k: 'text', t: 'text', label: 'Texte', ml: true, rich: 'chart' },
          { k: 'value', t: 'number', label: 'Valeur' },
          ...common,
        ];
      /* comparaison : le texte (la catégorie) est commun ; titre et valeur par camembert, sous un bandeau à leur nom */
      const name = (x, n) => stripMk(String(x || '').replace(/\n|\u2028/g, ' ')).trim() || `${t('Camembert')} ${n}`;
      const b1 = name(o.cmpTitle1, 1),
        b2 = name(o.cmpTitle2, 2);
      return [
        { k: 'text', t: 'text', label: 'Texte', ml: true, rich: 'chart' },
        { k: 'title', t: 'text', label: 'Titre', ml: true, rich: 'chart', band: b1 },
        { k: 'value', t: 'number', label: 'Valeur', band: b1 },
        { k: 'title2', t: 'text', label: 'Titre', ml: true, rich: 'chart', band: b2, placeholder: 'Comme le 1er' },
        { k: 'value2', t: 'number', label: 'Valeur', band: b2, blank: true, placeholder: 'Comme la 1re' },
        ...common,
      ];
    },
  },
  dataHint:
    'Titre et texte : sélectionnez des mots, puis la barre au-dessus de la cellule (gras, italique, souligné, capitales, couleur). Entrée : retour à la ligne.',
  actions: [
    {
      label: 'Positions auto',
      icon: 'rotate-2',
      title: 'Efface les positions manuelles des libellés, points d’ancrage et côtés',
      run(o) {
        clearManual(o);
      },
    },
    {
      label: 'Plus grand en premier',
      title: 'Fait tourner la liste pour que le plus grand segment soit le 1er',
      run(o) {
        const a = o.segments || [];
        let mi = 0;
        a.forEach((g, i) => {
          if (+g.value > +a[mi].value) mi = i;
        });
        o.segments = a.slice(mi).concat(a.slice(0, mi));
        clearManual(o);
      },
    },
  ],
  edit: DONUT_EDIT,
  render(o, W, env) {
    if (o.compare && !o._sub) return renderCompare(o, W, env, (v, w, e) => DONUT.render(v, w, e));
    const T = typeIn(env); // styles du document (menu Texte)
    /* corps et interlignage des textes autour de l'anneau : à la proportion du texte courant du document (grille de 1,5 px) */
    const BODY = pxOf(T.body.size),
      kBody = T.body.size / TYPE.body.size;
    const LH = Math.round(((LEAD[o.leading] || LEAD.normal) * kBody) / 1.5) * 1.5;
    /* libellés : titre puis texte, chacun dans un style du document (`labelTitle`, `labelText`) ; défaut = texte gras puis texte, interlignage `leading` */
    const LS = labelSpecs(o, T, LH, env);
    const labelLines = (g, maxW) => {
      const tag = `segments.${(o.segments || []).indexOf(g)}`;
      return [...LS.lines(g, 'title', maxW, tag), ...LS.lines(g, 'text', maxW, tag)];
    };
    const hOf = (lines) => lines.reduce((a, l) => a + l.lh, 0);
    const segs = (o.segments || []).filter((g) => +g.value > 0);
    const total = segs.reduce((a, g) => a + +g.value, 0);
    const bare = o.layout === 'none',
      around = !bare && (o.layout === 'around' || (o.layout !== 'legend' && W >= VIZ.aroundMinW));
    if (!segs.length) return { node: s('svg', { width: W, height: 60 }) };

    // angles
    const sweeps = segs.map((g) => (g.value / total) * 360);
    let mi = 0;
    sweeps.forEach((w, i) => {
      if (w > sweeps[mi] + 1e-9) mi = i;
    });
    let before = 0;
    for (let i = 0; i < mi; i++) before += sweeps[i];
    let a = o.orient === 'manual' ? (o.startAngle ?? 0) : o.orient === 'first' ? 0 : (o.largestAngle ?? 210) - (before + sweeps[mi] / 2);
    const start = a,
      ui = env.ui,
      sel = ui ? ui.sel : -1,
      idxOf = (g) => (o.segments || []).indexOf(g);
    const arcs = segs.map((g, i) => {
      const r = { g, a0: a, a1: a + sweeps[i] };
      a += sweeps[i];
      return r;
    });

    // anneau
    const Dfull = around
      ? Math.max(VIZ.ringMin, Math.min(VIZ.ringMax, round3(W * 0.3)))
      : bare
        ? Math.min(VIZ.ringMax, round3(W - 6))
        : Math.min(VIZ.ringLegend, round3(W - 6));
    const D = o._k > 0 && o._k < 1 ? Math.max(12, Dfull * o._k) : Dfull; // comparaison « surface proportionnelle » : le plus petit total rétrécit
    /* position horizontale (`ringX`, −100 à 100 % de la course possible) : le reste de la largeur va aux libellés du côté libéré */
    const shift = Math.max(-1, Math.min(1, (+o.ringX || 0) / 100)),
      span = Math.max(0, W / 2 - D / 2 - SW);
    const pie = o.style === 'pie';
    const Ro = D / 2 - SW,
      Ri = pie ? 0 : Ro * (1 - (RING_PCT[o.ringWidth] ?? RING_PCT.normal));
    const sector = (cx, cy, p) => {
      const pt = (r, ang) => [cx + r * Math.sin(rad(ang)), cy - r * Math.cos(rad(ang))];
      if (p.a1 - p.a0 >= 359.99)
        return pie
          ? `M${cx + Ro},${cy}A${Ro},${Ro} 0 1 1 ${cx - Ro},${cy}A${Ro},${Ro} 0 1 1 ${cx + Ro},${cy}Z`
          : `M${cx + Ro},${cy}A${Ro},${Ro} 0 1 1 ${cx - Ro},${cy}A${Ro},${Ro} 0 1 1 ${cx + Ro},${cy}ZM${cx + Ri},${cy}A${Ri},${Ri} 0 1 0 ${cx - Ri},${cy}A${Ri},${Ri} 0 1 0 ${cx + Ri},${cy}Z`;
      const [x0, y0] = pt(Ro, p.a0),
        [x1, y1] = pt(Ro, p.a1),
        [x2, y2] = pt(Ri, p.a1),
        [x3, y3] = pt(Ri, p.a0);
      const big = p.a1 - p.a0 > 180 ? 1 : 0;
      if (pie) return `M${cx},${cy}L${x0},${y0}A${Ro},${Ro} 0 ${big} 1 ${x1},${y1}Z`;
      return `M${x0},${y0}A${Ro},${Ro} 0 ${big} 1 ${x1},${y1}L${x2},${y2}A${Ri},${Ri} 0 ${big} 0 ${x3},${y3}Z`;
    };
    /* Texte du centre : une ligne par paragraphe ; « ## » = titre 2, « ### » = texte courant (sans préfixe ou « # » = titre 1).
       Chaque ligne passe à la ligne dans l'anneau (mot trop long coupé), puis toutes les tailles baissent ensemble jusqu'à ce que tout tienne. */
    const centerNode = (cx, cy) => {
      if (pie || o.showTotal === false) return s('g');
      const n = fmt(total, env.locale, o.decimals),
        fk = o.totalStyle === 'figureSm' ? 'figureSm' : 'figure', // total : Chiffre clé (origine) ou Chiffre clé petit (nouveaux anneaux)
        BASE = pxOf(T[fk].size);
      const LV = {
        1: { k: 1, w: 700, f: SERIF, fam: `var(--t-${fk}-family)` },
        2: { k: 0.62, w: 700, f: SERIF, fam: `var(--t-${fk}-family)` },
        3: { k: 0, w: 400, f: SANS, fam: 'inherit' },
      };
      const paras = String(o.totalTpl || '')
        .replace(/\{total\}/g, n)
        .split('\n')
        .map((l) => {
          const m = l.match(/^(#{1,3}) ?(.*)$/);
          return { lv: m ? m[1].length : 1, text: (m ? m[2] : l).trim() };
        })
        .filter((p) => p.text);
      const sizeOf = (lv, k) => (lv === 3 ? BODY : BASE * LV[lv].k) * k;
      const wrap = (text, lv, z, maxW) => {
        const out = [];
        let cur = '';
        const put = (w) => {
          const t = cur ? cur + ' ' + w : w;
          if (!cur || mw(t, LV[lv].w, LV[lv].f, z) <= maxW) {
            cur = t;
            return;
          }
          out.push(cur);
          cur = w;
        };
        for (const word of text.split(/ +/)) {
          if (mw(word, LV[lv].w, LV[lv].f, z) <= maxW) {
            put(word);
            continue;
          }
          let part = '';
          for (const ch of word) {
            if (part && mw(part + ch, LV[lv].w, LV[lv].f, z) > maxW) {
              put(part);
              out.push(cur);
              cur = '';
              part = '';
            }
            part += ch;
          } // mot plus large que l'anneau : coupé
          if (part) put(part);
        }
        if (cur) out.push(cur);
        return out;
      };
      const chord = (y) => 2 * Math.sqrt(Math.max(0, (Ri * 0.9) ** 2 - y * y)); // largeur disponible dans l'anneau à la hauteur y
      const maxC = 2 * Ri * 0.8;
      let k = 1,
        lines = [],
        tot = 0;
      for (let i = 0; i < 70; i++) {
        lines = paras.flatMap((p) => {
          const z = sizeOf(p.lv, k);
          return wrap(p.text, p.lv, z, maxC).map((text) => ({ text, lv: p.lv, z }));
        });
        let y = 0;
        lines.forEach((l) => {
          l.h = l.z * (l.lv === 3 ? 1.25 : 1.05);
          l.y0 = y;
          y += l.h;
        });
        tot = y;
        const ok = lines.every((l) => {
          const a = l.y0 - tot / 2,
            b2 = a + l.h;
          return mw(l.text, LV[l.lv].w, LV[l.lv].f, l.z) <= chord(Math.max(Math.abs(a), Math.abs(b2)));
        });
        if (ok || k < 0.25) break;
        k *= 0.94;
      }
      const g = s('g', { 'text-anchor': 'middle' });
      lines.forEach((l) =>
        g.append(
          s(
            'text',
            {
              x: cx,
              y: cy - tot / 2 + l.y0 + l.h / 2 + 0.33 * l.z,
              'font-size': l.z,
              'font-weight': LV[l.lv].w,
              style: { fontFamily: LV[l.lv].fam },
            },
            l.text,
          ),
        ),
      );
      return tagOpt(g, env, 'totalTpl'); // texte du centre, réécrit au clic dans l'éditeur
    };
    const ringNodes = (cx, cy) => {
      const out = arcs.map((p) =>
        s('path', {
          'data-color': ui ? `segments.${idxOf(p.g)}.color` : null,
          d: sector(cx, cy, p),
          fill: colorRef(p.g.color),
          ...lineAttrs(o, env),
          'stroke-linejoin': 'round',
          'data-hit': ui ? `ring:${idxOf(p.g)}` : null,
          style: ui ? { cursor: 'grab' } : null,
        }),
      );
      /* liseré entre les segments : vrai trait SVG de la couleur du fond, du centre (ou du bord intérieur) au-delà du bord extérieur ; il recouvre les contours */
      const gap = SEG_GAP[o.segGap] ?? 0;
      if (gap && arcs.length > 1 && !arcs.some((p) => p.a1 - p.a0 >= 359.99))
        arcs.forEach((p) => {
          const r0 = pie ? 0 : Ri - SW,
            r1 = Ro + SW;
          out.push(
            s('line', {
              x1: cx + r0 * Math.sin(rad(p.a1)),
              y1: cy - r0 * Math.cos(rad(p.a1)),
              x2: cx + r1 * Math.sin(rad(p.a1)),
              y2: cy - r1 * Math.cos(rad(p.a1)),
              stroke: '#FFFFFF',
              'stroke-width': gap,
              'stroke-linecap': 'butt',
              'pointer-events': 'none',
            }),
          );
        });
      if (ui)
        arcs.forEach((p) => {
          if (idxOf(p.g) === sel)
            out.push(
              s('path', {
                d: sector(cx, cy, p),
                fill: 'none',
                stroke: ORANGE,
                'stroke-width': 2,
                'stroke-linejoin': 'round',
                'pointer-events': 'none',
              }),
            );
        });
      return out;
    };
    /* trait de liaison : part du bord extérieur du segment, horizontal, jusqu'au bord de la colonne puis `linkExtra` px au-delà (ex. vers l'accolade d'une colonne voisine) */
    const linkNodes = (cx, cy) =>
      arcs
        .filter((p) => p.g.link)
        .map((p) => {
          const th = p.g.anchorT != null ? p.a0 + (p.a1 - p.a0) * p.g.anchorT : (p.a0 + p.a1) / 2,
            dir = Math.sin(rad(th)) >= 0 ? 1 : -1;
          const x = cx + Ro * Math.sin(rad(th)),
            y = cy - Ro * Math.cos(rad(th)),
            x2 = dir > 0 ? W + (+o.linkExtra || 0) : -(+o.linkExtra || 0);
          return s('path', {
            d: `M${x},${y}H${x2}`,
            fill: 'none',
            stroke: colorRef(o.linkColor || 'blue'),
            'stroke-width': SW,
            'stroke-linecap': 'round',
          });
        });
    /* valeur de chaque segment écrite dans le segment (`segValues` : value | pct), en chiffres du document (style des valeurs des graphiques, ×1,5),
       blanche sur un fond sombre ; seulement si elle tient dans le segment (sinon rien : jamais de texte qui déborde) */
    const valueNodes = (cx, cy) => {
      const mode = o.segValues;
      if (mode !== 'value' && mode !== 'pct') return [];
      const r = (Ro + Ri) / 2,
        dec = Math.max(0, Math.min(4, +o.segDecimals || 0));
      const textOf = (p) => {
        const v = +p.g.value || 0;
        return mode === 'pct'
          ? fmt(total ? (v / total) * 100 : 0, env.locale, dec) + '%'
          : (o.segPrefix || '') + fmt(v, env.locale, dec) + (o.segSuffix || '');
      };
      /* position d'un texte dans son segment, ou null : le cadre du texte (coins et milieux des bords) doit tenir entre les rayons et les angles du segment */
      const placeIn = (p, txt, size) => {
        const w = mw(txt, 700, SERIF, size) + 4,
          h = size * 0.8 + 2; // hauteur des chiffres (sans jambage) et une petite marge
        const inside = (px, py) => {
          const d = Math.hypot(px - cx, py - cy);
          if (d > Ro - 1.5 || d < (pie ? 0 : Ri + 1.5)) return false;
          if (p.a1 - p.a0 >= 359.99) return true;
          const ang = norm((Math.atan2(px - cx, -(py - cy)) * 180) / Math.PI);
          return norm(ang - p.a0) <= p.a1 - p.a0 - 1;
        };
        const fits = (rr, th) => {
          const x = cx + rr * Math.sin(rad(th)),
            y = cy - rr * Math.cos(rad(th));
          for (const dx of [-1, 0, 1])
            for (const dy of [-1, 0, 1]) if ((dx || dy) && !inside(x + (dx * w) / 2, y + (dy * h) / 2)) return null;
          return { x, y };
        };
        /* au milieu du segment d'abord, puis de plus en plus loin vers ses bords ; anneau : au milieu de l'épaisseur,
           camembert : le rayon le plus proche de 62 % où le texte tient */
        for (const f of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8])
          for (const rr of pie ? [0.62, 0.56, 0.68, 0.5, 0.74, 0.44, 0.8].map((k) => Ro * k) : [r]) {
            const at = fits(rr, p.a0 + (p.a1 - p.a0) * f);
            if (at) return at;
          }
        return null;
      };
      /* une seule taille pour tout le graphique : la plus grande des trois (×1,5, ×1,25, ×1 le style des chiffres des graphiques) qui place le plus de valeurs */
      const base = pxOf(T.captionNum.size);
      let best = null;
      for (const k of [1.5, 1.25, 1]) {
        const size = base * k,
          placed = arcs.map((p) => {
            const txt = textOf(p),
              at = placeIn(p, txt, size);
            return at ? { p, txt, ...at } : null;
          });
        const n = placed.filter(Boolean).length;
        if (!best || n > best.n) best = { n, size, placed };
      }
      return best.placed.filter(Boolean).map((q) =>
        s(
          'text',
          {
            x: q.x,
            y: q.y + 0.33 * best.size,
            'text-anchor': 'middle',
            'font-size': best.size,
            'font-weight': 700,
            fill: inkOn(env, q.p.g.color), // une teinte est jugée sur sa vraie couleur (inkOn)
            'pointer-events': 'none',
            style: { fontFamily: 'var(--t-captionNum-family)' },
          },
          q.txt,
        ),
      );
    };
    /* éditeur : poignée au centre de l'anneau, à tirer horizontalement (`ringX`) et, libellés autour, verticalement (`ringY`) ; jamais exportée */
    const moveHandle = (cx, cy, both = false) =>
      ui && !o._sub && (span > 0 || both)
        ? [
            s(
              'g',
              { 'data-hit': 'move:0', style: { cursor: both ? (span > 0 ? 'move' : 'ns-resize') : 'ew-resize' } },
              s('circle', { cx, cy, r: 10, fill: '#FFFFFF', stroke: ORANGE, 'stroke-width': 1.5 }),
              s('path', {
                d: both
                  ? (span > 0 ? `M${cx - 6},${cy}h12M${cx - 3},${cy - 3}l-3,3l3,3M${cx + 3},${cy - 3}l3,3l-3,3` : '') +
                    `M${cx},${cy - 6}v12M${cx - 3},${cy - 3}l3,-3l3,3M${cx - 3},${cy + 3}l3,3l3,-3`
                  : `M${cx - 6},${cy}h12M${cx - 3},${cy - 3}l-3,3l3,3M${cx + 3},${cy - 3}l3,3l-3,3`,
                fill: 'none',
                stroke: ORANGE,
                'stroke-width': 1.5,
                'stroke-linecap': 'round',
                'stroke-linejoin': 'round',
              }),
            ),
          ]
        : [];
    const metaBase = { start, arcs: arcs.map((p) => ({ i: idxOf(p.g), a0: p.a0, a1: p.a1 })), Ro, Ri, W };

    /* ----- Mode légende (colonnes étroites) ----- */
    if (!around) {
      const cx = W / 2 + shift * span,
        cy = Dfull / 2,
        svg = s('svg', { width: W, height: 10, style: { display: 'block', overflow: 'visible' } });
      svg.append(...ringNodes(cx, cy), ...valueNodes(cx, cy), centerNode(cx, cy), ...linkNodes(cx, cy), ...moveHandle(cx, cy));
      let y = cy + Dfull / 2 - SW + env.rc.gap.subsectionTitle * 2;
      const sw = VIZ.legendSwatch,
        tx = sw + VIZ.iconGap,
        y0 = y,
        lg = s('g', { class: 'lg' }); // légende repérée : « En haut » la fait passer au-dessus de l'anneau (viz/legendplace.js)
      for (const p of bare ? [] : arcs.filter((q) => hasLabel(q.g))) {
        const lines = labelLines(p.g, W - tx);
        lg.append(
          s('rect', {
            x: SW / 2,
            y: y + ((lines.length ? lines[0].lh : LH) - sw) / 2 + SW / 2,
            width: sw - SW,
            height: sw - SW,
            rx: radiusOf(env),
            fill: colorRef(p.g.color),
            stroke: 'currentColor',
            'stroke-width': SW,
          }),
        );
        lg.append(drawRich(lines, tx, y));
        y += hOf(lines) + VIZ.blockGap;
      }
      const H = bare || !arcs.some((q) => hasLabel(q.g)) ? Math.ceil(Dfull) : Math.ceil(y - VIZ.blockGap);
      let down = 0;
      if (lg.childNodes.length) {
        Object.assign(lg.dataset, { y: y0, h: H - y0, w: W, reserve: H - Dfull });
        svg.append(lg);
        if (o.legendPos === 'top') down = H - Dfull; // l'anneau descend sous la légende : ses gestes suivent
      }
      svg.setAttribute('height', H);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      return { node: svg, meta: { ...metaBase, cx, cy: cy + down, H, span, around: false, items: [] } };
    }

    /* ----- Mode « autour de l'anneau » ----- */
    const cx = W / 2 + shift * span;
    /* largeur des libellés de chaque côté : centré = place symétrique, 264 px au plus (aspect d'origine) ; déplacé = toute la place libérée */
    /* marge choisie entre l'anneau et la colonne (`gapL`, `gapR`, px ; 0 ou absent = automatique) : GAP_MIN au moins, le reste aux libellés */
    const gapOf = (side) => {
      const g = +(side > 0 ? o.gapR : o.gapL);
      return g > 0 ? Math.max(GAP_MIN, g) : null;
    };
    const sideW = (room, side) => {
      const g = gapOf(side);
      if (g != null) return Math.max(0, room - g);
      return shift ? Math.max(0, room - VIZ.leaderRoom) : Math.max(60, Math.min(room - VIZ.leaderRoom, 264));
    };
    const wL = sideW(cx - D / 2, -1),
      wR = sideW(W - cx - D / 2, 1),
      labelW = wR,
      widthOf = (side) => (side > 0 ? wR : wL);
    const tooNarrow = (side) => widthOf(side) < 48; // côté sans place : les libellés automatiques passent de l'autre côté
    const items = arcs
      .filter((p) => hasLabel(p.g))
      .map((p) => {
        const mid = norm((p.a0 + p.a1) / 2);
        let autoSide = stickySide(ui, `${o._half || 0}:${idxOf(p.g)}`, mid, mid < 180 ? 1 : -1);
        const kept = autoSide !== (mid < 180 ? 1 : -1); // côté gardé pendant la rotation : le milieu frôle le haut ou le bas
        if (tooNarrow(autoSide) && !tooNarrow(-autoSide)) autoSide = -autoSide;
        const side = p.g.side === 'left' ? -1 : p.g.side === 'right' ? 1 : autoSide;
        /* libellé passé du côté opposé (anneau déplacé) : ancré sur le point du segment le plus tourné vers lui, le trait ne traverse pas l'anneau */
        const facing = () => {
          let best = mid;
          for (let q = 0; q <= 24; q++) {
            const a = p.a0 + ((p.a1 - p.a0) * q) / 24;
            if (side * Math.sin(rad(a)) > side * Math.sin(rad(best)) + 1e-9) best = a;
          }
          return best;
        };
        const natural = (mid < 180 ? 1 : -1) === side || (kept && side === autoSide); // côté gardé : toujours ancré au milieu, sans saut
        const th = p.g.anchorT != null ? p.a0 + (p.a1 - p.a0) * p.g.anchorT : natural ? mid : facing();
        const lines = labelLines(p.g, Math.max(24, widthOf(side)));
        return {
          p,
          mid,
          th,
          autoSide,
          side,
          lines,
          h: hOf(lines),
          lh0: lines.length ? lines[0].lh : LH,
          first: lines.length ? lines[0].w : 0,
        };
      });
    const place = (cy) => {
      for (const it of items) {
        const th = it.th,
          P = { x: cx + Ro * Math.sin(rad(th)), y: cy - Ro * Math.cos(rad(th)) };
        it.P = P;
        it.want = it.p.g.pin != null ? cy + it.p.g.pin : P.y - it.lh0 / 2;
      }
      /* un libellé tiré vers le haut (`pin`) peut monter au-dessus de l'anneau, dans l'espace du titre (UP_MAX au plus) ; les autres restent sous le haut */
      for (const side of [1, -1]) {
        const col = items.filter((i) => i.side === side),
          lim = Math.max(-UP_MAX, Math.min(0, ...col.filter((i) => i.p.g.pin != null).map((i) => i.want)));
        resolveColumn(col, lim, VIZ.blockGap);
      }
      return Math.max(Dfull, ...items.map((i) => i.top + i.h));
    };
    let cy = Dfull / 2;
    let H = place(cy);
    /* position verticale de l'anneau par rapport au contenu le plus haut (souvent les textes) : en haut, centré ou en bas ; seuls les traits de repère suivent l'anneau */
    const cy0 = cy,
      ra = o.ringAlign || 'top';
    if (ra === 'center') cy = Math.max(cy0, H / 2);
    else if (ra === 'bottom') cy = Math.max(cy0, H - Ro - SW);
    /* décalage vertical choisi (`ringY`, px) : l'anneau monte ou descend par rapport aux textes ; s'il passerait au-dessus du haut, ce sont les textes qui descendent */
    const ringY = o.compare ? 0 : +o.ringY || 0;
    if (ringY) {
      cy += ringY;
      const lift = Math.max(0, Dfull / 2 - cy);
      if (lift) {
        cy += lift;
        for (const it of items) it.top += lift;
      }
      H = Math.max(Dfull, ...items.map((i) => i.top + i.h));
    }
    if (cy !== cy0) for (const it of items) it.P.y = cy - Ro * Math.cos(rad(it.th));
    H = Math.ceil(Math.max(H, cy + Ro + SW));
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: { display: 'block', overflow: 'visible' } });
    if (ui && ui.drag === 'label')
      for (const sd of [-1, 1])
        svg.append(
          s('rect', {
            x: sd > 0 ? W - wR : 0,
            y: -UP_MAX,
            width: widthOf(sd),
            height: H + UP_MAX,
            fill: ORANGE,
            'fill-opacity': 0.08,
            stroke: ORANGE,
            'stroke-dasharray': '4 3',
            'stroke-width': 1,
            'pointer-events': 'none',
          }),
        );
    svg.append(...ringNodes(cx, cy), ...valueNodes(cx, cy), centerNode(cx, cy), ...linkNodes(cx, cy), ...moveHandle(cx, cy, true));
    for (const it of items) {
      const right = it.side > 0,
        x = right ? W - wR : 0,
        ly = it.top + it.lh0 / 2;
      const E = { x: right ? x - VIZ.leaderGap : x + it.first + VIZ.leaderGap, y: ly };
      /* trait de repère : forme commune (`leader.js`), surchargée par libellé (poignée du coude ou de la courbe) */
      const geo = leaderGeom(it.P, E, it.side, o, it.p.g, right ? E.x : x + widthOf(it.side) + VIZ.leaderGap);
      it.E = E;
      it.geo = geo;
      svg.append(
        s('path', {
          d: geo.d,
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': SW,
          'stroke-linejoin': 'round',
        }),
      );
      const tip = leaderEndNode(it.P, geo.dir, o, SW);
      if (tip) svg.append(tip);
      svg.append(drawRich(it.lines, x, it.top));
      it.x = x;
    }
    if (ui) {
      for (const it of items) {
        const i = idxOf(it.p.g),
          on = i === sel;
        svg.append(
          s('rect', {
            x: it.x - 3,
            y: it.top - 2,
            width: widthOf(it.side) + 6,
            height: it.h + 4,
            rx: 3,
            fill: 'transparent',
            stroke: on ? ORANGE : 'none',
            'stroke-dasharray': '4 3',
            'stroke-width': 1,
            'data-hit': `label:${i}`,
            style: { cursor: 'ns-resize' },
          }),
        );
      }
      const si = items.find((it) => idxOf(it.p.g) === sel);
      const lh = si && leaderHandleNode(si.geo, `leader:${sel}`, ORANGE);
      if (lh) svg.append(lh);
      if (si)
        svg.append(
          s('circle', {
            cx: si.P.x,
            cy: si.P.y,
            r: 6,
            fill: '#fff',
            stroke: ORANGE,
            'stroke-width': 2,
            'data-hit': `anchor:${sel}`,
            style: { cursor: 'grab' },
          }),
        );
      /* poignées de marge : trait au bord intérieur de chaque colonne de libellés, à tirer horizontalement (jamais exportées) */
      if (!o._sub)
        for (const sd of [-1, 1])
          if (items.some((it) => it.side === sd)) {
            const ex = sd > 0 ? W - wR - 5 : wL + 5; // juste côté anneau du bord de la colonne : le trait ne passe pas sur le texte
            svg.append(
              s(
                'g',
                { class: 'viz-split', 'data-hit': `gap:${sd}`, style: { cursor: 'col-resize' } },
                s('rect', { x: ex - 5, y: -3, width: 10, height: H + 6, fill: 'rgba(0,0,0,0)' }),
                s('line', { x1: ex, y1: 0, x2: ex, y2: H, stroke: ORANGE, 'stroke-width': 1.5, 'stroke-dasharray': '3 2' }),
              ),
            );
          }
    }
    return {
      node: svg,
      meta: {
        ...metaBase,
        cx,
        cy,
        H,
        around: true,
        labelW,
        span,
        gaps: { '-1': cx - D / 2 - wL, 1: W - wR - (cx + D / 2) }, // marges effectives (px), point de départ du glisser
        items: items.map((it) => ({
          i: idxOf(it.p.g),
          top: it.top,
          h: it.h,
          x: it.x,
          P: it.P,
          E: it.E,
          geo: it.geo,
          autoSide: it.autoSide,
        })),
      },
    };
  },
};
export default DONUT;
