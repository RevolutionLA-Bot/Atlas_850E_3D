/* Atlas 950 SuperPoD 液冷超节点 · 核心部分：场景、零件、爆炸图、鼠标交互（无抽屉、无换件） */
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
  var GN = { A: '计算柜', B: '灵衢互联柜', F: '展示底座' };
  var CAT = {
    METAL: { c: 0xb8bdc5, m: .82, r: .3, e: 1.1 }, DARK: { c: 0x141518, m: .35, r: .46, e: .8 }, PCB: { c: 0x16803f, m: .1, r: .6, e: .5 },
    WHITE: { c: 0xe9ebef, m: .2, r: .45, e: .9 }, PSU: { c: 0xa6aeb8, m: .6, r: .36, e: 1.0 }, HDD: { c: 0x202429, m: .4, r: .45, e: .6 },
    LBL: { c: 0xf2f4f7, m: .1, r: .5, e: .8 }, GREEN: { c: 0x2fd67c, m: .1, r: .5, e: .5 }, BLUE: { c: 0x2f6fd0, m: .55, r: .35, e: .9 },
    RED: { c: 0xd0342c, m: .55, r: .35, e: .9 }, COPPER: { c: 0xc77b3a, m: .9, r: .28, e: 1.1 }, FAN: { c: 0x1c1f24, m: .35, r: .5, e: .7 }
  };
  function cat(n) { return n.split('_')[0]; }
  var INFO = [
    [/^DARK_展示底座$/, '展示底座', '模型的底座，真机没有。两个柜子并排放在上面。'],
    [/^LBL_底座铭牌$/, '底座铭牌', '底座正面的铭牌。'],
    [/^METAL_计算柜机柜$/, '计算柜机柜', '44OU 液冷机柜，2250 × 600 × 1400 mm（高 × 宽 × 深，不含前后门）。两侧墙带散热槽。'],
    [/^METAL_灵衢互联柜机柜$/, '灵衢互联柜机柜', '44OU 液冷机柜，2250 × 600 × 1400 mm（高 × 宽 × 深，不含前后门）。'],
    [/后门$/, '机柜后门', '带通风槽的后门。模型里做成可以隐藏，方便看机柜后部的 Manifold 和 Busbar。'],
    [/^METAL_电源框机箱/, '电源框机箱', '2OU 电源框机箱，位于机柜最上方。计算柜 3 个（最上层是主电源框，其余是扩展电源框），灵衢互联柜 1 个。'],
    [/^PSU_电源模块组/, '电源模块组（6 个）', '一个电源框里最多 6 个电源模块：6kW@200V AC、6.6kW@220V AC，输出 54V DC。计算柜共 18 个，整机柜 N+1 冗余。'],
    [/^DARK_RM310/, '机柜管理主模块 RM310', '提供机柜管理功能（资产管理、功耗管理、电源系统管理）和机柜传感器监控，装在主电源框里。'],
    [/^DARK_RME10/, '机柜管理扩展模块 RME10', '通过 CAN 总线与主电源框相连，辅助 RM310 完成电源系统管理，装在扩展电源框里。'],
    [/^PCB_灵衢管理刀片$/, '灵衢管理刀片', '1OU 半宽刀片（43.4 × 245.8 × 722.6 mm），独立风冷。通过 PoDManager 实现对灵衢互联刀片、CPU 计算刀片、NPU 计算刀片及灵衢 IO 转换刀片的带外统一汇聚管理。'],
    [/^PCB_灵衢管理刀片转接板$/, '灵衢管理刀片转接板', '无源单板，含 2 个 UBCDD 连接器和 1 个 SFP 连接器，实现灵衢管理刀片主备间通信和到机柜管理主模块 RM310 的通信。'],
    [/^METAL_灵衢互联刀片/, '灵衢互联刀片', '竖插在机柜后面板 4 个槽位（编号 61~64），1018 × 79.3 × 370 mm，全液冷。前面板朝后：8 个 800G OSFP-RHS 光口（PIC1~PIC8）、Mgmt、ETH、串口、Manifold 供回水口；后面板朝前：18 个 Phoenix 连接器对接柜内 18 台刀片。每台提供 2 个平面接口，4 台共 8 个平面。'],
    [/^DARK_半宽假面板$/, '半宽假面板', '与灵衢管理刀片同槽位（36OU）右侧的半宽假面板。'],
    [/^METAL_CPU计算刀片/, 'CPU 计算刀片', '每台 2 颗鲲鹏 950 CPU。计算柜共 8 台，整机柜支持 16 颗鲲鹏 950。'],
    [/^METAL_NPU计算刀片/, 'NPU 计算刀片', '每台 8 颗昇腾 950DT。计算柜共 8 台，整机柜支持 64 颗昇腾 950DT。'],
    [/^METAL_灵衢IO转换刀片/, '灵衢 IO 转换刀片', 'CPU 通过灵衢 IO 转换刀片里的互联芯片连接 UB 网卡。计算柜集成 2 台，每台支持 8 个或 16 个 UB 网卡。'],
    [/^METAL_灵衢互联设备/, '灵衢互联设备', '5OU 灵衢互联设备，灵衢互联柜内 4 台，整机柜共支持 512 个 800G OSFP-RHS 光口连接器。'],
    [/^DARK_2OU假面板/, '2OU 假面板', '空槽位用它封住风道。'],
    [/^DARK_5OU假面板/, '5OU 假面板', '空槽位用它封住风道。'],
    [/^DARK_1OU假面板/, '1OU 假面板', '空槽位用它封住风道。'],
    [/^METAL_1OU穿线面板$/, '1OU 穿线面板', '机柜最下层的穿线面板。'],
    [/^BLUE_Manifold供水管/, 'Manifold 供水管', '二次侧工质液从供水管接口流入机柜，带走刀片内冷板位置关键元器件的热量。计算柜有 18 对 1/2 寸盲插快接头。'],
    [/^RED_Manifold回水管/, 'Manifold 回水管', '高温液体从回水管接口流出机柜。'],
    [/^COPPER_Busbar/, 'Busbar 铜排', '机柜顶部电源框通过软铜排与 Busbar 对接，Busbar 输出 54V DC，通过鸭嘴连接器给各刀片供电。'],
    [/^METAL_接水盘/, '接水盘', '机柜底部的接水盘，配合漏液检测绳使用。'],
    [/^DARK_环境监控模块EMM10/, '环境监控模块 EMM10', '连接漏液检测绳、温度传感器、门禁传感器，配合 RM310 完成漏液检测、环境温度监控和门禁检测。']
  ];
  var NUM = [/^METAL_(?:CPU计算刀片|NPU计算刀片|灵衢IO转换刀片|灵衢互联设备|灵衢互联刀片|电源框机箱)(\d)$/, /^PSU_电源模块组(\d)$/, /^DARK_(?:2OU|5OU|1OU)假面板(\d)$/];
  function gkey(bb) { return bb[0] > 125 ? 'B' : (bb[3] < 125 ? 'A' : 'F'); }
  function info(n, bb) {
    var name = n, desc = '', i;
    for (i = 0; i < INFO.length; i++) if (INFO[i][0].test(n)) { name = INFO[i][1]; desc = INFO[i][2]; break; }
    for (i = 0; i < NUM.length; i++) { var m = NUM[i].exec(n); if (m) { name += ' ' + m[1]; break; } }
    var g = bb ? gkey(bb) : 'A';
    return { name: name, desc: desc, g: g, gn: GN[g] };
  }

  /* ---------- 爆炸图：每个零件沿自己的装配方向移开，竖直方向按槽位拉开 ---------- */
  function rel(n, c) {
    var r = V(), zc = (c.z - 225) * 0.28;
    if (/^DARK_展示底座$|^LBL_底座铭牌$/.test(n)) { r.z = -45; return r; }
    if (/机柜$/.test(n)) return r;
    if (/后门$/.test(n)) { r.y = 75; return r; }
    if (/^BLUE_|^RED_|^COPPER_/.test(n)) { r.y = 38; r.z = zc * 0.35; return r; }
    if (/^METAL_接水盘/.test(n)) { r.y = 38; r.z = -28; return r; }
    if (/EMM10/.test(n)) { r.y = 38; r.x = c.x > 125 ? 22 : -22; return r; }
    if (/^METAL_灵衢互联刀片/.test(n)) { r.y = 62; return r; }
    if (/^PCB_灵衢管理刀片转接板/.test(n)) { r.y = 62; return r; }
    if (/^PSU_电源模块组|^DARK_RM310|^DARK_RME10/.test(n)) { r.y = -100; r.z = zc; return r; }
    if (/^METAL_电源框机箱/.test(n)) { r.y = -58; r.z = zc; return r; }
    if (/假面板\d*$|穿线面板$/.test(n)) { r.y = -115; r.z = zc; return r; }
    r.y = -62; r.z = zc;
    return r;
  }
  function solo(n) {
    if (/^DARK_展示底座$|^LBL_底座铭牌$/.test(n)) return V(0, 0, -40);
    if (/后门$|^BLUE_|^RED_|^COPPER_|^METAL_接水盘|EMM10|^METAL_灵衢互联刀片|^PCB_灵衢管理刀片转接板/.test(n)) return V(0, 45, 0);
    if (/机柜$/.test(n)) return V(0, 0, 60);
    return V(0, -45, 0);
  }

  /* ---------- 场景 ---------- */
  var canvas = document.getElementById('view');
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); }
  catch (e) { document.body.innerHTML = '<div id="loading">这台电脑的浏览器打不开 3D 画面，请换 Edge 或 Chrome 打开。</div>'; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(38, 1, 1, 8000);
  camera.up.set(0, 0, 1); camera.position.set(520, -560, 520);
  var controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.target.set(125, 138, 222);
  controls.maxDistance = 3200; controls.minDistance = 40; controls.maxPolarAngle = Math.PI * .92;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3040, .25));
  var key = new THREE.DirectionalLight(0xffffff, .8); key.position.set(380, -520, 820); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 100; key.shadow.camera.far = 2600;
  key.shadow.camera.left = -560; key.shadow.camera.right = 560; key.shadow.camera.top = 560; key.shadow.camera.bottom = -560; key.shadow.bias = -.0006;
  scene.add(key);
  var fill = new THREE.DirectionalLight(0xbfd0ff, .18); fill.position.set(-400, 300, 200); scene.add(fill);
  var rim = new THREE.DirectionalLight(0xffd9b0, .35); rim.position.set(-140, 520, 380); scene.add(rim);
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
  var ground = new THREE.Mesh(new THREE.CircleGeometry(900, 64), new THREE.ShadowMaterial({ opacity: .34 }));
  ground.rotation.x = Math.PI / 2; ground.position.set(125, 138, -6.1); ground.receiveShadow = true; scene.add(ground);
  var grid = new THREE.GridHelper(6000, 300, 0x5a6a98, 0x2a3450); grid.rotation.x = Math.PI / 2; grid.position.set(125, 138, -6.3);
  grid.material.transparent = true; grid.material.opacity = .6; scene.add(grid);
  scene.fog = new THREE.Fog(0x0b0e14, 1600, 4200);
  var cv = document.createElement('canvas'); cv.width = cv.height = 256; var cx = cv.getContext('2d');
  var gr = cx.createRadialGradient(128, 128, 8, 128, 128, 128); gr.addColorStop(0, 'rgba(130,155,205,0.60)'); gr.addColorStop(.45, 'rgba(70,92,135,0.26)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 256, 256);
  var pool = new THREE.Mesh(new THREE.PlaneGeometry(1700, 1700), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  pool.position.set(125, 138, -6.2); scene.add(pool);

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
    var inf = info(rec.name, b);
    var p = {
      n: rec.name, mesh: mesh, rec: rec, ctr: ctr, dims: [b[3] - b[0], b[4] - b[1], b[5] - b[2]], inf: inf, g: inf.g,
      rel: rel(rec.name, ctr), solo: solo(rec.name), e: 0, eC: 0, u: V(), uT: V(), cur: V(), tgt: V(), vis: true
    };
    parts.push(p); P[rec.name] = p;
  });
  var visible = function () { return parts.filter(function (p) { return p.vis; }); };

  /* ---------- 接口着色：按建模脚本落盘的区域，把面板、接口、指示灯分开上色 ---------- */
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
  var state = { mode: 'home', E: 0, xray: false, spin: false, labels: false, quiz: false, sel: null, hover: null };
  function setMode(m) {
    if (m === 'ops' || m === 'config') m = 'front';          // 本产品没有抽屉和换件：这两个按钮改作「接口说明」
    state.mode = m;
    state.E = m === 'explode' ? 1 : 0;
    parts.forEach(function (p) { p.e = state.E; });
    document.getElementById('explode').value = Math.round(state.E * 100);
    document.getElementById('explode-val').textContent = Math.round(state.E * 100) + '%';
    document.querySelectorAll('#modes button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === m); });
    document.getElementById('explode').disabled = m === 'front';
    parts.forEach(paint);
    if (APP.ui) APP.ui.mode(m);
    if (m === 'front') flyTo(V(125, 0, 225), 900, V(0, -1, .08));
    else fitGoal();
    var sl = document.querySelector('#bottom .slider'); if (sl) sl.classList.toggle('off', !(m === 'home' || m === 'explode'));
  }
  function resetAll() {
    parts.forEach(function (p) { p.e = 0; p.uT.set(0, 0, 0); p.u.set(0, 0, 0); p.vis = true; p.mesh.visible = true; });
    state.sel = null; state.noLabels = false; state.spin = state.spinPaused = false; if (state.xray) setXray(false);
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
    return b.isEmpty() ? new THREE.Box3(V(0, 0, 0), V(250, 280, 450)) : b;
  }
  function flyTo(center, dist, dir) {
    dir = dir || camera.position.clone().sub(controls.target).normalize();
    camT = { c0: controls.target.clone(), c1: center.clone(), p0: camera.position.clone(), p1: center.clone().add(dir.multiplyScalar(dist)), t: 0 };
  }
  function fitView(name, list) {
    var D = { iso: V(.78, -1, .62), front: V(0, -1, .22), rear: V(0, 1, .22), left: V(-1, 0, .22), right: V(1, 0, .22), top: V(0, -.01, 1) };
    var b = sceneBox(list), c = b.getCenter(V()), s = b.getSize(V());
    flyTo(c, s.length() / 2 * 1.06 / Math.sin(camera.fov * Math.PI / 360), (D[name] || D.iso).clone());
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
      var keep = m.userData.keep, em = m.userData.em || 0, ei = m.userData.ei || 0;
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
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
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
    if (state.quiz) { if (APP.ui) APP.ui.answer(p); return; }
    if (state.mode === 'front' && p && p.regions) {      // 讲接口：点接口只圈出这个接口
      var fi = regionAt(p, hitPt);
      if (fi != null) { setHL(p, fi); if (APP.ui) APP.ui.region(p, fi); return; }
    }
    select(p, p && e.detail === 2);
    if (p && hitPt) { var ri = regionAt(p, hitPt); setHL(p, ri); if (APP.ui) APP.ui.region(p, ri); }
  });
  canvas.addEventListener('pointerleave', function () { if (state.hover) { var h = state.hover; state.hover = null; paint(h); } document.getElementById('tip').style.display = 'none'; });
  canvas.addEventListener('dblclick', function (e) { var p = cast(e); if (p) select(p, true); });
  function tip(e, p) {
    var t = document.getElementById('tip'), inf = p.inf, ri = regionAt(p, hitPt), rn = ri != null && PN ? PN.kinds[p.regions[ri].k][0] : '';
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
  var clock = new THREE.Clock(), _t = V();
  function target(p) { _t.copy(p.rel).multiplyScalar(p.eC); return _t.add(p.u); }
  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), .05), k = 1 - Math.pow(.002, dt);
    if (state.spin && !state.spinPaused && !drag && !camT) { var v = camera.position.clone().sub(controls.target); v.applyAxisAngle(V(0, 0, 1), dt * .35); camera.position.copy(controls.target).add(v); }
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
    if (edges) edges.position.copy(state.sel.mesh.position);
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

  var toastTimer = null;
  function toast(msg, cls) {
    var t = document.getElementById('toast'); t.textContent = msg; t.className = 'show' + (cls ? ' ' + cls : '');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.className = ''; }, 1800);
  }
  function setXray(on) {
    state.xray = on;
    ['METAL_计算柜机柜', 'METAL_灵衢互联柜机柜', 'DARK_计算柜后门', 'DARK_灵衢互联柜后门'].forEach(function (n) {
      var p = P[n]; if (!p) return;
      matsOf(p).forEach(function (m) { m.transparent = on; m.opacity = on ? .18 : 1; m.depthWrite = !on; if (m.userData.xc == null) m.userData.xc = m.color.getHex(); m.color.setHex(on ? 0x8dbcff : m.userData.xc); });
      p.mesh.castShadow = !on;
    });
  }
  function setExplode(v) { state.mode = v > 0 ? 'explode' : 'home'; state.E = v; parts.forEach(function (p) { p.e = v; }); document.querySelectorAll('#modes button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === state.mode); }); if (APP.ui) APP.ui.mode(state.mode); fitSoon(); }
  var _g = V();
  function goal(p) { _g.copy(p.rel).multiplyScalar(p.e); return _g.add(p.uT); }
  function fitGoal() { var b = new THREE.Box3(); visible().forEach(function (p) { var c = p.ctr.clone().add(goal(p)); _box.set(c.clone().sub(V(p.dims[0] / 2, p.dims[1] / 2, p.dims[2] / 2)), c.add(V(p.dims[0] / 2, p.dims[1] / 2, p.dims[2] / 2))); b.union(_box); });
    var s = b.getSize(V()); flyTo(b.getCenter(V()), s.length() / 2 * 1.06 / Math.sin(camera.fov * Math.PI / 360)); }
  var fitTimer = null;
  function fitSoon() { clearTimeout(fitTimer); fitTimer = setTimeout(fitGoal, 380); }

  parts.forEach(paint); fitView('iso');
  window.APP = {
    parts: parts, P: P, state: state, info: function (n) { return P[n] ? P[n].inf : info(n, [0, 0, 0, 0, 0, 0]); }, GN: GN,
    setMode: setMode, resetAll: resetAll, fitView: fitView, flyTo: flyTo, select: select, toast: toast, sceneBox: sceneBox, frameBox: frameBox,
    setXray: setXray, setExplode: setExplode, paint: paint,
    shot: function () { renderer.render(scene, camera); var a = document.createElement('a'); a.download = 'Atlas950_' + Date.now() + '.png'; a.href = canvas.toDataURL('image/png'); a.click(); },
    project: function (v) { var q = v.clone().project(camera); return [(q.x + 1) / 2 * window.innerWidth, (1 - q.y) / 2 * window.innerHeight]; },
    __render: function () { renderer.render(scene, camera); },
    settle: function () { parts.forEach(function (p) { p.eC = p.e; p.u.copy(p.uT); p.cur.copy(target(p)); }); if (camT) { controls.target.copy(camT.c1); camera.position.copy(camT.p1); camT = null; } controls.update(); },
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
