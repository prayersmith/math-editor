/* وحدة الكتابة بالقلم — محرر المعادلات العربي (نسخة المراجعة التجريبية)
   تحمّل محرك التعرف عند أول فتح، وتُدخل المعادلة عند مؤشر المحرر عبر window.__hwApi.
   القراءة العادية على الجهاز ولا ترسل شيئاً. «قراءة أدق» وحدها ترسل صورة الصفحة إلى الخدمة (بعد موافقة المعلم)،
   والتصحيحات لا تُرسل إلا إن فعّل خيار المساهمة. */
(function () {
  'use strict';
  var BASE = (function () { var s = document.currentScript; return s && s.src ? s.src.replace(/[^\/]*$/, '') : 'hw/'; })();
  var VER = (function () { var s = document.currentScript; var m = s && s.src.match(/[?&]v=([\w]+)/); return m ? m[1] : 'x'; })();
  var OPS = ['+', '−', '-', '×', '÷', '=', '≠', '<', '>', '≤', '≥', '±', '≈', '∼', '·', '*', '/'];
  var DIGITS = '٠١٢٣٤٥٦٧٨٩٫';
  var eraseMode = false, panel, pad, ctx, out, st, alts, strokes = [], cur = null, res = null, lines = [], R = null, timer = null, ready = null, fixes = [], insertedOnce = false;
  try { fixes = JSON.parse(localStorage.getItem('hwfixes') || '[]'); } catch (e) { }
  var evs = []; try { evs = JSON.parse(localStorage.getItem('hwev') || '[]'); } catch (e) { }
  function ev(t, d) { try { var o = { ts: Date.now(), t: t }; if (d) for (var k in d) o[k] = d[k]; evs.push(o); evs = evs.slice(-300); localStorage.setItem('hwev', JSON.stringify(evs)); } catch (_) { } }

  function load(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.charset = 'utf-8'; s.src = src; s.onload = ok; s.onerror = function () { no(new Error('تعذّر تحميل ' + src)); }; document.head.appendChild(s); }); }
  function boot() {
    if (ready) return ready;
    ready = load(BASE + 'engine.js?v=' + VER).then(function () { return load(BASE + 'hw-engine.js?v=' + VER); })
      .then(function () { return fetch(BASE + 'hw-model.bin?v=' + VER).then(function (r) { return r.arrayBuffer(); }); })
      .then(function (b) {
        var n = HW.loadModel(b);
        try { var ff = fixes.filter(function (f) { return f.strokes && f.strokes.length && ['′', '.', '٫', '،', '٠'].indexOf(f.to) < 0; }); if (ff.length) HW.addSamples(ff.map(function (f) { return f.strokes; }), ff.map(function (f) { return f.to; }), 1); } catch (e) { }
        return fetch(BASE + 'seed.json?v=' + VER).then(function (r) { return r.json(); }).then(function (sd) { try { HW.addSamples(sd.map(function (x) { return x.strokes; }), sd.map(function (x) { return x.label; }), 2); } catch (e) { } return n; }).catch(function () { return n; });
      });
    return ready;
  }
  /* محرك hw5 للوحة القلم: يُحمَّل (مع النموذج ~٧ م.ب) عند أول فتح للوحة فقط، دون أن يمسّ HW القديم الذي يستعمله التحويل التلقائي */
  var VOCAB5 = ["%", "(", ")", "+", ".", "/", ":", "<", "=", ">", "°", "±", "×", "÷", "Δ", "θ", "π", "،", "ء", "ؤ", "ئ", "ا", "ب", "ة", "ت", "ث", "ج", "ح", "خ", "د", "ذ", "ر", "ز", "س", "ش", "ص", "ض", "ط", "ظ", "ع", "غ", "ف", "ق", "ك", "ل", "م", "ن", "ه", "و", "ى", "ي", "٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩", "′", "→", "⇒", "⇔", "∈", "∉", "∑", "−", "√", "∞", "∠", "∥", "∩", "∪", "∫", "∴", "∵", "≠", "≤", "≥", "⊂", "⊥"];
  var R5 = null, ready5 = null, recSeq = 0;
  function boot5() {
    if (ready5) return ready5;
    var B = BASE + 'v5/', q = '?v=' + VER + '6', keep = { HW: window.HW, SE: window.StructEngine }, core;
    ready5 = load(B + 'ort.min.js' + q).then(function () { return load(B + 'hw_core.js' + q); })
      .then(function () { return load(B + 'engine.js' + q); }).then(function () { return load(B + 'hw5-pr13.js' + q); })
      .then(function () {
        core = { HW: window.HW, SE: window.StructEngine }; window.HW = keep.HW; window.StructEngine = keep.SE;
        ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = B;
        return ort.InferenceSession.create(B + 'arabic_hw.onnx' + q, { executionProviders: ['wasm'] });
      })
      .then(function (s) { var m = HW5.make(core.HW, core.SE, ort, s, VOCAB5), last = Promise.resolve();
        R5 = { read: function (ls) { var r = last.then(function () { return m.read(ls); }); last = r.catch(function () { }); return r; } }; });   /* سطراً بعد سطر: خمس قراءات معاً كانت تجمّد الصفحة */
    ready5.catch(function () { ready5 = null; });
    return ready5;
  }
  /* تصحيح الميل: إن كُتب السطر مائلاً يُدار ليصبح أفقياً قبل التعرف (لا يغيّر الضربات على السبورة) — deskew a slanted line before reading */
  function deskew(ls) {
    try {
      var c = ls.map(function (q) { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; q.forEach(function (p) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, h: y1 - y0, w: x1 - x0 }; });
      if (c.length < 3) return ls;
      var hs = c.map(function (o) { return Math.max(o.h, o.w); }).sort(function (a, b) { return a - b; }), mh = hs[hs.length >> 1] || 1;
      var sl = [];
      for (var i = 0; i < c.length; i++) for (var j = i + 1; j < c.length; j++) { var dx = c[j].x - c[i].x; if (Math.abs(dx) > Math.max(mh * 0.7, 6)) sl.push((c[j].y - c[i].y) / dx); }
      if (sl.length < 2) return ls;
      sl.sort(function (a, b) { return a - b; });
      var ang = Math.atan(sl[sl.length >> 1]);
      if (Math.abs(ang) < 0.06 || Math.abs(ang) > 0.7) return ls;                       /* أقل من ~3.5° أو أكثر من ~40°: اتركه */
      var cx = 0, cy = 0; c.forEach(function (o) { cx += o.x; cy += o.y; }); cx /= c.length; cy /= c.length;
      var co = Math.cos(-ang), si = Math.sin(-ang);
      var rot = function (p) { var x = p[0] - cx, y = p[1] - cy; var r = [cx + x * co - y * si, cy + x * si + y * co]; for (var k = 2; k < p.length; k++) r.push(p[k]); return r; };
      var out = ls.map(function (q) { return q.map(rot); });
      var ys = out.map(function (q) { var a = 1e9, b = -1e9; q.forEach(function (p) { if (p[1] < a) a = p[1]; if (p[1] > b) b = p[1]; }); return (a + b) / 2; });
      if (Math.max.apply(null, ys) - Math.min.apply(null, ys) > 2.4 * mh) return ls;      /* يبدو أكثر من سطر: لا تدوير */
      ev('deskew', { deg: Math.round(ang * 180 / Math.PI) }); out.ang = ang;
      return out;
    } catch (_) { return ls; }
  }
  /* زاوية السطر أيًا كان اتجاه الكتابة: الزاوية التي يصير فيها كل سطر أنحف ما يمكن، وترتيب الضربات يميّز الاتجاه من عكسه — line angle at any slant; prior: the angle of the lines before it */
  function turn(ls, t) { if (!t) return ls; var c = Math.cos(-t), n = Math.sin(-t); return ls.map(function (q) { return q.map(function (p) { return [p[0] * c - p[1] * n, p[0] * n + p[1] * c]; }); }); }
  function tilt(ls, prior) {
    prior = prior || 0; if (ls.length < 3) return prior;
    var D = Math.PI / 180, thin = ls.map(function (q) { var k = Math.max(1, Math.floor(q.length / 12)); return q.filter(function (_, i) { return i % k === 0 || i === q.length - 1; }); });
    function cost(t) { var r = turn(thin, t), g = splitLines(r), sum = 0; g.forEach(function (m) { var b = bboxOf(m.map(function (i) { return r[i]; })); sum += m.length * (b.y1 - b.y0); }); return sum / ls.length * Math.sqrt(g.length); }
    var best = prior, c0 = cost(prior), c = c0, d, v;
    for (d = -90; d < 90; d += 5) { v = cost(d * D); if (v < c) { c = v; best = d * D; } }
    var mid = best; for (d = -4; d <= 4; d++) { v = cost(mid + d * D); if (v < c) { c = v; best = mid + d * D; } }
    if (c > (Math.abs(best - prior) < 40 * D ? 0.7 : 0.6) * c0) return prior;
    if (Math.abs(best) > 60 * D) {
      var r = turn(thin, best), g = splitLines(r).sort(function (a, b) { return b.length - a.length; })[0], x = g.map(function (i) { var b = bboxOf([r[i]]); return (b.x0 + b.x1) / 2; }), n = x.length, mx = x.reduce(function (a, b) { return a + b; }, 0) / n, s = 0;
      x.forEach(function (u, i) { s += (i - (n - 1) / 2) * (u - mx); });
      if (s > 0) best += best > 0 ? -Math.PI : Math.PI;
    }
    return best;
  }
  /* تُقرأ بزاوية ما قبلها، فإن لم يكن المحرك واثقًا جُرّبت الزاوية المقدَّرة ثم زوايا الدائرة، ويؤخذ أوثقها */
  function sure(r) { return r.tokens.length ? r.tokens.reduce(function (z, k) { return z + Math.log(Math.max(k.conf || 0, 0.01)); }, 0) / r.tokens.length : -9; }
  function read5(ls, prior) {
    prior = prior || 0; var best = null;
    function at(a) { var f = deskew(turn(ls, a)); return R5.read(f).then(function (r) { r.ang = a + (f.ang || 0); r.flat = f; r.sure = sure(r) - (Math.abs(a - prior) > 0.02 ? 0.08 : 0); if (!best || r.sure > best.sure) best = r; }); }
    function each(T) { return T.reduce(function (p, a) { return p.then(function () { return at(a); }); }, Promise.resolve()); }
    return at(prior).then(function () {
      if (best.sure > -0.1 || ls.length < 3) return; var t = tilt(ls, prior);
      return each(Math.abs(t - prior) > 0.02 ? [t].concat(Math.abs(t) > 1.05 ? [t > 0 ? t - Math.PI : t + Math.PI] : []) : []).then(function () { return best.sure > -0.25 ? null : each([-90, -60, -30, 30, 60, 90].map(function (d) { return prior + d * Math.PI / 180; })); });
    }).then(function () { return best; });
  }
  /* محوّل نتيجة hw5 (tokens/tree) إلى الشكل الذي تبني منه اللوحة العرض وعقد المحرر (كسر، أس، جذر، رموز) */
  function conv5(r) {
    var tokens = r.tokens.map(function (t) { var a = t.alts || []; return { label: t.ch, conf: t.conf, alts: a.map(function (x) { return x.ch; }), ranked: a.map(function (x) { return [x.ch, x.p]; }), strokes: t.strokes.slice(), relH: 0 }; });
    function tr(n) {
      if (!n) return null;
      if (n.t === 'seq') return { seq: n.items.map(tr) };
      if (n.t === 'sym') return { sym: 1, ti: n.i };
      if (n.t === 'frac') return { frac: [tr(n.num), tr(n.den)] };
      if (n.t === 'root') return { root: tr(n.body), index: tr(n.index) };
      if (n.t === 'sup') return { script: tr(n.base), sup: [tr(n.sup)], sub: [] };
      return null;
    }
    return { tokens: tokens, tree: tr(r.tree), text: r.text };
  }

  /* ===== القراءة الأدق: صورة الصفحة إلى خدمة القراءة، ثم نصها إلى شجرة اللوحة نفسها ===== */
  var SRV = window.__mathRead || 'https://read.arabmathlab.com', FNS = ['جا', 'جتا', 'ظا', 'ظتا', 'قا', 'قتا', 'لو', 'لط', 'نها'], INEQ = '<>≤≥';
  var LIKE = { 'ع': '٤', '٤': 'ع', 'س': 'ص', 'ص': 'س', '٢': '٣', '٣': '٢', '٦': '٧', '٧': '٦', '٥': '٠', '٠': '٥', '١': 'أ', 'أ': '١', '≥': '≤', '≤': '≥', '<': '>', '>': '<', '÷': '−', '−': '÷' };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (_) { } }
  function post(path, o) { return fetch(SRV + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }).then(function (r) { return r.json().catch(function () { return { e: 'busy' }; }); }); }
  /* نص القراءة -> {tokens, tree} */
  var angN = false; function numbered(ls) { angN = ls.some(function (x) { return /∠\s*[2-9٢-٩]/.test(x.t); }); }
  function parseRead(txt, asText) {
    var c = Array.from(String(txt).replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/([^هج]|^)\u0640+/g, '$1').replace(/\u0640+/g, 'ـ').replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; })
      .replace(/([٠-٩])\s*[,،.٫]\s*(?=[٠-٩])/g, '$1٫').replace(/,/g, '،').replace(/[-–—]/g, '−').replace(/<=|⩽/g, '≤').replace(/>=|⩾/g, '≥').replace(/\/\/|‖/g, '∥').replace(/\*/g, '×').replace(/[ٱا](?=$|[^ء-ي])/g, function (m, i, a) { return i && /[ء-ي]/.test(a[i - 1]) ? m : 'أ'; }).trim());
    if (/[<>]/.test(c[0]) && /^\s*[ء-ي]/.test(c.slice(1).join(''))) c[0] = '∠';
    /* بعد ∠ يُقرأ الألف واحدًا: «∠١» تصير «∠أ» بالأصفر إلا إن كانت زوايا الصفحة مرقّمة (∠٢…)، و«∠١ ب ج» ألف قطعًا */
    c = Array.from(c.join('').replace(/∠\s*((?:[ء-ي١]\s*)+)(?![٠-٩])/g, function (m, w) { return /[ء-ي]/.test(w) ? m.replace(/١/g, 'أ') : /^١\s*$/.test(w) && !angN ? m.replace('١', '\uE001') : m; }));
    var i = 0, toks = [], L = /[ء-ي]/, words = c.join('').match(/[ء-ي]{3,}/g) || [], isTxt = words.filter(function (w) { return FNS.indexOf(w) < 0; }).length > 1 || !!asText;
    function sp() { while (c[i] === ' ') i++; }
    function sym(l, k) { if (l === '\uE001') { toks.push({ label: 'أ', conf: 1, doubt: 1, alts: ['١'], ranked: [], strokes: [], relH: 0, kind: k }); return { sym: 1, ti: toks.length - 1 }; } toks.push({ label: l, conf: 1, alts: [], ranked: [], strokes: [], relH: 0, kind: k }); return { sym: 1, ti: toks.length - 1 }; }
    function wrap(a) { return a.length === 1 ? a[0] : { seq: a }; }
    function seq(end) { var a = []; while (i < c.length) { sp(); if (i >= c.length) break; if (end && c[i] === end) { i++; break; } var x = item(); if (x) a.push(x); } return a; }
    function num() { var a = []; while (i < c.length && DIGITS.indexOf(c[i]) >= 0) a.push(sym(c[i++])); return wrap(a); }
    function arg() { sp(); if (c[i] === '{') { i++; return wrap(seq('}')); } if (/[−+]/.test(c[i] || '')) { var s0 = sym(c[i++]); return { seq: [s0, atom()] }; } return atom(); }
    function atom() {
      sp(); var ch = c[i]; if (ch == null) return { seq: [] };
      if (ch === '{') { i++; return wrap(seq('}')); }
      if (DIGITS.indexOf(ch) >= 0) return num();
      if (ch === '√') { i++; sp(); var ix = null; if (c[i] === '[') { i++; ix = wrap(seq(']')); } return { root: arg(), index: ix }; }
      if (ch === '[' || ch === '|') { var m = mat(ch); if (m) return m; }
      if (ch === '|') { i++; return { abs: wrap(seq('|')) }; }
      if (L.test(ch) && c[i + 1] === 'ـ') { i += 2; return sym(ch + 'ـ'); }
      if (L.test(ch)) { var j = i; while (j < c.length && L.test(c[j])) j++; var w = c.slice(i, j).join('');
        if (!asText && FNS.indexOf(w) >= 0) { i = j; return sym(w, 'fn'); }
        if (isTxt && (w.length > 1 || asText && c.length < 3 || /[ء-ي] *$/.test(c.slice(0, i).join('')) || /^ *[ء-ي]{2}/.test(c.slice(j).join('')))) { i = j; return sym(w, 'txt'); } }
      i++; return sym(ch);
    }
    /* [أ&ب؛ج&د] مصفوفة، و|أ&ب؛ج&د| محدد */
    function mat(o) {
      var z = c.indexOf(o === '[' ? ']' : '|', i + 1); if (z < 0) return null;
      var body = c.slice(i + 1, z).join(''); if (body.indexOf('؛') < 0 && body.indexOf('&') < 0) return null;
      var rows = body.split('؛').map(function (r) { return r.split(r.indexOf('&') >= 0 ? '&' : /[،٫]/); }), k = Math.max.apply(null, rows.map(function (r) { return r.length; })), keep = c, at = z + 1;
      var out = rows.map(function (r) { while (r.length < k) r.push(''); return r.map(function (t) { c = Array.from(t.trim()); i = 0; return wrap(seq()); }); });
      c = keep; i = at; return { mat: out, o: o };
    }
    function scripts(b) { for (;;) { var k = c[i]; if (k !== '^' && k !== '_') return b; i++; var a = arg(); if (!b.script) b = { script: b, sup: [], sub: [] }; (k === '^' ? b.sup : b.sub).push(a); } }
    function item() {
      if (/[})\]]/.test(c[i]) && c[i] !== ')') { i++; return null; }
      var a = scripts(atom()), k = i; while (c[k] === ' ') k++;
      if (c[k] === '/') { i = k + 1; a = { frac: [a, arg()] }; }
      return a;
    }
    return { tree: { seq: seq() }, tokens: toks };
  }
  function flat(w, o) { if (!w) return o; if (w.sym) o.push(w.ti); else if (w.seq) w.seq.forEach(function (x) { flat(x, o); }); else if (w.frac) { flat(w.frac[0], o); flat(w.frac[1], o); } else if (w.root) { flat(w.index, o); flat(w.root, o); } else if (w.abs) flat(w.abs, o); else if (w.mat) w.mat.forEach(function (r) { r.forEach(function (x) { flat(x, o); }); }); else if (w.script) { flat(w.script, o); w.sup.concat(w.sub).forEach(function (x) { flat(x, o); }); } return o; }
  function same(a, b) { function n(x) { x = x.replace('ـ', ''); return x === 'ا' ? 'أ' : x === '،' || x === '.' || x === 'و' ? '٫' : x; } return n(a) === n(b); }
  /* محاذاة قراءة الخدمة مع قراءة المحرك: تعطي كل رمز خطوطه، واختلاف القراءتين يعني رمزاً يحتاج نظرة */
  function align(g, e) {
    var a = flat(g.tree, []), b = flat(e.tree, []), n = a.length, m = b.length, D = [], i, j;
    for (i = 0; i <= n; i++) { D[i] = []; for (j = 0; j <= m; j++) D[i][j] = !i ? j : !j ? i : Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (same(g.tokens[a[i - 1]].label, e.tokens[b[j - 1]].label) ? 0 : 1.2)); }
    for (i = n, j = m; i && j;) {
      var t = g.tokens[a[i - 1]], u = e.tokens[b[j - 1]], eq = same(t.label, u.label);
      if (D[i][j] === D[i - 1][j - 1] + (eq ? 0 : 1.2)) { t.strokes = u.strokes.slice(); t.relH = u.relH; t.ranked = u.ranked; if (!eq) { t.doubt = 1; t.alts = [u.label === 'ا' ? 'أ' : u.label].concat(t.alts || []); } i--; j--; }
      else if (D[i][j] === D[i - 1][j] + 1) i--; else j--;
    }
  }
  /* صفحة مرقّمة: خانة لكل سطر، عمودان، كالورقة التي قيست عليها الدقة */
  function sheet(ls) {
    var W = 550, H = 280, rows = Math.max(1, Math.ceil(ls.length / 2)), cv = document.createElement('canvas'), g; cv.width = ls.length > 1 ? 2 * W : W; cv.height = rows * H; g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    ls.forEach(function (L, k) {
      var X = (k % 2) * W, Y = (k >> 1) * H, b = [1e9, 1e9, -1e9, -1e9];
      g.strokeStyle = '#999'; g.lineWidth = 1; g.strokeRect(X + .5, Y + .5, W - 1, H - 1); g.fillStyle = '#f00'; g.font = 'bold 22px sans-serif'; g.textAlign = 'left'; g.direction = 'ltr'; g.fillText('#' + (k + 1), X + 6, Y + 24);
      (L.flat || L.strokes).forEach(function (s) { s.forEach(function (p) { b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; }); });
      var z = Math.min((W - 60) / (b[2] - b[0] || 1), (H - 70) / (b[3] - b[1] || 1), 2.5), ox = X + (W - (b[2] - b[0]) * z) / 2, oy = Y + 45;
      g.strokeStyle = '#000'; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round';
      (L.flat || L.strokes).forEach(function (s) { g.beginPath(); s.forEach(function (p, q) { var x = ox + (p[0] - b[0]) * z, y = oy + (p[1] - b[1]) * z; q ? g.lineTo(x, y) : g.moveTo(x, y); }); if (s.length === 1) g.lineTo(ox + (s[0][0] - b[0]) * z + .1, oy + (s[0][1] - b[1]) * z); g.stroke(); });
    });
    return cv.toDataURL('image/png').split(',')[1];
  }
  var SAY = { region: 'القراءة الأدق غير متاحة في بلدك. يقرأ محرك المحرر بدلها، فراجع القراءة.', limit: 'وصلت إلى حد اليوم من القراءة الأدق. يقرأ محرك المحرر بدلها حتى الغد، فراجع القراءة.', quota: 'انتهت حصة اليوم المشتركة. يقرأ محرك المحرر بدلها حتى الغد، فراجع القراءة.', busy: 'الخدمة مشغولة الآن. ما ظهر قراءة مبدئية من محرك المحرر، راجعها.', big: 'الصفحة كبيرة. اقرأها على دفعتين.' };
  /* كل معادلة تُرسل وحدها من زرها، وما يُضغط أثناء القراءة ينتظر دوره */
  var accNow = null, accAsk = null;
  function accTxt(L) { return L === accNow ? 'جارٍ القراءة… ' + Math.round((Date.now() - L.t0) / 1000) + ' ث' : L.wait ? 'في الدور' : 'قراءة أدق'; }
  function accBtn(L) { return L.src === 'g' ? '' : '<button class="acc1" title="يقرأ هذه المعادلة وحدها بنموذج أدق عبر الإنترنت"' + (L === accNow || L.wait ? ' disabled' : '') + '>' + accTxt(L) + '</button>'; }
  function accSay(t) { panel.querySelector('#hwpMsg').textContent = st.textContent = t; }
  function accurate(L) {
    if (!L || L === accNow || L.wait || L.src === 'g') return;
    if (lsGet('hwacc2') !== '1') { accAsk = L; panel.querySelector('#hwpAsk').style.display = 'block'; panel.querySelector('#hwpAsk').scrollIntoView({ block: 'nearest' }); return; }
    if (navigator.onLine === false) { accSay('القراءة الأدق تحتاج إلى إنترنت.'); return; }
    L.wait = true; accNext();
  }
  function accNext() {
    var L = !accNow && lines.filter(function (x) { return x.wait; })[0]; if (!L) { render(); return; }
    accNow = L; L.wait = false; L.t0 = Date.now(); render(); panel.querySelector('#hwpMsg').textContent = '';
    var tick = setInterval(function () { var q = out.querySelector('.ln[data-l="' + lines.indexOf(L) + '"] .acc1'); if (q) q.textContent = accTxt(L); }, 1000); ev('acc', { n: 1 });
    function end(t, stop) { clearInterval(tick); accNow = null; if (stop) lines.forEach(function (x) { x.wait = false; }); accSay(t); accNext(); }
    post('/read', { w: writerId(), c: 1, n: 1, img: sheet([L]) }).then(function (r) {
      if (!r.lines) { end(SAY[r.e] || SAY.busy, true); return; }
      var g = parseRead(r.lines[0].t), d = 0;
      if (lines.indexOf(L) < 0 || !g.tokens.length) { end('تغيّرت الكتابة أثناء القراءة. اضغط «قراءة أدق» مرة أخرى.'); return; }
      align(g, L.res); L.rec = L.rec || recText(L.res); L.res = g; L.src = 'g'; alts.style.display = 'none'; g.tokens.forEach(function (t) { if (t.doubt) d++; });
      end('تمت القراءة الأدق للمعادلة ' + (lines.indexOf(L) + 1) + (d ? '، و' + d + ' رمز أصفر يحتاج نظرة' : '') + (r.left != null ? ' — بقي لك اليوم ' + r.left : ''));
    }).catch(function (e) { console.error(e); end('تعذّر الاتصال بخدمة القراءة. القراءة العادية تعمل.', true); });
  }
  function recText(r) { return r.tokens.map(function (t) { return t.from0 || t.label; }).join(' '); }
  /* العينات لتدريب محرك المحرر (بموافقة المعلم): حركة القلم مع النص النهائي كما بقي عنده، بصيغة صفحة الجمع وإلى قاعدتها نفسها.
     read: من قرأها (e محرك المحرر، g الخدمة)، fixed: عدد ما صححه المعلم بيده، edited: عُدّلت بلوحة المفاتيح فلا يطابق رسمُها نصَّها بالضرورة */
  function shareOn() { return lsGet('hwsamp') === '1'; }
  function share(L, eq) {
    if (!shareOn()) return; var q, st = (L.ink || L.strokes).map(function (o) { return { p: o.map(function (p, i) { return [p[0], p[1], o.tm ? o.tm[i] : i * 8]; }), dev: o.dev || 'unknown', syn: o.tm ? 0 : 1 }; });
    var m = mkSample(st, L.res.tokens.map(function (t) { return t.label; }).join(' '), L.text ? 'text' : 'expr'); if (!m) return;
    m.src = 'page'; m.at = L.ws || 'panel'; m.read = L.src === 'g' ? 'g' : 'e'; if (L.by) m.by = L.by; m.pred = L.rec || ''; m.fixed = L.res.tokens.filter(function (t) { return t.fixed; }).length;
    if (L.line) m.line = L.line; if (eq) m.eq = eq.slice(0, 8000); if (eq && eq !== L.sig) m.edited = 1;
    m.sym = (m.edited ? 'EDT:' : L.text ? 'TXT:' : 'EXP:') + m.text; q = upQ(); q.push(m); upSaveQ(q); upFlush();
  }

  function css() {
    if (document.getElementById('hwpCss')) return;
    var s = document.createElement('style'); s.id = 'hwpCss';
    s.textContent = 'body.hwq #dock{position:fixed!important;left:0!important;right:auto!important;bottom:auto!important;transform:translate(-6000px,0)!important;top:0!important;width:1000px!important;height:420px!important}#hwFix{position:fixed;z-index:9991;display:none;background:#0e6658;color:#fff;border:0;border-radius:18px;padding:7px 14px;font:inherit;font-size:14px;box-shadow:0 3px 12px rgba(0,0,0,.3);cursor:pointer}' + '#hwpPanel{position:fixed;left:0;right:0;bottom:0;z-index:9990;background:#fff;color:#1b2230;border-top:3px solid #0e6658;box-shadow:0 -6px 24px rgba(0,0,0,.18);direction:rtl;font-family:inherit;display:none;max-height:92vh;max-height:92dvh;padding-bottom:env(safe-area-inset-bottom);overflow:auto}#hwpPanel.big{top:0;max-height:none;height:100vh;height:100dvh}#hwpPanel.big #hwpPad{height:calc(100vh - 250px);height:calc(100dvh - 250px)}#hwpPanel.big #hwpOut{min-height:calc(100vh - 330px);min-height:calc(100dvh - 330px)}' +
      '#hwCap{position:fixed;z-index:9994;left:50%;top:70px;transform:translateX(-50%);box-sizing:border-box;width:min(430px,calc(100vw - 20px));background:#fff;color:#1b2230;border:1px solid #9bb;border-radius:14px;padding:14px 16px;direction:rtl;font:14.5px/1.8 Tajawal,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.28)}#hwCap b{font-size:17px}#hwCap p{margin:4px 0 8px}#hwCap small{color:#5b6474}#hwCap .cs{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 12px}#hwCap .ft{display:flex;gap:8px}#hwCap button,#hwCap input{font:inherit;height:40px;border:1px solid #9bb;border-radius:9px;background:#fff;color:#1b2230;padding:0 14px}#hwCap input{width:130px}#hwCap button{cursor:pointer}#hwCap .on{background:#dcefe9;border-color:#0e6658;font-weight:700}#hwCap .p{background:#0e6658;color:#fff;border-color:#0e6658;font-weight:700;flex:1}' +
      '#hwNow{position:fixed;z-index:60;left:50%;bottom:122px;transform:translateX(-50%);display:none;gap:6px;direction:rtl;background:#fff;border:1px solid #9bb;border-radius:14px;padding:6px;box-shadow:0 4px 18px rgba(0,0,0,.2);font:14px Tajawal,sans-serif}#hwNow button{font:inherit;border:1px solid #9bb;background:#fff;color:#1b2230;border-radius:9px;padding:0 14px;height:38px;cursor:pointer;white-space:nowrap}#hwNow button.p{background:#0e6658;color:#fff;border-color:#0e6658;font-weight:700}#hwNow button:disabled{opacity:.5;cursor:default}#hwNow .on{background:#dcefe9;border-color:#0e6658}#hwNow .off{background:#fff6dd;border-color:#d99a00}@media print{#hwNow{display:none!important}}' +
      '#hwpPanel .ph{display:flex;align-items:center;gap:10px;padding:8px 14px;background:#e8f3ef;font-weight:700}' +
      '#hwpPanel .ph small{font-weight:400;color:#5b6474;flex:1}' +
      '#hwpPanel button{font:inherit;font-size:14px;border:1px solid #9bb;background:#fff;border-radius:8px;padding:6px 14px;cursor:pointer;color:#1b2230}' +
      '#hwpPanel button.p{background:#0e6658;color:#fff;border-color:#0e6658;font-weight:700}' +
      '#hwpPanel button:disabled{opacity:.5;cursor:default}' +
      '#hwpPanel .body{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:10px;padding:10px 14px}' +
      '@media(max-width:800px){#hwpPanel .body{grid-template-columns:1fr}}' +
      '#hwpPad{width:100%;height:max(300px,44vh);border:2px dashed #aab;border-radius:10px;background:#fbfcfd;touch-action:none;display:block;cursor:crosshair}' +
      '#hwpOut{min-height:max(200px,36vh);font-size:32px;line-height:1.9;direction:rtl;text-align:right;overflow-x:auto;border:1px solid #d3d9e1;border-radius:10px;padding:6px 12px;background:#fff}' +
      '#hwpPanel .tok{display:inline-block;border-radius:6px;padding:0 1px;cursor:pointer;border-bottom:3px solid transparent}' +
      '#hwpPanel .tok.op{margin:0 .35em;padding:0 2px}' +
      '#hwpPanel .tok:hover{background:#e8f1f8;border-color:#0e6658}' +
      '#hwpPanel .mx{display:inline-table;vertical-align:middle;border:solid #1b2230;margin:0 4px}#hwpPanel .mx>span{display:table-row}#hwpPanel .mx>span>span{display:table-cell;padding:0 10px;text-align:center}' +
      '#hwpPanel .tok.doubt{background:#fff0b8;border-color:#d99a00}#hwpAsk{display:none;margin-top:8px;padding:10px 12px;border:1px solid #d99a00;border-radius:10px;background:#fffaf0;font-size:14px;line-height:1.7}#hwpPanel label.sh{display:flex;gap:6px;align-items:center;font-size:13px;margin-top:8px;cursor:pointer}' +
      '#hwpPanel .tok.fixed{background:#e6f4e6;border-color:#2a8a2a}' +
      '#hwpPanel .frac{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 4px}' +
      '#hwpPanel .frac>.n{border-bottom:2px solid #1b2230;padding:0 6px}#hwpPanel .frac>.d{padding:0 6px}' +
      '#hwpPanel .rad{display:inline-block;border-top:2px solid #1b2230;padding:0 4px;margin-right:2px}' +
      '#hwpPanel .ln{border-bottom:1px dashed #d3d9e1;padding:2px 0;font-size:28px;line-height:1.8}#hwpPanel .ln:last-child{border-bottom:0}#hwpPanel .acc1{float:left;font-size:13px;line-height:1.5;padding:4px 10px;margin:10px 6px 0 0}' +
      '#hwpPanel .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}' +
      '#hwpAlts{position:fixed;z-index:9999;background:#fff;border:1px solid #9bb;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.25);padding:8px;max-width:330px;direction:rtl;display:none}' +
      '#hwpAlts b{display:inline-block;min-width:36px;text-align:center;margin:2px;padding:3px 8px;border:2px solid #ccd;border-radius:8px;font-size:20px;cursor:pointer;font-weight:400}' +
      '#hwpAlts small{display:block;color:#5b6474;margin-top:4px;font-size:12px}' +
      '@media(max-width:700px){#hwpAlts{left:0!important;right:0!important;top:auto!important;bottom:0!important;max-width:none!important;border-radius:14px 14px 0 0;padding:12px 12px calc(12px + env(safe-area-inset-bottom));box-shadow:0 -6px 24px rgba(0,0,0,.3)}#hwpAlts b{min-width:44px;font-size:22px;padding:8px 10px}}' +
      '.mb-hwpen{background:#0e6658;color:#fff;border:0;border-radius:8px;padding:6px 12px;margin-inline-start:6px;cursor:pointer;font:700 14px inherit;font-family:inherit}';
    document.head.appendChild(s);
  }

  function build() {
    if (panel) return;
    css();
    panel = document.createElement('div'); panel.id = 'hwpPanel';
    panel.innerHTML = '<div class="ph"><span>✎ كتابة المعادلة بالقلم</span><small>اكتب المعادلة ثم توقف لحظة. انقر أي رمز لتصحيحه، ثم أدرجها في المحرر.</small><span id="hwpSt" style="font-size:12px;color:#5b6474">جارٍ تحميل النموذج…</span><button id="hwpBig">⛶ تكبير</button><button id="hwpX">✕ إغلاق</button></div>' +
      '<div class="body"><div><canvas id="hwpPad"></canvas><div class="row"><button id="hwpGo">تعرّف الآن</button><button id="hwpUndo">تراجع</button><button id="hwpEr" title="اضغط الزر ثم انقر الرمز الذي تريد حذفه (على الكتابة أو على نتيجة التعرف)">مسح رمز</button><button id="hwpClr">مسح</button><button id="hwpCp" title="ينسخ المعادلات الجديدة فقط منذ آخر نسخ">نسخ التفاصيل</button><button id="hwpCpAll" title="ينسخ السجل المحفوظ كاملاً">نسخ الكل</button></div></div>' +
      '<div><div id="hwpOut"></div><div class="row"><button class="p" id="hwpIns" disabled>إدراج في المحرر ⏎</button><span style="font-size:12px;color:#5b6474">نسخة تجريبية: تعرّفها مقيس على خط كاتب واحد، وتصحيحاتك تُحفظ في متصفحك فتتعلّم منها.</span></div><div id="hwpMsg" style="font-size:13px;margin-top:6px"></div><div id="hwpAsk"><div>«قراءة أدق» ترسل صورة ما كتبته إلى خدمة Google Gemini، أو إلى Claude من Anthropic عند انشغالها، لقراءته. وقد يطّلع عليها مراجعون لدى Google. لا تكتب أسماء طلاب أو بيانات خاصة. هذه الميزة للمعلمين (١٨ سنة فأكثر).</div><div class="row"><button class="p" id="hwpAskY">موافق، اقرأ</button><button id="hwpAskN">إلغاء</button></div></div><label class="sh"><input type="checkbox" id="hwpShare"><span>ساهم بخطي في تدريب محرك المحرر (تُحفظ حركة القلم والنص النهائي بلا اسمك)</span></label></div></div>';
    document.body.appendChild(panel);
    alts = document.createElement('div'); alts.id = 'hwpAlts'; document.body.appendChild(alts);
    pad = panel.querySelector('#hwpPad'); ctx = pad.getContext('2d'); out = panel.querySelector('#hwpOut'); st = panel.querySelector('#hwpSt');
    panel.querySelector('#hwpX').onclick = close;
    panel.querySelector('#hwpBig').onclick = function () { panel.classList.toggle('big'); this.textContent = panel.classList.contains('big') ? '⛶ تصغير' : '⛶ تكبير'; setTimeout(size, 50); document.body.style.paddingBottom = panel.classList.contains('big') ? '' : Math.round(panel.getBoundingClientRect().height + 8) + 'px'; };
    panel.querySelector('#hwpGo').onclick = recognize;
    panel.querySelector('#hwpClr').onclick = clear;
    panel.querySelector('#hwpUndo').onclick = function () { ev('undo', { n: strokes.length }); strokes.pop(); redraw(); if (strokes.length) recognize(); else { res = null; lines = []; render(); } };
    panel.querySelector('#hwpEr').onclick = function () { setErase(!eraseMode); };
    panel.querySelector('#hwpIns').onclick = insert;
    panel.querySelector('#hwpAskY').onclick = function () { lsSet('hwacc2', '1'); panel.querySelector('#hwpAsk').style.display = 'none'; accurate(accAsk); };
    panel.querySelector('#hwpAskN').onclick = function () { panel.querySelector('#hwpAsk').style.display = 'none'; };
    panel.querySelector('#hwpShare').checked = lsGet('hwsamp') === '1';
    panel.querySelector('#hwpShare').onchange = function () { lsSet('hwsamp', this.checked ? '1' : '0'); };
    panel.querySelector('#hwpCp').onclick = function () { copyLog(false); };
    panel.querySelector('#hwpCpAll').onclick = function () { copyLog(true); };
    pad.addEventListener('pointerdown', function (e) { if (e.button > 0) return; if (eraseMode) { e.preventDefault(); eraseAt(pos(e)); return; } pad.setPointerCapture(e.pointerId); clearTimeout(timer); cur = [pos(e)]; strokes.push(cur); e.preventDefault(); });
    pad.addEventListener('pointermove', function (e) { if (!cur) return; var ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (var i = 0; i < ev.length; i++) cur.push(pos(ev[i])); redraw(); });
    function up() { if (!cur) return; ev('stroke', { n: strokes.length }); cur = null; clearTimeout(timer); timer = setTimeout(recognize, 900); }
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    window.addEventListener('resize', size);
    out.addEventListener('click', onTok);
    alts.addEventListener('click', onAlt);
    alts.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'hwpIn') { e.preventDefault(); var b = alts.querySelector('b[data-ok]'); b && b.click(); } e.stopPropagation(); });
    document.addEventListener('pointerdown', function (e) { if (!alts.contains(e.target) && !(e.target.classList && e.target.classList.contains('tok'))) alts.style.display = 'none'; });
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (eraseMode) setErase(false); else close(); } e.stopPropagation(); });
  }
  function pos(e) { var r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function size() { if (!pad) return; var r = pad.getBoundingClientRect(), d = window.devicePixelRatio || 1; pad.width = r.width * d; pad.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); redraw(); }
  function redraw() { var r = pad.getBoundingClientRect(); ctx.clearRect(0, 0, r.width, r.height); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#14213d'; strokes.forEach(function (s) { ctx.beginPath(); s.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); if (s.length === 1) ctx.lineTo(s[0][0] + .1, s[0][1]); ctx.stroke(); }); }
  function setErase(on) {
    eraseMode = on; var b = panel.querySelector('#hwpEr'); b.style.background = on ? '#c0392b' : ''; b.style.color = on ? '#fff' : ''; b.textContent = on ? 'مسح رمز ✓ (انقر الرمز)' : 'مسح رمز';
    pad.style.cursor = on ? 'crosshair' : ''; alts.style.display = 'none';
  }
  function removeStrokes(ids) {
    ev('erase', { strokes: ids.length, label: arguments[1] || '' }); clearTimeout(timer); var set = {}; ids.forEach(function (k) { set[k] = 1; });
    strokes = strokes.filter(function (_, k) { return !set[k]; });
    redraw();
    if (strokes.length) recognize(); else { res = null; lines = []; render(); st.textContent = 'فارغ'; }
  }
  function eraseAt(pt) {
    var lab = '';
    var best = -1, bd = 1e9;
    strokes.forEach(function (s, k) { s.forEach(function (p, j) { var a = p; for (var m = 0; m <= 1; m++) { var q = m ? (s[j + 1] || p) : p, mx = m ? (a[0] + q[0]) / 2 : p[0], my = m ? (a[1] + q[1]) / 2 : p[1], d = Math.hypot(mx - pt[0], my - pt[1]); if (d < bd) { bd = d; best = k; } } }); });
    if (best < 0 || bd > 24) return;
    var ids = [best];
    lines.forEach(function (L) { var gi = L.ids.indexOf(best); if (gi < 0 || !L.res) return; L.res.tokens.forEach(function (t) { if (t.strokes.indexOf(gi) >= 0) { ids = t.strokes.map(function (k) { return L.ids[k]; }); lab = t.label; } }); });
    removeStrokes(ids, lab);
  }
  function clear() { ev('clear', { n: strokes.length }); strokes = []; res = null; lines = []; clearTimeout(timer); redraw(); render(); }

  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function tokHTML(ti) { var t = R.tokens[ti]; return '<span class="tok' + (OPS.indexOf(t.label) >= 0 ? ' op' : '') + (t.fixed ? ' fixed' : t.doubt || t.conf < 0.6 ? ' doubt' : '') + '" data-i="' + ti + '">' + esc(t.label) + '</span>'; }
  function isD(x) { return x && x.sym && DIGITS.indexOf(R.tokens[x.ti].label) >= 0; }
  function node(w) {
    if (!w) return '';
    if (w.seq) { var o = [], i = 0; while (i < w.seq.length) { if (isD(w.seq[i])) { var j = i; while (j < w.seq.length && isD(w.seq[j])) j++; var g = w.seq.slice(i, j).map(node).join(''); o.push(j - i > 1 ? '<span style="direction:ltr;unicode-bidi:isolate;display:inline-block">' + g + '</span>' : g); i = j; } else { o.push(node(w.seq[i])); i++; } } return o.join(''); }
    if (w.sym) return tokHTML(w.ti);
    if (w.frac) return '<span class="frac"><span class="n">' + node(w.frac[0]) + '</span><span class="d">' + node(w.frac[1]) + '</span></span>';
    if (w.mat) return '<span class="mx" style="border-width:0 2px">' + w.mat.map(function (r) { return '<span>' + r.map(function (x) { return '<span>' + node(x) + '</span>'; }).join('') + '</span>'; }).join('') + '</span>';
    if (w.abs) return '|' + node(w.abs) + '|';
    if (w.root) return (w.index ? '<sup>' + node(w.index) + '</sup>' : '') + '√<span class="rad">' + node(w.root) + '</span>';
    if (w.script) return node(w.script) + (w.sup.length ? '<sup>' + w.sup.map(node).join('') + '</sup>' : '') + (w.sub.length ? '<sub>' + w.sub.map(node).join('') + '</sub>' : '');
    return '';
  }
  function splitLines(all) {
    var info = all.map(function (s, i) { var y0 = 1e9, y1 = -1e9; s.forEach(function (p) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); return { i: i, y0: y0, y1: y1, h: y1 - y0 }; });
    var mx = Math.max.apply(null, info.map(function (o) { return o.h; }).concat([1])), big = info.filter(function (o) { return o.h >= 0.4 * mx; }).map(function (o) { return o.h; }).sort(function (a, b) { return a - b; }), ref = big.length ? big[big.length >> 1] : mx;
    info.sort(function (a, b) { return a.y0 - b.y0; });
    var groups = [];
    info.forEach(function (o) {
      var g = groups[groups.length - 1];
      if (g && o.y0 <= g.y1 + 0.3 * ref) { g.m.push(o.i); g.y1 = Math.max(g.y1, o.y1); return; }
      groups.push({ m: [o.i], y1: o.y1 });
    });
    /* أس أو حد مرتفع/منخفض انفصل عن معادلته: مجموعة صغيرة قريبة، فوق المعادلة أو تحتها وضمن عرضها، تعود إليها */
    var box = function (g) { return bboxOf(g.m.map(function (i) { return all[i]; })); };
    var owns = function (g, t) { var a = box(g), b = box(t); return Math.max(a.y0 - b.y1, b.y0 - a.y1) <= 0.8 * ref && a.y1 - a.y0 <= 0.65 * (b.y1 - b.y0) && g.m.length <= t.m.length / 2 && a.x0 >= b.x0 - ref && a.x1 <= b.x1 + ref; };
    /* بسط ينتهي بخط الكسر والمقام تحته مباشرة: معادلة واحدة */
    var bar = function (u, d) { var b = box(u), c = box(d); return c.y0 - b.y1 <= 0.8 * ref && u.m.length > 1 && u.m.some(function (i) { var s = bboxOf([all[i]]), w = s.x1 - s.x0; return s.y1 >= b.y1 - 1 && w >= 2 * ref && s.y1 - s.y0 <= 0.2 * w && Math.min(s.x1, c.x1) - Math.max(s.x0, c.x0) > 0; }); };
    for (var j = 0; j < groups.length - 1; j++) if (bar(groups[j], groups[j + 1])) { groups[j].m = groups[j].m.concat(groups[j + 1].m); groups.splice(j + 1, 1); j--; }
    for (var k = 0; k < groups.length; k++) {
      var up = groups[k - 1], dn = groups[k + 1], me = groups[k], toUp = up && owns(me, up), toDn = dn && owns(me, dn);
      if (toUp && toDn) { if (box(me).y0 - box(up).y1 < box(dn).y0 - box(me).y1) toDn = false; else toUp = false; }
      if (!toUp && !toDn) continue;
      var to = toUp ? up : dn; to.m = to.m.concat(me.m); groups.splice(k, 1); k = Math.max(-1, k - 2);
    }
    return groups.map(function (g) { return g.m.sort(function (a, b) { return a - b; }); });
  }
    function render() {
    if (!lines.length) { out.innerHTML = ''; panel.querySelector('#hwpIns').disabled = true; return; }
    out.innerHTML = lines.map(function (L, li) { R = L.res; return '<div class="ln" data-l="' + li + '">' + accBtn(L) + node(R.tree) + '</div>'; }).join('');
    panel.querySelector('#hwpIns').disabled = false;
    panel.querySelector('#hwpIns').textContent = lines.length > 1 ? 'إدراج ' + lines.length + ' معادلات في المحرر ⏎' : 'إدراج في المحرر ⏎';
  }
  function recognize() {
    clearTimeout(timer);
    if (!strokes.length) return;
    var my = ++recSeq, t0 = performance.now();
    boot5().then(function () {
      var old = lines.slice();
      return Promise.all(splitLines(strokes).map(function (ids) { var refs = ids.map(function (k) { return strokes[k]; }), was = old.filter(function (L) { return L.refs && L.refs.length === refs.length && L.refs.every(function (q, z) { return q === refs[z]; }); })[0]; if (was) { was.ids = ids; return was; } var ls = ids.map(function (k) { return strokes[k].map(function (p) { return [p[0], p[1]]; }); }); return read5(ls).then(function (r) { return { strokes: ls, ids: ids, refs: refs, res: conv5(r), flat: r.flat }; }); }));
    }).then(function (ls) {
      if (my !== recSeq) return;
      lines = ls; res = lines.length ? lines[0].res : null;
      st.textContent = lines.length + ' سطر — زمن التعرف ' + Math.round(performance.now() - t0) + ' ملّي ثانية'; render();
    }).catch(function (e) { if (my === recSeq) { st.textContent = 'خطأ: ' + (e.message || e); console.error(e); } });
  }
  function onTok(e) {
    var ab = e.target.closest('.acc1'); if (ab) { accurate(lines[+ab.closest('.ln').dataset.l]); return; }
    var el = e.target.closest('.tok'); if (!el || !lines.length) return;
    if (eraseMode) { var l0 = +el.closest('.ln').dataset.l, L0 = lines[l0], t0 = L0.res.tokens[+el.dataset.i]; if (!t0.strokes.length) { st.textContent = 'انقر الرمز على لوحة الكتابة لمسحه.'; return; } removeStrokes(t0.strokes.map(function (k) { return L0.ids[k]; }), t0.label); return; }
    showAlts(lines[+el.closest('.ln').dataset.l], +el.dataset.i, el.getBoundingClientRect(), render);
  }
  function showAlts(L, i, r, done) {
    var t = L.res.tokens[i], seen = {}, list = [];
    [t.label].concat((t.alts || []).slice(0, t.doubt ? 1 : 0), LIKE[t.label] || [], t.alts || [], t.ranked.map(function (r) { return r[0]; })).forEach(function (l) { if (l && !seen[l]) { seen[l] = 1; list.push(l); } });
    alts.innerHTML = list.slice(0, 12).map(function (l, k) { return '<b data-l="' + esc(l) + '" style="' + (k < 3 ? 'border-color:#0e6658' : '') + '">' + esc(l) + '</b>'; }).join('') +
      '<div style="margin-top:6px;display:flex;gap:6px;align-items:center"><input id="hwpIn" placeholder="' + T('أو اكتب الرمز (مثل ع أو نق)', 'Or type the symbol') + '" style="flex:1;font-size:18px;padding:4px 8px;border:1px solid #aab;border-radius:8px"><b data-ok="1" style="padding:4px 12px">✓</b></div><small>' + T('الإطار الأخضر = أقرب ٣ بدائل', 'Green = the 3 closest') + '</small>';
    alts.style.display = 'block';
    alts.style.top = Math.max(6, Math.min(window.innerHeight - 190, r.top - 170)) + 'px'; alts.style.left = Math.max(6, Math.min(window.innerWidth - 340, r.left - 60)) + 'px';
    alts._at = { L: L, i: i, done: done };
  }
  function onAlt(e) {
    var b = e.target.closest('b'); if (!b) return;
    var L = alts._at.L, i = alts._at.i, t = L.res.tokens[i], to = b.dataset.ok ? (document.getElementById('hwpIn').value || '').trim() : b.dataset.l;
    if (!to) return;
    if (to !== t.label) {
      var pts = t.strokes.map(function (k) { return L.strokes[k].map(function (p) { return [+p[0].toFixed(1), +p[1].toFixed(1)]; }); });
      ev('fix', { from: t.from0 || t.label, to: to });
      if (pts.length) fixes.push({ from: t.label, to: to, strokes: pts, ts: Date.now(), src: 'editor' }); if (fixes.length > 300) fixes = fixes.slice(-300);
      try { localStorage.setItem('hwfixes', JSON.stringify(fixes)); } catch (_) { }
      try { if (t.relH >= 0.3) HW.addSamples([t.strokes.map(function (k) { return L.strokes[k].map(function (p) { return [p[0], p[1]]; }); })], [to], 1); } catch (_) { }
      t.from0 = t.from0 || t.label; t.label = to; t.fixed = true;
    } else t.fixed = true;
    alts.style.display = 'none'; alts._at.done();
  }

  /* ---- من شجرة التعرف إلى عقد المحرر ---- */
  function toNodes(w, A, items) {
    if (!w) return;
    if (w.sym && R.tokens[w.ti].kind === 'fn') { items.push(R.tokens[w.ti].label === 'نها' ? A.F.lim('نها') : A.F.fn(R.tokens[w.ti].label)); return; }
    if (w.sym && R.tokens[w.ti].kind === 'txt') { var pv = items[items.length - 1]; if (pv && pv.k !== 'sp') items.push(A.ch(' ', 'sp')); Array.from(R.tokens[w.ti].label).forEach(function (c) { items.push(A.ch(c, 'txt')); }); items.push(A.ch(' ', 'sp')); return; }
    if (w.mat) { var mx = A.F.mat(w.mat.length, w.mat[0].length), mp = A.F.par(w.o, true); w.mat.forEach(function (r, y) { r.forEach(function (x, z) { mx.c[y * r.length + z].items = rowItems(x, A); }); }); mp.c[0].items = [mx]; items.push(mp); return; }
    if (w.abs) { var ab = A.F.par('|', true); ab.c[0].items = rowItems(w.abs, A); items.push(ab); return; }
    if (w.sym && R.tokens[w.ti].mk) { var n0 = items.length, tk = R.tokens[w.ti], m0 = tk.mk; tk.mk = null; toNodes(w, A, items); tk.mk = m0; items.slice(n0).forEach(function (n) { n.fm = { h: m0 }; }); return; }
    if (w.sym) { var lb = R.tokens[w.ti].label; if (/^.ـ$/.test(lb)) items.push(A.ch(lb)); else Array.from(lb).forEach(function (c) { items.push(A.ch(c)); }); }
    else if (w.frac) { var f = A.F.frac(); f.c[0].items = rowItems(w.frac[0], A); f.c[1].items = rowItems(w.frac[1], A); items.push(f); }
    else if (w.root) {
      if (w.index) { var r = A.F.root(); r.c[0].items = rowItems(w.index, A); r.c[1].items = rowItems(w.root, A); items.push(r); }
      else { var q = A.F.sqrt(); q.c[0].items = rowItems(w.root, A); items.push(q); }
    }
    else if (w.script && w.script.sym && /^(∫|∑|نها)$/.test(R.tokens[w.script.ti].label) && w.sup.length + w.sub.length) {
      var bl = R.tokens[w.script.ti].label, bg = bl === 'نها' ? A.F.lim(bl) : A.F.big(bl);
      if (w.sub[0]) bg.c[0].items = rowItems(w.sub[0], A); if (w.sup[0] && bg.c[1]) bg.c[1].items = rowItems(w.sup[0], A); items.push(bg);
    }
    else if (w.script) {
      toNodes(w.script, A, items);
      if (w.sup.length) { var s = A.F.sup(); s.c[0].items = w.sup.reduce(function (a, k) { toNodes(k, A, a); return a; }, []); items.push(s); }
      if (w.sub.length) { var b = A.F.sub(); b.c[0].items = w.sub.reduce(function (a, k) { toNodes(k, A, a); return a; }, []); items.push(b); }
    }
    else if (w.seq) w.seq.forEach(function (x) { toNodes(x, A, items); });
  }
  function rowItems(w, A) { var a = []; toNodes(w, A, a); return a; }

  function snap() { return strokes.map(function (s) { return s.map(function (p) { return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]; }).filter(function (_, i) { return i % 2 === 0; }); }); }
  function pushLog(ev) {
    try { var L = JSON.parse(localStorage.getItem('hwlog') || '[]'); L.push(ev); localStorage.setItem('hwlog', JSON.stringify(L.slice(-40))); } catch (e) { }
  }
  function hsh(o) { var t = JSON.stringify(o.s), h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return h + ':' + t.length; }
  function copyLog(all) {
    var txt = localStorage.getItem('hwlog') || '[]', ta = document.getElementById('hwpTa');
    try {
      var Lg = JSON.parse(txt);
      (lines || []).forEach(function (L) {
        if (!L.res || !L.res.tokens) return;
        var Rr = L.res;
        Lg.push({ ts: Date.now(), pending: true, s: L.strokes.map(function (q) { return q.map(function (p) { return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]; }); }), rec: Rr.tokens.map(function (t) { return t.from0 || t.label; }).join(' '), fin: Rr.tokens.map(function (t) { return t.label; }).join(' '), fixes: Rr.tokens.filter(function (t) { return t.fixed; }).length });
      });
      var sent = []; try { sent = JSON.parse(localStorage.getItem('hwsent') || '[]'); } catch (_) { }
      if (!all) Lg = Lg.filter(function (o) { return sent.indexOf(hsh(o)) < 0; });
      var lastEv = +(localStorage.getItem('hwevsent') || 0), newEv = evs.filter(function (e) { return all || e.ts > lastEv; });
      if (newEv.length) { Lg.push({ ts: Date.now(), type: 'events', ev: newEv }); if (!all) { try { localStorage.setItem('hwevsent', String(newEv[newEv.length - 1].ts)); } catch (_) { } } }
      txt = JSON.stringify(Lg);
      if (!all) { try { localStorage.setItem('hwsent', JSON.stringify(sent.concat(Lg.map(hsh)).slice(-300))); } catch (_) { } }
    } catch (e) { }
    if (!ta) { ta = document.createElement('textarea'); ta.id = 'hwpTa'; ta.style.cssText = 'width:100%;height:70px;direction:ltr;font-size:11px;margin-top:6px'; panel.querySelector('.body > div').appendChild(ta); }
    ta.value = txt; ta.select();
    try { navigator.clipboard.writeText(txt); } catch (e) { try { document.execCommand('copy'); } catch (_) { } }
    var n = JSON.parse(txt).filter(function (o) { return o.type !== 'events'; }).length; st.textContent = n ? 'نُسخ ' + (all ? 'السجل كاملاً' : 'الجديد فقط') + ' (' + n + '). الصقه في المحادثة.' : 'لا جديد منذ آخر نسخ.';
  }
  function isBoard() { return !!document.getElementById('btnEq') && !!document.getElementById('dockFrame') && !/[?&]board=/.test(location.search); }
  function insert() {
    var A = window.__hwApi, onBoard = isBoard();
    if (onBoard) { try { var dfw = document.getElementById('dockFrame').contentWindow; A = dfw && dfw.__hwApi; } catch (_) { A = null; }
      if (!A && typeof window.setDock === 'function') { try { window.setDock(true); } catch (_) { } st.textContent = 'جارٍ تجهيز محرر السبورة…'; var tries = 0, iv = setInterval(function () { tries++; try { var w2 = document.getElementById('dockFrame').contentWindow; if (w2 && w2.__hwApi) { clearInterval(iv); insert(); } } catch (_) { } if (tries > 40) { clearInterval(iv); st.textContent = 'تعذّر تجهيز محرر السبورة. افتحه بزر «معادلة» ثم أعد الإدراج.'; } }, 250); return; } }
    if (!lines.length || !A) { st.textContent = 'المحرر غير جاهز لاستقبال المعادلة'; return; }
    try {
      var rows = [];
      lines.forEach(function (L) {
        R = L.res; var items = rowItems(R.tree, A); if (!items.length) return; rows.push({ items: items }); share(L);
        pushLog({ ts: Date.now(), s: L.strokes.map(function (q) { return q.map(function (p) { return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]; }); }), rec: R.tokens.map(function (t) { return t.from0 || t.label; }).join(' '), fin: R.tokens.map(function (t) { return t.label; }).join(' '), fixes: R.tokens.filter(function (t) { return t.fixed; }).length });
      });
      if (!rows.length) return;
      if (insertedOnce) rows.unshift({ items: [] }); /* من الإدراج الثاني: ابدأ سطراً جديداً بدل الالتصاق بالمعادلة السابقة */
      if (onBoard) { if (typeof window.setDock === 'function') { try { window.setDock(true); } catch (_) { } }
        A.ins(rows); insertedOnce = false; setTimeout(function () { try { window.dockInsert(); } catch (e) { console.error(e); } }, 150);
        st.textContent = 'أُدرجت ' + rows.length + ' معادلة على السبورة. اكتب التالية أو أغلق.'; clear(); return; }
      A.ins(rows); insertedOnce = true;
      st.textContent = 'أُدرجت ' + rows.length + ' معادلة عند المؤشر. اكتب التالية أو أغلق.';
      clear();
    } catch (e) { st.textContent = 'تعذّر الإدراج: ' + e.message; console.error(e); }
  }

  function open() {
    build(); panel.style.display = 'block';
    if (!isBoard()) document.body.style.paddingBottom = Math.round(panel.getBoundingClientRect().height + 8) + 'px';
    size(); if (!R5) st.textContent = 'جارٍ تحميل نموذج التعرف (مرة واحدة)…';
    boot5().then(function () { st.textContent = 'جاهز — اكتب المعادلة'; if (strokes.length) recognize(); }).catch(function (e) { st.textContent = String(e.message || e); });
  }
  function close() { if (panel) { panel.style.display = 'none'; alts.style.display = 'none'; document.body.style.paddingBottom = ''; } }
  window.PenInput = { _tilt: tilt, _turn: turn, _read: read5, _read0: function (l) { return R5.read(deskew(l)); }, _boot: boot5, _parse: function (t) { var g = parseRead(t); R = g; return node(g.tree).replace(/<[^>]+>/g, ''); }, open: open, close: close, _dbg: function () { return { strokes: strokes, res: res }; }, _set: function (s) { build(); strokes = s; redraw(); } };


  /* ===== السبورة: تحويل تلقائي للكتابة بالقلم إلى معادلة ===== */
  function say(m) { try { window.toast && window.toast(m); } catch (_) { } }
  var auto = window.__hwAuto = { held: {}, skip: {}, heldSig: null, on: false, ids: {}, iv: null, down: false, last: 0, busy: false, sig: '' };
  function dockApi() { try { var w = document.getElementById('dockFrame').contentWindow; return (w && w.__hwApi) || null; } catch (_) { return null; } }
  function ensureDock(cb) {
    var A = dockApi(); if (A) { cb(A); return; }
    try { window.setDock(true); } catch (_) { }
    var n = 0, iv = setInterval(function () { var a = dockApi(); n++; if (a) { clearInterval(iv); setTimeout(function () { cb(a); }, 400); } else if (n > 120) { clearInterval(iv); cb(null); } }, 250);
  }
  var hid = null;
  function hidWin() { try { var w = hid && hid.contentWindow; return (w && w.__hwApi && w.document.getElementById('canvas')) ? w : null; } catch (_) { return null; } }
  function ensureHidden(cb) {
    if (!hid) {
      hid = document.createElement('iframe'); hid.id = 'hwHid'; hid.setAttribute('aria-hidden', 'true'); hid.tabIndex = -1;
      hid.style.cssText = 'position:fixed;left:-6000px;top:0;width:1000px;height:420px;border:0;pointer-events:none';
      hid.onload = function () { try { var w = hid.contentWindow; window.prepEditor(w.document, true); refocus(); setTimeout(refocus, 400); setTimeout(function () { try { window.shareEditorFonts(w.document); } catch (_) { } refocus(); }, 1500); } catch (e) { console.error(e); } };
      hid.src = (typeof EDITOR_URL !== 'undefined' ? EDITOR_URL : '../index.html') + '?board=hwq' + Date.now().toString(36);
      document.body.appendChild(hid);
    }
    var n = 0, iv = setInterval(function () { var w = hidWin(); n++; if (w) { clearInterval(iv); setTimeout(function () { cb(w); }, 300); } else if (n > 160) { clearInterval(iv); cb(null); } }, 250);
  }
  function refocus() { try { hid && hid.blur(); document.getElementById('stage').focus(); } catch (_) { } }
  function clearHidden(w) { try { var old = w.confirm; w.confirm = function () { return true; }; w.document.getElementById('btnClear').click(); w.confirm = old; } catch (_) { } }
  function autoBtn() { return document.getElementById('mbHwPen'); }
  function autoUI() { var b = autoBtn(); if (b) { b.style.background = auto.on ? '#0e6658' : ''; b.style.color = auto.on ? '#fff' : ''; b.title = auto.on ? 'التحويل التلقائي يعمل: اكتب بالقلم على السبورة (اضغط لإيقافه، وShift+نقر يفتح لوحة التصحيح)' : 'اكتب المعادلة بالقلم مباشرة على السبورة فتتحول تلقائياً'; } }
  function autoToggle() {
    if (auto.on) { auto.on = false; clearInterval(auto.iv); autoUI(); nowUI(); if (iset) iset.hidden = true; window.toast && window.toast('أُوقف التحويل التلقائي'); return; }
    auto.on = true; auto.sig = ''; auto.last = Date.now();
    try { doc.pages.forEach(function (pg) { pg.objs.forEach(function (o) { auto.ids[o.id] = 1; }); }); } catch (_) { }
    try { window.setTool('pen'); } catch (_) { }
    autoUI(); nowUI(); if (lsGet('hwacc2') == null || lsGet('hwsamp') == null) { setBuild(); inkSetOpen(nowBar); } window.toast && window.toast('جارٍ تجهيز التعرف على الخط…');
    boot5().then(function () { ensureHidden(function () { }); window.toast && window.toast(inkFar() ? 'جاهز: اكتب كل أسطرك ثم اضغط «حوّل الآن»' : 'جاهز: اكتب المعادلة بالقلم وتوقف ثانية فتتحول'); }).catch(function (e) { window.toast && window.toast(String(e.message || e)); });
    clearInterval(auto.iv); auto.iv = setInterval(autoTick, 250);
  }
  window.addEventListener('pointerdown', function (e) { if (auto.on && e.target && e.target.closest && e.target.closest('#stage')) auto.down = true; }, true);
  function upd() { auto.down = false; auto.last = Date.now(); }
  window.addEventListener('pointerup', upd, true); window.addEventListener('pointercancel', upd, true);
  function pendOf(pg) { return pg.objs.filter(function (o) { return o.type === 'stroke' && !auto.skip[o.id] && (!auto.ids[o.id] || auto.held[o.id]) && o.pts && o.pts.length > 1; }); }
  function fixChip(pg) {
    var c = document.getElementById('hwFix');
    if (!c) { css(); c = document.createElement('button'); c.id = 'hwFix'; c.type = 'button'; c.textContent = '✎ صحّح بخط اليد'; c.onclick = function () { var o = c._o; c.style.display = 'none'; if (o) restoreSrc(o); }; document.body.appendChild(c); }
    var o = null; try { if (auto.on && !auto.busy && sel && sel.size === 1) { var id = Array.from(sel)[0]; o = pg.objs.filter(function (x) { return x.id === id; })[0]; } } catch (_) { }
    if (o && o.hwSrc) { var pt = window.toClient(o.x + o.w / 2, o.y); c._o = o; c.style.left = Math.max(8, pt.x - 60) + 'px'; c.style.top = Math.max(60, pt.y - 44) + 'px'; c.style.display = 'block'; } else c.style.display = 'none';
  }
  function restoreSrc(o) {
    var pg = page(), i = pg.objs.indexOf(o); if (i < 0) return;
    pg.objs.splice(i, 1);
    o.hwSrc.forEach(function (so) { pg.objs.push(so); delete auto.ids[so.id]; auto.held[so.id] = 1; });
    try { sel.clear(); } catch (_) { }
    window.commit(); window.render(); auto.heldSig = pendOf(pg).map(function (x) { return x.id; }).join(','); auto.sig = auto.heldSig;
    say(inkFar() ? 'امسح الرمز الخطأ بالممحاة واكتب الصحيح، ثم اضغط «حوّل الآن»' : 'امسح الرمز الخطأ بالممحاة واكتب الصحيح، وسيُحوَّل من جديد');
  }
  /* شريط صغير أسفل السبورة أثناء «بخط اليد»: «حوّل الآن» وحال القراءة الأدق */
  var nowBar = null;
  function nowUI(pg) {
    if (!isBoard()) return;
    if (!nowBar) {
      if (!auto.on) return; css(); nowBar = document.createElement('div'); nowBar.id = 'hwNow'; nowBar.setAttribute('role', 'toolbar');
      nowBar.innerHTML = '<button type="button" data-k="now" class="p">حوّل الآن</button><button type="button" data-k="acc"></button>'; document.body.appendChild(nowBar);
      nowBar.addEventListener('click', function (e) { var k = (e.target.closest('button') || { dataset: {} }).dataset.k; if (k === 'now') nowGo(); else if (k === 'acc') { setBuild(); if (iset.hidden) inkSetOpen(nowBar); else iset.hidden = true; } });
    }
    nowBar.style.display = auto.on ? 'flex' : 'none'; if (!auto.on) return;
    var b = nowBar.firstChild, a = nowBar.lastChild, n = 0, t = lsGet('hwacc2') !== '1' ? 'قراءة أدق: مغلقة' : ink.off ? 'قراءة أدق: توقفت' : 'قراءة أدق ✓'; try { n = pendOf(pg || page()).length; } catch (_) { }
    b.disabled = auto.busy || !n; b.textContent = auto.busy ? 'جارٍ القراءة…' : 'حوّل الآن'; b.style.display = inkFar() || auto.busy ? '' : 'none'; if (a.textContent !== t) { a.textContent = t; a.className = t === 'قراءة أدق ✓' ? 'on' : 'off'; }
  }
  function nowGo() { var pg = page(), q = pendOf(pg); if (auto.busy || !q.length) return; boot5().then(function () { autoConvert(pg, q); nowUI(); }); }
  /* قراءة الخدمة لأسطر السبورة: حتى ٢٠ في الطلب. ما لم تُجب عنه يبقى بقراءة محركنا المبدئية، والكلام يبقى بخط صاحبه */
  function farRead(its) {
    var P = [], k = Math.ceil(its.length / Math.ceil(its.length / BATCH)), msg = ''; its.forEach(function (it) { it.word = isText(it.ls, it.res); });
    function some(q) {
      var late; return Promise.race([post('/read', { w: writerId(), c: 1, n: q.length, img: sheet(q.map(function (it) { return { strokes: it.ls, flat: it.flat }; })) }), new Promise(function (ok) { late = setTimeout(function () { ok({ e: 'busy' }); }, 45000); })]).then(function (r) {
        clearTimeout(late); if (!r.lines) { if (r.e !== 'busy') ink.off = r.e; msg = SAY[r.e] || SAY.busy; return; }
        numbered(r.lines); r.lines.forEach(function (x) { var it = q[x.n - 1]; if (!it || it.src) return; var g = parseRead(x.t, it.word); if (!g.tokens.length) return; it.rec = recText(it.res); align(g, it.res); it.res = g; it.src = 'g'; it.line = x.t; it.by = r.model; });
      }).catch(function (e) { console.error(e); clearTimeout(late); msg = 'تعذّر الاتصال بخدمة القراءة. ما ظهر قراءة مبدئية من محرك المحرر، راجعها.'; });
    }
    for (var i = 0; i < its.length; i += k) P.push(some(its.slice(i, i + k)));
    return Promise.all(P).then(function () { if (msg) setTimeout(function () { say(msg); }, 1200); });
  }
  function autoTick() {
    if (!auto.on || !R5) return;
    var pg; try { pg = page(); } catch (_) { return; }
    fixChip(pg); nowUI(pg);
    if (auto.busy || inkFar()) return;   /* مع القراءة الأدق لا يتحول شيء أثناء الكتابة: كل الأسطر معًا بزر «حوّل الآن» */
    var pend = pendOf(pg);
    var sig = pend.map(function (o) { return o.id; }).join(',');
    if (sig !== auto.sig) { auto.sig = sig; auto.last = Date.now(); }
    if (!pend.length || auto.down || Date.now() - auto.last < 1000) return;
    if (auto.heldSig !== null && sig === auto.heldSig) return;
    auto.heldSig = null;
    autoConvert(pg, pend);
  }
  function autoConvert(pg, pend, force) {
    auto.busy = true; pend.forEach(function (o) { auto.ids[o.id] = 1; delete auto.held[o.id]; }); say('جارٍ التعرف على ' + pend.length + ' ضربة…');
    var raw = pend.map(function (o) { return o.pts.map(function (p) { return [p[0], p[1]]; }); }), realCommit = window.commit, n = 0, skipped = [];
    function fin() { window.commit = realCommit; if (n) { try { realCommit(); window.render(); window.toast && window.toast('حُوّلت إلى معادلة. Ctrl+Z يعيد خطك اليدوي'); } catch (_) { } } auto.busy = false; auto.sig = ''; document.body.classList.remove('hwq'); if (skipped.length) skipNotice(skipped); }
    auto.dbg = [];
    var items;
    try {
      /* في وضع المدرسة: يُقسم السطر عند الفراغات الكبيرة ويُترك النص العربي المتصل بخط المعلم دون تحويل (التصنيف هندسي وغير مقاس الدقة) */
      var gate = !force && !inkFar() && !!(window.__hwCap && window.__hwCap.on), segs = [], K = bestLines(raw, auto.ang), strokes = K.q;   /* الأسطر بزاوية الكتابة أيًا كانت، كما في المحرر */
      K.g.forEach(function (ids) { (gate ? splitWide(strokes.map(function (q) { return q; }), ids) : [ids]).forEach(function (g) { segs.push(g); }); });
      if (gate) segs = segs.filter(function (g) { if (kindOf(g.map(function (k) { return strokes[k]; })) !== 'text') return true; g.forEach(function (k) { auto.skip[pend[k].id] = 1; skipped.push(pend[k].id); }); return false; });
      if (!segs.length) { fin(); return; }
      var reads = Promise.all(segs.map(function (ids) { var ls = ids.map(function (k) { return raw[k]; }); return read5(ls, K.t).then(function (r) { if (ls.length > 3) auto.ang = r.ang; return { ids: ids, ls: ls, flat: r.flat, res: conv5(r) }; }); }));
    }
    catch (e) { console.error(e); say('خطأ في التعرف: ' + (e.message || e)); auto.busy = false; document.body.classList.remove('hwq'); return; }
    reads.then(function (its) { its = its.filter(function (it) { return it.res.tokens.length; }); return inkFar() && its.length ? farRead(its).then(function () { return its; }) : its; }).then(function (its) { items = its.filter(function (it) { if (it.src || (it.word == null ? force || !isText(it.ls, it.res) : !it.word)) return true; it.ids.forEach(function (k) { auto.skip[pend[k].id] = 1; skipped.push(pend[k].id); }); return false; }); place(); }, function (e) { console.error(e); say('خطأ في التعرف: ' + (e.message || e)); auto.busy = false; document.body.classList.remove('hwq'); });
    function where(it) { return doc.pages.filter(function (p) { return it.ids.every(function (k) { return p.objs.some(function (o) { return o.id === pend[k].id; }); }); })[0]; }
    function place() {
    document.body.classList.add('hwq');
    window.commit = function () { };
    var q = 0;
    (function next() {
      if (q >= items.length) return fin();
      var it = items[q], P = where(it); if (!P) { q++; return next(); }              /* مُسح خطه أو تراجع عنه أثناء القراءة */
      if (P !== page()) { window.commit = realCommit; if (!auto.on) return fin(); setTimeout(next, 600); return; }   /* في صفحة أخرى الآن: تنتظر العودة إليها */
      window.commit = function () { }; q++; pg = P; it.ids.forEach(function (k) { pend[k] = pg.objs.filter(function (o) { return o.id === pend[k].id; })[0]; });
      ensureHidden(function (w) {
        if (!w) { auto.dbg.push('nodock'); say('تعذّر تجهيز محرك التنسيق، أعد المحاولة'); return next(); }
        var A = w.__hwApi; R = it.res; var row;
        try { row = rowItems(R.tree, A); } catch (e) { console.error(e); say('خطأ في بناء المعادلة: ' + (e.message || e)); return next(); }
        if (!row.length) { say('لم أتعرف على معادلة في هذا الخط'); return next(); }
        try { if (!window.eqEmpty(w.document)) clearHidden(w); } catch (_) { }
        var before = pg.objs.length;
        setTimeout(function () {
          try { A.ins([{ items: row }]); } catch (e3) { console.error(e3); auto.dbg.push('ins-err:' + e3.message); say('تعذّر بناء المعادلة: ' + e3.message); return next(); }
          setTimeout(function () {
            var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
            it.ids.forEach(function (k) { pend[k].pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); });
            try { var h = window.harvestEq(w.document); if (!h || h.empty) { say('لم تُبنَ المعادلة'); clearHidden(w); return next(); } window.placeEq(h, null, { x: x1, y: y0 }); } catch (e2) { console.error(e2); say('تعذّر وضع المعادلة على السبورة'); clearHidden(w); return next(); }
            clearHidden(w); refocus();
            var eq = pg.objs.length > before ? pg.objs[pg.objs.length - 1] : null; auto.dbg.push('eq:' + (eq && eq.type));
            if (eq && eq.type === 'eq') {
              eq.x = (x0 + x1) / 2 - eq.w / 2; eq.y = (y0 + y1) / 2 - eq.h / 2;
              eq.hwSrc = it.ids.map(function (k) { return JSON.parse(JSON.stringify(pend[k])); });
              var rm = {}; it.ids.forEach(function (k) { rm[pend[k].id] = 1; });
              pg.objs = pg.objs.filter(function (o) { return !rm[o.id]; });
              try { sel.clear(); } catch (_) { }
              n++; upCandidate(eq, it.ids.map(function (k) { return pend[k]; }), R, it);
              try { pushLog({ ts: Date.now(), auto: 1, s: it.ls.map(function (q2) { return q2.map(function (p) { return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]; }); }), rec: R.tokens.map(function (t) { return t.from0 || t.label; }).join(' '), fin: R.tokens.map(function (t) { return t.label; }).join(' '), fixes: 0 }); } catch (_) { }
            }
            next();
          }, 400);
        }, 150);
      });
    })();
    }
  }


  /* ===== وضع المدرسة: التقاط صامت للكتابة الحرة على السبورة (تجربة) ===== */
  var cap = window.__hwCap = { on: false, seen: {}, obj: {}, done: {}, iv: null, busy: false };
  var CAP_IDLE = 12000, CAP_MAX = 500;
  function capStore() { try { return JSON.parse(localStorage.getItem('hwcap') || '[]'); } catch (_) { return []; } }
  function capSave(a) { a = a.slice(-CAP_MAX); try { localStorage.setItem('hwcap', JSON.stringify(a)); return true; } catch (_) { try { localStorage.setItem('hwcap', JSON.stringify(a.slice(-Math.floor(CAP_MAX / 2)))); } catch (e) { } return false; } }
  function capBtn() { return document.getElementById('mbHwSchool'); }
  function capUI() { var b = capBtn(); if (!b) return; b.style.background = cap.on ? '#7a4b00' : ''; b.style.color = cap.on ? '#fff' : ''; b.title = cap.on ? 'وضع المدرسة يعمل: كتابتك تُحفظ بصمت لتدريب قارئ الخط (اضغط لتغيير المعلم أو الإيقاف)' : 'وضع المدرسة: يحفظ كتابتك أثناء الشرح بصمت لتدريب قارئ الخط'; b.lastChild && (b.lastChild.textContent = 'وضع المدرسة' + (cap.on && capCode() ? ' · ' + capCode() : '')); }
  /* وضع المدرسة (٢٥ ديسمبر): موافقة واحدة ورمز معلم، ثم التقاط صامت لكل الصفحات يُرسل أولًا بأول. لا يُطلب من المعلم تصحيح شيء */
  function capCodes() { try { return JSON.parse(lsGet('hwtchs') || '[]'); } catch (_) { return []; } }
  function capCode(v) { if (v === undefined) return lsGet('hwtch') || ''; lsSet('hwtch', v); lsSet('hwtchat', String(Date.now())); if (v) lsSet('hwtchs', JSON.stringify([v].concat(capCodes().filter(function (c) { return c !== v; })).slice(0, 8))); capUI(); }
  function esc2(t) { return String(t).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function capPanel(ask) {
    var d = document.getElementById('hwCap'); if (d) { d.remove(); if (!ask) return; } css();
    var first = lsGet('hwcap2') !== '1'; d = document.createElement('div'); d.id = 'hwCap'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'وضع المدرسة');
    d.innerHTML = '<b>وضع المدرسة</b>' + (first ? '<p>اشرح واكتب كعادتك، ولا يتغير شيء على السبورة. تُحفظ حركة القلم فقط وتُرسل إلى خادم المشروع لتدريب قارئ الخط، وقد يقرؤها Claude من Anthropic لمعرفة نصها. لا يُسجَّل صوت ولا صورة للسبورة. لا تكتب أسماء طلاب وهو يعمل، ويمكنك إيقافه متى شئت.</p>' : '<p id="hwCapN"></p>') +
      '<label>من يكتب الآن؟ <small>رمز قصير، وليس الاسم الكامل</small></label><div class="cs">' + capCodes().map(function (c) { return '<button type="button" data-c="' + esc2(c) + '"' + (c === capCode() ? ' class="on"' : '') + '>' + esc2(c) + '</button>'; }).join('') + '<input id="hwCapC" maxlength="12" placeholder="مثل: م١" autocomplete="off"></div>' +
      '<div class="ft"><button type="button" class="p" data-k="ok">' + (first ? 'أوافق، ابدأ' : cap.on ? 'تم' : 'ابدأ') + '</button>' + (cap.on ? '<button type="button" data-k="off">إيقاف وضع المدرسة</button>' : '<button type="button" data-k="no">لا</button>') + '</div>';
    document.body.appendChild(d); if (!first) capStat();
    function go(c) { if (c !== undefined) capCode(c); lsSet('hwcap2', '1'); lsSet('hwupok', '1'); d.remove(); if (!cap.on) capStart(false); else say('يكتب الآن: ' + (capCode() || 'بلا رمز')); }
    d.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.c) { capSweep(true); go(b.dataset.c); return; }
      var v = d.querySelector('#hwCapC').value.replace(/[<>"\u0000-\u001f]/g, '').trim(); if (b.dataset.k === 'ok') { if (v) capSweep(true); go(v || undefined); } else { d.remove(); if (b.dataset.k === 'off') capStop(); } });
    d.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') d.querySelector('[data-k=ok]').click(); if (e.key === 'Escape') d.remove(); });
  }
  function capStat() { rq.count().then(function (n) { var q = document.getElementById('hwCapN'), t = capDay(); if (q) q.textContent = 'أُرسل اليوم من هذا الجهاز: ' + t.toLocaleString('ar-EG') + ' مقطعًا. بانتظار الإرسال: ' + n.toLocaleString('ar-EG') + (n && navigator.onLine === false ? ' (لا إنترنت، ولن تضيع)' : '') + '.'; }); }
  function capDay(add) { var k = new Date().toISOString().slice(0, 10), o = {}; try { o = JSON.parse(lsGet('hwcapday') || '{}'); } catch (_) { } if (o.d !== k) o = { d: k, n: 0 }; if (add) { o.n += add; lsSet('hwcapday', JSON.stringify(o)); } return o.n; }
  function capStart(quiet) {
    cap.on = true; lsSet('hwschool', '1');
    try { doc.pages.forEach(function (pg) { pg.objs.forEach(function (o) { cap.done[o.id] = 1; }); }); } catch (_) { }
    capUI(); if (!quiet) say('وضع المدرسة يعمل: اكتب واشرح كعادتك'); clearInterval(cap.iv); cap.iv = setInterval(function () { capSweep(false); }, 2000); rawFlush();
    if (quiet && Date.now() - (+lsGet('hwtchat') || 0) > 3 * 3600000 && capCodes().length) capPanel(true);   /* بداية حصة جديدة على جهاز مشترك */
  }
  function capStop() { capSweep(true); cap.on = false; clearInterval(cap.iv); try { localStorage.removeItem('hwschool'); } catch (_) { } capUI(); say('أُوقف وضع المدرسة'); }
  function capToggle() { capPanel(); }
  function bboxOf(ls) { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; ls.forEach(function (s) { s.forEach(function (p) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }); }); return { x0: x0, y0: y0, x1: x1, y1: y1 }; }
  function splitWide(ls, ids) {
    /* يقسم السطر أفقياً عند الفراغات الكبيرة (أكثر من ٢٫٥ ضعف ارتفاع الرموز الكبيرة) */
    var it = ids.map(function (k) { var b = bboxOf([ls[k]]); return { k: k, x0: b.x0, x1: b.x1, h: b.y1 - b.y0 }; }).sort(function (a, b) { return a.x0 - b.x0; });
    var mxh = Math.max.apply(null, it.map(function (o) { return o.h; }).concat([8])), hs = it.map(function (o) { return o.h; }).filter(function (h) { return h >= 0.4 * mxh; }).sort(function (a, b) { return a - b; }), ref = Math.max(8, hs[hs.length >> 1] || mxh), out = [], cur = null, right = -1e9;
    it.forEach(function (o) { if (cur && o.x0 - right > 2.5 * ref) { out.push(cur); cur = null; } if (!cur) { cur = []; right = -1e9; } cur.push(o.k); right = Math.max(right, o.x1); });
    if (cur) out.push(cur);
    return out.map(function (g) { return g.sort(function (a, b) { return a - b; }); }); /* ترتيب الكتابة الزمني مهم للمحرك */
  }
  function kindOf(sl) {
    /* اقتراح بقواعد هندسية بسيطة: نص عربي متصل أم معادلة. لم تُقَس دقته بعد، والمراجعة اليدوية هي المرجع. */
    var n = sl.length; if (n < 3) return 'unsure';
    var b = bboxOf(sl), w = Math.max(1, b.x1 - b.x0), bbs = sl.map(function (s) { return bboxOf([s]); });
    var hs = bbs.map(function (o) { return o.y1 - o.y0; }).sort(function (x, y) { return x - y; }), mh = Math.max(8, hs[hs.length - 1]);
    var big = sl.filter(function (s, i) { return (bbs[i].y1 - bbs[i].y0) >= 0.3 * mh || (bbs[i].x1 - bbs[i].x0) >= 0.3 * mh; }), nb = Math.max(1, big.length);
    var cur = 0, dots = 0;
    sl.forEach(function (s, i) {
      var bw = bbs[i].x1 - bbs[i].x0, bh = bbs[i].y1 - bbs[i].y0, len = 0, k;
      for (k = 1; k < s.length; k++) len += Math.hypot(s[k][0] - s[k - 1][0], s[k][1] - s[k - 1][1]);
      var chord = Math.hypot(s[s.length - 1][0] - s[0][0], s[s.length - 1][1] - s[0][1]), straight = len > 0 ? chord / len : 1;
      if (bw >= 1.8 * mh * 0.5 && straight < 0.75 && s.length > 12) cur++; /* ضربة طويلة متعرجة = اتصال حرفي */
      if (bw < 0.25 * mh && bh < 0.25 * mh) dots++;
    });
    var dens = nb / (w / mh); /* عدد الضربات الكبيرة لكل ارتفاع رمز أفقياً */
    if (cur / nb >= 0.25 && dens < 1.8) return 'text';
    if (cur === 0 && dens >= 0.9) return 'eq';
    return 'unsure';
  }
  /* كل الصفحات: تُلتقط الكتابة بعد ١٢ ث من توقفها، أو عند ترك صفحتها أو إخفاء السبورة، أو كل ٣ دقائق في الكتابة المتصلة */
  function capSweep(all) {
    if (!cap.on) return; var now = Date.now(), live = {}, gone = {}, cur; try { cur = page(); } catch (_) { return; }
    doc.pages.forEach(function (pg, pi) {
      pg.objs.forEach(function (o) { live[o.id] = 1; });
      var pend = pg.objs.filter(function (o) { return o.type === 'stroke' && !o.hl && TR.byId[o.id] && !cap.done[o.id] && !(auto.ids[o.id] && !auto.skip[o.id]); }); if (!pend.length) return;   /* ما كُتب الآن فقط: لا ملف مفتوح ولا نسخة ولا بقايا ممحاة */
      pend.forEach(function (o) { if (!cap.seen[o.id]) cap.seen[o.id] = now; cap.obj[o.id] = [o, pi]; });
      var ts = pend.map(function (o) { return cap.seen[o.id]; }), idle = now - Math.max.apply(null, ts), age = now - Math.min.apply(null, ts);
      if (!(all || pg !== cur || idle >= CAP_IDLE || age > 180000 && idle >= 2500) || auto.down && !all) return;
      try { capTake(pend, pi, now); } catch (e) { console.error(e); } pend.forEach(function (o) { cap.done[o.id] = 1; delete cap.seen[o.id]; delete cap.obj[o.id]; });
    });
    /* مُسحت السبورة قبل الالتقاط: ما كُتب يُحفظ. خط أو اثنان يعني تراجعًا أو محو خطأ */
    for (var k in cap.obj) if (!live[k]) { var g = cap.obj[k]; delete cap.obj[k]; delete cap.seen[k]; if (!auto.ids[k]) (gone[g[1]] = gone[g[1]] || []).push(g[0]); }
    for (var q in gone) if (gone[q].length > 3) { try { capTake(gone[q], +q, now); } catch (e) { console.error(e); } gone[q].forEach(function (o) { cap.done[o.id] = 1; }); }
  }
  function capRaw(st, ts, ls, guess) {
    var m = mkSample(st, 'RAW', 'raw', ts); if (!m) return null;
    m.id = m.id.replace('-b', '-r') + (cap.n = (cap.n || 0) + 1).toString(36); m.sym = 'RAW'; delete m.text; m.cls = ls ? kindOf(ls) : 'eq'; m.tch = capCode(); if (guess) m.guess = guess.replace(/[<>]/g, '').slice(0, 200); return m;
  }
  function capTake(pend, pi, now) {
    var ls = pend.map(function (o) { return o.pts.map(function (p) { return [p[0], p[1]]; }); }), K = bestLines(ls, 0), out = [], ln = 0;
    K.g.forEach(function (ids) { ln++; splitWide(K.q, ids).forEach(function (seg, si) {
      var st = seg.map(function (k) { var t = TR.byId[pend[k].id]; return { p: t.p, dev: t.dev }; }), n = st.reduce(function (a, q) { return a + q.p.length; }, 0), step = Math.ceil(n / 9000);
      if (step > 1) st.forEach(function (q) { q.p = q.p.filter(function (_, i) { return i % step === 0 || i === q.p.length - 1; }); });
      for (var a = 0; a < seg.length; a += 290) { var m = capRaw(st.slice(a, a + 290), now, seg.map(function (k) { return ls[k]; })); if (m) { m.page = pi; m.ln = ln; m.sg = si + 1; out.push(m); } }
    }); });
    if (out.length) { rq.put(out).then(function () { rawFlush(); }); ev('capture', { n: out.length }); }
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) capSweep(true); });
  window.addEventListener('pagehide', function () { rq.sync = true; capSweep(true); if (cap.on) upMature(true); rq.sync = false; });
  window.addEventListener('load', function () { setTimeout(function () { if (localStorage.getItem('hwschool') === '1' && lsGet('hwcap2') === '1' && capBtn()) capStart(true); }, 1500); });

  /* زر في شريط القوائم (لا يظهر داخل السبورة) */
  function addBtn() {
    if (/[?&]board=/.test(location.search)) return;
    var eqb = document.getElementById('btnEq');
    if (eqb && document.getElementById('dockFrame') && !document.getElementById('mbHwPen')) {
      css(); var bb = document.createElement('button'); bb.type = 'button'; bb.id = 'mbHwPen'; bb.className = 'tb';
      bb.title = 'اكتب المعادلة بالقلم أو الإصبع فتتحول إلى معادلة قابلة للتعديل على السبورة';
      bb.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><path d="M4 20l4-1 11-11-3-3L5 16z"/></svg>بخط اليد';
      bb.onclick = function (e) { if (e.shiftKey) open(); else autoToggle(); }; eqb.after(bb);
      var sb = document.createElement('button'); sb.type = 'button'; sb.id = 'mbHwSchool'; sb.className = 'tb'; sb.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><path d="M12 3 1 9l11 6 9-4.9V17h2V9zM5 13.2v4L12 21l7-3.8v-4L12 17z"/></svg><span>وضع المدرسة</span>'; sb.onclick = capToggle; bb.after(sb); capUI(); return;
    }
  }

  /* ===================== الكتابة على الصفحة نفسها — ink straight on the page (25 Dec 2026) =====================
     طبقة شفافة فوق نافذة الكتابة أو ورقة العمل. السطر المنتهي يُحوَّل عند بدء التالي أو بزر «حوّل الآن»، والقراءة الأدق تعمل في الخلفية كل ٥ معادلات. */
  var BATCH = 20, ink = { on: false, mode: 'pen', live: [], recs: [], ang: 0, cur: null, busy: false, sent: 0, pen: false, marks: {}, nMark: 0, end: 0, texts: [], sel: null, cut: null }, icv, ictx, bar, isay, iset, idel, itok, itm, iiv;
  function IA() { return window.__ink; }
  function T(ar, en) { return IA() && IA().en() ? en : ar; }
  function surf() { return IA().surface(); }
  function org() { var e = surf().el, b = e.getBoundingClientRect(); return [b.left - e.scrollLeft, b.top - e.scrollTop]; }
  function inkSay(t) { if (!isay) return; isay.textContent = t || ''; clearTimeout(isay._t); if (t && !/…/.test(t)) isay._t = setTimeout(function () { isay.textContent = ''; }, 6000); }
  function inkCss() {
    if (document.getElementById('inkCss')) return; css();
    var s = document.createElement('style'); s.id = 'inkCss';
    s.textContent = '#inkCv{position:fixed;z-index:40;touch-action:none;cursor:crosshair}#inkBar,#inkTok{position:fixed;z-index:9991;direction:rtl;background:#fff;color:#1b2230;border:1px solid #9bb;border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.22);font:14px Tajawal,sans-serif}' +
      '#inkBar{display:flex;gap:4px;align-items:center;padding:0;width:max-content;max-width:100vw;box-sizing:border-box;border:0;background:none;box-shadow:none;white-space:nowrap}#inkBar.strip{background:#fff;border:1px solid #9bb;border-radius:0 0 12px 12px;padding:4px 8px;box-shadow:0 2px 8px rgba(0,0,0,.14)}' +
      '#inkBar button,#inkTok button,#inkSet button,#inkDel{font:inherit;font-size:13px;border:1px solid #9bb;background:#fff;color:#1b2230;border-radius:8px;padding:0 9px;height:30px;cursor:pointer}#inkBar button[aria-pressed=true]{background:#dcefe9;border-color:#0e6658;font-weight:700}#inkBar button.p,#inkSet button.p{background:#0e6658;color:#fff;border-color:#0e6658;font-weight:700}#inkBar button.off{background:#fff6dd;border-color:#d99a00}#inkBar.sm button i{display:none}#inkBar i{font-style:normal}@media (pointer:coarse){#inkBar.strip button{height:36px}}' +
      'html.inkon.inktight #btnBig,html.inkon.inktight #btnSave{display:none!important}' +
      '#inkSay{position:fixed;z-index:9990;left:50%;bottom:calc(34px + env(safe-area-inset-bottom));transform:translateX(-50%);max-width:calc(100vw - 24px);padding:5px 14px;border-radius:99px;background:rgba(27,34,48,.88);color:#fff;font:13px/1.6 Tajawal,sans-serif;text-align:center;pointer-events:none}#inkSay:empty{display:none}' +
      '#inkSet{position:fixed;z-index:9992;width:min(430px,calc(100vw - 16px));box-sizing:border-box;padding:10px 14px;background:#fff;color:#1b2230;border:1px solid #9bb;border-radius:12px;box-shadow:0 6px 22px rgba(0,0,0,.25);font:13.5px/1.7 Tajawal,sans-serif}#inkSet[hidden]{display:none}#inkSet label{display:flex;gap:7px;align-items:flex-start;cursor:pointer;margin:3px 0}#inkSet input{width:18px;height:18px;flex:none}' +
      '#inkDel{position:fixed;z-index:9992;background:#c0392b;color:#fff;border-color:#c0392b;font:700 14px Tajawal,sans-serif;height:34px;box-shadow:0 3px 12px rgba(0,0,0,.3)}#inkDel[hidden]{display:none}' +
      '#inkTok{padding:8px 12px;font-size:26px;line-height:1.8;max-width:calc(100vw - 16px);overflow:auto}#inkTok button{font-size:13px;min-height:0;display:block;margin-top:4px}@media print{#inkCv,#inkBar,#inkTok,#inkSay,#inkSet,#inkDel{display:none!important}}' +
      document.getElementById('hwpCss').textContent.match(/#hwpPanel \.(tok|frac|rad|mx)[^{]*\{[^}]*\}/g).join('').replace(/#hwpPanel/g, '#inkTok');
    document.head.appendChild(s);
  }
  function setBuild() {
    if (iset) return; inkCss(); iset = document.createElement('div'); iset.id = 'inkSet'; iset.hidden = true; document.body.appendChild(iset);
    iset.addEventListener('click', function (e) { if (e.target.closest('button')) { if (lsGet('hwacc2') == null) lsSet('hwacc2', '0'); if (lsGet('hwsamp') == null) lsSet('hwsamp', '0'); iset.hidden = true; } });
    iset.addEventListener('change', function (e) { if (e.target.id === 'inkAcc') { lsSet('hwacc2', e.target.checked ? '1' : '0'); if (e.target.checked) { ink.off = ''; if (ink.want) inkSend(true); } if (bar) inkBar(); nowUI(); } if (e.target.id === 'inkShare') lsSet('hwsamp', e.target.checked ? '1' : '0'); });
  }
  function inkBuild() {
    if (bar) return; build(); inkCss();
    icv = document.createElement('canvas'); icv.id = 'inkCv'; icv.setAttribute('aria-label', T('مساحة الكتابة بالقلم', 'Pen writing area')); ictx = icv.getContext('2d'); document.body.appendChild(icv);
    bar = document.createElement('div'); bar.id = 'inkBar'; bar.setAttribute('role', 'toolbar'); document.body.appendChild(bar);
    isay = document.createElement('div'); isay.id = 'inkSay'; isay.setAttribute('role', 'status'); document.body.appendChild(isay);
    setBuild();
    idel = document.createElement('button'); idel.id = 'inkDel'; idel.type = 'button'; idel.hidden = true; idel.onclick = inkCut; document.body.appendChild(idel);
    document.addEventListener('keydown', function (e) { if (ink.on && ink.sel && /^(Delete|Backspace)$/.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); inkCut(); } }, true);
    itok = document.createElement('div'); itok.id = 'inkTok'; itok.style.display = 'none'; document.body.appendChild(itok);
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var k = b.dataset.k; alts.style.display = itok.style.display = 'none';
      if (k === 'pen' || k === 'era' || k === 'fig' || k === 'las') inkMode(k); else if (k === 'undo') inkUndo(); else if (k === 'now') inkNow(); else if (k === 'end') inkEnd(); else if (k === 'acc') { if (iset.hidden) inkSetOpen(); else iset.hidden = true; }
    });
    icv.addEventListener('pointerdown', inkDown); icv.addEventListener('pointermove', inkMove); icv.addEventListener('pointerup', inkUp); icv.addEventListener('pointercancel', inkUp);
    icv.addEventListener('wheel', function (e) { e.preventDefault(); inkScroll(e.deltaX, e.deltaY); }, { passive: false });
    window.addEventListener('scroll', function () { if (ink.on) inkFit(); }, true); window.addEventListener('resize', function () { if (ink.on) inkFit(); });
    itok.addEventListener('click', function (e) {
      var L = itok._L, q = e.target.closest('.tok');
      if (q) showAlts(L, +q.dataset.i, q.getBoundingClientRect(), function () { inkSwap(L); inkList(L); });
      else if (e.target.closest('button')) { itok.style.display = 'none'; L.tried = false; inkSend(true, [L]); }
    });
  }
  function inkBar() {
    function b(k, t, c) { return '<button type="button" data-k="' + k + '"' + (c || '') + '>' + t.replace(/ (الآن|now)$/, '<i> $1</i>').replace(/^(قراءة |Better )/, '<i>$1</i>') + '</button>'; } function m(k) { return ' aria-pressed="' + (ink.mode === k) + '"'; }
    var on = lsGet('hwacc2') === '1', st0 = !on ? T('قراءة أدق: مغلقة', 'Better reading: off') : ink.off ? T('قراءة أدق: توقفت', 'Better reading: stopped') : T('قراءة أدق ✓', 'Better reading ✓');
    function b2(k, ic, t, tip) { return '<button type="button" data-k="' + k + '"' + m(k) + ' title="' + tip + '" aria-label="' + t + '">' + ic + '<i> ' + t + '</i></button>'; }
    bar.style.direction = T('rtl', 'ltr');
    bar.innerHTML = b2('pen', '✎', T('قلم', 'Pen'), T('اكتب على الصفحة', 'Write on the page')) + b2('era', '⌫', T('ممحاة', 'Eraser'), T('امسح خطًا بلمسه', 'Touch a stroke to erase it')) +
      b2('las', '<svg viewBox="0 0 24 24" width="15" height="15" style="vertical-align:-2px" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3.5 2.5"><path d="M12 4c5 0 9 2.5 9 6s-4 6-9 6-9-2.5-9-6 4-6 9-6zM7 15c-1 2 0 4 2 5"/></svg>', T('تحديد حر', 'Lasso'), T('ارسم حول الجزء ثم احذفه', 'Draw around a part, then delete it')) +
      b2('fig', '✏', T('رسم حر', 'Drawing'), T('ارسم شكلًا يبقى رسمًا، ويدخل في الصفحة وحده', 'A drawing that stays a drawing; it goes into the page by itself')) + '<button type="button" data-k="undo" title="' + T('تراجع القلم', 'Undo pen') + '" aria-label="' + T('تراجع القلم', 'Undo pen') + '">↶</button>' +
      (ink.mode === 'fig' ? '' : b('now', T('حوّل الآن', 'Convert now'), ' class="p"')) + b('acc', st0, on && !ink.off ? ' aria-pressed="true"' : ' class="off"') + b('end', T('إنهاء', 'Done')); inkDock();
  }
  function inkSetOpen(by) {
    iset.style.direction = T('rtl', 'ltr');
    iset.innerHTML = '<label><input type="checkbox" id="inkAcc"' + (lsGet('hwacc2') === '1' ? ' checked' : '') + '><span><b>' + T('فعّل القراءة الأدق', 'Turn better reading on') + '</b><br>' +
      T('بدونها يقرأ محرك المحرر وحده، وأخطاؤه أكثر، ولا يقرأ الكلام. معها تُرسل صورة ما تكتبه إلى خدمة Google Gemini، أو إلى Claude من Anthropic عند انشغالها أو تأخرها. وقد يطّلع عليها مراجعون لدى Google. لا تكتب أسماء طلاب أو بيانات خاصة. للمعلمين (١٨ سنة فأكثر).', 'Without it only the built-in reader works: more mistakes, and no words. With it a picture of what you write goes to Google Gemini, or to Claude (Anthropic) when it is busy or slow. Reviewers at Google may see it. Do not write student names or private data. For teachers (18+).') + '</span></label>' +
      '<label><input type="checkbox" id="inkShare"' + (lsGet('hwsamp') === '1' ? ' checked' : '') + '><span>' + '<b>' + T('ساهم بخطي في تدريب محرك المحرر', 'Help train the editor’s own reader') + '</b><br>' + T('تُحفظ حركة القلم والنص النهائي لما تحوّله في قاعدة عينات المشروع، بلا اسمك.', 'Pen strokes and the final text of what you convert are saved in the project’s sample store, without your name.') + '</span></label><button type="button" class="p">' + T('تم', 'OK') + '</button>';
    iset.hidden = false; var r = (by || bar).getBoundingClientRect(); iset.style.left = Math.max(8, Math.min(innerWidth - iset.offsetWidth - 8, r.left)) + 'px'; if (by) { iset.style.top = 'auto'; iset.style.bottom = Math.round(innerHeight - r.top + 8) + 'px'; } else iset.style.top = Math.min(innerHeight - iset.offsetHeight - 8, r.bottom + 6) + 'px';
  }
  /* مكان الشريط: في الفراغ بين «حذف» و«تراجع» إن وسعه (بأسمائه، ثم بأيقوناته، ثم بإخفاء زرين مؤقتًا)، وإلا شريط رفيع أعلى مساحة الكتابة */
  function inkDock() {
    if (!bar || !ink.on) return; var u = document.getElementById('btnUndo'), d = document.getElementById('btnDelSel'), H = document.documentElement, k = surf().k, r, q, fit = 0;
    function gap() { r = u.getBoundingClientRect(); q = d.getBoundingClientRect(); return Math.abs(r.top - q.top) < 6 && r.top >= 0 && r.bottom < innerHeight && r.width && q.width ? q.left - r.right - 12 : 0; }
    bar.classList.remove('strip', 'sm'); H.classList.remove('inktight'); bar.style.top = bar.style.left = '0px';
    if (u && d && (k === 'ed' || k === 'nw') && H.getAttribute('data-dev') !== 'phone') {
      var g = gap(), w = bar.offsetWidth; bar.classList.add('sm'); var w2 = bar.offsetWidth; bar.classList.remove('sm');
      if (g < w && g > 0) { H.classList.add('inktight'); g = gap(); }
      if (g >= w) fit = w; else if (g >= w2) { fit = w2; bar.classList.add('sm'); } else H.classList.remove('inktight');
    }
    if (fit) { bar.style.left = Math.round(r.right + 6 + (q.left - r.right - 12 - fit) / 2) + 'px'; bar.style.top = Math.round(r.top + (r.height - bar.offsetHeight) / 2) + 'px'; ink.strip = 0; return; }
    bar.classList.add('strip'); if (bar.offsetWidth > innerWidth - 12) bar.classList.add('sm'); if (bar.offsetWidth > innerWidth) bar.style.transform = 'scale(' + innerWidth / bar.offsetWidth + ')'; else bar.style.transform = ''; bar.style.transformOrigin = 'top left';
    var z = surf(), c = z.clip.getBoundingClientRect(), e = z.el.getBoundingClientRect(), y = Math.max(0, c.top + (z.top || 0), Math.min(e.top, innerHeight - 120)); ink.strip = bar.getBoundingClientRect().height;
    bar.style.top = y + 'px'; bar.style.left = Math.max(0, Math.min(innerWidth - bar.getBoundingClientRect().width, Math.max(e.left, 0) + (Math.min(e.right, innerWidth) - Math.max(e.left, 0) - bar.getBoundingClientRect().width) / 2)) + 'px'; ink.stripAt = y + ink.strip;
  }
  function inkMode(k) { if (ink.mode === 'fig' && k !== 'fig') inkFig(); ink.mode = k; ink.sel = null; idel.hidden = true; icv.style.cursor = k === 'era' ? 'cell' : 'crosshair'; inkBar(); inkDraw(); }
  function inkFit() {
    inkDock(); var q = surf(), a = q.el.getBoundingClientRect(), c = q.clip.getBoundingClientRect(), x = Math.max(a.left, c.left, 0), y = Math.max(a.top, c.top + (q.top || 0), 0, ink.strip ? ink.stripAt : 0), w = Math.max(0, Math.min(a.right, c.right, innerWidth) - x), h = Math.max(0, Math.min(a.bottom, c.bottom, innerHeight) - y), d = window.devicePixelRatio || 1, k = [x, y, w, h, d].join();
    if (icv._k !== k) { icv._k = k; icv.style.left = x + 'px'; icv.style.top = y + 'px'; icv.style.width = w + 'px'; icv.style.height = h + 'px'; icv.width = Math.round(w * d); icv.height = Math.round(h * d); }
    icv._x = x; icv._y = y; inkDraw();
  }
  function inkDraw() {
    var d = window.devicePixelRatio || 1, o = org(); ictx.setTransform(d, 0, 0, d, 0, 0); ictx.clearRect(0, 0, icv.width, icv.height); ictx.translate(o[0] - icv._x, o[1] - icv._y);
    ictx.lineCap = ictx.lineJoin = 'round'; ictx.lineWidth = 2.6; ictx.strokeStyle = ink.mode === 'fig' ? '#111' : '#1f4fa8';
    ink.live.concat(ink.cur && ink.mode !== 'las' ? [ink.cur] : []).forEach(function (s) { ictx.strokeStyle = ink.sel && ink.sel.live.indexOf(s) >= 0 ? '#e05a00' : s.txt ? '#0e6658' : ink.mode === 'fig' ? '#111' : '#1f4fa8'; ictx.beginPath(); s.forEach(function (p, i) { i ? ictx.lineTo(p[0], p[1]) : ictx.moveTo(p[0], p[1]); }); if (s.length === 1) ictx.lineTo(s[0][0] + .1, s[0][1]); ictx.stroke(); });
    if (ink.sel) { ictx.fillStyle = 'rgba(224,90,0,.22)'; ink.sel.recs.forEach(function (u) { u.rects.forEach(function (q) { ictx.fillRect(q[0] - o[0], q[1] - o[1], q[2] - q[0], q[3] - q[1]); }); }); }
    if (ink.mode === 'las' && (ink.cur || ink.sel)) { ictx.setLineDash([6, 5]); ictx.lineWidth = 1.8; ictx.strokeStyle = '#e05a00'; ictx.beginPath(); (ink.cur || ink.sel.poly).forEach(function (p, i) { i ? ictx.lineTo(p[0], p[1]) : ictx.moveTo(p[0], p[1]); }); if (!ink.cur) ictx.closePath(); ictx.stroke(); ictx.setLineDash([]); }
  }
  /* تحديد حر: ما أحاط به الخط من كتابة لم تُحوَّل، ومن رموز المعادلات التي حوّلها القلم */
  function inPoly(P, x, y) { var c = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }
  function inkLasso(P) {
    var o = org(), b = bboxOf([P]); ink.sel = null; idel.hidden = true; if (b.x1 - b.x0 < 8 && b.y1 - b.y0 < 8) return;
    var live = ink.live.filter(function (s) { return s.filter(function (p) { return inPoly(P, p[0], p[1]); }).length > s.length / 2; });
    var recs = IA().pick ? IA().pick(function (x, y) { return inPoly(P, x - o[0], y - o[1]); }) : [];
    if (!live.length && !recs.length) { inkSay(T('لا شيء داخل التحديد.', 'Nothing inside the selection.')); return; }
    ink.sel = { poly: P, live: live, recs: recs }; idel.textContent = '🗑 ' + T('حذف المحدد', 'Delete'); idel.hidden = false;
    idel.style.left = Math.max(6, Math.min(innerWidth - idel.offsetWidth - 6, (b.x0 + b.x1) / 2 + o[0] - idel.offsetWidth / 2)) + 'px'; var y = b.y0 + o[1] - idel.offsetHeight - 6; idel.style.top = (y > icv._y + 4 ? y : Math.min(innerHeight - 44, b.y1 + o[1] + 6)) + 'px';
  }
  function inkCut() {
    var S = ink.sel; if (!S) return; ink.sel = null; idel.hidden = true; var back = { live: ink.live.slice(), recs: [] };
    S.live.forEach(inkLoose); ink.live = ink.live.filter(function (q) { return S.live.indexOf(q) < 0; });
    S.recs.forEach(function (u) { var L = ink.recs.filter(function (q) { return q.id === u.id; })[0], was = u.items; if (!IA().swap(u.id, u.keep)) return; if (!L) return; inkUnmark(L); L.src = 'g'; L.tried = true; L.cut = 1; L.sig = IA().get(L.id); if (!u.keep.length) ink.recs.splice(ink.recs.indexOf(L), 1); back.recs.push({ L: L, was: was, gone: !u.keep.length }); });
    ink.cut = back; inkFit(); inkIdle();
  }
  /* خط من سطر كلام مُحي أو حُذف: يعود باقي السطر كتابة عادية تُقرأ من جديد */
  function inkLoose(q) { var G = q.txt; if (!G) return; G.ink.forEach(function (z) { z.txt = null; }); ink.texts = ink.texts.filter(function (t) { return t !== G; }); }
  function inkScroll(dx, dy) { var e = surf().scroll(); e.scrollTop += dy; e.scrollLeft += dx; inkFit(); }
  function inkPt(e) { var o = org(); return [e.clientX - o[0], e.clientY - o[1]]; }
  function inkDown(e) {
    if (e.button > 0) return; e.preventDefault(); if (e.pointerType === 'pen') ink.pen = true;
    alts.style.display = itok.style.display = 'none'; iset.hidden = true; if (ink.sel) { ink.sel = null; idel.hidden = true; }
    if (e.pointerType === 'touch' && (ink.pen || ink.cur || ink.pan)) { if (!ink.pen && ink.cur) ink.cur = null; ink.pan = { id: e.pointerId, x: e.clientX, y: e.clientY }; inkDraw(); return; } /* إصبع مع قلم، أو إصبعان: تمرير الصفحة */
    try { icv.setPointerCapture(e.pointerId); } catch (_) { }
    clearTimeout(itm); ink.cur = [inkPt(e)]; ink.cur.id = e.pointerId; ink.cur.t = Date.now(); ink.cur.dev = e.pointerType; ink.cur.tm = [Math.round(e.timeStamp)]; ink.cur.at = [e.clientX, e.clientY]; if (ink.mode === 'era') inkErase(e); inkDraw();
  }
  function inkMove(e) {
    if (ink.pan && ink.pan.id === e.pointerId) { inkScroll(ink.pan.x - e.clientX, ink.pan.y - e.clientY); ink.pan.x = e.clientX; ink.pan.y = e.clientY; return; }
    if (!ink.cur || ink.cur.id !== e.pointerId) return; if (ink.mode === 'era') { inkErase(e); return; }
    var a = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; (a.length ? a : [e]).forEach(function (q) { ink.cur.push(inkPt(q)); ink.cur.tm.push(Math.round(q.timeStamp || e.timeStamp)); }); inkDraw();
  }
  function inkErase(e) { var p = inkPt(e), n = ink.live.length; ink.live = ink.live.filter(function (s) { var hit = s.some(function (q) { return Math.hypot(q[0] - p[0], q[1] - p[1]) < 11; }); if (hit) inkLoose(s); return !hit; }); if (n !== ink.live.length) inkDraw(); }
  function inkUp(e) {
    if (ink.pan && ink.pan.id === e.pointerId) { ink.pan = null; return; }
    var s = ink.cur; if (!s || s.id !== e.pointerId) return; ink.cur = null; if (ink.mode === 'era') { inkDraw(); inkIdle(); return; } if (ink.mode === 'las') { inkLasso(s); inkDraw(); return; }
    var b = bboxOf([s]);
    if (e.type !== 'pointercancel' && Math.max(b.x1 - b.x0, b.y1 - b.y0) < 6 && inkTap(s.at[0], s.at[1])) { inkDraw(); inkIdle(); return; }
    if (ink.mode === 'fig') { var t = IA().tidy(s); if (t) s = t; }
    /* إضافة إلى سطر ينتظر القراءة: يعود السطر ليُقرأ كاملًا */
    if (ink.mode === 'pen') { var mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2; ink.texts.filter(function (G) { return mx > G.box.x0 - 50 && mx < G.box.x1 + 50 && my > G.box.y0 - 4 && my < G.box.y1 + 4; }).forEach(function (G) { inkLoose(G.ink[0]); }); }
    ink.live.push(s); ink.cut = null; inkDraw(); IA().room(b.y1); if (ink.mode === 'pen') inkIdle();
  }
  /* لمسة على رمز أصفر أو على معادلة في ورقة العمل: بدائل الرمز */
  function inkTap(x, y) {
    var h = IA().hit(x, y, ink.marks); if (!h) return false;
    if (h.mark) { var m = ink.marks[h.mark]; showAlts(m.L, m.i, h.r, function () { inkSwap(m.L); }); return true; }
    var L = ink.recs.filter(function (q) { return q.id === h.id; })[0]; if (!L) return false; inkList(L, h.r); return true;
  }
  function inkList(L, r) {
    R = L.res; itok._L = L; itok.innerHTML = '<div>' + node(R.tree) + '</div>' + (L.src !== 'g' && lsGet('hwacc2') === '1' ? '<button type="button">' + T('قراءة أدق', 'Better reading') + '</button>' : ''); if (!r) return;
    itok.style.display = 'block'; itok.style.left = Math.max(8, Math.min(innerWidth - itok.offsetWidth - 8, r.left)) + 'px'; itok.style.top = Math.max(8, r.top - itok.offsetHeight - 8) + 'px';
  }
  /* الوضع المعتاد: الخط يبقى كما هو حتى تقرأه الخدمة، ومحرك المحرر يقرأ معها مخفيًا ولا تظهر قراءته إلا إن انقطعت، ملوّنة كلها بالأصفر */
  function inkFar() { return lsGet('hwacc2') === '1' && !ink.off && navigator.onLine !== false; }
  function inkIdle() { clearTimeout(itm); itm = setTimeout(function () { inkSplit(false); }, 900); }
  /* الأسطر بزاوية الكتابة. خط كسر ينتظر مقامه لا يُعدّ سطراً جديداً */
  function inkLines() { var r = bestLines(ink.live.filter(function (q) { return !q.txt; }), ink.ang); ink.tilt = r.t; return r.g; }
  function bestLines(a, ang) {
    var r = linesOf(a, ang);
    /* ميل السطر السابق قد يدمج سطرين متلاصقين: تُجرَّب زوايا قريبة من الاستواء، ويُقبل فصل أكثر فقط إن كُتب كل سطر بعد الذي قبله وعاد القلم إلى أوله */
    if (a.length > 5) [0, -0.1, 0.1].forEach(function (t) { var c = linesOf(a, t, true); if (c.g.length > r.g.length ? returns(a, c.g) : !t && c.g.length === 1 && r.g.length > 1 && !returns(a, r.g)) r = c; });
    return r;
  }
  function returns(a, g) {
    var o = g.slice().sort(function (m, n) { return m[0] - n[0]; });
    return o.every(function (m, i) {
      if (m.length < 3) return false; if (!i) return true; var p = o[i - 1], u = bboxOf(p.map(function (k) { return a[k]; })), l = bboxOf([a[p[p.length - 1]]]), f = bboxOf([a[m[0]]]), v = bboxOf(m.map(function (k) { return a[k]; }));
      return p[p.length - 1] < m[0] && (f.x0 + f.x1 - l.x0 - l.x1) / 2 > 0.4 * (u.x1 - u.x0) && v.y0 + v.y1 > u.y0 + u.y1;
    });
  }
  function linesOf(a, prior, still) {
    var t = still ? prior : tilt(a, prior || 0), q = turn(a, t), g = splitLines(q), i;
    function box(m) { return bboxOf(m.map(function (k) { return q[k]; })); }
    function flat(k) { var b = bboxOf([q[k]]); return b.x1 - b.x0 > 28 && b.y1 - b.y0 < 0.25 * (b.x1 - b.x0); }
    g.sort(function (m, n) { return box(m).y0 - box(n).y0; });
    for (i = 0; i < g.length - 1; i++) {
      var u = box(g[i]), d = box(g[i + 1]), hu = u.y1 - u.y0, bars = g[i + 1].filter(flat), up = g[i].filter(flat);
      var top = bars.some(function (k) { var b = bboxOf([q[k]]); return b.y0 <= d.y0 + 4 && u.x0 >= b.x0 - 14 && u.x1 <= b.x1 + 14 && g[i + 1].every(function (z) { var c = bboxOf([q[z]]); return c.x0 >= b.x0 - 14 && c.x1 <= b.x1 + 14; }); });
      var bot = up.some(function (k) { var b = bboxOf([q[k]]); return b.y1 >= u.y1 - 4 && d.x0 >= b.x0 - 14 && d.x1 <= b.x1 + 14 && g[i].some(function (z) { return z !== k && bboxOf([q[z]]).y1 <= b.y0 + 6; }); });
      /* رمز أو اثنان بجانب سطر قريب ليسا معادلة وحدهما */
      var few = Math.min(g[i].length, g[i + 1].length) < 3 && g[i].length + g[i + 1].length > 3 && d.y0 - u.y1 < 0.6 * Math.max(hu, d.y1 - d.y0);
      if (few || (top || bot) && d.y0 - u.y1 < Math.max(40, 1.3 * hu)) { g[i] = g[i].concat(g[i + 1]).sort(function (m, n) { return m - n; }); g.splice(i + 1, 1); i--; }
    }
    /* سطران متلاصقان: العودة إلى يمين الصفحة ونزول تحت السطر تعني سطراً جديداً، إلا تحت خط كسر أو داخل قوس مصفوفة */
    var o = [];
    g.forEach(function (m) {
      var c = [], z = m.map(function (k) { return bboxOf([q[k]]); }), hs = z.map(function (b) { return b.y1 - b.y0; }).sort(function (a, b) { return b - a; }), ref = hs[Math.floor(hs.length / 4)] || 20;
      z.forEach(function (b, i) {
        if (c.length > 2) {
          var u = box(c), x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2, l = z[i - 1], ys = c.map(function (k) { var e = bboxOf([q[k]]); return (e.y0 + e.y1) / 2; }).sort(function (a, b) { return a - b; });
          var under = c.some(function (k) { var e = bboxOf([q[k]]); return e.x0 - 8 < x && x < e.x1 + 8 && (e.x1 - e.x0 > 28 && e.y1 - e.y0 < 0.25 * (e.x1 - e.x0) && e.y1 < y && e.x1 - e.x0 > ref) || e.y0 < y && y < e.y1 && e.y1 - e.y0 > 1.6 * ref; });
          if (x - (l.x0 + l.x1) / 2 > 0.4 * (u.x1 - u.x0) && y > ys[ys.length >> 1] + 0.8 * ref && !under && m.length - i > 2) { o.push(c); c = []; }
        }
        c.push(m[i]);
      });
      o.push(c);
    });
    return { g: o, t: t, q: q };
  }
  function inkSplit(all) {
    var W = ink.live.filter(function (q) { return !q.txt; }); clearTimeout(itm); if (!W.length || ink.mode === 'fig') return Promise.resolve(); if (ink.busy) return ink.busy.then(function () { return inkSplit(all); });
    var g = inkLines(), last = W.length - 1, go = g.filter(function (m) { return all || m.length > 2 && m.indexOf(last) < 0 && !m.some(function (k) { return W[k].hold; }); }).map(function (m) { return m.map(function (k) { return W[k]; }); });
    if (!go.length) return Promise.resolve();
    if (!R5 && !inkFar()) inkSay(T('جارٍ تحميل قارئ الخط (مرة واحدة)…', 'Loading the handwriting reader (once)…'));
    var t = ink.tilt;
    ink.busy = boot5().catch(function (e) { if (!inkFar()) throw e; }).then(function () { return go.reduce(function (p, s) { return p.then(function () { return inkConvert(s, t); }); }, Promise.resolve()); })
      .catch(function (e) { console.error(e); inkSay(T('تعذّرت القراءة، وخطك باقٍ كما هو.', 'Could not read it; your writing is still there.')); }).then(function () { ink.busy = false; inkSend(false); });
    return ink.busy;
  }
  function inkConvert(s, t) {
    var ls = s.map(function (q) { return q.map(function (p) { return [p[0], p[1]]; }); });
    return (R5 ? read5(ls, t) : Promise.resolve(null)).catch(function (e) { if (!inkFar()) throw e; return null; }).then(function (r) {
      if (r && !r.tokens.length || !s.every(function (q) { return ink.live.indexOf(q) >= 0; })) return;
      if (r && ls.length > 3) ink.ang = r.ang; var far = inkFar(), word = !!r && isText(r.flat || ls, r);
      if (far || word) { var G = { strokes: ls, ink: s, flat: r && r.flat, box: bboxOf(ls), word: word, pre: r && !word ? conv5(r) : null }; s.forEach(function (q) { q.txt = G; }); ink.texts.push(G); inkDraw();
        if (!far) inkSay(T('هذا كلام وليس معادلة، فبقي بخطك. ليتحول فعّل «قراءة أدق».', 'These are words, so your writing stays. Turn on “Better reading” to convert them.')); return; }
      var L = { id: 'k' + Date.now().toString(36) + ink.recs.length, strokes: ls, ink: s, flat: r.flat, res: conv5(r), box: bboxOf(ls), ws: surf().k, prelim: lsGet('hwacc2') === '1' };
      L.rec = recText(L.res);
      return Promise.resolve(inkPut(L, inkItems(L))).then(function (ok) {   /* ورقة العمل (ج) ترسم المعادلة ثم تضعها، فتجيب بعد لحظة */
        if (!ok) { inkSay(T('لا مكان لإدراج المعادلة هنا.', 'No place for the equation here.')); return; }
        L.sig = IA().get(L.id); ink.recs.push(L); ink.live = ink.live.filter(function (q) { return s.indexOf(q) < 0; }); inkSay(''); if (!ink.live.length && !ink.cur) IA().space(); inkFit();
      });
    });
  }
  /* كلام أم معادلة؟ أوزان مقيسة على ١١٢ سطر كلام و٥٥٥ معادلة (بكتّاب لم يُحسب عليهم): يلتقط ٩٠٪ من الكلام ويخطئ في ١٪ من المعادلات */
  function isText(ls, r) {
    var B = ls.map(function (s) { var b = bboxOf([s]); return { w: b.x1 - b.x0, h: b.y1 - b.y0 }; }), n = B.length; if (n < 2) return false;
    var m = Math.max.apply(null, B.map(function (b) { return Math.max(b.w, b.h); })) || 1, hs = B.map(function (b) { return b.h; }).sort(function (a, b) { return b - a; }), ref = Math.max(hs[Math.min(n - 1, n >> 2)], .05 * m, 1), dots = 0, cur = 0;
    ls.forEach(function (s, i) {
      var b = B[i], L = 0, rev = 0, d = 0, y = s[0][1]; if (Math.max(b.w, b.h) < .28 * ref) dots++;
      s.forEach(function (p, k) { if (k) L += Math.hypot(p[0] - s[k - 1][0], p[1] - s[k - 1][1]); if (Math.abs(p[1] - y) > .1 * ref) { var nd = p[1] > y ? 1 : -1; if (d && nd !== d) rev++; d = nd; y = p[1]; } });
      if (b.w > .9 * ref && L > 1.45 * b.w && rev >= 2) cur += 1 + Math.min(3, rev - 2) * .5;
    });
    var t = String(r.text || '').replace(/[\s(){}\[\]^\/]/g, ''), k = Math.max(1, t.length), big = Math.max(1, n - dots), op = Math.min(3, (t.match(/[=≠≤≥+×÷−]/g) || []).length), c = r.tokens.reduce(function (a, q) { return a + (q.conf || 0); }, 0) / Math.max(1, r.tokens.length);
    return 9.593 + 0.398 * dots + 1.471 * cur / big * 3 + 0.474 * cur + 0.166 * n / k - 1.907 * op - 12.93 * c + 0.437 * (t.match(/[٠-٩]/g) || []).length / k - 0.141 * big > 0;
  }
  function inkUnmark(L) { Object.keys(ink.marks).forEach(function (k) { if (ink.marks[k].L === L) delete ink.marks[k]; }); }
  /* عُقد المعادلة، ولكل رمز يحتاج نظرة لون أصفر خاص به يُعرف به عند اللمس */
  function inkItems(L) {
    inkUnmark(L);
    L.res.tokens.forEach(function (t, i) { t.mk = null; if (!t.fixed && (L.prelim || t.doubt || t.conf < 0.6)) { var n = ink.nMark++ % 1024; t.mk = '#ff' + (0xe8 + n % 16).toString(16) + (0xa0 + (n >> 4)).toString(16); ink.marks[t.mk] = { L: L, i: i }; } });
    R = L.res; return rowItems(R.tree, window.__hwApi);
  }
  function inkSwap(L) { if (IA().get(L.id) !== L.sig) return false; if (!IA().swap(L.id, inkItems(L))) return false; L.sig = IA().get(L.id); inkFit(); return true; }
  function inkNow() { if (!ink.live.length) { inkSay(T('اكتب معادلة أولًا.', 'Write an equation first.')); return; } inkSplit(true).then(function () { if (ink.texts.length) { if (lsGet('hwacc2') === '1') { if (ink.sent) ink.want = 1; else ink.texts.forEach(function (G) { G.tried = false; }); inkSend(true); } else { ink.want = 1; inkSetOpen(); } } }); }
  function inkUndo() {
    ink.sel = null; idel.hidden = true;
    if (ink.cut) { var K = ink.cut; ink.cut = null; ink.live = K.live; K.recs.forEach(function (u) { if (!u.gone) { IA().swap(u.L.id, u.was); u.L.sig = IA().get(u.L.id); } else if (u.L.ink) { u.L.ink.forEach(function (q) { q.hold = 1; }); ink.live = ink.live.concat(u.L.ink); } }); inkFit(); inkSay(T('رجع ما حذفته.', 'Restored.')); return; }
    if (ink.live.length && !ink.live[ink.live.length - 1].hold) { inkLoose(ink.live[ink.live.length - 1]); ink.live.pop(); inkDraw(); inkIdle(); return; }
    var L = ink.recs.pop(); if (!L) { ink.live.pop(); inkDraw(); return; }
    if (IA().get(L.id) !== L.sig || !IA().swap(L.id, [])) { inkSay(T('عُدّلت المعادلة بعد تحويلها. للتراجع عنها استعمل تراجع المحرر.', 'The equation was changed after it was converted. Use the editor’s undo.')); return; }
    inkUnmark(L);
    L.ink.forEach(function (q) { q.hold = 1; }); ink.live = L.ink.concat(ink.live); ink.mode = L.fig ? 'fig' : 'pen'; inkBar(); inkFit(); inkSay(T('رجع خطك كما كتبته.', 'Your handwriting is back.'));
  }
  /* الرسم الحر يدخل الصفحة وحده عند ترك أداة الرسم أو لمس أي شيء خارجها أو الإنهاء، وكل شكل متباعد رسم مستقل */
  function inkFig(only) {
    var s = only || ink.live.filter(function (q) { return !q.txt; }), g = [];
    s.forEach(function (q) { var b = bboxOf([q]), j = g.filter(function (z) { return b.x0 < z.b.x1 + 26 && b.x1 > z.b.x0 - 26 && b.y0 < z.b.y1 + 26 && b.y1 > z.b.y0 - 26; }), m = [].concat.apply([q], j.map(function (z) { return z.s; })); g = g.filter(function (z) { return j.indexOf(z) < 0; }); g.push({ s: m, b: bboxOf(m) }); });
    ink.live = ink.live.filter(function (q) { return s.indexOf(q) < 0; }); g.sort(function (a, b) { return a.b.y0 - b.b.y0; });
    return g.reduce(function (p, z) { return p.then(function () { return inkPutFig(z.s, 'f'); }); }, Promise.resolve());
  }
  function inkPutFig(s, k, G) {
    var b = bboxOf(s), L = { id: 'k' + Date.now().toString(36) + k + ink.recs.length, ink: s, fig: 1, words: !!G, strokes: G && G.strokes, flat: G && G.flat, box: b, ws: surf().k }; if (G) { G.L = L; L.word = G.word; L.pre = G.pre; L.tried = G.tried; }
    return Promise.resolve(inkPut(L, [IA().fig(s, b)])).then(function (ok) { if (ok) { L.sig = IA().get(L.id); ink.recs.push(L); } else ink.live = s.concat(ink.live); if (ink.on) inkFit(); });
  }
  /* لا شيء يُرسل أثناء الكتابة: كل الأسطر معًا بزر «حوّل الآن» أو «إنهاء»، حتى ٢٠ سطرًا في الطلب (الدقة نفسها ٩٦٪ وأوفر من إرسالها متفرقة)، وما زاد في طلبات متزامنة */
  function inkSend(all, only) {
    if (!all || ink.sent || !inkFar()) return;
    var q = only || ink.texts.filter(function (G) { return !G.tried; }).concat(ink.recs.filter(function (L) { return (!L.fig || L.words) && L.src !== 'g' && !L.tried; })); if (!q.length) return;
    q.sort(function (a, b) { return a.box.y0 - b.box.y0; }); ink.want = 0; inkSay(ink.on ? T('جارٍ قراءة خطك… أكمل الكتابة', 'Reading your writing… keep going') : T('جارٍ قراءة خطك، وتحل محله بعد لحظات…', 'Reading your writing; it will be replaced shortly…'));
    for (var k = Math.ceil(q.length / Math.ceil(q.length / BATCH)), i = 0, p = Promise.resolve(); i < q.length; i += k) p = inkAsk(q.slice(i, i + k), p);
  }
  function inkAsk(q, before) {
    var run = ink.run, slow, out = 1; ink.sent++; q.forEach(function (L) { L.tried = true; });
    slow = setTimeout(function () { if (run === ink.run) inkPre(q); }, 45000);
    return post('/read', { w: writerId(), c: 1, n: q.length, img: sheet(q) }).then(function (r) { return before.then(function () { return r; }); }).then(function (r) {
      clearTimeout(slow); if (run !== ink.run) return; out = 0; ink.sent--;
      if (!r.lines) { if (r.e !== 'busy') { ink.off = r.e; if (ink.on) inkBar(); } return inkPre(ink.off ? q.concat(ink.texts) : q).then(function () { inkSay(SAY[r.e] || SAY.busy); }); }
      var k = 0, d = 0, P = Promise.resolve(), left = q.slice(); numbered(r.lines); r.lines.forEach(function (x) {
        var G = q[x.n - 1]; if (!G || left.indexOf(G) < 0) return; left.splice(left.indexOf(G), 1);
        P = P.then(function () { return inkGot(G, x.t, r.model); }).then(function (L) { if (!L) return; k++; L.res.tokens.forEach(function (t) { if (t.doubt) d++; }); });
      });
      return P.then(function () { return inkPre(left); }).then(function () { if (!ink.sent) inkSay(k ? T('تمت القراءة' + (d ? '. والأصفر يحتاج نظرة: المسه لتصحيحه' : ''), 'Done' + (d ? '. Tap a yellow symbol to correct it' : '')) : ''); inkSend(!ink.on || !!ink.want); });
    }).catch(function (e) { console.error(e); clearTimeout(slow); if (run !== ink.run) return; ink.sent -= out; return inkPre(q).then(function () { inkSay(T('تعذّر الاتصال بخدمة القراءة. هذه قراءة مبدئية من محرك المحرر، راجعها.', 'The reading service is unreachable. This is a first reading by the built-in reader; check it.')); }); })
      .then(function () { if (run === ink.run && !ink.on && !ink.sent) inkFinish(); });
  }
  /* سطر قرأته الخدمة: يحل محل خطه (أو محل القراءة المبدئية أو الرسم الذي بقي بعد الإنهاء) */
  function inkGot(G, t, by) {
    var L = G.L || G, g = parseRead(t, !!L.word), txt = L.word || g.tokens.some(function (q) { return q.kind === 'txt'; }), old = L.res; if (!g.tokens.length) return;
    if (!L.id) return inkPlace(L, g, { src: 'g', line: t, by: by, text: txt ? 1 : 0 });
    if (L.src === 'g' || ink.recs.indexOf(L) < 0 || old && old.tokens.some(function (q) { return q.fixed; }) || IA().get(L.id) !== L.sig) return;
    if (old || L.pre) { L.rec = L.rec || recText(old || L.pre); align(g, old || L.pre); } var was = L.prelim; L.res = g; L.prelim = 0; R = g;
    if (!IA().swap(L.id, txt ? rowItems(g.tree, window.__hwApi) : inkItems(L))) { L.res = old; L.prelim = was; return; }
    L.sig = IA().get(L.id); L.src = 'g'; L.by = by; L.line = t; L.text = txt ? 1 : 0; inkFit(); return L;
  }
  /* المعادلات المدرجة قد تأخذ ارتفاعًا أكبر من خطها فتنزل عن مكانه، فلا يسبق سطرٌ السطرَ المكتوب فوقه */
  function inkPut(L, items) {
    var o = org(), b = L.box, y0 = b.y0 + o[1], y1 = b.y1 + o[1], up = ink.recs.filter(function (q) { return q.box && (q.box.y0 + q.box.y1) / 2 < b.y0; }).sort(function (a, c) { return c.box.y0 - a.box.y0; })[0], r = up && IA().rect && IA().rect(up.id);
    var d = r ? Math.max(0, r.top + 0.7 * (r.bottom - r.top) - (y0 + y1) / 2) : 0;
    return IA().put(L.id, items, { x0: b.x0 + o[0], x1: b.x1 + o[0], y0: y0 + d, y1: y1 + d });
  }
  function inkPlace(G, res, x) {
    if (ink.texts.indexOf(G) < 0 || !G.ink.every(function (q) { return ink.live.indexOf(q) >= 0; })) return Promise.resolve();
    var L = Object.assign({ id: 'k' + Date.now().toString(36) + 't' + ink.recs.length, strokes: G.strokes, ink: G.ink, flat: G.flat, res: res, rec: G.pre ? recText(G.pre) : '', box: G.box, ws: surf().k, tried: true }, x); if (x.src === 'g' && G.pre) align(res, G.pre); R = res;
    return Promise.resolve(inkPut(L, L.text ? rowItems(res.tree, window.__hwApi) : inkItems(L))).then(function (ok) { if (!ok) return; G.L = L; L.sig = IA().get(L.id); ink.recs.push(L); G.ink.forEach(function (q) { q.txt = null; }); ink.texts = ink.texts.filter(function (z) { return z !== G; }); ink.live = ink.live.filter(function (q) { return G.ink.indexOf(q) < 0; }); inkFit(); return L; });
  }
  /* الخدمة لم تُجب: قراءة محرك المحرر تظهر مبدئية، والكلام يبقى بخط صاحبه */
  function inkPre(q) {
    return q.reduce(function (p, G) { return p.then(function () {
      var L = G.L || G; if (L.res || !L.pre) return; if (!L.id) return inkPlace(L, L.pre, { src: 'e', prelim: 1 });
      if (ink.recs.indexOf(L) < 0 || IA().get(L.id) !== L.sig) return; L.res = L.pre; L.rec = recText(L.pre); L.prelim = 1; if (!inkSwap(L)) L.res = null;
    }); }, Promise.resolve()).then(function () { if (ink.on && q.length) inkSay(T('هذه قراءة مبدئية من محرك المحرر، راجعها.', 'This is a first reading by the built-in reader; check it.')); });
  }
  /* عند الإنهاء: كلام لم يُقرأ بعد يبقى في الصفحة بخط صاحبه، ثم تحل قراءته محله إن وصلت */
  function inkTextFigs() {
    var g = ink.texts; ink.texts = []; g.forEach(function (G) { G.ink.forEach(function (q) { q.txt = null; }); ink.live = ink.live.filter(function (q) { return G.ink.indexOf(q) < 0; }); });
    return g.reduce(function (p, G) { return p.then(function () { return inkPutFig(G.ink, 'w', G); }); }, Promise.resolve());
  }
  function inkOpen() {
    if (!IA()) return; inkBuild(); if (ink.ending) return; var again = ink.after && ink.sent && surf().k === ink.k; if (ink.after && !again) inkFinish(); ink.after = false; if (!again) { ink.run = (ink.run || 0) + 1; ink.sent = 0; ink.recs = []; ink.marks = {}; ink.off = ''; } IA().open(); ink.on = true; ink.live = []; ink.texts = []; ink.sel = ink.cut = null; ink.mode = 'pen'; ink.k = surf().k;
    document.documentElement.classList.add('inkon'); icv.style.display = ''; bar.style.display = 'flex'; inkBar(); IA().space(); inkFit(); inkBtn();
    if (!inkBack()) inkSay(inkFar() ? T('اكتب كل أسطرك على الصفحة، ثم اضغط «حوّل الآن» أو «إنهاء» لتتحول معًا.', 'Write all your lines on the page, then press “Convert now” or “Done” to convert them together.') : T('اكتب على الصفحة مباشرة. يتحول السطر بعد أن تبدأ الذي يليه، أو بزر «حوّل الآن».', 'Write on the page. A line converts after you start the next one, or with “Convert now”.'));
    boot5().catch(function (e) { inkSay(String(e.message || e)); });
    if (lsGet('hwacc2') == null || lsGet('hwsamp') == null) inkSetOpen();
    clearInterval(iiv); iiv = setInterval(function () { if (surf().k !== ink.k) { inkClose(); return; } inkFit(); }, 300);
  }
  /* «إنهاء» يغلق القلم من أول ضغطة: ما لم يُحوَّل يُحوَّل، وما لا يُقرأ يبقى رسمًا، والقراءة الأدق تكمل في الخلفية */
  function inkEnd() {
    if (ink.ending) return; ink.ending = true; clearInterval(iiv); clearTimeout(itm); document.documentElement.classList.remove('inkon', 'inktight'); iset.hidden = idel.hidden = true; ink.sel = null; bar.style.display = alts.style.display = itok.style.display = 'none'; icv.style.pointerEvents = 'none';
    (ink.mode === 'fig' ? inkFig() : inkSplit(true)).then(function () { return ink.busy; }).then(function () { return inkFig(); }).then(inkTextFigs).catch(function (e) { console.error(e); }).then(function () {
      ink.ending = false; ink.on = false; ink.cur = null; icv.style.display = 'none'; icv.style.pointerEvents = ''; inkSay(''); inkBtn(); ink.after = true; inkSend(true); if (!ink.sent) inkFinish(); });
  }
  function inkClose() { inkKeep(); ink.live = []; ink.texts = []; inkEnd(); }
  function inkShare() { ink.recs.forEach(function (L) { if (L.shared || L.cut || !L.res) return; var eq = IA().get(L.id); if (eq || L.text && L.ws === 'sheet' /* هناك الكلام نص عادي بلا معرّف */) { L.shared = 1; share(L, eq); } }); }
  /* الخط الذي لم يُحوَّل بعد لا يضيع إن أُغلقت الصفحة أو تبدلت النافذة: يُحفظ في الجهاز ويعود عند فتح القلم في المكان نفسه */
  function inkKeep() { if (!ink.on || ink.ending) return; var K = 'hwkeep:' + ink.k; if (!ink.live.length) { try { localStorage.removeItem(K); } catch (_) { } return; }
    lsSet(K, JSON.stringify({ ts: Date.now(), s: ink.live.map(function (q) { return { p: q.map(function (p) { return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]; }), tm: q.tm, dev: q.dev }; }) })); }
  function inkBack() { var K = 'hwkeep:' + ink.k, o = null; try { o = JSON.parse(lsGet(K) || 'null'); localStorage.removeItem(K); } catch (_) { } if (!o || Date.now() - o.ts > 864e5) return false;
    ink.live = o.s.map(function (q) { var p = q.p; p.tm = q.tm; p.dev = q.dev; return p; }); inkFit(); inkIdle(); inkSay(T('عاد خطك الذي لم تحوّله في المرة السابقة.', 'Your unconverted writing from last time is back.')); return true; }
  window.addEventListener('pagehide', function () { inkKeep(); if (ink.on || ink.after) inkShare(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) inkKeep(); });
  function inkFinish() {
    if (!ink.after) return; ink.after = false; inkShare();
    ink.recs.forEach(function (L) { if (L.fig || L.cut || L.text) return; pushLog({ ts: Date.now(), s: L.strokes.map(function (q) { return q.map(function (p) { return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]; }); }), rec: L.rec, fin: L.res.tokens.map(function (t) { return t.label; }).join(' '), fixes: L.res.tokens.filter(function (t) { return t.fixed; }).length }); });
    IA().clean();
  }
  /* «مسح الكل» يمسح خط القلم والرسم الحر أيضًا، ولمس أي شيء خارج أدوات القلم يُدخل الرسم في الصفحة */
  document.addEventListener('click', function (e) { if (ink.on && !ink.ending && e.target.closest && e.target.closest('#btnClear')) { ink.live = []; ink.recs = []; ink.texts = []; ink.marks = {}; ink.sel = ink.cut = null; idel.hidden = true; inkFit(); } }, true);
  document.addEventListener('pointerdown', function (e) { if (ink.on && !ink.ending && ink.mode === 'fig' && ink.live.length && e.target.closest && !e.target.closest('#inkCv,#inkBar,#inkSet,#inkDel,#inkTok,#hwpAlts,#btnClear')) inkFig(); }, true);
  document.addEventListener('visibilitychange', function () { if (document.hidden && ink.on && !ink.ending && ink.mode === 'fig') inkFig(); });
  function inkBtn() { ['btnPen', 'phPen', 'wsPen'].forEach(function (i) { var b = document.getElementById(i); if (b) b.setAttribute('aria-pressed', String(ink.on)); }); }
  function inkToggle() { if (ink.on) inkEnd(); else inkOpen(); }
  /* أسطر بدأت قبل فتح القلم (قلم الآيباد على ورقة العمل ج)، بإحداثيات الصفحة */
  function inkAdd(list) { ink.pen = true; list.forEach(function (s) { ink.live.push(s); }); inkDraw(); inkIdle(); }
  window.InkPage = { toggle: inkToggle, add: inkAdd, _s: ink, _lines: inkLines };
  /* زر «القلم» الواحد: يفتح الكتابة على الصفحة بدل اللوحة القديمة */
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('#btnPen,#wsPen'); if (!b || !IA() || isBoard()) return; e.preventDefault(); e.stopImmediatePropagation(); inkToggle(); }, true);


  /* ===================== تحويل الكتابة المحددة أو التي تركها وضع المدرسة — convert selected / skipped handwriting ===================== */
  function strokesById(ids) { var pg = page(), m = {}; ids.forEach(function (i) { m[i] = 1; }); return pg.objs.filter(function (o) { return m[o.id] && o.type === 'stroke'; }); }
  function convertNow(list) {
    list = (list || []).filter(function (o) { return o && o.type === 'stroke' && !o.hl && o.pts && o.pts.length > 1; });
    if (!list.length) { say('حدّد كتابة يدوية أولاً'); return; }
    if (auto.busy) { say('انتظر لحظة: تحويل آخر جارٍ'); return; }
    say('جارٍ تجهيز التعرف على الخط…');
    boot5().then(function () {
      list.forEach(function (o) { delete auto.skip[o.id]; delete auto.held[o.id]; });
      try { sel.clear(); } catch (_) { }
      autoConvert(page(), list, true);
    }).catch(function (e) { say(String(e && e.message || e)); });
  }
  window.__hwConvert = convertNow;
  function skipNotice(ids) {
    var msg = 'تُركت كتابة بخط اليد على أنها نص', act = function () { convertNow(strokesById(ids)); };
    if (typeof window.toastAction === 'function') window.toastAction(msg, '✎ حوّلها إلى معادلة', act); else say(msg + ' — حدّدها واضغط «حوّلها إلى معادلة»');
  }
  var convBtn = null;
  function convBtnTick() {
    try {
      if (!convBtn) {
        css(); convBtn = document.createElement('button'); convBtn.id = 'hwConvSel'; convBtn.type = 'button';
        convBtn.textContent = '✎ حوّلها إلى معادلة'; convBtn.title = 'تحويل الكتابة اليدوية المحددة إلى معادلة مطبوعة — Convert the selected handwriting to a typeset equation';
        convBtn.style.cssText = 'position:fixed;z-index:31;display:none;background:#0e6658;color:#fff;border:0;border-radius:10px;padding:7px 14px;font:700 14px inherit;font-family:inherit;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer;touch-action:manipulation';
        convBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); });
        convBtn.onclick = function (e) { e.preventDefault(); convertNow(selObjs()); convBtn.style.display = 'none'; };
        document.body.appendChild(convBtn);
      }
      var list = (typeof selObjs === 'function') ? selObjs() : [];
      var ok = list.length && !editing && !auto.busy && !(document.body.classList.contains('present')) && list.every(function (o) { return o.type === 'stroke' && !o.hl; });
      if (!ok) { convBtn.style.display = 'none'; return; }
      var b = unionBB(list), c = toClient(b.x + b.w / 2, b.y + b.h), st = document.getElementById('stage').getBoundingClientRect();
      var x = Math.max(st.left + 8, Math.min(st.right - 190, c.x - 85)), y = Math.min(st.bottom - 48, c.y + 14);
      convBtn.style.left = x + 'px'; convBtn.style.top = y + 'px'; convBtn.style.display = 'block';
    } catch (_) { }
  }
  setInterval(convBtnTick, 300);

  /* ===================== رفع العينات المؤكَّدة إلى خادم المشروع — upload accepted samples (opt-in, queued, offline-safe) ===================== */
  var UP = { url: 'https://api.arabmathlab.com/', key: 'mt-7Qx9-hw2026', busy: false, cand: [] };
  var TR = { cur: null, byId: {} };                                    /* أثر القلم الخام مع الزمن لكل ضربة — raw pen trace with time per point */
  function trAdd(e) { try { var w = toWorld(e.clientX, e.clientY); TR.cur.p.push([+w.x.toFixed(2), +w.y.toFixed(2), Math.round(e.timeStamp)]); } catch (_) { } }
  /* راحة اليد: أثناء رسم خط والقلم (أو المظلل) مختار، تُتجاهل أي لمسة أخرى كليًا — لا خط ولا تكبير ولا تمرير. وإن نزل القلم والإصبع ماسك فالأولوية للقلم */
  var PG = { id: null, ty: '', t: 0, ig: {} };
  function pgTool() { return !!document.querySelector('[data-tool=pen].on,[data-tool=hl].on'); }
  window.addEventListener('pointerdown', function (e) {
    if (!e.target || !e.target.closest || !e.target.closest('#stage') || e.button > 0 || !pgTool()) return;
    if (PG.id !== null && Date.now() - PG.t > 60000) { PG.id = null; PG.ig = {}; }       /* حالة عالقة: رفعٌ فاته */
    if (PG.id === null) { PG.id = e.pointerId; PG.ty = e.pointerType; PG.t = Date.now(); return; }
    if (e.pointerId === PG.id) return;
    if (e.pointerType === 'pen' && PG.ty === 'touch') return;                              /* القلم يتقدم على لمسة سبقته: الخط الأول يُلغيه اللوح بنفسه */
    PG.ig[e.pointerId] = 1; e.stopImmediatePropagation(); e.preventDefault();
  }, true);
  function pgDrop(e) {
    if (PG.ig[e.pointerId]) { e.stopImmediatePropagation(); if (e.type !== 'pointermove') delete PG.ig[e.pointerId]; return; }
    if (e.type !== 'pointermove' && e.pointerId === PG.id) { PG.id = null; PG.ig = {}; }
  }
  ['pointermove', 'pointerup', 'pointercancel'].forEach(function (t) { window.addEventListener(t, pgDrop, true); });
  window.addEventListener('pointerdown', function (e) {
    if (!e.target || !e.target.closest || !e.target.closest('#stage') || e.button > 0) { TR.cur = null; return; }
    if (TR.cur && TR.cur.dev === 'pen' && e.pointerType === 'touch') return;   /* راحة اليد أثناء الكتابة بالقلم */
    if (TR.cur) { TR.cur = null; return; }                                /* إصبع ثانٍ: تكبير وليس كتابة */
    TR.cur = { pid: e.pointerId, dev: e.pointerType, p: [] }; trAdd(e);
  }, true);
  window.addEventListener('pointermove', function (e) {
    if (!TR.cur || e.pointerId !== TR.cur.pid) return;
    var ce = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (ce && ce.length ? ce : [e]).forEach(trAdd);
  }, true);
  function trEnd(e) {
    var c = TR.cur; if (!c || e.pointerId !== c.pid) return; TR.cur = null;
    if (c.p.length < 2) return;
    setTimeout(function () {
      try { var objs = page().objs, o = objs[objs.length - 1], z = view().z;
        if (o && o.type === 'stroke' && !TR.byId[o.id] && Math.hypot(o.pts[0][0] - c.p[0][0], o.pts[0][1] - c.p[0][1]) < 8 / z) TR.byId[o.id] = { p: c.p, dev: c.dev };
      } catch (_) { }
    }, 0);
  }
  window.addEventListener('pointerup', trEnd, true); window.addEventListener('pointercancel', function () { TR.cur = null; }, true);
  function upOK() { return localStorage.getItem('hwupok') === '1'; }
  function upQ() { try { return JSON.parse(localStorage.getItem('hwupq') || '[]'); } catch (_) { return []; } }
  function upSaveQ(q) { try { localStorage.setItem('hwupq', JSON.stringify(q.slice(-300))); } catch (_) { } }
  function writerId() { var w = localStorage.getItem('wid'); if (!w || !/^[a-z0-9]{4,12}$/.test(w)) { w = Math.random().toString(36).slice(2, 8); try { localStorage.setItem('wid', w); } catch (_) { } } return w; }
  /* تحويل أبقاه المعلم على السبورة دقيقة ونصف = تسمية مؤكَّدة؛ يُلغى إن تراجع عنه */
  function upCandidate(eq, strokes, R, it) {
    try { if (!(cap.on && upOK() || shareOn()) || !eq || !R) return;
      UP.cand.push({ it: it, eq: eq.id, ts: Date.now(), R: R, st: strokes.map(function (o) { var t = TR.byId[o.id]; return t ? { p: t.p, dev: t.dev } : { p: o.pts.map(function (p, i) { return [p[0], p[1], i * 8]; }), dev: 'unknown', syn: 1 }; }) });
    } catch (_) { }
  }
  function upMature(all) {
    var now = Date.now(), keep = [];
    UP.cand.forEach(function (c) {
      if (!all && now - c.ts < 90000) { keep.push(c); return; }
      var eq = null; doc.pages.forEach(function (pg) { pg.objs.forEach(function (o) { if (o.id === c.eq) eq = o; }); });
      var raw = function () { if (cap.on) { var m = capRaw(c.st, c.ts, null, c.R.tokens.map(function (t) { return t.label; }).join(' ')); if (m) rq.put([m]); } };   /* لا تضيع في وضع المدرسة: تُحفظ بلا تسمية مؤكدة */
      if (!eq || eq.type !== 'eq') return raw();                                 /* تراجع عنه المعلم: لا يُرسل */
      var text = c.R.tokens.map(function (t) { return t.label; }).join(' ').replace(/[\u0000-\u001f]/g, '').trim();
      if (!text || text.length > 124) return raw();
      var smp = mkSample(c.st, text, 'board-eq', c.ts); if (!smp) return;
      if (c.it) { smp.read = c.it.src || 'e'; if (c.it.by) smp.by = c.it.by; if (c.it.line) smp.line = c.it.line; smp.pred = c.it.rec || ''; smp.sym = (c.it.word ? 'TXT:' : 'EXP:') + smp.text; }
      if (cap.on) { smp.tch = capCode(); rq.put([smp]).then(rawFlush); return; }
      var q = upQ(); q.push(smp);
      upSaveQ(q); ev('upq', { n: q.length });
    });
    UP.cand = keep;
  }
  /* عينة بصيغة صفحة الجمع: نقاط [x,y,t] مطبّعة 0..1 — sample in the collector's format */
  function mkSample(st, text, kindTag, ts) {
    text = String(text || '').replace(/[\u0000-\u001f]/g, '').trim();
    if (!text || text.length > 124 || !st || !st.length) return null;
    var all = []; st.forEach(function (s) { s.p.forEach(function (p) { all.push(p); }); });
    if (!all.length) return null;
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, t0 = 1e15; all.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); t0 = Math.min(t0, p[2]); });
    var S = Math.max(x1 - x0, y1 - y0) || 1, npts = 0;
    var strokes = st.map(function (s) { return s.p.map(function (p) { npts++; return [+((p[0] - x0) / S).toFixed(4), +((p[1] - y0) / S).toFixed(4), Math.round(p[2] - t0)]; }); });
    if (strokes.length > 300 || npts > 20000) return null;
    var devs = st.map(function (s) { return s.dev; }), dev = devs.indexOf('pen') >= 0 ? 'pen' : devs.indexOf('touch') >= 0 ? 'touch' : devs.indexOf('mouse') >= 0 ? 'mouse' : 'unknown', w = writerId(), now = Date.now();
    return { id: w + '-b' + now.toString(36) + Math.random().toString(36).slice(2, 5), sym: 'TXT:' + text, kind: kindTag, text: text, src: 'board', writer: w, role: 'teacher', hand: 'r',
      dev: dev, pen: dev === 'pen', cssPx: Math.round(S * ((typeof view === 'function' && view().z) || 1)), ts: ts || now, tsyn: st.some(function (s) { return s.syn; }) ? 1 : 0, strokes: strokes };
  }
  function upSend(s) {
    var ac = window.AbortController ? new AbortController() : null, tm = ac ? setTimeout(function () { ac.abort(); }, 15000) : 0;
    return fetch(UP.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ key: UP.key }, s)), signal: ac ? ac.signal : undefined })
      .then(function (r) { clearTimeout(tm); return r.json(); }).then(function (j) { return j && j.ok ? 'ok' : ('bad:' + (j && j.error || '')); }, function () { clearTimeout(tm); return 'net'; });
  }
  function upFlush() {
    if (UP.busy || !(upOK() || shareOn()) || (navigator.onLine === false)) return;
    var q = upQ(); if (!q.length) return;
    UP.busy = true;
    (function next() {
      var q2 = upQ(); if (!q2.length) { UP.busy = false; capUI(); return; }
      var s = q2[0];
      upSend(s).then(function (r) {
        var q3 = upQ(); if (!q3.length || q3[0].id !== s.id) { UP.busy = false; return; }
        if (r === 'ok') { q3.shift(); upSaveQ(q3); ev('up', { ok: 1 }); return next(); }
        if (r === 'net') { UP.busy = false; return; }                     /* لا شبكة: يبقى في الطابور */
        s.tries = (s.tries || 0) + 1; ev('up', { err: r });
        if (s.tries >= 6 || /unknown symbol|bad /.test(r)) { q3.shift(); try { var f = JSON.parse(localStorage.getItem('hwupfail') || '[]'); f.push(s); localStorage.setItem('hwupfail', JSON.stringify(f.slice(-100))); } catch (_) { } } else q3[0] = s;
        upSaveQ(q3); UP.busy = false;
      });
    })();
  }
  setInterval(function () { try { upMature(); upFlush(); var live = {}; doc.pages.forEach(function (pg) { pg.objs.forEach(function (o) { live[o.id] = 1; }); }); for (var c in cap.obj) live[c] = 1; for (var k in TR.byId) if (!live[k] && Object.keys(TR.byId).length > 400) delete TR.byId[k]; } catch (_) { } }, 20000);
  window.addEventListener('online', function () { setTimeout(upFlush, 1500); });
  window.__hwUp = { UP: UP, TR: TR, mature: upMature, flush: upFlush, queue: upQ };   /* للفحص والمراجعة */


  /* ===================== الكتابة الخام أولاً بأول + التأكيد لاحقاً — raw segments every minute, labels later (server: kind raw / label) ===================== */
  function rawQ() { try { return JSON.parse(localStorage.getItem('hwrawq') || '[]'); } catch (_) { return []; } }
  function rawSaveQ(q) { try { localStorage.setItem('hwrawq', JSON.stringify(q.slice(-600))); } catch (_) { try { localStorage.setItem('hwrawq', JSON.stringify(q.slice(-200))); } catch (e) { } } }
  function rawSrv() { var v = localStorage.getItem('hwrawsrv') || ''; return v === 'yes' ? 'yes' : (/^no:\d+$/.test(v) && Date.now() - (+v.slice(3)) < 3600000) ? 'no' : '?'; }
  function labelQueue(r, val) {
    var w = writerId(), now = Date.now(), q = rawQ();
    q.push({ kind: 'label', id: w + '-l' + now.toString(36) + Math.random().toString(36).slice(2, 5), ref: r.rid, writer: w, ts: now,
      label: val === null ? '' : String(val).replace(/[<>\u0000-\u001f]/g, '').slice(0, 200), verdict: val === null ? 'notwriting' : (String(val).replace(/\s+/g, '') === String(r.rec || '').replace(/\s+/g, '') ? 'ok' : 'fixed') });
    rawSaveQ(q);
  }
  /* الطابور في IndexedDB: يتسع لأيام بلا إنترنت، ولا يزاحم ملفات المعلم في localStorage */
  var rq = { sync: false, db: null, open: function () { return rq.db || (rq.db = new Promise(function (ok, no) { var r = indexedDB.open('hw-raw', 1); r.onupgradeneeded = function () { r.result.createObjectStore('q', { keyPath: 'id' }); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { rq.db = null; no(r.error); }; })); },
    tx: function (m, f) { return rq.open().then(function (db) { return new Promise(function (ok, no) { var t = db.transaction('q', m), q = f(t.objectStore('q')); t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { no(t.error); }; }); }); },
    put: function (a) { if (rq.sync) { rawSaveQ(rawQ().concat(a)); return Promise.resolve(); } return rq.tx('readwrite', function (s) { a.forEach(function (x) { s.put(x); }); }).catch(function (e) { console.error(e); rawSaveQ(rawQ().concat(a)); }); },
    first: function () { return rq.tx('readonly', function (s) { return s.getAll(null, 1); }).then(function (a) { return a && a[0]; }); }, del: function (id) { return rq.tx('readwrite', function (s) { s.delete(id); }); }, count: function () { return rq.tx('readonly', function (s) { return s.count(); }).then(function (n) { return n + rawQ().length; }, function () { return rawQ().length; }); } };
  var rawBusy = false;
  function rawFlush() {
    if (rawBusy || !upOK() || navigator.onLine === false) return; rawBusy = true; var old = rawQ();
    (old.length ? rq.tx('readwrite', function (s) { old.forEach(function (x) { s.put(x); }); }).then(function () { var ids = {}; old.forEach(function (x) { ids[x.id] = 1; }); rawSaveQ(rawQ().filter(function (x) { return !ids[x.id]; })); }) : Promise.resolve()).then(function next() {
      return rq.first().then(function (s) {
        if (!s) return; return upSend(s).then(function (r) {
          if (r === 'ok') { capDay(1); lsSet('hwrawsrv', 'yes'); return rq.del(s.id).then(next); }
          if (r === 'net') return;                                          /* لا شبكة: تبقى كلها */
          if (r === 'bad:slow') return new Promise(function (ok) { setTimeout(ok, 20000); }).then(next);
          ev('raw', { err: r }); s.tries = (s.tries || 0) + 1; if (s.tries < 6) return rq.put([s]);
          return rq.del(s.id).then(function () { try { var f = JSON.parse(localStorage.getItem('hwupfail') || '[]'); f.push(s); localStorage.setItem('hwupfail', JSON.stringify(f.slice(-20))); } catch (_) { } }).then(next);
        });
      });
    }).catch(function (e) { console.error(e); }).then(function () { rawBusy = false; });
  }
  setInterval(rawFlush, 60000);
  window.addEventListener('online', function () { setTimeout(rawFlush, 3000); });
  window.__hwRaw = { q: rq, flush: rawFlush, sweep: capSweep };
  /* ===================== مراجعة كتابة الحصة: ✓ أو تصحيح النص ثم الإرسال — end-of-lesson review: confirm or correct each captured segment ===================== */
  function revList() { return capStore().filter(function (r) { return r.src !== 'auto' && !r.rv; }); }
  function revUI() {
    try {
      var sb = capBtn(); if (!sb) return;
      var b = document.getElementById('mbHwRev');
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'mbHwRev'; b.className = 'tb'; b.title = 'مراجعة كتابة الحصة: أكّد قراءة كل مقطع أو صحّحها — Review lesson writing'; b.onclick = function () { revOpen(); }; sb.after(b); }
      var n = revList().length; b.style.display = n ? '' : 'none'; b.textContent = '✓ مراجعة (' + n + ')';
    } catch (_) { }
  }
  function segSVG(r) {
    var ss = (r.tr && r.tr.every(function (t) { return t; })) ? r.tr.map(function (t) { return t.p; }) : r.s;
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; ss.forEach(function (q) { q.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }); });
    var W = 640, H = 190, pad = 14, k = Math.min((W - 2 * pad) / Math.max(x1 - x0, 1), (H - 2 * pad) / Math.max(y1 - y0, 1), 3);
    var ox = (W - (x1 - x0) * k) / 2, oy = (H - (y1 - y0) * k) / 2;
    var d = ss.map(function (q) { return q.map(function (p, i) { return (i ? 'L' : 'M') + ((p[0] - x0) * k + ox).toFixed(1) + ' ' + ((p[1] - y0) * k + oy).toFixed(1); }).join(''); }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;background:#fff;border:1px solid #d3d9e1;border-radius:10px"><path d="' + d + '" fill="none" stroke="#1b1b1b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  var REV_KEYS = ['√', '²', '³', '/', '×', '÷', '−', '=', '≠', '≤', '≥', '±', '(', ')', 'π', '°', '∠', '△'];
  function revOpen() {
    var list = revList(); if (!list.length) { say('لا توجد كتابة بانتظار المراجعة'); return; }
    var i = 0, done = 0, sent = 0;
    var d = document.createElement('div'); d.id = 'hwRev';
    d.style.cssText = 'position:fixed;inset:0;z-index:9996;background:rgba(12,20,28,.5);display:flex;align-items:center;justify-content:center;font-family:inherit';
    document.body.appendChild(d);
    function close() { d.remove(); revUI(); capUI(); if (done) say('رُوجع ' + done + (sent ? ' — أُضيف للإرسال ' + sent : '')); upFlush(); rawFlush(); }
    function mark(r, val) {
      var st = capStore(), j = -1; st.forEach(function (x, k) { if (x.id === r.id) j = k; }); if (j < 0) return;
      var useLab = rawSrv() === 'yes' && st[j].rid && upOK();
      if (val === null) { st[j].rv = 'del'; delete st[j].tr; if (useLab) labelQueue(st[j], null); }
      else {
        st[j].rv = 'ok'; st[j].lab = val; done++;
        if (useLab) { labelQueue(st[j], val); sent++; st[j].sent = 1; }
        else if (upOK()) {
          var tr = st[j].tr && st[j].tr.every(function (t) { return t; }) ? st[j].tr : st[j].s.map(function (q) { return { p: q.map(function (p, k) { return [p[0], p[1], k * 8]; }), dev: 'unknown', syn: 1 }; });
          var smp = mkSample(tr, val, st[j].kind === 'eq' ? 'board-eq' : st[j].kind === 'text' ? 'board-text' : 'board-mixed', st[j].ts);
          if (smp) { var q = upQ(); q.push(smp); upSaveQ(q); sent++; st[j].sent = 1; }
        }
        delete st[j].tr;
      }
      capSave(st);
    }
    function show() {
      if (i >= list.length) { close(); return; }
      var r = list[i];
      d.innerHTML = '<div dir="rtl" style="background:#fff;width:min(700px,94vw);max-height:92vh;overflow:auto;border-radius:16px;padding:16px 18px;box-shadow:0 20px 60px rgba(0,0,0,.35);line-height:1.7">'
        + '<div style="display:flex;align-items:center;gap:8px"><b style="font-size:17px;color:#0e6658">مراجعة كتابة الحصة</b><small style="color:#5b6474">Review lesson writing</small><span style="flex:1"></span><span style="color:#5b6474">' + (i + 1) + ' من ' + list.length + '</span></div>'
        + '<div style="margin:10px 0">' + segSVG(r) + '</div>'
        + '<div style="font-size:13.5px;color:#5b6474">قراءة المحرك: <b style="color:#1b2230">' + (r.rec ? r.rec.replace(/[<>&]/g, '') : '—') + '</b></div>'
        + '<div style="font-size:13.5px;color:#5b6474;margin-top:6px">اكتب ما كتبتَه بالضبط، كلاماً ورموزاً (مثال: الحل: ٢س + ٣ = ٧). الكسر ٣/٤ والأس س^٢ والجذر √٤٩</div>'
        + '<input id="revIn" dir="rtl" style="width:100%;box-sizing:border-box;font:inherit;font-size:22px;padding:8px 12px;border:2px solid #0e6658;border-radius:10px;margin-top:6px">'
        + '<div id="revKeys" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px">' + REV_KEYS.map(function (k) { return '<button type="button" data-k="' + k + '" style="min-width:38px;padding:4px 8px;border:1px solid #d3d9e1;border-radius:8px;background:#f6f8fa;font:inherit;font-size:17px;cursor:pointer">' + k + '</button>'; }).join('') + '</div>'
        + '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button id="revOk" style="flex:1;padding:10px;border:0;border-radius:10px;background:#0e6658;color:#fff;font:inherit;font-weight:700;cursor:pointer">✓ صحيح، التالي <small style="opacity:.8">Enter</small></button>'
        + '<button id="revSkip" style="padding:10px 14px;border:1px solid #bbb;border-radius:10px;background:#fff;font:inherit;cursor:pointer">لاحقاً</button>'
        + '<button id="revDel" title="ليس كتابة مفيدة (شطب أو رسم)" style="padding:10px 14px;border:1px solid #e3b4ae;border-radius:10px;background:#fff;color:#c0392b;font:inherit;cursor:pointer">🗑 ليست كتابة</button>'
        + '<button id="revX" style="padding:10px 14px;border:1px solid #bbb;border-radius:10px;background:#fff;font:inherit;cursor:pointer">إغلاق</button></div>'
        + '<div style="font-size:12.5px;color:#5b6474;margin-top:8px">' + (upOK() ? 'المقاطع المؤكَّدة تُرسل لتدريب المحرك (حركة القلم والنص فقط).' : 'المقاطع المؤكَّدة تُحفظ على هذا الجهاز (الإرسال غير مفعّل).') + '</div></div>';
      var inp = d.querySelector('#revIn'); inp.value = (r.rec || '').replace(/\s+/g, ' ');
      setTimeout(function () { inp.focus(); inp.select(); }, 30);
      inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); d.querySelector('#revOk').click(); } if (e.key === 'Escape') close(); });
      d.querySelector('#revKeys').onclick = function (e) { var b = e.target.closest('[data-k]'); if (!b) return; var a = inp.selectionStart, z = inp.selectionEnd; inp.value = inp.value.slice(0, a) + b.dataset.k + inp.value.slice(z); inp.focus(); inp.selectionStart = inp.selectionEnd = a + b.dataset.k.length; };
      d.querySelector('#revOk').onclick = function () { var v = inp.value.trim(); if (!v) { inp.focus(); return; } mark(r, v); i++; show(); };
      d.querySelector('#revSkip').onclick = function () { i++; show(); };
      d.querySelector('#revDel').onclick = function () { mark(r, null); i++; show(); };
      d.querySelector('#revX').onclick = close;
    }
    show();
  }
  window.__hwReview = revOpen;
  setInterval(revUI, 3000);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(addBtn, 500); }); else setTimeout(addBtn, 500);
  setTimeout(addBtn, 1500);
})();
