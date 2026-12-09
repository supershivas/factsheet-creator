/* Export PDF — texte HTML et SVG : relevé des mots (positions lues dans le navigateur), puis écriture avec les polices incorporées.
   `G` = contexte de la page en cours (buildPdf, pdf.js) : document pdf-lib, page, encre, repères, et les fonctions des autres
   modules de la page (painter.js, text.js, images.js, svg.js, html.js), créés dans cet ordre. */
import { mix } from './ink.js';
import { pushGraphicsState, clip, endPath, setCharacterSpacing, popGraphicsState, setLineWidth, moveTo, lineTo, stroke } from 'pdf-lib';
import { parseCss, rectPath, KY } from './geom.js';

export function makeText(G) {
  const { P, fontFor, missing, toPt, resolve, flat, backdrop, push, emitPath, flush, page, ink, alphaOps, setStroke } = G;

  /* ----- texte (HTML et SVG) ----- */
  const textJobs = [],
    links = [];
  const drawText = (node, el, scale, isSvg, alpha = 1) => {
    const cs = getComputedStyle(el),
      clip = G.curClip,
      serif = /serif 4/i.test(cs.fontFamily),
      italic = cs.fontStyle === 'italic',
      weight = +cs.fontWeight || 400;
    const size = parseFloat(cs.fontSize) * scale,
      col0 = parseCss(isSvg ? cs.fill : cs.color);
    if (!col0 || col0.a * alpha <= 0 || size <= 0) return;
    const col = { rgb: col0.rgb, a: col0.a * alpha }; // opacité du texte × opacité des éléments parents
    const upper = cs.textTransform === 'uppercase',
      ls = parseFloat(cs.letterSpacing) || 0,
      under = /underline/.test(cs.textDecorationLine),
      strike = /line-through/.test(cs.textDecorationLine),
      caps = cs.fontVariantCaps === 'small-caps';
    const data = node.data,
      re = /\S+/g;
    let w;
    /* Texte SVG : positions par l'API SVG (getStartPositionOfChar / getSubStringLength), pas par Range.getClientRects(), que les navigateurs
           (Safari, Firefox) renvoient vides ou faux dans un <text> : seul le 1er mot d'un libellé sortait. Les espaces d'un <text> sont réduits comme en SVG. */
    if (isSvg && el.getStartPositionOfChar && el.getScreenCTM) {
      const ctm = el.getScreenCTM();
      if (ctm) {
        const map = new Map();
        let n = 0,
          prevSp = true,
          found = false; // indice d'un caractère de `node` → indice adressable du <text>
        const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let t; (t = tw.nextNode());)
          for (let i = 0; i < t.data.length; i++) {
            const sp = /[ \t\r\n]/.test(t.data[i]);
            if (sp && prevSp) {
              if (t === node) map.set(i, -1);
              continue;
            }
            if (t === node) {
              map.set(i, n);
              found = true;
            }
            n++;
            prevSp = sp;
          }
        if (found) {
          let ok = true;
          const jobs = [];
          while ((w = re.exec(data))) {
            const a = map.get(w.index);
            if (a == null || a < 0) continue;
            try {
              const p0 = el.getStartPositionOfChar(a),
                len = el.getSubStringLength(a, w[0].length);
              const pt = new DOMPoint(p0.x, p0.y).matrixTransform(ctm);
              jobs.push({
                text: upper ? w[0].toUpperCase() : w[0],
                x: pt.x - P.left,
                top: 0,
                h: 0,
                by: pt.y - P.top,
                w: len * ctm.a,
                serif,
                italic,
                weight,
                size,
                bsize: size,
                col,
                under,
                strike,
                clip,
              });
            } catch (e) {
              ok = false;
              break;
            }
          }
          if (ok) {
            textJobs.push(...jobs);
            return;
          }
        }
      }
      re.lastIndex = 0;
    }
    while ((w = re.exec(data))) {
      const range = document.createRange();
      range.setStart(node, w.index);
      range.setEnd(node, w.index + w[0].length);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0.01 || r.height > 0);
      if (!rects.length) continue;
      const word = upper ? w[0].toUpperCase() : w[0];
      /* lettre par lettre : tracking, petites capitales (lettres bas de casse en capitales à 80 %) et mot coupé en fin de ligne (césure).
             Un mot coupé a un rectangle par ligne et, sur chaque ligne sauf la dernière, un petit rectangle de trait d'union inséré par le navigateur ;
             Chrome rattache ce trait d'union à des lettres voisines (deux rectangles) : on range chaque lettre sur sa ligne et on dessine le trait d'union à sa place. */
      const per = rects.length > 1 || ls || caps;
      const chunks = [];
      if (!per) chunks.push({ t: word, r: rects[0], k: 1 });
      else {
        const lines = [];
        for (const r of rects) {
          let L = lines.find((l) => Math.abs(l.top - r.top) < r.height / 2);
          if (!L) lines.push((L = { top: r.top, frags: [] }));
          L.frags.push(r);
        }
        lines.forEach((L, j) => {
          L.frags.sort((x, y) => x.left - y.left);
          L.hy = j < lines.length - 1 && L.frags.length > 1 ? L.frags[L.frags.length - 1] : null;
          L.limit = L.hy ? L.hy.left - 0.5 : Infinity;
        });
        const onLine = (q, L) => Math.abs(q.top - L.top) < q.height / 2 && q.left < L.limit;
        let li = 0;
        word.split('').forEach((ch, i) => {
          const rr = document.createRange();
          rr.setStart(node, w.index + i);
          rr.setEnd(node, w.index + i + 1);
          const rs = [...rr.getClientRects()];
          if (!rs.length) return;
          while (li < lines.length - 1 && !rs.some((q) => onLine(q, lines[li]))) {
            if (lines[li].hy) chunks.push({ t: '-', r: lines[li].hy, k: 1 });
            li++;
          }
          const own = rs.find((q) => onLine(q, lines[li])) || rs[rs.length - 1],
            low = caps && ch !== ch.toUpperCase();
          chunks.push({ t: low ? ch.toUpperCase() : ch, r: own, k: low ? 0.8 : 1 });
        });
      }
      for (const c of chunks)
        textJobs.push({
          text: c.t,
          x: c.r.left - P.left,
          top: c.r.top - P.top,
          h: c.r.height,
          w: c.r.width,
          serif,
          italic,
          weight,
          size: size * c.k,
          bsize: size,
          col,
          under,
          strike,
          clip,
        });
    }
  };
  const flushText = async () => {
    for (const j of textJobs) {
      const f = await fontFor(j.serif ? 'serif' : 'sans', j.weight, j.italic),
        t = [...j.text]
          .filter((ch) => {
            const ok = f.chars.has(ch.codePointAt(0));
            if (!ok && !/\s/.test(ch)) missing.add(ch);
            return ok;
          })
          .join('');
      if (!t) continue;
      const bs = j.bsize || j.size,
        baseline = j.by != null ? j.by : j.top + (j.h - (f.asc + f.desc) * bs) / 2 + f.asc * bs,
        [x, y] = toPt(j.x, baseline);
      let c = resolve(j.col.rgb),
        a = j.col.a;
      if (flat && a < 0.999) {
        c = mix(c, a, backdrop(j.x + j.w / 2, baseline - j.size * 0.3));
        a = 1;
      }
      if (j.clip) {
        push(pushGraphicsState());
        emitPath(rectPath(j.clip.x, j.clip.y, j.clip.w, j.clip.h), [1, 0, 0, 1, 0, 0]);
        push(clip(), endPath());
      }
      /* largeur du mot calée sur l'écran : les polices du PDF n'ont pas de crénage (« To », « Va »…), un mot plus large que sa place
             mordait sur l'espace suivante ; l'écart est réparti entre les lettres (approche), jamais au-delà de 15 % */
      const n = [...t].length;
      let tc = 0;
      if (n > 1 && t === j.text && j.w > 0) {
        const natural = f.embedded.widthOfTextAtSize(t, j.size * KY),
          target = toPt(j.x + j.w, baseline)[0] - x,
          d = target - natural;
        if (Math.abs(d) > 0.01 && Math.abs(d) < natural * 0.15) tc = d / (n - 1);
      }
      if (tc) push(pushGraphicsState(), setCharacterSpacing(tc));
      flush();
      page.drawText(t, { x, y, size: j.size * KY, font: f.embedded, color: ink.color(c), opacity: a < 0.999 ? a : undefined });
      if (tc) push(popGraphicsState());
      const la = alphaOps(1, a);
      if (la && (j.strike || j.under)) push(pushGraphicsState(), la);
      if (j.strike) {
        const [sx, sy] = toPt(j.x, baseline - j.size * 0.3),
          [ex] = toPt(j.x + j.w, 0);
        push(pushGraphicsState());
        setStroke(c);
        push(setLineWidth(j.size * 0.06 * KY));
        push(moveTo(sx, sy), lineTo(ex, sy), stroke(), popGraphicsState());
      }
      if (j.under) {
        const [ux, uy] = toPt(j.x, baseline + j.size * 0.12),
          [ex] = toPt(j.x + j.w, 0);
        push(pushGraphicsState());
        setStroke(c);
        push(setLineWidth(j.size * 0.06 * KY));
        push(moveTo(ux, uy), lineTo(ex, uy), stroke(), popGraphicsState());
      }
      if (la && (j.strike || j.under)) push(popGraphicsState());
      if (j.clip) push(popGraphicsState());
    }
    flush();
    textJobs.length = 0;
  };
  const walkText = (el, scale, isSvg, alpha) => {
    for (const n of el.childNodes) {
      if (n.nodeType === 3) drawText(n, el, scale, isSvg, alpha);
      else if (n.nodeType === 1) walkText(n, scale, isSvg, alpha);
    }
  };
  return { drawText, flushText, walkText, links };
}
