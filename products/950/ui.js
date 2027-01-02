/* Atlas 950 SuperPoD 液冷超节点 · 界面部分：首页引导、三个场景、右侧讲解助手 */
(function () {
  'use strict';
  var A = window.APP, P = A.P, state = A.state, PN = window.PANEL;
  var $ = function (s) { return document.querySelector(s); };
  var panel = $('#panel'), tree = $('#tree'), left = $('#left');
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&quot;' }[c]; }); }

  /* ---------- 改造共享骨架：本产品没有抽屉、没有换件、没有改配置 ---------- */
  document.querySelectorAll('#modes button[data-mode]').forEach(function (b) {
    var m = b.getAttribute('data-mode');
    if (m === 'ops') b.remove(); else if (m === 'front') b.textContent = '接口说明';
  });
  document.querySelectorAll('#start .cards button').forEach(function (b) {
    var g = b.getAttribute('data-go');
    if (g === 'ops') b.remove();
    else if (g === 'front') { b.querySelector('b').textContent = '接口说明'; b.querySelector('span').textContent = '面板上的接口、指示灯都是什么'; }
    else if (g === 'explode') b.querySelector('span').textContent = '一键散开，' + A.parts.length + ' 个零件逐层展开';
  });
  document.querySelectorAll('#start .more button').forEach(function (b) { if (b.getAttribute('data-go') === 'config') b.remove(); });
  var cfgBtn = $('#btn-config'); if (cfgBtn) cfgBtn.remove();

  /* ---------- 部件清单（默认收起） ---------- */
  var ORDER = ['A', 'B', 'F'], items = {};
  ORDER.forEach(function (g) {
    var seen = {};
    var ps = A.parts.filter(function (p) { if (p.inf.g !== g || seen[p.inf.name]) return false; seen[p.inf.name] = true; return true; });
    if (!ps.length) return;
    tree.appendChild(el('div', 'g', esc(A.GN[g])));
    ps.forEach(function (p) {
      var same = A.parts.filter(function (q) { return q.inf.name === p.inf.name && q.inf.g === p.inf.g; }).length;
      var d = el('div', 'it', '<i style="background:#' + (Array.isArray(p.mesh.material) ? p.mesh.material[0] : p.mesh.material).color.getHexString() + '"></i><span>' + esc(p.inf.name) + (same > 1 ? ' ×' + same : '') + '</span><small>' + p.dims.map(function (v) { return v.toFixed(0); }).join('×') + '</small>');
      d.addEventListener('click', function () { A.select(p, true); });
      d.addEventListener('mouseenter', function () { if (state.hover !== p) { var o = state.hover; state.hover = p; A.paint(o); A.paint(p); } });
      d.addEventListener('mouseleave', function () { if (state.hover === p) { state.hover = null; A.paint(p); } });
      items[p.n] = d; tree.appendChild(d);
    });
  });
  $('#cnt').textContent = A.parts.length + ' 件';
  var hoverItem = null;
  function hoverTree(p) { var d = p ? items[p.n] : null; if (d === hoverItem) return; if (hoverItem) hoverItem.style.background = ''; hoverItem = d; if (d) d.style.background = 'rgba(255,255,255,.14)'; }
  $('#tree-toggle').addEventListener('click', function () { left.classList.toggle('open'); });
  $('#tree-close').addEventListener('click', function () { left.classList.remove('open'); });

  /* ---------- 面板基础 ---------- */
  function show(html) { panel.innerHTML = html; panel.classList.add('show'); mobileExtras(); }
  function bindGo() { panel.querySelectorAll('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-go')); }); }); }
  function narrow() { return window.innerWidth < 700; }
  function namesFor() {
    if (state.mode === 'explode' && state.E > .5 && !state.noLabels) return LB();
    if (state.showNames && (state.mode === 'home' || state.mode === 'front')) return nameList();
    return [];
  }
  function mobileExtras() {
    ['.grab', '.mnames'].forEach(function (s) { var o = panel.querySelector(s); if (o) o.remove(); });
    if (!narrow()) { panel.classList.remove('folded'); return; }
    var g = el('div', 'grab'), folded = !panel.querySelector('.back');
    panel.insertBefore(g, panel.firstChild);
    panel.classList.toggle('folded', folded);
    var setT = function () { g.textContent = panel.classList.contains('folded') ? '说明与零件名称 · 点这里展开 ▲' : '点这里收起 ▼'; };
    setT();
    g.addEventListener('click', function () { panel.classList.toggle('folded'); setT(); });
    var names = namesFor();
    panel.querySelectorAll('.how li').forEach(function (li) {
      li.innerHTML = li.innerHTML.replace('按住左键拖空白处', '单指拖动空白处').replace('滚动滚轮', '双指捏合缩放').replace('右侧显示', '下方显示');
    });
    if (!names.length) return;
    var box = el('div', 'mnames', '<h4>零件名称（点一下看它）</h4>');
    names.forEach(function (t) { var b = el('button', 'ghost', esc(t[0])); b.addEventListener('click', function () { A.ui.select(P[t[1]]); }); box.appendChild(b); });
    panel.appendChild(box);
  }
  var quiz = null;
  function go(s) {
    document.body.classList.remove('start');
    if (s === 'quiz') { state.quiz = true; quiz = null; A.select(null); quizPanel(); syncTools(); return; }
    state.quiz = false; quiz = null;
    A.select(null); A.setMode(s);
  }

  /* ---------- 整机外观 ---------- */
  function bindNames() { var b = $('#c-names'); if (b) b.addEventListener('click', function () { state.showNames = !state.showNames; if (state.mode === 'front') frontPanel(); else homePanel(); }); }
  function homePanel() {
    show('<h2>整机外观</h2><p class="lead">1 个计算柜 + 1 个灵衢互联柜，按 1:5 缩放。转着看一圈，点哪里看哪里。</p>' +
      '<ul class="how"><li><b>转动</b>按住左键拖空白处</li><li><b>缩放</b>滚动滚轮</li><li><b>看零件</b>点一下，右侧显示它的名称和作用</li></ul>' +
      '<h4>接下来</h4><div class="chips"><button id="c-names">' + (state.showNames ? '隐藏部件名称' : '显示部件名称') + '</button><button data-go="explode">拆开看内部</button><button data-go="front">接口说明</button>' +
      '<button id="c-xray">' + (state.xray ? '机柜恢复不透明' : '看机柜里面') + '</button></div>');
    bindGo(); bindNames();
    $('#c-xray').addEventListener('click', function () { A.setXray(!state.xray); homePanel(); });
  }

  /* ---------- 拆开看 ---------- */
  function explodePanel() {
    show('<h2>拆开看</h2><p class="lead">把两个柜子散开，看 ' + A.parts.length + ' 个零件怎么叠在一起。</p>' +
      '<ul class="how"><li><b>散开</b>拖动下方的“拆开程度”滑块，或按空格键</li><li><b>合上</b>滑块拖回 0，或按空格键</li><li><b>看零件</b>点任意零件，右侧显示名称</li></ul>' +
      '<div class="chips"><button id="c-label">' + (state.noLabels ? '显示零件名称' : '隐藏零件名称') + '</button><button id="c-xray2">' + (state.xray ? '机柜恢复不透明' : '看机柜里面') + '</button><button data-go="home">合上整机</button></div>');
    bindGo();
    $('#c-label').addEventListener('click', function () { state.noLabels = !state.noLabels; explodePanel(); });
    $('#c-xray2').addEventListener('click', function () { A.setXray(!state.xray); explodePanel(); });
  }

  /* ---------- 接口说明 ---------- */
  function kindsOf(p) { var seen = {}, list = []; (p.regions || []).forEach(function (r, i) { if (!seen[r.k]) { seen[r.k] = 1; list.push([r.k, i]); } }); return list; }
  var cur = null;
  function frontPanel() {
    var h = '<h2>接口说明</h2><p class="lead">点模型上的接口或指示灯，这里会说明它是什么。也可以从下面选一个零件。</p><div class="chips"><button id="c-names">' + (state.showNames ? '隐藏部件名称' : '显示部件名称') + '</button></div>';
    if (cur && cur.p.regions[cur.i] && PN) { var kd = PN.kinds[cur.p.regions[cur.i].k]; h += '<div class="now"><b>' + esc(kd[0]) + '</b><p>' + esc(kd[1]) + '</p></div>'; }
    ['A', 'B'].forEach(function (g) {
      var ps = A.parts.filter(function (p) { return p.g === g && p.regions && p.regions.length; });
      if (!ps.length) return;
      h += '<h4>' + A.GN[g] + '</h4>' + ps.map(function (p) { return '<div class="ops-it" data-p="' + esc(p.n) + '"><span>' + esc(p.inf.name) + '</span><small>' + kindsOf(p).length + ' 种接口</small></div>'; }).join('');
    });
    show(h); bindNames();
    panel.querySelectorAll('.ops-it').forEach(function (d) {
      var p = P[d.getAttribute('data-p')];
      d.addEventListener('click', function () { var ks = kindsOf(p); cur = { p: p, i: ks[0][1] }; A.select(p, false); A.setHL(p, cur.i); frontPanel(); });
      d.addEventListener('mouseenter', function () { A.setHL(p, kindsOf(p)[0][1]); });
      d.addEventListener('mouseleave', function () { if (cur) A.setHL(cur.p, cur.i); else A.setHL(null); });
    });
  }

  /* ---------- 找零件小游戏 ---------- */
  var QS = [
    ['计算柜里有 8 台 NPU 计算刀片，请点出一台', /NPU计算刀片/, '每台 NPU 计算刀片 8 颗昇腾 950DT，计算柜共 8 台、64 颗。'],
    ['请点出给各刀片供电的铜排', /^COPPER_Busbar/, 'Busbar 铜排：机柜顶部电源框通过软铜排与它对接，输出 54V DC。'],
    ['请点出把热量带出机柜的液冷管', /Manifold/, 'Manifold 供水管和回水管：二次侧工质液在刀片冷板里带走热量。'],
    ['请点出机柜最上方的电源框机箱', /^METAL_电源框机箱/, '2OU 电源框，位于机柜最上方；计算柜 3 个，灵衢互联柜 1 个。'],
    ['请点出一台 CPU 计算刀片', /CPU计算刀片/, '每台 2 颗鲲鹏 950，计算柜共 8 台、16 颗。'],
    ['请点出灵衢互联柜里的 5OU 设备', /灵衢互联设备/, '灵衢互联设备，灵衢互联柜内 4 台，整机柜支持 512 个 800G OSFP-RHS 光口。'],
    ['请点出机柜管理主模块 RM310', /^DARK_RM310/, 'RM310 装在主电源框里，提供机柜管理和传感器监控。'],
    ['请点出机柜后门', /后门$/, '后门带通风槽，模型里可以隐藏，方便看后部的 Manifold 和 Busbar。'],
    ['请点出环境监控模块 EMM10', /EMM10/, 'EMM10 连接漏液检测绳、温度传感器和门禁传感器。'],
    ['请点出竖插在机柜后部的灵衢互联刀片', /灵衢互联刀片/, '灵衢互联刀片竖插在机柜后面板 4 个槽位，每台 8 个 800G OSFP-RHS 光口，4 台共 8 个平面。']
  ];
  function quizPanel() {
    if (!quiz) quiz = { i: 0, ok: 0, tries: 0 };
    var q = QS[quiz.i];
    show('<h2>找零件 <span style="font-size:12px;color:#8b95a5;font-weight:400">第 ' + (quiz.i + 1) + ' / ' + QS.length + ' 题</span></h2>' +
      '<div class="score">' + quiz.ok + ' <span style="font-size:13px;color:#8b95a5">分</span></div><div class="bar"><i style="width:' + (quiz.i / QS.length * 100) + '%"></i></div>' +
      '<div class="quiz">' + esc(q[0]) + '</div><p id="q-msg" style="min-height:44px">在模型上点出你认为是答案的零件。看不清可以先展开爆炸图。</p>' +
      '<div class="row"><button id="q-explode">展开爆炸图</button><button id="q-quit">退出</button></div>');
    $('#q-explode').addEventListener('click', function () { A.setExplode(1); });
    $('#q-quit').addEventListener('click', quitQuiz);
  }
  function quitQuiz() { state.quiz = false; quiz = null; mode(state.mode); syncTools(); }
  function answer(p) {
    if (!quiz || !p || quiz.wait) return;
    var q = QS[quiz.i], ok = q[1].test(p.n), m = $('#q-msg'); if (!m) return;
    if (ok) {
      quiz.ok++; quiz.tries = 0; quiz.wait = true; A.select(p, false); A.toast('答对了！', 'ok');
      m.innerHTML = '<span style="color:#2fbf71">答对了。</span>' + esc(q[2]);
      quiz.i++; setTimeout(function () { if (quiz) { quiz.wait = false; if (quiz.i >= QS.length) finish(); else quizPanel(); } }, 1400);
    } else {
      quiz.tries++; A.toast('再找找看', 'bad');
      m.innerHTML = '<span style="color:#e1251b">不对，这是「' + esc(p.inf.name) + '」。</span>' + (quiz.tries >= 2 ? '提示：' + esc(q[2]) : '');
    }
    var b = panel.querySelector('.bar i'); if (b) b.style.width = (quiz.i / QS.length * 100) + '%';
  }
  function finish() {
    var s = quiz.ok; quiz = null;
    show('<h2>找零件 · 完成</h2><div class="score">' + s + ' / ' + QS.length + '</div><p>' + (s >= QS.length - 1 ? '太厉害了，你已经很了解 Atlas 950 的结构了。' : s >= QS.length / 2 ? '不错！再玩一次可以熟悉更多零件。' : '多用"拆开看"看几遍，下次一定能全对。') + '</p><div class="row"><button id="q-again">再来一局</button><button id="q-quit">退出</button></div>');
    $('#q-again').addEventListener('click', function () { quizPanel(); });
    $('#q-quit').addEventListener('click', quitQuiz);
  }

  /* ---------- 零件卡片 ---------- */
  function card(p, ri) {
    var real = p.dims.map(function (v) { return (v * 5).toFixed(0); }).join(' × '), regs = p.regions || [], list = PN ? kindsOf(p) : [];
    var h = '<button class="back ghost" id="c-back">← 返回</button><h2>' + esc(p.inf.name) + '</h2><h3>' + esc(p.inf.gn) + ' · 模型尺寸 ' + p.dims.map(function (v) { return v.toFixed(0); }).join(' × ') + ' mm（真机约 ' + real + ' mm）</h3><p>' + esc(p.inf.desc) + '</p>';
    if (ri != null && regs[ri] && PN) h += '<div class="now"><b>' + esc(PN.kinds[regs[ri].k][0]) + '</b><p>' + esc(PN.kinds[regs[ri].k][1]) + '</p></div>';
    if (list.length) h += '<h4>这一面上的接口（点一下定位）</h4>' + list.map(function (it) { return '<div class="ops-it" data-r="' + it[1] + '"><span>' + esc(PN.kinds[it[0]][0]) + '</span></div>'; }).join('');
    show(h + '<div class="row"><button id="b-focus">聚焦</button><button id="b-detach">拆下</button><button id="b-back">装回原位</button><button id="b-hide">隐藏</button></div><p style="color:#8b95a5;font-size:12px">按住这个零件可以直接拖动它。</p>');
    $('#c-back').addEventListener('click', function () { A.select(null); });
    panel.querySelectorAll('.ops-it').forEach(function (d) { var i = +d.getAttribute('data-r'); d.addEventListener('click', function () { A.setHL(p, i); card(p, i); }); d.addEventListener('mouseenter', function () { A.setHL(p, i); }); });
    $('#b-detach').addEventListener('click', function () { p.uT.copy(p.solo); A.toast('已拆下，可以继续拖动它', 'ok'); });
    $('#b-back').addEventListener('click', function () { p.uT.set(0, 0, 0); A.toast('已装回原位', 'ok'); });
    $('#b-focus').addEventListener('click', function () { A.select(p, true); });
    $('#b-hide').addEventListener('click', function () { p.vis = !p.vis; p.mesh.visible = p.vis; this.textContent = p.vis ? '隐藏' : '显示'; if (!p.vis) A.toast('已隐藏，再点「显示」可以恢复', 'ok'); });
  }

  function mode(m) {
    if (m !== 'front') cur = null;
    document.querySelectorAll('#modes button[data-mode]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === m); });
    if (state.quiz) { quizPanel(); return; }
    if (m === 'explode') explodePanel();
    else if (m === 'front') frontPanel();
    else if (state.sel) card(state.sel); else homePanel();
  }

  /* ---------- 顶部按钮 ---------- */
  document.querySelectorAll('#modes button[data-mode]').forEach(function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-mode')); }); });
  $('#btn-start').addEventListener('click', function () { document.body.classList.add('start'); });
  document.querySelectorAll('#start [data-go]').forEach(function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-go')); }); });
  document.querySelectorAll('#views button').forEach(function (b) { b.addEventListener('click', function () { A.fitView(b.getAttribute('data-view')); }); });
  $('#btn-spin').addEventListener('click', function () { state.spin = !state.spin; state.spinPaused = false; syncTools(); });
  $('#btn-quiz').addEventListener('click', function () { if (state.quiz) quitQuiz(); else go('quiz'); });
  $('#btn-shot').addEventListener('click', function () { A.shot(); A.toast('已保存截图', 'ok'); });
  function syncTools() { [['#btn-quiz', state.quiz], ['#btn-spin', state.spin]].forEach(function (t) { var o = $(t[0]); if (o) o.classList.toggle('on', t[1]); }); }

  /* ---------- 爆炸图里的零件名称 ---------- */
  function LB() {
    var seen = {}, out = [];
    A.parts.forEach(function (p) {
      if (!p.vis || seen[p.inf.name + p.g]) return;
      seen[p.inf.name + p.g] = 1;
      var n = A.parts.filter(function (q) { return q.vis && q.inf.name === p.inf.name && q.g === p.g; }).length;
      out.push([p.inf.name + (n > 1 ? ' ×' + n : ''), p.n]);
    });
    return out;
  }
  var labBox = $('#labels'), svg = $('#leaders'), NLAB = 30, labEls = [], labLn = [], labCi = [];
  for (var li = 0; li < NLAB; li++) {
    var d0 = el('div', 'lab'); labBox.appendChild(d0); labEls.push(d0);
    var l0 = document.createElementNS('http://www.w3.org/2000/svg', 'line'), c0 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    svg.appendChild(l0); svg.appendChild(c0); labLn.push(l0); labCi.push(c0);
  }
  var _v = new THREE.Vector3();
  function nameList() {
    var seen = {}, out = [], front = state.mode === 'front';
    A.parts.forEach(function (p) {
      if (!p.vis || seen[p.inf.name]) return;
      if (front && !(p.rec.bb[1] < 1 || /机柜$|展示底座/.test(p.n))) return;
      seen[p.inf.name] = 1;
      var n = A.parts.filter(function (q) { return q.vis && q.inf.name === p.inf.name; }).length;
      out.push([p.inf.name + (n > 1 ? ' ×' + n : ''), p.n]);
    });
    return out;
  }
  function labels() {
    if (narrow()) {
      for (var k = 0; k < NLAB; k++) { labEls[k].style.display = 'none'; labLn[k].style.display = 'none'; labCi[k].style.display = 'none'; }
      return;
    }
    var list = (state.mode === 'explode' && state.E > .5 && !state.noLabels) ? LB() : (state.showNames && (state.mode === 'home' || state.mode === 'front') ? nameList() : null);
    var W = window.innerWidth, H = window.innerHeight, gap = 26, pts = [];
    for (var i = 0; i < NLAB; i++) {
      var p = list && i < list.length ? P[list[i][1]] : null;
      if (!p || !p.vis) { labEls[i].style.display = 'none'; labLn[i].style.display = 'none'; labCi[i].style.display = 'none'; continue; }
      var b = A.frameBox(p), xy = A.project(_v.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, b.max.z));
      labEls[i].textContent = list[i][0]; labEls[i].style.display = 'block';
      pts.push({ x: xy[0], y: xy[1], right: false, e: labEls[i], ln: labLn[i], ci: labCi[i] });
    }
    if (!pts.length) return;
    var xs0 = pts.map(function (q) { return q.x; }), cx = (Math.min.apply(null, xs0) + Math.max.apply(null, xs0)) / 2, cap = Math.ceil(pts.length * .6);
    pts.forEach(function (q) { q.right = q.x > cx; });
    (function () {
      var L = pts.filter(function (q) { return !q.right; }), R = pts.filter(function (q) { return q.right; });
      while (L.length > cap && R.length < pts.length - cap) { L.sort(function (a, b) { return b.x - a.x; }); var q = L.shift(); q.right = true; R.push(q); }
      while (R.length > cap && L.length < pts.length - cap) { R.sort(function (a, b) { return a.x - b.x; }); var q = R.shift(); q.right = false; L.push(q); }
    })();
    var mnx = 1e9, mxx = -1e9;
    A.parts.forEach(function (q) {
      if (!q.vis) return;
      var bb = A.frameBox(q);
      for (var c = 0; c < 8; c++) {
        var px = A.project(_v.set(c & 1 ? bb.max.x : bb.min.x, c & 2 ? bb.max.y : bb.min.y, c & 4 ? bb.max.z : bb.min.z));
        if (px[0] < mnx) mnx = px[0]; if (px[0] > mxx) mxx = px[0];
      }
    });
    var pw = panel && panel.offsetParent ? panel.offsetWidth + 24 : 0, leftLimit = 12, rightLimit = W - 12 - pw;
    ['L', 'R'].forEach(function (side) {
      var ls = pts.filter(function (q) { return (side === 'R') === q.right; }).sort(function (a, b) { return a.y - b.y; });
      if (!ls.length) return;
      var y = -1e9;
      ls.forEach(function (q) { q.ly = Math.max(q.y, y + gap); y = q.ly; });
      var over = ls[ls.length - 1].ly - (H - 46);
      if (over > 0) ls.forEach(function (q) { q.ly -= over; });
      var xs = ls.map(function (q) { return q.x; });
      var edge = side === 'L' ? Math.min(Math.min.apply(null, xs) - 44, mnx - 16) : Math.max(Math.max.apply(null, xs) + 44, mxx + 16);
      ls.forEach(function (q) {
        var w = q.e.offsetWidth, lx = side === 'L' ? Math.max(leftLimit, edge - w) : Math.min(rightLimit - w, edge);
        q.e.style.left = lx + 'px'; q.e.style.top = (q.ly - 14) + 'px';
        var ex = side === 'L' ? lx + w : lx;
        q.ln.setAttribute('x1', ex); q.ln.setAttribute('y1', q.ly - 4); q.ln.setAttribute('x2', q.x); q.ln.setAttribute('y2', q.y); q.ln.style.display = 'block';
        q.ci.setAttribute('cx', q.x); q.ci.setAttribute('cy', q.y); q.ci.setAttribute('r', 3.5); q.ci.style.display = 'block';
      });
    });
  }

  var _nw = narrow();
  window.addEventListener('resize', function () { if (narrow() !== _nw) { _nw = narrow(); mode(state.mode); } });

  A.ui = {
    mode: mode,
    select: function (p) {
      if (state.quiz) return;
      Object.keys(items).forEach(function (k) { items[k].classList.toggle('sel', !!p && k === p.n); });
      if (state.mode === 'front' && p && p.regions) { frontPanel(); return; }
      if (p) card(p); else mode(state.mode);
    },
    answer: answer, hoverTree: hoverTree,
    region: function (p, i) { if (state.mode === 'front') { cur = { p: p, i: i }; frontPanel(); } else if (state.sel === p && (state.mode === 'home' || state.mode === 'explode')) card(p, i); },
    frame: function () {
      labels(); syncTools();
      var o = $('#explode'); if (o && Math.round(state.E * 100) !== +o.value) { o.value = Math.round(state.E * 100); $('#explode-val').textContent = o.value + '%'; }
    }
  };
  homePanel();
})();
