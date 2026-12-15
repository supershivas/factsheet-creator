/* « Compresser les images… » (Édition, réglages › Stockage, avertissement de stockage presque plein) et surveillance du quota.
   Propose, sans jamais l'imposer, de réencoder les images déjà gardées dans les documents (imgcompress.js : PNG pour la
   transparence et les aplats, JPEG 0,9 pour les photos, dimensions inchangées), avec le gain estimé :
   - « Ce document » : l'onglet actif, en un pas d'historique (Annuler le rétablit) ;
   - « Tout compresser » : onglets ouverts, factsheets gardées dans ce navigateur et projets dataviz (la corbeille n'est pas
     touchée : la vider libère plus vite). Jamais en lecture seule ni pendant un geste, une fenêtre ou un projet dataviz ouvert.
   Quota : `storageInfo()` au lancement puis toutes les 2 minutes ; au-delà de `FULL_RATIO`, un bouton rouge dans la barre des
   onglets (`setFull` de tabs-ui.js) ouvre cette fenêtre ; l'accueil garde son propre avertissement (home.js). */
import { h, ico } from '../render.js';
import { t, getLang } from '../i18n.js';
import * as store from '../wsstore.js';
import { blocked, isReadOnly } from '../writer.js';
import { storageInfo, formatBytes, FULL_RATIO } from '../persist.js';
import { planImages, gainIn, applyPlan } from '../imgcompress.js';
import { rawVizProjects, rewriteVizProjects, vizProjectOpen } from '../vizsolo.js';
import { quiet } from '../../js/errlog.js';
import { alertBox } from '../dialogs.js';

const QUOTA_EVERY = 120000;

export function createCompress({ ctx, ws, onQuota }) {
  const size = (n) => formatBytes(n, getLang());
  const pct = (g) => Math.round((1 - g.after / g.before) * 100);
  const line = (g) =>
    t('{n} image(s) : {a} → {b} (−{p} %)')
      .replace('{n}', g.count)
      .replace('{a}', size(g.before))
      .replace('{b}', size(g.after))
      .replace('{p}', pct(g));

  /* tout ce que « Tout compresser » touche : documents des onglets, factsheets gardées, projets dataviz (tels qu'enregistrés) */
  async function gather() {
    const tabs = ws.tabs.map((x) => x.doc);
    let recents = [],
      projects = [];
    try {
      recents = ws.persistent ? await store.readRecents() : [];
    } catch (e) {
      quiet(e, 'compression:recents');
    }
    try {
      projects = await rawVizProjects();
    } catch (e) {
      quiet(e, 'compression:projets');
    }
    return { tabs, recents, projects };
  }

  async function applyAll(map, all) {
    const act = ws.active();
    let n = 0;
    for (const tab of ws.tabs) {
      if (tab === act) continue;
      if (applyPlan(tab.doc, map)) {
        n++;
        ws.touch(tab);
      }
    }
    if (!ws.empty() && applyPlan(ctx.getDoc(), map)) {
      n++;
      ctx.restructure();
    }
    for (const r of all.recents)
      if (r.doc && applyPlan(r.doc, map))
        try {
          await store.pushRecent(r);
        } catch (e) {
          quiet(e, 'compression:recent');
        }
    await rewriteVizProjects((p) => applyPlan(p, map) > 0);
    await ws.flush();
    if (ctx.home && ctx.home.isOpen()) await ctx.home.reload();
    return n;
  }

  let opened = false;
  async function open() {
    if (opened || blocked()) return;
    if (ws.busy() || vizProjectOpen()) {
      await alertBox(t('Fermez d’abord la fenêtre ou le projet dataviz ouvert.'));
      return;
    }
    opened = true;
    const msg = h('p', { textContent: t('Analyse des images…') }),
      rows = h('div', { class: 'cmp-rows' }),
      info = await storageInfo(),
      full = !!(info && info.ratio > FULL_RATIO);
    const dlg = h('dialog', { class: 'modal cmp-dlg', 'aria-label': t('Compresser les images') });
    const cancel = h('button', { type: 'button', class: 'btn', textContent: t('Annuler'), onclick: () => dlg.close() }),
      docBtn = h('button', { type: 'button', class: 'btn', hidden: true, textContent: t('Ce document seulement') }),
      allBtn = h('button', { type: 'button', class: 'btn primary', disabled: true, textContent: t('Tout compresser') });
    dlg.append(
      h(
        'div',
        { class: 'modal-form' },
        h(
          'div',
          { class: 'modal-body' },
          ico('photo-down'),
          h(
            'div',
            { class: 'modal-text' },
            h('h2', { textContent: t('Compresser les images') }),
            full
              ? h('p', {
                  class: 'cmp-full',
                  textContent: t('Stockage presque plein ({} % de l’espace de ce navigateur).').replace('{}', Math.round(info.ratio * 100)),
                })
              : null,
            msg,
            rows,
            h('p', {
              class: 'cmp-hint',
              textContent: t(
                'Photos en JPEG de qualité 0,9, logos et dessins en PNG sans perte ; dimensions inchangées, donc même définition à l’impression. La corbeille n’est pas touchée.',
              ),
            }),
          ),
        ),
        h('div', { class: 'modal-actions' }, cancel, docBtn, allBtn),
      ),
    );
    dlg.addEventListener('close', () => {
      dlg.remove();
      opened = false;
    });
    document.body.append(dlg);
    dlg.showModal();
    cancel.focus();

    const all = await gather();
    const objs = [...all.tabs, ...all.recents.map((r) => r.doc).filter(Boolean), ...all.projects];
    const plan = await planImages(objs, {
      onProgress: (i, n) => (msg.textContent = t('Analyse des images… ({} sur {})').replace('{}', i).replace('{}', n)),
    });
    if (!dlg.open) return;
    if (!plan.count) {
      msg.textContent =
        t('Rien à gagner : les images sont déjà légères.') +
        (full
          ? ' ' + t('Pour libérer de la place : videz la corbeille, ou téléchargez une sauvegarde puis supprimez des projets (accueil).')
          : '');
      cancel.textContent = t('OK');
      allBtn.hidden = true;
      return;
    }
    const doc = ws.empty() ? { count: 0 } : gainIn(ctx.getDoc(), plan.map),
      total = { count: plan.count, before: plan.before, after: plan.after };
    msg.textContent = t('Gain estimé :');
    rows.replaceChildren(
      doc.count ? h('p', { class: 'cmp-row' }, h('b', { textContent: t('Ce document') + ' — ' }), line(doc)) : null,
      h('p', { class: 'cmp-row' }, h('b', { textContent: t('Tous les projets de ce navigateur') + ' — ' }), line(total)),
    );
    docBtn.hidden = !doc.count;
    allBtn.disabled = false;
    const run = async (onlyDoc) => {
      if (isReadOnly() || blocked()) return dlg.close();
      allBtn.disabled = docBtn.disabled = true;
      try {
        if (onlyDoc) {
          applyPlan(ctx.getDoc(), plan.map);
          ctx.restructure();
        } else await applyAll(plan.map, all);
      } catch (e) {
        quiet(e, 'compression des images');
      }
      dlg.close();
      const g = onlyDoc ? doc : total;
      ctx.note(t('Images compressées : {} gagnés.').replace('{}', size(g.before - g.after)), onlyDoc ? 'Annuler' : null);
      check();
    };
    docBtn.onclick = () => run(true);
    allBtn.onclick = () => run(false);
  }

  /* quota : avertissement dans la barre des onglets au-delà de FULL_RATIO */
  async function check() {
    const info = await storageInfo();
    if (onQuota) onQuota(info && info.ratio > FULL_RATIO ? info.ratio : 0);
  }
  check();
  setInterval(check, QUOTA_EVERY);

  return { open, check };
}
