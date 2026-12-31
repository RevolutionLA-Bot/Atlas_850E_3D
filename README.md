# Atlas 850E 风冷超节点 · 1:5 互动模型

网页版 3D 互动模型，可以转着看、拆开看、看接口、演示换件。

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
- 89 个零件、134 个接口区域，名称和用途对照技术白皮书整理
- 换件场景标出了哪些部件不停机可换、哪些要断电
- 建模与上线全过程见 [MODELING.md](MODELING.md)，含脚本、坐标、验证方法、踩过的坑和「克隆到别的产品」改动清单

## 目录

| 路径 | 内容 |
|---|---|
| `index.html` `style.css` `app.js` `ui.js` | 页面与交互 |
| `data/model.js` | 零件模型数据 |
| `data/panel.js` | 前面板接口区域与说明文字 |
| `lib/` | three.js |
| `docs/` | 本页截图 |
