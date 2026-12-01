/* أدوات الصف — السبورة الرياضية العربية (نسخة المراجعة التجريبية)
   مسطرة ومنقلة ومثلثات وفرجار تلتصق بها ضربات القلم، وستارة وبقعة ضوء ومؤقت واختيار عشوائي.
   كل شيء يعمل على الجهاز، ولا يُرسل شيئاً، ولا يغيّر ملف السبورة الأصلي. */
(function () {
  'use strict';
  if (!document.getElementById('stage') || !document.getElementById('btnEq')) return;
  if (window.__clsTools) return; window.__clsTools = 1;

  /* السبورة تستدعي setPointerCapture على أحداثنا المولَّدة؛ نمنع الخطأ الذي يوقف الرسم */
  ['setPointerCapture', 'releasePointerCapture'].forEach(function (n) {
    var f = Element.prototype[n];
    Element.prototype[n] = function (id) { try { return f.call(this, id); } catch (e) { } };
  });

  var CM0 = 37.8, CM = CM0; /* ١ سم ≈ ٣٧٫٨ بكسل CSS على الشاشة العادية؛ تقريبي حتى تُعاير */
  try { var q0 = +localStorage.getItem('clsCM'); if (q0 > 20 && q0 < 90) CM = q0; } catch (_) { }
  function ar(n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }).replace('.', '٫'); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function $(i) { return document.getElementById(i); }
  function mk(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function toast(m) { var t = $('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove('show'); }, 2600); }

  /* ---------- أنماط ---------- */
  var css = mk('style');
  css.textContent =
    '.cls-tool{position:fixed;z-index:25;touch-action:none;cursor:move;user-select:none;-webkit-user-select:none;transform-origin:50% 50%}' +
    '.cls-tool svg{display:block;overflow:visible;pointer-events:none}' +
    '.cls-tool{pointer-events:none}.cls-tool svg *{pointer-events:visiblePainted}.cls-tool .cls-ctl,.cls-tool .cls-rot{pointer-events:auto}' +
    '.cls-rot{position:absolute;width:30px;height:30px;border-radius:50%;background:#0e6658;color:#fff;display:flex;align-items:center;justify-content:center;font-size:17px;cursor:grab;box-shadow:0 1px 6px rgba(0,0,0,.3)}' +
    '.cls-ctl{position:absolute;display:flex;gap:4px;direction:ltr}' +
    '.cls-ctl button{width:30px;height:30px;border-radius:8px;border:1px solid #8a7a30;background:#fffdf0;font-size:16px;line-height:1;padding:0;cursor:pointer}' +
    '.cls-ctl button.x{background:#c0392b;color:#fff;border-color:#8e2a20}' +
    '#clsTray{position:fixed;z-index:40;background:#fff;border-radius:14px;box-shadow:0 8px 30px rgba(20,30,40,.28),0 0 0 1px rgba(20,30,40,.08);padding:10px;display:none;grid-template-columns:repeat(3,112px);gap:8px;direction:rtl}' +
    '#clsTray.on{display:grid}' +
    '#clsTray button{display:flex;flex-direction:column;align-items:center;gap:4px;border:1px solid #d3d9e1;border-radius:11px;background:#f7f9fb;padding:9px 4px 8px;font-size:13px;font-weight:600;color:#1b2230;cursor:pointer}' +
    '#clsTray button .e{font-size:26px;line-height:1}' +
    '#clsTray button.on{background:#dcefea;border-color:#0e6658;color:#0e6658}' +
    '#clsTray .hr{grid-column:1/-1;font-size:12px;color:#5b6474;text-align:center;border-top:1px solid #e3e8ee;padding-top:6px}' +
    '.cls-card{position:fixed;z-index:26;background:#fff;border-radius:16px;box-shadow:0 8px 28px rgba(20,30,40,.3),0 0 0 1px rgba(20,30,40,.08);direction:rtl;touch-action:none;min-width:220px}' +
    '.cls-card .hd{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#0e6658;color:#fff;border-radius:16px 16px 0 0;cursor:move;font-weight:700;font-size:14px;touch-action:none}' +
    '.cls-card .hd button{background:rgba(255,255,255,.2);border:0;color:#fff;width:28px;height:28px;border-radius:8px;font-size:15px;cursor:pointer}' +
    '.cls-card .bd{padding:12px 14px 14px;text-align:center}' +
    '.cls-card .big{font-size:54px;font-weight:800;color:#1b2230;line-height:1.1;font-variant-numeric:tabular-nums;direction:ltr}' +
    '.cls-card .row{display:flex;gap:6px;justify-content:center;margin-top:10px;flex-wrap:wrap}' +
    '.cls-card .row button{border:1px solid #d3d9e1;background:#f7f9fb;border-radius:10px;padding:7px 12px;font-size:14px;font-weight:600;cursor:pointer;color:#1b2230}' +
    '.cls-card .row button.go{background:#0e6658;color:#fff;border-color:#0e6658}' +
    '.cls-card.alarm .big{color:#c0392b;animation:clsblink .5s steps(2) infinite}' +
    '@keyframes clsblink{50%{opacity:.2}}' +
    '.cls-card textarea,.cls-card input{font:inherit;font-size:14px;border:1px solid #d3d9e1;border-radius:8px;padding:6px;width:100%;box-sizing:border-box;direction:rtl}' +
    '.cls-curtain{position:fixed;z-index:22;background:repeating-linear-gradient(45deg,#26384d,#26384d 14px,#2c4058 14px,#2c4058 28px);touch-action:none}' +
    '.cls-curtain .gh{position:absolute;display:flex;align-items:center;justify-content:center;gap:10px;background:#0e6658;color:#fff;font-size:15px;font-weight:700;cursor:grab;touch-action:none}' +
    '.cls-curtain .gh button{background:rgba(255,255,255,.22);border:0;color:#fff;border-radius:8px;width:30px;height:30px;font-size:15px;cursor:pointer}' +
    '.cls-spot{position:fixed;z-index:22;box-shadow:0 0 0 4000px rgba(8,12,22,.8);pointer-events:none;border:3px solid #ffd54a}' +
    '.cls-spot .gp{position:absolute;pointer-events:auto;touch-action:none;width:32px;height:32px;border-radius:50%;background:#0e6658;color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 1px 6px rgba(0,0,0,.4)}' +
    '#mbCls.on{background:#dcefea;border-color:#0e6658}';
  document.head.appendChild(css);

  /* ---------- هندسة الأدوات ---------- */
  var tools = {};            /* الأدوات المفتوحة: id → { el, edges() , close() } */
  function L2S(t, lx, ly) {
    var r = t.a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), dx = (lx - t.w / 2) * t.s, dy = (ly - t.h / 2) * t.s;
    return { x: t.X + t.w / 2 + dx * c - dy * s, y: t.Y + t.h / 2 + dx * s + dy * c };
  }
  function S2L(t, x, y) {
    var r = -t.a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), dx = x - (t.X + t.w / 2), dy = y - (t.Y + t.h / 2);
    return { x: (dx * c - dy * s) / t.s + t.w / 2, y: (dx * s + dy * c) / t.s + t.h / 2 };
  }
  function apply(t) {
    t.el.style.left = t.X + 'px'; t.el.style.top = t.Y + 'px';
    t.el.style.transform = 'rotate(' + t.a + 'deg) scale(' + t.s + ')';
  }

  /* مناولة اللمس: إصبع = تحريك، إصبعان = تدوير وتكبير */
  function gesture(el, t) {
    var ptr = {};
    el.addEventListener('pointerdown', function (e) {
      if (e.target.closest('[data-nodrag]')) return;
      e.preventDefault(); e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch (_) { }
      ptr[e.pointerId] = { x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointermove', function (e) {
      var p = ptr[e.pointerId]; if (!p) return;
      e.preventDefault(); e.stopPropagation();
      var ids = Object.keys(ptr);
      if (ids.length >= 2) {
        var A = ptr[ids[0]], B = ptr[ids[1]], pa = { x: A.x, y: A.y }, pb = { x: B.x, y: B.y };
        p.x = e.clientX; p.y = e.clientY;
        var d0 = Math.hypot(pb.x - pa.x, pb.y - pa.y), d1 = Math.hypot(B.x - A.x, B.y - A.y);
        var g0 = Math.atan2(pb.y - pa.y, pb.x - pa.x), g1 = Math.atan2(B.y - A.y, B.x - A.x);
        if (d0 > 12) t.s = clamp(t.s * d1 / d0, .4, 3.4);
        t.a += (g1 - g0) * 180 / Math.PI;
        t.X += ((A.x + B.x) - (pa.x + pb.x)) / 2; t.Y += ((A.y + B.y) - (pa.y + pb.y)) / 2;
      } else {
        t.X += e.clientX - p.x; t.Y += e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      }
      apply(t);
    });
    function up(e) { delete ptr[e.pointerId]; }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }

  /* يبني أداة: w×h بكسل محلي، svg = محتوى الرسم، edges = حواف محلية تلتصق بها ضربات القلم */
  function makeTool(id, w, h, svg, edgesLocal, ctlAt, extra) {
    var t = { w: w, h: h, X: Math.round((innerWidth - w) / 2), Y: Math.round((innerHeight - h) / 2 - 30), a: 0, s: 1 };
    var el = mk('div', 'cls-tool'); el.style.width = w + 'px'; el.style.height = h + 'px';
    el.innerHTML = '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + svg + '</svg>';
    var ctl = mk('div', 'cls-ctl'); ctl.setAttribute('data-nodrag', '1');
    ctl.style.left = ctlAt[0] + 'px'; ctl.style.top = ctlAt[1] + 'px';
    ctl.innerHTML = '<button class="x" title="إغلاق">✕</button><button class="m" title="تصغير">−</button><button class="p" title="تكبير">＋</button>';
    var rot = mk('div', 'cls-rot', '↻'); rot.setAttribute('data-nodrag', '1'); rot.title = 'اسحب لتدوير الأداة';
    rot.style.left = (w + 6) + 'px'; rot.style.top = (h / 2 - 15) + 'px';
    el.appendChild(ctl); el.appendChild(rot); document.body.appendChild(el);
    t.el = el; apply(t); gesture(el, t);
    ctl.querySelector('.x').onclick = function (e) { e.stopPropagation(); closeTool(id); };
    ctl.querySelector('.m').onclick = function (e) { e.stopPropagation(); t.s = clamp(t.s * .9, .4, 3.4); apply(t); };
    ctl.querySelector('.p').onclick = function (e) { e.stopPropagation(); t.s = clamp(t.s * 1.1, .4, 3.4); apply(t); };
    ['pointerdown'].forEach(function (n) { ctl.addEventListener(n, function (e) { e.stopPropagation(); }); });
    var rotating = false;
    rot.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); rotating = true; try { rot.setPointerCapture(e.pointerId); } catch (_) { } });
    rot.addEventListener('pointermove', function (e) {
      if (!rotating) return; e.preventDefault(); e.stopPropagation();
      var cx = t.X + t.w / 2, cy = t.Y + t.h / 2;
      t.a = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI; apply(t);
    });
    rot.addEventListener('pointerup', function () { rotating = false; }); rot.addEventListener('pointercancel', function () { rotating = false; });
    var o = {
      t: t, el: el,
      edges: function () {
        return edgesLocal.map(function (d) {
          if (d.k === 'seg') { var p = L2S(t, d.x1, d.y1), q = L2S(t, d.x2, d.y2); return { k: 'seg', x1: p.x, y1: p.y, x2: q.x, y2: q.y }; }
          var c = L2S(t, d.cx, d.cy); return { k: 'circ', cx: c.x, cy: c.y, r: d.r * t.s, a0: Math.PI + t.a * Math.PI / 180, span: Math.PI };
        });
      },
      close: function () { el.remove(); }
    };
    if (extra) extra(o);
    tools[id] = o; return o;
  }
  function closeTool(id) { var o = tools[id]; if (!o) return; try { o.close(); } catch (_) { } delete tools[id]; refreshTray(); }

  /* ---------- المسطرة ---------- */
  function ruler() {
    var w = 660, h = 66, s = '<rect x="0" y="0" width="' + w + '" height="' + h + '" rx="5" fill="rgba(255,238,160,.62)" stroke="#8a7a30" stroke-width="1.5"/>';
    for (var i = 0; i * CM / 10 <= w - 24; i++) {
      var x = 12 + i * CM / 10, len = i % 10 === 0 ? 20 : (i % 5 === 0 ? 14 : 8);
      s += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="' + len + '" stroke="#4a4012" stroke-width="' + (i % 10 === 0 ? 1.6 : 1) + '"/>';
      if (i % 10 === 0) s += '<text x="' + x + '" y="38" font-size="14" font-family="IBM Plex Sans Arabic,Tahoma,sans-serif" text-anchor="middle" fill="#4a4012">' + ar(i / 10) + '</text>';
    }
    makeTool('ruler', w, h, s, [{ k: 'seg', x1: 0, y1: 0, x2: w, y2: 0 }, { k: 'seg', x1: 0, y1: h, x2: w, y2: h }], [10, 46]);
  }

  /* ---------- المنقلة ---------- */
  function protractor() {
    var R = 188, w = 2 * R + 40, cx = w / 2, cy = R + 22, h = cy + 6, s = '';
    s += '<path d="M' + (cx - R - 12) + ' ' + h + ' H' + (cx + R + 12) + ' V' + cy + ' A' + (R + 12) + ' ' + (R + 12) + ' 0 0 0 ' + (cx - R - 12) + ' ' + cy + ' Z" fill="rgba(190,228,255,.5)" stroke="#2c6a8f" stroke-width="1.5"/>';
    s += '<path d="M' + (cx - 38) + ' ' + cy + ' A38 38 0 0 1 ' + (cx + 38) + ' ' + cy + '" fill="none" stroke="#2c6a8f" stroke-width="1"/>';
    for (var d = 0; d <= 180; d++) {
      var r = d * Math.PI / 180, len = d % 10 === 0 ? 18 : (d % 5 === 0 ? 12 : 7);
      var x1 = cx + R * Math.cos(r), y1 = cy - R * Math.sin(r), x2 = cx + (R - len) * Math.cos(r), y2 = cy - (R - len) * Math.sin(r);
      s += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="#12384f" stroke-width="' + (d % 10 === 0 ? 1.4 : .8) + '"/>';
      if (d % 10 === 0) {
        var lx = cx + (R - 32) * Math.cos(r), ly = cy - (R - 32) * Math.sin(r), ix = cx + (R - 54) * Math.cos(r), iy = cy - (R - 54) * Math.sin(r);
        s += '<text x="' + lx.toFixed(1) + '" y="' + (ly + 4).toFixed(1) + '" font-size="12" text-anchor="middle" fill="#12384f" font-family="IBM Plex Sans Arabic,Tahoma,sans-serif">' + ar(d) + '</text>';
        s += '<text x="' + ix.toFixed(1) + '" y="' + (iy + 4).toFixed(1) + '" font-size="10" text-anchor="middle" fill="#9a3b1f" font-family="IBM Plex Sans Arabic,Tahoma,sans-serif">' + ar(180 - d) + '</text>';
      }
    }
    s += '<line x1="' + (cx - 10) + '" y1="' + cy + '" x2="' + (cx + 10) + '" y2="' + cy + '" stroke="#c0392b" stroke-width="1.6"/><line x1="' + cx + '" y1="' + (cy - 10) + '" x2="' + cx + '" y2="' + (cy + 10) + '" stroke="#c0392b" stroke-width="1.6"/>';
    s += '<line id="prRay" x1="' + cx + '" y1="' + cy + '" x2="' + (cx + R * .5) + '" y2="' + (cy - R * .866) + '" stroke="#c0392b" stroke-width="2"/>';
    s += '<circle id="prHd" data-nodrag="1" cx="' + (cx + R * .5) + '" cy="' + (cy - R * .866) + '" r="13" fill="#c0392b" stroke="#fff" stroke-width="2" style="cursor:pointer"/>';
    s += '<text id="prTx" x="' + cx + '" y="' + (cy - 54) + '" font-size="26" font-weight="800" text-anchor="middle" fill="#c0392b" font-family="IBM Plex Sans Arabic,Tahoma,sans-serif">٦٠°</text>';
    makeTool('protractor', w, h, s, [{ k: 'seg', x1: cx - R - 12, y1: h, x2: cx + R + 12, y2: h }, { k: 'seg', x1: cx - R - 12, y1: cy, x2: cx + R + 12, y2: cy }, { k: 'arc', cx: cx, cy: cy, r: R + 12 }], [cx - 46, cy - 40], function (o) {
      var hd = o.el.querySelector('#prHd'), ray = o.el.querySelector('#prRay'), tx = o.el.querySelector('#prTx'), drag = false;
      hd.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); drag = true; try { hd.setPointerCapture(e.pointerId); } catch (_) { } });
      hd.addEventListener('pointermove', function (e) {
        if (!drag) return; e.preventDefault(); e.stopPropagation();
        var p = S2L(o.t, e.clientX, e.clientY), ang = Math.atan2(cy - p.y, p.x - cx) * 180 / Math.PI; ang = clamp(ang, 0, 180);
        var r = ang * Math.PI / 180, X = cx + R * Math.cos(r), Y = cy - R * Math.sin(r);
        hd.setAttribute('cx', X); hd.setAttribute('cy', Y); ray.setAttribute('x2', X); ray.setAttribute('y2', Y);
        tx.textContent = ar(Math.round(ang)) + '°';
      });
      hd.addEventListener('pointerup', function () { drag = false; }); hd.addEventListener('pointercancel', function () { drag = false; });
    });
  }

  /* ---------- المثلثان ---------- */
  function square(id, pts, labels, w, h, ctlAt) {
    var s = '<polygon points="' + pts.map(function (p) { return p.join(','); }).join(' ') + '" fill="rgba(255,196,196,.5)" stroke="#9a3b1f" stroke-width="1.8"/>';
    var A = pts[0], B = pts[1], C = pts[2];
    function inset(P, k) { return [P[0] + (A[0] + B[0] + C[0] - 3 * P[0]) / 3 * k, P[1] + (A[1] + B[1] + C[1] - 3 * P[1]) / 3 * k]; }
    var ip = [inset(A, .42), inset(B, .42), inset(C, .42)];
    s += '<polygon points="' + ip.map(function (p) { return p.map(function (v) { return v.toFixed(1); }).join(','); }).join(' ') + '" fill="rgba(255,255,255,.55)" stroke="#9a3b1f" stroke-width="1"/>';
    s += '<path d="M' + A[0] + ' ' + (A[1] - 22) + ' H' + (A[0] + 22) + ' V' + A[1] + '" fill="none" stroke="#9a3b1f" stroke-width="1.4" transform="translate(' + (A[0] > 100 ? -22 : 0) + ',0)"/>';
    for (var i = 1; i <= 2; i++) { var P = [B, C][i - 1], q = inset(P, .12); s += '<text x="' + q[0].toFixed(1) + '" y="' + (q[1] + 5).toFixed(1) + '" font-size="15" font-weight="700" text-anchor="middle" fill="#9a3b1f" font-family="IBM Plex Sans Arabic,Tahoma,sans-serif">' + labels[i - 1] + '</text>'; }
    var ed = [[A, B], [A, C], [B, C]].map(function (p) { return { k: 'seg', x1: p[0][0], y1: p[0][1], x2: p[1][0], y2: p[1][1] }; });
    makeTool(id, w, h, s, ed, ctlAt);
  }
  function sq45() { square('sq45', [[10, 330], [10, 10], [330, 330]], ['٤٥°', '٤٥°'], 340, 340, [60, 270]); }
  function sq30() { square('sq30', [[10, 350], [10, 10], [206, 350]], ['٣٠°', '٦٠°'], 216, 360, [40, 300]); }

  /* ---------- الفرح (الفرجار) ---------- */
  function compass() {
    var st = { cx: Math.round(innerWidth / 2), cy: Math.round(innerHeight / 2), r: 3 * CM, ang: -0.6 };
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('style', 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:25;pointer-events:none;overflow:visible');
    svg.innerHTML = '<circle id="cpC" fill="none" stroke="#0e6658" stroke-width="2" stroke-dasharray="8 6"/><line id="cpL" stroke="#0e6658" stroke-width="2"/>' +
      '<circle id="cpP" r="11" fill="#0e6658" stroke="#fff" stroke-width="2.5" style="pointer-events:auto;cursor:move;touch-action:none"/>' +
      '<circle id="cpH" r="12" fill="#c0392b" stroke="#fff" stroke-width="2.5" style="pointer-events:auto;cursor:ew-resize;touch-action:none"/>' +
      '<text id="cpT" font-size="15" font-weight="700" fill="#0e6658" text-anchor="middle" font-family="IBM Plex Sans Arabic,Tahoma,sans-serif"></text>';
    document.body.appendChild(svg);
    var bar = mk('div', 'cls-ctl'); bar.style.position = 'fixed'; bar.style.zIndex = 26;
    bar.innerHTML = '<button class="x" title="إغلاق">✕</button><button class="d" style="width:auto;padding:0 10px;font-size:13px;font-weight:700;background:#0e6658;color:#fff;border-color:#0e6658" title="يرسم الدائرة بالقلم الحالي">ارسم الدائرة</button>';
    document.body.appendChild(bar);
    var C = svg.querySelector('#cpC'), Ln = svg.querySelector('#cpL'), P = svg.querySelector('#cpP'), H = svg.querySelector('#cpH'), T = svg.querySelector('#cpT');
    function draw() {
      var hx = st.cx + st.r * Math.cos(st.ang), hy = st.cy + st.r * Math.sin(st.ang);
      C.setAttribute('cx', st.cx); C.setAttribute('cy', st.cy); C.setAttribute('r', st.r);
      Ln.setAttribute('x1', st.cx); Ln.setAttribute('y1', st.cy); Ln.setAttribute('x2', hx); Ln.setAttribute('y2', hy);
      P.setAttribute('cx', st.cx); P.setAttribute('cy', st.cy); H.setAttribute('cx', hx); H.setAttribute('cy', hy);
      T.setAttribute('x', (st.cx + hx) / 2); T.setAttribute('y', (st.cy + hy) / 2 - 10); T.textContent = 'نق ≈ ' + ar((st.r / CM).toFixed(1)) + ' سم';
      bar.style.left = Math.round(st.cx - 70) + 'px'; bar.style.top = Math.round(st.cy + 22) + 'px';
    }
    draw();
    function dragger(el, fn) {
      var on = false;
      el.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); on = true; try { el.setPointerCapture(e.pointerId); } catch (_) { } });
      el.addEventListener('pointermove', function (e) { if (!on) return; e.preventDefault(); e.stopPropagation(); fn(e); draw(); });
      el.addEventListener('pointerup', function () { on = false; }); el.addEventListener('pointercancel', function () { on = false; });
    }
    dragger(P, function (e) { st.cx = e.clientX; st.cy = e.clientY; });
    dragger(H, function (e) { st.r = Math.max(24, Math.hypot(e.clientX - st.cx, e.clientY - st.cy)); st.ang = Math.atan2(e.clientY - st.cy, e.clientX - st.cx); });
    bar.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    bar.querySelector('.x').onclick = function () { closeTool('compass'); };
    bar.querySelector('.d').onclick = function () {
      var steps = 96, i = 0, a0 = st.ang, id = 91, tool = curTool();
      if (tool !== 'pen' && tool !== 'hl') { var pb = document.querySelector('#tools button[data-tool="pen"]'); if (pb) pb.click(); }
      var target = $('stage');
      function pe(type, x, y, b) { target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: 'pen', isPrimary: true, clientX: x, clientY: y, buttons: b, button: 0, pressure: b ? .5 : 0 })); }
      function pt(k) { var a = a0 + 2 * Math.PI * k / steps; return [st.cx + st.r * Math.cos(a), st.cy + st.r * Math.sin(a)]; }
      var p0 = pt(0); pe('pointerdown', p0[0], p0[1], 1);
      var iv = setInterval(function () {
        for (var n = 0; n < 3 && i < steps; n++) { i++; var p = pt(i); pe('pointermove', p[0], p[1], 1); }
        if (i >= steps) { clearInterval(iv); var q = pt(steps); pe('pointerup', q[0], q[1], 0); }
      }, 12);
    };
    tools.compass = {
      edges: function () { return [{ k: 'circ', cx: st.cx, cy: st.cy, r: st.r }]; },
      close: function () { svg.remove(); bar.remove(); }
    };
  }

  /* ---------- التصاق القلم بحواف الأدوات ---------- */
  function curTool() { var b = document.querySelector('#tools button.on'); var t = b ? b.dataset.tool : null; if (t === 'geolast') { try { t = style.geo; } catch (_) { } } return t; }   // line/arrow now live in the shapes library
  var SNAP = { pen: 1, hl: 1, line: 1, arrow: 1 }, snap = null, ACQ = 26;
  function project(e, x, y) {
    if (e.k === 'seg') {
      var dx = e.x2 - e.x1, dy = e.y2 - e.y1, l2 = dx * dx + dy * dy || 1, u = clamp(((x - e.x1) * dx + (y - e.y1) * dy) / l2, 0, 1);
      return { x: e.x1 + u * dx, y: e.y1 + u * dy };
    }
    var th = Math.atan2(y - e.cy, x - e.cx);
    if (e.a0 != null) {
      var T2 = 2 * Math.PI, rel = (((th - e.a0) % T2) + T2) % T2;
      if (rel > e.span) rel = (rel - e.span < T2 - rel) ? e.span : 0;
      th = e.a0 + rel;
    }
    return { x: e.cx + e.r * Math.cos(th), y: e.cy + e.r * Math.sin(th) };
  }
  function nearest(x, y) {
    var best = null, bd = ACQ;
    Object.keys(tools).forEach(function (k) {
      var o = tools[k]; if (!o.edges) return;
      o.edges().forEach(function (ed) { var p = project(ed, x, y), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = ed; } });
    });
    return best;
  }
  function fire(target, type, orig, p) {
    target.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true, pointerId: orig.pointerId, pointerType: orig.pointerType, isPrimary: orig.isPrimary,
      clientX: p.x, clientY: p.y, screenX: orig.screenX, screenY: orig.screenY, buttons: orig.buttons, button: orig.button, pressure: orig.pressure,
      width: orig.width, height: orig.height, shiftKey: orig.shiftKey, ctrlKey: orig.ctrlKey, altKey: orig.altKey
    }));
  }
  window.addEventListener('pointerdown', function (e) {
    if (!e.isTrusted || snap || !SNAP[curTool()] || !Object.keys(tools).length) return;
    if (e.target.closest && e.target.closest('.cls-tool,.cls-card,.cls-curtain,#clsTray,#top,#tools,svg[style*="z-index:25"]')) return;
    var st = e.target.closest && e.target.closest('#stage'); if (!st) return;
    var ed = nearest(e.clientX, e.clientY); if (!ed) return;
    e.stopImmediatePropagation(); e.preventDefault();
    snap = { ed: ed, target: e.target, pid: e.pointerId };
    fire(snap.target, 'pointerdown', e, project(ed, e.clientX, e.clientY));
  }, true);
  ['pointermove', 'pointerup', 'pointercancel'].forEach(function (type) {
    window.addEventListener(type, function (e) {
      if (!e.isTrusted || !snap || e.pointerId !== snap.pid) return;
      e.stopImmediatePropagation(); e.preventDefault();
      fire(snap.target, type, e, project(snap.ed, e.clientX, e.clientY));
      if (type !== 'pointermove') snap = null;
    }, true);
  });

  /* ---------- ستارة ---------- */
  function curtain() {
    var topY = 52, mode = 'v', size = Math.round((innerHeight - topY) * .62);
    var c = mk('div', 'cls-curtain'), g = mk('div', 'gh', '<span>اسحب لكشف السؤال</span><button data-nodrag="1" title="تبديل الاتجاه">⇄</button><button data-nodrag="1" class="x" title="إغلاق">✕</button>');
    c.appendChild(g); document.body.appendChild(c);
    function lay() {
      if (mode === 'v') {
        c.style.cssText = 'left:0;right:0;top:' + topY + 'px;height:' + size + 'px;width:auto';
        g.style.cssText = 'left:0;right:0;bottom:0;height:38px;top:auto;width:auto;cursor:ns-resize';
      } else {
        c.style.cssText = 'right:0;top:' + topY + 'px;bottom:0;width:' + size + 'px;height:auto;left:auto';
        g.style.cssText = 'left:0;top:0;bottom:0;width:38px;height:auto;right:auto;cursor:ew-resize;writing-mode:vertical-rl';
      }
    }
    lay();
    var on = false;
    g.addEventListener('pointerdown', function (e) { if (e.target.closest('[data-nodrag]')) return; e.preventDefault(); e.stopPropagation(); on = true; try { g.setPointerCapture(e.pointerId); } catch (_) { } });
    g.addEventListener('pointermove', function (e) {
      if (!on) return; e.preventDefault(); e.stopPropagation();
      size = mode === 'v' ? clamp(e.clientY - topY + 19, 40, innerHeight - topY - 4) : clamp(innerWidth - e.clientX + 19, 40, innerWidth - 4); lay();
    });
    g.addEventListener('pointerup', function () { on = false; }); g.addEventListener('pointercancel', function () { on = false; });
    g.querySelectorAll('button')[0].onclick = function (e) { e.stopPropagation(); mode = mode === 'v' ? 'h' : 'v'; size = Math.round((mode === 'v' ? innerHeight - topY : innerWidth) * .62); lay(); };
    g.querySelector('.x').onclick = function (e) { e.stopPropagation(); closeTool('curtain'); };
    c.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    tools.curtain = { close: function () { c.remove(); } };
  }

  /* ---------- بقعة ضوء ---------- */
  function spot() {
    var st = { x: Math.round(innerWidth / 2), y: Math.round(innerHeight / 2), r: 150 };
    var d = mk('div', 'cls-spot'); d.style.borderRadius = '50%';
    var mv = mk('div', 'gp', '✥'), rs = mk('div', 'gp', '⤡'), cl = mk('div', 'gp', '✕');
    cl.style.background = '#c0392b';
    d.appendChild(mv); d.appendChild(rs); d.appendChild(cl); document.body.appendChild(d);
    function lay() {
      d.style.left = (st.x - st.r) + 'px'; d.style.top = (st.y - st.r) + 'px'; d.style.width = (2 * st.r) + 'px'; d.style.height = (2 * st.r) + 'px';
      mv.style.left = (st.r - 16) + 'px'; mv.style.top = (-18) + 'px';
      rs.style.left = (st.r * 1.707 - 16) + 'px'; rs.style.top = (st.r * 1.707 - 16) + 'px';
      cl.style.left = (st.r * .293 - 16) + 'px'; cl.style.top = (st.r * .293 - 16) + 'px';
    }
    lay();
    function drag(el, fn) {
      var on = false;
      el.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); on = true; try { el.setPointerCapture(e.pointerId); } catch (_) { } });
      el.addEventListener('pointermove', function (e) { if (!on) return; e.preventDefault(); e.stopPropagation(); fn(e); lay(); });
      el.addEventListener('pointerup', function () { on = false; }); el.addEventListener('pointercancel', function () { on = false; });
    }
    drag(mv, function (e) { st.x = e.clientX; st.y = e.clientY + st.r + 18; });
    drag(rs, function (e) { st.r = clamp(Math.hypot(e.clientX - st.x, e.clientY - st.y) / 1.2, 50, 600); });
    cl.addEventListener('pointerdown', function (e) { e.stopPropagation(); closeTool('spot'); });
    tools.spot = { close: function () { d.remove(); } };
  }

  /* ---------- بطاقات عائمة: المؤقت والاختيار العشوائي ---------- */
  function card(id, title, bodyHtml, left, top) {
    var c = mk('div', 'cls-card'); c.style.left = left + 'px'; c.style.top = top + 'px';
    c.innerHTML = '<div class="hd"><span>' + title + '</span><button data-nodrag="1" title="إغلاق">✕</button></div><div class="bd">' + bodyHtml + '</div>';
    document.body.appendChild(c);
    var hd = c.querySelector('.hd'), on = false, px = 0, py = 0;
    hd.addEventListener('pointerdown', function (e) { if (e.target.closest('[data-nodrag]')) return; e.preventDefault(); e.stopPropagation(); on = true; px = e.clientX; py = e.clientY; try { hd.setPointerCapture(e.pointerId); } catch (_) { } });
    hd.addEventListener('pointermove', function (e) { if (!on) return; e.preventDefault(); e.stopPropagation(); left += e.clientX - px; top += e.clientY - py; px = e.clientX; py = e.clientY; c.style.left = left + 'px'; c.style.top = top + 'px'; });
    hd.addEventListener('pointerup', function () { on = false; }); hd.addEventListener('pointercancel', function () { on = false; });
    c.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    c.querySelector('.hd button').onclick = function () { closeTool(id); };
    return c;
  }
  var actx = null;
  function beep() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      [0, .35, .7].forEach(function (d) {
        var o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
        var t0 = actx.currentTime + d; g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.4, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .28); o.start(t0); o.stop(t0 + .3);
      });
    } catch (_) { }
  }
  function timer() {
    var rem = 300, end = 0, run = false, iv = null;
    var c = card('timer', '⏱ المؤقت',
      '<div class="big" id="tmShow">٠٥:٠٠</div><div class="row" id="tmPre"><button data-m="1">١ د</button><button data-m="3">٣ د</button><button data-m="5">٥ د</button><button data-m="10">١٠ د</button><button data-m="15">١٥ د</button></div>' +
      '<div class="row"><button data-d="-60">−١ د</button><button class="go" id="tmGo">ابدأ</button><button data-d="60">+١ د</button><button id="tmRs">↺</button></div>', 18, 70);
    var show = c.querySelector('#tmShow'), go = c.querySelector('#tmGo');
    function fmt(s) { s = Math.max(0, Math.round(s)); var m = Math.floor(s / 60), r = s % 60; return ar((m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r); }
    function paint() { show.textContent = fmt(rem); }
    function stop() { run = false; clearInterval(iv); go.textContent = 'ابدأ'; }
    function tick() {
      rem = (end - Date.now()) / 1000; paint();
      if (rem <= 0) { rem = 0; stop(); paint(); c.classList.add('alarm'); beep(); setTimeout(function () { c.classList.remove('alarm'); }, 5000); }
    }
    c.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { stop(); c.classList.remove('alarm'); rem = +b.dataset.m * 60; paint(); }; });
    c.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { rem = Math.max(0, rem + +b.dataset.d); if (run) end = Date.now() + rem * 1000; paint(); }; });
    go.onclick = function () { c.classList.remove('alarm'); if (run) { stop(); return; } if (rem <= 0) return; end = Date.now() + rem * 1000; run = true; go.textContent = 'إيقاف'; iv = setInterval(tick, 250); };
    c.querySelector('#tmRs').onclick = function () { stop(); c.classList.remove('alarm'); rem = 300; paint(); };
    paint();
    tools.timer = { close: function () { clearInterval(iv); c.remove(); } };
  }
  function picker() {
    var saved = ''; try { saved = localStorage.getItem('clsNames') || ''; } catch (_) { }
    var c = card('picker', '🎲 اختيار طالب',
      '<div class="big" id="pkShow" style="font-size:44px;direction:rtl">؟</div>' +
      '<div class="row"><button class="go" id="pkGo">اختر</button></div>' +
      '<div style="margin-top:10px;font-size:12px;color:#5b6474">عدد الطلاب (إن لم تكتب أسماء):</div><input id="pkN" type="number" min="2" max="60" value="28" style="text-align:center">' +
      '<div style="margin-top:8px;font-size:12px;color:#5b6474">أو أسماء الطلاب (اسم في كل سطر؛ تُحفظ على هذا الجهاز فقط):</div><textarea id="pkNames" rows="4">' + saved.replace(/</g, '&lt;') + '</textarea>', 18, 70);
    var show = c.querySelector('#pkShow'), names = c.querySelector('#pkNames'), n = c.querySelector('#pkN'), busy = false;
    names.oninput = function () { try { localStorage.setItem('clsNames', names.value); } catch (_) { } };
    c.querySelector('#pkGo').onclick = function () {
      if (busy) return; busy = true;
      var list = names.value.split(/\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (!list.length) { var k = clamp(+n.value || 28, 2, 60); list = []; for (var i = 1; i <= k; i++) list.push(ar(i)); }
      var k2 = 0, iv = setInterval(function () { show.textContent = list[Math.floor(Math.random() * list.length)]; if (++k2 > 14) { clearInterval(iv); busy = false; } }, 90);
    };
    tools.picker = { close: function () { c.remove(); } };
  }

  /* ---------- معايرة المسطرة: تُحفظ على هذا الجهاز ---------- */
  function calib() {
    var c = card('calib', '📏 معايرة المسطرة',
      '<div style="font-size:12.5px;line-height:1.8;color:#3a4352">ضع مسطرة حقيقية على الشاشة وعدّل الشريط حتى يساوي ١٠ سم تماماً، ثم احفظ.</div>' +
      '<div id="cbBar" style="height:16px;background:#0e6658;border-radius:3px;margin:10px 0;width:' + Math.round(10 * CM) + 'px;max-width:none"></div>' +
      '<div class="row"><button class="go" id="cbMinus">أقصر</button><button class="go" id="cbPlus">أطول</button></div>' +
      '<div style="font-size:12px;color:#5b6474;margin-top:6px" id="cbInfo"></div>' +
      '<div class="row" style="margin-top:8px"><button class="go" id="cbSave">حفظ</button><button class="go" id="cbReset">الافتراضي</button></div>', 40, 120);
    var cur = CM, bar = c.querySelector('#cbBar'), info = c.querySelector('#cbInfo');
    function show() { bar.style.width = Math.round(10 * cur) + 'px'; info.textContent = 'سم واحد = ' + ar(cur.toFixed(1)) + ' بكسل'; }
    c.querySelector('#cbMinus').onclick = function () { cur = clamp(cur - 0.2, 20, 90); show(); };
    c.querySelector('#cbPlus').onclick = function () { cur = clamp(cur + 0.2, 20, 90); show(); };
    c.querySelector('#cbReset').onclick = function () { cur = CM0; show(); };
    c.querySelector('#cbSave').onclick = function () {
      CM = cur; try { localStorage.setItem('clsCM', String(cur)); } catch (_) { }
      ['ruler', 'compass'].forEach(function (k) { if (tools[k] && tools[k].close) { tools[k].close(); delete tools[k]; } });
      c.remove(); delete tools.calib; refreshTray(); toast('حُفظت المعايرة. افتح المسطرة من جديد');
    };
    show(); tools.calib = { close: function () { c.remove(); } };
  }

  /* ---------- كتاب PDF: اختصار لما تفعله السبورة أصلاً ---------- */
  function openBook() {
    var b = $('btnPdf'); if (b) b.click(); else { var i = $('pdfIn'); if (i) i.click(); }
    toast('اختر ملف الكتاب. تُفتح صفحاته على السبورة فاكتب عليها مباشرة واستعمل المسطرة والمنقلة والفرجار');
  }

  /* ---------- قائمة الأدوات ---------- */
  var LIST = [
    { id: 'book', e: '📖', t: 'فتح كتاب', f: openBook, once: true },
    { id: 'ruler', e: '📏', t: 'المسطرة', f: ruler },
    { id: 'protractor', e: '📐', t: 'المنقلة', f: protractor },
    { id: 'sq45', e: '◺', t: 'مثلث ٤٥°', f: sq45 },
    { id: 'sq30', e: '◿', t: 'مثلث ٣٠°–٦٠°', f: sq30 },
    { id: 'compass', e: '⭕', t: 'الفرجار', f: compass },
    { id: 'curtain', e: '🎭', t: 'ستارة', f: curtain },
    { id: 'spot', e: '🔦', t: 'بقعة ضوء', f: spot },
    { id: 'timer', e: '⏱', t: 'المؤقت', f: timer },
    { id: 'picker', e: '🎲', t: 'اختيار طالب', f: picker },
    { id: 'calib', e: '🧭', t: 'معايرة المسطرة', f: calib }
  ];
  var tray, btn;
  function refreshTray() {
    if (!tray) return;
    tray.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', !!tools[b.dataset.id]); });
    if (btn) btn.classList.toggle('on', Object.keys(tools).length > 0);
  }
  function buildTray() {
    tray = mk('div'); tray.id = 'clsTray';
    LIST.forEach(function (it) {
      var b = mk('button', '', '<span class="e">' + it.e + '</span><span>' + it.t + '</span>'); b.dataset.id = it.id;
      b.onclick = function () {
        if (it.once) { it.f(); tray.classList.remove('on'); return; }
        if (tools[it.id]) closeTool(it.id); else { it.f(); }
        refreshTray();
      };
      tray.appendChild(b);
    });
    tray.appendChild(mk('div', 'hr', 'المسطرة والمنقلة والمثلثان والفرجار: اكتب بالقلم قرب حافتها فيلتصق الخط بها. الأرقام على المسطرة تقريبية حتى تضغط «معايرة المسطرة» مرة واحدة على هذه السبورة.'));
    var ca = mk('button', '', '<span class="e">🧹</span><span>إغلاق الكل</span>'); ca.style.gridColumn = '1/-1'; ca.style.flexDirection = 'row'; ca.style.justifyContent = 'center'; ca.style.gap = '8px';
    ca.onclick = function () { Object.keys(tools).forEach(closeTool); refreshTray(); };
    tray.appendChild(ca);
    document.body.appendChild(tray);
    document.addEventListener('pointerdown', function (e) { if (tray.classList.contains('on') && !e.target.closest('#clsTray,#mbCls')) tray.classList.remove('on'); }, true);
  }
  function mount() {
    if ($('mbCls')) return;
    var after = $('mbHwSchool') || $('btnEq'); if (!after) return;
    btn = mk('button', 'tb', '<svg class="ic" viewBox="0 0 24 24"><path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/></svg><span>أدوات الصف</span>');
    btn.id = 'mbCls'; btn.type = 'button'; btn.title = 'مسطرة ومنقلة ومثلثات وفرجار وستارة ومؤقت واختيار طالب وفتح كتاب';
    btn.onclick = function () {
      if (!tray) buildTray();
      var r = btn.getBoundingClientRect(); tray.style.top = (r.bottom + 8) + 'px'; tray.style.left = clamp(r.left + r.width / 2 - 190, 8, innerWidth - 380) + 'px';
      tray.classList.toggle('on'); refreshTray();
    };
    after.after(btn);
  }
  var tries = 0, iv = setInterval(function () { tries++; if ($('mbHwSchool') || tries > 40) { clearInterval(iv); mount(); } }, 400);
  window.__clsApi = { open: function (id) { var it = LIST.filter(function (x) { return x.id === id; })[0]; if (it && !tools[id]) it.f(); refreshTray(); }, tools: tools };
})();
