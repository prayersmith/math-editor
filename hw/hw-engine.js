/* محرك التعرف على المعادلات المكتوبة بخط اليد — يعمل بلا إنترنت.
   HW.loadModel(arrayBuffer)  ← hw-model.bin (عينات الرموز مضغوطة int8)
   HW.setGrouper(json)        ← نموذج تجميع الضربات
   HW.recognize(strokes)      ← strokes: [[[x,y],...],...] بترتيب الكتابة
   الخرج: { tokens, text, tree, editor } — tokens فيها البدائل لكل رمز. المحور y نحو الأسفل. */
(function (root) {
  'use strict';
  const N = 48, W_TRAJ = 1.5;
  let cv = null, cx = null;
  function ctx() { if (!cx) { cv = document.createElement('canvas'); cv.width = N; cv.height = N; cx = cv.getContext('2d', { willReadFrequently: true }); } return cx; }
  function bbox(st) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of st) for (const p of s) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } return { x0, y0, x1, y1 }; }
  function render(st) {
    const c = ctx(), b = bbox(st), w = b.x1 - b.x0, h = b.y1 - b.y0, m = Math.max(w, h, 1e-6), sc = 40 / m;
    const ox = (N - w * sc) / 2, oy = (N - h * sc) / 2;
    c.fillStyle = '#fff'; c.fillRect(0, 0, N, N); c.strokeStyle = '#000'; c.fillStyle = '#000'; c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const s of st) {
      c.beginPath();
      s.forEach((p, i) => { const X = ox + (p[0] - b.x0) * sc, Y = oy + (p[1] - b.y0) * sc; i ? c.lineTo(X, Y) : c.moveTo(X, Y); });
      if (s.length === 1) { c.arc(ox + (s[0][0] - b.x0) * sc, oy + (s[0][1] - b.y0) * sc, 1.5, 0, 7); c.fill(); }
      c.stroke();
    }
    const d = c.getImageData(0, 0, N, N).data, g = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) g[i] = 1 - d[i * 4] / 255;
    return { g, asp: Math.log((w + 1e-3) / (h + 1e-3)) };
  }
  function hog(g, asp) {
    const C = 8, nc = N / C, B = 9, cells = new Float32Array(nc * nc * B);
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const gx = g[y * N + x + 1] - g[y * N + x - 1], gy = g[(y + 1) * N + x] - g[(y - 1) * N + x];
      const mag = Math.hypot(gx, gy); if (!mag) continue;
      let a = Math.atan2(gy, gx); if (a < 0) a += Math.PI; if (a >= Math.PI) a -= Math.PI;
      cells[(Math.floor(y / C) * nc + Math.floor(x / C)) * B + Math.min(B - 1, Math.floor(a / Math.PI * B))] += mag;
    }
    const out = [];
    for (let by = 0; by < nc - 1; by++) for (let bx = 0; bx < nc - 1; bx++) {
      const v = [];
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) for (let b = 0; b < B; b++) v.push(cells[((by + dy) * nc + bx + dx) * B + b]);
      const n = Math.sqrt(v.reduce((s, a) => s + a * a, 0)) + 1e-6; for (const a of v) out.push(a / n);
    }
    out.push(asp); const n = Math.sqrt(out.reduce((s, a) => s + a * a, 0)) + 1e-9;
    return Float32Array.from(out, a => a / n);
  }
  function resample(s, n) {
    if (s.length === 1) s = [s[0], s[0]];
    const L = [0]; for (let i = 1; i < s.length; i++) L.push(L[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
    const T = L[L.length - 1], o = [];
    for (let k = 0; k < n; k++) {
      const d = T * k / (n - 1); let i = 1; while (i < s.length - 1 && L[i] < d) i++;
      const a = s[i - 1], b = s[i], seg = (L[i] - L[i - 1]) || 1e-9, u = Math.min(1, Math.max(0, (d - L[i - 1]) / seg));
      o.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
    }
    return o;
  }
  function traj(st) {
    const b = bbox(st), m = Math.max(b.x1 - b.x0, b.y1 - b.y0, 1e-6), cxm = (b.x0 + b.x1) / 2, cym = (b.y0 + b.y1) / 2, f = [];
    const ss = st.filter(s => s && s.length).sort((a, c) => (a[0][2] || 0) - (c[0][2] || 0)); const n = Math.min(ss.length, 4);
    for (let i = 1; i <= 4; i++) f.push(n === i ? 1 : 0);
    for (let i = 0; i < 3; i++) { if (i < ss.length) { for (const p of resample(ss[i], 12)) { f.push((p[0] - cxm) / m); f.push((p[1] - cym) / m); } } else for (let k = 0; k < 24; k++) f.push(0); }
    return f;
  }
  function feat(st) {
    const r = render(st), f = hog(r.g, r.asp), t = traj(st), D1 = f.length, D2 = t.length, v = new Float32Array(D1 + D2); v.set(f);
    for (let k = 0; k < D2; k++) v[D1 + k] = W_TRAJ * t[k] / Math.sqrt(D2 / 8);
    let q = 0; for (let k = 0; k < v.length; k++) q += v[k] * v[k]; q = Math.sqrt(q) + 1e-9; for (let k = 0; k < v.length; k++) v[k] /= q;
    return v;
  }
  const fromPage = strokes => strokes.map((s, i) => s.map((p, j) => [p[0], p[1], i * 100000 + j]));

  // ---------- النموذج ----------
  const M = { ready: false, n: 0, dim: 0, scale: 1, labels: [], F: null };
  function loadModel(buf) {
    const dv = new DataView(buf), hl = dv.getUint32(0, true);
    const hdr = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
    M.n = hdr.n; M.dim = hdr.dim; M.scale = hdr.scale / 127; M.labels = hdr.labels;
    M.F = new Int8Array(buf, 4 + hl, hdr.n * hdr.dim); M.ready = true; return M.n;
  }
  // إضافة عيّنات جديدة (تصحيحات المستخدم): groups = [ [ضربات الرمز...], ...] ، labels = [حرف, ...]
  function addSamples(groups, labels, reps) {
    reps = reps || 1; const D = M.dim, add = [], addL = [];
    groups.forEach((g, k) => {
      const v = feat(fromPage(g)), q = new Int8Array(D);
      for (let i = 0; i < D; i++) q[i] = Math.max(-127, Math.min(127, Math.round(v[i] / (M.scale * 127) * 127)));
      for (let r = 0; r < reps; r++) { add.push(q); addL.push(labels[k]); }
    });
    const F2 = new Int8Array(M.F.length + add.length * D); F2.set(M.F);
    add.forEach((q, i) => F2.set(q, M.F.length + i * D));
    M.F = F2; M.labels = M.labels.concat(addL); M.n += add.length; return add.length;
  }
  // أفضل ٨ فئات مختلفة؛ التصويت بأقرب ٣ جيران كما في recog.js. يُرجع [[label, score],...]
  function classifyStrokes(strokes, topN) {
    if (!M.ready || !strokes.length) return [];
    const q = feat(fromPage(strokes)), D = M.dim, sc = new Float32Array(M.n);
    for (let j = 0; j < M.n; j++) { let d = 0; const o = j * D; for (let k = 0; k < D; k++) d += q[k] * M.F[o + k]; sc[j] = d * M.scale; }
    const idx = Array.from(sc.keys()).sort((a, b) => sc[b] - sc[a]);
    const vote = {}; for (let k = 0; k < 3; k++) { const l = M.labels[idx[k]]; vote[l] = (vote[l] || 0) + sc[idx[k]]; }
    const top = Object.entries(vote).sort((a, b) => b[1] - a[1])[0][0];
    const ranked = [];
    for (const j of idx) { const l = M.labels[j]; if (!ranked.some(r => r[0] === l)) ranked.push([l, sc[j]]); if (ranked.length >= (topN || 8)) break; }
    const ti = ranked.findIndex(r => r[0] === top);
    if (ti > 0) { const t = ranked.splice(ti, 1)[0]; t[1] = ranked[0][1] + 1e-6; ranked.unshift(t); }
    return ranked;
  }

  function nbOf(items, i) {
    const it = items[i]; let nb = null;
    items.forEach((o, k) => { if (k === i || !o.bbox || !(o.relH >= 0.5)) return; if (Math.abs(o.bbox.cx - it.bbox.cx) > 3 * Math.max(o.bbox.h, 1e-6)) return; if (!nb || o.bbox.h > nb.bbox.h) nb = o; });
    return nb;
  }
  // شريط أفقي طويل بخطّاف في طرفه (س بخط أ. محمد) وليس شرطة مستقيمة
  function isHooked(pts) {
    if (!pts || pts.length < 6) return false;
    let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const b = bbox([pts]), w = b.x1 - b.x0, h = b.y1 - b.y0, c = Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]);
    return w > 0 && h / w > 0.12 && h / w < 0.6 && L / Math.max(c, 1e-6) > 1.25 && L / w > 1.3;
  }
  /* ألف معكوفة من فوق (ﺃ الرياضية): ضربة واحدة جذعها شبه مستقيم ورأسها ملتفّ جانباً */
  function isHookAlef(pts) {
    if (!pts || pts.length < 8) return false;
    const b = bbox([pts]), h = b.y1 - b.y0; if (h <= 0) return false;
    const low = pts.filter(p => p[1] >= b.y0 + 0.4 * h).map(p => p[0]).sort((x, y) => x - y);
    if (low.length < 4) return false;
    const ax = low[low.length >> 1], spread = low[low.length - 1] - low[0];
    if (spread > 0.2 * h) return false;
    let hw = 0, topPts = 0; for (const p of pts) if (p[1] <= b.y0 + 0.3 * h) { topPts++; hw = Math.max(hw, Math.abs(p[0] - ax)); }
    if (topPts < 3 || hw < 0.18 * h || hw > 0.75 * h) return false;
    /* الذيل السفلي لا يلتف: آخر/أول نقطة سفلية قرب المحور */
    const bot = pts.reduce((m, p) => p[1] > m[1] ? p : m, pts[0]);
    return Math.abs(bot[0] - ax) <= 0.25 * h;
  }
  function isStraight(pts) {
    if (!pts || pts.length < 2) return false;
    let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const b = bbox([pts]), w = b.x1 - b.x0, h = b.y1 - b.y0, c = Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]), dg = Math.hypot(w, h);
    return h > 1.2 * w && (L / Math.max(c, 1e-6) < 1.4 || L / Math.max(dg, 1e-6) < 1.35);
  }
  // ---------- سياق (من recog.js) ----------
  const STRAIGHT_OK = ['١', 'ا', 'أ', '(', ')', '|', '/', '−', '+', '!', '[', ']', '{', '}', '∣', 'ل', 'ك', '٫'], DECSEP = ['٫', '.', 'و', '/', '،'];
  const NUMGAP = 1.0, ZERO_MAX = 0.8, DOTS = ['.', '٫', '،', '′'];
  const DIG = '٠١٢٣٤٥٦٧٨٩', SMALL = ['.', '،', '′'], PAIRS = [['١', 'ا'], ['٥', 'ه']];
  const isDigit = l => DIG.includes(l), isLetter = l => /^[ء-ي]$/.test(l), inPair = l => PAIRS.some(p => p.includes(l));
  function adjust(items) {
    const rk = items.map(it => it.ranked.map(r => r.slice()));
    rk.forEach((r, i) => {
      const h = items[i].relH;
      if (h < 0.3) r.forEach(e => { if (SMALL.includes(e[0])) e[1] += 0.3; else e[1] -= 0.15; });
      else if (h >= 0.55) { for (let k = r.length - 1; k >= 0; k--) if (SMALL.includes(r[k][0]) && !(r[k][0] === '،' && h < 1.0 && items[i].relW < 1.0)) r.splice(k, 1); } /* الفاصلة العربية ، تُكتب بنحو نصف ارتفاع الرقم إلى ثلاثة أرباعه */
      r.sort((a, b) => b[1] - a[1]);
    });
    // النقطة الصغيرة: صفر (٠) إن كانت في منتصف ارتفاع الأرقام المجاورة، وإلا فاصلة/نقطة بحسب المصنّف
    items.forEach((it, i) => {
      const r = rk[i]; if (!r.length || !(it.relH < 0.3 && it.relW < 0.3) || !it.bbox) return;
      const nb = nbOf(items, i);
      if (!nb) { if (DOTS.includes(r[0][0]) || r[0][0] === '٠') { /* وحيد: نبقي على المصنّف */ } return; }
      const rel = (it.bbox.cy - nb.bbox.y0) / Math.max(nb.bbox.h, 1e-6);
      it.dotRel = rel;
      let want = rel < ZERO_MAX ? '٠' : '.';
      if (want === '.') { /* نقطة بجانب رقم من جهة واحدة فقط (لا رقم من الجهة الأخرى) هي ٠ مكتوبة نقطة، لا فاصلة عشرية */
        const rf = nb.bbox.h / Math.max(nb.relH, 1e-6), cx = it.bbox.cx;
        const side = dir => { let best = null, bd = 1e18; items.forEach((o, k) => { if (k === i || !o.bbox || !(o.relH >= 0.5) || !rk[k].length) return; const d = dir > 0 ? o.bbox.cx - cx : cx - o.bbox.cx; if (d <= 0 || d >= bd) return; bd = d; best = o; }); if (!best) return false; const g = dir > 0 ? best.bbox.x0 - it.bbox.x1 : it.bbox.x0 - best.bbox.x1; const bl = rk[items.indexOf(best)][0][0]; return g <= 0.9 * rf && (isDigit(bl) || bl === 'ا'); };
        if (side(1) !== side(-1)) want = '٠';
      }
      const oi = r.findIndex(e => e[0] === want);
      if (r[0][0] === '٠' || r[0][0] === '.' || r[0][0] === '′') {
        if (r[0][0] !== want) { if (oi >= 0) { const e = r.splice(oi, 1)[0]; e[1] = r[0][1] + 1e-6; r.unshift(e); } else r.unshift([want, r[0][1] + 1e-6]); }
      } else if (!DOTS.includes(r[0][0])) r.unshift([want, r[0][1] + 1e-6]);
    });
    items.forEach((it, i) => {
      const r = rk[i]; if (!r.length) return;
      if (it.hooked && it.relH >= 0.3 && (r[0][0] === '−' || r[0][0] === '-')) { const oi = r.findIndex(e => e[0] === 'س'); if (oi >= 0) { const e = r.splice(oi, 1)[0]; e[1] = r[0][1] + 1e-6; r.unshift(e); } else r.unshift(['س', r[0][1] + 1e-6]); }
      if (r[0][0] === 'د' && r.length > 1 && (r[1][0] === '<' || r[1][0] === '>')) r.unshift(r.splice(1, 1)[0]); /* «د» نادرة في الكتابة الرياضية؛ يُفضَّل عليها < و> عند التقارب */
      if (it.strokes && it.strokes.length === 1 && it.relH >= 1.6 && it.relW < 0.2 * it.relH && ['ا', '١', '|'].includes(r[0][0])) r.unshift(['|', r[0][1] + 1e-6]); /* خط رأسي طويل = قيمة مطلقة */
      if (it.strokes && it.strokes.length === 1 && it.relH >= 0.7 && (it.straight || it.hookAlef) && (it.hookAlef || ['١', 'ا', '|'].includes(r[0][0])) && !r.slice(0, 3).some(e => e[0] === 'أ')) r.splice(1, 0, ['أ', r[0][1] - 1e-6]); /* الألف المعكوفة بديل ثانٍ دائماً لتُختار بنقرة فتُتعلَّم */
      if (it.strokes && it.strokes.length === 2 && r[0][0] === 'ي') { const ji = r.slice(0, 4).findIndex(e => e[0] === 'ج'); if (ji > 0) r.unshift(r.splice(ji, 1)[0]); } /* ي تحتاج نقطتين؛ جسم ونقطة واحدة = ج */
      if (it.strokes && it.strokes.length === 2 && it.relW < 1.0 && it.relH >= 1.0 && ['ا', '١', 'ء', 'ز', 'ر', 'ذ', 'ل', 'ؤ', 'ئ'].includes(r[0][0])) r.unshift(['أ', r[0][1] + 1e-6]); /* ألف + همزة فوقها */
      if (it.straight && it.relH >= 0.6 && !STRAIGHT_OK.includes(r[0][0])) { const oi = r.findIndex(e => e[0] === '١'); if (oi >= 0) { const e = r.splice(oi, 1)[0]; e[1] = r[0][1] + 1e-6; r.unshift(e); } else r.unshift(['١', r[0][1] + 1e-6]); }
      if (r[0][0] === '°' && it.bbox) {
        const nb = nbOf(items, i);
        if (it.relH >= 0.4 || (nb && (it.bbox.cy - nb.bbox.y0) / Math.max(nb.bbox.h, 1e-6) > 0.35)) { const oi = r.findIndex(e => e[0] === '٥'); if (oi >= 0) { const e = r.splice(oi, 1)[0]; e[1] = r[0][1] + 1e-6; r.unshift(e); } else r.unshift(['٥', r[0][1] + 1e-6]); }
      }
    });
    // فاصلة عشرية مكتوبة ذيلاً منخفضاً بين رقمين (تُقرأ د/ر/و): تقع تحت قاعدة الرقمين المجاورين
    items.forEach((it, i) => {
      const r = rk[i]; if (!r.length || !it.bbox || it.relH > 0.9 || it.relW > 0.9 || it.inScript) return;
      if (!['د', 'ر', 'و', 'ز', 'ء', '′', '،', '.', 'ل'].includes(r[0][0])) return;
      const P = it.prev >= 0 ? items[it.prev] : null, N = it.next >= 0 ? items[it.next] : null; if (!P || !N) return;
      const dg = k => { const l = rk[k][0] && rk[k][0][0]; return isDigit(l) || l === '>' || l === '<' || (l && inPair(l)); };
      if (!dg(it.prev) || !dg(it.next)) return;
      if (it.bbox.cy > P.bbox.cy + 0.05 * P.bbox.h && it.bbox.cy > N.bbox.cy + 0.05 * N.bbox.h) r.unshift(['٫', r[0][1] + 1e-6]);
    });
    // في موضع الأس/الدليل: الأرجح رقم أو حرف لا علامة مقارنة (٢ الصغيرة تُقرأ ">")
    items.forEach((it, i) => {
      const r = rk[i]; if (!it.inScript || !r.length) return;
      if (!['>', '<', '≥', '≤', '∟', '⊂'].includes(r[0][0])) return;
      const oi = r.findIndex(e => isDigit(e[0]));
      if (oi > 0 && oi <= 4) { const e = r.splice(oi, 1)[0]; e[1] = r[0][1] + 1e-6; r.unshift(e); }
    });
    const top1 = rk.map(r => r.length ? r[0][0] : '');
    rk.forEach((r, i) => {
      if (!r.length) return;
      for (const [dg, lt] of PAIRS) {
        if (r[0][0] !== dg && r[0][0] !== lt) continue;
        const od = r[0][0] === dg ? lt : dg, oi = r.findIndex(e => e[0] === od); if (oi < 0 || oi > 5) continue;
        let nd = 0, nl = 0;
        for (const k of [items[i].prev, items[i].next]) { if (k < 0 || inPair(top1[k])) continue; if (isDigit(top1[k])) nd++; else if (isLetter(top1[k])) nl++; }
        if (dg === '٥') { nd += nl; nl = 0; } // ٥ بجوار متغيّر (٥س) معامل لا حرف ه
        const want = nd > nl ? dg : nl > nd ? lt : (r[0][0] === lt && nl === 0 ? dg : null);
        if (want && want !== r[0][0]) { const e = r.splice(oi, 1)[0]; e[1] = r[0][1] + 1e-6; r.unshift(e); top1[i] = want; }
        break;
      }
    });
    return rk.map(r => r.slice(0, 3).map(e => e[0]));
  }

  // ---------- المجمّع (HGB مصدَّر) ----------
  let G = null;
  function setGrouper(j) { G = j; }
  function gRaw(m, x) { let s = m.base; for (const t of m.trees) { let i = 0; for (;;) { const n = t[i]; if (n[5]) { s += n[4]; break; } const v = x[n[0]]; i = (v !== v) ? (n[6] ? n[2] : n[3]) : (v <= n[1] ? n[2] : n[3]); } } return s; }
  function sfr(a) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of a) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } return [x0, y0, x1, y1]; }
  function pairFeat(a, b) {
    const [ax0, ay0, ax1, ay1] = sfr(a), [bx0, by0, bx1, by1] = sfr(b);
    const aw = Math.max(ax1 - ax0, 0.005), ah = Math.max(ay1 - ay0, 0.005), bw = Math.max(bx1 - bx0, 0.005), bh = Math.max(by1 - by0, 0.005);
    const ov = Math.min(ax1, bx1) - Math.max(ax0, bx0), la = a[a.length - 1], fb = b[0];
    const mean = s => s.reduce((t, p) => t + p[0], 0) / s.length;
    return [ov / Math.min(aw, bw), (Math.max(ax0, bx0) - Math.min(ax1, bx1)) / Math.max(aw, bw), (ay0 + ay1 - by0 - by1) / 2 / Math.max(ah, bh),
      Math.log(aw / bw), Math.log(ah / bh), Math.log(aw * ah / (bw * bh)), Math.hypot(la[0] - fb[0], la[1] - fb[1]) / Math.max(aw, ah, bw, bh), (mean(a) - mean(b)) / Math.max(aw, bw)];
  }
  // يُستعمل كـ opt.groupFn في StructEngine: items بترتيب id (الكتابة)
  function makeGroupFn(model) {
    return function (items) {
      const s = items.slice().sort((p, q) => p.id - q.id), groups = [];
      for (let i = 0; i < s.length; i++) {
        if (i && gRaw(model, pairFeat(s[i - 1].pts, s[i].pts)) > 0) groups[groups.length - 1].push(s[i]); else groups.push([s[i]]);
      }
      return groups;
    };
  }

  // ---------- التجميع الكامل ----------
  function recognize(strokes, opt) {
    opt = opt || {};
    const SE = root.StructEngine;
    const so = { dir: opt.dir || 'rtl' };
    if (opt.grouper) so.groupFn = makeGroupFn(opt.grouper);
    const tree = SE.analyze(strokes, so);
    const tokens = [];
    function leafStrokes(ids) { return ids.slice().sort((a, b) => a - b).map(i => strokes[i]); }
    function walk(n, ref) {
      if (!n) return null;
      if (n.type === 'seq') {
        const out = n.items.map(it => walk(it, ref));
        const syms = [];
        out.forEach((o, i) => { if (o && o.sym) syms.push({ o, i }); });
        syms.forEach(({ o, i }) => { o.t.prev = (i > 0 && out[i - 1] && out[i - 1].sym) ? out[i - 1].ti : -1; o.t.next = (i + 1 < out.length && out[i + 1] && out[i + 1].sym) ? out[i + 1].ti : -1; });
        return { seq: out };
      }
      if (n.type === 'sym') {
        const st = leafStrokes(n.strokes), ranked = classifyStrokes(st, 8), ti = tokens.length;
        const t = { ranked, relH: n.bbox.h / ref, relW: n.bbox.w / ref, prev: -1, next: -1, strokes: n.strokes, bbox: n.bbox, straight: n.strokes.length === 1 && isStraight(strokes[n.strokes[0]]), hookAlef: n.strokes.length === 1 && isHookAlef(strokes[n.strokes[0]]), hooked: n.strokes.length === 1 && isHooked(strokes[n.strokes[0]]) }; tokens.push(t);
        return { sym: true, ti, t };
      }
      if (n.type === 'frac') return { frac: [walk(n.num, ref), walk(n.den, ref)] };
      if (n.type === 'root') return { root: walk(n.body, ref), index: n.index ? walk(n.index, ref) : null };
      if (n.type === 'script') {
        const r = { script: walk(n.base, ref), sup: n.sup.map(k => walk(k, ref)), sub: n.sub.map(k => walk(k, ref)) };
        (function mark(x) { if (!x) return; if (x.sym) x.t.inScript = true; else if (x.seq) x.seq.forEach(mark); else if (x.frac) x.frac.forEach(mark); else if (x.root) { mark(x.root); mark(x.index); } else if (x.script) { mark(x.script); x.sup.forEach(mark); x.sub.forEach(mark); } })({ seq: r.sup.concat(r.sub) });
        return r;
      }
      return null;
    }
    // مرجع الارتفاع: وسيط ارتفاع الرموز الكبيرة (كما في الصفحة التجريبية)
    const hs = SE._trimTall(SE._heightsNoBars(strokes.filter(s => s && s.length).map(s => { const b = bbox([s]); return { w: b.x1 - b.x0, h: b.y1 - b.y0, x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 }; })).filter(h => h > 0));
    const mx = Math.max.apply(null, hs.concat([1e-6])), big = hs.filter(h => h >= 0.4 * mx).sort((a, b) => a - b), ref = big.length ? big[big.length >> 1] : mx;
    const w = walk(tree, ref);
    // prev/next عبر المستوى كله بحسب ترتيب الظهور
    const alts = adjust(tokens);
    /* √ منفردة بلا جذر (لم تغلّف شيئاً) هي فاصلة كبيرة الخط؛ و«ر» رفيعة جداً هي نقطتا : */
    tokens.forEach((t, i) => {
      const a = alts[i], top = a[0];
      const promote = c => { const k = a.indexOf(c); if (k > 0) { a.splice(k, 1); a.unshift(c); } else if (k < 0 && t.ranked && t.ranked.slice(0, 6).some(x => x[0] === c)) a.unshift(c); };
      if (top === '√') promote('،');
      else if (top === 'ر' && t.relW < 0.2) promote(':');
    });
    tokens.forEach((t, i) => { t.alts = alts[i]; t.label = alts[i][0] || '□'; });
    // رمز عملية/مقارنة وحده لا يكون أسّاً ولا دليلاً: يُعاد إلى الصف بعد أساسه (مثل = صغيرة منخفضة بعد ٣)
    const OPSET = ['=', '+', '−', '×', '÷', '<', '>', '≤', '≥', '≠', '±', '≈'];
    const isOpNode = k => !!k && ((k.sym && OPSET.includes(tokens[k.ti].label)) || (k.seq && k.seq.length > 0 && k.seq.every(isOpNode)));
    /* علامة صغيرة (تُقرأ ٠) فوق رمز أكبر ضمن امتداده الأفقي ليست صفراً بل لمسة عابرة: تُحذف */
    (function prune(w) {
      if (!w || typeof w !== 'object') return;
      if (w.seq) {
        w.seq = w.seq.filter(x => {
          if (!(x && x.sym)) return true;
          const t = tokens[x.ti];
          if (t.label !== '٠' || !(t.relH < 0.3 && t.relW < 0.4)) return true;
          const b = t.bbox, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
          return !w.seq.some(y => y !== x && y && y.sym && (() => { const u = tokens[y.ti].bbox; return cx >= u.x0 && cx <= u.x1 && (u.x1 - u.x0) >= 1.2 * (b.x1 - b.x0) && cy < (u.y0 + u.y1) / 2; })());
        });
      }
      for (const k in w) { const v = w[k]; if (k === 'ti' || k === 't') continue; if (Array.isArray(v)) v.forEach(prune); else if (v && typeof v === 'object') prune(v); }
    })(w);
    (function unwrap(w) {
      if (!w) return;
      if (w.seq) {
        for (let i = 0; i < w.seq.length; i++) {
          const x = w.seq[i];
          if (x && x.script) {
            // علامة مقارنة/عملية لا تحمل أساً ولا دليلاً: ما فوقها أو تحتها يُعاد إلى الصف بعدها (مثل ١٢ بعد ≥)
            if (x.script.sym && OPSET.includes(tokens[x.script.ti].label) && (x.sup.length + x.sub.length) > 0) {
              const rest = [];
              x.sup.concat(x.sub).forEach(k => { if (k.seq) k.seq.forEach(e => rest.push(e)); else rest.push(k); });
              const leaf = e => e.sym ? e.t : null;
              rest.forEach(function mk(e) { if (e.sym) e.t.inScript = false; });
              rest.sort((p, q) => { const bp = p.sym ? p.t.bbox : null, bq = q.sym ? q.t.bbox : null; return bp && bq ? bq.cx - bp.cx : 0; });
              w.seq.splice(i, 1, x.script, ...rest);
              i--; continue;
            }
            const ks = x.sup.concat(x.sub);
            if (ks.length && ks.every(isOpNode)) {
              const rest = [];
              ks.forEach(k => { if (k.seq) k.seq.forEach(e => rest.push(e)); else rest.push(k); });
              rest.forEach(e => { if (e.sym) e.t.inScript = false; });
              w.seq.splice(i, 1, x.script, ...rest);
              i--; continue;
            }
          }
        }
        w.seq.forEach(unwrap);
      } else if (w.frac) w.frac.forEach(unwrap);
      else if (w.root) { unwrap(w.root); unwrap(w.index); }
      else if (w.script) { unwrap(w.script); w.sup.forEach(unwrap); w.sub.forEach(unwrap); }
    })(w);
    // ترتيب أرقام العدد الواحد: الأرقام الهندية تُقرأ من اليسار إلى اليمين داخل العدد (opt.digits = 'ltr' افتراضياً)
    const gapOf = (a, b) => Math.max(b.bbox.x0 - a.bbox.x1, a.bbox.x0 - b.bbox.x1);
    if ((opt.digits || 'ltr') === 'ltr') (function fix(w) {
      if (!w) return;
      if (w.seq) {
        w.seq.forEach(fix);
        for (let i = 0; i < w.seq.length; i++) {
          const x = w.seq[i];
          if (x && x.script && x.script.sym && isDigit(tokens[x.script.ti].label) && !x.sup.length && x.sub.length === 1 && x.sub[0].sym && (DECSEP.includes(tokens[x.sub[0].ti].label) || (['د', 'ر', 'و', 'ز', 'ء', 'ل'].includes(tokens[x.sub[0].ti].label) && tokens[x.sub[0].ti].relH < 0.9)) && ((w.seq[i + 1] && w.seq[i + 1].sym && isDigit(tokens[w.seq[i + 1].ti].label)) || (w.seq[i - 1] && w.seq[i - 1].sym && isDigit(tokens[w.seq[i - 1].ti].label)))) {
            tokens[x.sub[0].ti].label = '٫'; w.seq.splice(i, 1, x.sub[0], x.script); i++;
          }
        }
        const isNum = k => { const x = w.seq[k]; if (!x || !x.sym) return false; const l = tokens[x.ti].label; if (isDigit(l)) return true; if (l !== '٫') return false; const d = j => w.seq[j] && w.seq[j].sym && isDigit(tokens[w.seq[j].ti].label); return d(k + 1) || d(k - 1); };
        /* الأسّ على عدد متعدد الخانات (١٠²) يخصّ العدد كله لا آخر خانة فيه */
        for (let m = 1; m < w.seq.length; m++) {
          const x = w.seq[m];
          if (!(x && x.script && x.script.sym && isDigit(tokens[x.script.ti].label) && x.sup.length && !x.sub.length)) continue;
          let k = m; while (k - 1 >= 0 && w.seq[k - 1] && w.seq[k - 1].sym && isDigit(tokens[w.seq[k - 1].ti].label) && gapOf(tokens[w.seq[k - 1].ti], tokens[(k === m ? x.script : w.seq[k]).ti]) <= NUMGAP * ref) k--;
          if (k === m) continue;
          const base = { seq: w.seq.slice(k, m).concat([x.script]) };
          fix(base);
          w.seq.splice(k, m - k + 1, { script: base, sup: x.sup, sub: x.sub });
          m = k;
        }
        let i = 0;
        while (i < w.seq.length) {
          if (isNum(i)) {
            let j = i + 1; while (j < w.seq.length && isNum(j) && gapOf(tokens[w.seq[j - 1].ti], tokens[w.seq[j].ti]) <= NUMGAP * ref) j++;
            if (j - i > 1) { const part = w.seq.slice(i, j).reverse(); for (let k = 0; k < part.length; k++) w.seq[i + k] = part[k]; }
            i = j;
          } else i++;
        }
      } else if (w.frac) w.frac.forEach(fix); else if (w.root) { fix(w.root); fix(w.index); } else if (w.script) { fix(w.script); w.sup.forEach(fix); w.sub.forEach(fix); }
    })(w);
    function flat(w) {
      if (!w) return '';
      if (w.seq) return w.seq.map(flat).join(' ');
      if (w.sym) return tokens[w.ti].label;
      if (w.frac) return '(' + flat(w.frac[0]) + ')/(' + flat(w.frac[1]) + ')';
      if (w.root) return '√' + (w.index ? '[' + flat(w.index) + ']' : '') + '(' + flat(w.root) + ')';
      if (w.script) return flat(w.script) + (w.sup.length ? '^{' + w.sup.map(flat).join(' ') + '}' : '') + (w.sub.length ? '_{' + w.sub.map(flat).join(' ') + '}' : '');
      return '';
    }
    // شجرة المحرر: صف {items}، حرف {t:'ch',v}، كسر/جذر/أس كما في index.html
    function toRow(w) {
      if (!w) return { items: [] };
      if (w.seq) { const items = []; w.seq.forEach(x => toItems(x, items)); return { items }; }
      const items = []; toItems(w, items); return { items };
    }
    function toItems(w, items) {
      if (!w) return;
      if (w.sym) items.push({ t: 'ch', v: tokens[w.ti].label });
      else if (w.frac) items.push({ t: 'frac', c: [toRow(w.frac[0]), toRow(w.frac[1])] });
      else if (w.root) items.push(w.index ? { t: 'root', c: [toRow(w.index), toRow(w.root)] } : { t: 'sqrt', c: [toRow(w.root)] });
      else if (w.script) { toItems(w.script, items); if (w.sup.length) items.push({ t: 'sup', c: [{ items: w.sup.reduce((a, k) => (toItems(k, a), a), []) }] }); if (w.sub.length) items.push({ t: 'sub', c: [{ items: w.sub.reduce((a, k) => (toItems(k, a), a), []) }] }); }
      else if (w.seq) w.seq.forEach(x => toItems(x, items));
    }
    const order = [];
    (function col(w) { if (!w) return; if (w.seq) w.seq.forEach(col); else if (w.sym) order.push(w.ti); else if (w.frac) w.frac.forEach(col); else if (w.root) { col(w.index); col(w.root); } else if (w.script) { col(w.script); w.sup.forEach(col); w.sub.forEach(col); } })(w);
    return { tokens, order, text: flat(w), tree: w, editor: toRow(w) };
  }
  const API = { loadModel, addSamples, setGrouper, recognize, classifyStrokes, adjust, makeGroupFn, pairFeat, _feat: feat, model: M };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HW = API;
})(typeof self !== 'undefined' ? self : this);
