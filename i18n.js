// =========================================================================
// 全局中英双语切换模块（ZH / EN）
// - 支持点击顶栏按钮即时切换（不刷新页面、不丢失当前视角与沙盘推演状态）
// - 支持 localStorage 持久化（键名 dk_map_lang）及 URL 参数 ?lang=en / ?lang=zh
// - 统一覆盖主站首页/总览/详情页、2.5D 兵力密度沙盘、2.5D 兵棋沙盘与截图水印
// =========================================================================
(function () {
  const STORAGE_KEY = "dk_map_lang";

  const STRINGS = {
    zh: {
      // 通用与顶栏
      "site.titleSuffix": "的地图库",
      "site.docTitle": "地图库 · By Dora Kaufman",
      "site.docTitleShort": "D.Kaufman的地图库",
      "site.overviewDocTitle": "总览 - 地图库 · By Dora Kaufman",
      "site.densityDocTitle": "兵力密度 · 2.5D 展示 - 地图库 · By Dora Kaufman",
      "site.frontlineDocTitle": "兵棋2.5D展示与图集 - 地图库 · By Dora Kaufman",
      "site.detailDocTitle": "{name} ({date}) - 地图库",
      "site.loading": "加载中...",
      "site.updatedPrefix": "更新至 {date}",
      "site.mapGallery": "地图库",
      "nav.backLanding": "首页地图",
      "nav.backLandingTitle": "返回地图库首页",
      "nav.backOverviewTitle": "返回总览",
      "nav.zhihu": "知乎：@D.Kaufman ↗",
      "nav.zhihuShort": "知乎 @D.Kaufman ↗",
      "nav.onlineGallery": "线上地图库 ↗",
      "nav.langAria": "切换界面语言",

      // 首页 Hero（本地完整版）
      "hero.titleMain": "地图库",
      "hero.subtitle": "2025年9月以来俄乌战线演变与前线部队兵力密度定量化地图作品集。<br>将鼠标指向右侧俄乌战线区域即可显现红蓝前线并展开导航菜单。",
      "hero.toMenu": "切换到菜单",
      "hero.pinsLockTip": "已在地图标注 8 个具体战线定位点，点击点位直接进入对应地图",
      "hero.revokePins": "✕ 撤销显示",
      "hero.introEnter": "地图内容",
      "hero.popTitleMain": "俄乌战场前线导航",
      "hero.popTitleDensity": "兵力密度 / 兵力热力图 (6)",
      "hero.popOverview": "切换到总览",
      "hero.popOverviewDesc": "浏览全部 3 大分类与 18 个地图专题",
      "hero.popPins": "具体前线",
      "hero.popPinsDesc": "收回窗口，沿战线由北向南生成 8 个战线定位点",
      "hero.popDensity": "兵力热力图",
      "hero.popDensityDesc": "切换至 6 组俄乌兵力密度专题按钮",
      "hero.popDensity25d": "2.5D 兵力密度态势沙盘专题",
      "hero.popEnter": "进入 →",
      "hero.popCount": "{n} 期 →",
      "hero.popBack": "← 返回前线菜单",
      "hero.pinTitle": "点击进入「{name}」地图（共 {n} 期）",

      // 面包屑与介绍
      "crumb.landing": "首页",
      "crumb.home": "总览",
      "crumb.density": "兵力密度/兵力热力图",
      "crumb.frontline": "兵棋2.5D展示与图集",
      "site.intro": "这里是D.Kaufman的地图作品展示网页，主要展示2025年9月以来俄乌战争相关的细致化地图作品。由于地图数据的庞杂性和符号系统的难处理性，相关内容无法在可操作的网页地图上完整显示，因此以图片形式展示。本地图集的最大特点是展示了俄乌战争中双方前线部队的兵力密度，其分析原理并不复杂，但众多OSINT分析师从未进行相关分析，其具体细节图可在下方查看。若各位觉得网站不错，不妨多多转发。更多内容请关注知乎账户@D.kaufman和Kalyna OSINT(B站知乎同名)。",

      // 分类与入口卡片
      "cat.density.title": "兵力密度/兵力热力图",
      "cat.density.desc": "这里是定量化兵力配置图，采用不同公里网格进行离散化兵力统计与叠加显示。你可以明显看出哪些区域是某一方的兵力集中重点，又有哪些区域的兵力明显不足。",
      "cat.frontline.title": "前线态势",
      "cat.frontline.desc": "包含 2.5D 俄乌番号兵棋沙盘与具体前线图集，以及北方、顿涅茨克与南方方向的总体战线演变。",
      "cat.specificFront.title": "具体前线",
      "cat.specificFront.desc": "在这里可以找到不同的大比例尺区域下的具体地图。",
      "cat.lab.title": "地图实验室",
      "cat.lab.desc": "关于制图显示风格、自动化数据处理的测试沙盒。",
      "entry.density.title": "兵力密度 2.5D 展示与图集",
      "entry.density.desc": "2.5D 俄乌兵力密度显示沙盘（ESRI LULC + DEM 地形 底图），并包含兵力密度图集。",
      "entry.frontline.title": "兵棋2.5D展示与图集",
      "entry.frontline.desc": "2.5D俄乌番号显示沙盘，下方包括具体地图",
      "page.densityTitle": "兵力密度 · 2.5D 态势沙盘",
      "page.frontlineTitle": "兵棋2.5D展示与图集",

      // 详情页查看器
      "detail.backOverview": "← 返回总览",
      "detail.backDensity": "← 返回兵力密度",
      "detail.backFrontline": "← 返回具体前线",
      "detail.loading": "地图加载中...",
      "detail.upgrading": "提升高清细节中...",
      "detail.loadFail": "地图加载失败",
      "detail.loadFailNet": "地图加载失败，请检查网络连接",
      "detail.rawLink": "原图 ↗",
      "detail.rawTitle": "在新标签页打开原始未缩放 JPEG",
      "detail.resetZoom": "{pct}% 重置",
      "detail.resetZoomTitle": "重置缩放 [0]",
      "detail.zoomIn": "🔍 点击放大",
      "detail.zoomOut": "❌ 取消放大 (Esc)",
      "detail.zoomInMobile": "🔍 全屏缩放",
      "detail.zoomOutMobile": "✕ 退出放大",
      "detail.prevTitle": "上一期（更早）[←]",
      "detail.nextTitle": "下一期（更新）[→]",

      // 2.5D 兵力密度沙盘（density25d.js）
      "d25.loader": "正在加载 2.5D 兵力密度沙盘...",
      "d25.dateLabel": "UPDATED",
      "d25.ratioLabel": "乌军 : 俄军",
      "d25.legendTitle": "兵力密度色阶",
      "d25.tickExtreme": "极高",
      "d25.tickHigh": "高密度",
      "d25.tickMid": "中密度",
      "d25.tickLow": "低密度",
      "d25.lulcTitle": "地表覆盖",
      "d25.lulcWater": "水体",
      "d25.lulcForest": "林地",
      "d25.lulcCrop": "耕地",
      "d25.lulcGrass": "草地/灌木",
      "d25.lulcBuilt": "建设用地",
      "d25.lulcWetland": "湿地植被",
      "d25.lulcBare": "裸地",
      "d25.sideRu": "俄军",
      "d25.sideUa": "乌军",
      "d25.switchAria": "切换俄军与乌军兵力密度",
      "d25.layerClouds": "云层",
      "d25.layerBorder": "边界",
      "d25.layerNeighbor": "邻国阴影",
      "d25.fsEnter": "全屏",
      "d25.fsExit": "退出",
      "d25.fsTitle": "切换全屏 / 小屏 (Esc 退出)",
      "d25.mobLegend": "图例",
      "d25.mobLayer": "图层",
      "d25.errAuth": "当前域名未授权访问地图数据",
      "d25.errLoad": "2.5D 沙盘数据加载失败",

      // 2.5D 兵棋沙盘（frontline25d.js）
      "f25.loader": "正在加载 2.5D 前线高精地形与俄乌兵棋数据...",
      "f25.dateLabel": "UPDATED",
      "f25.yawTitle": "右键左右拖动或按 Q / E 水平旋转底图（点击罗盘复位 45°）",
      "f25.searchUa": "乌军",
      "f25.searchRu": "俄军",
      "f25.searchPhUa": "搜乌军番号",
      "f25.searchPhRu": "搜俄军番号",
      "f25.searchClose": "收起",
      "f25.mobSearch": "🔍 搜番号",
      "f25.searchEmpty": "未在{faction}中找到匹配番号",
      "f25.legendSheetTitle": "图例与兵牌说明",
      "f25.legendTitle": "图例",
      "f25.legCtrl": "实际控制",
      "f25.legInfil": "渗透区域",
      "f25.legUa": "乌军算子 / 矩旗",
      "f25.legRu": "俄军算子 / 菱旗",
      "f25.natoTitle": "兵牌",
      "f25.natoInf": "步兵/机步/AC",
      "f25.natoArmor": "装甲/重机/突击",
      "f25.natoArty": "炮兵/防空",
      "f25.natoAir": "乌空突 / 俄VDV",
      "f25.natoMar": "乌海步 / 俄海步",
      "f25.natoNg": "国民警卫队",
      "f25.natoUav": "无人机",
      "f25.natoMtn": "山地/警察/工兵",
      "f25.natoMotor": "防卫/志愿/BARS",
      "f25.natoRecon": "侦察/特战",
      "f25.updTitle": "更新",
      "f25.updBtnTitle": "查看并切换部队数据更新",
      "f25.hintBottom": "WASD 移动 · 右键/Q/E 旋转视角 · 点击单位显示指挥链",
      "f25.sbBadge": "推演模式",
      "f25.sbBadgeCnt": "推演模式 · 已改动 {n}",
      "f25.sbMoveFull": "移动算子",
      "f25.sbMoveShort": "移动",
      "f25.sbRuArrowFull": "红箭标绘",
      "f25.sbRuArrowShort": "红箭",
      "f25.sbUaArrowFull": "蓝箭标绘",
      "f25.sbUaArrowShort": "蓝箭",
      "f25.sbTrails": "轨迹",
      "f25.sbUndo": "撤销",
      "f25.sbUndoTitle": "撤销上一步 (Ctrl+Z)",
      "f25.sbReset": "还原",
      "f25.sbResetTitle": "还原所有算子与标绘",
      "f25.sbShot": "截图",
      "f25.sbExitFull": "退出并还原",
      "f25.sbExitShort": "退出",
      "f25.sbHintDesktop": "左键拖动算子跨格移动/互换（零堆叠） · 单击右键可标灰/隐藏/还原单位或删箭头 · Ctrl+Z 撤销",
      "f25.sbHintMobile": "单指拖动移兵/画箭 · 点选单位可标灰/隐藏 · 点箭头可删 · 双指缩放旋转",
      "f25.ctxDim": "标灰（撤防 / 损毁）",
      "f25.ctxUndim": "取消标灰",
      "f25.ctxHide": "临时隐藏",
      "f25.ctxShow": "恢复显示",
      "f25.ctxReset": "还原此单位",
      "f25.ucDim": "标灰",
      "f25.ucUndim": "取消标灰",
      "f25.ucHide": "隐藏",
      "f25.ucShow": "恢复显示",
      "f25.ucReset": "还原",
      "f25.arrowDel": "✕ 删除此进攻箭头",
      "f25.shotTitle": "地图截图导出",
      "f25.shotSandboxPill": "推演示意水印",
      "f25.shotAspect": "画幅比例",
      "f25.shotViewport": "当前视口",
      "f25.shot169": "16:9 横屏",
      "f25.shot43": "4:3 配图",
      "f25.shotIncLegend": "包含左下角图例与兵牌",
      "f25.shotIncCmd": "包含选中指挥链",
      "f25.shotIncTrails": "包含推演轨迹与标绘箭头",
      "f25.shotMobTip": "手机端（微信 / iOS Safari）若点击保存无响应，可直接长按上方预览图保存到相册。",
      "f25.shotCancel": "取消",
      "f25.shotConfirm": "确认保存 PNG",
      "f25.layerSheetTitle": "图层与底图设置",
      "f25.bmPrefix": "底图 · {name}",
      "f25.bmLulcName": "LULC+DEM",
      "f25.bmLulcDesc": "地表覆盖 + 强化地形起伏",
      "f25.bmSatName": "卫星影像",
      "f25.bmSatDesc": "ESRI 高清真实卫星底图",
      "f25.bmEsriName": "ESRI Standard",
      "f25.bmEsriDesc": "离线标准矢量街道地形",
      "f25.btnSandbox": "推演",
      "f25.btnSandboxOn": "推演中",
      "f25.btnSandboxTitle": "进入/退出推演编辑模式（可拖拽算子与标绘箭头）",
      "f25.btnShot": "截图",
      "f25.btnShotTitle": "导出纯净地图截图（含左下角图例与右下角水印）",
      "f25.layerRuFlat": "俄军兵棋",
      "f25.layerRuHq": "俄军指挥部",
      "f25.layerUaFlat": "乌军兵棋",
      "f25.layerUaHq": "乌军指挥部",
      "f25.layerGrid": "格网",
      "f25.layerZones": "占领区",
      "f25.fsEnter": "全屏",
      "f25.fsExit": "退出",
      "f25.fsTitle": "切换全屏 / 小屏 (Esc 退出)",
      "f25.mobLayer": "图层",
      "f25.mobLegend": "图例",
      "f25.mobSandbox": "推演",
      "f25.mobSandboxOn": "推演中",
      "f25.mobShot": "截图",
      "f25.ucNum": "算子番号",
      "f25.ucCorpsUa": "所属军团",
      "f25.ucCorpsRu": "所属师/军",
      "f25.ucArmyUa": "上级集群",
      "f25.ucArmyRu": "集团军/集群",
      "f25.ucParent": "直属上级",
      "f25.ucParentNone": "地图外/独立部队",
      "f25.ucKids": "下辖单位",
      "f25.ucKidsMore": " 等 {n} 部",
      "f25.wmTitle": "Dora.Kaufman 的地图库",
      "f25.wmSandbox": "推演示意 · 非实际战线",
      "f25.errAuth": "当前域名未授权访问地图数据",
      "f25.errLoad": "前线 2.5D 沙盘加载失败",

      // 独立版 frontline-25d-local 顶部文案
      "local.docTitle": "具体前线 · 2.5D 兵棋态势沙盘 - Dora.Kaufman 的地图库",
      "local.dateTag": "具体前线 · 2.5D 兵棋沙盘（本地部署版）",
      "local.subTitle": "具体前线 · 2.5D 兵棋态势沙盘",
      "local.subMeta": "前线走廊高精 LULC + 强化 DEM 起伏 · 悬浮网格平面 · 俄乌团级及以上兵棋与师级以上指挥旗帜（点击单位查看指挥链）"
    },

    en: {
      // Common & Top Bar
      "site.titleSuffix": "'s Map Gallery",
      "site.docTitle": "Map Gallery · By Dora Kaufman",
      "site.docTitleShort": "Dora.Kaufman's Map Gallery",
      "site.overviewDocTitle": "Overview - Dora.Kaufman's Map Gallery",
      "site.densityDocTitle": "Force Density 2.5D - Dora.Kaufman's Map Gallery",
      "site.frontlineDocTitle": "2.5D Wargame Map & Archive - Dora.Kaufman's Map Gallery",
      "site.detailDocTitle": "{name} ({date}) - Map Gallery",
      "site.loading": "Loading...",
      "site.updatedPrefix": "Updated {date}",
      "site.mapGallery": "Map Gallery",
      "nav.backLanding": "Home Map",
      "nav.backLandingTitle": "Back to Home Map",
      "nav.backOverviewTitle": "Back to Overview",
      "nav.zhihu": "Zhihu: @D.Kaufman ↗",
      "nav.zhihuShort": "Zhihu @D.Kaufman ↗",
      "nav.onlineGallery": "Live Site ↗",
      "nav.langAria": "Switch interface language",

      // Landing Hero
      "hero.titleMain": "Map Gallery",
      "hero.subtitle": "High-detail Russo-Ukrainian War frontlines and quantitative force-density maps since Sep 2025.<br>Hover over the frontline on the right to illuminate the contact line and open quick navigation.",
      "hero.toMenu": "Open Menu",
      "hero.pinsLockTip": "8 sector pins are shown on the map — click any sector to open its map archive",
      "hero.revokePins": "✕ Clear Pins",
      "hero.introEnter": "Explore Maps",
      "hero.popTitleMain": "Frontline Quick Navigation",
      "hero.popTitleDensity": "Force Density / Heatmaps (6)",
      "hero.popOverview": "Go to Overview",
      "hero.popOverviewDesc": "Browse all 3 categories and 18 map archives",
      "hero.popPins": "Frontline Sectors",
      "hero.popPinsDesc": "Close menu and drop 8 north-to-south sector pins on the map",
      "hero.popDensity": "Force Density Maps",
      "hero.popDensityDesc": "Open the 2.5D sandbox and 6 quantitative force-density series",
      "hero.popDensity25d": "2.5D Force Density Diorama & Archive",
      "hero.popEnter": "Open →",
      "hero.popCount": "{n} maps →",
      "hero.popBack": "← Back to Menu",
      "hero.pinTitle": "Open \"{name}\" archive ({n} maps)",

      // Breadcrumb & Intro
      "crumb.landing": "Home",
      "crumb.home": "Overview",
      "crumb.density": "Force Density / Heatmaps",
      "crumb.frontline": "2.5D Wargame Map & Archive",
      "site.intro": "Welcome to D.Kaufman's cartography archive, showcasing detailed maps of the Russo-Ukrainian War since September 2025. Because the underlying spatial data and tactical symbology are dense, full historical plates are presented as high-resolution images alongside interactive 2.5D sandboxes. A core focus of this gallery is quantitative frontline force density — a straightforward yet rarely mapped OSINT metric, available in both 2.5D and full-resolution plates below. Feel free to share, and follow @D.Kaufman on Zhihu and Kalyna OSINT (Bilibili / Zhihu) for updates.",

      // Categories & Entry Cards
      "cat.density.title": "Force Density / Heatmaps",
      "cat.density.desc": "Quantitative force-deployment maps aggregating unit density across discrete grid cells, highlighting areas of force concentration and thinly held sectors on both sides.",
      "cat.frontline.title": "Frontline Situation",
      "cat.frontline.desc": "Includes the interactive 2.5D RU/UA wargame counter sandbox, sector map archives, and macro theater updates for the Northern, Donetsk, and Southern fronts.",
      "cat.specificFront.title": "Frontline Sectors",
      "cat.specificFront.desc": "Large-scale tactical map series covering individual frontline sectors.",
      "cat.lab.title": "Map Lab",
      "cat.lab.desc": "Experimental sandbox for cartographic styles, symbology, and automated data workflows.",
      "entry.density.title": "Force Density 2.5D Sandbox & Archive",
      "entry.density.desc": "Interactive 2.5D RU/UA force-density terrain diorama (ESRI LULC + DEM) with the complete force-density map archive below.",
      "entry.frontline.title": "2.5D Wargame Map & Archive",
      "entry.frontline.desc": "2.5D RU/UA unit-counter tactical sandbox, with detailed sector map archives below.",
      "page.densityTitle": "Force Density · 2.5D Sandbox",
      "page.frontlineTitle": "2.5D Wargame Map & Archive",

      // Detail Viewer
      "detail.backOverview": "← Overview",
      "detail.backDensity": "← Force Density",
      "detail.backFrontline": "← Frontline Sectors",
      "detail.loading": "Loading map...",
      "detail.upgrading": "Loading hi-res detail...",
      "detail.loadFail": "Failed to load map",
      "detail.loadFailNet": "Failed to load map. Check network connection.",
      "detail.rawLink": "Raw JPEG ↗",
      "detail.rawTitle": "Open full-resolution original JPEG in a new tab",
      "detail.resetZoom": "{pct}% Reset",
      "detail.resetZoomTitle": "Reset Zoom [0]",
      "detail.zoomIn": "🔍 Zoom In",
      "detail.zoomOut": "❌ Exit Zoom (Esc)",
      "detail.zoomInMobile": "🔍 Zoom",
      "detail.zoomOutMobile": "✕ Exit Zoom",
      "detail.prevTitle": "Previous (Older) [←]",
      "detail.nextTitle": "Next (Newer) [→]",

      // 2.5D Force Density (density25d.js)
      "d25.loader": "Loading 2.5D force density diorama...",
      "d25.dateLabel": "UPDATED",
      "d25.ratioLabel": "UA : RU",
      "d25.legendTitle": "Force Density",
      "d25.tickExtreme": "Extreme",
      "d25.tickHigh": "High",
      "d25.tickMid": "Medium",
      "d25.tickLow": "Low",
      "d25.lulcTitle": "Land Cover",
      "d25.lulcWater": "Water",
      "d25.lulcForest": "Forest",
      "d25.lulcCrop": "Cropland",
      "d25.lulcGrass": "Grass / Shrub",
      "d25.lulcBuilt": "Built-up",
      "d25.lulcWetland": "Wetland",
      "d25.lulcBare": "Bare Ground",
      "d25.sideRu": "RU",
      "d25.sideUa": "UA",
      "d25.switchAria": "Switch between Russian and Ukrainian force density",
      "d25.layerClouds": "Clouds",
      "d25.layerBorder": "Border",
      "d25.layerNeighbor": "Outer Shade",
      "d25.fsEnter": "Full",
      "d25.fsExit": "Exit",
      "d25.fsTitle": "Toggle Fullscreen (Esc to exit)",
      "d25.mobLegend": "Legend",
      "d25.mobLayer": "Layers",
      "d25.errAuth": "Unauthorized host for map data",
      "d25.errLoad": "Failed to load 2.5D density data",

      // 2.5D Frontline Wargame (frontline25d.js)
      "f25.loader": "Loading 2.5D frontline terrain & RU/UA wargame units...",
      "f25.dateLabel": "UPDATED",
      "f25.yawTitle": "Right-drag or press Q / E to rotate camera (click compass to reset 45°)",
      "f25.searchUa": "UA",
      "f25.searchRu": "RU",
      "f25.searchPhUa": "Search UA unit",
      "f25.searchPhRu": "Search RU unit",
      "f25.searchClose": "Close",
      "f25.mobSearch": "🔍 Search",
      "f25.searchEmpty": "No matching {faction} units found",
      "f25.legendSheetTitle": "Legend & NATO Symbols",
      "f25.legendTitle": "Legend",
      "f25.legCtrl": "Russian-held",
      "f25.legInfil": "Infiltration",
      "f25.legUa": "UA Counter / Flag",
      "f25.legRu": "RU Counter / Diamond",
      "f25.natoTitle": "NATO Symbols",
      "f25.natoInf": "Inf / Mech / AC",
      "f25.natoArmor": "Armor / Hvy / Assault",
      "f25.natoArty": "Artillery / AD",
      "f25.natoAir": "UA DShV / RU VDV",
      "f25.natoMar": "UA / RU Marines",
      "f25.natoNg": "National Guard",
      "f25.natoUav": "UAV / Drone",
      "f25.natoMtn": "Mtn / Police / Eng",
      "f25.natoMotor": "TDF / VOL / BARS",
      "f25.natoRecon": "Recon / SOF",
      "f25.updTitle": "Updates",
      "f25.updBtnTitle": "View and switch unit data updates",
      "f25.hintBottom": "WASD pan · Right-drag/Q/E rotate · Click unit for CoC",
      "f25.sbBadge": "Sandbox",
      "f25.sbBadgeCnt": "Sandbox · {n} edits",
      "f25.sbMoveFull": "Move Units",
      "f25.sbMoveShort": "Move",
      "f25.sbRuArrowFull": "RU Arrow",
      "f25.sbRuArrowShort": "Red",
      "f25.sbUaArrowFull": "UA Arrow",
      "f25.sbUaArrowShort": "Blue",
      "f25.sbTrails": "Trails",
      "f25.sbUndo": "Undo",
      "f25.sbUndoTitle": "Undo last action (Ctrl+Z)",
      "f25.sbReset": "Reset",
      "f25.sbResetTitle": "Reset all unit moves & arrows",
      "f25.sbShot": "Shot",
      "f25.sbExitFull": "Exit & Reset",
      "f25.sbExitShort": "Exit",
      "f25.sbHintDesktop": "Left-drag units to move/swap (no stacking) · Right-click unit to dim/hide/reset or delete arrow · Ctrl+Z undo",
      "f25.sbHintMobile": "Drag to move/draw · Tap unit to dim/hide · Tap arrow to delete · Pinch to zoom/rotate",
      "f25.ctxDim": "Dim (Withdrawn / Depleted)",
      "f25.ctxUndim": "Restore Color",
      "f25.ctxHide": "Hide Unit",
      "f25.ctxShow": "Unhide Unit",
      "f25.ctxReset": "Reset This Unit",
      "f25.ucDim": "Dim",
      "f25.ucUndim": "Undim",
      "f25.ucHide": "Hide",
      "f25.ucShow": "Show",
      "f25.ucReset": "Reset",
      "f25.arrowDel": "✕ Delete Arrow",
      "f25.shotTitle": "Export Map Screenshot",
      "f25.shotSandboxPill": "Sandbox Watermark",
      "f25.shotAspect": "Aspect Ratio",
      "f25.shotViewport": "Viewport",
      "f25.shot169": "16:9 Wide",
      "f25.shot43": "4:3 Standard",
      "f25.shotIncLegend": "Include legend & NATO symbols",
      "f25.shotIncCmd": "Include selected chain of command",
      "f25.shotIncTrails": "Include move trails & arrows",
      "f25.shotMobTip": "On mobile (WeChat / iOS Safari), if Save doesn't trigger, long-press the preview image above to save.",
      "f25.shotCancel": "Cancel",
      "f25.shotConfirm": "Save PNG",
      "f25.layerSheetTitle": "Layers & Basemap",
      "f25.bmPrefix": "Map · {name}",
      "f25.bmLulcName": "LULC+DEM",
      "f25.bmLulcDesc": "Land cover + enhanced relief shading",
      "f25.bmSatName": "Satellite",
      "f25.bmSatDesc": "ESRI high-res satellite imagery",
      "f25.bmEsriName": "ESRI Standard",
      "f25.bmEsriDesc": "Offline standard street & topo map",
      "f25.btnSandbox": "Sandbox",
      "f25.btnSandboxOn": "Editing",
      "f25.btnSandboxTitle": "Enter/exit sandbox editing mode (drag units & draw arrows)",
      "f25.btnShot": "Shot",
      "f25.btnShotTitle": "Export clean PNG screenshot (with legend & watermark)",
      "f25.layerRuFlat": "RU Units",
      "f25.layerRuHq": "RU HQ",
      "f25.layerUaFlat": "UA Units",
      "f25.layerUaHq": "UA HQ",
      "f25.layerGrid": "Grid",
      "f25.layerZones": "Zones",
      "f25.fsEnter": "Full",
      "f25.fsExit": "Exit",
      "f25.fsTitle": "Toggle Fullscreen (Esc to exit)",
      "f25.mobLayer": "Layers",
      "f25.mobLegend": "Legend",
      "f25.mobSandbox": "Sandbox",
      "f25.mobSandboxOn": "Editing",
      "f25.mobShot": "Shot",
      "f25.ucNum": "Unit No.",
      "f25.ucCorpsUa": "Corps",
      "f25.ucCorpsRu": "Div / Corps",
      "f25.ucArmyUa": "Group / Cmd",
      "f25.ucArmyRu": "Army / Group",
      "f25.ucParent": "Direct HQ",
      "f25.ucParentNone": "Off-map / Independent",
      "f25.ucKids": "Subordinates",
      "f25.ucKidsMore": " (+{n} total)",
      "f25.wmTitle": "Dora.Kaufman's Map Gallery",
      "f25.wmSandbox": "Sandbox Illustration · Not Actual Frontline",
      "f25.errAuth": "Unauthorized host for map data",
      "f25.errLoad": "Failed to load 2.5D frontline sandbox",

      // Standalone frontline-25d-local header
      "local.docTitle": "Frontline 2.5D Wargame Sandbox - Dora.Kaufman's Map Gallery",
      "local.dateTag": "Frontline · 2.5D Wargame Sandbox (Local Build)",
      "local.subTitle": "Frontline · 2.5D Wargame Sandbox",
      "local.subMeta": "High-res LULC + enhanced DEM relief · Elevated grid plane · RU/UA regiment+ counters & division+ HQ flags (click any unit for Chain of Command)"
    }
  };

  // 全部 18 个静态地图文件夹的英文名称与描述
  const FRONT_ITEMS_EN = {
    xiao: {
      name: "Force Density RU & UA (5 km)",
      desc: "Combined Russian and Ukrainian force density map on a 5 km grid."
    },
    zhong: {
      name: "Force Density RU & UA (10 km)",
      desc: "Combined Russian and Ukrainian force density map on a 10 km grid. Overlapping cells are shown separately in single-side series."
    },
    RUzhong: {
      name: "Force Density RU (10 km)",
      desc: "Russian forces deployment density map on a 10 km grid."
    },
    RUfull: {
      name: "Force Density RU (Full)",
      desc: "Full-theater Russian force density map updated mid-month or month-end (10 km grid)."
    },
    UAzhong: {
      name: "Force Density UA (10 km)",
      desc: "Ukrainian forces deployment density map on a 10 km grid."
    },
    UAfull: {
      name: "Force Density UA (Full)",
      desc: "Full-theater Ukrainian force density map updated mid-month or month-end (10 km grid)."
    },
    north: {
      name: "Northern Front",
      desc: "Latest operational map tracking Kharkiv and northern border sectors."
    },
    donbas: {
      name: "Donetsk Front",
      desc: "Defensive situation and frontline evolution across Donetsk Oblast."
    },
    south: {
      name: "Southern Front",
      desc: "Frontline situation across Zaporizhzhia and Dnipropetrovsk (Oleksandrivka) axes."
    },
    Kostiantynivka: {
      name: "Kostiantynivka",
      desc: "Irregularly updated map of the Kostiantynivka axis, defended by the Ukrainian 19th Army Corps."
    },
    Oleksandrivka: {
      name: "Oleksandrivka",
      desc: "Also known as the Dnipropetrovsk axis; Joint Rapid Reaction / Assault Forces, 20th AC, 8th Air Assault Corps, and 9th AC operate here."
    },
    Zaporizhzhia: {
      name: "Zaporizhzhia",
      desc: "Zaporizhzhia Oblast tactical situation map, primarily defended by the Ukrainian 17th Army Corps."
    },
    Lyman: {
      name: "Lyman",
      desc: "Tactical situation around Lyman, primarily defended by the Ukrainian 3rd Army Corps."
    },
    Kupiansk: {
      name: "Kupiansk",
      desc: "Tactical situation around Kupiansk, with the 10th AC and search-and-strike groups under the 2nd Corps deployed."
    },
    Dobropillia: {
      name: "Dobropillia",
      desc: "Tactical situation on the Dobropillia axis, where the 7th Rapid Reaction Corps and 1st Azov Corps operate."
    },
    Sumy: {
      name: "Sumy",
      desc: "Northern and eastern Sumy border sector; Kursk Group (8th Corps) and 18th AC hold the north, 14th AC the east."
    },
    VelykyiBurluk: {
      name: "Velykyi Burluk",
      desc: "Northeastern Kharkiv border corner, defended by the 16th Army Corps and elements of the 14th AC."
    },
    Lab1: {
      name: "Map Styles",
      desc: "Experimental frontline styles, Ukrainian Army Corps structures, and chain-of-command visualizations."
    }
  };

  // 26 类兵种英文映射
  const BRANCH_EN = {
    infantry: "Infantry",
    mech: "Mechanized / Motor Rifle",
    heavy_mech: "Heavy Mechanized",
    armor: "Armor / Tank",
    assault: "Assault Unit",
    air_assault: "Airborne / Air Assault",
    marine: "Naval Infantry / Marines",
    mountain: "Mountain Infantry",
    tdf: "Territorial Defense (TDF)",
    vol: "Volunteer (VOL)",
    bars: "BARS Unit",
    ng: "National Guard",
    ng_elite: "Azov / Khartiia NG Corps",
    border: "Border Guard",
    police: "National Police",
    recon: "Reconnaissance",
    sof: "Special Operations",
    artillery: "Tube Artillery",
    rocket_art: "Rocket Artillery / Missile",
    air_defense: "Air Defense",
    uav: "Unmanned Systems (UAV)",
    aviation: "Army Aviation",
    engineer: "Engineers",
    cbrn: "CBRN Protection",
    ew: "EW / Signals",
    support: "Logistics / Support",
    ua_ac: "Army Corps (AC)",
    hq: "Combined HQ"
  };

  // 8 个战线快捷聚焦名称（英文）
  const SECTOR_EN = {
    Sumy: "Sumy",
    VelykyiBurluk: "Velykyi Burluk",
    Kupiansk: "Kupiansk",
    Lyman: "Lyman",
    Kostiantynivka: "Kostiantynivka",
    Dobropillia: "Dobropillia",
    Oleksandrivka: "Oleksandrivka",
    Zaporizhzhia: "Zaporizhzhia"
  };

  // 全图 38 个兵力密度城市 + 81 个前线城镇英文地名对照表
  const PLACE_EN = {
    "基辅": "Kyiv",
    "哈尔科夫": "Kharkiv",
    "第聂伯罗": "Dnipro",
    "扎波罗热": "Zaporizhzhia",
    "敖德萨": "Odesa",
    "利沃夫": "Lviv",
    "赫尔松": "Kherson",
    "苏梅": "Sumy",
    "苏梅市": "Sumy",
    "文尼察": "Vinnytsia",
    "切尔诺夫策": "Chernivtsi",
    "乌日霍罗德": "Uzhhorod",
    "卢茨克": "Lutsk",
    "伊万诺-弗兰科夫斯克": "Ivano-Frankivsk",
    "罗夫诺": "Rivne",
    "捷尔诺波尔": "Ternopil",
    "赫梅利尼茨基": "Khmelnytskyi",
    "日托米尔": "Zhytomyr",
    "切尔尼戈夫": "Chernihiv",
    "波尔塔瓦": "Poltava",
    "切尔卡瑟": "Cherkasy",
    "尼古拉耶夫": "Mykolaiv",
    "顿涅茨克": "Donetsk",
    "马里乌波尔": "Mariupol",
    "塞瓦斯托波尔": "Sevastopol",
    "卢甘斯克": "Luhansk",
    "辛菲罗波尔": "Simferopol",
    "梅利托波尔": "Melitopol",
    "波克罗夫斯克": "Pokrovsk",
    "北顿涅茨克": "Sievierodonetsk",
    "顿河畔罗斯托夫": "Rostov-on-Don",
    "沃罗涅日": "Voronezh",
    "克拉斯诺达尔": "Krasnodar",
    "库尔斯克": "Kursk",
    "别尔哥罗德": "Belgorod",
    "布良斯克": "Bryansk",
    "华沙": "Warsaw",
    "基希讷乌": "Chisinau",
    "布加勒斯特": "Bucharest",
    "克里沃罗格": "Kryvyi Rih",
    "克拉马托尔斯克": "Kramatorsk",
    "斯拉维扬斯克": "Sloviansk",
    "巴甫洛格勒": "Pavlohrad",
    "米尔诺赫拉德": "Myrnohrad",
    "多布罗皮利亚": "Dobropillia",
    "康斯坦丁尼夫卡": "Kostiantynivka",
    "德鲁日科夫卡": "Druzhkivka",
    "红利曼": "Lyman",
    "伊久姆": "Izium",
    "库普扬斯克": "Kupiansk",
    "沃夫昌斯克": "Vovchansk",
    "大布尔卢克": "Velykyi Burluk",
    "托克马克": "Tokmak",
    "别尔江斯克": "Berdiansk",
    "奥里希夫": "Orikhiv",
    "胡里艾伯勒": "Huliaipole",
    "尼科波尔": "Nikopol",
    "利西昌斯克": "Lysychansk",
    "巴赫穆特": "Bakhmut",
    "霍尔利夫卡": "Horlivka",
    "马基伊夫卡": "Makiivka",
    "斯瓦托韦": "Svatove",
    "克雷明纳": "Kreminna",
    "斯塔罗比尔斯克": "Starobilsk",
    "洛佐瓦": "Lozova",
    "巴拉克利亚": "Balakliia",
    "丘古耶夫": "Chuhuiv",
    "阿赫特尔卡": "Okhtyrka",
    "科诺托普": "Konotop",
    "能源城": "Enerhodar",
    "新卡霍夫卡": "Nova Kakhovka",
    "瓦卢伊基": "Valuyki",
    "舍别基诺": "Shebekino",
    "塔甘罗格": "Taganrog",
    "梅若瓦": "Mezhova",
    "波克罗夫斯凯": "Pokrovske",
    "大新西尔卡": "Velyka Novosilka",
    "库拉霍韦": "Kurakhove",
    "塞利多韦": "Selydove",
    "武赫莱达尔": "Vuhledar",
    "阿夫迪伊夫卡": "Avdiivka",
    "奥切雷季内": "Ocheretyne",
    "托列茨克": "Toretsk",
    "恰西夫亚尔": "Chasiv Yar",
    "西韦尔斯克": "Siversk",
    "索莱达尔": "Soledar",
    "博罗瓦": "Borova",
    "巴尔温科韦": "Barvinkove",
    "比洛泽尔斯凯": "Bilozerske",
    "亚历山德里夫卡": "Oleksandrivka",
    "斯维亚托希尔斯克": "Sviatohirsk",
    "舍甫琴科韦": "Shevchenkove",
    "德沃里奇纳": "Dvorichna",
    "利普齐": "Lyptsi",
    "斯捷普诺希尔斯克": "Stepnohirsk",
    "卡缅斯凯": "Kamianske",
    "波洛希": "Polohy",
    "瓦西里夫卡": "Vasylivka",
    "苏贾": "Sudzha",
    "格卢什科沃": "Glushkovo",
    "沃尔诺瓦哈": "Volnovakha",
    "德巴尔采韦": "Debaltseve",
    "阿尔切夫斯克": "Alchevsk",
    "罗金斯凯": "Rodynske"
  };

  function detectInitialLang() {
    try {
      const params = new URLSearchParams(window.location.search || "");
      const q = (params.get("lang") || "").toLowerCase();
      if (q === "en" || q === "zh") return q;
    } catch (_) {}
    try {
      const saved = (localStorage.getItem(STORAGE_KEY) || "").toLowerCase();
      if (saved === "en" || saved === "zh") return saved;
    } catch (_) {}
    return "zh";
  }

  let currentLang = detectInitialLang();
  const listeners = new Set();

  function applyHtmlLangAttr() {
    document.documentElement.lang = currentLang === "en" ? "en" : "zh-CN";
  }
  applyHtmlLangAttr();

  function formatDate(dateStr) {
    const parts = String(dateStr || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr || "";
    if (currentLang === "en") {
      const mons = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const mo = Math.max(1, Math.min(12, parts[1])) - 1;
      return `${mons[mo]} ${parts[2]}, ${parts[0]}`;
    }
    return `${parts[0]}年${parts[1]}月${parts[2]}日`;
  }

  function t(key, params) {
    const table = STRINGS[currentLang] || STRINGS.zh;
    let val = (key in table) ? table[key] : ((key in STRINGS.zh) ? STRINGS.zh[key] : key);
    if (params && typeof val === "string") {
      for (const k of Object.keys(params)) {
        val = val.replace(new RegExp(`\\{${k}\\}`, "g"), String(params[k]));
      }
    }
    return val;
  }

  function getPlaceName(zhName) {
    if (currentLang !== "en") return zhName;
    return PLACE_EN[zhName] || zhName;
  }

  function getSectorName(sectorId, zhFallback) {
    if (currentLang !== "en") return zhFallback;
    return SECTOR_EN[sectorId] || PLACE_EN[zhFallback] || zhFallback;
  }

  function getBranchName(branchKey, zhFallback) {
    if (currentLang !== "en") return zhFallback || "部队";
    return BRANCH_EN[branchKey] || "Unit";
  }

  function getFrontMeta(front) {
    if (!front) return { name: "", desc: "" };
    if (currentLang !== "en") return { name: front.name, desc: front.desc };
    const en = FRONT_ITEMS_EN[front.id];
    return en ? { name: en.name, desc: en.desc } : { name: front.name, desc: front.desc };
  }

  function getCategoryMeta(zhCategory, zhDesc) {
    if (zhCategory === "兵力密度/兵力热力图") {
      return { title: t("cat.density.title"), desc: t("cat.density.desc") };
    }
    if (zhCategory === "前线态势") {
      return { title: t("cat.frontline.title"), desc: t("cat.frontline.desc") };
    }
    if (zhCategory === "地图实验室") {
      return { title: t("cat.lab.title"), desc: t("cat.lab.desc") };
    }
    return { title: zhCategory, desc: zhDesc };
  }

  function applyDom(root) {
    const scope = root || document;
    scope.querySelectorAll("[data-i18n]").forEach(el => {
      const k = el.getAttribute("data-i18n");
      if (k) el.textContent = t(k);
    });
    scope.querySelectorAll("[data-i18n-html]").forEach(el => {
      const k = el.getAttribute("data-i18n-html");
      if (k) el.innerHTML = t(k);
    });
    scope.querySelectorAll("[data-i18n-title]").forEach(el => {
      const k = el.getAttribute("data-i18n-title");
      if (k) el.setAttribute("title", t(k));
    });
    scope.querySelectorAll("[data-i18n-aria]").forEach(el => {
      const k = el.getAttribute("data-i18n-aria");
      if (k) el.setAttribute("aria-label", t(k));
    });
    scope.querySelectorAll("[data-lang-opt]").forEach(btn => {
      const active = btn.getAttribute("data-lang-opt") === currentLang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function bindLangButtons(root) {
    const scope = root || document;
    scope.querySelectorAll("[data-lang-opt]").forEach(btn => {
      if (btn.dataset.i18nBound) return;
      btn.dataset.i18nBound = "1";
      btn.addEventListener("click", e => {
        e.stopPropagation();
        setLang(btn.getAttribute("data-lang-opt"));
      });
    });
    applyDom(scope);
  }

  function setLang(next) {
    const target = next === "en" ? "en" : "zh";
    if (target === currentLang) {
      applyHtmlLangAttr();
      applyDom(document);
      return;
    }
    currentLang = target;
    try { localStorage.setItem(STORAGE_KEY, currentLang); } catch (_) {}
    applyHtmlLangAttr();
    applyDom(document);
    listeners.forEach(fn => {
      try { fn(currentLang); } catch (err) { console.error("[SiteI18n]", err); }
    });
    try {
      window.dispatchEvent(new CustomEvent("dk-lang-change", { detail: { lang: currentLang } }));
    } catch (_) {}
  }

  function onChange(fn) {
    if (typeof fn !== "function") return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  window.SiteI18n = {
    getLang: () => currentLang,
    isEn: () => currentLang === "en",
    setLang,
    toggle: () => setLang(currentLang === "en" ? "zh" : "en"),
    t,
    formatDate,
    getPlaceName,
    getSectorName,
    getBranchName,
    getFrontMeta,
    getCategoryMeta,
    applyDom,
    bindLangButtons,
    onChange
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => bindLangButtons(document));
  } else {
    bindLangButtons(document);
  }
})();
