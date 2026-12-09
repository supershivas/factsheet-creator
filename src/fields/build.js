/* Champs du panneau — formulaire généré depuis une liste de champs (`buildFields`) : contrôles, aides « ? », champs dépendants (`when` / `why`). */
import { ico } from '../render.js';
import { typoOf } from '../viz/util.js';
import { ctxIcons } from '../viz/icons.js';
import { t } from '../i18n.js';
import { helpBtn } from '../help.js';
import {
  orderedOptions,
  switchControl,
  segControl,
  stepsControl,
  rangeControl,
  resetButton,
  thumbsControl,
  lineThumbsControl,
  widthThumbsControl,
  ringThumbsControl,
  stepperControl,
  autoControl,
  unitChips,
} from '../controls.js';
import { richSelect } from '../colorselect.js';
import { colorSelect } from '../colorselect.js';
import { iconSelect } from '../iconselect.js';
import { getP, setP, multiline, linkButton } from './base.js';
import { richEditor } from './rich.js';
import { tableField } from './table.js';

/** typographie du document d'un ctx (les panneaux de l'éditeur) ; aucune hors de l'éditeur (Labo) */
const ctxTypo = (ctx) => (ctx && ctx.getDoc ? typoOf(ctx.getDoc()) : undefined);
/** Libellé + aide « ? » + champ : le libellé est un vrai <label for> (un clic dessus met le focus dans le champ) ; l'aide reste à côté, jamais dans le <label> */
let fieldSeq = 0;
const labelled = (h2, label, control) => {
  control.id = 'bf' + ++fieldSeq;
  return h2(
    'div',
    { class: 'f' },
    h2('div', { class: 'hint' }, h2('label', { for: control.id, textContent: label }), helpBtn(label)),
    control,
  );
};
/** nombres gardés en champ numérique (petits entiers qu'on compte) ; les autres champs bornés deviennent un curseur */
/** niveau de mise en forme d'un champ de texte : `fmt` explicite ('full' | 'inline' | 'chart' | 'basic' | 'plain'), sinon `rich` = inline, `area` = full ; null = champ simple */
/** texte d'aide d'un champ vide (`placeholder` : texte, ou fonction des réglages — ex. valeur calculée d'une accolade) */
const phOf = (f, obj) => {
  const p = typeof f.placeholder === 'function' ? f.placeholder(obj) : f.placeholder;
  return p ? String(p) : '';
};
const fmtOf = (f) => (f.fmt === 'plain' ? null : f.fmt || (f.rich ? 'inline' : f.t === 'area' ? 'full' : null));
const STEPPER_FIELDS = new Set(['cols', 'gridRows']);
const AUTO_FIELDS = new Set(['perDot', 'perRow', 'total', 'scaleMax', 'labelTitleSize', 'labelTextSize', 'names.size', 'gapL', 'gapR']); // 0 = Auto
const NUMBER_FIELDS = new Set([...STEPPER_FIELDS, ...AUTO_FIELDS]);
const unitOf = (label) => (/\bpx\b/.test(label) ? 'px' : label.includes('°') ? '°' : label.includes('%') ? '%' : '');
/** choix de nature visuelle : liste déroulante riche, une icône par valeur */
const RICH_ICONS = {
  orient: { largest: 'chart-pie-2', first: 'arrow-bar-up', manual: 'hand-move' },
  layout: { auto: 'wand', around: 'chart-donut-3', legend: 'list-details', none: 'circle' },
  tail: { dashed: 'line-dashed', solid: 'minus', none: 'point' },
  align: { justify: 'align-justified', left: 'align-left', right: 'align-right', center: 'align-center' },
  grid: { none: 'border-none', h: 'border-horizontal', v: 'border-vertical', both: 'border-inner' },
};
const STEPS_KEYS = new Set(['groupSpace', 'serSpace', 'rowSpace']);
/** liste → contrôle : 'steps' (4 crans d'espace), 'seg' (2–3 valeurs courtes), sinon null (liste déroulante) */
function choiceKind(f) {
  if (f.icons || typeof f.options === 'function') return null;
  const v = Object.values(f.options);
  if (f.seg) return 'seg'; // deux ou trois valeurs à montrer côte à côte, même si leurs libellés sont un peu longs
  if (STEPS_KEYS.has(f.k) && v.length === 4) return 'steps';
  if (f.k === 'barSize') return 'thumbs';
  if (f.k === 'lineWidth') return 'widths';
  if (f.k === 'ringWidth') return 'rings';
  if (f.k === 'gridStyle') return 'lines';
  if (f.k === 'gridCount') return 'seg'; // Auto, 3, 5, 10 : quatre valeurs courtes
  return v.length <= 3 && v.join('').length <= 32 ? 'seg' : null;
}
/** valeur affichée d'un champ : celle du document, sinon sa valeur par défaut `def` (celle que le dessin applique), sinon la première option */
const shown = (f, obj, fallback) => getP(obj, f.k) ?? f.def ?? fallback;
export function buildFields(spec, obj, ctx, palOpts, h2, root = obj) {
  const out = [];
  const live = (fn) => (e) => {
    fn(e.target);
    ctx.changed();
    syncAll();
  };
  const deps = [];
  /* libellé + contrôle + ↺ (valeur d'origine : `def` du champ, sinon celle des réglages par défaut du type, `reset`) */
  const withReset = (f, useId, make) => {
    const dv = f.def ?? f.reset;
    let rb = null;
    const same = (v) => String(v) === String(dv);
    const commit = (v) => {
      setP(obj, f.k, v);
      ctx.changed();
      syncAll();
      if (rb) rb.refresh(same(v));
    };
    const id = 'bf' + ++fieldSeq;
    const c = make(id, commit);
    if (dv !== undefined) {
      rb = resetButton(h2, f.label, () => {
        c.set(dv);
        commit(dv);
      });
      rb.refresh(same(getP(obj, f.k) ?? dv));
    }
    const lab = useId ? h2('label', { for: id, textContent: f.label }) : h2('span', { textContent: f.label });
    return h2('div', { class: 'f' }, h2('div', { class: 'hint pp-fh' }, lab, helpBtn(f.label), h2('span', { class: 'pp-sp' }), rb), c.node);
  };
  for (const f of spec) {
    const start = out.length;
    if (f.t === 'node') out.push(f.build(root, ctx));
    else if ((f.t === 'text' || f.t === 'lines' || f.t === 'area') && fmtOf(f))
      /* même rangée pour tous les champs de texte mis en forme ; seul le niveau change (voir `richEditor`) */
      out.push(
        h2(
          'div',
          { class: 'f', dataset: { fk: f.k } }, // `fk` : le double-clic sur l'aperçu retrouve le champ de l'élément visé (editor/selection.js)
          h2('div', { class: 'hint pp-fh' }, f.label, helpBtn(f.label), h2('span', { class: 'pp-sp' })),
          richEditor(
            getP(obj, f.k) ?? '',
            (v) => {
              setP(obj, f.k, v);
              ctx.changed();
            },
            {
              level: fmtOf(f),
              typo: ctxTypo(ctx),
              ...(fmtOf(f) === 'chart' && palOpts ? { palette: Object.keys(palOpts).filter((k) => !k.startsWith('tint-')) } : {}),
            },
          ),
        ),
      );
    else if (f.t === 'text') {
      const plain = f.fmt === 'plain' || f.k === 'suffix' || f.k === 'prefix'; // texte dessiné tel quel : ni lien ni mise en forme
      const field =
        f.k === 'suffix' || f.k === 'prefix' || f.single
          ? h2('input', {
              type: 'text',
              value: getP(obj, f.k) ?? '',
              placeholder: phOf(f, obj),
              oninput: live((t) => setP(obj, f.k, t.value)),
            })
          : multiline(
              h2,
              getP(obj, f.k),
              (e) => {
                setP(obj, f.k, e.target.value);
                ctx.changed();
              },
              phOf(f, obj),
            );
      if (plain) field.dataset.plain = '1';
      if (typeof f.placeholder === 'function') deps.push(() => (field.placeholder = phOf(f, obj))); // aide calculée : suit les réglages
      out.push(
        h2(
          'div',
          { class: 'f', dataset: { fk: f.k } },
          h2(
            'div',
            { class: 'hint pp-fh' },
            f.label,
            helpBtn(f.label),
            h2('span', { class: 'pp-sp' }),
            plain ? null : linkButton(() => field),
          ),
          field,
          f.k === 'suffix' || f.k === 'prefix'
            ? unitChips(
                h2,
                field,
                (v) => {
                  setP(obj, f.k, v);
                  ctx.changed();
                },
                f.k === 'prefix' ? ['€', '$', '£'] : undefined,
              )
            : null,
        ),
      );
    } else if (f.t === 'lines')
      out.push(
        h2(
          'label',
          { class: 'f' },
          f.label,
          h2('textarea', { value: getP(obj, f.k) ?? '', style: { minHeight: '64px' }, oninput: live((t) => setP(obj, f.k, t.value)) }),
        ),
      );
    else if (f.t === 'number' && (f.k === 'decimals' || f.k === 'segDecimals'))
      out.push(
        withReset(f, false, (id, commit) =>
          segControl(h2, f.label, orderedOptions({ 0: '0', 1: '1', 2: '2', 3: '3', 4: '4' }), shown(f, obj, 0), (v) => commit(+v)),
        ),
      );
    else if (f.t === 'number' && STEPPER_FIELDS.has(f.k))
      out.push(
        withReset(f, true, (id, commit) => stepperControl(h2, id, f.label, { min: f.min, max: f.max }, shown(f, obj, f.min), commit)),
      );
    else if (f.t === 'number' && AUTO_FIELDS.has(f.k))
      out.push(
        withReset(f, true, (id, commit) =>
          autoControl(h2, id, f.label, { min: f.min, max: f.max, step: f.step }, shown(f, obj, 0), commit),
        ),
      );
    else if (f.t === 'number' && f.min != null && f.max != null && !NUMBER_FIELDS.has(f.k))
      out.push(
        withReset(f, true, (id, commit) =>
          rangeControl(h2, id, f.label, { min: f.min, max: f.max, step: f.step, unit: unitOf(f.label) }, shown(f, obj, f.min), commit),
        ),
      );
    else if (f.t === 'number')
      out.push(
        labelled(
          h2,
          f.label,
          h2('input', {
            type: 'number',
            value: shown(f, obj, 0),
            min: f.min,
            max: f.max,
            step: f.step || 1,
            oninput: live((t) => {
              const v = parseFloat(t.value);
              if (!isNaN(v)) setP(obj, f.k, v);
            }),
          }),
        ),
      );
    else if (f.t === 'ctext') {
      /* petit éditeur de texte à niveaux : H1 (sans préfixe), H2 (« ## »), Texte (« ### ») appliqués aux lignes sélectionnées */
      const ta = h2('textarea', {
        value: getP(obj, f.k) ?? '',
        style: { minHeight: '84px' },
        oninput: live((t) => setP(obj, f.k, t.value)),
      });
      const level = (n) => () => {
        const v = ta.value,
          a = ta.selectionStart,
          b = ta.selectionEnd,
          s0 = v.lastIndexOf('\n', a - 1) + 1;
        let e0 = v.indexOf('\n', b);
        if (e0 < 0) e0 = v.length;
        const out = v
          .slice(s0, e0)
          .split('\n')
          .map((l) => l.replace(/^#{1,3} ?/, ''))
          .map((l) => (n === 1 ? l : '#'.repeat(n) + ' ' + l))
          .join('\n');
        ta.value = v.slice(0, s0) + out + v.slice(e0);
        setP(obj, f.k, ta.value);
        ctx.changed();
        ta.focus();
        ta.setSelectionRange(s0, s0 + out.length);
      };
      const tb = (label, title, n) =>
        h2('button', {
          type: 'button',
          class: 'mini',
          textContent: label,
          title,
          onmousedown: (e) => e.preventDefault(),
          onclick: level(n),
        });
      out.push(
        h2(
          'div',
          { class: 'f' },
          h2('div', { class: 'hint' }, f.label, helpBtn(f.label)),
          h2(
            'div',
            { class: 'row fmt' },
            tb('H1', t('Titre 1 (grand)'), 1),
            tb('H2', t('Titre 2 (moyen)'), 2),
            tb('Aa', t('Texte courant'), 3),
          ),
          ta,
          h2('div', {
            class: 'hint',
            textContent: t(
              'Une ligne par paragraphe. {total} = somme des valeurs. Le texte passe à la ligne et ne dépasse jamais l’anneau.',
            ),
          }),
        ),
      );
    } else if (f.t === 'bool') {
      const id = 'bf' + ++fieldSeq;
      const c = switchControl(h2, id, f.label, shown(f, obj, false), (v) => {
        setP(obj, f.k, v);
        ctx.changed();
        syncAll();
      });
      out.push(
        h2('div', { class: 'pp-switchrow f-sw' }, h2('span', {}, h2('label', { for: id, textContent: f.label }), helpBtn(f.label)), c.node),
      );
    } else if (f.t === 'color')
      out.push(
        h2(
          'div',
          { class: 'f' },
          h2('div', { class: 'hint' }, f.label, helpBtn(f.label)),
          colorSelect({
            value: shown(f, obj, 'blue'),
            options: f.autoLabel ? { '': t(f.autoLabel), ...palOpts } : palOpts, // '' = couleur automatique (ex. celle du texte de la colonne)
            text: true,
            onChange: (v) => {
              setP(obj, f.k, v);
              ctx.changed();
            },
          }),
        ),
      );
    else if (f.t === 'select' && f.icons) {
      const opts = typeof f.options === 'function' ? f.options(root, ctxIcons(ctx)) : f.options;
      out.push(
        h2(
          'div',
          { class: 'f' },
          h2('div', { class: 'hint' }, f.label, helpBtn(f.label)),
          iconSelect({
            value: shown(f, obj, Object.keys(opts)[0]),
            options: opts,
            text: true,
            root,
            icons: ctxIcons(ctx),
            refresh: () => ctx.restructure(),
            onChange: (v) => {
              setP(obj, f.k, v);
              ctx.changed();
              syncAll(); // les champs qui dépendent de l'icône (style, trait de la pastille) se débloquent tout de suite
            },
          }),
        ),
      );
    } else if (f.t === 'select' && RICH_ICONS[f.k] && Object.keys(f.options).every((k) => k in RICH_ICONS[f.k])) {
      const opts = f.options;
      const ic = RICH_ICONS[f.k];
      out.push(
        h2(
          'div',
          { class: 'f' },
          h2('div', { class: 'hint' }, f.label, helpBtn(f.label)),
          richSelect({
            value: shown(f, obj, Object.keys(opts)[0]),
            options: opts,
            text: true,
            lead: (k) => ico(ic[k] || 'circle'),
            onChange: (v) => {
              setP(obj, f.k, v);
              ctx.changed();
              syncAll();
            },
          }),
        ),
      );
    } else if (f.t === 'select' && choiceKind(f)) {
      const kind = choiceKind(f);
      out.push(
        withReset(f, false, (id, commit) =>
          kind === 'lines'
            ? lineThumbsControl(h2, f.label, orderedOptions(f.options), shown(f, obj, Object.keys(f.options)[0]), commit)
            : kind === 'rings'
              ? ringThumbsControl(h2, f.label, orderedOptions(f.options), shown(f, obj, Object.keys(f.options)[0]), commit)
              : kind === 'widths'
                ? widthThumbsControl(h2, f.label, orderedOptions(f.options), shown(f, obj, Object.keys(f.options)[0]), commit)
                : kind === 'thumbs'
                  ? thumbsControl(h2, f.label, orderedOptions(f.options), shown(f, obj, Object.keys(f.options)[0]), commit)
                  : kind === 'steps'
                    ? stepsControl(h2, f.label, orderedOptions(f.options), shown(f, obj, Object.keys(f.options)[0]), commit)
                    : segControl(h2, f.label, orderedOptions(f.options), shown(f, obj, Object.keys(f.options)[0]), commit),
        ),
      );
    } else if (f.t === 'select') {
      const opts = typeof f.options === 'function' ? f.options(root, ctxIcons(ctx)) : f.options;
      const sel = h2(
        'select',
        { onchange: live((t) => setP(obj, f.k, t.value)) },
        orderedOptions(opts).map(([v, l]) => h2('option', { value: v, textContent: l })),
      );
      sel.value = shown(f, obj, Object.keys(opts)[0]);
      out.push(labelled(h2, f.label, sel));
    } else if (f.t === 'list') {
      const arr = obj[f.k] || (obj[f.k] = []);
      const box = h2('div', {}, h2('div', { class: 'hint', textContent: f.label }));
      arr.forEach((it, i) => {
        const mv = (d) => () => {
          const j = i + d;
          if (j < 0 || j >= arr.length) return;
          [arr[i], arr[j]] = [arr[j], arr[i]];
          ctx.restructure();
        };
        box.append(
          h2(
            'div',
            { class: 'col-card', dataset: { path: `${f.k}.${i}` } },
            h2(
              'div',
              { class: 'chd' },
              h2('span', { textContent: `#${i + 1}` }),
              h2(
                'span',
                { class: 'row' },
                h2('button', { type: 'button', class: 'mini', onclick: mv(-1) }, ico('arrow-up')),
                h2('button', { type: 'button', class: 'mini', onclick: mv(1) }, ico('arrow-down')),
                arr.length > (f.min ?? 1)
                  ? h2(
                      'button',
                      {
                        type: 'button',
                        class: 'mini danger',
                        title: 'Supprimer',
                        onclick: () => {
                          arr.splice(i, 1);
                          ctx.restructure();
                        },
                      },
                      ico('x'),
                    )
                  : null,
              ),
            ),
            buildFields(f.fields, it, ctx, palOpts, h2, root),
          ),
        );
      });
      if (arr.length < (f.max || 12))
        box.append(
          h2('button', {
            type: 'button',
            textContent: '+ Ajouter',
            onclick: () => {
              arr.push(f.item(arr.length));
              ctx.restructure();
            },
          }),
        );
      else if (f.full) box.append(h2('p', { class: 'hint', textContent: t(f.full) })); // maximum atteint : on dit pourquoi le bouton a disparu
      out.push(box);
    } else if (f.t === 'table') out.push(tableField(f, obj, ctx, palOpts, h2));
    if (f.when) {
      const nodes = out.slice(start).filter((n) => n && n.nodeType === 1);
      if (nodes.length) deps.push(dependent(f, nodes, obj, h2, out, root));
    }
  }
  if (deps.length) {
    const run = () => deps.forEach((d) => d());
    run();
    /* un parent bascule : ses enfants se mettent à jour sur place, sans reconstruire le panneau (le focus clavier reste) */
    const entry = { run, anchor: out.find((n) => n && n.nodeType === 1), seen: false, miss: 0 };
    syncs.add(entry);
    syncAll();
  }
  return out;
}

/** Champs qui dépendent d'un autre (`when`) : chaque rangée de contrôles construite par buildFields s'y enregistre */
const syncs = new Set();
const syncAll = () => {
  for (const e of syncs) {
    if (e.anchor && e.anchor.isConnected) e.seen = true;
    else if (e.seen || ++e.miss > 50) {
      syncs.delete(e);
      continue;
    }
    e.run();
  }
};
let whySeq = 0;
const BLOCKED = ['click', 'mousedown', 'keydown', 'keyup', 'beforeinput', 'input', 'change', 'paste', 'cut', 'drop'];
/** Applique `when` à un champ : sans `why` il est masqué (n'a de sens que pour un autre mode), avec `why` il est grisé et la phrase s'affiche dessous.
    Grisé = `aria-disabled` (jamais `disabled`) : le champ reste focalisable et lisible au lecteur d'écran, mais n'est plus modifiable. */
function dependent(f, nodes, obj, h2, out, root = obj) {
  const why = f.why ? h2('div', { class: 'dep-why', id: 'dw' + ++whySeq, hidden: true, textContent: t(f.why) }) : null;
  if (why) out.splice(out.indexOf(nodes[nodes.length - 1]) + 1, 0, why);
  nodes.forEach((n) => n.classList.add('f-dep'));
  const block = (e) => {
    if (e.type === 'keydown' && e.key === 'Tab') return;
    e.stopPropagation();
    e.preventDefault();
  };
  const first = nodes[0].querySelector('[id^="bf"]') || nodes[0].querySelector('input,select,textarea,button');
  if (why && first) first.setAttribute('aria-describedby', why.id);
  const off = new WeakMap();
  return () => {
    const on = !!f.when(obj, root); // champ d'un élément de liste : `root` = les réglages de la dataviz
    nodes.forEach((n) => {
      n.hidden = !on && !why;
      n.classList.toggle('dep-off', !on && !!why);
      if (!on && why) n.setAttribute('aria-disabled', 'true');
      else n.removeAttribute('aria-disabled');
      if (!on && why && !off.get(n)) {
        BLOCKED.forEach((ev) => n.addEventListener(ev, block, true));
        off.set(n, true);
      } else if ((on || !why) && off.get(n)) {
        BLOCKED.forEach((ev) => n.removeEventListener(ev, block, true));
        off.set(n, false);
      }
    });
    if (why) why.hidden = on;
  };
}
