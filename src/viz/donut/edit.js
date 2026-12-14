/* Anneau — interactions de l'éditeur de dataviz : `edit.start` retourne un gestionnaire de glissement { move(pt), end() } (pt en px du SVG) :
   tourner l'anneau, déplacer un libellé ou l'ancrage de son trait. */
import { leaderDrag } from '../leader.js';
import { SW } from '../util.js';
import { GAP_MIN, norm, clearManual } from './shared.js';

/* Interactions de l'éditeur : retourne un gestionnaire de glissement { move(pt), end() } (pt en px du SVG) */
export const DONUT_EDIT = {
  start(hit, o, meta, api, pt0) {
    if (hit.kind === 'gap') {
      if (!meta || !meta.gaps) return null;
      const sd = hit.i,
        g0 = meta.gaps[sd],
        room = sd > 0 ? meta.W - meta.cx - (meta.Ro + SW) : meta.cx - (meta.Ro + SW);
      return {
        move(pt) {
          const g = Math.round(g0 + (pt.x - pt0.x) * sd);
          o[sd > 0 ? 'gapR' : 'gapL'] = Math.max(GAP_MIN, Math.min(Math.max(GAP_MIN, room - 40), g)); // 40 px de libellés au moins
          api.redraw();
        },
      };
    }
    if (hit.kind === 'move') {
      if (!meta || !(meta.span > 0 || meta.around)) return null;
      const x0 = meta.cx,
        y0 = +o.ringY || 0;
      return {
        move(pt) {
          if (meta.span > 0) {
            const v = Math.round(((x0 + pt.x - pt0.x - meta.W / 2) / meta.span) * 100);
            o.ringX = Math.max(-100, Math.min(100, v));
          }
          if (meta.around) o.ringY = Math.max(-400, Math.min(400, Math.round(y0 + pt.y - pt0.y))); // libellés autour : aussi en hauteur
          api.redraw();
        },
      };
    }
    const seg = (o.segments || [])[hit.i];
    if (!seg) return null;
    api.select(hit.i);
    const { cx, cy } = meta,
      ang = (pt) => norm((Math.atan2(pt.x - cx, -(pt.y - cy)) * 180) / Math.PI);
    const dist = (pt) => Math.hypot(pt.x - pt0.x, pt.y - pt0.y);
    let moved = false;
    if (hit.kind === 'ring') {
      const a0 = ang(pt0);
      /* angle lu autour du centre de l'anneau tel qu'il est dessiné maintenant (l'aperçu le garde immobile à l'écran pendant le geste) */
      const angNow = (pt) => {
        const m = (api.meta && api.meta()) || meta;
        return norm((Math.atan2(pt.x - m.cx, -(pt.y - m.cy)) * 180) / Math.PI);
      };
      return {
        move(pt) {
          if (!moved && dist(pt) < 3) return;
          if (!moved) {
            moved = true;
            clearManual(o);
            api.ui.drag = 'rotate'; // côtés des libellés gardés près du haut et du bas (viz/sticky.js)
          }
          o.orient = 'manual';
          o.startAngle = Math.round(norm(meta.start + angNow(pt) - a0) * 10) / 10;
          api.redraw();
        },
      };
    }
    if (hit.kind === 'label') {
      const it = meta.items.find((x) => x.i === hit.i);
      if (!it) return null;
      const grab = pt0.y - it.top;
      return {
        move(pt) {
          if (!moved && dist(pt) < 3) return;
          if (!moved) {
            moved = true;
            api.ui.drag = 'label';
          }
          seg.pin = Math.round(pt.y - grab - cy);
          const want = pt.x < cx ? 'left' : 'right',
            auto = it.autoSide < 0 ? 'left' : 'right';
          seg.side = want === auto ? 'auto' : want;
          api.redraw();
        },
        end() {
          api.ui.drag = null;
          api.redraw();
        },
      };
    }
    if (hit.kind === 'leader') {
      const it = meta.items.find((x) => x.i === hit.i);
      if (!it || !it.geo) return null;
      return {
        move(pt) {
          if (!moved && dist(pt) < 2) return;
          moved = true;
          Object.assign(seg, leaderDrag(it.geo, it.P, it.E, pt) || {});
          api.redraw();
        },
      };
    }
    if (hit.kind === 'anchor') {
      const arc = meta.arcs.find((x) => x.i === hit.i),
        sw = arc.a1 - arc.a0;
      return {
        move(pt) {
          if (!moved && dist(pt) < 2) return;
          moved = true;
          const rel = norm(ang(pt) - arc.a0);
          let t = rel / sw;
          if (t > 1) t = rel - sw < 360 - rel ? 1 : 0;
          seg.anchorT = Math.round(Math.min(0.96, Math.max(0.04, t)) * 1000) / 1000;
          api.redraw();
        },
      };
    }
    return null;
  },
};
