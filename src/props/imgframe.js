/* Cadrage d'une image recadrée (colonne image en format fixe ou taille personnalisée « recadrer », image de carte) : l'image entière
   en vignette, la partie gardée en clair ; on la glisse (ou flèches du clavier, Maj = pas de 10 %) pour choisir ce qui reste visible.
   Le choix s'écrit dans `obj.imgPos` { x, y } (0–100 %, absent = centré ; `cleanImgPos`, state.js), rendu en object-position,
   que l'export PDF lit (drawImg). Échap pendant le glissement rend le cadrage d'avant. Hors document : rien n'est exporté.
   La place de l'image (proportions) est lue dans l'aperçu : la vignette n'apparaît que si l'image y est vraiment recadrée. */
import { h, ico } from '../render.js';
import { t } from '../i18n.js';
import { dimsOf } from '../imgimport.js';

const posOf = (obj) => ({ x: obj.imgPos ? obj.imgPos.x : 50, y: obj.imgPos ? obj.imgPos.y : 50 });

/** Part de l'image gardée dans chaque sens (1 = tout) pour une image iw × ih recadrée (cover) dans une boîte bw × bh */
export function keptPart(iw, ih, bw, bh) {
  const ri = iw / ih,
    rb = bw / bh;
  return { fx: Math.min(1, rb / ri), fy: Math.min(1, ri / rb) };
}

/** `box()` : { w, h, fit } de l'image dans l'aperçu (boxInStage), ou null ; rend un conteneur rempli dès que l'image est lue */
export function framePicker(ctx, obj, src, box) {
  const wrap = h('div', { class: 'f img-frame', hidden: true });
  if (!src) return wrap;
  let built = false;
  const build = (d) => {
    const b = box();
    const cropped = b && b.fit === 'cover' && d && d.w && d.h;
    const k = cropped ? keptPart(d.w, d.h, b.w, b.h) : null;
    /* recadrage de moins d'un pour cent : rien à choisir */
    if (!k || (k.fx > 0.99 && k.fy > 0.99)) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    built = true;
    const win = h('div', { class: 'frame-win' }),
      pic = h(
        'div',
        {
          class: 'frame-pic',
          tabindex: '0',
          role: 'slider',
          'aria-label': t('Cadrage de l’image'),
          style: { aspectRatio: `${d.w} / ${d.h}` },
        },
        h('img', { src, alt: '', draggable: 'false' }),
        win,
      );
    const place = () => {
      const p = posOf(obj);
      Object.assign(win.style, {
        left: (1 - k.fx) * p.x + '%',
        top: (1 - k.fy) * p.y + '%',
        width: k.fx * 100 + '%',
        height: k.fy * 100 + '%',
      });
      pic.setAttribute('aria-valuetext', `${t('horizontal')} ${p.x} %, ${t('vertical')} ${p.y} %`);
    };
    const set = (x, y) => {
      const nx = k.fx < 1 ? Math.max(0, Math.min(100, Math.round(x))) : 50,
        ny = k.fy < 1 ? Math.max(0, Math.min(100, Math.round(y))) : 50;
      if (nx === 50 && ny === 50) delete obj.imgPos;
      else obj.imgPos = { x: nx, y: ny };
      place();
      ctx.changed();
    };
    /* le centre de la zone gardée suit le pointeur */
    const fromPointer = (e) => {
      const r = pic.getBoundingClientRect(),
        cx = (e.clientX - r.left) / r.width,
        cy = (e.clientY - r.top) / r.height,
        x = k.fx < 1 ? ((cx - k.fx / 2) / (1 - k.fx)) * 100 : 50,
        y = k.fy < 1 ? ((cy - k.fy / 2) / (1 - k.fy)) * 100 : 50;
      set(x, y);
    };
    pic.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      pic.focus();
      const before = obj.imgPos ? { ...obj.imgPos } : null;
      pic.setPointerCapture(e.pointerId);
      pic.classList.add('dragging');
      fromPointer(e);
      const move = (ev) => fromPointer(ev);
      const stop = (cancel) => {
        pic.removeEventListener('pointermove', move);
        pic.removeEventListener('pointerup', up);
        pic.removeEventListener('pointercancel', up);
        document.removeEventListener('keydown', esc, true);
        pic.classList.remove('dragging');
        if (cancel) {
          if (before) obj.imgPos = before;
          else delete obj.imgPos;
          place();
          ctx.changed();
        }
      };
      const up = () => stop(false);
      const esc = (ev) => {
        if (ev.key !== 'Escape') return;
        ev.preventDefault();
        ev.stopPropagation();
        stop(true);
      };
      pic.addEventListener('pointermove', move);
      pic.addEventListener('pointerup', up);
      pic.addEventListener('pointercancel', up);
      document.addEventListener('keydown', esc, true);
    });
    pic.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 10 : 5,
        p = posOf(obj),
        d2 = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!d2) return;
      e.preventDefault();
      set(p.x + d2[0], p.y + d2[1]);
    });
    const center = h(
      'button',
      {
        type: 'button',
        class: 'mini',
        title: t('Centrer l’image'),
        onclick: () => set(50, 50),
      },
      ico('focus-centered'),
      h('span', { textContent: t('Centrer l’image') }),
    );
    place();
    wrap.replaceChildren(
      h('div', { class: 'hint', textContent: t('Cadrage') }),
      pic,
      h(
        'div',
        { class: 'row frame-foot' },
        h('span', { class: 'hint', textContent: t('Glissez la zone claire : c’est la partie gardée.') }),
        center,
      ),
    );
  };
  const refresh = () => dimsOf(src).then((d) => wrap.isConnected && !built && build(d));
  refresh();
  /* la place de l'image se lit dans l'aperçu, qui peut être dessiné après le panneau */
  if (ctx.onDrawn) {
    const off = ctx.onDrawn(() => {
      off();
      refresh();
    });
  }
  return wrap;
}
