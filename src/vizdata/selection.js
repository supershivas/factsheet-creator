/* Grille de données des dataviz — sélection comme dans un tableur, et sa copie en texte tabulé.
   `gridSelection({ ad, table, ctx, rebuild })` pose les écouteurs sur le tableau et rend les outils dont la grille a besoin. */
import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { alertBox } from '../dialogs.js';
import { stripMk } from '../viz/util.js';

export function gridSelection({ ad, table, ctx, rebuild }) {
  /* ----- sélection de lignes, de colonnes ou d'un bloc, pour copier (Cmd/Ctrl + C ou « Copier la sélection ») -----
     Clic sur un numéro de ligne / la poignée d'une colonne : la sélectionne ; Maj + clic : étend ; Cmd/Ctrl + clic : ajoute ou retire.
     Maj + clic dans une cellule : bloc entre la cellule qui avait le focus et celle-ci. Copie en texte tabulé (Excel, Sheets) ;
     une sélection de colonnes emporte leurs en-têtes. */
  const allRows = () => [...Array(ad.rows()).keys()],
    allCols = () => ad.cols.map((_, j) => j);
  const sel = { mode: null, rows: new Set(), cols: new Set(), anchor: null }; // mode : 'rows' | 'cols' | 'block' | null
  let lastCell = null; // [i, j] de la dernière cellule qui a eu le focus (ancre du Maj + clic)
  const range = (a, b) => {
    const out = [];
    for (let k = Math.min(a, b); k <= Math.max(a, b); k++) out.push(k);
    return out;
  };
  const selRows = () => (sel.mode === 'cols' ? allRows() : [...sel.rows].sort((a, b) => a - b)),
    selCols = () => (sel.mode === 'rows' ? allCols() : [...sel.cols].sort((a, b) => a - b));
  const hasSel = () => !!sel.mode && selRows().length > 0 && selCols().length > 0;
  function pick(mode, k, e) {
    const set = mode === 'rows' ? sel.rows : sel.cols;
    if (sel.mode !== mode) {
      sel.mode = mode;
      sel.rows.clear();
      sel.cols.clear();
      sel.anchor = null;
    }
    if (e && e.shiftKey && sel.anchor != null) range(sel.anchor, k).forEach((x) => set.add(x));
    else if (e && (e.metaKey || e.ctrlKey)) set.has(k) ? set.delete(k) : set.add(k);
    else {
      set.clear();
      set.add(k);
    }
    if (!(e && e.shiftKey)) sel.anchor = k;
    if (!set.size) sel.mode = null;
    paintSel();
  }
  function clearSel() {
    if (!sel.mode) return;
    sel.mode = null;
    sel.rows.clear();
    sel.cols.clear();
    paintSel();
  }
  const cellText = (i, j) => {
    const c = ad.cols[j],
      v = String(ad.get(i, j) ?? '');
    return (c.rich || c.ml ? stripMk(v) : v).replace(/\r?\n|\u2028/g, ' ').replace(/\t/g, ' ');
  };
  const selTSV = () => {
    const R = selRows(),
      C = selCols(),
      lines = R.map((i) => C.map((j) => cellText(i, j)).join('\t'));
    if (sel.mode === 'cols') lines.unshift(C.map((j) => String(ad.cols[j].name || ad.cols[j].label || '')).join('\t'));
    return lines.join('\n');
  };
  const copyBtn = h(
    'button',
    {
      type: 'button',
      class: 'pp-btn',
      style: { display: 'none' }, // `.pp-btn` est en flex : l'attribut hidden ne suffirait pas
      onclick: async () => {
        if (!hasSel()) return;
        try {
          await navigator.clipboard.writeText(selTSV());
          ctx.note && ctx.note(t('Sélection copiée.'));
        } catch (e) {
          alertBox(t('Copie impossible : utilisez Cmd/Ctrl + C.'));
        }
      },
    },
    ico('copy'),
    h('span'),
  );
  function paintSel() {
    const R = new Set(selRows()),
      C = new Set(selCols()),
      on = hasSel();
    table
      .querySelectorAll('td[data-ri]')
      .forEach((td) => td.classList.toggle('dg-sel', on && R.has(+td.dataset.ri) && C.has(+td.dataset.cj)));
    table.querySelectorAll('[data-selrow]').forEach((b) => b.classList.toggle('on', on && sel.mode !== 'cols' && R.has(+b.dataset.selrow)));
    table.querySelectorAll('[data-selcol]').forEach((b) => b.classList.toggle('on', on && sel.mode !== 'rows' && C.has(+b.dataset.selcol)));
    copyBtn.style.display = on ? '' : 'none';
    if (on) copyBtn.lastChild.textContent = `${t('Copier la sélection')} (${R.size} × ${C.size})`;
  }
  /* Sélection à la souris, comme un tableur :
     - glisser d'une cellule à une autre = bloc (le champ quitte l'édition dès qu'on sort de la cellule de départ) ;
       un clic simple reste une saisie dans la cellule et retire la sélection ; Maj + clic = bloc depuis la dernière cellule ;
     - lettre d'une colonne / numéro d'une ligne : clic = la sélectionne, glisser = plusieurs, Maj = étendre, Cmd/Ctrl = ajouter.
     Après une sélection, le tableau prend le focus : Cmd/Ctrl + C copie, Suppr efface les cellules de texte et de nombre. */
  table.tabIndex = -1;
  const focusGrid = () => {
    const a = document.activeElement;
    if (a && a !== table && table.contains(a) && a.blur) a.blur();
    table.focus({ preventScroll: true });
  };
  table.addEventListener('focusin', (e) => {
    const td = e.target.closest && e.target.closest('td[data-ri]');
    if (td) lastCell = [+td.dataset.ri, +td.dataset.cj];
  });
  let drag = null; // { kind: 'cell' | 'rows' | 'cols', i, j, moved }
  const block = (i0, j0, i1, j1) => {
    sel.mode = 'block';
    sel.rows = new Set(range(i0, i1));
    sel.cols = new Set(range(j0, j1));
    paintSel();
  };
  table.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const rb = e.target.closest && e.target.closest('[data-selrow]'),
      cb = e.target.closest && e.target.closest('[data-selcol]');
    if (rb || cb) {
      e.preventDefault();
      const kind = rb ? 'rows' : 'cols',
        k = +(rb ? rb.dataset.selrow : cb.dataset.selcol);
      pick(kind, k, e);
      drag = { kind, k, moved: false, toggle: e.metaKey || e.ctrlKey };
      focusGrid();
      return;
    }
    const td = e.target.closest && e.target.closest('td[data-ri]');
    if (!td) return;
    const i = +td.dataset.ri,
      j = +td.dataset.cj;
    if (e.shiftKey && lastCell) {
      e.preventDefault(); // pas de sélection de texte dans le champ
      block(lastCell[0], lastCell[1], i, j);
      focusGrid();
      return;
    }
    clearSel();
    drag = { kind: 'cell', i, j, moved: false };
  });
  table.addEventListener('mouseover', (e) => {
    if (!drag) return;
    if (drag.kind === 'cell') {
      const td = e.target.closest && e.target.closest('td[data-ri]');
      if (!td) return;
      const i = +td.dataset.ri,
        j = +td.dataset.cj;
      if (!drag.moved && i === drag.i && j === drag.j) return;
      if (!drag.moved) {
        drag.moved = true;
        table.classList.add('dg-dragging');
        focusGrid();
      }
      const ws = window.getSelection && window.getSelection();
      if (ws) ws.removeAllRanges();
      block(drag.i, drag.j, i, j);
      return;
    }
    /* glisser sur les numéros de ligne ou les lettres de colonne */
    const n = e.target.closest && e.target.closest(drag.kind === 'rows' ? '[data-selrow]' : '[data-selcol]');
    if (!n) return;
    const k = +(drag.kind === 'rows' ? n.dataset.selrow : n.dataset.selcol);
    if (k === drag.k && !drag.moved) return;
    drag.moved = true;
    const set = drag.kind === 'rows' ? sel.rows : sel.cols;
    if (!drag.toggle) set.clear();
    range(drag.k, k).forEach((x) => set.add(x));
    sel.mode = drag.kind;
    paintSel();
  });
  const endDrag = () => {
    if (!drag) return;
    drag = null;
    table.classList.remove('dg-dragging');
  };
  document.addEventListener('mouseup', endDrag);
  /* Suppr / Retour arrière sur une sélection (le tableau a le focus) : vide les cellules de texte et de nombre, un pas d'historique */
  table.addEventListener('keydown', (e) => {
    if (e.target !== table || !hasSel() || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
    e.preventDefault();
    let n = 0;
    for (const i of selRows())
      for (const j of selCols()) {
        const c = ad.cols[j];
        if (c.select || c.isColor || c.isBool || c.isIcon || c.rich) continue;
        ad.set(i, j, '');
        n++;
      }
    if (n) rebuild();
  });
  /* Cmd/Ctrl + C : la sélection du tableau, sauf si du texte est choisi dans un champ (copie habituelle) */
  table.addEventListener('copy', (e) => {
    if (!hasSel()) return;
    const a = document.activeElement;
    if (a && /INPUT|TEXTAREA/.test(a.tagName) && a.selectionStart !== a.selectionEnd) return; // texte choisi dans un champ : copie habituelle
    e.preventDefault();
    e.clipboardData.setData('text/plain', selTSV());
  });
  return { sel, pick, clearSel, paintSel, hasSel, selRows, selCols, selTSV, cellText, allRows, allCols, copyBtn, focusGrid };
}
