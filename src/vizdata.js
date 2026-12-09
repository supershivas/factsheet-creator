/* Onglet « Données » de l'éditeur de dataviz : tableau éditable (saisie, collage depuis Excel/Sheets, import CSV/TSV/JSON, export CSV).
   Un adaptateur décrit comment lire et écrire les données d'un type :
   { cols: [{ name, label, type, node?, onRename?, onDelete? }], rows(), get(i, j), set(i, j, v), addRow(), delRow(i), addCol?(), load(matrix, hasHeader) }
   Ce fichier construit la grille (`gridEditor`) ; le reste est dans src/vizdata/ : `adapters.js` (adaptateurs des types),
   `selection.js` (sélection comme un tableur, copie en texte tabulé), `clipboard.js` (collage, import avec aperçu, export CSV),
   `drag.js` (déplacement d'une ligne ou d'une colonne à la poignée). Exports publics inchangés (réexportés ici). */
import { h, ico } from './render.js';
import { t } from './i18n.js';
import { colorSelect } from './colorselect.js';
import { iconSelect } from './iconselect.js';
import { ctxIcons } from './viz/icons.js';
import { alertBox, confirmBox } from './dialogs.js';
import { num, parseMatrix, fileToMatrix, decimalOf } from './dataparse.js';
import { switchControl } from './controls.js';
import { mkToHtml, htmlToMk, wrapInline } from './editor.js';
import { tableAdapter, recordsAdapter } from './vizdata/adapters.js';
import { toCSV, hasHeader, importPreview, dataTools } from './vizdata/clipboard.js';
import { gridSelection } from './vizdata/selection.js';
import { trackDrag } from './vizdata/drag.js';

export { parseMatrix, fileToMatrix, num };
export { toCSV, hasHeader, importPreview, tableAdapter, recordsAdapter };

/** « 2 lignes, 1 colonne » masquées */
export const hiddenText = ({ rows, cols }) =>
  [rows ? `${rows} ${rows > 1 ? t('lignes') : t('ligne')}` : '', cols ? `${cols} ${cols > 1 ? t('colonnes') : t('colonne')}` : '']
    .filter(Boolean)
    .join(', ');

/** Bouton œil : masquer / réafficher une ligne ou une colonne (les données restent) */
const eyeBtn = (hidden, onToggle) =>
  h(
    'button',
    {
      type: 'button',
      class: 'mini dg-eye' + (hidden ? ' on' : ''),
      title: hidden ? t('Réafficher') : t('Masquer'),
      'aria-label': hidden ? t('Réafficher') : t('Masquer'),
      'aria-pressed': String(hidden),
      onclick: onToggle,
    },
    ico(hidden ? 'eye-off' : 'eye'),
  );

/* ---------- Interface ---------- */

export function gridEditor(ad, ctx, { downloadName = 'data', locale } = {}) {
  const rebuild = () => ctx.restructure();
  ad.dec = decimalOf(locale);
  /* tableau */
  const table = h('table', { class: 'dg' + (ad.cols.some((c) => c.ml || c.rich) ? ' dg-top' : '') }); // cellules sur plusieurs lignes : tout aligné en haut
  /* barre de mise en forme des cellules `rich` : une seule, posée au-dessus de la cellule qui a le focus */
  let richFor = null; // { ed, save }
  const richBar = h('div', { class: 'dg-rbar', role: 'toolbar', 'aria-label': t('Mise en forme'), hidden: true });
  const rb = (label, title, fn, style) =>
    h(
      'button',
      {
        type: 'button',
        class: 'mini',
        title: t(title),
        'aria-label': t(title),
        style,
        onmousedown: (e) => e.preventDefault(), // la sélection reste dans la cellule
        onclick: () => {
          if (!richFor) return;
          richFor.ed.focus();
          fn(richFor.ed);
          richFor.save();
        },
      },
      label,
    );
  richBar.append(
    rb('B', 'Gras', () => document.execCommand('bold'), { fontWeight: 800 }),
    rb('I', 'Italique', () => document.execCommand('italic'), { fontStyle: 'italic' }),
    rb('U', 'Souligné', () => document.execCommand('underline'), { textDecoration: 'underline' }),
    rb(h('span', { textContent: 'AA' }), 'Capitales', (ed) => wrapInline(ed, 'up', '', true)),
    ...(ad.palette || []).map((k) =>
      rb(h('span', { class: 'dg-rsw', style: { background: `var(--c-${k})` } }), `${t('Couleur du texte')} : ${k}`, (ed) =>
        wrapInline(ed, 'c', k),
      ),
    ),
    rb(ico('x'), 'Couleur par défaut', (ed) => wrapInline(ed, 'c', null)),
  );
  const placeRich = () => {
    if (!richFor || !richFor.ed.isConnected) return;
    const r = richFor.ed.getBoundingClientRect();
    richBar.style.left = Math.max(8, r.left) + 'px';
    richBar.style.top = Math.max(8, r.top - (richBar.offsetHeight || 32) - 4) + 'px';
  };
  /* sélection de lignes, de colonnes ou d'un bloc (selection.js) ; outils d'import, d'export et de copie (clipboard.js) */
  const gs = gridSelection({ ad, table, ctx, rebuild });
  const { sel, pick, paintSel, allCols, focusGrid, copyBtn } = gs;
  const { apply, drop, ta, pasteBtn, tools } = dataTools(ad, ctx, { downloadName, locale, rebuild, sel: gs });
  /* rangée de lettres, comme un tableur : A, B, C… (clic ou glisser = colonnes) ; le coin sélectionne tout */
  /* poignées de déplacement : ligne (à côté de son numéro) et colonne de données (à côté de sa lettre) ; flèches du clavier = un rang */
  const rowItems = () => [...table.querySelectorAll(':scope > tbody > tr')].map((tr) => [tr]);
  const colItems = () => {
    const trs = [...table.querySelectorAll(':scope > thead > tr, :scope > tbody > tr')].filter(
      (tr) => ![...tr.children].some((c) => c.colSpan > 1), // bandeau d'en-tête commun : il ne suit pas
    );
    return ad.cols.map((_, j) => trs.map((tr) => tr.children[j + 1]).filter(Boolean));
  };
  const moveTo = (kind, from, to) => {
    if (kind === 'row') ad.moveRow(from, to);
    else ad.moveCol(from, to);
    rebuild();
  };
  const grip = (kind, k) =>
    h(
      'button',
      {
        type: 'button',
        class: 'dg-grip',
        title: t(
          kind === 'row' ? 'Glisser pour déplacer la ligne (flèches : un rang)' : 'Glisser pour déplacer la colonne (flèches : un rang)',
        ),
        'aria-label': t(kind === 'row' ? 'Déplacer la ligne' : 'Déplacer la colonne'),
        onpointerdown: (e) => {
          if (kind === 'row') trackDrag(e, { axis: 'y', from: k, items: rowItems(), onDrop: (to) => moveTo('row', k, to) });
          else {
            const all = colItems(),
              first = ad.cols.findIndex((_, j) => ad.canMoveCol(j)); // la colonne de libellés reste en place
            trackDrag(e, { axis: 'x', from: k - first, items: all.slice(first), onDrop: (to) => moveTo('col', k, to + first) });
          }
        },
        onkeydown: (e) => {
          const d = kind === 'row' ? { ArrowUp: -1, ArrowDown: 1 }[e.key] : { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!d) return;
          e.preventDefault();
          const to = k + d,
            ok = kind === 'row' ? to >= 0 && to < ad.rows() : to < ad.cols.length && ad.canMoveCol(to);
          if (ok) moveTo(kind, k, to);
        },
      },
      ico(kind === 'row' ? 'grip-vertical' : 'grip-horizontal'),
    );
  const letter = (j) => {
    let x = '';
    for (let n = j + 1; n > 0; n = Math.floor((n - 1) / 26)) x = String.fromCharCode(65 + ((n - 1) % 26)) + x;
    return x;
  };
  const letters = h(
    'tr',
    { class: 'dg-letters' },
    h(
      'th',
      { class: 'dg-n' },
      h('button', {
        type: 'button',
        class: 'dg-selall',
        title: t('Tout sélectionner'),
        'aria-label': t('Tout sélectionner'),
        onclick: () => {
          sel.mode = 'cols';
          sel.rows.clear();
          sel.cols = new Set(allCols());
          sel.anchor = 0;
          paintSel();
          focusGrid();
        },
      }),
    ),
    ...ad.cols.map((c, j) =>
      h(
        'th',
        { class: c.hidden ? 'dg-off' : '' },
        ad.moveCol && ad.canMoveCol(j) ? grip('col', j) : null,
        h('button', {
          type: 'button',
          class: 'dg-selcol',
          dataset: { selcol: j },
          textContent: letter(j),
          title: t('Sélectionner la colonne (glisser : plusieurs ; Maj : étendre ; Cmd/Ctrl : ajouter)'),
          'aria-label': `${t('Sélectionner la colonne')} ${letter(j)}`,
          onclick: (e) => e.detail === 0 && pick('cols', j, e), // clavier (la souris passe par mousedown)
        }),
      ),
    ),
    h('th', { class: 'dg-n' }),
  );
  const head = h(
    'tr',
    {},
    h('th', { class: 'dg-n' }),
    ...ad.cols.map((c, j) => {
      const th = h(
        'th',
        {},
        c.onRename
          ? h(
              'div',
              { class: 'dg-h' },
              c.palOpts
                ? colorSelect({
                    value: c.color,
                    options: c.palOpts,
                    onChange: (v) => {
                      c.onColor(v);
                      ctx.changed();
                    },
                  })
                : null,
              c.onDash
                ? h(
                    'button',
                    {
                      type: 'button',
                      class: 'mini' + (c.dash ? ' on' : ''),
                      title: t('Trait en tirets'),
                      'aria-label': t('Trait en tirets'),
                      'aria-pressed': String(!!c.dash),
                      onclick: (e) => {
                        const on = !c.dash;
                        c.dash = on;
                        c.onDash(on);
                        e.currentTarget.classList.toggle('on', on);
                        e.currentTarget.setAttribute('aria-pressed', String(on));
                        ctx.changed();
                      },
                    },
                    ico('line-dashed'),
                  )
                : null,
              c.onGroup
                ? h('input', {
                    type: 'text',
                    class: 'dg-group',
                    value: c.group,
                    placeholder: t('Groupe'),
                    title: t('Groupe de colonnes : les colonnes voisines de même groupe sont réunies sous un en-tête commun'),
                    oninput: (e) => {
                      c.onGroup(e.target.value);
                      ctx.changed();
                    },
                  })
                : null,
              h('input', {
                type: 'text',
                value: c.name,
                placeholder: `${t('Colonne')} ${j}`,
                oninput: (e) => {
                  c.onRename(e.target.value);
                  ctx.changed();
                },
              }),
              c.onHide
                ? eyeBtn(c.hidden, () => {
                    c.onHide(!c.hidden);
                    rebuild();
                  })
                : null,
              c.onDelete
                ? h(
                    'button',
                    {
                      type: 'button',
                      class: 'mini danger',
                      title: t('Supprimer'),
                      onclick: () => {
                        c.onDelete();
                        rebuild();
                      },
                    },
                    ico('x'),
                  )
                : null,
            )
          : h('span', { textContent: c.name }),
      );
      if (c.hidden) th.classList.add('dg-off');
      return th;
    }),
    h('th', { class: 'dg-n' }),
  );
  /* bandeau d'en-têtes communs (`band`) : une cellule par suite de colonnes voisines de même bandeau */
  let band = null;
  if (ad.cols.some((c) => c.band)) {
    band = h('tr', { class: 'dg-band' }, h('th', { class: 'dg-n' }));
    for (let j = 0; j < ad.cols.length;) {
      const b = ad.cols[j].band || '';
      let k = j;
      while (k + 1 < ad.cols.length && (ad.cols[k + 1].band || '') === b) k++;
      band.append(h('th', { colSpan: k - j + 1, class: b ? 'dg-band-on' : '', textContent: b }));
      j = k + 1;
    }
    band.append(h('th', { class: 'dg-n' }));
  }
  table.append(h('thead', {}, letters, band, head));
  const body = h('tbody');
  const rawCell = (i, j) => {
    const c = ad.cols[j],
      v = ad.get(i, j);
    const common = { 'data-r': i, 'data-c': j, ...(c.placeholder ? { placeholder: c.placeholder } : {}) };
    if (c.isIcon)
      return h(
        'td',
        {},
        iconSelect({
          value: v || 'none',
          options: c.select,
          text: true,
          root: ad.root,
          icons: ctxIcons(ctx),
          refresh: () => ctx.restructure && ctx.restructure(),
          onChange: (nv) => {
            ad.set(i, j, nv);
            ctx.changed();
          },
        }),
      );
    if (c.isBool) {
      const sw = switchControl(h, `dg-${i}-${j}-${Math.random().toString(36).slice(2, 6)}`, c.name, v === '1', (on) => {
        ad.set(i, j, on ? '1' : '');
        ctx.changed();
      });
      sw.node.title = t(c.name);
      return h('td', { class: 'dg-sw' }, sw.node);
    }
    if (c.isColor)
      return h(
        'td',
        {},
        colorSelect({
          value: v,
          options: c.select,
          text: true,
          onChange: (nv) => {
            ad.set(i, j, nv);
            ctx.changed();
          },
        }),
      );
    if (c.select) {
      const s = h(
        'select',
        {
          ...common,
          onchange: (e) => {
            ad.set(i, j, e.target.value);
            ctx.changed();
          },
        },
        Object.entries(c.select).map(([k, l]) => h('option', { value: k, textContent: l })),
      );
      s.value = v;
      return h('td', {}, s);
    }
    /* colonne `rich` : texte mis en forme, saisi dans la cellule (Entrée = retour à la ligne), stocké en balisage léger (htmlToMk) */
    if (c.rich) {
      const ed = h('div', {
        ...common,
        class: 'dg-rich',
        contentEditable: 'true',
        spellcheck: 'true',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': c.name,
        innerHTML: v ? mkToHtml(v) : '',
      });
      if (c.placeholder) ed.dataset.ph = c.placeholder;
      const save = () => {
        ad.set(i, j, htmlToMk(ed));
        ctx.changed();
        placeRich();
      };
      ed.addEventListener('input', save);
      /* nom d'une ligne (1re colonne) : Tab descend d'un niveau, Maj + Tab remonte, comme dans un champ simple */
      ed.addEventListener('keydown', (e) => {
        if (j !== 0 || !ad.levels || e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
        const l = ad.levels.get(i) + (e.shiftKey ? -1 : 1);
        if (l >= 0 && l <= ad.levels.max(i)) {
          e.preventDefault();
          setLevel(i, l);
        }
      });
      ed.addEventListener('focus', () => {
        richFor = { ed, save };
        richBar.hidden = false;
        placeRich();
        document.addEventListener('scroll', placeRich, true); // la barre suit la cellule quand le panneau défile
      });
      ed.addEventListener('blur', () => {
        if (richFor && richFor.ed === ed) richFor = null;
        richBar.hidden = true;
        document.removeEventListener('scroll', placeRich, true);
      });
      /* collage : un tableau entier passe par l'import, sinon du texte brut (jamais le HTML du presse-papiers) */
      ed.addEventListener('paste', (e) => {
        const txt = (e.clipboardData || window.clipboardData).getData('text/plain');
        e.preventDefault();
        const m = /\t/.test(txt) ? parseMatrix(txt) : null;
        if (m && i === 0 && j === 0) return apply(m);
        document.execCommand('insertText', false, txt);
      });
      return h('td', {}, ed);
    }
    /* colonne `ml` : texte sur plusieurs lignes (Entrée = retour à la ligne), la cellule grandit avec son contenu */
    const mk = c.ml
      ? (p) => {
          const ta = h('textarea', {
            ...p,
            class: 'dg-ml',
            rows: 1,
            value: v,
            title: c.ml === 'soft' ? t('Maj + Entrée : retour à la ligne') : null,
          });
          const fit = () => {
            ta.style.height = 'auto';
            ta.style.height = ta.scrollHeight + 'px';
          };
          ta.addEventListener('input', fit);
          requestAnimationFrame(fit);
          return ta;
        }
      : (p) => h('input', { ...p, type: 'text', inputMode: c.type === 'number' ? 'decimal' : 'text', value: v });
    const inp = mk({
      ...common,
      oninput: (e) => {
        ad.set(i, j, e.target.value);
        ctx.changed();
      },
      onkeydown: (e) => {
        const go = (di, dj) => {
          const n = table.querySelector(`[data-r="${i + di}"][data-c="${j + dj}"]`);
          if (n) {
            e.preventDefault();
            n.focus();
            n.select && n.select();
          }
        };
        if (c.ml === 'soft') {
          /* libellé : Maj + Entrée = retour à la ligne ; Entrée descend comme dans une cellule simple ; flèches dans le texte s'il a plusieurs lignes */
          if (e.key === 'Enter' && e.shiftKey) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            go(1, 0);
            return;
          }
          if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.value.includes('\n')) return;
        } else if (c.ml) return; // cellule multiligne : Entrée et flèches restent dans le texte
        if (j === 0 && ad.levels && e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) {
          /* nom d'une ligne : Tab descend d'un niveau, Maj+Tab remonte (aux bornes 1 et 4, le focus avance) */
          const l = ad.levels.get(i) + (e.shiftKey ? -1 : 1);
          if (l >= 0 && l <= ad.levels.max(i)) {
            e.preventDefault();
            setLevel(i, l);
          }
          return;
        }
        if (e.key === 'Enter' || e.key === 'ArrowDown') go(1, 0);
        else if (e.key === 'ArrowUp') go(-1, 0);
      },
      onpaste: (e) => {
        const txt = (e.clipboardData || window.clipboardData).getData('text/plain');
        if (!/[\t\n]/.test(txt.trim())) return;
        const m = parseMatrix(txt);
        if (!m) return;
        e.preventDefault();
        if (i === 0 && j === 0) {
          apply(m);
          return;
        }
        m.forEach((r, di) => {
          while (ad.rows() <= i + di) ad.addRow();
          r.forEach((val, dj) => {
            if (j + dj < ad.cols.length) ad.set(i + di, j + dj, val);
          });
        });
        rebuild();
      },
    });
    return h('td', {}, inp);
  };
  /* première colonne : niveau de la ligne (boutons de retrait, nom décalé), pour tous les types de dataviz */
  const cell = (i, j) => {
    const td = rawCell(i, j);
    if (j !== 0 || !ad.levels) return td;
    const field = td.querySelector('input, textarea, .dg-rich'); // cellule riche (noms mis en forme) comprise
    const body = field && field.parentNode === td ? field : h('div', { class: 'dg-lvl-body' }, ...td.childNodes);
    const out = h(
        'button',
        {
          type: 'button',
          class: 'mini dg-lvl-btn',
          title: t('Remonter d’un niveau (1 à 4)'),
          'aria-label': t('Remonter d’un niveau'),
          onclick: () => setLevel(i, ad.levels.get(i) - 1),
        },
        ico('indent-decrease'),
      ),
      inBtn = h(
        'button',
        {
          type: 'button',
          class: 'mini dg-lvl-btn',
          title: t('Descendre d’un niveau (1 à 4)'),
          'aria-label': t('Descendre d’un niveau'),
          onclick: () => setLevel(i, ad.levels.get(i) + 1),
        },
        ico('indent-increase'),
      );
    lvlUps[i] = () => {
      const l = ad.levels.get(i);
      if (field) {
        field.style.paddingLeft = 8 + l * 14 + 'px';
        field.dataset.level = l;
        field.title = `${t('Niveau')} ${l + 1}` + (ad.cols[0].ml === 'soft' ? ' · ' + t('Maj + Entrée : retour à la ligne') : '');
      } else {
        body.style.paddingLeft = l * 14 + 'px';
        body.title = `${t('Niveau')} ${l + 1}`;
      }
      out.disabled = l <= 0;
      inBtn.disabled = l >= ad.levels.max(i);
    };
    lvlUps[i]();
    td.replaceChildren(h('div', { class: 'dg-lvl' }, out, inBtn, body));
    return td;
  };
  /* niveau d'une ligne changé sur place (sans reconstruire le tableau : le focus reste) ; les lignes suivantes revoient leur maximum */
  const lvlUps = [];
  const setLevel = (i, l) => {
    if (l < 0 || l > ad.levels.max(i)) return;
    ad.levels.set(i, l);
    lvlUps.forEach((u) => u && u());
    ctx.changed();
  };
  for (let i = 0; i < ad.rows(); i++) {
    body.append(
      h(
        'tr',
        { class: ad.hide && ad.hide.get(i) ? 'dg-off' : '' },
        h(
          'td',
          { class: 'dg-n' },
          ad.moveRow && ad.rows() > 1 ? grip('row', i) : null,
          h('button', {
            type: 'button',
            class: 'dg-selrow',
            dataset: { selrow: i },
            textContent: String(i + 1),
            title: t('Sélectionner la ligne (glisser : plusieurs ; Maj : étendre ; Cmd/Ctrl : ajouter)'),
            onclick: (e) => e.detail === 0 && pick('rows', i, e), // clavier (la souris passe par mousedown)
          }),
        ),
        ...ad.cols.map((_, j) => {
          const td = cell(i, j);
          if (ad.cols[j].hidden) td.classList.add('dg-off');
          td.dataset.ri = i;
          td.dataset.cj = j;
          return td;
        }),
        h(
          'td',
          { class: 'dg-n dg-acts' },
          ad.hide
            ? eyeBtn(ad.hide.get(i), () => {
                ad.hide.set(i, !ad.hide.get(i));
                rebuild();
              })
            : null,
          ad.rows() > 1
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'mini danger',
                  title: t('Supprimer'),
                  onclick: () => {
                    ad.delRow(i);
                    rebuild();
                  },
                },
                ico('x'),
              )
            : null,
        ),
      ),
    );
  }
  table.append(body);
  const adds = h(
    'div',
    { class: 'row' },
    h(
      'button',
      {
        type: 'button',
        class: 'pp-btn',
        onclick: () => {
          ad.addRow();
          rebuild();
        },
      },
      ico('plus'),
      h('span', { textContent: t('+ Ligne') }),
    ),
    ad.addCol
      ? h(
          'button',
          {
            type: 'button',
            class: 'pp-btn',
            onclick: () => {
              ad.addCol();
              rebuild();
            },
          },
          ico('plus'),
          h('span', { textContent: ad.colLabel }),
        )
      : null,
    ad.transpose
      ? h(
          'button',
          {
            type: 'button',
            class: 'pp-btn',
            title: t('Les lignes deviennent des colonnes et inversement'),
            onclick: async () => {
              const why = ad.transpose.blocked();
              if (why) return alertBox(why);
              if (
                ad.transpose.lossy() &&
                !(await confirmBox(t('Inverser fait perdre les niveaux, types de ligne et groupes de colonnes. Continuer ?'), {
                  ok: t('Inverser'),
                }))
              )
                return;
              ad.transpose.run();
              rebuild();
            },
          },
          ico('arrows-exchange'),
          h('span', { textContent: t('Inverser lignes et colonnes') }),
        )
      : null,
    ad.hide && (ad.hide.count().rows || ad.hide.count().cols)
      ? h(
          'button',
          {
            type: 'button',
            class: 'pp-btn',
            onclick: () => {
              ad.hide.showAll();
              rebuild();
            },
          },
          ico('eye'),
          h('span', { textContent: `${t('Tout réafficher')} (${hiddenText(ad.hide.count())})` }),
        )
      : null,
  );

  tools.prepend(copyBtn);
  /* cellules sur plusieurs lignes : leur hauteur suit le contenu à la largeur réelle (mesurée trop tôt, la colonne était plus étroite) */
  let lastW = 0;
  new ResizeObserver(() => {
    const w = table.offsetWidth;
    if (!w || w === lastW) return;
    lastW = w;
    table.querySelectorAll('textarea.dg-ml').forEach((ta) => {
      ta.style.height = 'auto';
      ta.style.height = ta.scrollHeight + 'px';
    });
  }).observe(table);
  return h(
    'div',
    { class: 'dg-wrap' },
    drop,
    h('details', {}, h('summary', { textContent: t('Coller un tableau') }), h('div', { class: 'body' }, ta, pasteBtn)),
    h('div', { class: 'dg-scroll' }, table),
    richBar,
    adds,
    tools,
  );
}
