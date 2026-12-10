import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { isReadOnly } from '../writer.js';
import { GUIDES, THEMES } from '../helpguides.js';
import { openCard, search as propSearch } from '../props/kit.js';
import { runBubbles, menuButton } from './bubbles.js';

/* Centre d'aide (Aide › Centre d'aide) : panneau latéral à droite, pas une fenêtre modale — l'éditeur reste utilisable à côté.
   Même recherche que la recherche rapide en haut (résultats groupés, helpsearch.js), puis les guides par thème (helpguides.js).
   Un guide qui désigne des endroits de l'interface a « Me montrer » : bulles pas à pas (moteur commun, bubbles.js), jamais en
   lecture seule ni sans document ; le panneau s'efface pendant les bulles et revient ensuite. Présent sur l'accueil (au-dessus de
   lui) comme dans l'éditeur ; Échap le referme. Rien n'est écrit (ni préférence, ni document). */

const guideOf = (id) => GUIDES.find((g) => g.id === id);

export function createHelpCenter({ ctx, ws, home, renderResults, run }) {
  let panel = null,
    body = null,
    inp = null,
    back = null,
    guideId = null,
    bubbles = null;
  const noDoc = () => !!(ws.empty && ws.empty());

  /* premier élément du document de cette sorte (chemin de sélection), ou undefined */
  function firstPath(kind) {
    const doc = ctx.getDoc();
    if (kind === 'doc') return null;
    if (kind === 'header') return 'header';
    if (kind === 'sec') return doc.sections.length ? 'sec:0' : undefined;
    for (const [si, sec] of doc.sections.entries())
      for (const [bi, sub] of sec.subs.entries()) {
        if (kind === 'sub') return `sub:${si}:${bi}`;
        if (sub.cols.length) return `col:${si}:${bi}:0`;
      }
    return undefined;
  }
  /* une bulle de guide → une étape du moteur de bulles */
  function toStep(s) {
    const st = { side: s.side, title: s.title, text: s.text, sel: s.sel };
    if (s.menu) st.find = () => menuButton(s.menu);
    if (s.gear) st.find = () => [...document.querySelectorAll('#app-header .icon-btn')].filter((b) => !b.closest('.fs-center')).pop();
    if (s.card) {
      const [kind, id] = s.card;
      const find = () => document.querySelector(`#props [data-card-id="${id}"]`);
      st.find = find;
      st.prep = () => {
        const p = firstPath(kind);
        if (p === undefined) return; // pas d'élément de cette sorte : la bulle s'affiche au centre
        openCard(kind, id);
        propSearch.q = '';
        ctx.select(p);
        const c = find();
        if (c) c.scrollIntoView({ block: 'nearest' });
      };
    }
    return st;
  }

  /** « Me montrer » possible maintenant ? { ok, why } */
  function showState() {
    if (isReadOnly()) return { ok: false, why: t('Cette fenêtre est en lecture seule : une autre fenêtre modifie vos projets.') };
    if (noDoc()) return { ok: false, why: t('Ouvrez d’abord une factsheet : ces bulles montrent l’éditeur.') };
    if (document.querySelector('.ve, .v3d, dialog[open]'))
      return { ok: false, why: t('Fermez d’abord l’éditeur ouvert (dataviz, tableau ou aperçu 3D).') };
    return { ok: true };
  }
  function showMe(g) {
    if (!showState().ok || bubbles) return;
    if (home && home.isOpen()) home.close();
    panel.classList.add('is-hidden');
    panel.inert = true;
    bubbles = runBubbles({
      steps: g.show.map(toStep),
      label: g.title,
      stopIf: () => !!(home && home.isOpen()),
      onClose: () => {
        bubbles = null;
        if (!panel) return;
        panel.classList.remove('is-hidden');
        panel.inert = false;
        const b = panel.querySelector('.fs-helpc-show');
        if (b) b.focus({ preventScroll: true });
      },
    });
    if (!bubbles) {
      panel.classList.remove('is-hidden');
      panel.inert = false;
    }
  }

  /* ---------- Vues ---------- */
  function drawGuide(g) {
    const st = g.show ? showState() : null;
    body.replaceChildren(
      h(
        'button',
        {
          type: 'button',
          class: 'fs-helpc-back',
          onclick: () => {
            guideId = null;
            draw();
            const f = body.querySelector(`[data-guide="${g.id}"]`);
            if (f) f.focus();
          },
        },
        ico('arrow-left'),
        h('span', { textContent: t('Tous les guides') }),
      ),
      h(
        'article',
        { class: 'fs-guide', 'data-guide-open': g.id },
        h('p', { class: 'fs-guide-theme' }, ico(THEMES[g.theme].icon), h('span', { textContent: t(THEMES[g.theme].label) })),
        h('h3', { textContent: t(g.title) }),
        h('p', { class: 'fs-guide-sum', textContent: t(g.summary) }),
        h('ol', { class: 'fs-guide-steps' }, ...g.steps.map((s) => h('li', { textContent: t(s) }))),
        g.show
          ? h(
              'div',
              { class: 'fs-guide-acts' },
              h(
                'button',
                {
                  type: 'button',
                  class: 'primary fs-helpc-show',
                  'aria-disabled': st.ok ? null : 'true',
                  /* l'état se relit au clic (un document a pu s'ouvrir depuis) ; impossible : on dit pourquoi */
                  onclick: (e) => {
                    const now = showState();
                    const why = body.querySelector('.fs-guide-why');
                    if (now.ok) e.currentTarget.removeAttribute('aria-disabled');
                    else e.currentTarget.setAttribute('aria-disabled', 'true');
                    if (why) why.textContent = now.ok ? '' : now.why;
                    if (now.ok) showMe(g);
                  },
                },
                ico('pointer'),
                h('span', { textContent: t('Me montrer') }),
              ),
              h('p', { class: 'fs-guide-why', role: 'status', textContent: st.ok ? '' : st.why }),
            )
          : null,
      ),
    );
  }
  function drawThemes() {
    body.replaceChildren(
      ...Object.entries(THEMES).map(([k, th]) => {
        const list = GUIDES.filter((g) => g.theme === k);
        if (!list.length) return null;
        return h(
          'section',
          { class: 'fs-helpc-theme' },
          h('h3', {}, ico(th.icon), h('span', { textContent: t(th.label) })),
          h(
            'ul',
            {},
            ...list.map((g) =>
              h(
                'li',
                {},
                h(
                  'button',
                  {
                    type: 'button',
                    class: 'fs-helpc-guide',
                    'data-guide': g.id,
                    onclick: () => open(g.id),
                  },
                  h('span', { textContent: t(g.title) }),
                  ico('chevron-right'),
                ),
              ),
            ),
          ),
        );
      }),
    );
  }
  function drawResults(q) {
    const list = h('div', { class: 'fs-search-list fs-helpc-results', role: 'list' });
    body.replaceChildren(list);
    const rows = renderResults(list, q, {
      perGroup: 8,
      onPick: (e, st) => st.ok && pick(e),
      empty: () => h('p', { class: 'fs-search-hint', textContent: `${t('Aucun résultat pour')} « ${q} »` }),
    });
    /* au clavier : chaque résultat se parcourt par Tab et s'ouvre par Entrée */
    for (const { row, e, st } of rows) {
      row.setAttribute('role', 'listitem');
      row.removeAttribute('aria-selected');
      row.tabIndex = 0;
      row.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          if (st.ok) pick(e);
        }
      });
    }
  }
  /* un réglage est dans le panneau de droite, que le centre d'aide recouvre : il se referme d'abord */
  function pick(e) {
    if (e.type === 'setting') close();
    run(e);
  }
  function draw() {
    if (!panel) return;
    const q = inp.value.trim();
    if (q) drawResults(q);
    else if (guideId && guideOf(guideId)) drawGuide(guideOf(guideId));
    else drawThemes();
  }

  function close() {
    if (!panel) return;
    if (bubbles) bubbles.close();
    panel.remove();
    panel = null;
    if (back && back.isConnected && back.focus) back.focus({ preventScroll: true });
  }
  /** Ouvre le centre d'aide, sur un guide (`id`) ou sur une recherche (`q`) */
  function open(id = null, q = '') {
    guideId = id;
    if (!panel) {
      back = document.activeElement;
      inp = h('input', {
        type: 'search',
        class: 'fs-helpc-q',
        placeholder: t('Rechercher dans l’aide'),
        'aria-label': t('Rechercher dans l’aide'),
        autocomplete: 'off',
        spellcheck: 'false',
        oninput: () => draw(),
      });
      body = h('div', { class: 'fs-helpc-body' });
      panel = h(
        'aside',
        { class: 'fs-helpc', role: 'complementary', 'aria-label': t('Centre d’aide'), tabindex: '-1' },
        h(
          'div',
          { class: 'fs-helpc-head' },
          ico('lifebuoy'),
          h('h2', { textContent: t('Centre d’aide') }),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('Fermer'), onclick: close }, ico('x')),
        ),
        h('label', { class: 'fs-helpc-search' }, ico('search'), inp),
        body,
      );
      panel.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !e.defaultPrevented) {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      });
      document.body.append(panel);
    }
    inp.value = q || '';
    draw();
    if (id) {
      const b = panel.querySelector('.fs-helpc-show') || panel.querySelector('.fs-helpc-back');
      if (b) b.focus({ preventScroll: true });
    } else inp.focus();
  }

  return { open, close, isOpen: () => !!panel, showing: () => !!bubbles };
}
