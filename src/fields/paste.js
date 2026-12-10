/* Collage riche dans un champ de texte riche (`richEditor`) : le HTML du presse-papiers (Word, Google Docs, pages web) n'est jamais
   inséré. Il est lu par un DOMParser (passé en paramètre, comme dans table/paste.js) et reconstruit en un arbre propre qui ne garde
   que la structure : paragraphes, retours à la ligne, gras, italique, souligné, barré, exposant, indice, listes, liens
   (http, https, mailto) et titres h1 / h2 (Titre 1 / Titre 2). Couleurs, polices, tailles, classes, images, scripts : ignorés.
   L'arbre propre est relu par `htmlToMk` (balisage du document) ; selon le niveau du champ, on ne garde que ce qu'il sait rendre.
   Fonctions pures (aucun accès au document de la page). */
const SKIP =
  /^(SCRIPT|STYLE|HEAD|TITLE|META|LINK|IMG|PICTURE|SVG|VIDEO|AUDIO|IFRAME|OBJECT|EMBED|CANVAS|TEMPLATE|NOSCRIPT|XML|BUTTON|SELECT|INPUT|TEXTAREA|FORM|MATH)$/;
const BLOCK = /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|PRE|DT|DD|SECTION|ARTICLE|HEADER|FOOTER|ASIDE|MAIN|NAV|FIGURE|FIGCAPTION|ADDRESS|TR|CAPTION)$/;
const SAFE_URL = /^(https?:\/\/|mailto:)[^\s"<>{}|\\^`]+$/i;

/** Ce que chaque niveau de champ garde (voir `fmt` des champs, docs/architecture/texte.md) */
const ALLOW = {
  full: { blocks: true, lists: true, heads: true, sup: true, s: true, a: true },
  inline: { blocks: true, lists: false, heads: false, sup: true, s: true, a: true },
  basic: { blocks: true, lists: false, heads: false, sup: false, s: false, a: false },
};
ALLOW.chart = ALLOW.basic;

const decl = (el) => String(el.getAttribute('style') || '').toLowerCase();
const prop = (d, p) => {
  const m = new RegExp(`(?:^|;)\\s*${p}\\s*:\\s*([^;]+)`).exec(d);
  return m ? m[1].trim() : '';
};

/** Mise en forme portée par un élément étranger : { b, i, u, s, sup, sub } (true / false / undefined = hérité) */
function fmtOf(el) {
  const tag = el.tagName,
    d = decl(el),
    f = {};
  if (tag === 'B' || tag === 'STRONG') f.b = true;
  if (tag === 'I' || tag === 'EM' || tag === 'CITE' || tag === 'DFN') f.i = true;
  if (tag === 'U' || tag === 'INS') f.u = true;
  if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') f.s = true;
  if (tag === 'SUP') f.sup = true;
  if (tag === 'SUB') f.sub = true;
  const fw = prop(d, 'font-weight');
  if (fw) f.b = fw === 'bold' || fw === 'bolder' || +fw >= 600; // Google Docs : <b style="font-weight:normal"> autour de tout
  const fs = prop(d, 'font-style');
  if (fs) f.i = fs === 'italic' || fs === 'oblique';
  const td = prop(d, 'text-decoration') || prop(d, 'text-decoration-line');
  if (td) {
    if (/underline/.test(td)) f.u = true;
    else if (td === 'none') f.u = false;
    if (/line-through/.test(td)) f.s = true;
  }
  const va = prop(d, 'vertical-align');
  if (va === 'super') f.sup = true;
  if (va === 'sub') f.sub = true;
  return f;
}

/** Puce ou numéro d'une liste Word (« <p style="mso-list:l0 level1 lfo1"> » avec le repère dans « mso-list:Ignore ») */
const isWordList = (el) => /mso-list\s*:\s*l\d+/.test(decl(el)) && !/mso-list\s*:\s*ignore/.test(decl(el));
const isWordMarker = (el) => /mso-list\s*:\s*ignore/.test(decl(el));
function wordMarker(el) {
  const m = [...el.querySelectorAll('span')].find(isWordMarker);
  return m ? m.textContent.replace(/\s+/g, '') : '';
}

/** HTML du presse-papiers → arbre propre (éléments créés dans `out`, document du parseur) */
function cleanTree(dom, allow) {
  const out = dom.createElement('div');
  /* pile : conteneur courant (div de sortie, ul, ol) ; la mise en forme est poussée en éléments B / I / U / S / SUP / SUB */
  const wrapFmt = (parent, f) => {
    let p = parent;
    const tags = [];
    if (f.b) tags.push('B');
    if (f.i) tags.push('I');
    if (f.u && !f.a) tags.push('U'); // un lien collé est souvent souligné par sa page : le soulignement n'est pas gardé
    if (f.s && allow.s) tags.push('S');
    if (f.sup && allow.sup) tags.push('SUP');
    else if (f.sub && allow.sup) tags.push('SUB');
    if (f.a && allow.a) {
      const a = dom.createElement('span');
      a.setAttribute('data-f', 'a:' + f.a);
      p.appendChild(a);
      p = a;
    }
    for (const t of tags) {
      const e = dom.createElement(t);
      p.appendChild(e);
      p = e;
    }
    return p;
  };
  let block = null; // paragraphe en cours (div, h1, h2, li)
  let wl = null; // liste Word en cours : { kind, el }
  const ensureBlock = (box) => {
    if (!block) {
      block = dom.createElement('div');
      box.appendChild(block);
    }
    return block;
  };
  const endBlock = () => {
    block = null;
  };
  /* `inLi` : dans un élément de liste, les paragraphes intérieurs (Google Docs : <li><p>) restent dans l'élément, séparés par
     un retour à la ligne */
  const walk = (n, f, box, inLi) => {
    if (n.nodeType === 3) {
      const t = n.nodeValue.replace(/[\t\r\n ]+/g, ' ');
      if (!t) return;
      if (!block && !t.trim()) return; // blancs entre deux paragraphes
      wrapFmt(ensureBlock(box), f).appendChild(dom.createTextNode(t));
      return;
    }
    if (n.nodeType !== 1) return;
    const tag = n.tagName.toUpperCase();
    if (SKIP.test(tag) || /^O:|^W:|^V:/.test(tag) || isWordMarker(n)) return;
    const g = { ...f, ...fmtOf(n) };
    if (tag === 'A') {
      const href = String(n.getAttribute('href') || '').trim();
      g.a = SAFE_URL.test(href) && !href.includes('|') ? href : '';
    }
    if (tag === 'BR') {
      ensureBlock(box).appendChild(dom.createElement('br'));
      return;
    }
    if (tag === 'UL' || tag === 'OL') {
      if (inLi) {
        for (const c of n.childNodes) walk(c, g, box, inLi); // sous-liste : à plat, dans l'élément (un seul niveau dans le document)
        return;
      }
      endBlock();
      wl = null;
      if (!allow.lists) {
        for (const c of n.childNodes) walk(c, g, box);
        endBlock();
        return;
      }
      const l = dom.createElement(tag === 'OL' ? 'ol' : 'ul');
      box.appendChild(l);
      for (const c of n.childNodes) walk(c, g, l);
      endBlock();
      return;
    }
    if (tag === 'LI' && !inLi && /^(UL|OL)$/i.test(box.tagName || '')) {
      endBlock();
      block = dom.createElement('li');
      box.appendChild(block);
      for (const c of n.childNodes) walk(c, g, box, true);
      endBlock();
      return;
    }
    if (tag === 'P' && !inLi && isWordList(n) && allow.lists) {
      const mark = wordMarker(n),
        kind = /^[0-9]+[.)]?$|^[a-z][.)]$|^[ivx]+[.)]$/i.test(mark) ? 'ol' : 'ul';
      endBlock();
      if (!wl || wl.kind !== kind) {
        wl = { kind, el: dom.createElement(kind) };
        box.appendChild(wl.el);
      }
      block = dom.createElement('li');
      wl.el.appendChild(block);
      for (const c of n.childNodes) walk(c, g, wl.el, true);
      endBlock();
      return;
    }
    if (BLOCK.test(tag) && inLi) {
      if (block && block.textContent.trim() && block.lastChild && block.lastChild.nodeName !== 'BR')
        block.appendChild(dom.createElement('br'));
      for (const c of n.childNodes) walk(c, g, box, inLi);
      return;
    }
    if (BLOCK.test(tag)) {
      if ((n.textContent || '').trim()) wl = null; // un paragraphe vide entre deux puces Word ne coupe pas la liste
      endBlock();
      const head = /^H[12]$/.test(tag) && allow.heads ? tag : null;
      if (head) {
        block = dom.createElement(head);
        box.appendChild(block);
        g.b = false; // le titre porte déjà sa graisse
      }
      for (const c of n.childNodes) walk(c, g, box);
      endBlock();
      return;
    }
    if (tag === 'TD' || tag === 'TH') {
      if (block && block.textContent.trim()) ensureBlock(box).appendChild(dom.createTextNode(' '));
      for (const c of n.childNodes) walk(c, g, box, inLi);
      return;
    }
    for (const c of n.childNodes) walk(c, g, box, inLi);
  };
  const body = dom.body || dom.documentElement;
  if (body) for (const c of body.childNodes) walk(c, {}, out);
  return out;
}

/** Texte brut → balisage (rien n'est interprété : un « # » ou un « - » collé reste du texte) */
export function plainToMk(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u000B/g, '\u2028')
    .replace(/[\u0000-\u0008\u000C\u000E-\u001F]/g, '');
}

/** HTML du presse-papiers → balisage du document, selon le niveau du champ (`full`, `inline`, `basic`, `chart`).
    `parse(html)` rend un Document (DOMParser) ; `htmlToMk` relit l'arbre propre. Rend null si le HTML ne donne aucun texte. */
export function pasteHtmlToMk(html, level, parse, htmlToMk) {
  const allow = ALLOW[level] || ALLOW.basic;
  const dom = parse(String(html || ''));
  if (!dom) return null;
  const mk = htmlToMk(cleanTree(dom, allow));
  return mk.trim() ? mk : null;
}
