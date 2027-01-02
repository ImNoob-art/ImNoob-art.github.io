# Dora.Kaufman's Map Gallery · 地图库

**Interactive 2.5D WebGIS & Cartography Archive of the Russo-Ukrainian War**  
**俄乌战线演变、定量化兵力密度与 2.5D 兵棋态势互动沙盘地图库**

🌐 **Live Site / 线上访问**
- **中文版（总览）**：https://imnoob-art.github.io/
- **English (Overview)**：https://imnoob-art.github.io/?lang=en
- **2.5D 战线兵棋沙盘 / 2.5D Frontline Wargame**：[中文](https://imnoob-art.github.io/#/frontline) · [English](https://imnoob-art.github.io/?lang=en#/frontline)
- **2.5D 兵力密度沙盘 / 2.5D Force Density**：[中文](https://imnoob-art.github.io/#/density) · [English](https://imnoob-art.github.io/?lang=en#/density)

[中文介绍](#中文介绍) · [English Overview](#english-overview) · [Tech Stack](#architecture--tech-stack)

---

## 中文介绍

本项目是一个纯静态部署的轻量级 WebGIS 与高清专题地图作品集，持续记录 2025 年 9 月以来的俄乌战场战线演变、双方兵力密度定量分布以及团级以上部队番号与指挥链态势。

### 核心功能模块

#### 1. 具体前线 · 2.5D 兵棋态势沙盘（`#/frontline`）
- **2.5D 悬浮格网与多底图切换**：采用固定 45° 俯角、360° 水平旋转视角，在前线走廊高精度地形上方构建悬浮 5 km 棋盘格网；支持 `LULC+DEM`、`卫星影像`、`ESRI Standard` 三套底图零闪现切换。
- **北约现代彩色兵牌与指挥体系**：
  - 团级/旅级单位采用平放纸板立体兵棋（零堆叠，仅展示番号与现代北约彩色兵牌）；俄军志愿军（`VOL`）、`BARS` 部队及乌军国土防御旅（`TDF`）统一采用灰色摩托化步兵兵牌；
  - 师级及以上单位采用竖直指挥旗帜（乌军矩形旗 / 俄军菱形旗，旗帜尺寸随建制等级递增）；
  - 点击任意单位高亮其完整**指挥链（Chain of Command）**与上下级隶属关系。
- **历史更新切换**：左上角铃铛按钮提供历史部队数据版本切换（当天有新更新时自动在右上角标记红点），切换时保留当前视角、底图与选中焦点，便于直观对比不同时间节点的部队调动与指挥链重组。
- **番号搜索与快捷聚焦**：支持按俄军 / 乌军分阵营搜索部队番号并一键飞跃高亮；右上角提供 8 个核心前线方向的快捷切换按钮。
- **沙盘推演与纯净截图导出**：
  - 进入「推演模式」可拖拽移动/互换算子、查看原位残影轨迹、绘制红/蓝进攻箭头、右键或点击标灰/隐藏单位，并支持 `Ctrl+Z` 多步撤销与一键还原；
  - 内置纯净 PNG 截图导出（支持当前视口 / `16:9` / `4:3`），保留地图、左下角矢量图例兵牌与右下角透明水印（推演态自动标注「推演示意 · 非实际战线」）。

#### 2. 兵力密度 · 2.5D 态势沙盘（`#/density`）
- 以 10 km 离散六边形网格构建俄乌双方前线兵力密度 3D 柱状地形模型，支持俄军 / 乌军一键切换、实时显示全线兵力比例（`乌军 : 俄军`），以及云层、国界、邻国阴影图层控制。

#### 3. 18 组高分辨率静态专题图集（`maps/`）
- 按「兵力密度 / 兵力热力图（6 组）」「前线态势（3 组总体态势 + 8 组具体前线）」「地图实验室（1 组）」分类归档；
- 采用按需加载与视口裁剪 Canvas 硬件缩放查看器，避免批量预加载高分辨率原图导致的内存暴涨与卡顿。

#### 4. 全局中英双语与移动端适配
- 顶栏支持一键无刷新切换 `中文 / EN`（支持 `?lang=en` / `?lang=zh` 参数与本地偏好记忆），覆盖界面、地名、兵种、指挥链与导出截图；
- 针对手机和平板完整适配单指平移、双指缩放与扭转旋转、底部抽屉式图例/图层面板及触控推演操作。

### 快捷操作

| 交互方式 | 桌面端 | 移动端 |
| :--- | :--- | :--- |
| 移动地图 | 鼠标左键拖拽 / `W A S D` | 单指拖拽 |
| 缩放视角 | 鼠标滚轮 | 双指捏合 / 右侧 `+` `−` 按钮 |
| 水平旋转底图 | 鼠标右键拖拽 / `Q` `E` / 罗盘按钮 | 双指扭转旋转 |
| 查看指挥链 | 左键点击任意算子或指挥旗 | 单指点选单位 |
| 推演操作 | 拖拽移兵 / 绘制箭头 / 右键标灰隐藏 / `Ctrl+Z` 撤销 | 拖拽移兵或画箭 / 点选单位卡片操作 |

---

## English Overview

**Dora.Kaufman's Map Gallery** is a pure-static, lightweight WebGIS platform and high-resolution cartography archive tracking the Russo-Ukrainian War since September 2025—combining quantitative frontline force-density modeling, interactive 2.5D wargame unit counters, and curated tactical map plates.

### Key Highlights

- **2.5D Frontline Wargame Sandbox (`#/frontline`)**
  - Custom 2.5D oblique isometric engine (fixed 45° pitch, 360° yaw rotation) with an elevated 5 km tactical grid plane and 3 switchable basemaps (`LULC+DEM`, `Satellite`, `ESRI Standard`).
  - Zero-stacking cardboard counters for regiment/brigade formations and vertical command flags for division-and-above headquarters (rectangular UA / diamond RU), rendered with modern NATO symbology (including unified grey motorized infantry symbols for RU `VOL`, `BARS`, and UA `TDF` brigades).
  - Click any unit to illuminate its full **Chain of Command (CoC)**, search RU/UA units by designation, jump across 8 major frontline sectors, or open the top-left **Updates** bell menu to switch between discrete historical unit snapshots in place.
  - Built-in **Sandbox Mode** (drag/swap counters with movement trails, draw RU/UA operational arrows, dim/hide units, `Ctrl+Z` undo) and clean **PNG Screenshot Export** (`Viewport` / `16:9` / `4:3`) with vector legend and watermark.
- **2.5D Force Density Diorama (`#/density`)**
  - Extruded 3D hexagonal force-density prisms across Ukraine on a 10 km grid, with instant RU/UA comparison, live `UA : RU` force ratio readout, and toggleable clouds, border, and outer shade layers.
- **18 High-Resolution Map Archives**
  - On-demand viewport-clipped Canvas zoom viewer covering 6 force-density series, 3 macro theater fronts, 8 tactical sector archives, and experimental map styles.
- **Global Bilingual (`中文 | EN`) & Mobile-Ready**
  - Instant in-place language toggle (`?lang=en` / `?lang=zh`) across UI, place names, unit branches, and exported screenshots, plus full multi-touch mobile gestures and drawer HUDs.

---

## Architecture & Tech Stack

The 2.5D map modules run on a **zero-dependency custom Canvas 2D WebGIS engine** designed for pure static hosting (GitHub Pages) with high visual customization:

- **Frontend Engine**: Vanilla JavaScript + HTML5 Canvas 2D (no WebGL/3D or heavy mapping SDKs); affine tile & counter projection (`ctx.transform`), painter's-algorithm depth sorting, offscreen shadow compositing, and programmatic NATO symbol sprite caching.
- **Spatial Reference & Tiles**: Unified **Web Mercator (`EPSG:3857`)** coordinate pipeline; pre-sliced `9×9` WebP corridor tile pyramids (`1024×1024` tiles) paired with on-demand Esri `World_Imagery` XYZ tiles at close zoom.
- **Offline GIS ETL & Delivery**: Python (`GeoPandas`, `Shapely`, `PyProj`, `NumPy`) offline spatial preprocessing (polygon union, corridor clipping, topology simplification, command-chain reconciliation, non-overlapping grid placement) compiled into compact compressed binary payloads (`pack.bin`) decoded client-side via native `DecompressionStream`.

### Repository Structure

```text
.
├── index.html          # Main gallery shell & views (Overview / Density / Frontline / Detail)
├── style.css           # Tactical HUD layout, desktop & mobile responsive styles
├── script.js           # Routing, archive metadata, viewport Canvas zoom viewer
├── i18n.js             # Global Chinese / English localization & place-name dictionary
├── frontline25d.js     # 2.5D frontline wargame engine, NATO renderer, sandbox & PNG export
├── density25d.js       # 2.5D hexagonal force-density diorama engine
├── assets/
│   ├── frontline/      # Pre-sliced 2.5D basemap tiles & compressed frontline pack
│   └── density/        # 2.5D Ukraine relief basemap & compressed force-density pack
├── maps/               # High-resolution historical JPEG map plates (18 series)
├── thumbs/covers/      # Lightweight WebP archive cover thumbnails
└── image/              # Author & partner emblems
```

---

## Attribution & Links

- **Basemap & Terrain Data**: Esri (`World Imagery`, `Sentinel-2 Land Cover`, `World Street/Standard`), Copernicus DEM.
- **Author**: `@D.Kaufman` ([Zhihu / 知乎](https://www.zhihu.com/people/dick-80-60))
- **Community / Partner**: [Kalyna OSINT](https://kalyna.homes/)
