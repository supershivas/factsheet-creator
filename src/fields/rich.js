/* Champs du panneau — éditeur de texte riche : l'effet est visible dans le champ, le balisage reste interne
   (`mkToHtml` / `htmlToMk`, `wrapInline`, `richEditor`). Nouvelle accolade : `inlineMk` (viz/inline.js), `stripInline`, `htmlToMk` / `fmtStyle`. */
import { h, ico } from '../render.js';
import { inlineMk } from '../viz/util.js';
import { t } from '../i18n.js';
import { PSTYLES, GROUPS, HASH_KEYS, parseLine, prefixOf, styleOf, specOf, hasAdv } from '../textstyles.js';
import { advPanel } from '../textadv.js';
import { FONT, TYPE } from '../tokens.js';
import { promptBox } from '../dialogs.js';
import { pasteHtmlToMk, plainToMk } from './paste.js';

/* ---------- Éditeur de texte riche : l'effet est visible dans le champ, le balisage reste interne ----------
   Stockage : **gras**  ~~italique~~  __souligné__  « - » en début de ligne = puce. */
/** ty : typographie automatique du document (le champ montre le texte comme l'aperçu) */
export const mkToHtml = (t, ty) => {
  const inline = (x) => inlineMk(x, true, ty);
  const lines = String(t || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((l) => l.trim());
  let html = '',
    list = ''; // list : '' | 'ul' | 'ol'
  const close = () => {
    if (list) {
      html += `</${list}>`;
      list = '';
    }
  };
  for (const l of lines) {
    const hd = parseLine(l.trim());
    if (hd.key) {
      close();
      const P = styleOf(hd.key);
      html += P.hash ? `<h${P.hash}>${inline(hd.text)}</h${P.hash}>` : `<div data-st="${P.k}">${inline(hd.text)}</div>`;
      continue;
    }
    const m = l.trim().match(/^[-•]\s+(.*)$/),
      n = l.trim().match(/^(\d{1,2})\.\s+(.*)$/),
      kind = m ? 'ul' : n ? 'ol' : '';
    if (kind !== list) {
      close();
      if (kind) {
        html += `<${kind}>`;
        list = kind;
      }
    }
    html += kind ? `<li>${inline((m || n)[kind === 'ul' ? 1 : 2])}</li>` : `<div>${inline(l.trim())}</div>`;
  }
  close();
  return html || '<div><br></div>';
};
export function htmlToMk(root) {
  const lines = [];
  let cur = [];
  const keyOf = (r) => [r.b, r.i, r.u, r.sup, r.sub, r.s, r.c, r.h, r.up, r.sc, r.a].join('|');
  const emit = () => {
    const runs = [];
    for (const r of cur) {
      const l = runs[runs.length - 1];
      if (l && keyOf(l) === keyOf(r)) l.t += r.t;
      else runs.push({ ...r });
    }
    return runs
      .filter((r) => r.t !== '')
      .map((r) => {
        if (!r.t.trim()) return r.t;
        const [, lead, core, tail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(r.t); // espaces du bord hors du balisage (« ~~ mot~~ » décalait la ligne)
        let t = core;
        if (r.sub) t = `,,${t},,`;
        if (r.sup) t = `^^${t}^^`;
        if (r.i) t = `~~${t}~~`;
        if (r.b) t = `**${t}**`;
        if (r.u) t = `__${t}__`;
        if (r.s) t = `{s|${t}}`;
        if (r.up) t = `{up|${t}}`;
        if (r.sc) t = `{sc|${t}}`;
        if (r.a) t = `{a:${r.a}|${t}}`;
        if (r.h) t = `{h:${r.h}|${t}}`;
        if (r.c) t = `{c:${r.c}|${t}}`;
        return lead + t + tail;
      })
      .join('');
  };
  const flush = (bullet, pre = '') => {
    const t = emit().trim();
    cur = [];
    if (t) lines.push((typeof bullet === 'string' ? bullet : bullet ? '- ' : pre) + t);
  };
  const walk = (n, st, bullet) => {
    if (n.nodeType === 3) {
      cur.push({ t: n.nodeValue.replace(/[ \n]/g, ' '), ...st });
      return;
    }
    if (n.nodeType !== 1) return;
    const tag = n.tagName,
      fw = n.style.fontWeight,
      s = { ...st };
    if (tag === 'BR') {
      cur.push({ t: '\u2028', ...st });
      return;
    } // retour à la ligne (Maj + Entrée) : reste dans le paragraphe
    if (tag === 'B' || tag === 'STRONG' || fw === 'bold' || +fw >= 600) s.b = true;
    if (tag === 'I' || tag === 'EM' || n.style.fontStyle === 'italic') s.i = true;
    if (tag === 'SUP') s.sup = true;
    if (tag === 'SUB') s.sub = true;
    if (tag === 'U' || /underline/.test(n.style.textDecoration)) s.u = true;
    if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL' || /line-through/.test(n.style.textDecoration)) s.s = true;
    const f = tag === 'SPAN' && n.dataset.f; // couleur, surlignage, capitales, petites capitales, lien (voir inlineMk)
    if (f) {
      const [k, ...v] = f.split(':'),
        val = v.join(':');
      if (k === 'c' || k === 'h' || k === 'a') s[k] = val;
      else if (k === 'up' || k === 'sc') s[k] = true;
    }
    if (tag === 'UL') {
      for (const c of n.childNodes) walk(c, s, true);
      return;
    }
    if (tag === 'OL') {
      let k = 0;
      for (const c of n.childNodes) walk(c, s, c.tagName === 'LI' ? `${++k}. ` : true);
      return;
    }
    if (tag === 'DIV' && n.dataset.st) {
      if (cur.length) flush(bullet);
      for (const c of n.childNodes) walk(c, s, bullet);
      flush(bullet, prefixOf(n.dataset.st));
      return;
    }
    if (/^H[1-5]$/.test(tag)) {
      if (cur.length) flush(bullet);
      for (const c of n.childNodes) walk(c, s, bullet);
      flush(bullet, '#'.repeat(+tag[1]) + ' ');
      return;
    }
    const block = tag === 'LI' || tag === 'DIV' || tag === 'P';
    if (block && cur.length) flush(bullet);
    const b2 = bullet || tag === 'LI';
    for (const c of n.childNodes) walk(c, s, b2);
    if (block) flush(b2);
  };
  for (const c of root.childNodes)
    walk(c, { b: false, i: false, u: false, sup: false, sub: false, s: false, c: '', h: '', up: false, sc: false, a: '' }, false);
  flush(false);
  return lines.join('\n');
}
/* style d'aperçu d'une mise en forme dans le champ de saisie */
const fmtStyle = (f) => {
  const [k, ...v] = f.split(':'),
    val = v.join(':');
  return k === 'c'
    ? { color: `var(--c-${val})` }
    : k === 'h'
      ? { background: `var(--c-${val})` }
      : k === 'up'
        ? { textTransform: 'uppercase' }
        : k === 'sc'
          ? { fontVariantCaps: 'small-caps' }
          : {};
};
let galleryOpen = false,
  moreOpen = false; // la galerie de styles reste ouverte d'un éditeur à l'autre (le temps de la session)
/** Entoure le texte sélectionné dans `ed` d'une mise en forme en accolade (`type` : c, h, s, up, sc, a ; `val` : clé de couleur, adresse…) :
    spans `data-f` relus par htmlToMk. `toggle` : retire la mise en forme si elle y est déjà ; `val === null` : la retire. Rend vrai si la sélection a été reposée. */
export function wrapInline(ed, type, val, toggle) {
  const sl = window.getSelection();
  if (!sl.rangeCount || sl.isCollapsed || !ed.contains(sl.anchorNode)) return false;
  const r = sl.getRangeAt(0),
    is = (e) => e.dataset.f === type || e.dataset.f.startsWith(type + ':');
  const had = [...ed.querySelectorAll('span[data-f]')].some((e) => is(e) && r.intersectsNode(e));
  const nodes = [],
    w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode()))
    if (r.intersectsNode(n) && n.nodeValue)
      nodes.push({ n, a: n === r.startContainer ? r.startOffset : 0, b: n === r.endContainer ? r.endOffset : n.nodeValue.length });
  [...ed.querySelectorAll('span[data-f]')].filter((e) => is(e) && r.intersectsNode(e)).forEach((e) => e.replaceWith(...e.childNodes));
  let first = null,
    last = null;
  if (!(toggle && had) && val !== null) {
    const f = val ? `${type}:${val}` : type;
    for (const { n, a, b } of nodes) {
      if (!n.parentNode || a >= b) continue;
      const mid = n.splitText(a);
      mid.splitText(b - a);
      const sp = h('span', { dataset: { f }, class: type === 'a' ? 'lnk' : '', style: fmtStyle(f) });
      mid.replaceWith(sp);
      sp.append(mid);
      first ||= sp;
      last = sp;
    }
    if (first) {
      const nr = document.createRange();
      nr.setStartBefore(first);
      nr.setEndAfter(last);
      sl.removeAllRanges();
      sl.addRange(nr);
    }
  }
  ed.normalize();
  return !!first;
}
export function richEditor(value, onChange, opts = {}) {
  const ed = h('div', { class: 're', contentEditable: 'true', spellcheck: 'true', innerHTML: mkToHtml(value, opts.typo) });
  /* niveaux de mise en forme : 'full' (styles de paragraphe, listes, tout le balisage en ligne), 'inline' (tout le balisage en ligne, sans paragraphes : le dessin passe par inlineMk), 'basic' (gras, italique, souligné : ce que savent rendre les textes dessinés dans un graphique) */
  const level = opts.level || (opts.bullets === false ? 'inline' : 'full');
  const full = level === 'full',
    chart = level === 'chart'; // textes dessinés dans un graphique (libellés de l'anneau) : gras, italique, souligné, couleur, capitales
  const cmd = (c) => () => {
    ed.focus();
    document.execCommand(c);
    onChange(htmlToMk(ed));
    sync();
  };
  const mk = (label, title, c, style) => {
    const b = h('button', {
      type: 'button',
      class: 'mini',
      textContent: label,
      title,
      style,
      dataset: { cmd: c },
      onmousedown: (e) => e.preventDefault(),
      onclick: cmd(c),
    });
    return b;
  };
  let saved = null;
  const keep = () => {
    const sl = window.getSelection();
    if (sl.rangeCount && ed.contains(sl.anchorNode)) saved = sl.getRangeAt(0).cloneRange();
  };
  const restore = () => {
    ed.focus();
    if (saved) {
      const sl = window.getSelection();
      sl.removeAllRanges();
      sl.addRange(saved);
    }
  };
  /* style d'un ou plusieurs paragraphes : titres 1–5 par formatBlock (H1–H5), les autres par data-st sur une <div> */
  const applyStyle = (key) => {
    restore();
    const P = styleOf(key);
    document.execCommand('formatBlock', false, P.hash ? 'H' + P.hash : 'DIV');
    const sl = window.getSelection(),
      r = sl.rangeCount && sl.getRangeAt(0);
    if (r)
      [...ed.children]
        .filter((c) => r.intersectsNode(c))
        .forEach((c) => {
          if (P.hash || P.k === 'body') delete c.dataset.st;
          else if (c.tagName === 'DIV') c.dataset.st = P.k;
        });
    keep();
    onChange(htmlToMk(ed));
    sync();
  };
  const currentStyle = () => {
    const sl = window.getSelection();
    let n = sl.rangeCount ? sl.anchorNode : null;
    if (!n || !ed.contains(n)) return 'body';
    while (n && n.parentNode !== ed) n = n.parentNode;
    if (!n || n === ed || n.nodeType !== 1) return 'body';
    if (/^H[1-5]$/.test(n.tagName)) return HASH_KEYS[+n.tagName[1] - 1];
    return (n.dataset && n.dataset.st) || 'body';
  };
  const bar = h(
    'div',
    { class: 'row fmt' },
    mk('B', 'Gras', 'bold', { fontWeight: 800 }),
    mk('I', 'Italique', 'italic', { fontStyle: 'italic' }),
    mk('U', 'Souligné', 'underline', { textDecoration: 'underline' }),
    level === 'basic' || level === 'chart' ? null : mk('x²', 'Exposant', 'superscript'),
    level === 'basic' || level === 'chart' ? null : mk('x₂', 'Indice', 'subscript'),
    full
      ? (() => {
          const b = mk('', 'Liste à puces', 'insertUnorderedList');
          b.append(ico('list'));
          return b;
        })()
      : null,
  );
  /* sans galerie : une liste déroulante groupée ; avec galerie : un bouton qui l'ouvre dans la carte */
  const styleSel =
    full && !opts.gallery
      ? h(
          'select',
          {
            class: 're-style',
            title: t('Style de paragraphe'),
            'aria-label': t('Style de paragraphe'),
            onmousedown: keep,
            onchange: (e) => applyStyle(e.target.value),
          },
          GROUPS.map((g) =>
            h(
              'optgroup',
              { label: t(g) },
              PSTYLES.filter((p) => p.g === g).map((p) => h('option', { value: p.k, textContent: t(p.n) })),
            ),
          ),
        )
      : null;
  let gal = null,
    galBtn = null,
    pop = null,
    burger = null;
  const tile = (p) => {
    const ty = TYPE[p.type];
    return h(
      'button',
      {
        type: 'button',
        class: 're-tile',
        dataset: { k: p.k },
        title: `${t(p.n)} — ${specOf(p.k)}`,
        onmousedown: (e) => {
          e.preventDefault();
          keep();
        },
        onclick: () => applyStyle(p.k),
      },
      h('span', {
        class: 're-aa',
        style: {
          fontFamily: FONT[ty.family],
          fontWeight: ty.weight,
          fontStyle: p.italic ? 'italic' : 'normal',
          textTransform: p.upper ? 'uppercase' : 'none',
        },
        textContent: p.upper ? 'AB' : 'Aa',
      }),
      h('span', { class: 're-tt' }, h('b', { textContent: t(p.n) }), h('i', { textContent: specOf(p.k) })),
    );
  };
  if (full && opts.gallery) {
    galBtn = h(
      'button',
      {
        type: 'button',
        class: 're-gbtn',
        'aria-expanded': String(galleryOpen),
        title: t('Styles de paragraphe'),
        onmousedown: (e) => {
          e.preventDefault();
          keep();
        },
        onclick: () => {
          galleryOpen = !galleryOpen;
          gal.hidden = !galleryOpen;
          galBtn.setAttribute('aria-expanded', String(galleryOpen));
        },
      },
      h('span', { class: 're-gname' }),
      ico('chevron-down'),
    );
    gal = h(
      'div',
      { class: 're-gal', hidden: !galleryOpen },
      GROUPS.flatMap((g) => [h('div', { class: 're-gg', textContent: t(g) }), ...PSTYLES.filter((p) => p.g === g).map(tile)]),
    );
    bar.prepend(galBtn);
  }
  /* burger : options avancées du bloc (interlignage, tracking, kerning…) */
  if (opts.adv) {
    const rerender = () => {
      const n = advPanel(
        opts.adv,
        () => {
          burger.classList.toggle('dot', hasAdv(opts.adv));
          opts.advChange && opts.advChange();
        },
        rerender,
      );
      pop.replaceWith(n);
      pop = n;
    };
    pop = advPanel(
      opts.adv,
      () => {
        burger.classList.toggle('dot', hasAdv(opts.adv));
        opts.advChange && opts.advChange();
      },
      rerender,
    );
    pop.hidden = true;
    burger = h(
      'button',
      {
        type: 'button',
        class: 'mini re-burger' + (hasAdv(opts.adv) ? ' dot' : ''),
        title: t('Options avancées'),
        'aria-label': t('Options avancées'),
        'aria-expanded': 'false',
        onmousedown: (e) => e.preventDefault(),
        onclick: () => {
          pop.hidden = !pop.hidden;
          burger.setAttribute('aria-expanded', String(!pop.hidden));
          burger.classList.toggle('on', !pop.hidden);
        },
      },
      ico('menu-2'),
    );
    bar.append(burger);
  }
  /* mise en forme en ligne : liste numérotée, barré, couleur, surlignage, capitales, petites capitales, lien, appel de note (rangée repliable « … ») */
  let inl = null,
    pal = null,
    moreBtn = null,
    palMode = '',
    count = null;
  /* entoure la sélection d'une accolade (couleur, capitales…) : voir wrapInline */
  const wrapSel = (type, val, toggle) => {
    restore();
    if (wrapInline(ed, type, val, toggle)) keep();
    onChange(htmlToMk(ed));
    sync();
  };
  if (full) {
    const ob = mk('', t('Liste numérotée'), 'insertOrderedList');
    ob.append(ico('list-numbers'));
    bar.insertBefore(ob, bar.querySelector('[data-cmd=insertUnorderedList]').nextSibling);
  }
  if (level !== 'basic') {
    const ib = (icon, title, fn, cmd) =>
      h(
        'button',
        {
          type: 'button',
          class: 'mini',
          title: t(title),
          'aria-label': t(title),
          dataset: cmd ? { cmd } : {},
          onmousedown: (e) => {
            e.preventDefault();
            keep();
          },
          onclick: fn,
        },
        typeof icon === 'string' && icon.startsWith('ti-') ? ico(icon.slice(3)) : icon,
      );
    const showPal = (mode) => {
      palMode = palMode === mode ? '' : mode;
      pal.hidden = !palMode;
      pal.dataset.mode = palMode;
    };
    const swatch = (k, label) =>
      h(
        'button',
        {
          type: 'button',
          class: 're-sw' + (k ? '' : ' none'),
          title: label,
          'aria-label': label,
          style: k ? { background: `var(--c-${k})` } : {},
          onmousedown: (e) => {
            e.preventDefault();
            keep();
          },
          onclick: () => {
            wrapSel(palMode, k || null);
            pal.hidden = true;
            palMode = '';
          },
        },
        k ? null : ico('x'),
      );
    pal = h(
      'div',
      { class: 're-pal', hidden: true },
      swatch('', t('Aucune')),
      (opts.palette || ['blue', 'sky', 'yellow', 'slate', 'grey', 'white']).map((k) => swatch(k, k)),
    );
    inl = h(
      'div',
      { class: 'row fmt re-more', hidden: !moreOpen },
      ib('ti-palette', 'Couleur du texte', () => showPal('c')),
      chart ? null : ib('ti-highlight', 'Surlignage', () => showPal('h')),
      chart ? null : ib('ti-strikethrough', 'Barré', cmd('strikeThrough'), 'strikeThrough'),
      chart ? null : ib(h('span', { class: 're-sc', textContent: 'Aᴀ' }), 'Petites capitales', () => wrapSel('sc', '', true)),
      ib(h('span', { textContent: 'AA' }), 'Capitales', () => wrapSel('up', '', true)),
      chart
        ? null
        : ib('ti-link', 'Lien', async () => {
            restore();
            const cur = (window.getSelection().anchorNode || {}).parentElement;
            const have = cur && cur.closest && cur.closest('span[data-f^="a:"]');
            const url = await promptBox(t('Adresse du lien (https://…) — vide pour retirer'), have ? have.dataset.f.slice(2) : 'https://');
            if (url === null) return;
            restore(); // la modale a pris le focus : on retrouve la sélection du texte
            wrapSel('a', /^(https?:\/\/|mailto:)\S+/i.test(url.trim()) && url.trim() !== 'https://' ? url.trim() : null);
          }),
      chart
        ? null
        : ib('ti-asterisk', 'Appel de note (le texte de la note suit entre accolades)', () => {
            restore();
            document.execCommand('insertText', false, '{n|}');
            const sl = window.getSelection();
            if (sl.modify) sl.modify('move', 'backward', 'character');
            onChange(htmlToMk(ed));
          }),
    );
    moreBtn = h(
      'button',
      {
        type: 'button',
        class: 'mini',
        title: t('Plus de mise en forme'),
        'aria-label': t('Plus de mise en forme'),
        'aria-expanded': String(moreOpen),
        onmousedown: (e) => e.preventDefault(),
        onclick: () => {
          moreOpen = !moreOpen;
          inl.hidden = !moreOpen;
          moreBtn.setAttribute('aria-expanded', String(moreOpen));
          moreBtn.classList.toggle('on', moreOpen);
        },
      },
      ico('dots'),
    );
    moreBtn.classList.toggle('on', moreOpen);
    bar.append(moreBtn);
    if (burger) bar.append(burger); // le burger reste le dernier bouton
    count = h('span', { class: 're-count' });
  }
  const sync = () => {
    [bar, inl].filter(Boolean).forEach((r) =>
      r.querySelectorAll('[data-cmd]').forEach((b) => {
        /* l'état ne vaut que si le curseur est dans ce champ : sinon le bouton reflète le texte sélectionné ailleurs (un titre gras de l'aperçu) */
        const sl = window.getSelection();
        let on = false;
        try {
          on = !!sl && sl.rangeCount > 0 && ed.contains(sl.anchorNode) && document.queryCommandState(b.dataset.cmd);
        } catch (e) {
          /* commande inconnue de ce navigateur : bouton inactif (voulu) */
        }
        b.classList.toggle('on', on);
      }),
    );
    const k = currentStyle();
    if (styleSel) styleSel.value = k;
    if (count) {
      const tx = (ed.innerText || '').replace(/\u2028/g, ' ').trim();
      count.textContent = `${tx.length} ${t('caractères')} · ${tx ? tx.split(/\s+/).length : 0} ${t('mots')}`;
    }
    if (galBtn) {
      galBtn.querySelector('.re-gname').textContent = t(styleOf(k).n);
      gal.querySelectorAll('.re-tile').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
    }
  };
  ed.addEventListener('input', () => {
    onChange(htmlToMk(ed));
    sync();
  });
  ed.addEventListener('keyup', sync);
  ed.addEventListener('mouseup', sync);
  ed.addEventListener('focus', sync);
  /* collage : la structure du HTML du presse-papiers (Word, Google Docs, pages web) est reconstruite en balisage, jamais insérée
     telle quelle (fields/paste.js) ; seul ce que le champ sait rendre est gardé ; sinon, texte brut */
  ed.addEventListener('paste', (e) => {
    e.preventDefault();
    const cd = e.clipboardData || window.clipboardData;
    const html = cd.getData('text/html');
    const mk = html ? pasteHtmlToMk(html, level, (x) => new DOMParser().parseFromString(x, 'text/html'), htmlToMk) : null;
    if (mk == null) {
      document.execCommand('insertText', false, plainToMk(cd.getData('text/plain')));
      return;
    }
    const lines = mk.split('\n');
    const one = lines.length === 1 && !parseLine(lines[0]).key && !/^([-•]|\d{1,2}\.)\s/.test(lines[0]);
    document.execCommand('insertHTML', false, one ? inlineMk(lines[0], true, opts.typo) : mkToHtml(mk, opts.typo));
  });
  if (styleSel) bar.prepend(styleSel);
  if (!full) ed.classList.add('re-line');
  if (galBtn || count) sync();
  return h(
    'div',
    { class: 're-wrap' },
    bar,
    inl,
    pal,
    gal,
    pop,
    ed,
    full ? h('div', { class: 'hint' }, t('Entrée = nouveau paragraphe · Maj + Entrée = retour à la ligne'), ' · ', count) : null,
  );
}
