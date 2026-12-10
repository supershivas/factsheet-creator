/* Carte repliable commune aux panneaux (propriétés de l'accueil, éditeur de dataviz) : en-tête (icône, nom, interrupteur facultatif, chevron) + corps.
   shut = Set des cartes repliées (gardé par l'appelant), refresh() = redessin du panneau, toggle = nœud de l'interrupteur, live = false replie le corps. */
import { h, ico } from './render.js';
import { t } from './i18n.js';
import { cardHelpBtn, cardKey } from './help.js';

/* Toutes les cartes ouvertes, sans filtrer (repérage des réglages par la recherche de l'aide, helpjump.js) : jamais à l'écran */
export const reveal = { on: false };

/* Recherche de réglage : `st` = { q, focus } gardé par le panneau ; les cartes s'ouvrent toutes quand une recherche est en cours, puis `applyFilter` masque ce qui ne correspond pas */
export function searchBox(st, refresh) {
  const inp = h('input', {
    type: 'search',
    class: 'pp-q',
    placeholder: t('Rechercher un réglage'),
    'aria-label': t('Rechercher un réglage'),
    value: st.q,
    oninput: (e) => {
      st.q = e.target.value;
      st.focus = true;
      refresh();
    },
  });
  return h('label', { class: 'pp-search' }, ico('search'), inp);
}
export function applyFilter(root, st) {
  const inp = root.querySelector('.pp-q'); // le panneau vient d'être reconstruit : on rend le focus tout de suite (sinon les touches suivantes sont perdues)
  if (st.focus && inp) {
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
    st.focus = false;
  }
  const n = st.q.trim().toLowerCase();
  if (!n) return;
  setTimeout(() => {
    // après la traduction de l'interface (MutationObserver) : on cherche dans la langue affichée
    root.querySelectorAll('.pr-adv').forEach((x) => {
      x.style.display = 'none';
    });
    let shown = 0;
    root.querySelectorAll('.pp-card').forEach((card) => {
      const name = ((card.querySelector('.pp-card-h b') || {}).textContent || '').toLowerCase(),
        body = card.querySelector('.pp-body');
      let any = name.includes(n);
      if (body && !any)
        [...body.children].forEach((ch) => {
          /* sous-section : on filtre ses champs, le groupe disparaît quand plus aucun ne correspond */
          const items = ch.classList.contains('pp-subgroup') ? [...ch.children].filter((c) => !c.classList.contains('pp-sub')) : [ch];
          let hit = false;
          items.forEach((it) => {
            const m = it.textContent.toLowerCase().includes(n);
            it.style.display = m ? '' : 'none';
            hit = hit || m;
          });
          if (items[0] !== ch) ch.style.display = hit ? '' : 'none';
          any = any || hit;
        });
      card.style.display = any ? '' : 'none';
      if (any) shown++;
    });
    root.querySelectorAll('.pp-empty').forEach((x) => x.remove());
    if (!shown) {
      const first = root.querySelector('.pp-search');
      if (first)
        first.after(
          h(
            'div',
            { class: 'pp-empty', role: 'status' },
            h('p', { textContent: `${t('Aucun réglage ne correspond à')} « ${st.q.trim()} »` }),
            h(
              'button',
              {
                type: 'button',
                class: 'pp-btn',
                onclick: () => {
                  const inp = root.querySelector('.pp-q');
                  inp.value = '';
                  inp.dispatchEvent(new Event('input')); // même chemin que la frappe : le panneau se reconstruit
                },
              },
              h('span', { textContent: t('Effacer la recherche') }),
            ),
          ),
        );
    }
  }, 0);
}

/* acc = { cur, first } : mode accordéon (une seule carte ouverte ; `first` tant que rien n'a été choisi) ; sum = valeur actuelle affichée quand la carte est repliée */
let cardSeq = 0;
export function cardEl(
  id,
  icon,
  name,
  nodes,
  { shut, refresh, toggle = null, live = true, acc = null, sum = '', q = '', headExtra = null },
) {
  const open = q || reveal.on ? true : acc ? (acc.cur ?? acc.first) === id || !!(acc.extra && acc.extra.has(id)) : !shut.has(id),
    show = open && (live || !!q || reveal.on),
    bodyId = 'pp-body-' + ++cardSeq;
  /* Maj + clic : ouvre ou ferme une carte sans toucher aux autres (l'accordéon ne s'applique qu'au clic simple) */
  const flip = (e) => {
    if (acc && e && e.shiftKey) {
      const ex = (acc.extra ||= new Set());
      if (open) {
        ex.delete(id);
        if ((acc.cur ?? acc.first) === id) acc.cur = '';
      } else ex.add(id);
    } else if (acc) {
      const was = open;
      if (acc.extra) acc.extra.clear();
      acc.cur = was ? '' : id;
    } else {
      open ? shut.add(id) : shut.delete(id);
    }
    refresh();
  };
  return h(
    'section',
    /* `data-card-id` / `data-card` : la recherche de l'aide ouvre la carte et y conduit (helpjump.js) */
    { class: 'pp-card', 'data-card-id': id, 'data-card': cardKey(name) },
    /* tout l'en-tête replie ou déplie la carte (sauf ses boutons : interrupteur, aide) */
    h(
      'div',
      {
        class: 'pp-card-h',
        onclick: (e) => {
          if (!e.target.closest('button, input, select, a') || e.target.closest('.pp-chev')) flip(e);
        },
      },
      ico(icon),
      h('b', { textContent: name }),
      cardHelpBtn(name),
      h('span', { class: 'pp-sp' }),
      headExtra,
      !open && sum ? h('em', { class: 'pp-sum', textContent: sum }) : null,
      toggle,
      h(
        'button',
        {
          type: 'button',
          class: 'pp-chev',
          'aria-expanded': String(open),
          'aria-controls': show ? bodyId : null,
          'aria-label': `${open ? t('Replier') : t('Déplier')} · ${name}`, // le nom de la carte : sinon tous les boutons s'annoncent pareil
        },
        ico(open ? 'chevron-up' : 'chevron-down'),
      ),
    ),
    show ? h('div', { class: 'pp-body', id: bodyId, role: 'region', 'aria-label': name }, nodes.flat().filter(Boolean)) : null,
  );
}
