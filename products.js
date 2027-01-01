/* 昇腾 950 系列产品清单：选英雄页（index.html）和查看器（viewer.html）都读它。
   - id：产品目录名，查看器按 ?p=id 加载 products/<id>/ 下的数据与脚本
   - total：该产品 model.js 解压后的字节数，加载进度条按它算百分比；换模型必须一起改
   - ready：false 表示还没建模，卡片上显示"制作中"，点不进去
   - cover：卡片封面图（用无界面浏览器从模型渲染出来的，不带网页界面）
   规格数字来自各产品技术白皮书与彩页。 */
window.PRODUCTS = [
  {
    id: '850e',
    name: 'Atlas 850E 风冷超节点',
    tag: '14U 风冷 · 8 颗昇腾 950DT · 1:5 互动模型',
    total: 7074517,
    ready: true,
    cover: 'products/850e/cover.png',
    desc: '把超节点装进通用风冷机房：单机 8 颗昇腾 950DT、2 颗鲲鹏 950，整机直出 32 个 800G 光口。',
    specs: ['8 × 昇腾 950DT', '2 × 鲲鹏 950', '32 × OSFP 800G', '24 根内存', '10 块硬盘', '6 × 3000W 电源', '30 个风扇', '14U']
  },
  {
    id: '650',
    name: 'Atlas 650 服务器',
    tag: '14U 风冷 · 8 颗昇腾 950PR · 1:5 互动模型',
    total: 6865308,
    ready: true,
    cover: 'products/650/cover.png',
    desc: '8 卡模组形态的 AI 服务器：1 个 CPU 抽屉 + 2 个 NPU 抽屉，结构与 850E 同平台。',
    specs: ['8 × 昇腾 950PR', '2 × 鲲鹏 950', '24 根内存', '8 NVMe + 2 SATA', '6 × 3000W 电源', '30 个风扇', '14U']
  },
  {
    id: '150',
    name: 'Atlas 150 加速卡',
    tag: 'PCIe 标卡 · 昇腾 950PR · 1:5 互动模型',
    total: 647725,
    ready: true,
    cover: 'products/150/cover.png',
    desc: '一张 PCIe 标卡就能起步的推理卡：84 GB HBM、1.4 TB/s 带宽，支持 2 卡、4 卡灵衢互联。',
    specs: ['昇腾 950PR', '84 GB HBM', '1.4 TB/s', '1561 TFLOPS@mxFP4', 'PCIe 5.0 x16', '≤600W 被动散热', '295 × 39.04 × 137 mm']
  },
  {
    id: '950',
    name: 'Atlas 950 SuperPoD 液冷超节点',
    tag: '16 计算柜 + 4 互联柜 · 最大 1024 卡 · 1:5 互动模型',
    total: 627709,
    ready: true,
    cover: 'products/950/cover.png',
    desc: '业界最大规模的商用超节点：整柜液冷、灵衢全互联，最大 1024 颗昇腾 950DT 统一编址。',
    specs: ['最大 1024 × 昇腾 950DT', '最大 256 × 鲲鹏 950', '2 EFLOPS@mxFP4', '256 TB 统一内存', '液冷 + 风冷', '计算柜 2250 × 600 × 1400 mm']
  }
];
