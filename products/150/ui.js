/* Atlas 150 加速卡 互动模型 · 界面部分：首页引导、三个场景、右侧讲解助手
   本产品没有抽屉：viewer.html 里的「前面板」改成「接口说明」，「换件」改成「分步拆解」，「改配置」隐藏 */
(function () {
  'use strict';
  var A = window.APP, P = A.P, state = A.state, PN = window.PANEL;
  var $ = function (s) { return document.querySelector(s); };
  var panel = $('#panel'), tree = $('#tree'), left = $('#left');
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&quot;' }[c]; }); }
  var NPARTS = A.parts.length;

  /* ---------- 部件清单（默认收起） ---------- */
  var ORDER = ['shell', 'cool', 'core', 'io', 'base'], items = {};
  ORDER.forEach(function (g) {
    var seen = {};
    var ps = A.parts.filter(function (p) { if (p.inf.g !== g || seen[p.inf.name]) return false; seen[p.inf.name] = true; return true; });
    if (!ps.length) return;
    tree.appendChild(el('div', 'g', esc(A.GN[g])));
    ps.forEach(function (p) {
      var same = A.parts.filter(function (q) { return q.inf.name === p.inf.name && q.inf.g === p.inf.g; }).length;
      var d = el('div', 'it', '<i style="background:#' + (Array.isArray(p.mesh.material) ? p.mesh.material[0] : p.mesh.material).color.getHexString() + '"></i><span>' + esc(p.inf.name) + (same > 1 ? ' ×' + same : '') + '</span><small>' + p.dims.map(function (v) { return v.toFixed(1); }).join('×') + '</small>');
      d.addEventListener('click', function () { A.select(p, true); });
      d.addEventListener('mouseenter', function () { if (state.hover !== p) { var o = state.hover; state.hover = p; A.paint(o); A.paint(p); } });
      d.addEventListener('mouseleave', function () { if (state.hover === p) { state.hover = null; A.paint(p); } });
      items[p.n] = d; tree.appendChild(d);
    });
  });
  $('#cnt').textContent = NPARTS + ' 件';
  var hoverItem = null;
  function hoverTree(p) { var d = p ? items[p.n] : null; if (d === hoverItem) return; if (hoverItem) hoverItem.style.background = ''; hoverItem = d; if (d) d.style.background = 'rgba(255,255,255,.14)'; }
  $('#tree-toggle').addEventListener('click', function () { left.classList.toggle('open'); });
  $('#tree-close').addEventListener('click', function () { left.classList.remove('open'); });

  /* ---------- 面板基础 ---------- */
  function show(html) { panel.innerHTML = html; panel.classList.add('show'); mobileExtras(); }
  function bindGo() { panel.querySelectorAll('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-go')); }); }); }

  /* ---------- 手机：面板变底部抽屉，零件名称改成列表 ---------- */
  function narrow() { return window.innerWidth < 700; }
  function namesFor() {
    if (state.mode === 'explode' && state.E > .5 && !state.noLabels) return LB;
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
    panel.querySelectorAll('.how li').forEach(function (li) {          // 手机上的说法
      li.innerHTML = li.innerHTML.replace('按住左键拖空白处', '单指拖动空白处').replace('滚动滚轮', '双指捏合缩放')
        .replace('右侧显示', '下方显示').replace('，或按空格键', '');
    });
    if (!names.length) return;
    var box = el('div', 'mnames', '<h4>零件名称（点一下看它）</h4>');
    names.forEach(function (t) { var b = el('button', 'ghost', esc(t[0])); b.addEventListener('click', function () { A.ui.select(P[t[1]]); }); box.appendChild(b); });
    panel.appendChild(box);
  }
  var quiz = null;
  function go(s) {                           // 进入一个场景
    document.body.classList.remove('start');
    if (s === 'quiz') { state.quiz = true; quiz = null; A.select(null); quizPanel(); syncTools(); return; }
    state.quiz = false; quiz = null;
    var was = state.mode;
    A.select(null);
    if (s === 'steps') { A.setMode('steps'); if (was !== 'steps' || !state.step) A.setStep(1); explodePanel(); return; }
    A.setMode(s);
  }

  /* ---------- 整机外观 ---------- */
  function bindNames() { var b = $('#c-names'); if (b) b.addEventListener('click', function () { state.showNames = !state.showNames; if (state.mode === 'front') frontPanel(); else homePanel(); }); }
  function homePanel() {
    show('<h2>整机外观</h2><p class="lead">转着看一圈，点哪里看哪里。</p>' +
      '<ul class="how"><li><b>转动</b>按住左键拖空白处</li><li><b>缩放</b>滚动滚轮</li><li><b>看零件</b>点一下，右侧显示它的名称和作用</li></ul>' +
      '<h4>接下来</h4><div class="chips"><button id="c-names">' + (state.showNames ? '隐藏部件名称' : '显示部件名称') + '</button><button data-go="explode">拆开看内部</button><button data-go="steps">分步拆解</button><button data-go="front">接口说明</button></div>' +
      '<p style="font-size:12px;color:#8b95a5;margin-top:14px">Atlas 150 加速卡：PCIe 标卡（扩高全长双宽），295 × 39.04 × 137 mm，1 颗昇腾 950PR、84GB HBM，整卡最大 600W、被动散热。</p>');
    bindGo(); bindNames();
  }

  /* ---------- 拆开看：一键散开 / 一步步拆 ---------- */
  var lastStep = -1;
  function explodePanel() {
    var step = state.mode === 'steps', h = '<h2>拆开看</h2>' + (step ? '' : '<p class="lead">把整卡散开，看 ' + NPARTS + ' 个零件怎么叠在一起。</p>') +
      '<div class="seg"><button id="e-all"' + (step ? '' : ' class="on"') + '>一键散开</button><button id="e-step"' + (step ? ' class="on"' : '') + '>一步步拆</button></div>';
    if (!step) {
      h += '<ul class="how"><li><b>散开</b>拖动下方的“拆开程度”滑块，或按空格键</li><li><b>合上</b>滑块拖回 0，或按空格键</li><li><b>看零件</b>点任意零件，右侧显示名称</li></ul>' +
        '<div class="chips"><button id="c-label">' + (state.noLabels ? '显示零件名称' : '隐藏零件名称') + '</button><button data-go="home">合上整机</button></div>';
    } else {
      var n = Math.round(state.step), s = A.STEPS[Math.max(0, n - 1)];
      h += '<p class="lead">' + (n ? '第 ' + n + ' / ' + A.STEPS.length + ' 步：' + esc(s[0]) : '还没开始，点下面的“下一步”') + '</p>' + (n && s[1] ? '<p style="font-size:13px;color:#8b95a5;margin-top:-6px">' + esc(s[1]) + '</p>' : '') +
        '<button id="s-next" class="big">' + (n >= A.STEPS.length ? '已经拆完' : '下一步') + '</button>' +
        '<div class="chips"><button id="s-back">上一步</button><button id="s-all">全部拆完</button><button id="s-zero">合上</button></div><div id="s-list">';
      A.STEPS.forEach(function (st, i) { h += '<div class="step" data-i="' + (i + 1) + '"><em>' + (i + 1) + '</em><div>' + esc(st[0]) + '</div></div>'; });
      h += '</div>';
    }
    show(h); bindGo(); lastStep = Math.round(state.step);
    if (!step) {
      $('#e-step').addEventListener('click', function () { A.setMode('steps'); A.setStep(1); explodePanel(); });
      $('#c-label').addEventListener('click', function () { state.noLabels = !state.noLabels; explodePanel(); });
    } else {
      $('#e-all').addEventListener('click', function () { A.setMode('explode'); });
      $('#s-next').addEventListener('click', function () { A.setStep(state.step + 1); explodePanel(); });
      $('#s-back').addEventListener('click', function () { A.setStep(state.step - 1); explodePanel(); });
      $('#s-all').addEventListener('click', function () { A.setStep(A.STEPS.length); explodePanel(); });
      $('#s-zero').addEventListener('click', function () { A.setMode('home'); });
      panel.querySelectorAll('.step').forEach(function (d) { d.addEventListener('click', function () { A.setStep(+d.getAttribute('data-i')); explodePanel(); }); });
    }
  }

  /* ---------- 接口说明（viewer.html 的「前面板」在本产品里改成这个） ---------- */
  var PORTS = [['GOLD_PCIe金手指', 'pcie'], ['DARK_电源连接器', 'pwr'], ['GOLD_卡间互连金手指', 'ub']];      // 白皮书表 1-1 的三个接口
  var OTHERS = [['METAL_电源连接器针脚', 'pins'], ['METAL_挡板', 'brk'], ['DARK_外壳', 'vent'], ['LBL_铭牌', 'label']];
  function regIndex(n, k) { var p = P[n]; if (!p || !p.regions) return -1; for (var i = 0; i < p.regions.length; i++) if (p.regions[i].k === k) return i; return -1; }
  function kindsOf(p) { var seen = {}, list = []; (p.regions || []).forEach(function (r, i) { if (!seen[r.k]) { seen[r.k] = 1; list.push([r.k, i]); } }); return list; }
  var cur = null;                          // 接口说明场景里正在讲的那个接口
  function frontPanel() {
    var h = '<h2>接口说明</h2><p class="lead">白皮书表 1-1 列出的 3 个接口。点下面的名字，模型上会圈出来。</p><div class="chips"><button id="c-names">' + (state.showNames ? '隐藏部件名称' : '显示部件名称') + '</button></div>';
    if (cur && cur.p.regions && cur.p.regions[cur.i] && PN) { var kd = PN.kinds[cur.p.regions[cur.i].k]; h += '<div class="now"><b>' + esc(kd[0]) + '</b><p>' + esc(kd[1]) + '</p></div>'; }
    h += '<h4>接口（表 1-1）</h4>';
    PORTS.forEach(function (it, i) { var p = P[it[0]], r = regIndex(it[0], it[1]); if (p && r >= 0) h += '<div class="ops-it" data-p="' + it[0] + '" data-r="' + r + '"><span>' + (i + 1) + ' · ' + esc(PN.kinds[it[1]][0]) + '</span></div>'; });
    h += '<h4>其他部位</h4>';
    OTHERS.forEach(function (it) { var p = P[it[0]], r = regIndex(it[0], it[1]); if (p && r >= 0) h += '<div class="ops-it" data-p="' + it[0] + '" data-r="' + r + '"><span>' + esc(PN.kinds[it[1]][0]) + '</span></div>'; });
    show(h); bindNames();
    panel.querySelectorAll('.ops-it').forEach(function (d) {
      var p = P[d.getAttribute('data-p')], i = +d.getAttribute('data-r');
      d.addEventListener('click', function () { cur = { p: p, i: i }; if (state.sel) A.select(null); A.setHL(p, i); frontPanel(); });
      d.addEventListener('mouseenter', function () { A.setHL(p, i); });
      d.addEventListener('mouseleave', function () { if (cur) A.setHL(cur.p, cur.i); else A.setHL(null); });
    });
  }

  /* ---------- 找零件小游戏 ---------- */
  var QS = [
    ['请点出与 CPU 通信的金手指', /^GOLD_PCIe金手指$/, 'PCIe 5.0 x16 金手指，双向理论带宽 128GBps。'],
    ['请点出给整卡供电的接口', /^DARK_电源连接器$/, '12V 电源接口，最大 50A@12V，12 针。'],
    ['请点出用来 2 卡 / 4 卡互连的金手指', /^GOLD_卡间互连金手指$/, 'UB 灵衢总线金手指，2 卡互连双向 424GB/s。'],
    ['请点出这张卡的 AI 处理器', /^METAL_昇腾950PR芯片$/, '1 颗昇腾 950PR，1561 TFLOPS@mxFP4。'],
    ['请点出 84GB 的内存', /^DARK_HBM内存$/, 'HBM 内存，84GB、带宽 1.4TB/s、支持 ECC。'],
    ['请点出给芯片散热的齿片', /^METAL_散热齿$/, '散热齿：风冷被动散热，风沿卡长方向穿过。'],
    ['请点出电路板', /^PCB_主板$/, '主板，下沿伸出两组金手指。'],
    ['请点出 IO 支架（挡板）', /^METAL_挡板$/, '银色挡板，板上开有散热孔。']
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
    show('<h2>找零件 · 完成</h2><div class="score">' + s + ' / ' + QS.length + '</div><p>' + (s >= QS.length - 1 ? '太厉害了，你已经很了解 Atlas 150 的内部结构了。' : s >= QS.length / 2 ? '不错！再玩一次可以熟悉更多零件。' : '多用"拆开看"看几遍，下次一定能全对。') + '</p><div class="row"><button id="q-again">再来一局</button><button id="q-quit">退出</button></div>');
    $('#q-again').addEventListener('click', function () { quizPanel(); });
    $('#q-quit').addEventListener('click', quitQuiz);
  }

  /* ---------- 零件卡片 ---------- */
  function card(p, ri) {
    var real = p.dims.map(function (v) { return (v * 5).toFixed(0); }).join(' × '), regs = p.regions || [], list = PN ? kindsOf(p) : [];
    var h = '<button class="back ghost" id="c-back">← 返回</button><h2>' + esc(p.inf.name) + '</h2><h3>' + esc(p.inf.gn) + '</h3><p>' + esc(p.inf.desc) + '</p>' +
      '<p style="font-size:12px;color:#8b95a5">模型尺寸 ' + p.dims.map(function (v) { return v.toFixed(1); }).join(' × ') + ' mm（1:5）· 真机约 ' + real + ' mm</p>';
    if (ri != null && regs[ri] && PN) h += '<div class="now"><b>' + esc(PN.kinds[regs[ri].k][0]) + '</b><p>' + esc(PN.kinds[regs[ri].k][1]) + '</p></div>';
    if (list.length) h += '<h4>这一件上的接口（点一下定位）</h4>' + list.map(function (it) { return '<div class="ops-it" data-r="' + it[1] + '"><span>' + esc(PN.kinds[it[0]][0]) + '</span></div>'; }).join('');
    show(h + '<div class="row"><button id="b-focus">聚焦</button><button id="b-detach">拆下</button><button id="b-back">装回原位</button><button id="b-hide">隐藏</button></div><p style="color:#8b95a5;font-size:12px">按住这个零件可以直接拖动它。</p>');
    $('#c-back').addEventListener('click', function () { A.select(null); });
    panel.querySelectorAll('.ops-it').forEach(function (d) { var i = +d.getAttribute('data-r'); d.addEventListener('click', function () { A.setHL(p, i); card(p, i); }); d.addEventListener('mouseenter', function () { A.setHL(p, i); }); });
    $('#b-detach').addEventListener('click', function () { p.uT.copy(p.solo); A.toast('已拆下，可以继续拖动它', 'ok'); });
    $('#b-back').addEventListener('click', function () { p.uT.set(0, 0, 0); p.e = state.E; A.toast('已装回原位', 'ok'); });
    $('#b-focus').addEventListener('click', function () { A.select(p, true); });
    $('#b-hide').addEventListener('click', function () { p.vis = !p.vis; p.mesh.visible = p.vis; this.textContent = p.vis ? '隐藏' : '显示'; if (!p.vis) A.toast('已隐藏，再点「显示」可以恢复', 'ok'); });
  }

  function mode(m) {
    if (m !== 'front') cur = null;
    var key = m === 'steps' ? 'steps' : m;          // 分步拆解单独占一个按钮
    document.querySelectorAll('#modes button[data-mode]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === key); });
    if (state.quiz) { quizPanel(); return; }
    if (m === 'steps' || m === 'explode') explodePanel();
    else if (m === 'front') frontPanel();
    else if (state.sel) card(state.sel); else homePanel();
  }

  /* ---------- 顶部按钮：把共享骨架里的按钮改成这个产品适用的用途 ---------- */
  var BTN = { front: '接口说明', ops: '分步拆解' };
  Object.keys(BTN).forEach(function (k) {
    var b = document.querySelector('#modes button[data-mode="' + k + '"]'); if (!b) return;
    b.textContent = BTN[k]; if (k === 'ops') b.setAttribute('data-mode', 'steps');
  });
  var CARDS = { home: ['整机外观', '转着看一圈，点哪里看哪里'], explode: ['拆开看内部', '一键散开，' + NPARTS + ' 个零件逐层展开'], front: ['接口说明', '每个接口是什么、做什么用'], ops: ['分步拆解', '一步步拆开看'] };
  document.querySelectorAll('#start [data-go]').forEach(function (b) {
    var g = b.getAttribute('data-go');
    if (g === 'config') { b.style.display = 'none'; return; }                 // 这张卡没有可改的配置
    if (g === 'ops') b.setAttribute('data-go', 'steps');
    var c = CARDS[g]; if (!c) return;
    var t = b.querySelector('b'), s = b.querySelector('span'); if (t) t.textContent = c[0]; if (s) s.textContent = c[1];
  });
  var bc = $('#btn-config'); if (bc) bc.style.display = 'none';
  document.querySelectorAll('#modes button[data-mode]').forEach(function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-mode')); }); });
  $('#btn-start').addEventListener('click', function () { document.body.classList.add('start'); });
  document.querySelectorAll('#start [data-go]').forEach(function (b) { if (b.style.display !== 'none') b.addEventListener('click', function () { go(b.getAttribute('data-go')); }); });
  document.querySelectorAll('#views button').forEach(function (b) { b.addEventListener('click', function () { A.fitView(b.getAttribute('data-view')); }); });
  $('#btn-spin').addEventListener('click', function () { state.spin = !state.spin; state.spinPaused = false; syncTools(); });
  $('#btn-quiz').addEventListener('click', function () { if (state.quiz) quitQuiz(); else go('quiz'); });
  $('#btn-shot').addEventListener('click', function () { A.shot(); A.toast('已保存截图', 'ok'); });
  function syncTools() { [['#btn-quiz', state.quiz], ['#btn-spin', state.spin]].forEach(function (t) { var e = $(t[0]); if (e) e.classList.toggle('on', !!t[1]); }); }

  /* ---------- 爆炸图里的零件名称 ---------- */
  var LB = [
    ['展示底座', 'DARK_展示底座'], ['外壳', 'DARK_外壳'], ['外壳装饰线', 'WHITE_外壳装饰线'], ['散热齿', 'METAL_散热齿'], ['均热板', 'METAL_均热板'],
    ['昇腾 950PR', 'METAL_昇腾950PR芯片'], ['HBM 内存', 'DARK_HBM内存'], ['主板', 'PCB_主板'], ['PCIe 金手指', 'GOLD_PCIe金手指'], ['卡间互连金手指', 'GOLD_卡间互连金手指'],
    ['挡板', 'METAL_挡板'], ['挡板螺钉', 'METAL_挡板螺钉'], ['电源连接器', 'DARK_电源连接器'], ['电源连接器针脚', 'METAL_电源连接器针脚'], ['型号铭牌', 'LBL_铭牌']
  ];
  var labBox = $('#labels'), svg = $('#leaders'), NLAB = 20, labEls = [], labLn = [], labCi = [];
  for (var li = 0; li < NLAB; li++) {
    var d0 = el('div', 'lab'); labBox.appendChild(d0); labEls.push(d0);
    var l0 = document.createElementNS('http://www.w3.org/2000/svg', 'line'), c0 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    svg.appendChild(l0); svg.appendChild(c0); labLn.push(l0); labCi.push(c0);
  }
  var _v = new THREE.Vector3();
  function nameList() {                       // 部件名称：按名称去重
    var seen = {}, out = [];
    A.parts.forEach(function (p) {
      if (!p.vis || seen[p.inf.name]) return;
      seen[p.inf.name] = 1;
      var n = A.parts.filter(function (q) { return q.vis && q.inf.name === p.inf.name; }).length;
      out.push([p.inf.name + (n > 1 ? ' ×' + n : ''), p.n]);
    });
    return out;
  }
  function labels() {
    if (narrow()) {                             // 手机上不画引线，名称在底部抽屉的列表里
      for (var k = 0; k < NLAB; k++) { labEls[k].style.display = 'none'; labLn[k].style.display = 'none'; labCi[k].style.display = 'none'; }
      return;
    }
    var list = (state.mode === 'explode' && state.E > .5 && !state.noLabels) ? LB : (state.showNames && (state.mode === 'home' || state.mode === 'front') ? nameList() : null);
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
    (function () {                                  // 两侧均衡：太多的一侧把最靠近中线的挪过去
      var L = pts.filter(function (q) { return !q.right; }), R = pts.filter(function (q) { return q.right; });
      while (L.length > cap && R.length < pts.length - cap) { L.sort(function (a, b) { return b.x - a.x; }); var q = L.shift(); q.right = true; R.push(q); }
      while (R.length > cap && L.length < pts.length - cap) { R.sort(function (a, b) { return a.x - b.x; }); var q = R.shift(); q.right = false; L.push(q); }
    })();
    var mnx = 1e9, mxx = -1e9;                        // 模型在屏幕上的左右轮廓，标签不压住模型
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
      var edge = side === 'L' ? Math.min(Math.min.apply(null, xs) - 44, mnx - 16) : Math.max(Math.max.apply(null, xs) + 44, mxx + 16);   // 标签贴着模型放，引线才短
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
    region: function (p, i) { if (state.mode === 'front') { cur = { p: p, i: i }; frontPanel(); } else if (state.sel === p && (state.mode === 'home' || state.mode === 'explode' || state.mode === 'steps')) card(p, i); },
    frame: function () {
      labels(); syncTools();
      if (state.mode === 'steps' && panel.querySelector('#s-list')) {
        var rs = Math.round(state.step);
        if (rs !== lastStep) { explodePanel(); }
        panel.querySelectorAll('.step').forEach(function (d) { var i = +d.getAttribute('data-i'); d.classList.toggle('done', i <= Math.round(state.stepF)); d.classList.toggle('cur', i === Math.round(state.stepF)); });
        var b = $('#s-list'); if (b) { var c = b.querySelector('.step.cur'); if (c) b.scrollTop = c.offsetTop - b.offsetTop - 80; }
      }
      var o = $('#explode'); if (o && Math.round(state.E * 100) !== +o.value && state.mode !== 'steps') { o.value = Math.round(state.E * 100); $('#explode-val').textContent = o.value + '%'; }
    }
  };
  homePanel();
})();
