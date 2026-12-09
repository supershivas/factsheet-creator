/* Export PDF — unités (px de page → points), matrices, couleurs CSS, tracés et transformations SVG. Fonctions pures. */
import { PAGE } from '../tokens.js';
import { A4 } from '../export.js';

export const PT_PER_MM = 72 / 25.4;
export const KX = (A4.w * PT_PER_MM) / PAGE.w,
  KY = (A4.h * PT_PER_MM) / PAGE.h; // px de page → points
export const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
export const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/* ---------- couleurs CSS ---------- */
export function parseCss(str) {
  const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/.exec(str || '');
  if (!m) return null;
  let a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return { rgb: [+m[1], +m[2], +m[3]], a };
}

/* ---------- chemins SVG ---------- */
export const NUM = /[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/g;
export function arcToBeziers(x1, y1, rx, ry, phi, fa, fs, x2, y2) {
  if (!rx || !ry) return [['L', x2, y2]];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const c = Math.cos(phi),
    s = Math.sin(phi);
  const dx = (x1 - x2) / 2,
    dy = (y1 - y2) / 2,
    x1p = c * dx + s * dy,
    y1p = -s * dx + c * dy;
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) {
    rx *= Math.sqrt(lam);
    ry *= Math.sqrt(lam);
  }
  const sign = fa === fs ? -1 : 1,
    num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p,
    den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const co = sign * Math.sqrt(Math.max(0, num / den)),
    cxp = (co * rx * y1p) / ry,
    cyp = (-co * ry * x1p) / rx;
  const cx = c * cxp - s * cyp + (x1 + x2) / 2,
    cy = s * cxp + c * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  let th1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry),
    dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!fs && dth > 0) dth -= 2 * Math.PI;
  else if (fs && dth < 0) dth += 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(dth) / (Math.PI / 2) - 1e-9)),
    d = dth / n,
    t = (4 / 3) * Math.tan(d / 4),
    out = [];
  for (let i = 0; i < n; i++) {
    const a1 = th1 + i * d,
      a2 = a1 + d,
      c1 = Math.cos(a1),
      s1 = Math.sin(a1),
      c2 = Math.cos(a2),
      s2 = Math.sin(a2);
    const p = (px, py) => [c * rx * px - s * ry * py + cx, s * rx * px + c * ry * py + cy];
    const [q1x, q1y] = p(c1 - t * s1, s1 + t * c1),
      [q2x, q2y] = p(c2 + t * s2, s2 - t * c2),
      [ex, ey] = p(c2, s2);
    out.push(['C', q1x, q1y, q2x, q2y, ex, ey]);
  }
  return out;
}
/** d → [['M',x,y] | ['L',x,y] | ['C',x1,y1,x2,y2,x,y] | ['Z']] en coordonnées absolues */
export function parsePath(d) {
  const out = [];
  let cx = 0,
    cy = 0,
    sx = 0,
    sy = 0,
    lastC = null,
    lastQ = null;
  const re = /([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g;
  let m;
  while ((m = re.exec(d))) {
    const cmd = m[1],
      rel = cmd === cmd.toLowerCase(),
      a = (m[2].match(NUM) || []).map(Number),
      C = cmd.toUpperCase();
    let i = 0;
    const take = (n) => {
      const r = a.slice(i, i + n);
      i += n;
      return r;
    };
    if (C === 'Z') {
      out.push(['Z']);
      cx = sx;
      cy = sy;
      lastC = lastQ = null;
      continue;
    }
    const per = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 }[C];
    let first = true;
    while (i < a.length || (first && !per)) {
      first = false;
      let v = take(per);
      if (v.length < per) break;
      if (C === 'M') {
        const [x, y] = rel ? [cx + v[0], cy + v[1]] : v;
        out.push(['M', x, y]);
        cx = sx = x;
        cy = sy = y;
        lastC = lastQ = null;
        if (i < a.length) {
          out.push(['L', ...(rel ? [cx + a[i], cy + a[i + 1]] : [a[i], a[i + 1]])]);
          const l = out[out.length - 1];
          cx = l[1];
          cy = l[2];
          i += 2;
          while (i < a.length) {
            const q = rel ? [cx + a[i], cy + a[i + 1]] : [a[i], a[i + 1]];
            out.push(['L', ...q]);
            cx = q[0];
            cy = q[1];
            i += 2;
          }
        }
        break;
      }
      if (C === 'L') {
        const [x, y] = rel ? [cx + v[0], cy + v[1]] : v;
        out.push(['L', x, y]);
        cx = x;
        cy = y;
        lastC = lastQ = null;
      } else if (C === 'H') {
        const x = rel ? cx + v[0] : v[0];
        out.push(['L', x, cy]);
        cx = x;
        lastC = lastQ = null;
      } else if (C === 'V') {
        const y = rel ? cy + v[0] : v[0];
        out.push(['L', cx, y]);
        cy = y;
        lastC = lastQ = null;
      } else if (C === 'C') {
        const p = rel ? [cx + v[0], cy + v[1], cx + v[2], cy + v[3], cx + v[4], cy + v[5]] : v;
        out.push(['C', ...p]);
        lastC = [p[2], p[3]];
        lastQ = null;
        cx = p[4];
        cy = p[5];
      } else if (C === 'S') {
        const r = lastC ? [2 * cx - lastC[0], 2 * cy - lastC[1]] : [cx, cy],
          p = rel ? [cx + v[0], cy + v[1], cx + v[2], cy + v[3]] : v;
        out.push(['C', r[0], r[1], p[0], p[1], p[2], p[3]]);
        lastC = [p[0], p[1]];
        lastQ = null;
        cx = p[2];
        cy = p[3];
      } else if (C === 'Q' || C === 'T') {
        let q1;
        let p;
        if (C === 'Q') {
          p = rel ? [cx + v[0], cy + v[1], cx + v[2], cy + v[3]] : v;
          q1 = [p[0], p[1]];
          p = [p[2], p[3]];
        } else {
          q1 = lastQ ? [2 * cx - lastQ[0], 2 * cy - lastQ[1]] : [cx, cy];
          p = rel ? [cx + v[0], cy + v[1]] : v;
        }
        out.push([
          'C',
          cx + (2 / 3) * (q1[0] - cx),
          cy + (2 / 3) * (q1[1] - cy),
          p[0] + (2 / 3) * (q1[0] - p[0]),
          p[1] + (2 / 3) * (q1[1] - p[1]),
          p[0],
          p[1],
        ]);
        lastQ = q1;
        lastC = null;
        cx = p[0];
        cy = p[1];
      } else if (C === 'A') {
        const [rx, ry, rot, fa, fs, x, y] = v,
          ex = rel ? cx + x : x,
          ey = rel ? cy + y : y;
        out.push(...arcToBeziers(cx, cy, rx, ry, (rot * Math.PI) / 180, !!fa, !!fs, ex, ey));
        cx = ex;
        cy = ey;
        lastC = lastQ = null;
      }
    }
  }
  return out;
}
export const rectPath = (x, y, w, h, rx = 0, ry = rx) => {
  rx = Math.min(rx, w / 2);
  ry = Math.min(ry, h / 2);
  if (!rx || !ry) return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
  const k = 0.5523;
  return [
    ['M', x + rx, y],
    ['L', x + w - rx, y],
    ['C', x + w - rx + k * rx, y, x + w, y + ry - k * ry, x + w, y + ry],
    ['L', x + w, y + h - ry],
    ['C', x + w, y + h - ry + k * ry, x + w - rx + k * rx, y + h, x + w - rx, y + h],
    ['L', x + rx, y + h],
    ['C', x + rx - k * rx, y + h, x, y + h - ry + k * ry, x, y + h - ry],
    ['L', x, y + ry],
    ['C', x, y + ry - k * ry, x + rx - k * rx, y, x + rx, y],
    ['Z'],
  ];
};
export const ellipsePath = (cx, cy, rx, ry) => {
  const k = 0.5523;
  return [
    ['M', cx + rx, cy],
    ['C', cx + rx, cy + k * ry, cx + k * rx, cy + ry, cx, cy + ry],
    ['C', cx - k * rx, cy + ry, cx - rx, cy + k * ry, cx - rx, cy],
    ['C', cx - rx, cy - k * ry, cx - k * rx, cy - ry, cx, cy - ry],
    ['C', cx + k * rx, cy - ry, cx + rx, cy - k * ry, cx + rx, cy],
    ['Z'],
  ];
};

export function parseTransform(str) {
  let m = [1, 0, 0, 1, 0, 0];
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\(([^)]*)\)/g;
  let t;
  while ((t = re.exec(str || ''))) {
    const a = (t[2].match(NUM) || []).map(Number);
    let n = [1, 0, 0, 1, 0, 0];
    if (t[1] === 'matrix') n = a;
    else if (t[1] === 'translate') n = [1, 0, 0, 1, a[0] || 0, a[1] || 0];
    else if (t[1] === 'scale') n = [a[0], 0, 0, a[1] ?? a[0], 0, 0];
    else if (t[1] === 'rotate') {
      const r = ((a[0] || 0) * Math.PI) / 180,
        c = Math.cos(r),
        s = Math.sin(r);
      n = [c, s, -s, c, 0, 0];
      if (a.length > 2) n = mul(mul([1, 0, 0, 1, a[1], a[2]], n), [1, 0, 0, 1, -a[1], -a[2]]);
    } else if (t[1] === 'skewX') n = [1, 0, Math.tan(((a[0] || 0) * Math.PI) / 180), 1, 0, 0];
    else if (t[1] === 'skewY') n = [1, Math.tan(((a[0] || 0) * Math.PI) / 180), 0, 1, 0, 0];
    m = mul(m, n);
  }
  return m;
}
