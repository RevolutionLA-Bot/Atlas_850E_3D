/* Atlas 650 互动模型 · 核心部分：场景、零件、动作、鼠标交互 */
(function () {
  'use strict';
  var M = window.MODEL, S = M.scale;
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }
  var POS = new Int16Array(b64(M.pos)), IDX = b64(M.idx);
  if (M.enc === 'd3e') {                      // 差分存储：顶点按分量差分，索引按零件逐元素差分，体积减半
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
  function grp(n) {
    if (n.indexOf('NPU抽屉A1') >= 0) return 'A1';
    if (n.indexOf('NPU抽屉A2') >= 0) return 'A2';
    if (n === 'METAL_机框总成' || n === 'DARK_展示底座' || /^PSU_|^METAL_电源假面板|^METAL_硬盘假面板/.test(n)) return null;
    return 'CPU';
  }
  function gkey(n) { var g = grp(n); if (g) return g; if (/^PSU_|^METAL_电源假面板/.test(n)) return 'psu'; if (/^METAL_硬盘假面板/.test(n)) return 'alt'; return 'frame'; }
  var GN = { frame: '整机', A2: '上层 NPU 抽屉', CPU: 'CPU 抽屉', A1: '下层 NPU 抽屉', psu: '后部电源', alt: '备选件' };
  var CAT = {
    METAL: { c: 0xb8bdc5, m: .82, r: .3, e: 1.1 }, DARK: { c: 0x141518, m: .35, r: .46, e: .8 }, PCB: { c: 0x16803f, m: .1, r: .6, e: .5 },
    WHITE: { c: 0xe9ebef, m: .2, r: .45, e: .9 }, PSU: { c: 0xa6aeb8, m: .6, r: .36, e: 1.0 }, HDD: { c: 0x202429, m: .4, r: .45, e: .6 }, UBOE: { c: 0x1b8a63, m: .1, r: .58, e: .5 }
  };
  function cat(n) { if (/^DARK_硬盘/.test(n)) return 'HDD'; if (/^PCB_UBoE/.test(n)) return 'UBOE'; return n.split('_')[0]; }
  var INFO = [
    [/^DARK_展示底座$/, '展示底座', '模型的底座，真机没有。正面刻有型号铭牌，四角有脚垫位。'],
    [/^METAL_机框总成$/, '机框总成', '14U 银色机框。里面集成了 30 个风扇组成的风扇墙、Cable 背板、电源背板和供电铜排，真机上这些和机框是一个整体。'],
    [/^DARK_NPU抽屉A\d面板$/, 'NPU 抽屉前面板', '黑色前面板：两个 FLEX IO 模块居中（各 2 个 QSFP 口），16 个 UB 接口（OSFP）分 4 组排在下方，两侧和上方是蜂窝进风网。'],
    [/^METAL_NPU抽屉A\d机箱$/, 'NPU 抽屉机箱', '银色机箱，里面有 4 道卡槽和带 16 个光笼子的 OSFP 光口板。抽屉推到位时，尾部连接器正好插进机框里的 Cable 背板。'],
    [/上盖$/, '抽屉上盖', '带提手槽的上盖。真机上不可拆卸，模型里做成可以拿掉，方便讲解内部结构。'],
    [/NPU导风罩/, 'NPU 导风罩', '4 个模组各一块的黑色导风罩，中间开窗露出散热齿。模型里做成和上盖一起拿掉，露出下面的电路板、连接器和提手。'],
    [/^DARK_CPU导风罩$/, 'CPU 导风罩', '盖在 CPU 散热器和内存上方的黑色导风罩，把冷风压向散热器。模型里做成和上盖一起拿掉。'],
    [/NPU模组/, 'NPU 模组', '每个模组装一颗昇腾 950PR 芯片，带散热齿和提手。整机共 8 个，单节点算力 12.488 PFLOPS@MXFP4。编号按白皮书图 4-23（服务器正视图）：下层 A1 从左到右是 NPU1～NPU4，上层 A2 是 NPU5～NPU8。'],
    [/^PCB_UBoE/, 'UB EXP 模组', '抽屉前部的 UB EXP 模组（或 UBoE 直通模组），面板上标 FLEX IO，每个模组 2 个 400Gbps QSFP112 光口。'],
    [/^DARK_CPU抽屉面板$/, 'CPU 抽屉前面板', '左侧是数码管和按钮区，中间 3 个 Riser 窗口，下面一排网口、USB、VGA，最下面是 10 块硬盘。'],
    [/^METAL_CPU抽屉机箱$/, 'CPU 抽屉机箱', '银色机箱，前面有 5 组硬盘架，尾部有连接器。真机上整个抽屉支持断电插拔。'],
    [/^PCB_CPU抽屉主板总成$/, '主板总成', '绿色主板，带 24 个内存插槽座、2 个 CPU 插座和 PCIe 插槽座。'],
    [/^PCB_内存/, '内存条', '真机支持 24 个内存插槽，最高 6400 MT/s，单根最大 96 GB。'],
    [/^WHITE_CPU/, 'CPU（鲲鹏）', '整机规格是 2 颗鲲鹏 CPU，在主板上并排居中。按白皮书图 4-23（服务器正视图），从前面板看左边是 CPU1、右边是 CPU0。'],
    [/^METAL_CPU散热器/, 'CPU 散热器', '压在 CPU 上方的散热器，四根定位柱插进插座四角。'],
    [/^PCB_OCP卡$/, 'OCP 网卡', '插在 IO 转接板旁边的 OCP 网卡（白皮书图 4-34 部件 8），带散热齿。'],
    [/^PCB_网卡/, 'PCIe 网卡', '双口光网卡，插在 PCIe 5.0 扩展插槽里（整机最多支持 5 个）。'],
    [/^PCB_RAID卡$/, 'RAID 控制卡', '用来管理 SATA 硬盘的扩展卡。'],
    [/^METAL_PCIe假面板$/, 'PCIe 假面板', '空着的 PCIe 插槽用它补位。'],
    [/^DARK_硬盘/, '硬盘', '装在 CPU 抽屉前面板后面，最多 10 块：8 块 NVMe + 2 块 SATA，支持热插拔。编号按白皮书图 4-42：下面一排从左到右是 0、2、4、6、8，上面一排是 1、3、5、7、9。'],
    [/^PSU_电源/, '电源模块', '3000W 热插拔电源，整机 6 个，支持 5+1 冗余。从后面板滑入机框顶部的电源槽。'],
    [/^METAL_电源假面板/, '电源假面板', '没有装电源的槽位用它补位，可以换成电源。'],
    [/^PCB_硬盘背板/, '硬盘背板', '硬盘背板：8 块 NVMe + 2 块 SATA 硬盘的供电和数据接口都插在这块板上，所以硬盘能热插拔。'],
    [/^METAL_硬盘假面板/, '硬盘假面板', '没有硬盘的槽位用它补位，可以换成硬盘。']
  ];
  function info(n) {
    var name = n, desc = '';
    for (var i = 0; i < INFO.length; i++) if (INFO[i][0].test(n)) { name = INFO[i][1]; desc = INFO[i][2]; break; }
    var m1 = /^METAL_NPU模组(\d)_NPU抽屉(A\d)$/.exec(n);          // 白皮书图 4-23 的编号：A1 是 NPU1～4，A2 是 NPU5～8
    if (m1) name = 'NPU 模组 ' + ((m1[2] === 'A2' ? 4 : 0) + (+m1[1]));
    var m3 = /^(DARK_硬盘|METAL_硬盘假面板)(\d+)$/.exec(n);          // 白皮书图 4-42 的硬盘编号 0～9
    if (m3) name = (m3[1] === 'DARK_硬盘' ? '硬盘 ' : '硬盘假面板 ') + m3[2];
    var m2 = /^(WHITE_CPU|METAL_CPU散热器)(\d)$/.exec(n);            // 从前面板看，左边是 CPU1、右边是 CPU0
    if (m2) name = (m2[1] === 'WHITE_CPU' ? 'CPU（鲲鹏）' : 'CPU 散热器') + (m2[2] === '1' ? ' 1' : ' 0');
    var c = [0, 0, 0].map(function (_, k) { return P[n] ? P[n].dims[k] : 0; });
    return { name: name, desc: desc, g: gkey(n), gn: GN[gkey(n)] };
  }

  /* ---------- 动作定义 ---------- */
  var GRP = { A1: V(0, -10, 0), A2: V(0, -90, 192), CPU: V(0, -45, 96) };
  var LIDS = ['METAL_NPU抽屉A2上盖', 'METAL_CPU抽屉上盖', 'METAL_NPU抽屉A1上盖'];
  function pile(n, c) { var i = LIDS.indexOf(n); return V(-46 + i * 2.5, -74 + i * 2.5, -4.9 + i * 1.05).sub(c); }
  function rel(n, c) {                     // 爆炸图里的位置：每个零件只沿自己的装配方向移开，上下前后关系和装好时一致
    var g = grp(n), r = V();
    if (LIDS.indexOf(n) >= 0) { r.z = g === 'A2' ? 100 : (g === 'CPU' ? 78 : 72); if (g) r.add(GRP[g]); return r; }
    if (g === 'A1') { if (/面板$/.test(n)) r.y = -22; else if (/导风罩/.test(n)) r.z = 58; else if (/NPU模组|UBoE/.test(n)) r.z = 40; }
    else if (g === 'A2') { if (/面板$/.test(n)) r.y = -22; else if (/导风罩/.test(n)) r.z = 74; else if (/NPU模组|UBoE/.test(n)) r.z = 56; }
    else if (g === 'CPU') {
      if (n === 'DARK_CPU抽屉面板') r.y = -22;
      else if (/导风罩/.test(n)) r.z = 66;
      else if (/^DARK_硬盘|^METAL_硬盘假面板/.test(n)) r.set(0, -55, 0);
      else if (/^PCB_内存/.test(n)) r.z = 22; else if (/^WHITE_CPU/.test(n)) r.z = 34; else if (/^METAL_CPU散热器/.test(n)) r.z = 52;
      else if (/^PCB_网卡|^PCB_RAID卡$/.test(n)) r.z = 40; else if (n === 'METAL_PCIe假面板') r.z = 14;
    } else if (/^PSU_|^METAL_电源假面板/.test(n)) r.y = 55;
    if (g) r.add(GRP[g]);
    return r;
  }
  function solo(n, c) {                    // 单个零件自己的装取方向
    if (LIDS.indexOf(n) >= 0) return V(0, 0, 45);
    var g = grp(n), r = rel(n, c); if (g) r.sub(GRP[g]); return r;
  }
  function moves(n, c) {                  // 分步拆解：[第几步, 位移]
    var g = grp(n), m = [], add = function (at, x, y, z) { m.push({ at: at, v: V(x, y, z) }); }, lid = LIDS.indexOf(n) >= 0 ? pile(n, c) : null, gi = ['A2', 'CPU', 'A1'].indexOf(g), sv = /导风罩/.test(n) ? V(-46 + gi * 2.5, -74 + gi * 2.5, -2.7 + gi * 1.05).sub(c) : null;
    if (g === 'A2') { add(1, 0, -120, 0); if (lid) add(2, lid.x, lid.y + 120, lid.z); else if (sv) add(2, sv.x, sv.y + 120, sv.z); else if (/NPU模组/.test(n)) add(3, 0, 0, 56); else if (/UBoE/.test(n)) add(4, 0, 0, 50); }
    else if (g === 'CPU') {
      add(5, 0, -120, 0);
      if (lid) add(6, lid.x, lid.y + 120, lid.z); else if (sv) add(6, sv.x, sv.y + 120, sv.z); else if (/^PCB_内存/.test(n)) add(7, 0, 0, 22); else if (/^METAL_CPU散热器/.test(n)) add(8, 0, 0, 26);
      else if (/^WHITE_CPU/.test(n)) add(9, 0, 0, 34); else if (/^PCB_网卡|^PCB_RAID卡$|^METAL_PCIe假面板/.test(n)) add(10, 0, 0, 40); else if (/^DARK_硬盘/.test(n)) add(11, 0, -50, 0);
    }
    else if (/^PSU_/.test(n)) add(12, 0, 55, 0);
    else if (g === 'A1') { add(13, 0, -120, 0); if (lid) add(14, lid.x, lid.y + 120, lid.z); else if (sv) add(14, sv.x, sv.y + 120, sv.z); else if (/NPU模组|UBoE/.test(n)) add(14, 0, 0, 40); }
    return m;
  }
  var STEPS = [
    ['拉出上层 NPU 抽屉', '真机上整个抽屉支持断电插拔'], ['拿掉上层抽屉的上盖', '上盖带提手槽，模型里做成可以拿掉'],
    ['取出 4 个 NPU 模组', '每个模组一颗昇腾 950PR，整机共 8 颗'], ['拔出 2 块 UBoE 直通网卡', 'NPU 直出网络，每颗 NPU 400Gbps'],
    ['拉出 CPU 抽屉', '真机上整个抽屉支持断电插拔'], ['拿掉 CPU 抽屉的上盖', ''],
    ['拔出 24 根内存', '24 个插槽，最高 6400 MT/s，单根最大 96 GB'], ['拿开 2 个 CPU 散热器', ''],
    ['取出 2 颗鲲鹏 CPU', ''], ['拔出网卡和 RAID 卡', '整机最多支持 5 个 PCIe 5.0 扩展插槽'],
    ['抽出 10 块硬盘', '最多 10 块：8 块 NVMe + 2 块 SATA'], ['从后面抽出 6 个电源', '3000W 热插拔，6 个电源，5+1 冗余'],
    ['拉出下层 NPU 抽屉', ''], ['取出下层抽屉的模组和网卡', '']
  ];

  /* ---------- 运维视角：哪些部件能碰、怎么碰（依据《与技术白皮书核对表》） ---------- */
  var TIER = [null, '不停机可换 · 热插拔', '断电后可换', '仅讲解可取出'];
  var OPS = [
    [/^PSU_电源/, 1, '从后面板握住拉环水平抽出。白皮书：允许不停机单次更换 1 个 PSU。6 个电源，5+1 冗余。', null],
    [/^DARK_硬盘/, 1, '从 CPU 抽屉前面板的硬盘架向前抽出。最多 10 块（8 块 NVMe + 2 块 SATA）。', null],
    [/^METAL_硬盘假面板/, 1, '空槽位的假面板，可拔出换成硬盘。', null],
    [/^METAL_电源假面板/, 2, '没有装电源的槽位用它补位，可以换成电源。', null],
    [/^PCB_内存/, 2, '从主板插槽向上拔出。24 个插槽，插几根取决于配置。', 'CPU'],
    [/^PCB_网卡|^PCB_RAID卡$|^METAL_PCIe假面板/, 2, '从 PCIe 插槽向上拔出。整机最多 5 个 PCIe 5.0 插槽。', 'CPU'],
    [/导风罩/, 3, '和上盖一起拿掉，露出下面的散热齿、电路板、连接器和提手。白皮书没有把它列为可插拔件，仅为讲解。', 'own'],
    [/NPU模组/, 3, '从抽屉里的卡槽向上取出。白皮书没有把它列为可插拔模块，模型里做成可取出，仅为讲解。', 'own'],
    [/^PCB_UBoE/, 3, '从抽屉前部的插槽向上拔出。白皮书没有把它列为可插拔模块，仅为讲解。', 'own'],
    [/^METAL_CPU散热器/, 3, '四根定位柱从插座四角拔出。', 'CPU'],
    [/^WHITE_CPU/, 3, '先拿开散热器，再取出 CPU。', 'CPU']
  ];
  function opsRule(p) {
    for (var i = 0; i < OPS.length; i++) if (OPS[i][0].test(p.n)) {
      var need = OPS[i][3], g = need === 'own' ? grp(p.n) : need, why = '';
      if (g) { if (!state.ops[g].out) why = '先把「' + GN[g] + '」拉出机框'; else if (!state.ops[g].lid) why = '再取下「' + GN[g] + '」的上盖'; }
      return { tier: OPS[i][1], how: OPS[i][2], need: g, why: why, ok: !why };
    }
    return null;
  }
  function drawerOf(p) {
    if (!p) return null;
    var g = grp(p.n); if (!g) return null;
    return /上盖$/.test(p.n) ? { g: g, kind: 'lid' } : (/抽屉.*(机箱|面板)$/.test(p.n) ? { g: g, kind: 'drawer' } : null);
  }
  function lidPlace(n, c) { var i = ['A2', 'CPU', 'A1'].indexOf(grp(n)); return V(-52 - i * 4, -38 - i * 4, -4.9 + i * 1.05).sub(c); }
  function shrPlace(n, c) { var i = ['A2', 'CPU', 'A1'].indexOf(grp(n)); return V(-52 - i * 4, -38 - i * 4, /CPU/.test(n) ? -3.6 + i * 1.05 : -2.9 + i * 1.05).sub(c); }
  function opsShift(p) {
    var g = grp(p.n), v = V();
    if (!g) return v;
    if (LIDS.indexOf(p.n) >= 0 && state.ops[g].lid) return v.copy(lidPlace(p.n, p.ctr));   // 上盖取下后平放在抽屉左侧的地面上
    if (/导风罩/.test(p.n) && state.ops[g].lid) return v.copy(shrPlace(p.n, p.ctr));   // 导风罩跟着上盖一起取下，叠放在上盖上面
    if (state.ops[g].out) v.set(0, -120, 0);
    return v;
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
  var camera = new THREE.PerspectiveCamera(38, 1, 1, 6000);
  camera.up.set(0, 0, 1); camera.position.set(190, -170, 150);
  var controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.target.set(44, 90, 58);
  controls.maxDistance = 1400; controls.minDistance = 25; controls.maxPolarAngle = Math.PI * .92;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3040, .25));
  var key = new THREE.DirectionalLight(0xffffff, .8); key.position.set(120, -170, 280); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 50; key.shadow.camera.far = 900;
  key.shadow.camera.left = -260; key.shadow.camera.right = 260; key.shadow.camera.top = 260; key.shadow.camera.bottom = -260; key.shadow.bias = -.0006;
  scene.add(key);
  var fill = new THREE.DirectionalLight(0xbfd0ff, .18); fill.position.set(-180, 140, 90); scene.add(fill);
  var rim = new THREE.DirectionalLight(0xffd9b0, .35); rim.position.set(-60, 220, 160); scene.add(rim);
  // 柔光棚环境：让金属有反光、黑色面板有层次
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
  var ground = new THREE.Mesh(new THREE.CircleGeometry(420, 64), new THREE.ShadowMaterial({ opacity: .34 }));
  ground.rotation.x = Math.PI / 2; ground.position.set(44, 60, -5.6); ground.receiveShadow = true; scene.add(ground);
  var grid = new THREE.GridHelper(4000, 200, 0x5a6a98, 0x2a3450); grid.rotation.x = Math.PI / 2; grid.position.set(44, 60, -5.8);
  grid.material.transparent = true; grid.material.opacity = .6; scene.add(grid);
  scene.fog = new THREE.Fog(0x0b0e14, 650, 1500);
  // 地面光晕：让模型像是站在展台上
  var cv = document.createElement('canvas'); cv.width = cv.height = 256; var cx = cv.getContext('2d');
  var gr = cx.createRadialGradient(128, 128, 8, 128, 128, 128); gr.addColorStop(0, 'rgba(130,155,205,0.60)'); gr.addColorStop(.45, 'rgba(70,92,135,0.26)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 256, 256);
  var pool = new THREE.Mesh(new THREE.PlaneGeometry(820, 820), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  pool.position.set(44, 60, -5.7); scene.add(pool);
  // 风扇墙的位置框（运维视角里点“风扇模组”时显示）
  var fanBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(85.4, 20, 106.4)), new THREE.LineBasicMaterial({ color: 0xffa51f }));
  fanBox.position.set(44.7, 174, 54.4); fanBox.visible = false; scene.add(fanBox);

  /* ---------- 载入零件 ---------- */
  var P = {}, parts = [];
  /* NPU 抽屉前面板：老模型每组 OSFP 只开了一个口、最外侧两组还被蜂窝网挡住。
     浏览器缓存里可能还是老模型，所以按零件三角形数判断，缺的才补（讲解用）。 */
  function osfpPorts(rec, pos, idx) {
    if (!/^DARK_NPU抽屉A\d面板$/.test(rec.name) || rec.ni < 13000) return { pos: pos, idx: idx };
    var W = 89.4, bx = 3.3, bw = W - 6.6, h = 39.0, z0 = /A2/.test(rec.name) ? 69.6 : 1.2;
    var bz = z0 + 0.3, sz = bz + h * 0.175, shh = h * 0.095, p = bw * 0.212 / 4.0, P2 = [], I2 = [], n0 = pos.length / 3;
    function quad(x0, x1, y, za, zb) {
      var b = P2.length / 3 + n0;
      P2.push(x0, y, za, x1, y, za, x1, y, zb, x0, y, zb);
      I2.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    for (var k = 0; k < 4; k++) {
      var gx = bx + bw * (0.04 + k * 0.2328), gw = bw * 0.212, z1 = sz + 0.7, z2 = sz + shh - 0.7;
      quad(gx, gx + gw, -0.9, sz, z1);
      quad(gx, gx + gw, -0.9, z2, sz + shh);
      quad(gx, gx + 0.5, -0.9, z1, z2);
      quad(gx + gw - 0.5, gx + gw, -0.9, z1, z2);
      for (var j = 0; j < 4; j++) {
        quad(gx + j * p + 0.5, gx + (j + 1) * p - 0.5, -1.3, z1, z2);
        if (j < 3) quad(gx + (j + 1) * p - 0.5, gx + (j + 1) * p + 0.5, -0.9, z1, z2);
      }
    }
    var np = new Float32Array(pos.length + P2.length); np.set(pos); np.set(P2, pos.length);
    var ni = new (idx.constructor)(idx.length + I2.length); ni.set(idx);
    for (var q = 0; q < I2.length; q++) ni[idx.length + q] = I2[q];
    return { pos: np, idx: ni };
  }
  M.parts.forEach(function (rec) {
    var pos = new Float32Array(rec.nv * 3);
    for (var i = 0; i < rec.nv; i++) for (var k = 0; k < 3; k++) pos[i * 3 + k] = POS[(rec.vo + i) * 3 + k] * S;
    var idx = rec.big ? new Uint32Array(IDX, rec.ib, rec.ni * 3) : new Uint16Array(IDX, rec.ib, rec.ni * 3);
    var ex = osfpPorts(rec, pos, idx); pos = ex.pos; idx = ex.idx;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); geo.computeBoundingBox();
    var c = CAT[cat(rec.name)] || CAT.METAL;
    var mat = new THREE.MeshStandardMaterial({ color: c.c, metalness: c.m, roughness: c.r, flatShading: true, envMapIntensity: c.e || .8, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    var mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
    var b = rec.bb, ctr = V((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
    var num = parseInt((rec.name.match(/(\d+)$/) || [0, 0])[1], 10);
    var p = {
      n: rec.name, mesh: mesh, rec: rec, ctr: ctr, dims: [b[3] - b[0], b[4] - b[1], b[5] - b[2]], num: num, alt: rec.alt, inf: info(rec.name),
      rel: rel(rec.name, ctr), solo: solo(rec.name, ctr), moves: moves(rec.name, ctr), e: 0, eC: 0, u: V(), uT: V(), cur: V(), tgt: V(), vis: true,
      isDimm: /^PCB_内存/.test(rec.name), isHdd: /^DARK_硬盘/.test(rec.name), isBlank: /^METAL_硬盘假面板/.test(rec.name),
      isCard: /^PCB_网卡|^PCB_RAID卡$/.test(rec.name)
    };
    parts.push(p); P[rec.name] = p;
  });
  var visible = function () { return parts.filter(function (p) { return p.vis; }); };

  /* ---------- 接口着色：按设计脚本里各子零件的位置，把面板、硬盘、电源、机框上的接口分开上色 ---------- */
  var PN = window.PANEL;
  function matsOf(p) { return Array.isArray(p.mesh.material) ? p.mesh.material : [p.mesh.material]; }
  function tint(p) {
    var regs = PN && PN.parts[p.n];
    if (!regs && PN && PN.rel) {
      var tpl = p.isHdd ? PN.rel.hdd : (/^PSU_/.test(p.n) ? PN.rel.psu : null), b0 = p.rec.bb;
      if (tpl) regs = tpl.map(function (r) { return { k: r.k, b: [b0[0] + r.b[0], b0[1] + r.b[1], b0[2] + r.b[2], b0[0] + r.b[3], b0[1] + r.b[4], b0[2] + r.b[5]] }; });
    }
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
  var state = { mode: 'home', E: 0, step: 0, stepF: 0, xray: false, spin: false, labels: false, quiz: false, sel: null, hover: null,
    ops: { A2: { out: false, lid: false }, CPU: { out: false, lid: false }, A1: { out: false, lid: false } } };
  var cfg = { mem: 24, hdd: 10, nicA: true, nicB: true, raid: true };
  function applyConfig() {
    parts.forEach(function (p) {
      var v = true;
      if (p.isDimm) v = p.num <= cfg.mem; else if (p.isHdd) v = p.num < cfg.hdd; else if (p.isBlank) v = p.num >= cfg.hdd;
      else if (p.n === 'PCB_网卡A') v = cfg.nicA; else if (p.n === 'PCB_网卡B') v = cfg.nicB; else if (p.n === 'PCB_RAID卡') v = cfg.raid;
      p.vis = v; p.mesh.visible = v;
    });
    parts.forEach(paint);
  }
  function setMode(m) {
    if (dual.on && !dual.keep) setDual(false);
    if (state.mode === 'ops' && m !== 'ops') { parts.forEach(function (p) { p.uT.set(0, 0, 0); }); fanBox.visible = false; }
    ['A2', 'CPU', 'A1'].forEach(function (g) { state.ops[g].out = state.ops[g].lid = false; });
    state.mode = m;
    if (m === 'home') { state.E = 0; } else if (m === 'explode') { state.E = 1; } else if (m !== 'steps') state.E = 0;
    parts.forEach(function (p) { p.e = state.E; });
    if (m !== 'steps') state.stepF = state.step = 0;
    document.getElementById('explode').value = Math.round(state.E * 100);
    document.getElementById('explode-val').textContent = Math.round(state.E * 100) + '%';
    document.querySelectorAll('#modes button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === m); });
    document.getElementById('explode').disabled = m === 'steps' || m === 'ops';
    parts.forEach(paint);
    if (APP.ui) APP.ui.mode(m);
    if (m === 'steps') { document.getElementById('explode').value = 0; document.getElementById('explode-val').textContent = '—'; fitGoal(); }
    else if (m === 'front') flyTo(V(69, 0, 54.5), 200, V(0, -1, .1));
    else if (m !== 'config') fitGoal(); else document.getElementById('explode-val').textContent = Math.round(state.E * 100) + '%';
    var sl = document.querySelector('#bottom .slider'); if (sl) sl.classList.toggle('off', !(m === 'home' || m === 'explode' || m === 'steps'));
  }
  function demoSwap(kind) {                 // 演示换件：拔出一块电源或一块硬盘
    var p = kind === 'psu' ? P['PSU_电源3'] : null;
    if (kind === 'hdd') p = P['DARK_硬盘4'].vis ? P['DARK_硬盘4'] : parts.filter(function (q) { return q.isHdd && q.vis; })[0];
    if (!p) return;
    select(p, false); p.uT.copy(p.solo);
    var c = p.ctr.clone().add(p.solo);
    flyTo(c, 150, kind === 'psu' ? V(.35, 1, .35).normalize() : V(.35, -1, .35).normalize());
    toast(kind === 'psu' ? '已从后面板拔出一块电源，机器还在运行' : '已从前面板抽出一块硬盘，机器还在运行', 'ok');
  }
  function resetAll() {
    parts.forEach(function (p) { p.e = 0; p.uT.set(0, 0, 0); p.u.set(0, 0, 0); });
    cfg.mem = 24; cfg.hdd = 10; cfg.nicA = cfg.nicB = cfg.raid = true; applyConfig();
    state.step = state.stepF = 0; select(null);
    state.noLabels = false; state.spin = state.spinPaused = false; if (state.xray) setXray(false);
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
    return b.isEmpty() ? new THREE.Box3(V(0, 0, 0), V(90, 190, 125)) : b;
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
    var on = p === state.sel, hv = p === state.hover, op = false;
    if (p.vis && state.mode === 'ops' && !on && !hv) { var r = opsRule(p); op = !!(r && r.ok); }
    matsOf(p).forEach(function (m) {
      var keep = m.userData.keep, em = m.userData.em || 0, ei = m.userData.ei || 0;   // 接口自己的颜色在选中、悬停时保持不变
      if (on) { m.emissive.setHex(keep ? em : 0xe1251b); m.emissiveIntensity = keep ? Math.max(ei, .06) : .22; }
      else if (hv) { m.emissive.setHex(keep ? em : 0xffffff); m.emissiveIntensity = keep ? Math.max(ei, .1) : .14; }
      else { m.emissive.setHex(op && !keep ? 0xffa51f : em); m.emissiveIntensity = op && !keep ? .13 : ei; }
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
    if (p && p === state.sel && !(state.mode === 'ops' && drawerOf(p))) {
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
    if (state.quiz) { if (APP.ui) APP.ui.answer(p); return; }
    if (state.mode === 'ops' && p) {
      var d = drawerOf(p);
      if (d) { select(p, false); if (d.kind === 'lid' && state.ops[d.g].out) setLid(d.g, !state.ops[d.g].lid); else setDrawer(d.g, !state.ops[d.g].out); return; }
    }
    if (state.mode === 'front' && p && p.regions) {      // 讲前面板：点接口只圈出这个接口，不把整块面板选中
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
    t.textContent = (rn ? rn + ' · ' : '') + inf.name + (p.num ? ' ' + p.num : '') + ' · ' + inf.gn + (p === state.sel ? '（拖动可挪动）' : '');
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
  var clock = new THREE.Clock(), _t = V(), _c = V();
  function target(p) {
    _t.set(0, 0, 0);
    if (state.mode === 'steps') { p.moves.forEach(function (m) { var w = Math.max(0, Math.min(1, state.stepF - m.at + 1)); if (w > 0) _t.addScaledVector(m.v, w); }); }
    else if (state.mode === 'ops') _t.copy(opsShift(p));
    else { var r = p.isBlank ? p.rel : p.rel; _t.copy(r).multiplyScalar(p.eC); }
    return _t.add(p.u);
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
    matsOf(P['METAL_机框总成']).forEach(function (m) { m.transparent = on; m.opacity = on ? .2 : 1; m.depthWrite = !on; if (m.userData.xc == null) m.userData.xc = m.color.getHex(); m.color.setHex(on ? 0x8dbcff : m.userData.xc); });
    P['METAL_机框总成'].mesh.castShadow = !on;
  }
  function setExplode(v) { if (state.mode === 'steps') state.mode = 'explode'; state.mode = v > 0 ? 'explode' : 'home'; state.E = v; parts.forEach(function (p) { p.e = v; }); document.querySelectorAll('#modes button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === state.mode); }); if (APP.ui) APP.ui.mode(state.mode); fitSoon(); }
  var _g = V();
  function goal(p) {                        // 零件将要去的位置（用来提前调整镜头）
    _g.set(0, 0, 0);
    if (state.mode === 'steps') { p.moves.forEach(function (m) { if (m.at <= state.step) _g.add(m.v); }); }
    else if (state.mode === 'ops') _g.copy(opsShift(p));
    else _g.copy(p.rel).multiplyScalar(p.e);
    return _g.add(p.uT);
  }
  function fitGoal() { var b = new THREE.Box3(); visible().forEach(function (p) { var c = p.ctr.clone().add(goal(p)); _box.set(c.clone().sub(V(p.dims[0] / 2, p.dims[1] / 2, p.dims[2] / 2)), c.add(V(p.dims[0] / 2, p.dims[1] / 2, p.dims[2] / 2))); b.union(_box); });
    var s = b.getSize(V()); flyTo(b.getCenter(V()), s.length() / 2 * 1.06 / Math.sin(camera.fov * Math.PI / 360)); }
  var fitTimer = null;
  function fitSoon() { clearTimeout(fitTimer); fitTimer = setTimeout(fitGoal, 380); }
  function setStep(s) { state.step = Math.max(0, Math.min(STEPS.length, s)); fitGoal(); }
  function opsRefresh() { parts.forEach(paint); if (APP.ui) APP.ui.mode('ops'); }
  function opsCam(g) {                     // 拉出抽屉后，把镜头转到这个抽屉的斜上方
    var b = new THREE.Box3();
    parts.forEach(function (p) {
      if (grp(p.n) !== g || !p.vis) return;
      var c = p.ctr.clone().add(goal(p)), d = V(p.dims[0] / 2, p.dims[1] / 2, p.dims[2] / 2);
      _box.set(c.clone().sub(d), c.clone().add(d)); b.union(_box);
    });
    var s = b.getSize(V()); flyTo(b.getCenter(V()), s.length() / 2 * 1.06 / Math.sin(camera.fov * Math.PI / 360), V(.5, -1, .8).normalize());
  }
  function setDrawer(g, out) {
    var o = state.ops[g], others = ['A2', 'CPU', 'A1'].filter(function (h) { return h !== g && state.ops[h].out; });
    others.forEach(function (h) { state.ops[h].out = state.ops[h].lid = false; parts.forEach(function (p) { if (grp(p.n) === h) p.uT.set(0, 0, 0); }); });
    if (o.out === out) { opsRefresh(); return; }
    o.out = out;
    if (!out) { o.lid = false; parts.forEach(function (p) { if (grp(p.n) === g) p.uT.set(0, 0, 0); }); }
    if (out) {
      toast('已拉出' + GN[g] + '，正在取下上盖', 'ok');
      setTimeout(function () { if (state.mode === 'ops' && o.out && !o.lid) { o.lid = true; toast('上盖和导风罩已取下，可以操作里面的部件了', 'ok'); opsRefresh(); } }, 800);
      opsCam(g);
    } else { toast('已推回机框'); fitView('iso'); }
    opsRefresh();
  }
  function setLid(g, off) {
    var o = state.ops[g];
    if (off && !o.out) { toast('先把抽屉拉出机框，再取上盖', 'bad'); return; }
    if (o.lid === off) return;
    o.lid = off; toast(off ? '上盖和导风罩已取下' : '上盖和导风罩已盖回', 'ok'); opsRefresh();
  }
  function showFans(on) { fanBox.visible = !!on; if (on) { select(null); fitView('rear'); } }

  applyConfig(); fitView('iso');
  /* ---------- 双机互联（UB16）：两台 UB8 背靠背 — 32 根光缆 + 16P Full Mesh 逻辑层 ---------- */
  var dual = { on: false, keep: false, objs: [] };
  function setDual(on) {
    if (on && state.mode !== 'home') { dual.keep = true; setMode('home'); dual.keep = false; }
    dual.on = on; state.dual = on;
    dual.objs.forEach(function (o) { scene.remove(o); });
    dual.objs = [];
    if (!on) { fitView('iso'); return; }
    var CX = 44.7, GAP = 70;
    // 1) 第二台：整体复制、绕 z 轴转 180°，摆到正前方（y 负方向）
    parts.forEach(function (p) {
      var m = p.mesh.clone();
      m.rotation.z = Math.PI; m.position.set(2 * CX, -GAP, 0); m.castShadow = true;
      scene.add(m); dual.objs.push(m);
    });
    // 2) 32 根物理光缆：面板上的 UB 口（OSFP 800G）口对口
    var cabMat = new THREE.MeshStandardMaterial({ color: 0x39c2ff, roughness: .45, metalness: .1, transparent: true, opacity: .95 });
    Object.keys(PN.parts).forEach(function (name) {
      if (!/NPU抽屉A\d面板/.test(name)) return;
      var regs = PN.parts[name], groups = regs.filter(function (r) { return r.k === 'osfp'; });
      regs.forEach(function (r) {
        if (r.k !== 'port') return;
        var cx = (r.b[0] + r.b[3]) / 2, cz = (r.b[2] + r.b[5]) / 2;
        if (!groups.some(function (g) { return cx > g.b[0] && cx < g.b[3] && cz > g.b[2] && cz < g.b[5]; })) return;
        var a = V(cx, 0, cz), b = V(2 * CX - cx, -GAP, cz), len = a.distanceTo(b);
        var c = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, len, 6), cabMat);
        c.position.copy(a.clone().add(b).multiplyScalar(0.5));
        c.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
        scene.add(c); dual.objs.push(c);
      });
    });
    // 3) 16P Full Mesh 逻辑层（白皮书 图 2-1）：
    //    每台 8 颗 NPU 内部由 Cable 背板全互连（8P Mesh）→ 28 条；
    //    两台之间每颗 NPU 出 8 条 X4 链路，连到对端全部 8 颗 → 8×8 = 64 条；
    //    合计 120 条 = K16，即 16P Full Mesh。画成穿过机箱也能看见的线（depthTest 关掉）。
    var npuA = [];
    Object.keys(P).forEach(function (n) { if (/^METAL_NPU模组\d_NPU抽屉A\d$/.test(n)) npuA.push(P[n].ctr.clone()); });
    var npuB = npuA.map(function (c) { return new THREE.Vector3(2 * CX - c.x, -GAP - c.y, c.z); });
    function link(p1, p2, col, op, lift, ord) {
      var mid = p1.clone().add(p2).multiplyScalar(.5);
      var ctrl = mid.clone(); ctrl.z += lift;
      var cur = new THREE.QuadraticBezierCurve3(p1, ctrl, p2);
      var g = new THREE.BufferGeometry().setFromPoints(cur.getPoints(14));
      var l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op, depthTest: false, depthWrite: false }));
      l.renderOrder = ord; scene.add(l); dual.objs.push(l);
    }
    var INTRA = 0x6fb7ff, CROSS = 0xffc043;
    function intra(arr) { for (var i = 0; i < arr.length; i++) for (var j = i + 1; j < arr.length; j++) link(arr[i], arr[j], INTRA, .45, 12, 4); }
    intra(npuA); intra(npuB);
    for (var i2 = 0; i2 < npuA.length; i2++) for (var j2 = 0; j2 < npuB.length; j2++) link(npuA[i2], npuB[j2], CROSS, .5, 18, 3);
    // 16 个 NPU 节点的小圆点
    var dotG = new THREE.SphereGeometry(2.0, 10, 6);
    var dotM = new THREE.MeshBasicMaterial({ color: 0xffd257, depthTest: false, transparent: true, opacity: .95 });
    npuA.concat(npuB).forEach(function (c) {
      var d = new THREE.Mesh(dotG, dotM); d.position.copy(c); d.renderOrder = 5; scene.add(d); dual.objs.push(d);
    });
    toast('双机互联（UB16）：两台 UB8 背靠背，32 个 UB 口（OSFP 800G）光互联。蓝线 = 光缆，金黄线 = 16 颗 NPU 间的 120 条逻辑链路（每颗 NPU 出 8 条 X4 连到对端全部 8 颗），即 16P Full Mesh（白皮书 图 2-1）', 'ok');
    flyTo(V(CX, -35, 58), 620, V(0.85, -0.45, 0.62).normalize());
  }

  window.APP = {
    parts: parts, P: P, state: state, cfg: cfg, STEPS: STEPS, info: info, grp: grp, GN: GN,
    setMode: setMode, setDual: setDual, resetAll: resetAll, fitView: fitView, flyTo: flyTo, select: select, toast: toast, sceneBox: sceneBox, frameBox: frameBox,
    setXray: setXray, setExplode: setExplode, setStep: setStep, applyConfig: applyConfig, paint: paint, demoSwap: demoSwap,
    opsRule: opsRule, drawerOf: drawerOf, setDrawer: setDrawer, setLid: setLid, showFans: showFans, opsCam: opsCam, TIER: TIER, fan: function () { return fanBox.visible; },
    shot: function () { renderer.render(scene, camera); var a = document.createElement('a'); a.download = 'Atlas650_' + Date.now() + '.png'; a.href = canvas.toDataURL('image/png'); a.click(); },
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
  /* 双机互联按钮：放在工具栏「自动旋转」前面（ui.js 里也有一份，两边都判重） */
  (function () {
    var spin = document.getElementById('btn-spin');
    if (!spin || document.getElementById('btn-dual')) return;
    var bd = document.createElement('button');
    bd.id = 'btn-dual'; bd.className = 'ghost'; bd.textContent = '双机互联';
    spin.parentNode.insertBefore(bd, spin);
    bd.addEventListener('click', function () { setDual(!state.dual); bd.classList.toggle('on', !!state.dual); });
  })();

  renderer.render(scene, camera);
  var ldEl = document.getElementById('loading'); if (ldEl) ldEl.remove();
  animate();
})();
