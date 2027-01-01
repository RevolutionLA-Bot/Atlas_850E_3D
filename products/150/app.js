/* Atlas 150 加速卡 互动模型 · 核心部分：场景、零件、动作、鼠标交互 */
(function () {
  'use strict';
  var M = window.MODEL, S = M.scale;
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }
  var POS = new Int16Array(b64(M.pos)), IDX = b64(M.idx);
  if (M.enc === 'd3e') {                      // 差分存储：顶点按分量差分，索引按零件逐元素差分
    for (var di = 3; di < POS.length; di++) POS[di] += POS[di - 3];
    var u8 = new Uint8Array(IDX);
    M.parts.forEach(function (rec) {
      var w = rec.big ? 4 : 2, n = rec.ni * 3, o = rec.ib, prev = 0, mod = w === 4 ? 4294967296 : 65536;
      for (var k = 0; k < n; k++) {
        var b = o + k * w, v = 0, m = 1;
        for (var q = 0; q < w; q++) { v += u8[b + q] * m; m *= 256; }
        v = (v + prev) % mod; prev = v;
        for (var q2 = 0; q2 < w; q2++) { u8[b + q2] = v % 256; v = Math.floor(v / 256); }
      }
    });
  }
  var V = function (x, y, z) { return new THREE.Vector3(x || 0, y || 0, z || 0); };

  /* ---------- 零件分类 ---------- */
  var GN = { shell: '外壳', cool: '散热', core: '芯片与主板', io: '接口与挡板', base: '展示底座' };
  function grp(n) {
    if (/^DARK_展示底座/.test(n)) return 'base';
    if (/^DARK_外壳$|^WHITE_外壳装饰线$/.test(n)) return 'shell';
    if (/^METAL_散热齿$|^METAL_均热板$/.test(n)) return 'cool';
    if (/^METAL_挡板|^DARK_电源连接器|^METAL_电源连接器针脚$|^LBL_铭牌$/.test(n)) return 'io';
    return 'core';
  }
  function gkey(n) { return grp(n); }
  var CAT = {
    METAL: { c: 0xb8bdc5, m: .82, r: .3, e: 1.1 }, DARK: { c: 0x141518, m: .35, r: .46, e: .8 }, PCB: { c: 0x16803f, m: .1, r: .6, e: .5 },
    WHITE: { c: 0xe9ebef, m: .2, r: .45, e: .9 }, GOLD: { c: 0xd9b23c, m: .9, r: .32, e: 1.1 }, LBL: { c: 0xd8dce3, m: .3, r: .4, e: .9 }
  };
  function cat(n) { return n.split('_')[0]; }
  var INFO = [
    [/^DARK_外壳$/, '外壳', '黑色外壳：顶板 + 两侧大面 + 卡尾端板，卡尾留出电源连接器窗口和出风窗口。真机上不可拆卸，模型里做成可以拿掉，方便看内部。'],
    [/^WHITE_外壳装饰线$/, '外壳装饰线', '外壳上的白色斜线装饰（按白皮书图 1-1 的图案做）。华为标志没有做。'],
    [/^METAL_散热齿$/, '散热齿', '风冷被动散热：散热齿沿卡长方向排列，风从挡板一侧吹向卡尾。整卡最大功耗 600W，25℃ 进风时需要 43CFM 风量、压降 622Pa。'],
    [/^METAL_均热板$/, '均热板', '压在 AI 处理器和 HBM 上方，把热量传给散热齿。'],
    [/^METAL_昇腾950PR芯片$/, '昇腾 950PR AI 处理器', '1 颗昇腾 950PR：1561 TFLOPS@mxFP4、804 TFLOPS@mxFP8、425 TFLOPS@FP16/BF16、804 TOPS@INT8。'],
    [/^DARK_HBM内存$/, 'HBM 内存', '84GB HBM，带宽 1.4TB/s，支持 ECC。'],
    [/^PCB_主板$/, '主板', '主板电路板，下沿伸出 PCIe 金手指和卡间互连金手指。'],
    [/^GOLD_PCIe金手指$/, 'PCIe 金手指', 'PCIe 5.0 x16，双向理论带宽 128GBps，用于与 CPU 之间的数据通信。Vendor ID 0x19E5，Device ID 0xD806。'],
    [/^GOLD_卡间互连金手指$/, '卡间互连金手指', 'UB 灵衢总线：2 卡互连 4×x4 端口、双向 424GB/s；4 卡互连 3×x4 端口、双向 318GB/s。'],
    [/^METAL_挡板$/, '挡板（IO 支架）', '银色挡板，板上开有散热孔。重量：白皮书表 3-1 写整卡 3.2kg（包含 IO 支架，不包含卡尾支撑件和互连板），彩页写 3.0kg，两处不一致，这里按原文记下。'],
    [/^METAL_挡板螺钉$/, '挡板螺钉', '固定挡板的两颗螺钉。'],
    [/^DARK_电源连接器$/, '电源连接器', '12V 电源接口，最大 50A@12V。12 针：1~6 为 12V，7~12 为 GND，针脚间距 3.00mm（白皮书图 3-1）。'],
    [/^METAL_电源连接器针脚$/, '电源连接器针脚', '12 个电源/地针 + S1~S4 四个预留管脚（CARD_PWR_STABLE / CARD_CBL_PRES / SENSE0 / SENSE1）。'],
    [/^LBL_铭牌$/, '型号铭牌', '卡尾端面上的 Atlas 150 字样。'],
    [/^DARK_展示底座$/, '展示底座', '模型的底座，真机没有。托住卡身，避开两组金手指。']
  ];
  function info(n) {
    var name = n, desc = '';
    for (var i = 0; i < INFO.length; i++) if (INFO[i][0].test(n)) { name = INFO[i][1]; desc = INFO[i][2]; break; }
    return { name: name, desc: desc, g: gkey(n), gn: GN[gkey(n)] };
  }

  /* ---------- 动作定义 ---------- */
  // 爆炸图：外壳整体上抬，散热齿和均热板向后，芯片和内存向前，挡板向左，卡尾连接器向右
  var REL = [
    [/^DARK_外壳$/, 0, 50, 20], [/^WHITE_外壳装饰线$/, 0, 50, 20],      // 往后 + 往上拿开：外壳在最上面，拿开才看得见里面
    [/^METAL_散热齿$/, 0, 14, 0], [/^METAL_均热板$/, 0, 12, 0],      // 往后抽出来：散热齿在主板下面，往后滑出
    [/^METAL_昇腾950PR芯片$/, 0, 0, 3], [/^DARK_HBM内存$/, 0, 0, 3],
    [/^GOLD_/, 0, 0, 8],
    [/^METAL_挡板$/, -10, 0, 0], [/^METAL_挡板螺钉$/, -16, 0, 0],
    [/^DARK_电源连接器$/, 10, 0, 0], [/^METAL_电源连接器针脚$/, 16, 0, 0], [/^LBL_铭牌$/, 22, 0, 0]
  ];
  var STEP_OF = [
    [/^DARK_外壳$|^WHITE_外壳装饰线$/, 1], [/^METAL_散热齿$|^METAL_均热板$/, 2],
    [/^METAL_昇腾950PR芯片$|^DARK_HBM内存$|^GOLD_/, 3],
    [/^METAL_挡板|^DARK_电源连接器|^METAL_电源连接器针脚$|^LBL_铭牌$/, 4]
  ];
  function rel(n) {
    for (var i = 0; i < REL.length; i++) if (REL[i][0].test(n)) return V(REL[i][1], REL[i][2], REL[i][3]);
    return V();
  }
  function solo(n) { return rel(n); }
  function moves(n) {
    var r = rel(n), at = 0;
    for (var i = 0; i < STEP_OF.length; i++) if (STEP_OF[i][0].test(n)) { at = STEP_OF[i][1]; break; }
    return at ? [{ at: at, v: r }] : [];
  }
  var STEPS = [
    ['拿掉外壳', '外壳和装饰线一起取下，露出散热齿'],
    ['取出散热齿和均热板', '风冷被动散热，风沿卡长方向穿过'],
    ['取出 AI 处理器、HBM 内存和金手指', '1 颗昇腾 950PR + 84GB HBM'],
    ['拆下挡板和卡尾的电源连接器', '12V 供电，最大 50A']
  ];

  /* ---------- 场景 ---------- */
  var canvas = document.getElementById('view');
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); }
  catch (e) { document.body.innerHTML = '<div id="loading">这台电脑的浏览器打不开 3D 画面，请换 Edge 或 Chrome 打开。</div>'; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(38, 1, 1, 6000);
  camera.up.set(0, 0, 1); camera.position.set(-70, -90, 60);
  var controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.target.set(29.5, 3.9, 13.7);
  controls.maxDistance = 900; controls.minDistance = 12; controls.maxPolarAngle = Math.PI * .92;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3040, .25));
  var key = new THREE.DirectionalLight(0xffffff, .8); key.position.set(60, -90, 160); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 20; key.shadow.camera.far = 500;
  key.shadow.camera.left = -140; key.shadow.camera.right = 140; key.shadow.camera.top = 140; key.shadow.camera.bottom = -140; key.shadow.bias = -.0006;
  scene.add(key);
  var fill = new THREE.DirectionalLight(0xbfd0ff, .18); fill.position.set(-120, 90, 60); scene.add(fill);
  var rim = new THREE.DirectionalLight(0xffd9b0, .35); rim.position.set(-40, 140, 100); scene.add(rim);
  // 柔光棚环境：让金属有反光、黑色外壳有层次
  var pmrem = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
  var sg = new THREE.SphereGeometry(60, 32, 16), sc = [], sp = sg.attributes.position;
  for (var si = 0; si < sp.count; si++) { var tt = Math.max(0, sp.getZ(si) / 60); sc.push(.05 + .30 * tt, .06 + .32 * tt, .08 + .36 * tt); }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  env.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })));
  [[0, 0, 55, 70, 70, 5, 0xffffff], [-50, 20, 25, 40, 70, 2.2, 0xcfe0ff], [50, -10, 20, 40, 70, 1.5, 0xffe6d0], [10, 55, 10, 60, 40, 1.2, 0xffffff]].forEach(function (b) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(b[3], b[4]), new THREE.MeshBasicMaterial({ color: new THREE.Color(b[6]).multiplyScalar(b[5]) }));
    m.position.set(b[0], b[1], b[2]); m.lookAt(0, 0, 0); env.add(m);
  });
  scene.environment = pmrem.fromScene(env, 0.03).texture;
  var GX = 29.5, GY = 3.9, GZ = -2.5;
  var ground = new THREE.Mesh(new THREE.CircleGeometry(260, 64), new THREE.ShadowMaterial({ opacity: .34 }));
  ground.rotation.x = Math.PI / 2; ground.position.set(GX, GY, GZ); ground.receiveShadow = true; scene.add(ground);
  var grid = new THREE.GridHelper(2000, 100, 0x5a6a98, 0x2a3450); grid.rotation.x = Math.PI / 2; grid.position.set(GX, GY, GZ - .2);
  grid.material.transparent = true; grid.material.opacity = .6; scene.add(grid);
  scene.fog = new THREE.Fog(0x0b0e14, 420, 1100);
  // 地面光晕：让模型像是站在展台上
  var cv = document.createElement('canvas'); cv.width = cv.height = 256; var cx = cv.getContext('2d');
  var gr = cx.createRadialGradient(128, 128, 8, 128, 128, 128); gr.addColorStop(0, 'rgba(130,155,205,0.60)'); gr.addColorStop(.45, 'rgba(70,92,135,0.26)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 256, 256);
  var pool = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  pool.position.set(GX, GY, GZ - .1); scene.add(pool);

  /* ---------- 载入零件 ---------- */
  var P = {}, parts = [];
  M.parts.forEach(function (rec) {
    var pos = new Float32Array(rec.nv * 3);
    for (var i = 0; i < rec.nv; i++) for (var k = 0; k < 3; k++) pos[i * 3 + k] = POS[(rec.vo + i) * 3 + k] * S;
    var idx = rec.big ? new Uint32Array(IDX, rec.ib, rec.ni * 3) : new Uint16Array(IDX, rec.ib, rec.ni * 3);
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); geo.computeBoundingBox();
    var c = CAT[cat(rec.name)] || CAT.METAL;
    var mat = new THREE.MeshStandardMaterial({ color: c.c, metalness: c.m, roughness: c.r, flatShading: true, envMapIntensity: c.e || .8, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    var mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
    var b = rec.bb, ctr = V((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
    var p = {
      n: rec.name, mesh: mesh, rec: rec, ctr: ctr, dims: [b[3] - b[0], b[4] - b[1], b[5] - b[2]], alt: false, inf: info(rec.name),
      rel: rel(rec.name), solo: solo(rec.name), moves: moves(rec.name), e: 0, eC: 0, u: V(), uT: V(), cur: V(), tgt: V(), vis: true
    };
    parts.push(p); P[rec.name] = p;
  });
  var visible = function () { return parts.filter(function (p) { return p.vis; }); };

  /* ---------- 接口着色与说明区域（坐标来自 panel.js，和建模脚本同一套常量） ---------- */
  var PN = window.PANEL;
  function matsOf(p) { return Array.isArray(p.mesh.material) ? p.mesh.material : [p.mesh.material]; }
  function tint(p) {
    var regs = PN && PN.parts[p.n];
    if (!regs) return;
    var g = p.mesh.geometry, pos = g.attributes.position.array, idx = g.index.array, nt = idx.length / 3, tc = new Uint8Array(nt), E = 1e-3, i, t;
    for (t = 0; t < nt; t++) {
      var a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
      var x = (pos[a] + pos[b] + pos[c]) / 3, y = (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, z = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3;
      for (i = 0; i < regs.length; i++) { var r = regs[i].b; if (x >= r[0] - E && x <= r[3] + E && y >= r[1] - E && y <= r[4] + E && z >= r[2] - E && z <= r[5] + E) { tc[t] = i + 1; break; } }
    }
    var kinds = [null], used = {}, q;
    for (t = 0; t < nt; t++) if (tc[t]) { var k = regs[tc[t] - 1].k; if (!(k in used)) { used[k] = kinds.length; kinds.push(k); } }
    var qOf = function (t2) { return tc[t2] ? used[regs[tc[t2] - 1].k] : 0; }, order = new Int32Array(nt), w = 0, np = [], ni = new Uint32Array(idx.length), vm = {};
    for (q = 0; q < kinds.length; q++) for (t = 0; t < nt; t++) if (qOf(t) === q) order[w++] = t;
    for (t = 0; t < nt; t++) for (var j = 0; j < 3; j++) {
      var v = idx[order[t] * 3 + j], key = v * 64 + qOf(order[t]), nv = vm[key];
      if (nv === undefined) { nv = vm[key] = np.length / 3; np.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); }
      ni[t * 3 + j] = nv;
    }
    var ng = new THREE.BufferGeometry(), base = p.mesh.material, mm = [base], start = 0;
    ng.setAttribute('position', new THREE.BufferAttribute(new Float32Array(np), 3)); ng.setIndex(new THREE.BufferAttribute(ni, 1));
    base.userData.em = 0; base.userData.ei = 0;
    if (PN.base && PN.base[p.n]) { var bs = PN.base[p.n]; base.color.setHex(bs[0]); base.metalness = bs[1]; base.roughness = bs[2]; base.envMapIntensity = bs[3]; }
    for (q = 1; q < kinds.length; q++) {
      var d = PN.mats[kinds[q]], mt = base.clone();
      mt.color.setHex(d.c); mt.metalness = d.m; mt.roughness = d.r; mt.envMapIntensity = d.e; mt.userData.em = d.em || 0; mt.userData.ei = d.ei || 0; mt.userData.keep = 1; mt.emissive.setHex(d.em || 0); mt.emissiveIntensity = d.ei || 0;
      mm.push(mt);
    }
    for (q = 0; q < kinds.length; q++) { var cnt = 0; for (t = 0; t < nt; t++) if (qOf(order[t]) === q) cnt++; if (cnt) ng.addGroup(start, cnt * 3, q); start += cnt * 3; }
    ng.computeBoundingSphere(); ng.computeBoundingBox();
    p.mesh.geometry = ng; p.mesh.material = mm; p.regions = regs;
  }
  parts.forEach(tint);
  function regionAt(p, pt) {
    if (!p.regions || !pt) return null;
    var x = pt.x - p.cur.x, y = pt.y - p.cur.y, z = pt.z - p.cur.z;
    for (var i = 0; i < p.regions.length; i++) { var r = p.regions[i].b; if (x >= r[0] - .02 && x <= r[3] + .02 && y >= r[1] - .02 && y <= r[4] + .02 && z >= r[2] - .02 && z <= r[5] + .02) return i; }
    return null;
  }
  var hl = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffc233 }));
  hl.visible = false; scene.add(hl); var hlT = null;
  function setHL(p, i) {
    if (!p || i == null || !p.regions || !p.regions[i]) { hl.visible = false; hlT = null; return; }
    var r = p.regions[i].b; hlT = { p: p, i: i };
    hl.scale.set(r[3] - r[0] + .4, r[4] - r[1] + .4, r[5] - r[2] + .4); hl.visible = true;
  }

  /* ---------- 状态 ---------- */
  var state = { mode: 'home', E: 0, step: 0, stepF: 0, spin: false, sel: null, hover: null, noLabels: false, showNames: false };
  function setMode(m) {
    state.mode = m;
    if (m === 'home') state.E = 0; else if (m === 'explode') state.E = 1; else if (m !== 'steps') state.E = 0;
    parts.forEach(function (p) { p.e = state.E; });
    if (m !== 'steps') state.stepF = state.step = 0;
    var base = P['DARK_展示底座'];                     // 讲接口时把底座拿掉，才看得见下沿的金手指
    if (base) { base.vis = m !== 'front'; base.mesh.visible = base.vis; }
    var ex = document.getElementById('explode');
    ex.value = Math.round(state.E * 100); document.getElementById('explode-val').textContent = Math.round(state.E * 100) + '%';
    document.querySelectorAll('#modes button[data-mode]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === (m === 'steps' ? 'explode' : m)); });
    ex.disabled = m === 'steps';
    parts.forEach(paint);
    if (APP.ui) APP.ui.mode(m);
    if (m === 'steps') { ex.value = 0; document.getElementById('explode-val').textContent = '—'; fitGoal(); }
    else if (m === 'front') fitView('io');
    else fitGoal();
  }
  function resetAll() {
    parts.forEach(function (p) { p.e = 0; p.uT.set(0, 0, 0); p.u.set(0, 0, 0); p.vis = true; p.mesh.visible = true; });
    state.step = state.stepF = 0; select(null);
    state.noLabels = false; state.spin = state.spinPaused = false;
    setMode('home'); fitView('iso'); toast('已恢复装配状态');
  }

  /* ---------- 相机 ---------- */
  var camT = null, _box = new THREE.Box3();
  function sceneBox(list) {
    var b = new THREE.Box3(), lo = V(), hi = V();
    (list || visible()).forEach(function (p) {
      lo.copy(p.ctr).sub(V(p.dims[0] / 2, p.dims[1] / 2, p.dims[2] / 2)).add(p.cur); hi.copy(p.ctr).add(V(p.dims[0] / 2, p.dims[1] / 2, p.dims[2] / 2)).add(p.cur);
      _box.set(lo, hi); b.union(_box);
    });
    return b.isEmpty() ? new THREE.Box3(V(0, 0, 0), V(59, 8, 27)) : b;
  }
  function flyTo(center, dist, dir) {
    dir = dir || camera.position.clone().sub(controls.target).normalize();
    camT = { c0: controls.target.clone(), c1: center.clone(), p0: camera.position.clone(), p1: center.clone().add(dir.multiplyScalar(dist)), t: 0 };
  }
  function fitView(name, list) {
    var D = { iso: V(-.7, -1, .55), front: V(0, -1, .15), rear: V(0, 1, .15), left: V(-1, 0, .15), right: V(1, 0, .15), top: V(0, -.01, 1), io: V(.8, -.8, -.45) };          // 接口说明：从卡尾斜下方看，电源接口和两组金手指都露在外面
    var b = sceneBox(list), c = b.getCenter(V()), s = b.getSize(V());
    flyTo(c, s.length() / 2 * 1.06 / Math.sin(camera.fov * Math.PI / 360), (D[name] || D.iso).clone().normalize());
    document.querySelectorAll('#views button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-view') === name); });
  }
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  /* ---------- 选择、高亮 ---------- */
  var edgeMat = new THREE.LineBasicMaterial({ color: 0xff4136 }), edges = null;
  function setEdges(p) {
    if (edges) { scene.remove(edges); edges = null; }
    if (!p) return;
    if (!p.edgeGeo) p.edgeGeo = new THREE.EdgesGeometry(p.mesh.geometry, 30);
    edges = new THREE.LineSegments(p.edgeGeo, edgeMat); scene.add(edges);
  }
  function paint(p) {
    if (!p) return;
    var on = p === state.sel, hv = p === state.hover;
    matsOf(p).forEach(function (m) {
      var keep = m.userData.keep, em = m.userData.em || 0, ei = m.userData.ei || 0;   // 接口自己的颜色在选中、悬停时保持不变
      if (on) { m.emissive.setHex(keep ? em : 0xe1251b); m.emissiveIntensity = keep ? Math.max(ei, .06) : .22; }
      else if (hv) { m.emissive.setHex(keep ? em : 0xffffff); m.emissiveIntensity = keep ? Math.max(ei, .1) : .14; }
      else { m.emissive.setHex(em); m.emissiveIntensity = ei; }
    });
  }
  function select(p, fly) {
    var old = state.sel; state.sel = p; paint(old); paint(p); setEdges(p); setHL(null);
    if (APP.ui) APP.ui.select(p);
    if (p && fly) { var d = Math.max(p.dims[0], p.dims[1], p.dims[2]); flyTo(p.ctr.clone().add(p.cur), d * 2.6 / Math.tan(camera.fov * Math.PI / 360)); }
  }
  function frameBox(p) { return new THREE.Box3(p.ctr.clone().sub(V(p.dims[0] / 2, p.dims[1] / 2, p.dims[2] / 2)).add(p.cur), p.ctr.clone().add(V(p.dims[0] / 2, p.dims[1] / 2, p.dims[2] / 2)).add(p.cur)); }

  /* ---------- 鼠标：悬停、点击、拖动 ---------- */
  var ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), drag = null, down = null, lastMove = 0, mx = 0, my = 0, hasMouse = false, hitPt = null;
  function cast(e, list) {
    mouse.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    var hit = ray.intersectObjects((list || visible()).map(function (p) { return p.mesh; }), false)[0];
    hitPt = hit ? hit.point : null;
    return hit ? parts.filter(function (p) { return p.mesh === hit.object; })[0] : null;
  }
  function planePoint(e, plane) {
    mouse.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    var v = V(); return ray.ray.intersectPlane(plane, v) ? v : null;
  }
  canvas.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    var p = cast(e);
    if (p && p === state.sel) {
      var n = camera.position.clone().sub(controls.target).normalize(), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, p.ctr.clone().add(p.cur));
      drag = { p: p, start: p.uT.clone(), plane: pl, pt: planePoint(e, pl), sx: e.clientX, sy: e.clientY, moved: false };
      controls.enabled = false; try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    } else down = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', function (e) {
    mx = e.clientX; my = e.clientY; hasMouse = true;
    if (drag) {
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;   // 移动超过 5 像素才算拖动
      drag.moved = true;
      var q = planePoint(e, drag.plane); if (!q || !drag.pt) return;
      var u = drag.start.clone().add(q.sub(drag.pt));
      if (e.shiftKey) { var a = [Math.abs(u.x), Math.abs(u.y), Math.abs(u.z)], k = a.indexOf(Math.max(a[0], a[1], a[2])); u.set(k === 0 ? u.x : 0, k === 1 ? u.y : 0, k === 2 ? u.z : 0); }
      drag.p.uT.copy(u); drag.p.u.copy(u); tip(e, drag.p);
    }
  });
  canvas.addEventListener('pointerup', function (e) {
    var was = drag;
    if (drag) { drag = null; controls.enabled = true; }
    if (was) { if (was.moved) return; }
    else { if (!down) return; var moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (moved > 5) return; }
    var p = cast(e);
    if (state.mode === 'front' && p && p.regions) {      // 讲接口：点接口只圈出这个接口，不把整个零件选中
      var fi = regionAt(p, hitPt);
      if (fi != null) { setHL(p, fi); if (APP.ui) APP.ui.region(p, fi); return; }
    }
    select(p, p && e.detail === 2);
    if (p && hitPt) { var ri = regionAt(p, hitPt); setHL(p, ri); if (APP.ui) APP.ui.region(p, ri); }
  });
  canvas.addEventListener('pointerleave', function () { if (state.hover) { var h = state.hover; state.hover = null; paint(h); } document.getElementById('tip').style.display = 'none'; });
  canvas.addEventListener('dblclick', function (e) { var p = cast(e); if (p) select(p, true); });
  function tip(e, p) {
    var t = document.getElementById('tip'), inf = info(p.n), ri = regionAt(p, hitPt), rn = ri != null && PN ? PN.kinds[p.regions[ri].k][0] : '';
    t.textContent = (rn ? rn + ' · ' : '') + inf.name + ' · ' + inf.gn + (p === state.sel ? '（拖动可挪动）' : '');
    t.style.left = (e.clientX + 14) + 'px'; t.style.top = (e.clientY + 16) + 'px'; t.style.display = 'block';
  }

  /* ---------- 键盘 ---------- */
  window.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' || document.body.classList.contains('start')) return;
    if (e.code === 'Escape') select(null);
    else if (e.code === 'Space') {
      e.preventDefault();
      if (state.spin) { state.spinPaused = !state.spinPaused; toast(state.spinPaused ? '已定住，再按空格继续旋转' : '继续旋转'); }
      else setMode(state.mode === 'explode' ? 'home' : 'explode');
    }
    else if (e.code === 'KeyR') { parts.forEach(function (p) { p.uT.set(0, 0, 0); }); fitView('iso'); }
  });

  /* ---------- 主循环 ---------- */
  var clock = new THREE.Clock(), _t = V(), _g = V();
  function target(p) {
    _t.set(0, 0, 0);
    if (state.mode === 'steps') { p.moves.forEach(function (m) { var w = Math.max(0, Math.min(1, state.stepF - m.at + 1)); if (w > 0) _t.addScaledVector(m.v, w); }); }
    else _t.copy(p.rel).multiplyScalar(p.eC);
    return _t.add(p.u);
  }
  function goal(p) {                        // 零件将要去的位置（用来提前调整镜头）
    _g.set(0, 0, 0);
    if (state.mode === 'steps') { p.moves.forEach(function (m) { if (m.at <= state.step) _g.add(m.v); }); }
    else _g.copy(p.rel).multiplyScalar(p.e);
    return _g.add(p.uT);
  }
  function fitGoal() {
    var b = new THREE.Box3();
    visible().forEach(function (p) {
      var c = p.ctr.clone().add(goal(p)), d = V(p.dims[0] / 2, p.dims[1] / 2, p.dims[2] / 2);
      _box.set(c.clone().sub(d), c.clone().add(d)); b.union(_box);
    });
    var s = b.getSize(V()); flyTo(b.getCenter(V()), s.length() / 2 * 1.06 / Math.sin(camera.fov * Math.PI / 360));
  }
  var fitTimer = null;
  function fitSoon() { clearTimeout(fitTimer); fitTimer = setTimeout(fitGoal, 380); }
  function setStep(s) { state.step = Math.max(0, Math.min(STEPS.length, s)); fitGoal(); }
  function setExplode(v) {
    var m = v > 0 ? 'explode' : 'home';
    if (state.mode !== m) setMode(m);
    state.E = v; parts.forEach(function (p) { p.e = v; });
    fitSoon();
  }
  var toastTimer = null;
  function toast(msg, cls) {
    var t = document.getElementById('toast'); t.textContent = msg; t.className = 'show' + (cls ? ' ' + cls : '');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.className = ''; }, 1800);
  }
  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), .05), k = 1 - Math.pow(.002, dt);
    if (state.spin && !state.spinPaused && !drag && !camT) { var v = camera.position.clone().sub(controls.target); v.applyAxisAngle(V(0, 0, 1), dt * .35); camera.position.copy(controls.target).add(v); }
    state.stepF += (state.step - state.stepF) * k;
    parts.forEach(function (p) {
      p.eC += (p.e - p.eC) * k; p.u.lerp(p.uT, k);
      p.tgt.copy(target(p)); p.cur.lerp(p.tgt, k);
      p.mesh.position.copy(p.cur);
    });
    if (camT) {
      camT.t = Math.min(1, camT.t + dt / .9); var s = camT.t < .5 ? 2 * camT.t * camT.t : -1 + (4 - 2 * camT.t) * camT.t;
      controls.target.lerpVectors(camT.c0, camT.c1, s); camera.position.lerpVectors(camT.p0, camT.p1, s);
      if (camT.t >= 1) camT = null;
    }
    controls.update();
    if (edges && state.sel) edges.position.copy(state.sel.mesh.position);
    if (hlT) { var hr = hlT.p.regions[hlT.i].b, hc = hlT.p.cur; hl.position.set((hr[0] + hr[3]) / 2 + hc.x, (hr[1] + hr[4]) / 2 + hc.y, (hr[2] + hr[5]) / 2 + hc.z); }
    var now = performance.now();
    if (hasMouse && !drag && !down && now - lastMove > 90) {
      lastMove = now; var h = cast({ clientX: mx, clientY: my });
      if (h !== state.hover) { var o = state.hover; state.hover = h; paint(o); paint(h); canvas.style.cursor = h ? (h === state.sel ? 'move' : 'pointer') : 'grab'; }
      var t = document.getElementById('tip'); if (h && APP.ui && APP.ui.hoverTree) { APP.ui.hoverTree(h); t.style.display = 'block'; tip({ clientX: mx, clientY: my }, h); } else { t.style.display = 'none'; if (APP.ui) APP.ui.hoverTree(null); }
    }
    if (APP.ui) APP.ui.frame();
    renderer.render(scene, camera);
  }

  fitView('iso');
  window.APP = {
    parts: parts, P: P, state: state, STEPS: STEPS, info: info, grp: grp, GN: GN,
    setMode: setMode, resetAll: resetAll, fitView: fitView, flyTo: flyTo, select: select, toast: toast, sceneBox: sceneBox, frameBox: frameBox,
    setExplode: setExplode, setStep: setStep, paint: paint, fitGoal: fitGoal,
    shot: function () { renderer.render(scene, camera); var a = document.createElement('a'); a.download = 'Atlas150_' + Date.now() + '.png'; a.href = canvas.toDataURL('image/png'); a.click(); },
    project: function (v) { var q = v.clone().project(camera); return [(q.x + 1) / 2 * window.innerWidth, (1 - q.y) / 2 * window.innerHeight]; },
    __render: function () { renderer.render(scene, camera); },
    settle: function () { parts.forEach(function (p) { p.eC = p.e; p.u.copy(p.uT); p.cur.copy(target(p)); }); state.stepF = state.step; if (camT) { controls.target.copy(camT.c1); camera.position.copy(camT.p1); camT = null; } controls.update(); },
    cam: function () { return { p: camera.position.toArray().map(Math.round), t: controls.target.toArray().map(Math.round) }; },
    pick: function (x, y) { var p = cast({ clientX: x, clientY: y }); return p ? p.n : null; },
    pickR: function (x, y) { var p = cast({ clientX: x, clientY: y }), i = p ? regionAt(p, hitPt) : null; return { n: p ? p.n : null, k: i != null ? p.regions[i].k : null }; },
    setHL: setHL, regions: function (n) { return P[n] && P[n].regions ? P[n].regions.map(function (r) { return r.k; }) : null; },
    ui: null
  };
  document.getElementById('explode').addEventListener('input', function (e) { setExplode(e.target.value / 100); document.getElementById('explode-val').textContent = e.target.value + '%'; });
  document.getElementById('btn-reset').addEventListener('click', resetAll);
  renderer.render(scene, camera);
  var ldEl = document.getElementById('loading'); if (ldEl) ldEl.remove();
  animate();
})();
