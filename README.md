# 昇腾 950 系列产品 · 1:5 互动模型

网页版 3D 互动模型：首页像展示架一样轮播四款产品（中间那台自动旋转），点进去之后可以转着看、拆开看、看接口、演示换件。

**线上地址** → https://atlas850e.cn/

![首页](docs/01-start.png)

| | |
|---|---|
| ![整机外观](docs/02-home.png) | ![部件名称](docs/03-names.png) |
| ![拆开看](docs/04-explode.png) | ![前面板](docs/05-front.png) |
| ![换件](docs/06-ops.png) | ![看机框里面](docs/09-xray.png) |

手机浏览器也能用，说明和零件名称在底部抽屉里：

| | |
|---|---|
| ![手机首页](docs/07-mobile.png) | ![手机拆开看](docs/08-mobile-explode.png) |

## 说明

- 纯静态网页，双击 `index.html` 就能离线打开
- 首页是展示架：中间的产品最亮、自动旋转，两侧的产品变暗；左右切换或点两侧产品轮到中间，点中间产品或「进入互动模型」进 `viewer.html?p=<产品id>`
- 目前已上线 Atlas 850E 风冷超节点：89 个零件、134 个接口区域，名称和用途对照技术白皮书整理
- 换件场景标出了哪些部件不停机可换、哪些要断电
- 四款产品已全部上线：850E 89 零件、650 89 零件、150 15 零件、950 73 零件
- 站点托管在华为云 OBS（中国-香港），DNS 在华为云云解析，HTTPS 用 Let's Encrypt 证书
- 建模与上线全过程见 [MODELING.md](MODELING.md)，含脚本、坐标、验证方法、踩过的坑和「克隆到别的产品」改动清单

## 目录

| 路径 | 内容 |
|---|---|
| `index.html` `home.css` `home/*.webp` `products.js` | 展示架首页（转台帧雪碧图）、样式与产品清单 |
| `viewer.html` | 查看器骨架，按 `?p=` 加载对应产品 |
| `style.css` | 查看器样式 |
| `products/<id>/model.js` | 该产品的零件模型数据 |
| `products/<id>/panel.js` | 该产品的接口区域与说明文字 |
| `products/<id>/app.js` `ui.js` | 该产品的交互逻辑 |
| `products/<id>/cover.png` | 选择页卡片封面 |
| `sw.js` | 离线缓存 |
| `lib/` | three.js |
| `docs/` | 本页截图 |

---

## 关于我

刘昂（RevolutionLA），做本地优先的 AI 工具、开源硬件和昇腾部署。这个项目在 [GitHub](https://github.com/RevolutionLA-Bot/Atlas_850E_3D) 与 [GitCode](https://gitcode.com/LLLAAAAA/Atlas_850E_3D) 同步维护。

[GitHub 主页](https://github.com/RevolutionLA-Bot) · [GitCode 主页](https://gitcode.com/LLLAAAAA) · [个人站](https://liuang.cn/) · 公众号《理工男的内心骄傲》

有问题请开 Issue；想聊聊合作，欢迎邮件 [liuang0307@foxmail.com](mailto:liuang0307@foxmail.com)。
