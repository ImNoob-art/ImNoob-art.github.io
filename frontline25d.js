// =========================================================================
// 具体前线 · 2.5D WARNO 风格兵棋态势沙盘引擎 v6
// - 3 种底图下拉切换：LULC+强化DEM | 卫星影像（离线+在线增强） | ESRI Standard（零串图闪现）
// - 左上角新增俄军/乌军部队番号搜索（自动聚焦高亮与指挥链联动）
// - 推演模式：拖拽移动/零堆叠互换、原位残影轨迹、红/蓝进攻箭头标绘、右键标灰/隐藏、Ctrl+Z 撤销
// - 截图导出：纯净地图 + 左下角图例兵牌 + 右下角纯净透明网页水印（推演态自动加注「推演示意·非实际战线」）
// =========================================================================
(function () {
  const R_EARTH = 6378137.0;
  const WORLD_HALF = Math.PI * R_EARTH;
  const COS_P = Math.SQRT1_2; // 固定 45° 俯角
  const SIN_P = Math.SQRT1_2;

  // 东南晨光（方位角 140°，影子向西北投射在网格平面 z = GRID_Z 上）
  const SUN_X = 0.6428;
  const SUN_Y = -0.7660;
  const SH_WX = -1.05;
  const SH_WY = 1.25;

  const GRID_Z = 3200.0;
  const CHIT_H = 540.0;

  function lonlatToMerc(lon, lat) {
    return [
      lon * Math.PI / 180 * R_EARTH,
      Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * R_EARTH
    ];
  }

  function i18nT(key, fallback, params) {
    if (window.SiteI18n && window.SiteI18n.t) return window.SiteI18n.t(key, params);
    let out = fallback || key;
    if (params) {
      for (const k of Object.keys(params)) {
        out = out.replace(new RegExp(`\\{${k}\\}`, "g"), String(params[k]));
      }
    }
    return out;
  }
  function isEnLang() {
    return !!(window.SiteI18n && window.SiteI18n.isEn && window.SiteI18n.isEn());
  }
  function getTownLabel(zhName) {
    if (window.SiteI18n && window.SiteI18n.getPlaceName) return window.SiteI18n.getPlaceName(zhName);
    return zhName;
  }
  function getSectorLabel(secId, zhName) {
    if (window.SiteI18n && window.SiteI18n.getSectorName) return window.SiteI18n.getSectorName(secId, zhName);
    return zhName;
  }
  function getBranchLabel(branchKey) {
    const zh = BRANCH_ZH[branchKey] || "部队";
    if (window.SiteI18n && window.SiteI18n.getBranchName) return window.SiteI18n.getBranchName(branchKey, zh);
    return zh;
  }

  function formatEnDate(dateStr) {
    const m = String(dateStr || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!m) return dateStr || "—";
    const mons = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const mo = Math.max(1, Math.min(12, Number(m[2]))) - 1;
    return `${mons[mo]} ${Number(m[3])}, ${m[1]}`;
  }

  const FRONT_SECTORS = [
    { id: "Sumy",           name: "苏梅市",         lon: 34.80, lat: 50.91, zoomMul: 2.35, desc: "苏梅市北部和东部边境地区，8军下属库尔斯克集群、18军及14军团部署于该方向。" },
    { id: "VelykyiBurluk",  name: "大布尔卢克",     lon: 37.39, lat: 50.06, zoomMul: 2.55, desc: "哈尔科夫州边境东北角，16军团及14军团部分兵力部署于该地。" },
    { id: "Kupiansk",       name: "库普扬斯克",     lon: 37.62, lat: 49.71, zoomMul: 2.65, desc: "库普扬斯克周边战场态势，10军与2军下属搜打集群部署于该地。" },
    { id: "Lyman",          name: "红利曼",         lon: 37.81, lat: 48.99, zoomMul: 2.75, desc: "红利曼周边战场态势，防守此区域的主力军团为3军团。" },
    { id: "Kostiantynivka", name: "康斯坦丁尼夫卡", lon: 37.70, lat: 48.53, zoomMul: 2.95, desc: "康斯坦丁尼夫卡方向态势，负责该方向防御的乌军军团为19军。" },
    { id: "Dobropillia",    name: "多布罗皮利亚",   lon: 37.08, lat: 48.47, zoomMul: 2.95, desc: "多布罗皮利亚方向态势，7快速反应军团与1亚速军团部署于该方向。" },
    { id: "Oleksandrivka",  name: "亚历山德里夫卡", lon: 36.23, lat: 47.98, zoomMul: 2.65, desc: "第聂伯罗彼得罗夫斯克边境方向，突击集群、20军团、8快反军团与9军团部署于此。" },
    { id: "Zaporizhzhia",   name: "扎波罗热",       lon: 35.42, lat: 47.62, zoomMul: 2.45, desc: "扎波罗热州战场态势，17军为当地主要防御军团。" }
  ].map(s => {
    const [x, y] = lonlatToMerc(s.lon, s.lat);
    return Object.assign({}, s, { x, y });
  });

  const TOWNS = [
    ["哈尔科夫", 36.23, 49.99, "ua", 1, "major"],
    ["第聂伯罗", 35.04, 48.46, "ua", 1, "major"],
    ["扎波罗热", 35.14, 47.84, "ua", 1, "major"],
    ["克里沃罗格", 33.39, 47.91, "ua", 1, "major"],
    ["苏梅", 34.80, 50.91, "ua", 1, "oblast"],
    ["波尔塔瓦", 34.55, 49.59, "ua", 1, "oblast"],
    ["赫尔松", 32.62, 46.64, "ua", 1, "oblast"],
    ["尼古拉耶夫", 31.99, 46.97, "ua", 1, "oblast"],
    ["顿涅茨克", 37.80, 48.02, "occ", 1, "major"],
    ["马里乌波尔", 37.54, 47.10, "occ", 1, "major"],
    ["卢甘斯克", 39.31, 48.57, "occ", 1, "oblast"],
    ["顿河畔罗斯托夫", 39.72, 47.23, "ru", 1, "major"],
    ["别尔哥罗德", 36.59, 50.60, "ru", 1, "oblast"],
    ["库尔斯克", 36.19, 51.73, "ru", 1, "oblast"],
    ["克拉马托尔斯克", 37.58, 48.74, "ua", 2, "town"],
    ["斯拉维扬斯克", 37.61, 48.85, "ua", 2, "town"],
    ["巴甫洛格勒", 35.87, 48.53, "ua", 2, "town"],
    ["波克罗夫斯克", 37.18, 48.28, "occ", 2, "town"],
    ["米尔诺赫拉德", 37.27, 48.30, "occ", 2, "town"],
    ["多布罗皮利亚", 37.08, 48.47, "ua", 2, "town"],
    ["康斯坦丁尼夫卡", 37.70, 48.53, "ua", 2, "town"],
    ["德鲁日科夫卡", 37.53, 48.62, "ua", 2, "town"],
    ["红利曼", 37.81, 48.99, "ua", 2, "town"],
    ["伊久姆", 37.26, 49.21, "ua", 2, "town"],
    ["库普扬斯克", 37.62, 49.71, "ua", 2, "town"],
    ["沃夫昌斯克", 36.94, 50.29, "occ", 2, "town"],
    ["大布尔卢克", 37.39, 50.06, "ua", 2, "town"],
    ["梅利托波尔", 35.37, 46.84, "occ", 2, "town"],
    ["托克马克", 35.71, 47.25, "occ", 2, "town"],
    ["别尔江斯克", 36.79, 46.76, "occ", 2, "town"],
    ["奥里希夫", 35.79, 47.57, "ua", 2, "town"],
    ["胡里艾伯勒", 36.26, 47.66, "occ", 2, "town"],
    ["尼科波尔", 34.40, 47.57, "ua", 2, "town"],
    ["北顿涅茨克", 38.49, 48.95, "occ", 2, "town"],
    ["利西昌斯克", 38.43, 48.91, "occ", 2, "town"],
    ["巴赫穆特", 38.00, 48.60, "occ", 2, "town"],
    ["霍尔利夫卡", 38.05, 48.30, "occ", 2, "town"],
    ["马基伊夫卡", 37.96, 48.05, "occ", 2, "town"],
    ["斯瓦托韦", 38.16, 49.41, "occ", 2, "town"],
    ["克雷明纳", 38.22, 49.05, "occ", 2, "town"],
    ["斯塔罗比尔斯克", 38.91, 49.28, "occ", 2, "town"],
    ["洛佐瓦", 36.31, 48.89, "ua", 2, "town"],
    ["巴拉克利亚", 36.86, 49.46, "ua", 2, "town"],
    ["丘古耶夫", 36.69, 49.84, "ua", 2, "town"],
    ["阿赫特尔卡", 34.90, 50.31, "ua", 2, "town"],
    ["科诺托普", 33.20, 51.24, "ua", 2, "town"],
    ["能源城", 34.65, 47.50, "occ", 2, "town"],
    ["新卡霍夫卡", 33.36, 46.75, "occ", 2, "town"],
    ["瓦卢伊基", 38.10, 50.21, "ru", 2, "town"],
    ["舍别基诺", 36.89, 50.41, "ru", 2, "town"],
    ["塔甘罗格", 38.90, 47.24, "ru", 2, "town"],
    ["梅若瓦", 36.73, 48.25, "ua", 3, "town"],
    ["波克罗夫斯凯", 36.23, 47.98, "ua", 3, "town"],
    ["大新西尔卡", 36.84, 47.84, "occ", 3, "town"],
    ["库拉霍韦", 37.28, 47.98, "occ", 3, "town"],
    ["塞利多韦", 37.30, 48.15, "occ", 3, "town"],
    ["武赫莱达尔", 37.25, 47.78, "occ", 3, "town"],
    ["阿夫迪伊夫卡", 37.75, 48.14, "occ", 3, "town"],
    ["奥切雷季内", 37.61, 48.24, "occ", 3, "town"],
    ["托列茨克", 37.85, 48.40, "occ", 3, "town"],
    ["恰西夫亚尔", 37.84, 48.59, "occ", 3, "town"],
    ["西韦尔斯克", 38.10, 48.87, "occ", 3, "town"],
    ["索莱达尔", 38.07, 48.69, "occ", 3, "town"],
    ["博罗瓦", 37.62, 49.38, "ua", 3, "town"],
    ["巴尔温科韦", 37.02, 48.91, "ua", 3, "town"],
    ["比洛泽尔斯凯", 37.06, 48.53, "ua", 3, "town"],
    ["亚历山德里夫卡", 36.91, 48.70, "ua", 3, "town"],
    ["斯维亚托希尔斯克", 37.57, 49.04, "ua", 3, "town"],
    ["舍甫琴科韦", 37.18, 49.69, "ua", 3, "town"],
    ["德沃里奇纳", 37.67, 49.85, "occ", 3, "town"],
    ["利普齐", 36.42, 50.21, "ua", 3, "town"],
    ["斯捷普诺希尔斯克", 35.36, 47.59, "ua", 3, "town"],
    ["卡缅斯凯", 35.36, 47.54, "occ", 3, "town"],
    ["波洛希", 36.25, 47.48, "occ", 3, "town"],
    ["瓦西里夫卡", 35.28, 47.44, "occ", 3, "town"],
    ["苏贾", 35.27, 51.19, "ru", 3, "town"],
    ["格卢什科沃", 34.64, 51.34, "ru", 3, "town"],
    ["沃尔诺瓦哈", 37.49, 47.60, "occ", 3, "town"],
    ["德巴尔采韦", 38.41, 48.34, "occ", 3, "town"],
    ["阿尔切夫斯克", 38.80, 48.47, "occ", 3, "town"],
    ["罗金斯凯", 37.21, 48.35, "occ", 3, "town"]
  ].map(([name, lo, la, kind, prio, tier]) => {
    const [x, y] = lonlatToMerc(lo, la);
    return { name, x, y, kind, prio, tier };
  }).sort((a, b) => a.prio - b.prio);

  const TOWN_COLORS = { ua: "#bfe5ff", ru: "#ffa1a5", occ: "#ffd0d6" };

  function getEchelonMark(level) {
    const lv = Number(level) || 4;
    if (lv <= 3) return "II";
    if (lv === 4) return "III";
    if (lv === 5) return "X";
    if (lv === 6) return "XX";
    if (lv === 7) return "XXX";
    if (lv === 8) return "XXXX";
    if (lv === 9) return "XXXXX";
    if (lv === 10) return "XXXXXX";
    return "X".repeat(Math.min(6, Math.max(1, lv - 4)));
  }

  function getEchelonZh(level, faction) {
    const isRu = faction === "ru";
    const map = {
      4: "团级 (III)",
      5: "旅级 (X)",
      6: isRu ? "师级 (XX)" : "师/战术群 (XX)",
      7: isRu ? "军级 (XXX)" : "军团级 (XXX)",
      8: isRu ? "集团军级 (XXXX)" : "集群/作战司令部 (XXXX)",
      9: isRu ? "集群/军区级 (XXXXX)" : "兵种/军种司令部 (XXXXX)",
      10: "最高指挥部 (XXXXXX)"
    };
    return map[level] || `等级 ${level}`;
  }

  const BRANCH_ZH = {
    infantry: "步兵",
    mech: "机械化 / 摩步",
    heavy_mech: "重型机械化",
    armor: "装甲 / 坦克",
    assault: "突击部队",
    air_assault: "空降 / 空突",
    marine: "海军陆战队",
    mountain: "山地步兵",
    tdf: "国土防卫",
    vol: "志愿军 (VOL)",
    bars: "BARS 部队",
    ng: "国民警卫队",
    ng_elite: "亚速/宪章军团国民警卫队",
    border: "边防部队",
    police: "国家警察",
    recon: "侦察部队",
    sof: "特种作战",
    artillery: "身管炮兵",
    rocket_art: "火箭炮 / 导弹",
    air_defense: "防空炮兵",
    uav: "无人机系统",
    aviation: "陆军航空兵",
    engineer: "工程兵",
    cbrn: "防化部队",
    ew: "电子战 / 通信",
    support: "后勤支援",
    ua_ac: "陆军军团 (AC)",
    hq: "合成指挥部"
  };

  function pathNatoOval(g, cx, cy, rx, ry) {
    const r = ry;
    const straight = Math.max(0, rx - r);
    g.beginPath();
    g.arc(cx - straight, cy, r, Math.PI * 0.5, Math.PI * 1.5);
    g.arc(cx + straight, cy, r, -Math.PI * 0.5, Math.PI * 0.5);
    g.closePath();
  }

  function drawWheels(g, cx, y, r, spacing, fillCol, strokeCol, lw) {
    for (const dx of [-spacing, 0, spacing]) {
      g.beginPath();
      g.arc(cx + dx, y, r, 0, Math.PI * 2);
      if (fillCol) { g.fillStyle = fillCol; g.fill(); }
      g.strokeStyle = strokeCol;
      g.lineWidth = lw;
      g.stroke();
    }
  }

  // =========================================================================
  // 矩形北约现代化彩色兵牌绘制器（用于团/旅级平放算子 + 乌军师级以上矩形旗帜）
  // =========================================================================
  function drawNatoSymbolBox(g, bx, by, bw, bh, branch, u, isFlag) {
    const bcx = bx + bw * 0.5;
    const bcy = by + bh * 0.5;
    const sc = bw / 100.0;
    const isRu = u && u.faction === "ru";

    // 1. 精确阵营/兵种底色
    let bgFill = "#4da34d";
    if (branch === "armor" || branch === "heavy_mech" || branch === "assault") bgFill = "#f0b200";
    else if (branch === "recon" || branch === "sof") bgFill = "#ffcb05";
    else if (branch === "artillery" || branch === "rocket_art" || branch === "air_defense") bgFill = "#e62e2e";
    else if (branch === "air_assault") bgFill = isRu ? "#2699db" : "#b52961"; // 俄军空突 #2699db / 乌军 #b52961
    else if (branch === "marine") bgFill = isRu ? "#12151a" : "#87adc0";      // 俄军海步黑色 / 乌军图5灰蓝
    else if (branch === "ng") bgFill = "#c8eba0";
    else if (branch === "tdf" || branch === "vol" || branch === "bars") bgFill = "#9aa2ab";
    else if (branch === "ng_elite" || branch === "mech" || branch === "ua_ac") bgFill = "#4da34d";
    else if (branch === "police" || branch === "mountain" || branch === "engineer" || branch === "cbrn" || branch === "ew") bgFill = "#ffffff";
    else if (branch === "uav") bgFill = "#243597";
    else if (branch === "aviation") bgFill = "#8ad8e6";
    else if (branch === "support") bgFill = "#cf7412";
    else if (branch === "hq") bgFill = "#8fb89d";

    g.save();
    g.fillStyle = bgFill;
    g.fillRect(bx, by, bw, bh);

    g.beginPath();
    g.rect(bx, by, bw, bh);
    g.clip();
    g.lineCap = "round";
    g.lineJoin = "round";

    const drawFullX = (col, lw) => {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(bx, by); g.lineTo(bx + bw, by + bh);
      g.moveTo(bx + bw, by); g.lineTo(bx, by + bh);
      g.stroke();
    };

    if (branch === "armor") {
      // 双黄装甲胶囊
      pathNatoOval(g, bcx, bcy, 33 * sc, 17 * sc);
      g.fillStyle = "#fff14a";
      g.fill();
      g.strokeStyle = "#0e1114";
      g.lineWidth = 4.5 * sc;
      g.stroke();
    } else if (branch === "heavy_mech") {
      // 重型机械化旅：左侧贴合左边界的窄黑色竖直矩形 + 双黄胶囊内交叉 X（不是 H！）
      const barW = 13 * sc;
      g.fillStyle = "#0c0f12";
      g.fillRect(bx, by, barW, bh);

      const ocx = bx + barW + (bw - barW) * 0.5;
      const orx = 30 * sc, ory = 16.5 * sc;
      pathNatoOval(g, ocx, bcy, orx, ory);
      g.fillStyle = "#fff14a";
      g.fill();
      g.save();
      pathNatoOval(g, ocx, bcy, orx, ory);
      g.clip();
      g.strokeStyle = "#0e1114";
      g.lineWidth = 3.8 * sc;
      g.beginPath();
      g.moveTo(ocx - orx * 0.72, bcy - ory * 1.15);
      g.lineTo(ocx + orx * 0.72, bcy + ory * 1.15);
      g.moveTo(ocx + orx * 0.72, bcy - ory * 1.15);
      g.lineTo(ocx - orx * 0.72, bcy + ory * 1.15);
      g.stroke();
      g.restore();
      pathNatoOval(g, ocx, bcy, orx, ory);
      g.strokeStyle = "#0e1114";
      g.lineWidth = 4.2 * sc;
      g.stroke();
    } else if (branch === "ua_ac") {
      // 乌军 AC（图2样式，菱形改为与装甲一致的胶囊型：绿底 + 浅绿胶囊 + 胶囊内交叉 X！）
      const orx = 33 * sc, ory = 17.5 * sc;
      pathNatoOval(g, bcx, bcy, orx, ory);
      g.fillStyle = "#8ce68c";
      g.fill();
      g.save();
      pathNatoOval(g, bcx, bcy, orx, ory);
      g.clip();
      g.strokeStyle = "#0e1114";
      g.lineWidth = 4.0 * sc;
      g.beginPath();
      g.moveTo(bcx - orx * 0.72, bcy - ory * 1.15);
      g.lineTo(bcx + orx * 0.72, bcy + ory * 1.15);
      g.moveTo(bcx + orx * 0.72, bcy - ory * 1.15);
      g.lineTo(bcx - orx * 0.72, bcy + ory * 1.15);
      g.stroke();
      g.restore();
      pathNatoOval(g, bcx, bcy, orx, ory);
      g.strokeStyle = "#0e1114";
      g.lineWidth = 4.2 * sc;
      g.stroke();
    } else if (branch === "mech") {
      pathNatoOval(g, bcx, bcy, 30 * sc, 15.5 * sc);
      g.fillStyle = "#8ce68c";
      g.fill();
      g.strokeStyle = "#0e1114";
      g.lineWidth = 4.0 * sc;
      g.stroke();
      drawFullX("#0e1114", 3.8 * sc);
    } else if (branch === "air_assault") {
      // 俄军 VDV: #2699db 底 + #fdee2e 线；乌军 DShV: #b52961 底 + #ffd242 线
      const lineCol = isRu ? "#fdee2e" : "#ffd242";
      drawFullX(lineCol, 3.8 * sc);
      pathNatoOval(g, bcx, bcy, 29 * sc, 14.5 * sc);
      g.strokeStyle = lineCol;
      g.lineWidth = 4.0 * sc;
      g.stroke();
      g.beginPath();
      g.moveTo(bcx - 15 * sc, by + 4 * sc);
      g.lineTo(bcx, by + 13.5 * sc);
      g.lineTo(bcx + 15 * sc, by + 4 * sc);
      g.stroke();
      drawWheels(g, bcx, by + bh - 8.5 * sc, 4.8 * sc, 14.5 * sc, bgFill, lineCol, 2.9 * sc);
    } else if (branch === "ng") {
      drawFullX("#0e1114", 3.8 * sc);
      drawWheels(g, bcx, by + bh - 9.5 * sc, 5.2 * sc, 14.5 * sc, "#c8eba0", "#0e1114", 3.0 * sc);
    } else if (branch === "ng_elite") {
      pathNatoOval(g, bcx, bcy - 3 * sc, 30 * sc, 14.5 * sc);
      g.fillStyle = "#8ce68c";
      g.fill();
      g.strokeStyle = "#0e1114";
      g.lineWidth = 3.8 * sc;
      g.stroke();
      drawFullX("#0e1114", 3.6 * sc);
      drawWheels(g, bcx, by + bh - 9.0 * sc, 5.0 * sc, 14.5 * sc, "#ffffff", "#0e1114", 3.0 * sc);
    } else if (branch === "marine") {
      // 俄军海步: 黑底 + #fff56b 线；乌军海步: 图5灰蓝 + 深海蓝 #0c3b55 线
      const ink = isRu ? "#fff56b" : "#0c3b55";
      drawFullX(ink, 4.0 * sc);
      g.strokeStyle = ink;
      g.lineWidth = 3.8 * sc;
      g.beginPath();
      g.moveTo(bcx, by + 11 * sc); g.lineTo(bcx, by + bh - 9 * sc);
      g.moveTo(bcx - 9 * sc, by + 19 * sc); g.lineTo(bcx + 9 * sc, by + 19 * sc);
      g.stroke();
      g.beginPath();
      g.arc(bcx, by + bh - 16 * sc, 11.5 * sc, 0.18 * Math.PI, 0.82 * Math.PI);
      g.stroke();
    } else if (branch === "recon") {
      g.strokeStyle = "#0e1114";
      g.lineWidth = 4.4 * sc;
      g.beginPath();
      g.moveTo(bx, by + bh); g.lineTo(bx + bw, by);
      g.stroke();
      drawWheels(g, bcx, by + bh - 9.5 * sc, 5.2 * sc, 15.0 * sc, "#ffffff", "#0e1114", 3.2 * sc);
    } else if (branch === "police") {
      drawFullX("#0e1114", 3.6 * sc);
      const sw = 28 * sc, sh = 30 * sc, sy = by + 9 * sc;
      g.beginPath();
      g.moveTo(bcx - sw * 0.5, sy + 3 * sc);
      g.quadraticCurveTo(bcx - sw * 0.25, sy + 6 * sc, bcx, sy);
      g.quadraticCurveTo(bcx + sw * 0.25, sy + 6 * sc, bcx + sw * 0.5, sy + 3 * sc);
      g.lineTo(bcx + sw * 0.44, sy + sh * 0.62);
      g.quadraticCurveTo(bcx + sw * 0.35, sy + sh * 0.90, bcx, sy + sh);
      g.quadraticCurveTo(bcx - sw * 0.35, sy + sh * 0.90, bcx - sw * 0.44, sy + sh * 0.62);
      g.closePath();
      g.fillStyle = "#dcdfe3";
      g.fill();
      g.strokeStyle = "#0e1114";
      g.lineWidth = 3.2 * sc;
      g.stroke();
      drawWheels(g, bcx, by + bh - 9.0 * sc, 4.9 * sc, 14.0 * sc, "#ffffff", "#0e1114", 3.0 * sc);
    } else if (branch === "assault") {
      g.fillStyle = "#0e1114";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `900 ${Math.round(15.5 * sc)}px "Arial Black", Arial, sans-serif`;
      g.fillText("A", bcx, by + 9.5 * sc);

      const mcy = bcy + 1.5 * sc, mrx = 29 * sc, mry = 13.5 * sc;
      pathNatoOval(g, bcx, mcy, mrx, mry);
      g.fillStyle = "#fff14a";
      g.fill();
      g.save();
      pathNatoOval(g, bcx, mcy, mrx, mry);
      g.clip();
      g.strokeStyle = "#0e1114";
      g.lineWidth = 3.4 * sc;
      g.beginPath();
      g.moveTo(bcx - mrx * 0.72, mcy - mry * 1.15);
      g.lineTo(bcx + mrx * 0.72, mcy + mry * 1.15);
      g.moveTo(bcx + mrx * 0.72, mcy - mry * 1.15);
      g.lineTo(bcx - mrx * 0.72, mcy + mry * 1.15);
      g.stroke();
      g.restore();
      pathNatoOval(g, bcx, mcy, mrx, mry);
      g.strokeStyle = "#0e1114";
      g.lineWidth = 3.6 * sc;
      g.stroke();

      pathNatoOval(g, bcx, by + bh - 7.8 * sc, 12.5 * sc, 5.2 * sc);
      g.fillStyle = "#fff14a";
      g.fill();
      g.strokeStyle = "#0e1114";
      g.lineWidth = 3.0 * sc;
      g.stroke();
    } else if (branch === "mountain") {
      drawFullX("#0e1114", 3.8 * sc);
      g.fillStyle = "#0e1114";
      g.beginPath();
      g.moveTo(bcx, by + bh - 22 * sc);
      g.lineTo(bcx - 14 * sc, by + bh - 2 * sc);
      g.lineTo(bcx + 14 * sc, by + bh - 2 * sc);
      g.closePath();
      g.fill();
    } else if (branch === "uav") {
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.moveTo(bcx - 28 * sc, bcy - 10 * sc);
      g.lineTo(bcx, bcy + 14 * sc);
      g.lineTo(bcx + 28 * sc, bcy - 10 * sc);
      g.lineTo(bcx, bcy - 1 * sc);
      g.closePath();
      g.fill();
    } else if (branch === "artillery") {
      g.fillStyle = "#0e1114";
      g.beginPath(); g.arc(bcx, bcy, 11.5 * sc, 0, Math.PI * 2); g.fill();
    } else if (branch === "rocket_art") {
      g.fillStyle = "#0e1114";
      g.beginPath(); g.arc(bcx, bcy + 8 * sc, 9.5 * sc, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#0e1114"; g.lineWidth = 3.8 * sc;
      g.beginPath();
      g.moveTo(bcx - 14 * sc, bcy - 4 * sc); g.lineTo(bcx, bcy - 15 * sc); g.lineTo(bcx + 14 * sc, bcy - 4 * sc);
      g.moveTo(bcx - 14 * sc, bcy - 13 * sc); g.lineTo(bcx, bcy - 24 * sc); g.lineTo(bcx + 14 * sc, bcy - 13 * sc);
      g.stroke();
    } else if (branch === "air_defense") {
      g.strokeStyle = "#0e1114"; g.lineWidth = 4.2 * sc;
      g.beginPath(); g.arc(bcx, by + bh + 4 * sc, 34 * sc, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
    } else if (branch === "aviation") {
      g.fillStyle = "#0e1114";
      g.beginPath();
      g.moveTo(bcx - 24 * sc, bcy - 14 * sc); g.lineTo(bcx - 24 * sc, bcy + 14 * sc); g.lineTo(bcx, bcy);
      g.lineTo(bcx + 24 * sc, bcy + 14 * sc); g.lineTo(bcx + 24 * sc, bcy - 14 * sc); g.lineTo(bcx, bcy);
      g.closePath(); g.fill();
    } else if (branch === "engineer") {
      g.strokeStyle = "#0e1114"; g.lineWidth = 4.6 * sc;
      g.beginPath();
      g.moveTo(bcx - 24 * sc, bcy + 14 * sc); g.lineTo(bcx - 24 * sc, bcy - 12 * sc);
      g.lineTo(bcx + 24 * sc, bcy - 12 * sc); g.lineTo(bcx + 24 * sc, bcy + 14 * sc);
      g.moveTo(bcx, bcy - 12 * sc); g.lineTo(bcx, bcy + 10 * sc);
      g.stroke();
    } else if (branch === "sof") {
      g.fillStyle = "#0e1114"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = `900 ${Math.round(24 * sc)}px "Arial Black", Arial, sans-serif`;
      g.fillText("SOF", bcx, bcy + 1 * sc);
    } else if (branch === "support") {
      g.strokeStyle = "#0e1114"; g.lineWidth = 4.4 * sc;
      g.beginPath();
      g.moveTo(bcx - 24 * sc, bcy); g.lineTo(bcx + 24 * sc, bcy);
      g.moveTo(bcx - 24 * sc, bcy - 11 * sc); g.lineTo(bcx - 24 * sc, bcy + 11 * sc);
      g.moveTo(bcx + 24 * sc, bcy - 11 * sc); g.lineTo(bcx + 24 * sc, bcy + 11 * sc);
      g.stroke();
    } else if (branch === "cbrn") {
      g.strokeStyle = "#0e1114"; g.lineWidth = 3.8 * sc;
      g.beginPath();
      g.moveTo(bcx - 18 * sc, bcy + 14 * sc); g.lineTo(bcx + 14 * sc, bcy - 12 * sc);
      g.moveTo(bcx + 18 * sc, bcy + 14 * sc); g.lineTo(bcx - 14 * sc, bcy - 12 * sc);
      g.stroke();
      g.fillStyle = "#0e1114";
      g.beginPath(); g.arc(bcx - 14 * sc, bcy - 12 * sc, 5.5 * sc, 0, Math.PI * 2); g.arc(bcx + 14 * sc, bcy - 12 * sc, 5.5 * sc, 0, Math.PI * 2); g.fill();
    } else if (branch === "ew") {
      g.fillStyle = "#0e1114"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = `900 ${Math.round(23 * sc)}px "Arial Black", Arial, sans-serif`;
      g.fillText("EW", bcx, bcy + 1 * sc);
    } else if (branch === "hq") {
      g.fillStyle = "#0e1114"; g.textAlign = "center"; g.textBaseline = "middle";
      let tag = "HQ";
      if (u) {
        const nl = (u.name || "").toLowerCase();
        if (u.level === 6) tag = nl.includes("tactical") ? "TG" : (nl.includes("strike") ? "SG" : "DIV");
        else if (u.level === 8) tag = nl.includes("joint") ? "JFTF" : (nl.includes("task force") ? "OTF" : "OC");
        else if (u.level >= 9) tag = "CMD";
      }
      g.font = `900 ${Math.round((tag.length >= 4 ? 22 : 26) * sc)}px "Arial Black", Arial, sans-serif`;
      g.fillText(tag, bcx, bcy + 1 * sc);
    } else if (branch === "tdf" || branch === "vol" || branch === "bars") {
      // 灰色摩托化步兵兵牌（标准 NATO 交叉 X + 中央竖线 |，统一用于俄军 VOL/BARS 与乌军国土防御旅）
      drawFullX("#0e1114", 3.8 * sc);
      g.strokeStyle = "#0e1114";
      g.lineWidth = 3.8 * sc;
      g.beginPath();
      g.moveTo(bcx, by);
      g.lineTo(bcx, by + bh);
      g.stroke();
    } else {
      drawFullX("#0e1114", 3.8 * sc);
      if (branch === "border") {
        g.fillStyle = "#0e1114"; g.textAlign = "center"; g.textBaseline = "middle";
        g.font = `900 ${Math.round(13 * sc)}px Arial, sans-serif`;
        g.fillText("BG", bcx, by + bh - 9 * sc);
      }
    }
    g.restore();

    let borderCol = "#0c0f12";
    if (isRu && branch === "air_assault") borderCol = "#fdee2e";
    else if (isRu && branch === "marine") borderCol = "#fff56b";
    g.strokeStyle = borderCol;
    g.lineWidth = (isFlag ? 3.2 : 4.2) * sc;
    g.strokeRect(bx, by, bw, bh);
  }

  function traceRoundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  // 一次性生成确定性哑光纸板纹理贴图（提升图1实体桌游算子质感，零帧开销）
  let cachedPaperGrain = null;
  function getPaperGrainCanvas() {
    if (cachedPaperGrain) return cachedPaperGrain;
    const S = 144;
    const c = document.createElement("canvas");
    c.width = S; c.height = S;
    const g = c.getContext("2d");
    const img = g.createImageData(S, S);
    const d = img.data;
    let seed = 2463534242;
    for (let i = 0; i < d.length; i += 4) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const v = (seed >>> 24) & 255;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 22;
    }
    g.putImageData(img, 0, 0);
    cachedPaperGrain = c;
    return c;
  }

  // =========================================================================
  // 团/旅级平放兵棋顶面（严格按图1设计：左侧深色竖带 + 哑光纸板红/蓝 + 内部兵牌保持不变）
  // =========================================================================
  function buildCounterTopSprite(u) {
    const S = 144;
    const R = 8;
    const STRIPE_W = 22;
    const mainCx = STRIPE_W + (S - STRIPE_W) * 0.5; // 83：右侧主体居中
    const c = document.createElement("canvas");
    c.width = S;
    c.height = S;
    const g = c.getContext("2d");

    const isRu = u.faction === "ru";

    g.save();
    traceRoundRect(g, 0.5, 0.5, S - 1, S - 1, R);
    g.clip();

    // 主体哑光桌游纸板底色（图1：俄军沉稳砖红 / 乌军哑光钢灰蓝）
    const grad = g.createLinearGradient(STRIPE_W, 0, S, S);
    if (isRu) {
      grad.addColorStop(0, "#aa2826");
      grad.addColorStop(0.55, "#9c2220");
      grad.addColorStop(1, "#8d1d1c");
    } else {
      grad.addColorStop(0, "#668ca8");
      grad.addColorStop(0.55, "#5a809c");
      grad.addColorStop(1, "#4e738e");
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);

    // 左侧深色竖带（精确复刻图1左侧深酒红 / 深靛蓝竖条！）
    const sGrad = g.createLinearGradient(0, 0, STRIPE_W, S);
    if (isRu) {
      sGrad.addColorStop(0, "#7a1919");
      sGrad.addColorStop(1, "#661314");
    } else {
      sGrad.addColorStop(0, "#405075");
      sGrad.addColorStop(1, "#334061");
    }
    g.fillStyle = sGrad;
    g.fillRect(0, 0, STRIPE_W, S);

    // 哑光微颗粒纸纹
    g.drawImage(getPaperGrainCanvas(), 0, 0);

    // 纸板切边顶部/左侧微亮高光 + 右下微暗倒角（无粗黑外框，贴合图1真实纸板算子边缘）
    g.strokeStyle = isRu ? "rgba(255, 198, 190, 0.24)" : "rgba(225, 242, 255, 0.30)";
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(1.5, S - R); g.lineTo(1.5, R);
    g.quadraticCurveTo(1.5, 1.5, R, 1.5);
    g.lineTo(S - R, 1.5);
    g.stroke();

    g.strokeStyle = "rgba(0, 0, 0, 0.22)";
    g.lineWidth = 2.0;
    g.beginPath();
    g.moveTo(S - 1.5, R); g.lineTo(S - 1.5, S - R);
    g.quadraticCurveTo(S - 1.5, S - 1.5, S - R, S - 1.5);
    g.lineTo(R, S - 1.5);
    g.stroke();

    const txtCol = isRu ? "#f4f2ec" : "#151a1f";

    // 顶部建制等级（居中于右侧主体区）
    const ech = getEchelonMark(u.level);
    g.fillStyle = txtCol;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `900 24px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
    g.fillText(ech, mainCx, 24);

    // 中央定制北约彩色兵牌（内部兵牌搭配保持不变；俄军空突/海步外圈自动为对应黄色）
    drawNatoSymbolBox(g, mainCx - 38, 45, 76, 47, u.branch, u, false);

    // 底部只显示番号 UnitsNum（不显示数值！）
    const label = String(u.num || "").trim();
    if (label) {
      g.fillStyle = txtCol;
      let fSize = 30;
      if (label.length >= 9) fSize = 15;
      else if (label.length >= 7) fSize = 18;
      else if (label.length >= 5) fSize = 23;
      else if (label.length >= 4) fSize = 27;
      g.font = `900 ${fSize}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
      g.fillText(label, mainCx, 117, S - STRIPE_W - 14);
    }
    g.restore();

    return c;
  }

  // =========================================================================
  // 乌军师级及以上矩形指挥旗面（128×82）
  // =========================================================================
  function buildUaFlagBannerSprite(u) {
    const W = 128, H = 82;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    g.fillStyle = "#5d9eb8";
    g.fillRect(0, 0, W, H);
    drawNatoSymbolBox(g, 6, 6, W - 12, H - 12, u.branch, u, true);
    g.strokeStyle = "#0b0e12";
    g.lineWidth = 3.6;
    g.strokeRect(1.8, 1.8, W - 3.6, H - 3.6);
    return c;
  }

  // =========================================================================
  // 俄军师级及以上菱形指挥旗面（严格复刻图3 NATO 敌方菱形指挥旗帜！）
  // - 常规指挥单位（摩步师、坦克师、炮兵师、军、CAA、集群）：红色配淡红色 + 黑色线条
  // - 俄军空突师/VDV：#2699db 底色 + #fdee2e 线条
  // - 俄军海军陆战队师：黑色 #12151a 底色 + #fff56b 线条
  // =========================================================================
  function buildRuDiamondFlagSprite(u) {
    const S = 144;
    const c = document.createElement("canvas");
    c.width = S; c.height = S;
    const g = c.getContext("2d");
    const cx = S * 0.5, cy = S * 0.5, R = 66;
    const br = u.branch;

    const traceDiamond = (rad) => {
      g.beginPath();
      g.moveTo(cx, cy - rad);
      g.lineTo(cx + rad, cy);
      g.lineTo(cx, cy + rad);
      g.lineTo(cx - rad, cy);
      g.closePath();
    };

    // 决定菱形内外红/淡红或专属空突/海步配色
    let outerCol = "#e03a40"; // 正红
    let innerCol = "#ff9ea3"; // 淡红
    let inkCol = "#0e1114";   // 黑色线条
    let isSpecial = false;

    if (br === "air_assault") {
      outerCol = "#2699db";
      innerCol = "#2699db";
      inkCol = "#fdee2e";
      isSpecial = true;
    } else if (br === "marine") {
      outerCol = "#12151a";
      innerCol = "#12151a";
      inkCol = "#fff56b";
      isSpecial = true;
    }

    g.save();
    traceDiamond(R);
    g.fillStyle = outerCol;
    g.fill();
    g.clip();

    // 对于非 VDV/海步的俄军常规指挥部（图3）：内菱形淡红衬底形成鲜明的「红配淡红」层次！
    if (!isSpecial) {
      traceDiamond(R * 0.84);
      g.fillStyle = "#ff858b";
      g.fill();
    }

    g.strokeStyle = inkCol;
    g.fillStyle = inkCol;
    g.lineCap = "round";
    g.lineJoin = "round";

    const drawDiagX = (lw) => {
      g.strokeStyle = inkCol;
      g.lineWidth = lw;
      // 菱形内接交叉 X（连接四条边中点，标准 NATO 敌方菱形步兵 X！）
      const h = R * 0.52;
      g.beginPath();
      g.moveTo(cx - h, cy - h); g.lineTo(cx + h, cy + h);
      g.moveTo(cx + h, cy - h); g.lineTo(cx - h, cy + h);
      g.stroke();
    };

    if (br === "armor") {
      // 俄军坦克师（精确复刻图3 90GTD：红/淡红菱形 + 黑色圆角胶囊！）
      pathNatoOval(g, cx, cy, 34, 17);
      g.fillStyle = "#ffb3b7";
      g.fill();
      g.strokeStyle = inkCol;
      g.lineWidth = 4.5;
      g.stroke();
    } else if (br === "mech") {
      // 俄军摩步师：红配淡红菱形 + 淡红胶囊 + 黑色交叉 X
      pathNatoOval(g, cx, cy, 32, 16);
      g.fillStyle = "#ffb5b9";
      g.fill();
      g.strokeStyle = inkCol;
      g.lineWidth = 4.2;
      g.stroke();
      drawDiagX(4.0);
    } else if (br === "air_assault") {
      // 俄军空降师/VDV：#2699db 蓝菱形 + #fdee2e 金黄线（X + 胶囊 + 顶部∨ + 三轮）
      drawDiagX(3.8);
      pathNatoOval(g, cx, cy, 28, 13.5);
      g.strokeStyle = inkCol; g.lineWidth = 3.8; g.stroke();
      g.beginPath();
      g.moveTo(cx - 13, cy - 32); g.lineTo(cx, cy - 22); g.lineTo(cx + 13, cy - 32);
      g.stroke();
      drawWheels(g, cx, cy + 25, 4.5, 13, outerCol, inkCol, 2.8);
    } else if (br === "marine") {
      // 俄军海步师：黑菱形 + #fff56b 黄线（X + 船锚）
      drawDiagX(3.8);
      g.strokeStyle = inkCol; g.lineWidth = 3.6;
      g.beginPath();
      g.moveTo(cx, cy - 24); g.lineTo(cx, cy + 24);
      g.moveTo(cx - 9, cy - 14); g.lineTo(cx + 9, cy - 14);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy + 16, 11, 0.18 * Math.PI, 0.82 * Math.PI);
      g.stroke();
    } else if (br === "artillery" || br === "rocket_art") {
      g.fillStyle = inkCol;
      g.beginPath(); g.arc(cx, cy + (br === "rocket_art" ? 7 : 0), 11, 0, Math.PI * 2); g.fill();
      if (br === "rocket_art") {
        g.strokeStyle = inkCol; g.lineWidth = 3.6;
        g.beginPath();
        g.moveTo(cx - 13, cy - 6); g.lineTo(cx, cy - 17); g.lineTo(cx + 13, cy - 6);
        g.moveTo(cx - 13, cy - 15); g.lineTo(cx, cy - 26); g.lineTo(cx + 13, cy - 15);
        g.stroke();
      }
    } else if (br === "air_defense") {
      g.strokeStyle = inkCol; g.lineWidth = 4.4;
      g.beginPath(); g.arc(cx, cy + 26, 30, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    } else if (br === "hq") {
      g.fillStyle = inkCol;
      g.textAlign = "center"; g.textBaseline = "middle";
      const tag = u.level === 7 ? "AC" : (u.level === 8 ? "CAA" : (u.level === 9 ? "GF" : "HQ"));
      g.font = `900 ${tag.length >= 3 ? 25 : 29}px "Arial Black", Arial, sans-serif`;
      g.fillText(tag, cx, cy + 1);
    } else if (br === "vol" || br === "bars") {
      drawDiagX(4.2);
      g.strokeStyle = inkCol; g.lineWidth = 4.0;
      g.beginPath();
      g.moveTo(cx, cy - R * 0.72);
      g.lineTo(cx, cy + R * 0.72);
      g.stroke();
    } else {
      drawDiagX(4.2);
    }
    g.restore();

    // 外框描边：俄军空突改为 #fdee2e、海步改为 #fff56b，常规指挥部为锐利黑框
    traceDiamond(R);
    if (br === "air_assault") g.strokeStyle = "#fdee2e";
    else if (br === "marine") g.strokeStyle = "#fff56b";
    else g.strokeStyle = "#0b0e12";
    g.lineWidth = 4.8;
    g.stroke();
    return c;
  }

  function drawAffineQuad(ctx, img, p00, p10, p01) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const a = (p10[0] - p00[0]) / iw;
    const b = (p10[1] - p00[1]) / iw;
    const c = (p01[0] - p00[0]) / ih;
    const d = (p01[1] - p00[1]) / ih;
    const e = p00[0], f = p00[1];
    const p11 = [p10[0] + p01[0] - p00[0], p10[1] + p01[1] - p00[1]];
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p00[0], p00[1]); ctx.lineTo(p10[0], p10[1]);
    ctx.lineTo(p11[0], p11[1]); ctx.lineTo(p01[0], p01[1]);
    ctx.closePath();
    ctx.clip();
    ctx.transform(a, b, c, d, e, f);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function convexHull2D(points) {
    const pts = points.slice().sort((a, b) => a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]);
    if (pts.length <= 2) return pts;
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [], upper = [];
    for (const p of pts) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
      lower.push(p);
    }
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
      upper.push(p);
    }
    lower.pop(); upper.pop();
    return lower.concat(upper);
  }

  function pointInQuad(px, py, q) {
    let pos = 0, neg = 0;
    for (let i = 0; i < 4; i++) {
      const a = q[i], b = q[(i + 1) % 4];
      const cr = (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]);
      if (cr > 0) pos++; else if (cr < 0) neg++;
    }
    return pos === 0 || neg === 0;
  }

  // 圆角周界（含每个分段的外法向量，用于任意 360° 旋转时的精确 3D 侧面可见性判断与光照！）
  function buildRoundedPerimeter(rFrac = 0.333) {
    const pts = [];
    const corners = [
      { cx: -1 + rFrac, cy:  1 - rFrac, a0: Math.PI,        a1: Math.PI * 0.5 },
      { cx:  1 - rFrac, cy:  1 - rFrac, a0: Math.PI * 0.5,  a1: 0 },
      { cx:  1 - rFrac, cy: -1 + rFrac, a0: 0,              a1: -Math.PI * 0.5 },
      { cx: -1 + rFrac, cy: -1 + rFrac, a0: -Math.PI * 0.5, a1: -Math.PI }
    ];
    for (const cn of corners) {
      for (let s = 0; s <= 4; s++) {
        const a = cn.a0 + (cn.a1 - cn.a0) * (s / 4);
        pts.push([cn.cx + Math.cos(a) * rFrac, cn.cy + Math.sin(a) * rFrac]);
      }
    }
    const segs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 1e-5) continue;
      // 顺时针周界的外法向量为 (-dy/len, dx/len)
      const nx = -dy / len, ny = dx / len;
      const sunDot = nx * SUN_X + ny * SUN_Y;
      segs.push({ a, b, nx, ny, sunDot });
    }
    return { pts, segs };
  }
  const ROUND_GEO = buildRoundedPerimeter(0.111);

  function buildInfiltrationHatchPattern(ctx) {
    const p = document.createElement("canvas");
    p.width = 14; p.height = 14;
    const g = p.getContext("2d");
    g.fillStyle = "rgba(225, 48, 40, 0.17)";
    g.fillRect(0, 0, 14, 14);
    g.strokeStyle = "rgba(242, 62, 50, 0.68)";
    g.lineWidth = 2.0;
    g.beginPath();
    g.moveTo(-2, 16); g.lineTo(16, -2);
    g.moveTo(-2, 2); g.lineTo(2, -2);
    g.moveTo(12, 16); g.lineTo(16, 12);
    g.stroke();
    return ctx.createPattern(p, "repeat");
  }

  function getGreySprite(u) {
    if (u._greySprite) return u._greySprite;
    const src = u.sprite;
    const c = document.createElement("canvas");
    c.width = src.width; c.height = src.height;
    const g = c.getContext("2d");
    g.drawImage(src, 0, 0);
    const img = g.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      const v = Math.round(lum * 0.78 + 26);
      d[i] = v; d[i + 1] = v; d[i + 2] = Math.min(255, v + 6);
    }
    g.putImageData(img, 0, 0);
    // 微妙斜向撤防/损毁标识细纹
    g.strokeStyle = "rgba(18, 22, 28, 0.55)";
    g.lineWidth = Math.max(3, c.width * 0.032);
    g.beginPath();
    g.moveTo(c.width * 0.14, c.height * 0.86);
    g.lineTo(c.width * 0.86, c.height * 0.14);
    g.stroke();
    u._greySprite = c;
    return c;
  }

  function smoothPolylineChaikin(pts, iters = 2) {
    let cur = pts.slice();
    for (let it = 0; it < iters; it++) {
      if (cur.length < 3) break;
      const next = [cur[0]];
      for (let i = 0; i < cur.length - 1; i++) {
        const a = cur[i], b = cur[i + 1];
        next.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]);
        next.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
      }
      next.push(cur[cur.length - 1]);
      cur = next;
    }
    return cur;
  }

  function distPointToSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 < 1e-6) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function createEngine(canvas, opts) {
    const ctx = canvas.getContext("2d");
    const shadowCanvas = document.createElement("canvas");
    const sctx = shadowCanvas.getContext("2d");
    const hatchPattern = buildInfiltrationHatchPattern(ctx);

    const META = opts.zonesData.corridor;
    const TILE_GRID = META.tile_grid || 9;
    const TILE_SPAN_X = (META.xmax - META.xmin) / TILE_GRID;
    const TILE_SPAN_Y = (META.ymax - META.ymin) / TILE_GRID;

    const BORDER_RINGS = opts.zonesData.border || [];
    const CONTROLLED_RINGS = opts.zonesData.controlled || [];
    const INFILTRATION_RINGS = opts.zonesData.infiltration || [];
    const FRONTLINE_SEGS = opts.zonesData.frontline || [];

    const SNAPSHOTS = (Array.isArray(opts.snapshots) && opts.snapshots.length)
      ? opts.snapshots
      : [Object.assign({ id: (opts.unitsData && opts.unitsData.date) || opts.zonesData.date || "latest", date: (opts.unitsData && opts.unitsData.date) || opts.zonesData.date || "2026-12-26", hasUaCmd: true, hasRuCmd: true }, opts.unitsData || {})];
    const LATEST_SNAP_ID = SNAPSHOTS[0].id;
    const SNAP_CACHE = new Map();

    function buildSnapshotBundle(snap) {
      const cached = SNAP_CACHE.get(snap.id);
      if (cached) return cached;
      const allUnits = (snap.units || []).map(u => {
        const isFlag = u.level >= 6;
        const sprite = isFlag
          ? (u.faction === "ru" ? buildRuDiamondFlagSprite(u) : buildUaFlagBannerSprite(u))
          : buildCounterTopSprite(u);
        return Object.assign({}, u, {
          isFlag,
          sprite,
          origCx: u.cx,
          origCy: u.cy,
          origGx: u.gx,
          origGy: u.gy,
          dimmedStatus: false,
          hiddenStatus: false
        });
      });
      const flatUnits = allUnits.filter(u => !u.isFlag);
      const flagUnits = allUnits.filter(u => u.isFlag);
      const unitByUid = new Map();
      const childrenByUid = new Map();
      for (const u of allUnits) {
        unitByUid.set(u.uid, u);
        childrenByUid.set(u.uid, []);
      }
      const cmdLinks = (snap.links || []).filter(lk => unitByUid.has(lk.p) && unitByUid.has(lk.c));
      for (const lk of cmdLinks) {
        childrenByUid.get(lk.p).push(lk.c);
      }
      const bundle = {
        snap,
        id: snap.id,
        dateIso: snap.date || opts.zonesData.date || "2026-12-26",
        dateEn: formatEnDate(snap.date || opts.zonesData.date),
        gridCell: snap.gridCellM || 5000.0,
        gridOx: snap.gridOriginX || META.xmin,
        gridOy: snap.gridOriginY || META.ymin,
        allUnits,
        flatUnits,
        flagUnits,
        unitByUid,
        childrenByUid,
        cmdLinks
      };
      SNAP_CACHE.set(snap.id, bundle);
      return bundle;
    }

    const initSnap = SNAPSHOTS.find(s => s.id === opts.defaultSnapshotId) || SNAPSHOTS[0];
    let activeBundle = buildSnapshotBundle(initSnap);
    let GRID_CELL = activeBundle.gridCell;
    let GRID_OX = activeBundle.gridOx;
    let GRID_OY = activeBundle.gridOy;
    let DATE_ISO = activeBundle.dateIso;
    let DATE_EN = activeBundle.dateEn;
    let ALL_UNITS = activeBundle.allUnits;
    let FLAT_UNITS = activeBundle.flatUnits;
    let FLAG_UNITS = activeBundle.flagUnits;
    let UNIT_BY_UID = activeBundle.unitByUid;
    let CHILDREN_BY_UID = activeBundle.childrenByUid;
    let CMD_LINKS = activeBundle.cmdLinks;

    // 底图池 1：LULC + 强化 DEM（本地 9×9，仅当当前底图为 lulc 时触发重绘）
    const lulcOv = new Image(); let lulcOvReady = false;
    lulcOv.onload = () => { lulcOvReady = true; if (state.basemap === "lulc") render(); };
    lulcOv.src = "assets/frontline/overview.webp";
    const lulcTiles = new Map();
    function getLulcTile(gx, gy) {
      const k = `${gx}_${gy}`;
      let rec = lulcTiles.get(k);
      if (!rec) {
        const img = new Image();
        rec = { img, ready: false };
        lulcTiles.set(k, rec);
        img.onload = () => { rec.ready = true; if (state.basemap === "lulc") render(); };
        img.src = `assets/frontline/tiles/t_${gx}_${gy}.webp`;
      }
      return rec;
    }

    // 底图池 2：ESRI 卫星影像（按需加载，仅当当前底图为 satellite 时触发重绘）
    const satOv = new Image(); let satOvReady = false; let satOvRequested = false;
    satOv.onload = () => { satOvReady = true; if (state.basemap === "satellite") render(); };
    function ensureSatOv() {
      if (!satOvRequested) { satOvRequested = true; satOv.src = "assets/frontline/sat_overview.webp"; }
    }
    const satTiles = new Map();
    function getSatTile(gx, gy) {
      const k = `${gx}_${gy}`;
      let rec = satTiles.get(k);
      if (!rec) {
        const img = new Image();
        rec = { img, ready: false };
        satTiles.set(k, rec);
        img.onload = () => { rec.ready = true; if (state.basemap === "satellite") render(); };
        img.src = `assets/frontline/sat_tiles/t_${gx}_${gy}.webp`;
      }
      return rec;
    }
    const satLiveTiles = new Map();
    function getSatLiveTile(z, tx, ty) {
      const k = `${z}_${tx}_${ty}`;
      let rec = satLiveTiles.get(k);
      if (!rec) {
        const img = new Image();
        if (window.location.protocol !== "file:") img.crossOrigin = "anonymous";
        rec = { img, ready: false, err: false };
        satLiveTiles.set(k, rec);
        img.onload = () => { rec.ready = true; if (state.basemap === "satellite") render(); };
        img.onerror = () => { rec.err = true; };
        img.src = `https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`;
      }
      return rec;
    }

    // 底图池 3：ESRI Standard（按需加载，仅当当前底图为 esri 时触发重绘）
    const esriOv = new Image(); let esriOvReady = false; let esriOvRequested = false;
    esriOv.onload = () => { esriOvReady = true; if (state.basemap === "esri") render(); };
    function ensureEsriOv() {
      if (!esriOvRequested) { esriOvRequested = true; esriOv.src = "assets/frontline/esri_overview.webp"; }
    }
    const esriTiles = new Map();
    function getEsriTile(gx, gy) {
      const k = `${gx}_${gy}`;
      let rec = esriTiles.get(k);
      if (!rec) {
        const img = new Image();
        rec = { img, ready: false };
        esriTiles.set(k, rec);
        img.onload = () => { rec.ready = true; if (state.basemap === "esri") render(); };
        img.src = `assets/frontline/esri_tiles/t_${gx}_${gy}.webp`;
      }
      return rec;
    }

    const initSec = FRONT_SECTORS.find(s => s.id === "Dobropillia") || FRONT_SECTORS[0];
    const state = {
      cx: initSec.x,
      cy: initSec.y,
      scale: 0.0068,
      yaw: Math.PI / 4, // 水平方位角（默认 45°，允许 360° 水平旋转，俯角锁定 45°！）
      basemap: "lulc",  // "lulc" | "satellite" | "esri"
      showRuFlat: true,
      showRuHq: true,
      showUaFlat: true,
      showUaHq: true,
      showGrid: true,
      showZones: true,
      activeSectorId: initSec.id,
      snapshotId: activeBundle.id,
      hoveredUid: null,
      selectedUid: null,
      hoveredCell: null,
      // 推演 / 编辑模式状态
      sandboxMode: false,
      sandboxTool: "move", // "move" | "arrow_ru" | "arrow_ua"
      showTrails: true,
      customArrows: [],
      undoStack: [],
      draggingUnit: null,       // { uid, wx, wy, targetGx, targetGy, targetCx, targetCy, swapUid }
      drawingArrow: null        // { faction, pts: [[wx, wy], ...] }
    };

    let destroyed = false;
    let flyRaf = null;
    let lastFlatHits = [];
    let lastFlagHits = [];
    let lastHiddenHits = [];
    let nextArrowId = 1;

    function hasSandboxEdits() {
      if (state.customArrows.length > 0) return true;
      for (const u of ALL_UNITS) {
        if (u.cx !== u.origCx || u.cy !== u.origCy || u.dimmedStatus || u.hiddenStatus) return true;
      }
      return false;
    }

    function countSandboxChanges() {
      let moved = 0, styled = 0;
      for (const u of ALL_UNITS) {
        if (u.cx !== u.origCx || u.cy !== u.origCy) moved++;
        if (u.dimmedStatus || u.hiddenStatus) styled++;
      }
      return { moved, styled, arrows: state.customArrows.length, undoLen: state.undoStack.length, hasEdits: moved > 0 || styled > 0 || state.customArrows.length > 0 };
    }

    function notifySandbox() {
      if (opts.onSandboxChange) {
        opts.onSandboxChange({
          sandboxMode: state.sandboxMode,
          sandboxTool: state.sandboxTool,
          showTrails: state.showTrails,
          stats: countSandboxChanges()
        });
      }
    }

    function findFlatAtCell(gx, gy, excludeUid) {
      for (const u of FLAT_UNITS) {
        if (u.uid === excludeUid || u.hiddenStatus) continue;
        if (u.gx === gx && u.gy === gy) return u;
      }
      return null;
    }

    function clampWorldToCell(wx, wy) {
      const cxClamped = Math.max(META.xmin + GRID_CELL, Math.min(META.xmax - GRID_CELL, wx));
      const cyClamped = Math.max(META.ymin + GRID_CELL, Math.min(META.ymax - GRID_CELL, wy));
      const gx = Math.floor((cxClamped - GRID_OX) / GRID_CELL);
      const gy = Math.floor((cyClamped - GRID_OY) / GRID_CELL);
      return {
        gx,
        gy,
        cx: GRID_OX + (gx + 0.5) * GRID_CELL,
        cy: GRID_OY + (gy + 0.5) * GRID_CELL
      };
    }

    function pushUndo(action) {
      state.undoStack.push(action);
      if (state.undoStack.length > 80) state.undoStack.shift();
      notifySandbox();
    }

    function undoLastAction() {
      if (!state.undoStack.length) return false;
      const act = state.undoStack.pop();
      if (act.type === "move") {
        const u = UNIT_BY_UID.get(act.uid);
        if (u) { u.cx = act.fromCx; u.cy = act.fromCy; u.gx = act.fromGx; u.gy = act.fromGy; }
      } else if (act.type === "swap") {
        const u1 = UNIT_BY_UID.get(act.uid1);
        const u2 = UNIT_BY_UID.get(act.uid2);
        if (u1) { u1.cx = act.u1From.cx; u1.cy = act.u1From.cy; u1.gx = act.u1From.gx; u1.gy = act.u1From.gy; }
        if (u2) { u2.cx = act.u2From.cx; u2.cy = act.u2From.cy; u2.gx = act.u2From.gx; u2.gy = act.u2From.gy; }
      } else if (act.type === "status") {
        const u = UNIT_BY_UID.get(act.uid);
        if (u) {
          u.dimmedStatus = act.prevDimmed;
          u.hiddenStatus = act.prevHidden;
          u.cx = act.prevCx; u.cy = act.prevCy; u.gx = act.prevGx; u.gy = act.prevGy;
        }
      } else if (act.type === "add_arrow") {
        state.customArrows = state.customArrows.filter(a => a.id !== act.arrow.id);
      } else if (act.type === "del_arrow") {
        state.customArrows.splice(Math.min(act.index, state.customArrows.length), 0, act.arrow);
      }
      notifySandbox();
      render();
      return true;
    }

    function resetAllSandbox() {
      for (const u of ALL_UNITS) {
        u.cx = u.origCx;
        u.cy = u.origCy;
        u.gx = u.origGx;
        u.gy = u.origGy;
        u.dimmedStatus = false;
        u.hiddenStatus = false;
      }
      state.customArrows = [];
      state.undoStack = [];
      state.draggingUnit = null;
      state.drawingArrow = null;
      notifySandbox();
      render();
    }

    function notifyYaw() {
      if (opts.onYawChange) opts.onYawChange(state.yaw);
    }

    function getMinScale(W, H) {
      const vw = W || canvas.clientWidth || 1280;
      const vh = H || canvas.clientHeight || 720;
      const byWidth = (vw / 1400) * 0.0033;
      const byContain = (vw * 0.55 + vh * 0.80) / (940000 * 0.92);
      return Math.max(0.0028, byWidth, byContain);
    }

    function getMaxScale(W) {
      const vw = W || canvas.clientWidth || 1280;
      return Math.max(0.0155, (vw / 1400) * 0.0205);
    }

    function clampCamera(W, H) {
      const vw = W || canvas.clientWidth || 1280;
      const vh = H || canvas.clientHeight || 720;
      const minS = getMinScale(vw, vh);
      const maxS = getMaxScale(vw);
      state.scale = Math.max(minS, Math.min(maxS, state.scale));

      const ac = Math.abs(Math.cos(state.yaw));
      const as = Math.abs(Math.sin(state.yaw));
      const halfU = (vw * 0.52) / state.scale;
      const halfV = (vh * 0.52) / (state.scale * COS_P);
      const padX = Math.min((META.xmax - META.xmin) * 0.44, halfU * ac + halfV * as + 8000);
      const padY = Math.min((META.ymax - META.ymin) * 0.44, halfU * as + halfV * ac + 8000);

      state.cx = Math.max(META.xmin + padX, Math.min(META.xmax - padX, state.cx));
      state.cy = Math.max(META.ymin + padY, Math.min(META.ymax - padY, state.cy));
    }

    function proj(x, y, z, W, H, sc) {
      const cosY = Math.cos(state.yaw);
      const sinY = Math.sin(state.yaw);
      const dx = x - state.cx;
      const dy = y - state.cy;
      const u = dx * cosY - dy * sinY;
      const v = dx * sinY + dy * cosY;
      return [W * 0.5 + sc * u, H * 0.5 - sc * (v * COS_P + z * SIN_P)];
    }

    function screenToWorldAtZ(sx, sy, z, W, H, sc) {
      const cosY = Math.cos(state.yaw);
      const sinY = Math.sin(state.yaw);
      const u = (sx - W * 0.5) / sc;
      const v = ((H * 0.5 - sy) / sc - z * SIN_P) / COS_P;
      return [
        state.cx + u * cosY + v * sinY,
        state.cy - u * sinY + v * cosY
      ];
    }

    function isUnitVisibleByFilters(u, forExport = false) {
      if (!u) return false;
      if (u.hiddenStatus && (forExport || !state.sandboxMode)) return false;
      if (u.faction === "ru") return u.isFlag ? state.showRuHq : state.showRuFlat;
      return u.isFlag ? state.showUaHq : state.showUaFlat;
    }

    function getLineageSet(focusUid) {
      if (!focusUid || !UNIT_BY_UID.has(focusUid)) return null;
      const focusU = UNIT_BY_UID.get(focusUid);
      if (!isUnitVisibleByFilters(focusU)) return null;
      const activeUids = new Set([focusUid]);
      const activeLinks = new Set();

      let cur = focusU;
      let guard = 0;
      while (cur && cur.parentUid && UNIT_BY_UID.has(cur.parentUid) && guard++ < 8) {
        activeUids.add(cur.parentUid);
        activeLinks.add(`${cur.parentUid}->${cur.uid}`);
        cur = UNIT_BY_UID.get(cur.parentUid);
      }
      const stack = [focusUid];
      while (stack.length) {
        const pid = stack.pop();
        const kids = CHILDREN_BY_UID.get(pid) || [];
        for (const cid of kids) {
          activeLinks.add(`${pid}->${cid}`);
          if (!activeUids.has(cid)) {
            activeUids.add(cid);
            stack.push(cid);
          }
        }
      }
      if (focusU.parentUid && UNIT_BY_UID.has(focusU.parentUid)) {
        const sibs = CHILDREN_BY_UID.get(focusU.parentUid) || [];
        for (const sid of sibs) {
          activeUids.add(sid);
          activeLinks.add(`${focusU.parentUid}->${sid}`);
        }
      }
      return { focusUid, activeUids, activeLinks };
    }

    function drawPolyRings(tCtx, rings, fillStyle, strokeStyle, lineWidth, lineDash, W, H, sc) {
      if (!rings || !rings.length) return;
      tCtx.save();
      if (lineDash) tCtx.setLineDash(lineDash);
      for (const poly of rings) {
        tCtx.beginPath();
        const ext = poly.e;
        for (let i = 0; i < ext.length; i++) {
          const [sx, sy] = proj(ext[i][0], ext[i][1], 0, W, H, sc);
          if (i === 0) tCtx.moveTo(sx, sy); else tCtx.lineTo(sx, sy);
        }
        tCtx.closePath();
        if (poly.h) {
          for (const hole of poly.h) {
            for (let i = 0; i < hole.length; i++) {
              const [sx, sy] = proj(hole[i][0], hole[i][1], 0, W, H, sc);
              if (i === 0) tCtx.moveTo(sx, sy); else tCtx.lineTo(sx, sy);
            }
            tCtx.closePath();
          }
        }
        if (fillStyle) { tCtx.fillStyle = fillStyle; tCtx.fill("evenodd"); }
        if (strokeStyle) { tCtx.strokeStyle = strokeStyle; tCtx.lineWidth = lineWidth; tCtx.lineJoin = "round"; tCtx.stroke(); }
      }
      tCtx.restore();
    }

    // 旗杆加长一倍（72*k），且极限缩小时旗帜为原来的 0.75 倍（0.70 -> 1.12 平滑缩放）！
    function getFlagSize(level, sc, minS) {
      const zoomT = Math.max(0, Math.min(1, (sc - minS) / (minS * 3.0)));
      const zoomK = 0.70 + 0.44 * zoomT;
      let lvMul = 1.0;
      if (level === 6) lvMul = 0.88;
      else if (level === 7) lvMul = 1.08;
      else if (level === 8) lvMul = 1.28;
      else if (level === 9) lvMul = 1.48;
      else if (level >= 10) lvMul = 1.66;
      const k = lvMul * zoomK;
      return {
        poleH: 72 * k,
        flagW: 40 * k,
        flagH: 25.5 * k,
        diamondSize: 38 * k,
        k
      };
    }

    function drawCorridorTiledBasemap(tCtx, ovImg, ovReadyFlag, tileGetter, W, H, sc) {
      const pNW = proj(META.xmin, META.ymax, 0, W, H, sc);
      const pNE = proj(META.xmax, META.ymax, 0, W, H, sc);
      const pSW = proj(META.xmin, META.ymin, 0, W, H, sc);
      if (ovReadyFlag) drawAffineQuad(tCtx, ovImg, pNW, pNE, pSW);

      const padM = Math.max(90, 1.0 / sc);
      for (let gy = 0; gy < TILE_GRID; gy++) {
        const ty1 = META.ymax - gy * TILE_SPAN_Y;
        const ty0 = ty1 - TILE_SPAN_Y;
        for (let gx = 0; gx < TILE_GRID; gx++) {
          const tx0 = META.xmin + gx * TILE_SPAN_X;
          const tx1 = tx0 + TILE_SPAN_X;
          const c00 = proj(tx0 - padM, ty1 + padM, 0, W, H, sc);
          const c10 = proj(tx1 + padM, ty1 + padM, 0, W, H, sc);
          const c01 = proj(tx0 - padM, ty0 - padM, 0, W, H, sc);
          const c11 = [c10[0] + c01[0] - c00[0], c10[1] + c01[1] - c00[1]];
          const minX = Math.min(c00[0], c10[0], c01[0], c11[0]);
          const maxX = Math.max(c00[0], c10[0], c01[0], c11[0]);
          const minY = Math.min(c00[1], c10[1], c01[1], c11[1]);
          const maxY = Math.max(c00[1], c10[1], c01[1], c11[1]);
          if (maxX < -20 || minX > W + 20 || maxY < -20 || minY > H + 20) continue;
          const rec = tileGetter(gx, gy);
          if (rec.ready) drawAffineQuad(tCtx, rec.img, c00, c10, c01);
        }
      }
    }

    function drawLiveXyzOverlay(tCtx, z, tileGetter, W, H, sc) {
      const n = Math.pow(2, z);
      const span = (2.0 * WORLD_HALF) / n;

      const cTL = screenToWorldAtZ(0, 0, 0, W, H, sc);
      const cTR = screenToWorldAtZ(W, 0, 0, W, H, sc);
      const cBL = screenToWorldAtZ(0, H, 0, W, H, sc);
      const cBR = screenToWorldAtZ(W, H, 0, W, H, sc);

      const wx0 = Math.max(META.xmin, Math.min(cTL[0], cTR[0], cBL[0], cBR[0]) - span * 0.25);
      const wx1 = Math.min(META.xmax, Math.max(cTL[0], cTR[0], cBL[0], cBR[0]) + span * 0.25);
      const wy0 = Math.max(META.ymin, Math.min(cTL[1], cTR[1], cBL[1], cBR[1]) - span * 0.25);
      const wy1 = Math.min(META.ymax, Math.max(cTL[1], cTR[1], cBL[1], cBR[1]) + span * 0.25);

      const tx0 = Math.max(0, Math.floor((wx0 + WORLD_HALF) / span));
      const tx1 = Math.min(n - 1, Math.floor((wx1 + WORLD_HALF) / span));
      const ty0 = Math.max(0, Math.floor((WORLD_HALF - wy1) / span));
      const ty1 = Math.min(n - 1, Math.floor((WORLD_HALF - wy0) / span));

      const padM = Math.max(60, 0.9 / sc);
      for (let ty = ty0; ty <= ty1; ty++) {
        const y1 = WORLD_HALF - ty * span;
        const y0 = y1 - span;
        for (let tx = tx0; tx <= tx1; tx++) {
          const x0 = -WORLD_HALF + tx * span;
          const x1 = x0 + span;
          const c00 = proj(x0 - padM, y1 + padM, 0, W, H, sc);
          const c10 = proj(x1 + padM, y1 + padM, 0, W, H, sc);
          const c01 = proj(x0 - padM, y0 - padM, 0, W, H, sc);
          const c11 = [c10[0] + c01[0] - c00[0], c10[1] + c01[1] - c00[1]];
          const minX = Math.min(c00[0], c10[0], c01[0], c11[0]);
          const maxX = Math.max(c00[0], c10[0], c01[0], c11[0]);
          const minY = Math.min(c00[1], c10[1], c01[1], c11[1]);
          const maxY = Math.max(c00[1], c10[1], c01[1], c11[1]);
          if (maxX < -20 || minX > W + 20 || maxY < -20 || minY > H + 20) continue;
          const rec = tileGetter(z, tx, ty);
          if (rec.ready) drawAffineQuad(tCtx, rec.img, c00, c10, c01);
        }
      }
    }

    function drawOperationalArrow(tCtx, rawPts, faction, W, H, sc, isPreview) {
      if (!rawPts || rawPts.length < 2) return;
      const pts = rawPts.length >= 3 ? smoothPolylineChaikin(rawPts, 2) : rawPts;
      const cum = [0];
      for (let i = 1; i < pts.length; i++) {
        cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      }
      const totalLen = cum[cum.length - 1];
      if (totalLen < 2400) return;

      const headLen = Math.min(totalLen * 0.38, Math.max(4200, Math.min(8400, totalLen * 0.25)));
      const neckDist = Math.max(totalLen * 0.35, totalLen - headLen);
      const tailHalf = Math.max(950, Math.min(1500, totalLen * 0.055));
      const neckHalf = Math.max(1550, Math.min(2350, totalLen * 0.075));
      const headHalf = neckHalf * 2.05;

      // 定位箭头颈部点
      let neckIdx = pts.length - 2;
      let neckPt = pts[0];
      for (let i = 1; i < pts.length; i++) {
        if (cum[i] >= neckDist) {
          const segL = Math.max(1e-3, cum[i] - cum[i - 1]);
          const f = (neckDist - cum[i - 1]) / segL;
          neckPt = [
            pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f,
            pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f
          ];
          neckIdx = i - 1;
          break;
        }
      }

      const tipPt = pts[pts.length - 1];
      let hdx = tipPt[0] - neckPt[0], hdy = tipPt[1] - neckPt[1];
      const hLen = Math.hypot(hdx, hdy) || 1;
      hdx /= hLen; hdy /= hLen;
      const hnx = -hdy, hny = hdx;

      const spine = pts.slice(0, neckIdx + 1);
      if (Math.hypot(spine[spine.length - 1][0] - neckPt[0], spine[spine.length - 1][1] - neckPt[1]) > 100) {
        spine.push(neckPt);
      }
      const spineCum = [0];
      for (let i = 1; i < spine.length; i++) {
        spineCum.push(spineCum[i - 1] + Math.hypot(spine[i][0] - spine[i - 1][0], spine[i][1] - spine[i - 1][1]));
      }
      const spineLen = Math.max(1, spineCum[spineCum.length - 1]);

      const leftPts = [], rightPts = [];
      for (let i = 0; i < spine.length; i++) {
        const pPrev = spine[Math.max(0, i - 1)];
        const pNext = spine[Math.min(spine.length - 1, i + 1)];
        let tx = pNext[0] - pPrev[0], ty = pNext[1] - pPrev[1];
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        const nx = -ty, ny = tx;
        const frac = spineCum[i] / spineLen;
        const hw = tailHalf + (neckHalf - tailHalf) * frac;
        leftPts.push([spine[i][0] + nx * hw, spine[i][1] + ny * hw]);
        rightPts.push([spine[i][0] - nx * hw, spine[i][1] - ny * hw]);
      }

      const wingL = [neckPt[0] + hnx * headHalf, neckPt[1] + hny * headHalf];
      const wingR = [neckPt[0] - hnx * headHalf, neckPt[1] - hny * headHalf];
      const polyW = leftPts.concat([wingL, tipPt, wingR], rightPts.slice().reverse());
      const arrowZ = GRID_Z + 140;

      const isRu = faction === "ru";
      tCtx.save();
      if (isPreview) tCtx.globalAlpha = 0.80;

      tCtx.beginPath();
      for (let i = 0; i < polyW.length; i++) {
        const [sx, sy] = proj(polyW[i][0], polyW[i][1], arrowZ, W, H, sc);
        if (i === 0) tCtx.moveTo(sx, sy); else tCtx.lineTo(sx, sy);
      }
      tCtx.closePath();
      tCtx.fillStyle = isRu ? "rgba(222, 38, 38, 0.74)" : "rgba(42, 152, 232, 0.76)";
      tCtx.fill();
      tCtx.strokeStyle = isRu ? "rgba(28, 6, 8, 0.90)" : "rgba(8, 20, 34, 0.90)";
      tCtx.lineWidth = 2.4;
      tCtx.lineJoin = "round";
      tCtx.stroke();

      // 中心亮纹提升军事标图层次感
      tCtx.beginPath();
      for (let i = 0; i < spine.length; i++) {
        const [sx, sy] = proj(spine[i][0], spine[i][1], arrowZ, W, H, sc);
        if (i === 0) tCtx.moveTo(sx, sy); else tCtx.lineTo(sx, sy);
      }
      tCtx.strokeStyle = isRu ? "rgba(255, 210, 204, 0.45)" : "rgba(216, 242, 255, 0.48)";
      tCtx.lineWidth = 1.6;
      tCtx.stroke();
      tCtx.restore();
    }

    function drawMovementTrails(tCtx, W, H, sc, chitHalf) {
      for (const u of ALL_UNITS) {
        if (u.hiddenStatus || !isUnitVisibleByFilters(u, true)) continue;
        const distM = Math.hypot(u.cx - u.origCx, u.cy - u.origCy);
        if (distM < 300) continue;

        const isRu = u.faction === "ru";
        const col = isRu ? "#ff6862" : "#70c8ff";

        // 1. 原位半透明幽灵残影
        tCtx.save();
        if (!u.isFlag) {
          const x0 = u.origCx - chitHalf, x1 = u.origCx + chitHalf;
          const y0 = u.origCy - chitHalf, y1 = u.origCy + chitHalf;
          const gNW = proj(x0, y1, GRID_Z, W, H, sc);
          const gNE = proj(x1, y1, GRID_Z, W, H, sc);
          const gSW = proj(x0, y0, GRID_Z, W, H, sc);
          tCtx.globalAlpha = 0.28;
          drawAffineQuad(tCtx, u.sprite, gNW, gNE, gSW);
          tCtx.globalAlpha = 0.85;
          tCtx.setLineDash([4, 3]);
          tCtx.beginPath();
          for (let i = 0; i < ROUND_GEO.pts.length; i++) {
            const p = ROUND_GEO.pts[i];
            const [sx, sy] = proj(u.origCx + p[0] * chitHalf, u.origCy + p[1] * chitHalf, GRID_Z, W, H, sc);
            if (i === 0) tCtx.moveTo(sx, sy); else tCtx.lineTo(sx, sy);
          }
          tCtx.closePath();
          tCtx.strokeStyle = col;
          tCtx.lineWidth = 1.5;
          tCtx.stroke();
        } else {
          const [ox, oy] = proj(u.origCx, u.origCy, GRID_Z, W, H, sc);
          tCtx.beginPath();
          tCtx.arc(ox, oy, 6, 0, Math.PI * 2);
          tCtx.setLineDash([3, 2]);
          tCtx.strokeStyle = col;
          tCtx.lineWidth = 1.6;
          tCtx.stroke();
        }
        tCtx.restore();

        // 2. 从原位指向新位置的虚线调动箭头
        const [x0, y0] = proj(u.origCx, u.origCy, GRID_Z + 120, W, H, sc);
        const [x1, y1] = proj(u.cx, u.cy, GRID_Z + 120, W, H, sc);
        const sDist = Math.hypot(x1 - x0, y1 - y0);
        if (sDist < 8) continue;
        const mx = (x0 + x1) * 0.5;
        const my = (y0 + y1) * 0.5 - Math.min(34, Math.max(8, sDist * 0.14));

        tCtx.save();
        tCtx.lineCap = "round";
        tCtx.beginPath();
        tCtx.moveTo(x0, y0); tCtx.quadraticCurveTo(mx, my, x1, y1);
        tCtx.strokeStyle = "rgba(8, 12, 18, 0.78)";
        tCtx.lineWidth = 4.2;
        tCtx.setLineDash([7, 5]);
        tCtx.stroke();

        tCtx.beginPath();
        tCtx.moveTo(x0, y0); tCtx.quadraticCurveTo(mx, my, x1, y1);
        tCtx.strokeStyle = col;
        tCtx.lineWidth = 2.2;
        tCtx.setLineDash([7, 5]);
        tCtx.stroke();

        // 末端方向小箭头
        const ang = Math.atan2(y1 - my, x1 - mx);
        const tipBack = u.isFlag ? 4 : Math.min(18, sDist * 0.28);
        const ax = x1 - Math.cos(ang) * tipBack;
        const ay = y1 - Math.sin(ang) * tipBack;
        tCtx.setLineDash([]);
        tCtx.beginPath();
        tCtx.moveTo(ax, ay);
        tCtx.lineTo(ax - Math.cos(ang - 0.52) * 10, ay - Math.sin(ang - 0.52) * 10);
        tCtx.lineTo(ax - Math.cos(ang + 0.52) * 10, ay - Math.sin(ang + 0.52) * 10);
        tCtx.closePath();
        tCtx.fillStyle = col;
        tCtx.fill();
        tCtx.strokeStyle = "rgba(8, 12, 18, 0.9)";
        tCtx.lineWidth = 1.2;
        tCtx.stroke();
        tCtx.restore();
      }
    }

    function renderScene(tCtx, tShadowCanvas, tShadowCtx, W, H, dpr, sc, renderOpts) {
      const isExport = !!(renderOpts && renderOpts.isExport);
      const includeCmd = isExport ? !!(renderOpts && renderOpts.includeCmdChain) : true;
      const includeTrails = isExport ? !!(renderOpts && renderOpts.includeTrails) : state.showTrails;
      const includeArrows = isExport ? !!(renderOpts && renderOpts.includeArrows) : true;
      const forceLocalBm = !!(renderOpts && renderOpts.forceLocalBasemap);

      const minS = getMinScale(W, H);
      const cosY = Math.cos(state.yaw);
      const sinY = Math.sin(state.yaw);
      const viewX = -sinY;
      const viewY = -cosY;

      const cw = Math.round(W * dpr);
      const ch = Math.round(H * dpr);
      if (tShadowCanvas.width !== cw || tShadowCanvas.height !== ch) {
        tShadowCanvas.width = cw;
        tShadowCanvas.height = ch;
      }

      tCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      tCtx.fillStyle = "#12161c";
      tCtx.fillRect(0, 0, W, H);

      // ============== 1. z=0 底图（严格仅绘制当前选中底图，绝不串图闪现） ==============
      const fadeThresh = minS * 1.95;
      const zoomOutFactor = Math.max(0, Math.min(1, (fadeThresh - sc) / (fadeThresh - minS)));
      const basemapAlpha = 1.0 - 0.56 * Math.pow(zoomOutFactor, 1.15);

      tCtx.save();
      tCtx.globalAlpha = basemapAlpha;
      const activeBm = state.basemap;
      if (activeBm === "satellite") {
        ensureSatOv();
        drawCorridorTiledBasemap(tCtx, satOv, satOvReady, getSatTile, W, H, sc);
        if (!forceLocalBm && window.location.protocol !== "file:" && (1.0 / sc) < 92) {
          drawLiveXyzOverlay(tCtx, 11, getSatLiveTile, W, H, sc);
        }
      } else if (activeBm === "esri") {
        ensureEsriOv();
        drawCorridorTiledBasemap(tCtx, esriOv, esriOvReady, getEsriTile, W, H, sc);
      } else if (activeBm === "lulc") {
        drawCorridorTiledBasemap(tCtx, lulcOv, lulcOvReady, getLulcTile, W, H, sc);
      }
      tCtx.restore();

      // ============== 2. z=0 二分类占领区（实际控制 / 渗透）+ 国界 + 发光战线 ==============
      if (state.showZones) {
        const hPat = isExport ? buildInfiltrationHatchPattern(tCtx) : hatchPattern;
        drawPolyRings(tCtx, CONTROLLED_RINGS, "rgba(196, 42, 40, 0.36)", "rgba(148, 22, 24, 0.60)", 1.15, null, W, H, sc);
        drawPolyRings(tCtx, INFILTRATION_RINGS, hPat, "rgba(242, 74, 62, 0.78)", 1.25, [5, 3], W, H, sc);

        tCtx.save();
        tCtx.lineJoin = "round";
        for (const poly of BORDER_RINGS) {
          const ext = poly.e;
          tCtx.beginPath();
          for (let i = 0; i < ext.length; i++) {
            const [sx, sy] = proj(ext[i][0], ext[i][1], 0, W, H, sc);
            if (i === 0) tCtx.moveTo(sx, sy); else tCtx.lineTo(sx, sy);
          }
          tCtx.closePath();
          tCtx.strokeStyle = "rgba(18, 22, 28, 0.85)"; tCtx.lineWidth = 4.2; tCtx.stroke();
          tCtx.strokeStyle = "rgba(255, 248, 228, 0.88)"; tCtx.lineWidth = 2.0; tCtx.stroke();
        }
        tCtx.restore();

        if (FRONTLINE_SEGS.length) {
          tCtx.save();
          tCtx.lineCap = "round";
          tCtx.lineJoin = "round";
          for (const seg of FRONTLINE_SEGS) {
            tCtx.beginPath();
            for (let i = 0; i < seg.length; i++) {
              const [sx, sy] = proj(seg[i][0], seg[i][1], 0, W, H, sc);
              if (i === 0) tCtx.moveTo(sx, sy); else tCtx.lineTo(sx, sy);
            }
            tCtx.strokeStyle = "rgba(48, 168, 255, 0.34)"; tCtx.lineWidth = 8.2; tCtx.stroke();
            tCtx.strokeStyle = "rgba(255, 48, 48, 0.56)"; tCtx.lineWidth = 4.2; tCtx.stroke();
            tCtx.strokeStyle = "rgba(255, 195, 180, 0.88)"; tCtx.lineWidth = 1.25; tCtx.stroke();
          }
          tCtx.restore();
        }
      }

      // ============== 3. z=0 底图城镇标注 ==============
      {
        const showTier2 = sc >= minS * 1.05;
        const showTier3 = sc >= minS * 1.85;
        tCtx.save();
        tCtx.textBaseline = "middle";
        tCtx.textAlign = "left";
        tCtx.lineJoin = "round";
        tCtx.miterLimit = 2;
        const placed = [];
        for (const ct of TOWNS) {
          if (ct.prio === 2 && !showTier2) continue;
          if (ct.prio >= 3 && !showTier3) continue;
          const [px, py] = proj(ct.x, ct.y, 0, W, H, sc);
          if (px < 18 || px > W - 76 || py < 18 || py > H - 18) continue;
          const fSize = ct.prio === 1 ? 12.5 : (ct.prio === 2 ? 11 : 10);
          const townLabel = getTownLabel(ct.name);
          tCtx.font = `700 ${fSize}px "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif`;
          const tw = tCtx.measureText(townLabel).width;
          const gap = ct.tier === "major" ? 8 : 6.5;
          const box = [px - 5, py - fSize * 0.62, px + gap + tw + 2, py + fSize * 0.62];
          if (placed.some(o => !(box[2] < o[0] - 4 || box[0] > o[2] + 4 || box[3] < o[1] - 3 || box[1] > o[3] + 3))) continue;
          placed.push(box);

          const col = TOWN_COLORS[ct.kind] || "#e2e8f0";
          const dark = "#070a0f";
          if (ct.tier === "major") {
            tCtx.fillStyle = dark; tCtx.fillRect(px - 3.8, py - 3.8, 7.6, 7.6);
            tCtx.fillStyle = col;  tCtx.fillRect(px - 2.6, py - 2.6, 5.2, 5.2);
          } else if (ct.tier === "oblast") {
            tCtx.beginPath(); tCtx.arc(px, py, 4.0, 0, Math.PI * 2); tCtx.fillStyle = dark; tCtx.fill();
            tCtx.beginPath(); tCtx.arc(px, py, 2.8, 0, Math.PI * 2); tCtx.fillStyle = "#121820"; tCtx.fill();
            tCtx.strokeStyle = col; tCtx.lineWidth = 1.5; tCtx.stroke();
          } else {
            tCtx.beginPath(); tCtx.arc(px, py, 3.0, 0, Math.PI * 2); tCtx.fillStyle = dark; tCtx.fill();
            tCtx.beginPath(); tCtx.arc(px, py, 1.9, 0, Math.PI * 2); tCtx.fillStyle = col; tCtx.fill();
          }
          tCtx.lineWidth = ct.prio === 1 ? 3.8 : 3.2;
          tCtx.strokeStyle = "rgba(6, 9, 14, 0.94)";
          tCtx.strokeText(townLabel, px + gap, py);
          tCtx.fillStyle = col;
          tCtx.fillText(townLabel, px + gap, py);
        }
        tCtx.restore();
      }

      // ============== 4. z = GRID_Z 悬浮棋盘格网平面 ==============
      if (state.showGrid) {
        const cTL = screenToWorldAtZ(0, 0, GRID_Z, W, H, sc);
        const cTR = screenToWorldAtZ(W, 0, GRID_Z, W, H, sc);
        const cBL = screenToWorldAtZ(0, H, GRID_Z, W, H, sc);
        const cBR = screenToWorldAtZ(W, H, GRID_Z, W, H, sc);

        const wxMin = Math.max(META.xmin, Math.min(cTL[0], cTR[0], cBL[0], cBR[0]) - GRID_CELL);
        const wxMax = Math.min(META.xmax, Math.max(cTL[0], cTR[0], cBL[0], cBR[0]) + GRID_CELL);
        const wyMin = Math.max(META.ymin, Math.min(cTL[1], cTR[1], cBL[1], cBR[1]) - GRID_CELL);
        const wyMax = Math.min(META.ymax, Math.max(cTL[1], cTR[1], cBL[1], cBR[1]) + GRID_CELL);

        const ix0 = Math.floor((wxMin - GRID_OX) / GRID_CELL);
        const ix1 = Math.ceil((wxMax - GRID_OX) / GRID_CELL);
        const iy0 = Math.floor((wyMin - GRID_OY) / GRID_CELL);
        const iy1 = Math.ceil((wyMax - GRID_OY) / GRID_CELL);

        tCtx.save();
        tCtx.fillStyle = "rgba(185, 220, 255, 0.032)";
        tCtx.fillRect(0, 0, W, H);

        tCtx.beginPath();
        for (let ix = ix0; ix <= ix1; ix++) {
          if (ix % 5 === 0) continue;
          const x = GRID_OX + ix * GRID_CELL;
          const [a0, a1] = proj(x, wyMin, GRID_Z, W, H, sc);
          const [b0, b1] = proj(x, wyMax, GRID_Z, W, H, sc);
          tCtx.moveTo(a0, a1); tCtx.lineTo(b0, b1);
        }
        for (let iy = iy0; iy <= iy1; iy++) {
          if (iy % 5 === 0) continue;
          const y = GRID_OY + iy * GRID_CELL;
          const [a0, a1] = proj(wxMin, y, GRID_Z, W, H, sc);
          const [b0, b1] = proj(wxMax, y, GRID_Z, W, H, sc);
          tCtx.moveTo(a0, a1); tCtx.lineTo(b0, b1);
        }
        tCtx.strokeStyle = "rgba(12, 20, 32, 0.34)";
        tCtx.lineWidth = 0.85;
        tCtx.stroke();

        tCtx.beginPath();
        for (let ix = ix0; ix <= ix1; ix++) {
          if (ix % 5 !== 0) continue;
          const x = GRID_OX + ix * GRID_CELL;
          const [a0, a1] = proj(x, wyMin, GRID_Z, W, H, sc);
          const [b0, b1] = proj(x, wyMax, GRID_Z, W, H, sc);
          tCtx.moveTo(a0, a1); tCtx.lineTo(b0, b1);
        }
        for (let iy = iy0; iy <= iy1; iy++) {
          if (iy % 5 !== 0) continue;
          const y = GRID_OY + iy * GRID_CELL;
          const [a0, a1] = proj(wxMin, y, GRID_Z, W, H, sc);
          const [b0, b1] = proj(wxMax, y, GRID_Z, W, H, sc);
          tCtx.moveTo(a0, a1); tCtx.lineTo(b0, b1);
        }
        tCtx.strokeStyle = "rgba(10, 18, 30, 0.50)";
        tCtx.lineWidth = 1.4;
        tCtx.stroke();
        tCtx.strokeStyle = "rgba(215, 236, 255, 0.22)";
        tCtx.lineWidth = 0.6;
        tCtx.stroke();

        // 实时悬停格 / 推演拖拽目标格高亮
        if (!isExport && state.draggingUnit) {
          const dg = state.draggingUnit;
          const cx0 = GRID_OX + dg.targetGx * GRID_CELL;
          const cy0 = GRID_OY + dg.targetGy * GRID_CELL;
          const q0 = proj(cx0, cy0 + GRID_CELL, GRID_Z, W, H, sc);
          const q1 = proj(cx0 + GRID_CELL, cy0 + GRID_CELL, GRID_Z, W, H, sc);
          const q2 = proj(cx0 + GRID_CELL, cy0, GRID_Z, W, H, sc);
          const q3 = proj(cx0, cy0, GRID_Z, W, H, sc);
          tCtx.beginPath();
          tCtx.moveTo(q0[0], q0[1]); tCtx.lineTo(q1[0], q1[1]);
          tCtx.lineTo(q2[0], q2[1]); tCtx.lineTo(q3[0], q3[1]);
          tCtx.closePath();
          const isSwap = !!dg.swapUid;
          tCtx.fillStyle = isSwap ? "rgba(255, 166, 0, 0.30)" : "rgba(84, 242, 146, 0.28)";
          tCtx.fill();
          tCtx.strokeStyle = isSwap ? "#ffae2e" : "#54f292";
          tCtx.lineWidth = 2.4;
          tCtx.stroke();
        } else if (!isExport && state.hoveredCell) {
          const [hgx, hgy] = state.hoveredCell;
          const cx0 = GRID_OX + hgx * GRID_CELL;
          const cy0 = GRID_OY + hgy * GRID_CELL;
          const q0 = proj(cx0, cy0 + GRID_CELL, GRID_Z, W, H, sc);
          const q1 = proj(cx0 + GRID_CELL, cy0 + GRID_CELL, GRID_Z, W, H, sc);
          const q2 = proj(cx0 + GRID_CELL, cy0, GRID_Z, W, H, sc);
          const q3 = proj(cx0, cy0, GRID_Z, W, H, sc);
          tCtx.beginPath();
          tCtx.moveTo(q0[0], q0[1]); tCtx.lineTo(q1[0], q1[1]);
          tCtx.lineTo(q2[0], q2[1]); tCtx.lineTo(q3[0], q3[1]);
          tCtx.closePath();
          tCtx.fillStyle = "rgba(130, 200, 255, 0.16)";
          tCtx.fill();
          tCtx.strokeStyle = "rgba(180, 228, 255, 0.72)";
          tCtx.lineWidth = 1.4;
          tCtx.stroke();
        }
        tCtx.restore();
      }

      const chitHalf = GRID_CELL * 0.41;

      // ============== 4.5 推演移动轨迹（原位幽灵残影 + 虚线箭头）与自定义红/蓝进攻箭头 ==============
      if (includeTrails) {
        drawMovementTrails(tCtx, W, H, sc, chitHalf);
      }
      if (includeArrows) {
        for (const arr of state.customArrows) {
          drawOperationalArrow(tCtx, arr.pts, arr.faction, W, H, sc, false);
        }
        if (!isExport && state.drawingArrow && state.drawingArrow.pts.length >= 2) {
          drawOperationalArrow(tCtx, state.drawingArrow.pts, state.drawingArrow.faction, W, H, sc, true);
        }
      }

      // 推演模式下的「已临时隐藏算子」半透明占位（仅编辑态可见，导出截图自动完全隐藏！）
      if (!isExport) lastHiddenHits = [];
      if (!isExport && state.sandboxMode) {
        for (const u of ALL_UNITS) {
          if (!u.hiddenStatus) continue;
          if (u.faction === "ru" && (u.isFlag ? !state.showRuHq : !state.showRuFlat)) continue;
          if (u.faction === "ua" && (u.isFlag ? !state.showUaHq : !state.showUaFlat)) continue;
          const [sx, sy] = proj(u.cx, u.cy, GRID_Z, W, H, sc);
          if (sx < -80 || sx > W + 80 || sy < -80 || sy > H + 80) continue;
          tCtx.save();
          tCtx.setLineDash([4, 3]);
          tCtx.strokeStyle = "rgba(210, 224, 240, 0.65)";
          tCtx.lineWidth = 1.4;
          if (!u.isFlag) {
            tCtx.beginPath();
            for (let i = 0; i < ROUND_GEO.pts.length; i++) {
              const p = ROUND_GEO.pts[i];
              const [px, py] = proj(u.cx + p[0] * chitHalf, u.cy + p[1] * chitHalf, GRID_Z, W, H, sc);
              if (i === 0) tCtx.moveTo(px, py); else tCtx.lineTo(px, py);
            }
            tCtx.closePath();
            tCtx.fillStyle = "rgba(16, 22, 30, 0.32)";
            tCtx.fill();
            tCtx.stroke();
          } else {
            tCtx.beginPath(); tCtx.arc(sx, sy, 9, 0, Math.PI * 2);
            tCtx.fillStyle = "rgba(16, 22, 30, 0.42)"; tCtx.fill(); tCtx.stroke();
          }
          tCtx.setLineDash([]);
          tCtx.fillStyle = "rgba(220, 232, 245, 0.78)";
          tCtx.font = `700 10px "Microsoft YaHei", Arial, sans-serif`;
          tCtx.textAlign = "center"; tCtx.textBaseline = "middle";
          tCtx.fillText(`× ${u.num}`, sx, sy);
          tCtx.restore();
          lastHiddenHits.push({ uid: u.uid, x: sx, y: sy, r: 18 });
        }
      }

      // ============== 5. 按当前 yaw 动态深度排序可见兵棋与指挥旗帜 + 网格平面阴影 ==============
      const visibleFlat = [];
      const visibleFlags = [];

      if (state.showUaFlat || state.showRuFlat) {
        for (const u of FLAT_UNITS) {
          if (u.hiddenStatus || !isUnitVisibleByFilters(u, isExport)) continue;
          const ux = (!isExport && state.draggingUnit && state.draggingUnit.uid === u.uid) ? state.draggingUnit.wx : u.cx;
          const uy = (!isExport && state.draggingUnit && state.draggingUnit.uid === u.uid) ? state.draggingUnit.wy : u.cy;
          const [sx, sy] = proj(ux, uy, GRID_Z, W, H, sc);
          if (sx < -150 || sx > W + 150 || sy < -150 || sy > H + 150) continue;
          u._rx = ux; u._ry = uy;
          u._depth = ux * sinY + uy * cosY;
          visibleFlat.push(u);
        }
        visibleFlat.sort((a, b) => {
          if (!isExport && state.draggingUnit) {
            if (a.uid === state.draggingUnit.uid) return 1;
            if (b.uid === state.draggingUnit.uid) return -1;
          }
          return b._depth - a._depth;
        });
      }

      if (state.showUaHq || state.showRuHq) {
        for (const u of FLAG_UNITS) {
          if (u.hiddenStatus || !isUnitVisibleByFilters(u, isExport)) continue;
          const ux = (!isExport && state.draggingUnit && state.draggingUnit.uid === u.uid) ? state.draggingUnit.wx : u.cx;
          const uy = (!isExport && state.draggingUnit && state.draggingUnit.uid === u.uid) ? state.draggingUnit.wy : u.cy;
          const [sx, sy] = proj(ux, uy, GRID_Z, W, H, sc);
          if (sx < -180 || sx > W + 180 || sy < -160 || sy > H + 260) continue;
          u._rx = ux; u._ry = uy;
          u._depth = ux * sinY + uy * cosY;
          visibleFlags.push(u);
        }
        visibleFlags.sort((a, b) => b._depth - a._depth);
      }

      if (visibleFlat.length > 0 || visibleFlags.length > 0) {
        tShadowCtx.save();
        tShadowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        tShadowCtx.clearRect(0, 0, W, H);
        tShadowCtx.globalCompositeOperation = "source-over";
        tShadowCtx.globalAlpha = 1;
        tShadowCtx.fillStyle = "#080f1c";
        tShadowCtx.strokeStyle = "rgba(8, 15, 28, 0.46)";
        tShadowCtx.lineJoin = "round";
        tShadowCtx.lineCap = "round";

        const chitShScale = CHIT_H * 1.35;
        for (const u of visibleFlat) {
          const isDrag = !isExport && state.draggingUnit && state.draggingUnit.uid === u.uid;
          const isSel = !isExport && (state.selectedUid === u.uid || state.hoveredUid === u.uid);
          const hSh = chitShScale + (isDrag ? 1250 : (isSel ? 550 : 0));
          const pts = [];
          for (let i = 0; i < ROUND_GEO.pts.length; i++) {
            const wx = u._rx + ROUND_GEO.pts[i][0] * chitHalf;
            const wy = u._ry + ROUND_GEO.pts[i][1] * chitHalf;
            pts.push(proj(wx, wy, GRID_Z, W, H, sc));
            pts.push(proj(wx + hSh * SH_WX, wy + hSh * SH_WY, GRID_Z, W, H, sc));
          }
          const hull = convexHull2D(pts);
          if (hull.length < 3) continue;
          tShadowCtx.beginPath();
          tShadowCtx.moveTo(hull[0][0], hull[0][1]);
          for (let i = 1; i < hull.length; i++) tShadowCtx.lineTo(hull[i][0], hull[i][1]);
          tShadowCtx.closePath();
          tShadowCtx.fill();
        }

        for (const u of visibleFlags) {
          const fs = getFlagSize(u.level, sc, minS);
          const shPolePx = Math.min(fs.poleH * 0.72, 92);
          const poleM = shPolePx / (sc * SIN_P);
          const [bx, by] = proj(u._rx, u._ry, GRID_Z, W, H, sc);
          const [tx, ty] = proj(u._rx + poleM * SH_WX, u._ry + poleM * SH_WY, GRID_Z, W, H, sc);

          tShadowCtx.beginPath();
          tShadowCtx.moveTo(bx, by); tShadowCtx.lineTo(tx, ty);
          tShadowCtx.lineWidth = 2.4;
          tShadowCtx.stroke();

          if (u.faction === "ru") {
            const ds = fs.diamondSize * 0.52;
            tShadowCtx.beginPath();
            tShadowCtx.moveTo(tx, ty);
            tShadowCtx.lineTo(tx + ds * 0.65, ty - ds * 0.55);
            tShadowCtx.lineTo(tx + ds * 1.30, ty);
            tShadowCtx.lineTo(tx + ds * 0.65, ty + ds * 0.55);
            tShadowCtx.closePath();
            tShadowCtx.fill();
          } else {
            const fw = fs.flagW * 0.78;
            const fh = fs.flagH * 0.52;
            tShadowCtx.beginPath();
            tShadowCtx.moveTo(tx, ty);
            tShadowCtx.lineTo(tx + fw, ty - fw * 0.10);
            tShadowCtx.lineTo(tx + fw - fh * 0.55, ty + fh * 0.75);
            tShadowCtx.lineTo(tx - fh * 0.55, ty + fh * 0.85);
            tShadowCtx.closePath();
            tShadowCtx.fill();
          }
        }
        tShadowCtx.restore();

        tCtx.save();
        tCtx.globalAlpha = 0.38;
        tCtx.drawImage(tShadowCanvas, 0, 0, W, H);
        tCtx.restore();
      }

      const lineage = includeCmd ? getLineageSet(state.selectedUid) : null;

      // ============== 6. 团/旅级平放纸板立体兵棋 ==============
      if (!isExport) lastFlatHits = [];
      const projChitPx = CHIT_H * sc * SIN_P;
      for (const u of visibleFlat) {
        const isDrag = !isExport && state.draggingUnit && state.draggingUnit.uid === u.uid;
        const isSel = !isExport && state.selectedUid === u.uid;
        const isHov = !isExport && state.hoveredUid === u.uid;
        const inLin = lineage ? lineage.activeUids.has(u.uid) : false;
        const dimmed = lineage && !inLin;

        const liftZ = isDrag ? 960 : (isSel ? 450 : (isHov ? 260 : (inLin ? 160 : 0)));
        const zBot = GRID_Z + liftZ;
        const zTop = zBot + CHIT_H;

        const x0 = u._rx - chitHalf, x1 = u._rx + chitHalf;
        const y0 = u._ry - chitHalf, y1 = u._ry + chitHalf;
        const tNW = proj(x0, y1, zTop, W, H, sc);
        const tNE = proj(x1, y1, zTop, W, H, sc);
        const tSE = proj(x1, y0, zTop, W, H, sc);
        const tSW = proj(x0, y0, zTop, W, H, sc);

        tCtx.save();
        let alpha = 1.0;
        if (dimmed) alpha *= 0.34;
        if (u.dimmedStatus) alpha *= 0.58;
        if (alpha < 0.99) tCtx.globalAlpha = alpha;

        for (const seg of ROUND_GEO.segs) {
          if (seg.nx * viewX + seg.ny * viewY <= -0.02) continue;
          const aT = proj(u._rx + seg.a[0] * chitHalf, u._ry + seg.a[1] * chitHalf, zTop, W, H, sc);
          const bT = proj(u._rx + seg.b[0] * chitHalf, u._ry + seg.b[1] * chitHalf, zTop, W, H, sc);
          const bB = proj(u._rx + seg.b[0] * chitHalf, u._ry + seg.b[1] * chitHalf, zBot, W, H, sc);
          const aB = proj(u._rx + seg.a[0] * chitHalf, u._ry + seg.a[1] * chitHalf, zBot, W, H, sc);
          const lit = Math.max(0, Math.min(1, (seg.sunDot + 1) * 0.5));
          const r = Math.round(118 + 86 * lit);
          const g = Math.round(111 + 82 * lit);
          const b = Math.round(100 + 76 * lit);
          tCtx.beginPath();
          tCtx.moveTo(aT[0], aT[1]); tCtx.lineTo(bT[0], bT[1]);
          tCtx.lineTo(bB[0], bB[1]); tCtx.lineTo(aB[0], aB[1]);
          tCtx.closePath();
          tCtx.fillStyle = `rgb(${r},${g},${b})`;
          tCtx.fill();

          if (projChitPx >= 2.8) {
            tCtx.strokeStyle = `rgba(54, 48, 40, ${(0.28 + 0.14 * (1 - lit)).toFixed(2)})`;
            tCtx.lineWidth = 0.7;
            tCtx.beginPath();
            for (const f of [0.35, 0.68]) {
              const ax = aT[0] + (aB[0] - aT[0]) * f;
              const ay = aT[1] + (aB[1] - aT[1]) * f;
              const bx2 = bT[0] + (bB[0] - bT[0]) * f;
              const by2 = bT[1] + (bB[1] - bT[1]) * f;
              tCtx.moveTo(ax, ay); tCtx.lineTo(bx2, by2);
            }
            tCtx.stroke();
          }
        }

        drawAffineQuad(tCtx, u.dimmedStatus ? getGreySprite(u) : u.sprite, tNW, tNE, tSW);

        if (isDrag || isSel || isHov || inLin) {
          tCtx.beginPath();
          for (let i = 0; i < ROUND_GEO.pts.length; i++) {
            const p = ROUND_GEO.pts[i];
            const [sx, sy] = proj(u._rx + p[0] * chitHalf, u._ry + p[1] * chitHalf, zTop, W, H, sc);
            if (i === 0) tCtx.moveTo(sx, sy); else tCtx.lineTo(sx, sy);
          }
          tCtx.closePath();
          tCtx.strokeStyle = isDrag ? "#54f292" : (isSel ? "#FF6100" : (isHov ? "#ffffff" : "#54f292"));
          tCtx.lineWidth = (isDrag || isSel) ? 2.8 : 1.9;
          tCtx.stroke();
        }
        tCtx.restore();

        if (!isExport) lastFlatHits.push({ uid: u.uid, quad: [tNW, tNE, tSE, tSW] });
      }

      // ============== 7. 指挥链弧线（严格位于竖直指挥旗帜下方，拖动时实时跟随！） ==============
      if (lineage && lineage.activeLinks.size > 0) {
        tCtx.save();
        const arcZ = GRID_Z + CHIT_H + 380;
        for (const lk of CMD_LINKS) {
          if (!lineage.activeLinks.has(`${lk.p}->${lk.c}`)) continue;
          const pu = UNIT_BY_UID.get(lk.p);
          const cu = UNIT_BY_UID.get(lk.c);
          if (!isUnitVisibleByFilters(pu, isExport) || !isUnitVisibleByFilters(cu, isExport)) continue;
          const pux = (!isExport && state.draggingUnit && state.draggingUnit.uid === pu.uid) ? state.draggingUnit.wx : pu.cx;
          const puy = (!isExport && state.draggingUnit && state.draggingUnit.uid === pu.uid) ? state.draggingUnit.wy : pu.cy;
          const cux = (!isExport && state.draggingUnit && state.draggingUnit.uid === cu.uid) ? state.draggingUnit.wx : cu.cx;
          const cuy = (!isExport && state.draggingUnit && state.draggingUnit.uid === cu.uid) ? state.draggingUnit.wy : cu.cy;

          const [x0, y0] = proj(pux, puy, pu.isFlag ? GRID_Z : arcZ, W, H, sc);
          const [x1, y1] = proj(cux, cuy, cu.isFlag ? GRID_Z : arcZ, W, H, sc);
          const dist = Math.hypot(x1 - x0, y1 - y0);
          const mx = (x0 + x1) * 0.5;
          const my = (y0 + y1) * 0.5 - Math.min(48, Math.max(14, dist * 0.14));

          tCtx.beginPath();
          tCtx.moveTo(x0, y0); tCtx.quadraticCurveTo(mx, my, x1, y1);
          tCtx.strokeStyle = "rgba(8, 12, 18, 0.88)";
          tCtx.lineWidth = 4.4;
          tCtx.stroke();

          const direct = (lk.c === state.selectedUid || lk.p === state.selectedUid);
          tCtx.beginPath();
          tCtx.moveTo(x0, y0); tCtx.quadraticCurveTo(mx, my, x1, y1);
          tCtx.strokeStyle = direct ? "#FF7B24" : "#54f292";
          tCtx.lineWidth = direct ? 2.4 : 1.8;
          tCtx.stroke();

          tCtx.beginPath();
          tCtx.arc(x0, y0, 3.8, 0, Math.PI * 2);
          tCtx.fillStyle = "#ffffff";
          tCtx.fill();
        }
        tCtx.restore();
      }

      // ============== 8. 师级及以上竖直指挥旗帜 ==============
      if (!isExport) lastFlagHits = [];
      for (const u of visibleFlags) {
        const isDrag = !isExport && state.draggingUnit && state.draggingUnit.uid === u.uid;
        const isSel = !isExport && state.selectedUid === u.uid;
        const isHov = !isExport && state.hoveredUid === u.uid;
        const inLin = lineage ? lineage.activeUids.has(u.uid) : false;
        const dimmed = lineage && !inLin;
        const isRu = u.faction === "ru";

        const [bx, by] = proj(u._rx, u._ry, GRID_Z + (isDrag ? 500 : 0), W, H, sc);
        const fs = getFlagSize(u.level, sc, minS);
        const ech = getEchelonMark(u.level);
        const echFont = Math.max(9.5, Math.round(11.5 * Math.min(1.42, fs.k)));
        const poleW = Math.max(2.0, 2.4 * Math.min(1.25, fs.k));
        const flagSprite = u.dimmedStatus ? getGreySprite(u) : u.sprite;

        tCtx.save();
        let alpha = 1.0;
        if (dimmed) alpha *= 0.34;
        if (u.dimmedStatus) alpha *= 0.62;
        if (alpha < 0.99) tCtx.globalAlpha = alpha;

        if (isRu) {
          const dSz = fs.diamondSize;
          const dHalf = dSz * 0.5;
          const tipY = by - fs.poleH;
          const dCx = bx + dHalf;
          const dCy = tipY;

          tCtx.fillStyle = "#0a0d12";
          tCtx.fillRect(bx - poleW * 0.5, tipY, poleW, by - tipY);
          tCtx.drawImage(flagSprite, dCx - dHalf, dCy - dHalf, dSz, dSz);

          if (isDrag || isSel || isHov || inLin) {
            tCtx.beginPath();
            tCtx.moveTo(dCx, dCy - dHalf - 1);
            tCtx.lineTo(dCx + dHalf + 1, dCy);
            tCtx.lineTo(dCx, dCy + dHalf + 1);
            tCtx.lineTo(dCx - dHalf - 1, dCy);
            tCtx.closePath();
            tCtx.strokeStyle = isDrag ? "#54f292" : (isSel ? "#FF6100" : (isHov ? "#ffffff" : "#54f292"));
            tCtx.lineWidth = (isDrag || isSel) ? 2.8 : 2.0;
            tCtx.stroke();
          }

          tCtx.font = `900 ${echFont}px "Arial Black", Arial, sans-serif`;
          tCtx.textAlign = "center";
          tCtx.textBaseline = "bottom";
          tCtx.lineJoin = "round";
          tCtx.lineWidth = 3.2;
          tCtx.strokeStyle = "rgba(255, 255, 255, 0.85)";
          tCtx.strokeText(ech, dCx, dCy - dHalf - 2);
          tCtx.fillStyle = "#0b0e12";
          tCtx.fillText(ech, dCx, dCy - dHalf - 2);

          const lbl = String(u.num || "").trim();
          if (lbl) {
            const lf = Math.max(10, Math.round(11.5 * Math.min(1.34, fs.k)));
            tCtx.font = `900 ${lf}px "Helvetica Neue", "Microsoft YaHei", Arial, sans-serif`;
            tCtx.textAlign = "center";
            tCtx.textBaseline = "top";
            tCtx.lineWidth = 3.4;
            tCtx.strokeStyle = "rgba(8, 11, 16, 0.95)";
            tCtx.strokeText(lbl, dCx, dCy + dHalf + 2);
            tCtx.fillStyle = "#ffcfd1";
            tCtx.fillText(lbl, dCx, dCy + dHalf + 2);
          }

          if (!isExport) {
            lastFlagHits.push({
              uid: u.uid,
              box: [bx - 6, dCy - dHalf - echFont - 4, bx + dSz + 6, dCy + dHalf + 18]
            });
          }
        } else {
          const flagX = bx;
          const flagY = by - fs.poleH;

          tCtx.fillStyle = "#0a0d12";
          tCtx.fillRect(bx - poleW * 0.5, flagY, poleW, by - flagY);
          tCtx.drawImage(flagSprite, flagX, flagY, fs.flagW, fs.flagH);

          if (isDrag || isSel || isHov || inLin) {
            tCtx.strokeStyle = isDrag ? "#54f292" : (isSel ? "#FF6100" : (isHov ? "#ffffff" : "#54f292"));
            tCtx.lineWidth = (isDrag || isSel) ? 2.8 : 2.0;
            tCtx.strokeRect(flagX - 1, flagY - 1, fs.flagW + 2, fs.flagH + 2);
          }

          tCtx.font = `900 ${echFont}px "Arial Black", Arial, sans-serif`;
          tCtx.textAlign = "center";
          tCtx.textBaseline = "bottom";
          tCtx.lineJoin = "round";
          tCtx.lineWidth = 3.2;
          tCtx.strokeStyle = "rgba(255, 255, 255, 0.85)";
          tCtx.strokeText(ech, flagX + fs.flagW * 0.5, flagY - 2);
          tCtx.fillStyle = "#0b0e12";
          tCtx.fillText(ech, flagX + fs.flagW * 0.5, flagY - 2);

          const lbl = String(u.num || "").trim();
          if (lbl) {
            const lf = Math.max(10, Math.round(11.5 * Math.min(1.34, fs.k)));
            tCtx.font = `900 ${lf}px "Helvetica Neue", "Microsoft YaHei", Arial, sans-serif`;
            tCtx.textAlign = "left";
            tCtx.textBaseline = "top";
            tCtx.lineWidth = 3.4;
            tCtx.strokeStyle = "rgba(8, 11, 16, 0.95)";
            tCtx.strokeText(lbl, flagX + 3, flagY + fs.flagH + 3);
            tCtx.fillStyle = "#d8f0ff";
            tCtx.fillText(lbl, flagX + 3, flagY + fs.flagH + 3);
          }

          if (!isExport) {
            lastFlagHits.push({
              uid: u.uid,
              box: [flagX - 6, flagY - echFont - 4, flagX + fs.flagW + 6, flagY + fs.flagH + 18]
            });
          }
        }
        tCtx.restore();
      }
    }

    function drawExportOverlays(tCtx, W, H, exportOpts) {
      const k = Math.max(0.88, Math.min(1.25, W / 1280));
      const pad = Math.round(18 * k);
      const isEdited = hasSandboxEdits();
      const en = isEnLang();

      // 1. 左下角：矢量绘制「图例」+「兵牌」
      if (exportOpts.includeLegend) {
        const cardW = Math.round((en ? 298 : 234) * k);
        const colStep = en ? 144 : 112;
        const h1 = Math.round(68 * k);
        const h2 = Math.round(130 * k);
        const gap = Math.round(8 * k);
        const x0 = pad;
        const y2 = H - pad - h2;
        const y1 = y2 - gap - h1;

        const drawCardFrame = (x, y, w, h, title) => {
          tCtx.save();
          tCtx.fillStyle = "rgba(16, 20, 26, 0.90)";
          tCtx.fillRect(x, y, w, h);
          tCtx.fillStyle = "#FF6100";
          tCtx.fillRect(x + 10 * k, y + 8 * k, 3 * k, 12 * k);
          tCtx.fillStyle = "#e8eff6";
          tCtx.font = `700 ${Math.round(11 * k)}px "Helvetica Neue", "Microsoft YaHei", Arial, sans-serif`;
          tCtx.textAlign = "left";
          tCtx.textBaseline = "middle";
          tCtx.fillText(title, x + 19 * k, y + 14 * k);
          tCtx.strokeStyle = "rgba(255, 255, 255, 0.12)";
          tCtx.lineWidth = 1;
          tCtx.beginPath();
          tCtx.moveTo(x + 10 * k, y + 25 * k);
          tCtx.lineTo(x + w - 10 * k, y + 25 * k);
          tCtx.stroke();
          tCtx.restore();
        };

        // 卡片 1：图例
        drawCardFrame(x0, y1, cardW, h1, i18nT("f25.legendTitle", "图例"));
        const legItems = [
          [i18nT("f25.legCtrl", "实际控制"), "ctrl"], [i18nT("f25.legInfil", "渗透区域"), "infil"],
          [i18nT("f25.legUa", "乌军算子 / 矩旗"), "ua"], [i18nT("f25.legRu", "俄军算子 / 菱旗"), "ru"]
        ];
        tCtx.save();
        tCtx.font = `600 ${Math.round((en ? 10 : 10.5) * k)}px "Helvetica Neue", "Microsoft YaHei", Arial, sans-serif`;
        tCtx.textAlign = "left";
        tCtx.textBaseline = "middle";
        for (let i = 0; i < legItems.length; i++) {
          const col = i % 2, row = Math.floor(i / 2);
          const rx = x0 + (10 + col * colStep) * k;
          const ry = y1 + (34 + row * 18) * k;
          const sw = 14 * k, sh = 10 * k;
          if (legItems[i][1] === "ctrl") {
            tCtx.fillStyle = "rgba(196, 42, 40, 0.78)";
            tCtx.fillRect(rx, ry - sh * 0.5, sw, sh);
          } else if (legItems[i][1] === "infil") {
            tCtx.fillStyle = "rgba(232, 62, 48, 0.28)";
            tCtx.fillRect(rx, ry - sh * 0.5, sw, sh);
            tCtx.strokeStyle = "#f23e32"; tCtx.lineWidth = 1.4 * k;
            tCtx.beginPath();
            tCtx.moveTo(rx + 2, ry + sh * 0.5); tCtx.lineTo(rx + sw * 0.65, ry - sh * 0.5);
            tCtx.moveTo(rx + sw * 0.45, ry + sh * 0.5); tCtx.lineTo(rx + sw, ry - sh * 0.3);
            tCtx.stroke();
          } else if (legItems[i][1] === "ua") {
            tCtx.fillStyle = "#5a819c"; tCtx.fillRect(rx, ry - sh * 0.5, sw, sh);
            tCtx.fillStyle = "#3a4869"; tCtx.fillRect(rx, ry - sh * 0.5, sw * 0.28, sh);
          } else {
            tCtx.fillStyle = "#9c2220"; tCtx.fillRect(rx, ry - sh * 0.5, sw, sh);
            tCtx.fillStyle = "#721616"; tCtx.fillRect(rx, ry - sh * 0.5, sw * 0.28, sh);
          }
          tCtx.strokeStyle = "rgba(0,0,0,0.75)"; tCtx.lineWidth = 1;
          tCtx.strokeRect(rx, ry - sh * 0.5, sw, sh);
          tCtx.fillStyle = "#d0dae4";
          tCtx.fillText(legItems[i][0], rx + sw + 6 * k, ry);
        }
        tCtx.restore();

        // 卡片 2：兵牌
        drawCardFrame(x0, y2, cardW, h2, i18nT("f25.natoTitle", "兵牌"));
        const natoItems = [
          ["#4da34d", "#111", "✕", i18nT("f25.natoInf", "步兵/机步/AC")],
          ["#f0b200", "#111", "⬭", i18nT("f25.natoArmor", "装甲/重机/突击")],
          ["#e62e2e", "#111", "●", i18nT("f25.natoArty", "炮兵/防空")],
          ["#b52961", "#ffd242", "✕", i18nT("f25.natoAir", "乌空突 / 俄VDV")],
          ["#87adc0", "#0c3b55", "⚓", i18nT("f25.natoMar", "乌海步 / 俄海步")],
          ["#c8eba0", "#111", "✕", i18nT("f25.natoNg", "国民警卫队")],
          ["#243597", "#fff", "▾", i18nT("f25.natoUav", "无人机")],
          ["#ffffff", "#111", "▲", i18nT("f25.natoMtn", "山地/警察/工兵")],
          ["#9aa2ab", "#111", "motor", i18nT("f25.natoMotor", "防卫/志愿/BARS")],
          ["#ffcb05", "#111", "╱", i18nT("f25.natoRecon", "侦察/特战")]
        ];
        tCtx.save();
        for (let i = 0; i < natoItems.length; i++) {
          const [bg, fg, sym, label] = natoItems[i];
          const col = i % 2, row = Math.floor(i / 2);
          const rx = x0 + (10 + col * colStep) * k;
          const ry = y2 + (35 + row * 18) * k;
          const sw = 16 * k, sh = 11 * k;
          tCtx.fillStyle = bg;
          tCtx.fillRect(rx, ry - sh * 0.5, sw, sh);
          tCtx.strokeStyle = "#111"; tCtx.lineWidth = 1.2 * k;
          tCtx.strokeRect(rx, ry - sh * 0.5, sw, sh);
          if (sym === "motor") {
            tCtx.strokeStyle = fg; tCtx.lineWidth = 1.15 * k;
            tCtx.beginPath();
            tCtx.moveTo(rx, ry - sh * 0.5); tCtx.lineTo(rx + sw, ry + sh * 0.5);
            tCtx.moveTo(rx + sw, ry - sh * 0.5); tCtx.lineTo(rx, ry + sh * 0.5);
            tCtx.moveTo(rx + sw * 0.5, ry - sh * 0.5); tCtx.lineTo(rx + sw * 0.5, ry + sh * 0.5);
            tCtx.stroke();
          } else {
            tCtx.fillStyle = fg;
            tCtx.font = `900 ${Math.round(8 * k)}px Arial, sans-serif`;
            tCtx.textAlign = "center"; tCtx.textBaseline = "middle";
            tCtx.fillText(sym, rx + sw * 0.5, ry + 0.5);
          }
          tCtx.fillStyle = "#d0dae4";
          tCtx.font = `600 ${Math.round((en ? 10 : 10.5) * k)}px "Helvetica Neue", "Microsoft YaHei", Arial, sans-serif`;
          tCtx.textAlign = "left";
          tCtx.fillText(label, rx + sw + 6 * k, ry);
        }
        tCtx.restore();
      }

      // 2. 右下角：纯净透明网页水印（无背景状态栏框，推演改动后自动加注「推演示意 · 非实际战线」）
      tCtx.save();
      tCtx.textAlign = "right";
      tCtx.textBaseline = "bottom";
      tCtx.shadowColor = "rgba(0, 0, 0, 0.72)";
      tCtx.shadowBlur = Math.round(5 * k);
      tCtx.shadowOffsetX = 0;
      tCtx.shadowOffsetY = Math.round(1.2 * k);

      const rightX = W - pad;
      let baseY = H - pad;

      tCtx.fillStyle = "rgba(245, 248, 252, 0.66)";
      tCtx.font = `600 ${Math.round(11 * k)}px Consolas, "Helvetica Neue", Arial, sans-serif`;
      tCtx.fillText(`imnoob-art.github.io · ${DATE_EN}`, rightX, baseY);

      baseY -= Math.round(16 * k);
      tCtx.fillStyle = "rgba(255, 255, 255, 0.78)";
      tCtx.font = `800 ${Math.round(15 * k)}px "Helvetica Neue", "Microsoft YaHei", Arial, sans-serif`;
      tCtx.fillText(i18nT("f25.wmTitle", "Dora.Kaufman 的地图库"), rightX, baseY);

      if (isEdited) {
        baseY -= Math.round(20 * k);
        tCtx.fillStyle = "rgba(255, 206, 150, 0.84)";
        tCtx.font = `700 ${Math.round(11.5 * k)}px "Helvetica Neue", "Microsoft YaHei", Arial, sans-serif`;
        tCtx.fillText(i18nT("f25.wmSandbox", "推演示意 · 非实际战线"), rightX, baseY);
      }
      tCtx.restore();
    }

    const IS_COARSE = !!(
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
      ("ontouchstart" in window) ||
      (navigator.maxTouchPoints > 0)
    );
    let isInteracting = false;
    let crispTimer = null;

    function isMobilePerf(W) {
      return IS_COARSE || (W || canvas.clientWidth || window.innerWidth) <= 860;
    }

    function scheduleCrispRedraw() {
      if (crispTimer) clearTimeout(crispTimer);
      crispTimer = setTimeout(() => {
        crispTimer = null;
        if (!destroyed && !isInteracting) render();
      }, 110);
    }

    function render() {
      if (destroyed) return;
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      if (!W || !H) return;
      const mobile = isMobilePerf(W);
      const rawDpr = window.devicePixelRatio || 1;
      const dpr = mobile
        ? Math.min(rawDpr, isInteracting ? 1.2 : 1.5)
        : Math.min(rawDpr, 2);
      clampCamera(W, H);
      const cw = Math.round(W * dpr);
      const ch = Math.round(H * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw; canvas.height = ch;
      }
      renderScene(ctx, shadowCanvas, sctx, W, H, dpr, state.scale, { isExport: false });
    }

    function renderExportToCanvas(targetCanvas, exportOpts) {
      const liveW = canvas.clientWidth || 1280;
      const liveH = canvas.clientHeight || 720;
      let W = liveW, H = liveH;
      if (exportOpts.aspect === "16:9") { W = 1280; H = 720; }
      else if (exportOpts.aspect === "4:3") { W = 1200; H = 900; }
      else if (W < 760) {
        // 竖屏手机导出当前视口时按同比例放大底板，保证清晰度且避免图例与水印重叠
        const up = 760 / W;
        W = 760;
        H = Math.round(H * up);
      }

      const dpr = exportOpts.dpr || 1.5;
      targetCanvas.width = Math.round(W * dpr);
      targetCanvas.height = Math.round(H * dpr);
      const eCtx = targetCanvas.getContext("2d");
      const eSh = document.createElement("canvas");
      const eShCtx = eSh.getContext("2d");
      const exportSc = state.scale * (W / liveW);

      renderScene(eCtx, eSh, eShCtx, W, H, dpr, exportSc, {
        isExport: true,
        includeCmdChain: !!exportOpts.includeCmdChain,
        includeTrails: !!exportOpts.includeTrails,
        includeArrows: !!exportOpts.includeTrails,
        forceLocalBasemap: !!exportOpts.forceLocalBasemap
      });
      drawExportOverlays(eCtx, W, H, exportOpts);
      eSh.width = 0; eSh.height = 0;
    }

    function flyToSector(sectorId) {
      const sec = FRONT_SECTORS.find(s => s.id === sectorId);
      if (!sec) return;
      state.activeSectorId = sec.id;
      if (opts.onSectorActive) opts.onSectorActive(sec.id);

      const W = canvas.clientWidth || 1280;
      const H = canvas.clientHeight || 720;
      const targetScale = Math.min(getMaxScale(W), getMinScale(W, H) * sec.zoomMul);
      const startCx = state.cx, startCy = state.cy, startSc = state.scale;
      const t0 = performance.now();
      const dur = 560;

      if (flyRaf) cancelAnimationFrame(flyRaf);
      function step(now) {
        const t = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - t, 3);
        state.cx = startCx + (sec.x - startCx) * ease;
        state.cy = startCy + (sec.y - startCy) * ease;
        state.scale = startSc + (targetScale - startSc) * ease;
        render();
        if (t < 1 && !destroyed) {
          flyRaf = requestAnimationFrame(step);
        } else {
          flyRaf = null;
        }
      }
      flyRaf = requestAnimationFrame(step);
    }

    function animateYawTo(targetYaw) {
      const startY = state.yaw;
      // 最短角差
      let diff = ((targetYaw - startY + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const t0 = performance.now();
      const dur = 260;
      if (flyRaf) cancelAnimationFrame(flyRaf);
      function step(now) {
        const t = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - t, 3);
        state.yaw = startY + diff * ease;
        notifyYaw();
        render();
        if (t < 1 && !destroyed) flyRaf = requestAnimationFrame(step);
        else flyRaf = null;
      }
      flyRaf = requestAnimationFrame(step);
    }

    function hitTest(mx, my, touchSlop = 0) {
      const pad = touchSlop > 0 ? touchSlop : 0;
      for (let i = lastFlagHits.length - 1; i >= 0; i--) {
        const h = lastFlagHits[i];
        if (mx >= h.box[0] - pad && mx <= h.box[2] + pad && my >= h.box[1] - pad && my <= h.box[3] + pad) {
          return { kind: "unit", uid: h.uid };
        }
      }
      for (let i = lastFlatHits.length - 1; i >= 0; i--) {
        const item = lastFlatHits[i];
        if (pointInQuad(mx, my, item.quad)) {
          return { kind: "unit", uid: item.uid };
        }
      }
      if (pad > 0) {
        let bestUid = null;
        let bestDist = pad + 4;
        for (let i = lastFlatHits.length - 1; i >= 0; i--) {
          const q = lastFlatHits[i].quad;
          for (let j = 0; j < 4; j++) {
            const p1 = q[j], p2 = q[(j + 1) % 4];
            const d = distPointToSeg(mx, my, p1[0], p1[1], p2[0], p2[1]);
            if (d < bestDist) {
              bestDist = d;
              bestUid = lastFlatHits[i].uid;
            }
          }
        }
        if (bestUid) return { kind: "unit", uid: bestUid };
      }
      if (state.sandboxMode) {
        for (let i = lastHiddenHits.length - 1; i >= 0; i--) {
          const h = lastHiddenHits[i];
          if (Math.hypot(mx - h.x, my - h.y) <= h.r + pad) {
            return { kind: "hidden_unit", uid: h.uid };
          }
        }
      }
      return null;
    }

    function hitTestCustomArrow(mx, my, W, H, sc, touchSlop = 0) {
      const tol = 15 + (touchSlop > 0 ? touchSlop : 0);
      for (let idx = state.customArrows.length - 1; idx >= 0; idx--) {
        const pts = state.customArrows[idx].pts;
        for (let i = 0; i < pts.length - 1; i++) {
          const [x1, y1] = proj(pts[i][0], pts[i][1], GRID_Z + 140, W, H, sc);
          const [x2, y2] = proj(pts[i + 1][0], pts[i + 1][1], GRID_Z + 140, W, H, sc);
          if (distPointToSeg(mx, my, x1, y1, x2, y2) <= tol) {
            return idx;
          }
        }
      }
      return -1;
    }

    function zoomAtScreenPoint(factor, mx, my) {
      const rect = canvas.getBoundingClientRect();
      const W = rect.width || canvas.clientWidth || 1280;
      const H = rect.height || canvas.clientHeight || 720;
      const [wx, wy] = screenToWorldAtZ(mx, my, 0, W, H, state.scale);
      state.scale *= factor;
      clampCamera(W, H);
      const cosY = Math.cos(state.yaw);
      const sinY = Math.sin(state.yaw);
      const u1 = (mx - W * 0.5) / state.scale;
      const v1 = (H * 0.5 - my) / (state.scale * COS_P);
      state.cx = wx - (u1 * cosY + v1 * sinY);
      state.cy = wy - (-u1 * sinY + v1 * cosY);
      render();
    }

    const activePointers = new Map();
    let dragMode = null; // "pan" | "rotate" | "unit_drag" | "arrow_draw" | "pinch_rotate"
    let moved = false, lastX = 0, lastY = 0;
    let downX = 0, downY = 0;
    let pendingUnitUid = null;
    let pinchPrevDist = 0, pinchPrevAngle = 0, pinchPrevMidX = 0, pinchPrevMidY = 0;
    let pinchRotAccum = 0, pinchRotUnlocked = false;
    let longPressTimer = null, longPressFired = false;
    let lastTapTs = 0, lastTapX = 0, lastTapY = 0;

    function clearLongPress() {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    }

    function getTwoPointerMetrics() {
      const pts = Array.from(activePointers.values());
      const a = pts[0], b = pts[1];
      return {
        dist: Math.hypot(b.x - a.x, b.y - a.y),
        angle: Math.atan2(b.y - a.y, b.x - a.x),
        midX: (a.x + b.x) * 0.5,
        midY: (a.y + b.y) * 0.5
      };
    }

    const onContextMenu = e => e.preventDefault();
    const onDown = e => {
      if (flyRaf) { cancelAnimationFrame(flyRaf); flyRaf = null; }
      if (opts.onDismissMenus) opts.onDismissMenus();
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}

      const isTouch = e.pointerType === "touch";
      const slop = isTouch ? 10 : 0;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      isInteracting = true;

      // 双指触控：立即接管为双指缩放 + 双指平移 + 双指扭转旋转（推演态同样可用！）
      if (activePointers.size >= 2) {
        clearLongPress();
        longPressFired = false;
        if (dragMode === "arrow_draw") {
          state.drawingArrow = null;
        }
        if (dragMode === "unit_drag") {
          state.draggingUnit = null;
          pendingUnitUid = null;
        }
        dragMode = "pinch_rotate";
        moved = true;
        const m = getTwoPointerMetrics();
        pinchPrevDist = Math.max(12, m.dist);
        pinchPrevAngle = m.angle;
        pinchPrevMidX = m.midX;
        pinchPrevMidY = m.midY;
        pinchRotAccum = 0;
        pinchRotUnlocked = false;
        render();
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const W = rect.width, H = rect.height;

      moved = false;
      longPressFired = false;
      lastX = downX = e.clientX;
      lastY = downY = e.clientY;
      pendingUnitUid = null;

      if (e.button === 2 || e.shiftKey) {
        dragMode = "rotate";
        canvas.style.cursor = "ew-resize";
        return;
      }

      if (state.sandboxMode && (state.sandboxTool === "arrow_ru" || state.sandboxTool === "arrow_ua")) {
        const [wx, wy] = screenToWorldAtZ(mx, my, GRID_Z + 140, W, H, state.scale);
        dragMode = "arrow_draw";
        state.drawingArrow = {
          faction: state.sandboxTool === "arrow_ru" ? "ru" : "ua",
          pts: [[wx, wy]]
        };
        canvas.style.cursor = "crosshair";
        render();
        return;
      }

      if (state.sandboxMode && state.sandboxTool === "move") {
        const hit = hitTest(mx, my, slop);
        if (hit && hit.kind === "unit") {
          pendingUnitUid = hit.uid;
          dragMode = "unit_drag";
          canvas.style.cursor = "grabbing";
          if (isTouch && opts.onUnitContextMenu) {
            const targetUid = hit.uid;
            clearLongPress();
            longPressTimer = setTimeout(() => {
              longPressTimer = null;
              if (!moved && dragMode === "unit_drag" && activePointers.size === 1) {
                const u = UNIT_BY_UID.get(targetUid);
                if (u) {
                  longPressFired = true;
                  dragMode = null;
                  state.draggingUnit = null;
                  pendingUnitUid = null;
                  opts.onUnitContextMenu(u, mx, my);
                }
              }
            }, 460);
          }
          return;
        }
      }

      dragMode = "pan";
      if (isTouch && state.sandboxMode && opts.onArrowContext) {
        const arrIdx = hitTestCustomArrow(mx, my, W, H, state.scale, slop);
        if (arrIdx >= 0) {
          const arrId = state.customArrows[arrIdx].id;
          clearLongPress();
          longPressTimer = setTimeout(() => {
            longPressTimer = null;
            if (!moved && dragMode === "pan" && activePointers.size === 1) {
              longPressFired = true;
              dragMode = null;
              opts.onArrowContext(arrId, mx, my);
            }
          }, 420);
        }
      }
    };

    const onMove = e => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const W = rect.width, H = rect.height;

      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      }

      if (dragMode === "pinch_rotate" && activePointers.size >= 2) {
        const m = getTwoPointerMetrics();
        const dmx = m.midX - pinchPrevMidX;
        const dmy = m.midY - pinchPrevMidY;
        if (dmx !== 0 || dmy !== 0) {
          const cosY = Math.cos(state.yaw);
          const sinY = Math.sin(state.yaw);
          const du = -dmx / state.scale;
          const dv = dmy / (state.scale * COS_P);
          state.cx += du * cosY + dv * sinY;
          state.cy += -du * sinY + dv * cosY;
        }

        const nextDist = Math.max(12, m.dist);
        const ratio = pinchPrevDist > 0 ? (nextDist / pinchPrevDist) : 1;
        let dAng = m.angle - pinchPrevAngle;
        if (dAng > Math.PI) dAng -= Math.PI * 2;
        if (dAng < -Math.PI) dAng += Math.PI * 2;

        pinchPrevDist = nextDist;
        pinchPrevAngle = m.angle;
        pinchPrevMidX = m.midX;
        pinchPrevMidY = m.midY;

        if (!pinchRotUnlocked) {
          pinchRotAccum += dAng;
          if (Math.abs(pinchRotAccum) > 0.11) {
            pinchRotUnlocked = true;
          }
        } else if (Math.abs(dAng) > 0.001) {
          state.yaw += dAng;
          notifyYaw();
        }

        if (Math.abs(ratio - 1) > 0.002) {
          const pmx = m.midX - rect.left;
          const pmy = m.midY - rect.top;
          const [wx, wy] = screenToWorldAtZ(pmx, pmy, 0, W, H, state.scale);
          state.scale *= ratio;
          clampCamera(W, H);
          const cosY = Math.cos(state.yaw);
          const sinY = Math.sin(state.yaw);
          const u1 = (pmx - W * 0.5) / state.scale;
          const v1 = (H * 0.5 - pmy) / (state.scale * COS_P);
          state.cx = wx - (u1 * cosY + v1 * sinY);
          state.cy = wy - (-u1 * sinY + v1 * cosY);
        } else {
          clampCamera(W, H);
        }
        render();
        return;
      }

      if (dragMode === "rotate") {
        const dsx = e.clientX - lastX;
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 4) moved = true;
        lastX = e.clientX; lastY = e.clientY;
        if (moved) {
          state.yaw += dsx * 0.0065; // 纯水平旋转（不改动俯角！）
          notifyYaw();
          render();
        }
        return;
      }

      if (dragMode === "arrow_draw" && state.drawingArrow) {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 4) moved = true;
        const [wx, wy] = screenToWorldAtZ(mx, my, GRID_Z + 140, W, H, state.scale);
        const pts = state.drawingArrow.pts;
        const prev = pts[pts.length - 1];
        if (Math.hypot(wx - prev[0], wy - prev[1]) >= 1800) {
          pts.push([wx, wy]);
          render();
        }
        return;
      }

      if (dragMode === "unit_drag" && pendingUnitUid) {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > (e.pointerType === "touch" ? 8 : 5)) {
          moved = true;
          clearLongPress();
        }
        if (!moved) return;
        const u = UNIT_BY_UID.get(pendingUnitUid);
        if (!u) return;
        const [wx, wy] = screenToWorldAtZ(mx, my, GRID_Z, W, H, state.scale);
        const cell = clampWorldToCell(wx, wy);
        const occ = (!u.isFlag) ? findFlatAtCell(cell.gx, cell.gy, u.uid) : null;
        state.draggingUnit = {
          uid: u.uid,
          wx: Math.max(META.xmin + GRID_CELL, Math.min(META.xmax - GRID_CELL, wx)),
          wy: Math.max(META.ymin + GRID_CELL, Math.min(META.ymax - GRID_CELL, wy)),
          targetGx: cell.gx,
          targetGy: cell.gy,
          targetCx: cell.cx,
          targetCy: cell.cy,
          swapUid: occ ? occ.uid : null
        };
        render();
        return;
      }

      if (dragMode === "pan") {
        const dsx = e.clientX - lastX;
        const dsy = e.clientY - lastY;
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > (e.pointerType === "touch" ? 7 : 3)) {
          moved = true;
          clearLongPress();
        }
        lastX = e.clientX; lastY = e.clientY;
        const cosY = Math.cos(state.yaw);
        const sinY = Math.sin(state.yaw);
        const du = -dsx / state.scale;
        const dv = dsy / (state.scale * COS_P);
        state.cx += du * cosY + dv * sinY;
        state.cy += -du * sinY + dv * cosY;
        render();
        return;
      }

      if (e.pointerType === "touch") return;

      const hit = hitTest(mx, my, 0);
      let needRender = false;
      const nextUid = (hit && (hit.kind === "unit" || hit.kind === "hidden_unit")) ? hit.uid : null;

      if (nextUid !== state.hoveredUid) { state.hoveredUid = nextUid; needRender = true; }

      const [wx, wy] = screenToWorldAtZ(mx, my, GRID_Z, W, H, state.scale);
      const gx = Math.floor((wx - GRID_OX) / GRID_CELL);
      const gy = Math.floor((wy - GRID_OY) / GRID_CELL);
      if (!state.hoveredCell || state.hoveredCell[0] !== gx || state.hoveredCell[1] !== gy) {
        state.hoveredCell = [gx, gy];
        if (state.showGrid) needRender = true;
      }

      if (state.sandboxMode && (state.sandboxTool === "arrow_ru" || state.sandboxTool === "arrow_ua")) {
        canvas.style.cursor = "crosshair";
      } else if (hit) {
        canvas.style.cursor = state.sandboxMode ? "move" : "pointer";
      } else {
        canvas.style.cursor = "grab";
      }
      if (needRender) render();
    };

    const onUp = e => {
      clearLongPress();
      const isTouch = e && e.pointerType === "touch";
      const slop = isTouch ? 10 : 0;
      if (e && activePointers.has(e.pointerId)) {
        activePointers.delete(e.pointerId);
      }

      // 双指松开剩一根手指时平滑退回单指平移，避免跳动
      if (dragMode === "pinch_rotate" && activePointers.size === 1) {
        const rem = activePointers.values().next().value;
        dragMode = "pan";
        moved = true;
        lastX = downX = rem.x;
        lastY = downY = rem.y;
        return;
      }

      if (activePointers.size === 0) {
        isInteracting = false;
        scheduleCrispRedraw();
      }

      if (longPressFired) {
        longPressFired = false;
        dragMode = null;
        return;
      }

      if (!dragMode) return;
      const mode = dragMode;
      dragMode = null;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const W = rect.width, H = rect.height;

      if (mode === "pinch_rotate") {
        canvas.style.cursor = "grab";
        render();
        return;
      }

      if (mode === "arrow_draw") {
        const dr = state.drawingArrow;
        state.drawingArrow = null;
        if (dr && dr.pts.length >= 2) {
          let tot = 0;
          for (let i = 1; i < dr.pts.length; i++) {
            tot += Math.hypot(dr.pts[i][0] - dr.pts[i - 1][0], dr.pts[i][1] - dr.pts[i - 1][1]);
          }
          if (tot >= 3500) {
            const arrow = { id: nextArrowId++, faction: dr.faction, pts: dr.pts };
            state.customArrows.push(arrow);
            pushUndo({ type: "add_arrow", arrow });
          } else if (isTouch && !moved && opts.onArrowContext) {
            // 触屏点按已画好的箭头可呼出快捷删除气泡
            const arrIdx = hitTestCustomArrow(mx, my, W, H, state.scale, slop);
            if (arrIdx >= 0) opts.onArrowContext(state.customArrows[arrIdx].id, mx, my);
          }
        } else if (isTouch && !moved && opts.onArrowContext) {
          const arrIdx = hitTestCustomArrow(mx, my, W, H, state.scale, slop);
          if (arrIdx >= 0) opts.onArrowContext(state.customArrows[arrIdx].id, mx, my);
        }
        canvas.style.cursor = "crosshair";
        render();
        return;
      }

      if (mode === "unit_drag") {
        const dg = state.draggingUnit;
        const pUid = pendingUnitUid;
        state.draggingUnit = null;
        pendingUnitUid = null;
        canvas.style.cursor = "grab";
        if (dg && moved) {
          const u = UNIT_BY_UID.get(dg.uid);
          if (u && (u.gx !== dg.targetGx || u.gy !== dg.targetGy || Math.hypot(u.cx - dg.targetCx, u.cy - dg.targetCy) > 100)) {
            if (!u.isFlag && dg.swapUid) {
              const other = UNIT_BY_UID.get(dg.swapUid);
              if (other) {
                const u1From = { cx: u.cx, cy: u.cy, gx: u.gx, gy: u.gy };
                const u2From = { cx: other.cx, cy: other.cy, gx: other.gx, gy: other.gy };
                u.cx = dg.targetCx; u.cy = dg.targetCy; u.gx = dg.targetGx; u.gy = dg.targetGy;
                other.cx = u1From.cx; other.cy = u1From.cy; other.gx = u1From.gx; other.gy = u1From.gy;
                pushUndo({ type: "swap", uid1: u.uid, uid2: other.uid, u1From, u2From });
              }
            } else {
              const fromCx = u.cx, fromCy = u.cy, fromGx = u.gx, fromGy = u.gy;
              u.cx = dg.targetCx; u.cy = dg.targetCy; u.gx = dg.targetGx; u.gy = dg.targetGy;
              pushUndo({ type: "move", uid: u.uid, fromCx, fromCy, fromGx, fromGy });
            }
          }
          render();
          return;
        }
        // 未移动则视作普通点击：选中查看单位详情、指挥链与简化推演操作按钮
        if (pUid) {
          state.selectedUid = (state.selectedUid === pUid) ? null : pUid;
          if (opts.onUnitFocus) opts.onUnitFocus(state.selectedUid ? UNIT_BY_UID.get(state.selectedUid) : null);
          render();
        }
        return;
      }

      if (mode === "rotate") {
        canvas.style.cursor = "grab";
        // 推演模式下短按右键（未拖动旋转）可呼出单算子菜单（标灰/隐藏/还原）或删除所指进攻箭头！
        if (!moved && state.sandboxMode) {
          const hit = hitTest(mx, my, 0);
          if (hit && (hit.kind === "unit" || hit.kind === "hidden_unit")) {
            const u = UNIT_BY_UID.get(hit.uid);
            if (u && opts.onUnitContextMenu) opts.onUnitContextMenu(u, mx, my);
            return;
          }
          const arrIdx = hitTestCustomArrow(mx, my, W, H, state.scale, 0);
          if (arrIdx >= 0) {
            const removed = state.customArrows.splice(arrIdx, 1)[0];
            pushUndo({ type: "del_arrow", arrow: removed, index: arrIdx });
            render();
            return;
          }
        }
        return;
      }

      canvas.style.cursor = "grab";
      if (mode === "pan" && !moved) {
        const hit = hitTest(mx, my, slop);
        if (hit && hit.kind === "unit") {
          lastTapTs = 0;
          state.selectedUid = (state.selectedUid === hit.uid) ? null : hit.uid;
          if (opts.onUnitFocus) opts.onUnitFocus(state.selectedUid ? UNIT_BY_UID.get(state.selectedUid) : null);
          render();
        } else if (hit && hit.kind === "hidden_unit" && state.sandboxMode) {
          lastTapTs = 0;
          const u = UNIT_BY_UID.get(hit.uid);
          if (u && opts.onUnitContextMenu) opts.onUnitContextMenu(u, mx, my);
        } else {
          if (isTouch && state.sandboxMode && opts.onArrowContext) {
            const arrIdx = hitTestCustomArrow(mx, my, W, H, state.scale, slop);
            if (arrIdx >= 0) {
              lastTapTs = 0;
              opts.onArrowContext(state.customArrows[arrIdx].id, mx, my);
              return;
            }
          }
          if (state.selectedUid !== null) {
            state.selectedUid = null;
            if (opts.onUnitFocus) opts.onUnitFocus(null);
          }
          if (isTouch) {
            const now = Date.now();
            if (now - lastTapTs < 300 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 36) {
              const factor = state.scale >= getMaxScale(W) * 0.85 ? 0.62 : 1.52;
              zoomAtScreenPoint(factor, mx, my);
              lastTapTs = 0;
              return;
            }
            lastTapTs = now;
            lastTapX = e.clientX;
            lastTapY = e.clientY;
          }
          render();
        }
      }
    };

    const onCancel = e => {
      clearLongPress();
      if (e && activePointers.has(e.pointerId)) activePointers.delete(e.pointerId);
      if (activePointers.size === 0) {
        dragMode = null;
        state.draggingUnit = null;
        state.drawingArrow = null;
        pendingUnitUid = null;
        isInteracting = false;
        scheduleCrispRedraw();
        render();
      }
    };

    const onWheel = e => {
      e.preventDefault();
      if (flyRaf) { cancelAnimationFrame(flyRaf); flyRaf = null; }
      if (opts.onDismissMenus) opts.onDismissMenus();
      const rect = canvas.getBoundingClientRect();
      zoomAtScreenPoint(e.deltaY > 0 ? 0.88 : 1.14, e.clientX - rect.left, e.clientY - rect.top);
    };

    const heldMoveKeys = new Set();
    let panRaf = null, panLastTs = 0;

    function resolveWasdDir(e) {
      const c = e.code;
      if (c === "KeyW") return "W";
      if (c === "KeyA") return "A";
      if (c === "KeyS") return "S";
      if (c === "KeyD") return "D";
      const k = (e.key || "").toLowerCase();
      if (k === "w") return "W";
      if (k === "a") return "A";
      if (k === "s") return "S";
      if (k === "d") return "D";
      return null;
    }

    function applyWasdStep(dt) {
      let mx = (heldMoveKeys.has("D") ? 1 : 0) - (heldMoveKeys.has("A") ? 1 : 0);
      let my = (heldMoveKeys.has("W") ? 1 : 0) - (heldMoveKeys.has("S") ? 1 : 0);
      if (mx === 0 && my === 0) return false;
      if (mx !== 0 && my !== 0) {
        mx *= Math.SQRT1_2;
        my *= Math.SQRT1_2;
      }
      const speedPx = 680;
      const cosY = Math.cos(state.yaw);
      const sinY = Math.sin(state.yaw);
      const du = (mx * speedPx * dt) / state.scale;
      const dv = (my * speedPx * dt) / (state.scale * COS_P);
      state.cx += du * cosY + dv * sinY;
      state.cy += -du * sinY + dv * cosY;
      render();
      return true;
    }

    function stopWasdPan() {
      heldMoveKeys.clear();
      if (panRaf) { cancelAnimationFrame(panRaf); panRaf = null; }
    }

    function stepWasdPan(now) {
      if (destroyed || heldMoveKeys.size === 0 || (opts.isModalOpen && opts.isModalOpen())) {
        panRaf = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.004, (now - panLastTs) / 1000));
      panLastTs = now;
      applyWasdStep(dt);
      panRaf = requestAnimationFrame(stepWasdPan);
    }

    const onKeyDown = e => {
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (opts.isModalOpen && opts.isModalOpen()) return;
      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z") && state.sandboxMode) {
        e.preventDefault();
        undoLastAction();
        return;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const dir = resolveWasdDir(e);
        if (dir) {
          e.preventDefault();
          if (flyRaf) { cancelAnimationFrame(flyRaf); flyRaf = null; }
          const now = performance.now();
          if (!heldMoveKeys.has(dir)) {
            heldMoveKeys.add(dir);
            panLastTs = now;
            applyWasdStep(0.022);
            if (!panRaf) panRaf = requestAnimationFrame(stepWasdPan);
          } else if (now - panLastTs > 45) {
            const dt = Math.min(0.05, (now - panLastTs) / 1000);
            panLastTs = now;
            applyWasdStep(dt);
          }
          return;
        }
        if (e.key === "q" || e.key === "Q") {
          state.yaw -= Math.PI / 18;
          notifyYaw(); render();
        } else if (e.key === "e" || e.key === "E") {
          state.yaw += Math.PI / 18;
          notifyYaw(); render();
        }
      }
    };

    const onKeyUp = e => {
      const dir = resolveWasdDir(e);
      if (dir && heldMoveKeys.delete(dir) && heldMoveKeys.size === 0 && panRaf) {
        cancelAnimationFrame(panRaf);
        panRaf = null;
      }
    };

    const onVisChange = () => { if (document.hidden) stopWasdPan(); };

    const onResize = () => render();
    const onOrient = () => setTimeout(() => { if (!destroyed) render(); }, 120);
    const onLeave = e => {
      if (e && e.pointerType === "touch") return;
      if (activePointers.size > 0) return;
      dragMode = null;
      state.draggingUnit = null;
      state.drawingArrow = null;
      state.hoveredCell = null;
      state.hoveredUid = null;
      render();
    };
    canvas.addEventListener("contextmenu", onContextMenu);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    canvas.addEventListener("lostpointercapture", onCancel);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", stopWasdPan);
    document.addEventListener("visibilitychange", onVisChange);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onOrient);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", onResize);

    const initW = canvas.clientWidth || window.innerWidth || 1280;
    const initH = canvas.clientHeight || window.innerHeight || 720;
    state.scale = getMinScale(initW, initH) * (initW <= 560 ? 1.85 : 2.55);
    notifyYaw();
    notifySandbox();
    render();

    return {
      setLayer(key, val) {
        if (key in state) {
          state[key] = !!val;
          if (state.selectedUid && !isUnitVisibleByFilters(UNIT_BY_UID.get(state.selectedUid))) {
            state.selectedUid = null;
            if (opts.onUnitFocus) opts.onUnitFocus(null);
          }
          render();
        }
      },
      setBasemap(mode) {
        if (["lulc", "satellite", "esri"].includes(mode)) {
          state.basemap = mode;
          if (mode === "satellite") ensureSatOv();
          else if (mode === "esri") ensureEsriOv();
          render();
        }
      },
      getBasemap() { return state.basemap; },
      searchUnits(faction, rawQuery) {
        const q = String(rawQuery || "").trim().toLowerCase();
        if (!q) return [];
        const scored = [];
        for (const u of ALL_UNITS) {
          if (u.faction !== faction) continue;
          const numL = String(u.num || "").toLowerCase();
          const nameL = String(u.name || "").toLowerCase();
          let rank = 99;
          if (numL === q) rank = 0;
          else if (numL.startsWith(q)) rank = 1;
          else if (numL.includes(q)) rank = 2;
          else if (nameL.includes(q)) rank = 3;
          else continue;
          scored.push({ rank, lv: u.level, numLen: numL.length, u });
        }
        scored.sort((a, b) => a.rank - b.rank || a.numLen - b.numLen || b.lv - a.lv);
        return scored.slice(0, 12).map(it => ({
          uid: it.u.uid,
          num: it.u.num,
          name: it.u.name,
          level: it.u.level,
          ech: getEchelonMark(it.u.level),
          branchZh: getBranchLabel(it.u.branch),
          faction: it.u.faction
        }));
      },
      focusUnitByUid(uid) {
        const u = UNIT_BY_UID.get(uid);
        if (!u) return null;
        let enabledLayer = null;
        const needLayer = u.faction === "ru"
          ? (u.isFlag ? "showRuHq" : "showRuFlat")
          : (u.isFlag ? "showUaHq" : "showUaFlat");
        if (!state[needLayer]) {
          state[needLayer] = true;
          enabledLayer = needLayer;
        }
        if (u.hiddenStatus) u.hiddenStatus = false;
        state.selectedUid = u.uid;
        if (opts.onUnitFocus) opts.onUnitFocus(u);

        const W = canvas.clientWidth || 1280;
        const H = canvas.clientHeight || 720;
        const targetScale = Math.min(getMaxScale(W), Math.max(state.scale, getMinScale(W, H) * 3.1));
        const startCx = state.cx, startCy = state.cy, startSc = state.scale;
        const t0 = performance.now();
        const dur = 520;
        if (flyRaf) cancelAnimationFrame(flyRaf);
        function step(now) {
          const t = Math.min(1, (now - t0) / dur);
          const ease = 1 - Math.pow(1 - t, 3);
          state.cx = startCx + (u.cx - startCx) * ease;
          state.cy = startCy + (u.cy - startCy) * ease;
          state.scale = startSc + (targetScale - startSc) * ease;
          render();
          if (t < 1 && !destroyed) flyRaf = requestAnimationFrame(step);
          else flyRaf = null;
        }
        flyRaf = requestAnimationFrame(step);
        return { enabledLayer };
      },
      setSandboxMode(enable) {
        const next = !!enable;
        if (state.sandboxMode === next) return;
        state.sandboxMode = next;
        state.sandboxTool = "move";
        if (!next) {
          // 编辑结束后全部还原至真实战线状态
          resetAllSandbox();
        } else {
          notifySandbox();
          render();
        }
      },
      setSandboxTool(tool) {
        if (["move", "arrow_ru", "arrow_ua"].includes(tool)) {
          state.sandboxTool = tool;
          notifySandbox();
          render();
        }
      },
      setShowTrails(val) {
        state.showTrails = !!val;
        notifySandbox();
        render();
      },
      undo: undoLastAction,
      resetSandbox: resetAllSandbox,
      toggleUnitDimmed(uid) {
        const u = UNIT_BY_UID.get(uid);
        if (!u) return;
        pushUndo({ type: "status", uid, prevDimmed: u.dimmedStatus, prevHidden: u.hiddenStatus, prevCx: u.cx, prevCy: u.cy, prevGx: u.gx, prevGy: u.gy });
        u.dimmedStatus = !u.dimmedStatus;
        if (u.dimmedStatus) u.hiddenStatus = false;
        notifySandbox();
        render();
      },
      toggleUnitHidden(uid) {
        const u = UNIT_BY_UID.get(uid);
        if (!u) return;
        pushUndo({ type: "status", uid, prevDimmed: u.dimmedStatus, prevHidden: u.hiddenStatus, prevCx: u.cx, prevCy: u.cy, prevGx: u.gx, prevGy: u.gy });
        u.hiddenStatus = !u.hiddenStatus;
        if (u.hiddenStatus && state.selectedUid === uid) {
          state.selectedUid = null;
          if (opts.onUnitFocus) opts.onUnitFocus(null);
        }
        notifySandbox();
        render();
      },
      resetSingleUnit(uid) {
        const u = UNIT_BY_UID.get(uid);
        if (!u) return;
        pushUndo({ type: "status", uid, prevDimmed: u.dimmedStatus, prevHidden: u.hiddenStatus, prevCx: u.cx, prevCy: u.cy, prevGx: u.gx, prevGy: u.gy });
        u.cx = u.origCx; u.cy = u.origCy; u.gx = u.origGx; u.gy = u.origGy;
        u.dimmedStatus = false; u.hiddenStatus = false;
        notifySandbox();
        render();
      },
      deleteArrowById(arrowId) {
        const idx = state.customArrows.findIndex(a => a.id === arrowId);
        if (idx < 0) return false;
        const removed = state.customArrows.splice(idx, 1)[0];
        pushUndo({ type: "del_arrow", arrow: removed, index: idx });
        render();
        return true;
      },
      zoomBy(factor) {
        const W = canvas.clientWidth || 1280;
        const H = canvas.clientHeight || 720;
        zoomAtScreenPoint(factor, W * 0.5, H * 0.5);
      },
      isSandboxMode() { return !!state.sandboxMode; },
      getSelectedUnit() { return state.selectedUid ? UNIT_BY_UID.get(state.selectedUid) : null; },
      hasSandboxEdits,
      getDateIso() { return DATE_ISO; },
      getDateEn() { return DATE_EN; },
      getSnapshots() {
        return SNAPSHOTS.map((s, idx) => ({
          id: s.id,
          date: s.date,
          uaCount: s.uaCount != null ? s.uaCount : (s.units || []).filter(u => u.faction === "ua").length,
          ruCount: s.ruCount != null ? s.ruCount : (s.units || []).filter(u => u.faction === "ru").length,
          hasUaCmd: s.hasUaCmd !== false,
          hasRuCmd: !!s.hasRuCmd,
          isLatest: idx === 0
        }));
      },
      getActiveSnapshot() {
        const idx = SNAPSHOTS.findIndex(s => s.id === state.snapshotId);
        const s = SNAPSHOTS[idx >= 0 ? idx : 0];
        return {
          id: s.id,
          date: s.date,
          uaCount: s.uaCount != null ? s.uaCount : ALL_UNITS.filter(u => u.faction === "ua").length,
          ruCount: s.ruCount != null ? s.ruCount : ALL_UNITS.filter(u => u.faction === "ru").length,
          hasUaCmd: s.hasUaCmd !== false,
          hasRuCmd: !!s.hasRuCmd,
          isLatest: s.id === LATEST_SNAP_ID
        };
      },
      setSnapshot(snapId) {
        const target = SNAPSHOTS.find(s => s.id === snapId);
        if (!target || target.id === state.snapshotId) return false;
        const prevSel = state.selectedUid ? UNIT_BY_UID.get(state.selectedUid) : null;
        const prevKey = prevSel ? { faction: prevSel.faction, name: prevSel.name, num: prevSel.num, level: prevSel.level } : null;

        // 切期前清理当前期推演临时改动，避免跨期 UID 错乱
        for (const u of ALL_UNITS) {
          u.cx = u.origCx; u.cy = u.origCy; u.gx = u.origGx; u.gy = u.origGy;
          u.dimmedStatus = false; u.hiddenStatus = false;
        }
        state.customArrows = [];
        state.undoStack = [];
        state.draggingUnit = null;
        state.drawingArrow = null;

        activeBundle = buildSnapshotBundle(target);
        GRID_CELL = activeBundle.gridCell;
        GRID_OX = activeBundle.gridOx;
        GRID_OY = activeBundle.gridOy;
        DATE_ISO = activeBundle.dateIso;
        DATE_EN = activeBundle.dateEn;
        ALL_UNITS = activeBundle.allUnits;
        FLAT_UNITS = activeBundle.flatUnits;
        FLAG_UNITS = activeBundle.flagUnits;
        UNIT_BY_UID = activeBundle.unitByUid;
        CHILDREN_BY_UID = activeBundle.childrenByUid;
        CMD_LINKS = activeBundle.cmdLinks;
        state.snapshotId = activeBundle.id;
        state.hoveredUid = null;

        // 尽量在目标期中保持聚焦同一部队，便于对比调动与指挥链变化
        let nextSel = null;
        if (prevKey) {
          nextSel = ALL_UNITS.find(u => u.faction === prevKey.faction && u.name === prevKey.name) || null;
          if (!nextSel) {
            const cands = ALL_UNITS.filter(u => u.faction === prevKey.faction && u.num === prevKey.num && u.level === prevKey.level);
            if (cands.length === 1) nextSel = cands[0];
          }
        }
        state.selectedUid = nextSel ? nextSel.uid : null;
        if (opts.onUnitFocus) opts.onUnitFocus(nextSel);
        notifySandbox();
        if (opts.onSnapshotChange) opts.onSnapshotChange(this.getActiveSnapshot());
        render();
        return true;
      },
      hasSelectedUnit() { return !!state.selectedUid; },
      renderExportToCanvas,
      rotateBy(deltaRad) {
        animateYawTo(state.yaw + deltaRad);
      },
      resetYaw() {
        animateYawTo(Math.PI / 4);
      },
      clearSelection() {
        state.selectedUid = null;
        render();
      },
      flyToSector,
      getChildren(uid) {
        return (CHILDREN_BY_UID.get(uid) || []).map(id => UNIT_BY_UID.get(id)).filter(Boolean);
      },
      getParent(uid) {
        const u = UNIT_BY_UID.get(uid);
        return (u && u.parentUid) ? UNIT_BY_UID.get(u.parentUid) : null;
      },
      resize() { render(); },
      destroy() {
        destroyed = true;
        clearLongPress();
        if (crispTimer) { clearTimeout(crispTimer); crispTimer = null; }
        stopWasdPan();
        if (flyRaf) { cancelAnimationFrame(flyRaf); flyRaf = null; }
        canvas.removeEventListener("contextmenu", onContextMenu);
        canvas.removeEventListener("pointerdown", onDown);
        canvas.removeEventListener("pointermove", onMove);
        canvas.removeEventListener("pointerup", onUp);
        canvas.removeEventListener("pointercancel", onCancel);
        canvas.removeEventListener("lostpointercapture", onCancel);
        canvas.removeEventListener("pointerleave", onLeave);
        canvas.removeEventListener("wheel", onWheel);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("blur", stopWasdPan);
        document.removeEventListener("visibilitychange", onVisChange);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("orientationchange", onOrient);
        if (window.visualViewport) window.visualViewport.removeEventListener("resize", onResize);
        canvas.width = 0; canvas.height = 0;
        shadowCanvas.width = 0; shadowCanvas.height = 0;
      }
    };
  }

  let activeEngine = null;
  let activeMount = null;
  let activeFsCleanup = null;
  let activeLangUnsub = null;
  let mountSeq = 0;

  function buildStageDom(mountEl) {
    const sectorButtons = FRONT_SECTORS.map(s =>
      `<button type="button" class="f25-sector-btn${s.id === "Dobropillia" ? " is-active" : ""}" data-sector-id="${s.id}">${getSectorLabel(s.id, s.name)}</button>`
    ).join("");

    mountEl.innerHTML = `
      <div class="f25-stage" id="f25Stage">
        <canvas class="f25-canvas" id="f25Canvas"></canvas>
        <div class="f25-loader" id="f25Loader" data-i18n="f25.loader">${i18nT("f25.loader", "正在加载 2.5D 前线高精地形与俄乌兵棋数据...")}</div>

        <!-- 左上角：更新切换按钮（当天有更新显示红点） + 更新日期 + 水平旋转罗盘 + 部队番号搜索 -->
        <div class="f25-hud-top-left">
          <div class="f25-upd-picker" id="f25UpdPicker">
            <button type="button" class="f25-upd-btn" id="f25UpdBtn" aria-haspopup="true" aria-expanded="false" data-i18n-title="f25.updBtnTitle" title="${i18nT("f25.updBtnTitle", "查看并切换部队数据更新")}">
              <svg class="f25-upd-ico" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3a6 6 0 0 0-6 6v3.6l-1.5 2.4c-.3.5 0 1.2.6 1.2h13.8c.6 0 .9-.7.6-1.2L18 12.6V9a6 6 0 0 0-6-6Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>
                <path d="M9.6 18.2a2.5 2.5 0 0 0 4.8 0" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
              </svg>
              <span class="f25-upd-dot hidden" id="f25UpdDot" aria-hidden="true"></span>
            </button>
            <div class="f25-upd-panel hidden" id="f25UpdPanel" role="menu" aria-label="Updates">
              <div class="f25-upd-head">
                <span class="f25-upd-title" data-i18n="f25.updTitle">${i18nT("f25.updTitle", "更新")}</span>
                <button type="button" class="f25-upd-close" id="f25UpdClose" aria-label="Close">×</button>
              </div>
              <div class="f25-upd-list" id="f25UpdList"></div>
            </div>
          </div>

          <div class="f25-date-bar" id="f25DateBar">
            <span class="f25-accent" aria-hidden="true"></span>
            <span class="f25-date-label" id="f25DateLabel" data-i18n="f25.dateLabel">${i18nT("f25.dateLabel", "UPDATED")}</span>
            <span class="f25-date-val" id="f25DateVal">${i18nT("site.loading", "Loading...")}</span>
          </div>

          <div class="f25-yaw-dock" data-i18n-title="f25.yawTitle" title="${i18nT("f25.yawTitle", "右键左右拖动或按 Q / E 水平旋转底图（点击罗盘复位 45°）")}">
            <span class="f25-accent" aria-hidden="true"></span>
            <button type="button" class="f25-yaw-btn" id="f25YawLeft" aria-label="Rotate left">⟲</button>
            <button type="button" class="f25-compass-btn" id="f25YawReset" aria-label="Reset rotation to 45°">
              <svg class="f25-compass-svg" id="f25CompassSvg" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.4"/>
                <polygon points="12,3 15.2,12 12,10.5 8.8,12" fill="#FF6100"/>
                <polygon points="12,21 15.2,12 12,13.5 8.8,12" fill="#9fb0c2"/>
              </svg>
              <span class="f25-yaw-deg" id="f25YawDeg">45°</span>
            </button>
            <button type="button" class="f25-yaw-btn" id="f25YawRight" aria-label="Rotate right">⟳</button>
          </div>

          <div class="f25-search-dock" id="f25SearchDock">
            <span class="f25-accent" aria-hidden="true"></span>
            <div class="f25-search-faction" role="group" aria-label="Faction">
              <button type="button" class="f25-sf-btn is-ua is-on" data-sf="ua" aria-pressed="true" data-i18n="f25.searchUa">${i18nT("f25.searchUa", "乌军")}</button>
              <button type="button" class="f25-sf-btn is-ru" data-sf="ru" aria-pressed="false" data-i18n="f25.searchRu">${i18nT("f25.searchRu", "俄军")}</button>
            </div>
            <input type="text" class="f25-search-input" id="f25SearchInput" placeholder="${i18nT("f25.searchPhUa", "搜乌军番号")}" autocomplete="off" aria-label="Search unit" />
            <button type="button" class="f25-search-clear hidden" id="f25SearchClear" aria-label="Clear">×</button>
            <button type="button" class="f25-search-close" id="f25SearchClose" aria-label="Close" data-i18n="f25.searchClose">${i18nT("f25.searchClose", "收起")}</button>
            <div class="f25-search-drop hidden" id="f25SearchDrop" role="listbox"></div>
          </div>

          <button type="button" class="f25-mob-search-btn" id="f25MobSearchBtn" aria-expanded="false" data-i18n="f25.mobSearch">${i18nT("f25.mobSearch", "🔍 搜番号")}</button>
        </div>

        <!-- 部队情报浮卡（推演模式下底部自动附加标灰/隐藏/还原触控按钮） -->
        <div class="f25-unit-card hidden" id="f25UnitCard">
          <div class="f25-uc-top">
            <div class="f25-uc-name" id="f25UcName"></div>
            <button type="button" class="f25-uc-close" id="f25UcClose" aria-label="Close">×</button>
          </div>
          <div class="f25-uc-badges" id="f25UcBadges"></div>
          <div class="f25-uc-grid" id="f25UcGrid"></div>
          <div class="f25-uc-sb-actions hidden" id="f25UcSbActions">
            <button type="button" class="f25-uc-sb-btn" id="f25UcDimBtn">${i18nT("f25.ucDim", "标灰")}</button>
            <button type="button" class="f25-uc-sb-btn" id="f25UcHideBtn">${i18nT("f25.ucHide", "隐藏")}</button>
            <button type="button" class="f25-uc-sb-btn" id="f25UcResetBtn" data-i18n="f25.ucReset">${i18nT("f25.ucReset", "还原")}</button>
          </div>
        </div>

        <!-- 右上角：8 个具体战线快速聚焦切换条 -->
        <div class="f25-sector-bar" id="f25SectorBar" aria-label="Sectors">
          <span class="f25-accent" aria-hidden="true"></span>
          <div class="f25-sector-list">${sectorButtons}</div>
        </div>

        <!-- 左下角：上=「图例」（占领区与阵营），下=「兵牌」（北约现代彩色兵牌；移动端可由底部按钮抽屉展开） -->
        <div class="f25-bottom-left" id="f25LegendDrawer">
          <div class="f25-sheet-head">
            <span class="f25-sheet-title" data-i18n="f25.legendSheetTitle">${i18nT("f25.legendSheetTitle", "图例与兵牌说明")}</span>
            <button type="button" class="f25-sheet-close" id="f25LegendCloseBtn" aria-label="Close">×</button>
          </div>
          <div class="f25-legend-card">
            <div class="f25-legend-head">
              <span class="f25-legend-accent" aria-hidden="true"></span>
              <span class="f25-legend-title" data-i18n="f25.legendTitle">${i18nT("f25.legendTitle", "图例")}</span>
            </div>
            <div class="f25-legend-cols">
              <div class="f25-leg-row"><span class="f25-swatch" style="background:rgba(196,42,40,0.72)"></span><span data-i18n="f25.legCtrl">${i18nT("f25.legCtrl", "实际控制")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch f25-swatch-hatch"></span><span data-i18n="f25.legInfil">${i18nT("f25.legInfil", "渗透区域")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch f25-swatch-ua"></span><span data-i18n="f25.legUa">${i18nT("f25.legUa", "乌军算子 / 矩旗")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch f25-swatch-ru"></span><span data-i18n="f25.legRu">${i18nT("f25.legRu", "俄军算子 / 菱旗")}</span></div>
            </div>
          </div>

          <div class="f25-legend-card">
            <div class="f25-legend-head">
              <span class="f25-legend-accent" aria-hidden="true"></span>
              <span class="f25-legend-title" data-i18n="f25.natoTitle">${i18nT("f25.natoTitle", "兵牌")}</span>
            </div>
            <div class="f25-legend-cols">
              <div class="f25-leg-row"><span class="f25-swatch-nato" style="background:#4da34d">✕</span><span data-i18n="f25.natoInf">${i18nT("f25.natoInf", "步兵/机步/AC")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch-nato" style="background:#f0b200">⬭</span><span data-i18n="f25.natoArmor">${i18nT("f25.natoArmor", "装甲/重机/突击")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch-nato" style="background:#e62e2e">●</span><span data-i18n="f25.natoArty">${i18nT("f25.natoArty", "炮兵/防空")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch-nato" style="background:#b52961;color:#ffd242">✕</span><span data-i18n="f25.natoAir">${i18nT("f25.natoAir", "乌空突 / 俄VDV")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch-nato" style="background:#87adc0;color:#0c3b55">⚓</span><span data-i18n="f25.natoMar">${i18nT("f25.natoMar", "乌海步 / 俄海步")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch-nato" style="background:#c8eba0">✕</span><span data-i18n="f25.natoNg">${i18nT("f25.natoNg", "国民警卫队")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch-nato" style="background:#243597;color:#fff">▾</span><span data-i18n="f25.natoUav">${i18nT("f25.natoUav", "无人机")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch-nato" style="background:#ffffff">▲</span><span data-i18n="f25.natoMtn">${i18nT("f25.natoMtn", "山地/警察/工兵")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch-nato f25-swatch-motor" style="background:#9aa2ab"><svg viewBox="0 0 16 11" width="14" height="9" aria-hidden="true"><path d="M0 0L16 11M16 0L0 11M8 0V11" stroke="#111" stroke-width="1.5" fill="none"/></svg></span><span data-i18n="f25.natoMotor">${i18nT("f25.natoMotor", "防卫/志愿/BARS")}</span></div>
              <div class="f25-leg-row"><span class="f25-swatch-nato" style="background:#ffcb05">╱</span><span data-i18n="f25.natoRecon">${i18nT("f25.natoRecon", "侦察/特战")}</span></div>
            </div>
            <div class="f25-echelon-note" data-i18n="f25.hintBottom">${i18nT("f25.hintBottom", "WASD 移动 · 右键/Q/E 旋转视角 · 点击单位显示指挥链")}</div>
          </div>
        </div>

        <!-- 推演模式浮动工具条（进入推演后自动显现） -->
        <div class="f25-sandbox-bar hidden" id="f25SandboxBar">
          <span class="f25-accent" aria-hidden="true"></span>
          <div class="f25-sb-inner">
            <span class="f25-sb-badge" id="f25SbBadge">${i18nT("f25.sbBadge", "推演模式")}</span>
            <button type="button" class="f25-sb-tool is-on" data-sb-tool="move"><span class="f25-lbl-full" data-i18n="f25.sbMoveFull">${i18nT("f25.sbMoveFull", "移动算子")}</span><span class="f25-lbl-short" data-i18n="f25.sbMoveShort">${i18nT("f25.sbMoveShort", "移动")}</span></button>
            <button type="button" class="f25-sb-tool" data-sb-tool="arrow_ru"><span class="f25-lbl-full" data-i18n="f25.sbRuArrowFull">${i18nT("f25.sbRuArrowFull", "红箭标绘")}</span><span class="f25-lbl-short" data-i18n="f25.sbRuArrowShort">${i18nT("f25.sbRuArrowShort", "红箭")}</span></button>
            <button type="button" class="f25-sb-tool" data-sb-tool="arrow_ua"><span class="f25-lbl-full" data-i18n="f25.sbUaArrowFull">${i18nT("f25.sbUaArrowFull", "蓝箭标绘")}</span><span class="f25-lbl-short" data-i18n="f25.sbUaArrowShort">${i18nT("f25.sbUaArrowShort", "蓝箭")}</span></button>
            <span class="f25-layer-sep" aria-hidden="true"></span>
            <button type="button" class="f25-sb-btn is-on" id="f25SbTrailsBtn" aria-pressed="true"><span class="f25-layer-dot"></span><span data-i18n="f25.sbTrails">${i18nT("f25.sbTrails", "轨迹")}</span></button>
            <button type="button" class="f25-sb-btn" id="f25SbUndoBtn" data-i18n="f25.sbUndo" data-i18n-title="f25.sbUndoTitle" title="${i18nT("f25.sbUndoTitle", "撤销上一步 (Ctrl+Z)")}" disabled>${i18nT("f25.sbUndo", "撤销")}</button>
            <button type="button" class="f25-sb-btn" id="f25SbResetBtn" data-i18n="f25.sbReset" data-i18n-title="f25.sbResetTitle" title="${i18nT("f25.sbResetTitle", "还原所有算子与标绘")}" disabled>${i18nT("f25.sbReset", "还原")}</button>
            <span class="f25-layer-sep" aria-hidden="true"></span>
            <button type="button" class="f25-sb-btn is-accent" id="f25SbShotBtn" data-i18n="f25.sbShot">${i18nT("f25.sbShot", "截图")}</button>
            <button type="button" class="f25-sb-btn is-exit" id="f25SbExitBtn"><span class="f25-lbl-full" data-i18n="f25.sbExitFull">${i18nT("f25.sbExitFull", "退出并还原")}</span><span class="f25-lbl-short" data-i18n="f25.sbExitShort">${i18nT("f25.sbExitShort", "退出")}</span></button>
          </div>
          <div class="f25-sb-hint" id="f25SbHint">
            <span class="f25-hint-desktop" data-i18n="f25.sbHintDesktop">${i18nT("f25.sbHintDesktop", "左键拖动算子跨格移动/互换（零堆叠） · 单击右键可标灰/隐藏/还原单位或删箭头 · Ctrl+Z 撤销")}</span>
            <span class="f25-hint-mobile" data-i18n="f25.sbHintMobile">${i18nT("f25.sbHintMobile", "单指拖动移兵/画箭 · 点选单位可标灰/隐藏 · 点箭头可删 · 双指缩放旋转")}</span>
          </div>
        </div>

        <!-- 推演模式单算子右键/长按菜单 -->
        <div class="f25-ctx-menu hidden" id="f25CtxMenu" role="menu">
          <div class="f25-ctx-title" id="f25CtxTitle">Unit</div>
          <button type="button" class="f25-ctx-item" id="f25CtxDimBtn">${i18nT("f25.ctxDim", "标灰（撤防 / 损毁）")}</button>
          <button type="button" class="f25-ctx-item" id="f25CtxHideBtn">${i18nT("f25.ctxHide", "临时隐藏")}</button>
          <button type="button" class="f25-ctx-item" id="f25CtxResetBtn" data-i18n="f25.ctxReset">${i18nT("f25.ctxReset", "还原此单位")}</button>
        </div>

        <!-- 推演模式触控箭头快捷删除气泡 -->
        <div class="f25-arrow-pop hidden" id="f25ArrowPop" role="menu">
          <button type="button" class="f25-arrow-del-btn" id="f25ArrowDelBtn" data-i18n="f25.arrowDel">${i18nT("f25.arrowDel", "✕ 删除此进攻箭头")}</button>
        </div>

        <!-- 纯净地图截图导出确认弹窗 -->
        <div class="f25-shot-backdrop hidden" id="f25ShotModal" role="dialog" aria-modal="true" aria-label="Screenshot Export">
          <div class="f25-shot-dialog">
            <div class="f25-shot-head">
              <div class="f25-shot-title-wrap">
                <span class="f25-legend-accent" aria-hidden="true"></span>
                <span class="f25-shot-title" data-i18n="f25.shotTitle">${i18nT("f25.shotTitle", "地图截图导出")}</span>
                <span class="f25-shot-mode-pill hidden" id="f25ShotSandboxPill" data-i18n="f25.shotSandboxPill">${i18nT("f25.shotSandboxPill", "推演示意水印")}</span>
              </div>
              <button type="button" class="f25-uc-close" id="f25ShotCloseBtn" aria-label="Close">×</button>
            </div>

            <div class="f25-shot-preview-wrap">
              <canvas class="f25-shot-preview-canvas" id="f25ShotPreviewCanvas"></canvas>
              <img class="f25-shot-preview-img hidden" id="f25ShotPreviewImg" alt="Screenshot preview" />
            </div>

            <div class="f25-shot-controls">
              <div class="f25-shot-row">
                <span class="f25-shot-lbl" data-i18n="f25.shotAspect">${i18nT("f25.shotAspect", "画幅比例")}</span>
                <div class="f25-shot-seg">
                  <button type="button" class="f25-shot-ratio-btn is-on" data-shot-aspect="viewport" data-i18n="f25.shotViewport">${i18nT("f25.shotViewport", "当前视口")}</button>
                  <button type="button" class="f25-shot-ratio-btn" data-shot-aspect="16:9" data-i18n="f25.shot169">${i18nT("f25.shot169", "16:9 横屏")}</button>
                  <button type="button" class="f25-shot-ratio-btn" data-shot-aspect="4:3" data-i18n="f25.shot43">${i18nT("f25.shot43", "4:3 配图")}</button>
                </div>
              </div>
              <div class="f25-shot-row f25-shot-checks">
                <label class="f25-shot-chk"><input type="checkbox" id="f25ShotIncLegend" checked /> <span data-i18n="f25.shotIncLegend">${i18nT("f25.shotIncLegend", "包含左下角图例与兵牌")}</span></label>
                <label class="f25-shot-chk"><input type="checkbox" id="f25ShotIncCmd" checked /> <span data-i18n="f25.shotIncCmd">${i18nT("f25.shotIncCmd", "包含选中指挥链")}</span></label>
                <label class="f25-shot-chk" id="f25ShotIncTrailsWrap"><input type="checkbox" id="f25ShotIncTrails" checked /> <span data-i18n="f25.shotIncTrails">${i18nT("f25.shotIncTrails", "包含推演轨迹与标绘箭头")}</span></label>
              </div>
              <div class="f25-shot-note f25-shot-mobile-tip" data-i18n="f25.shotMobTip">${i18nT("f25.shotMobTip", "手机端（微信 / iOS Safari）若点击保存无响应，可直接长按上方预览图保存到相册。")}</div>
            </div>

            <div class="f25-shot-actions">
              <button type="button" class="f25-shot-btn" id="f25ShotCancelBtn" data-i18n="f25.shotCancel">${i18nT("f25.shotCancel", "取消")}</button>
              <button type="button" class="f25-shot-btn is-primary" id="f25ShotConfirmBtn" data-i18n="f25.shotConfirm">${i18nT("f25.shotConfirm", "确认保存 PNG")}</button>
            </div>
          </div>
        </div>

        <!-- 右下角：上=单底图选择按钮+推演+截图；中=俄军(上)/乌军(下)对齐两排；下=格网/占领区/全屏（移动端化为底部图层抽屉） -->
        <div class="f25-bottom-right" id="f25LayerDrawer">
          <div class="f25-sheet-head">
            <span class="f25-sheet-title" data-i18n="f25.layerSheetTitle">${i18nT("f25.layerSheetTitle", "图层与底图设置")}</span>
            <button type="button" class="f25-sheet-close" id="f25LayerCloseBtn" aria-label="Close">×</button>
          </div>
          <div class="f25-layer-dock f25-tools-dock" id="f25ToolsDock">
            <span class="f25-accent" aria-hidden="true"></span>
            <div class="f25-dock-inner">
              <div class="f25-bm-picker" id="f25BmPicker">
                <button type="button" class="f25-bm-trigger" id="f25BmTrigger" aria-haspopup="true" aria-expanded="false">
                  <span class="f25-bm-dot" id="f25BmDot"></span>
                  <span id="f25BmCurrentTxt">${i18nT("f25.bmPrefix", "底图 · LULC+DEM", { name: i18nT("f25.bmLulcName", "LULC+DEM") })}</span>
                  <span class="f25-bm-caret">▴</span>
                </button>
                <div class="f25-bm-menu hidden" id="f25BmMenu" role="menu" aria-label="Basemap">
                  <button type="button" class="f25-bm-opt is-on" data-basemap="lulc" role="menuitem">
                    <span class="f25-bm-swatch" style="background:linear-gradient(135deg,#c9be74,#6b9a5b)"></span>
                    <span class="f25-bm-opt-txt"><strong data-i18n="f25.bmLulcName">${i18nT("f25.bmLulcName", "LULC+DEM")}</strong><small data-i18n="f25.bmLulcDesc">${i18nT("f25.bmLulcDesc", "地表覆盖 + 强化地形起伏")}</small></span>
                  </button>
                  <button type="button" class="f25-bm-opt" data-basemap="satellite" role="menuitem">
                    <span class="f25-bm-swatch" style="background:linear-gradient(135deg,#3b4f34,#1f2d22)"></span>
                    <span class="f25-bm-opt-txt"><strong data-i18n="f25.bmSatName">${i18nT("f25.bmSatName", "卫星影像")}</strong><small data-i18n="f25.bmSatDesc">${i18nT("f25.bmSatDesc", "ESRI 高清真实卫星底图")}</small></span>
                  </button>
                  <button type="button" class="f25-bm-opt" data-basemap="esri" role="menuitem">
                    <span class="f25-bm-swatch" style="background:linear-gradient(135deg,#ebe6d8,#c5d4c0)"></span>
                    <span class="f25-bm-opt-txt"><strong data-i18n="f25.bmEsriName">${i18nT("f25.bmEsriName", "ESRI Standard")}</strong><small data-i18n="f25.bmEsriDesc">${i18nT("f25.bmEsriDesc", "离线标准矢量街道地形")}</small></span>
                  </button>
                </div>
              </div>
              <span class="f25-layer-sep" aria-hidden="true"></span>
              <button type="button" class="f25-action-btn" id="f25SandboxBtn" aria-pressed="false" data-i18n-title="f25.btnSandboxTitle" title="${i18nT("f25.btnSandboxTitle", "进入/退出推演编辑模式（可拖拽算子与标绘箭头）")}">${i18nT("f25.btnSandbox", "推演")}</button>
              <button type="button" class="f25-action-btn" id="f25ShotBtn" data-i18n="f25.btnShot" data-i18n-title="f25.btnShotTitle" title="${i18nT("f25.btnShotTitle", "导出纯净地图截图（含左下角图例与右下角水印）")}">${i18nT("f25.btnShot", "截图")}</button>
            </div>
          </div>

          <div class="f25-layer-dock f25-units-dock" id="f25UnitsDock">
            <span class="f25-accent" aria-hidden="true"></span>
            <div class="f25-units-grid">
              <button type="button" class="f25-layer-btn is-on" data-layer="showRuFlat" aria-pressed="true"><span class="f25-layer-dot"></span><span data-i18n="f25.layerRuFlat">${i18nT("f25.layerRuFlat", "俄军兵棋")}</span></button>
              <button type="button" class="f25-layer-btn is-on" data-layer="showRuHq" aria-pressed="true"><span class="f25-layer-dot"></span><span data-i18n="f25.layerRuHq">${i18nT("f25.layerRuHq", "俄军指挥部")}</span></button>
              <button type="button" class="f25-layer-btn is-on" data-layer="showUaFlat" aria-pressed="true"><span class="f25-layer-dot"></span><span data-i18n="f25.layerUaFlat">${i18nT("f25.layerUaFlat", "乌军兵棋")}</span></button>
              <button type="button" class="f25-layer-btn is-on" data-layer="showUaHq" aria-pressed="true"><span class="f25-layer-dot"></span><span data-i18n="f25.layerUaHq">${i18nT("f25.layerUaHq", "乌军指挥部")}</span></button>
            </div>
          </div>

          <div class="f25-layer-dock" id="f25LayerDock">
            <span class="f25-accent" aria-hidden="true"></span>
            <div class="f25-dock-inner">
              <button type="button" class="f25-layer-btn is-on" data-layer="showGrid" aria-pressed="true"><span class="f25-layer-dot"></span><span data-i18n="f25.layerGrid">${i18nT("f25.layerGrid", "格网")}</span></button>
              <button type="button" class="f25-layer-btn is-on" data-layer="showZones" aria-pressed="true"><span class="f25-layer-dot"></span><span data-i18n="f25.layerZones">${i18nT("f25.layerZones", "占领区")}</span></button>
              <span class="f25-layer-sep" aria-hidden="true"></span>
              <button type="button" class="f25-fs-btn" id="f25FsBtn" aria-pressed="false" data-i18n-title="f25.fsTitle" title="${i18nT("f25.fsTitle", "切换全屏 / 小屏 (Esc 退出)")}">
                <svg class="f25-fs-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>
                <span class="f25-fs-txt">${i18nT("f25.fsEnter", "全屏")}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 移动端专属：右侧缩放按钮 + 底部精简工具栏 -->
        <div class="f25-zoom-dock" aria-label="Zoom">
          <button type="button" class="f25-zoom-btn" id="f25ZoomInBtn" aria-label="Zoom in">+</button>
          <button type="button" class="f25-zoom-btn" id="f25ZoomOutBtn" aria-label="Zoom out">−</button>
        </div>

        <div class="f25-mobile-bar" id="f25MobileBar" role="toolbar" aria-label="Mobile toolbar">
          <button type="button" class="f25-mb-btn" id="f25MobLayerBtn" aria-expanded="false" data-i18n="f25.mobLayer">${i18nT("f25.mobLayer", "图层")}</button>
          <button type="button" class="f25-mb-btn" id="f25MobLegendBtn" aria-expanded="false" data-i18n="f25.mobLegend">${i18nT("f25.mobLegend", "图例")}</button>
          <button type="button" class="f25-mb-btn" id="f25MobSandboxBtn" aria-pressed="false">${i18nT("f25.mobSandbox", "推演")}</button>
          <button type="button" class="f25-mb-btn" id="f25MobShotBtn" data-i18n="f25.mobShot">${i18nT("f25.mobShot", "截图")}</button>
          <button type="button" class="f25-mb-btn f25-mb-fs" id="f25MobFsBtn" aria-pressed="false">
            <svg class="f25-fs-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>
            <span class="f25-fs-txt">${i18nT("f25.fsEnter", "全屏")}</span>
          </button>
        </div>
      </div>
    `;
  }

  function setupFullscreen(mountEl, getEngine) {
    const fsBtns = Array.from(mountEl.querySelectorAll("#f25FsBtn, #f25MobFsBtn"));
    if (!fsBtns.length) return null;
    const EXPAND_PATH = '<path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/>';
    const SHRINK_PATH = '<path d="M6 2v4H2M10 6V2h4M10 14v-4h4M6 10v4H2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/>';
    let isFs = false;

    function syncFsLabels() {
      fsBtns.forEach(btn => {
        const fsTxt = btn.querySelector(".f25-fs-txt");
        if (fsTxt) fsTxt.textContent = isFs ? i18nT("f25.fsExit", "退出") : i18nT("f25.fsEnter", "全屏");
      });
    }
    function applyFs(next) {
      isFs = !!next;
      mountEl.classList.toggle("is-fullscreen", isFs);
      document.documentElement.classList.toggle("f25-fs-lock", isFs);
      document.body.classList.toggle("f25-fs-lock", isFs);
      fsBtns.forEach(btn => {
        btn.classList.toggle("is-on", isFs);
        btn.setAttribute("aria-pressed", String(isFs));
        const fsIco = btn.querySelector(".f25-fs-ico");
        if (fsIco) fsIco.innerHTML = isFs ? SHRINK_PATH : EXPAND_PATH;
      });
      syncFsLabels();
      const eng = getEngine();
      if (eng) requestAnimationFrame(() => eng.resize());
    }
    const onClick = () => applyFs(!isFs);
    const onKey = e => {
      if (e.key !== "Escape") return;
      const modal = mountEl.querySelector("#f25ShotModal");
      if (modal && !modal.classList.contains("hidden")) {
        modal.classList.add("hidden");
        return;
      }
      const updP = mountEl.querySelector("#f25UpdPanel");
      if (updP && !updP.classList.contains("hidden")) {
        updP.classList.add("hidden");
        const ub = mountEl.querySelector("#f25UpdBtn");
        if (ub) { ub.classList.remove("is-open"); ub.setAttribute("aria-expanded", "false"); }
        return;
      }
      if (isFs) applyFs(false);
    };
    fsBtns.forEach(btn => btn.addEventListener("click", onClick));
    window.addEventListener("keydown", onKey);
    const cleanup = () => {
      if (isFs) applyFs(false);
      fsBtns.forEach(btn => btn.removeEventListener("click", onClick));
      window.removeEventListener("keydown", onKey);
    };
    cleanup.syncLabels = syncFsLabels;
    return cleanup;
  }

  function resolveAuthDomain() {
    const proto = window.location.protocol;
    const host = (window.location.hostname || "").toLowerCase();
    const canonical = [105,109,110,111,111,98,45,97,114,116,46,103,105,116,104,117,98,46,105,111]
      .map(c => String.fromCharCode(c)).join("");
    if (proto === "file:") return canonical;
    if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]") return canonical;
    if (host === canonical || host.endsWith("." + canonical)) return canonical;
    const err = new Error("Unauthorized host");
    err.code = "AUTH_HOST";
    throw err;
  }

  function fnv1a32Bytes(bytes) {
    let h = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i++) {
      h ^= bytes[i];
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  function fnv1a32Str(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i) & 0xFF;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }

  async function inflateZlib(u8) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error("Browser lacks DecompressionStream");
    }
    const ds = new DecompressionStream("deflate");
    const writer = ds.writable.getWriter();
    writer.write(u8);
    writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new TextDecoder("utf-8").decode(buf);
  }

  async function decodeKmp1(u8, scope) {
    const domain = resolveAuthDomain();
    if (!u8 || u8.length < 12 || u8[0] !== 0x4B || u8[1] !== 0x4D || u8[2] !== 0x50 || u8[3] !== 0x31) {
      throw new Error("Invalid KMP1 pack");
    }
    const saltU32 = (u8[4] | (u8[5] << 8) | (u8[6] << 16) | (u8[7] << 24)) >>> 0;
    const chkMasked = (u8[8] | (u8[9] << 8) | (u8[10] << 16) | (u8[11] << 24)) >>> 0;
    const baseKey = fnv1a32Str(domain + "|KMP1|" + scope);
    let s = (baseKey ^ saltU32 ^ 0x9E3779B9) >>> 0;
    if (s === 0) s = 0xA5A5F0F1;
    const comp = new Uint8Array(u8.length - 12);
    for (let i = 0; i < comp.length; i++) {
      s = (s ^ (s << 13)) >>> 0;
      s = (s ^ (s >>> 17)) >>> 0;
      s = (s ^ (s << 5)) >>> 0;
      const k = (s ^ (s >>> 8) ^ (s >>> 16)) & 0xFF;
      comp[i] = (((u8[12 + i] - (i & 0xFF)) & 0xFF) ^ k) & 0xFF;
    }
    const chkExpected = (fnv1a32Bytes(comp) ^ Math.imul(baseKey, 0x45D9F3B) ^ saltU32) >>> 0;
    if (chkExpected !== chkMasked) throw new Error("KMP1 integrity mismatch");
    const text = await inflateZlib(comp);
    return JSON.parse(text);
  }

  function normalizeDecodedPack(obj) {
    if (!obj || !obj.zones) throw new Error("Invalid frontline pack structure");
    if (Array.isArray(obj.snapshots) && obj.snapshots.length > 0) {
      return {
        zones: obj.zones,
        snapshots: obj.snapshots,
        defaultSnapshotId: obj.defaultSnapshotId || obj.snapshots[0].id
      };
    }
    const u = obj.units || {};
    const iso = u.date || obj.zones.date || "2026-12-26";
    return {
      zones: obj.zones,
      snapshots: [Object.assign({ id: iso, date: iso, hasUaCmd: true, hasRuCmd: true }, u)],
      defaultSnapshotId: iso
    };
  }

  let frontlineScriptPromise = null;
  function loadFrontlineBundleViaScript() {
    const resolveFromGlobal = async () => {
      if (window.__F25_PACK__) {
        const obj = await decodeKmp1(b64ToBytes(window.__F25_PACK__), "frontline");
        return normalizeDecodedPack(obj);
      }
      throw new Error("frontline_data.js loaded without pack");
    };
    if (window.__F25_PACK__) return resolveFromGlobal();
    if (!frontlineScriptPromise) {
      frontlineScriptPromise = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "assets/frontline/frontline_data.js";
        s.onload = () => resolveFromGlobal().then(resolve, reject);
        s.onerror = () => reject(new Error("Failed to load assets/frontline/frontline_data.js"));
        document.head.appendChild(s);
      });
    }
    return frontlineScriptPromise;
  }

  async function loadFrontlineData() {
    resolveAuthDomain();
    if (window.location.protocol === "file:") {
      return loadFrontlineBundleViaScript();
    }
    try {
      const r = await fetch("assets/frontline/pack.bin");
      if (!r.ok) throw new Error("pack HTTP " + r.status);
      const buf = await r.arrayBuffer();
      const obj = await decodeKmp1(new Uint8Array(buf), "frontline");
      return normalizeDecodedPack(obj);
    } catch (err) {
      if (err && err.code === "AUTH_HOST") throw err;
      return loadFrontlineBundleViaScript();
    }
  }

  window.Frontline25DViewer = {
    async mount(mountEl) {
      if (!mountEl) return;
      if (activeEngine && activeMount === mountEl) {
        activeEngine.resize();
        return;
      }
      this.unmount();
      const mySeq = ++mountSeq;
      activeMount = mountEl;
      buildStageDom(mountEl);

      const loader = mountEl.querySelector("#f25Loader");
      const unitCard = mountEl.querySelector("#f25UnitCard");
      const ucName = mountEl.querySelector("#f25UcName");
      const ucBadges = mountEl.querySelector("#f25UcBadges");
      const ucGrid = mountEl.querySelector("#f25UcGrid");
      const ucClose = mountEl.querySelector("#f25UcClose");
      const ucSbActions = mountEl.querySelector("#f25UcSbActions");
      const ucDimBtn = mountEl.querySelector("#f25UcDimBtn");
      const ucHideBtn = mountEl.querySelector("#f25UcHideBtn");
      const ucResetBtn = mountEl.querySelector("#f25UcResetBtn");

      const dateValEl = mountEl.querySelector("#f25DateVal");
      const updPicker = mountEl.querySelector("#f25UpdPicker");
      const updBtn = mountEl.querySelector("#f25UpdBtn");
      const updDot = mountEl.querySelector("#f25UpdDot");
      const updPanel = mountEl.querySelector("#f25UpdPanel");
      const updClose = mountEl.querySelector("#f25UpdClose");
      const updList = mountEl.querySelector("#f25UpdList");

      const compassSvg = mountEl.querySelector("#f25CompassSvg");
      const yawDegEl = mountEl.querySelector("#f25YawDeg");
      const yawLeftBtn = mountEl.querySelector("#f25YawLeft");
      const yawRightBtn = mountEl.querySelector("#f25YawRight");
      const yawResetBtn = mountEl.querySelector("#f25YawReset");

      const searchDock = mountEl.querySelector("#f25SearchDock");
      const searchInput = mountEl.querySelector("#f25SearchInput");
      const searchClear = mountEl.querySelector("#f25SearchClear");
      const searchClose = mountEl.querySelector("#f25SearchClose");
      const searchDrop = mountEl.querySelector("#f25SearchDrop");
      const mobSearchBtn = mountEl.querySelector("#f25MobSearchBtn");
      let searchFaction = "ua";

      const legendDrawer = mountEl.querySelector("#f25LegendDrawer");
      const layerDrawer = mountEl.querySelector("#f25LayerDrawer");
      const legendCloseBtn = mountEl.querySelector("#f25LegendCloseBtn");
      const layerCloseBtn = mountEl.querySelector("#f25LayerCloseBtn");
      const mobLayerBtn = mountEl.querySelector("#f25MobLayerBtn");
      const mobLegendBtn = mountEl.querySelector("#f25MobLegendBtn");
      const mobSandboxBtn = mountEl.querySelector("#f25MobSandboxBtn");
      const mobShotBtn = mountEl.querySelector("#f25MobShotBtn");
      const zoomInBtn = mountEl.querySelector("#f25ZoomInBtn");
      const zoomOutBtn = mountEl.querySelector("#f25ZoomOutBtn");

      const bmPicker = mountEl.querySelector("#f25BmPicker");
      const bmTrigger = mountEl.querySelector("#f25BmTrigger");
      const bmMenu = mountEl.querySelector("#f25BmMenu");
      const bmCurrentTxt = mountEl.querySelector("#f25BmCurrentTxt");
      const sandboxBtn = mountEl.querySelector("#f25SandboxBtn");
      const shotBtn = mountEl.querySelector("#f25ShotBtn");

      const sbBar = mountEl.querySelector("#f25SandboxBar");
      const sbBadge = mountEl.querySelector("#f25SbBadge");
      const sbTrailsBtn = mountEl.querySelector("#f25SbTrailsBtn");
      const sbUndoBtn = mountEl.querySelector("#f25SbUndoBtn");
      const sbResetBtn = mountEl.querySelector("#f25SbResetBtn");
      const sbShotBtn = mountEl.querySelector("#f25SbShotBtn");
      const sbExitBtn = mountEl.querySelector("#f25SbExitBtn");
      const stageEl = mountEl.querySelector("#f25Stage");

      const ctxMenu = mountEl.querySelector("#f25CtxMenu");
      const ctxTitle = mountEl.querySelector("#f25CtxTitle");
      const ctxDimBtn = mountEl.querySelector("#f25CtxDimBtn");
      const ctxHideBtn = mountEl.querySelector("#f25CtxHideBtn");
      const ctxResetBtn = mountEl.querySelector("#f25CtxResetBtn");
      let ctxTargetUid = null;

      const arrowPop = mountEl.querySelector("#f25ArrowPop");
      const arrowDelBtn = mountEl.querySelector("#f25ArrowDelBtn");
      let arrowTargetId = null;

      const shotModal = mountEl.querySelector("#f25ShotModal");
      const shotPreviewCanvas = mountEl.querySelector("#f25ShotPreviewCanvas");
      const shotPreviewImg = mountEl.querySelector("#f25ShotPreviewImg");
      const shotSandboxPill = mountEl.querySelector("#f25ShotSandboxPill");
      const shotIncLegend = mountEl.querySelector("#f25ShotIncLegend");
      const shotIncCmd = mountEl.querySelector("#f25ShotIncCmd");
      const shotIncTrails = mountEl.querySelector("#f25ShotIncTrails");
      const shotIncTrailsWrap = mountEl.querySelector("#f25ShotIncTrailsWrap");
      const shotCloseBtn = mountEl.querySelector("#f25ShotCloseBtn");
      const shotCancelBtn = mountEl.querySelector("#f25ShotCancelBtn");
      const shotConfirmBtn = mountEl.querySelector("#f25ShotConfirmBtn");
      let shotAspect = "viewport";
      let focusedUnitUid = null;

      function getBmTriggerLabel(bm) {
        const nameKey = bm === "satellite" ? "f25.bmSatName" : (bm === "esri" ? "f25.bmEsriName" : "f25.bmLulcName");
        const fallback = bm === "satellite" ? "卫星影像" : (bm === "esri" ? "ESRI Standard" : "LULC+DEM");
        return i18nT("f25.bmPrefix", `底图 · ${fallback}`, { name: i18nT(nameKey, fallback) });
      }
      let lastSandboxInfo = null;

      function closeMobileDrawers() {
        if (legendDrawer) legendDrawer.classList.remove("is-mobile-open");
        if (layerDrawer) layerDrawer.classList.remove("is-mobile-open");
        if (mobLegendBtn) {
          mobLegendBtn.classList.remove("is-on");
          mobLegendBtn.setAttribute("aria-expanded", "false");
        }
        if (mobLayerBtn) {
          mobLayerBtn.classList.remove("is-on");
          mobLayerBtn.setAttribute("aria-expanded", "false");
        }
      }

      function closeMobileSearch() {
        if (stageEl) stageEl.classList.remove("is-search-open");
        if (mobSearchBtn) mobSearchBtn.setAttribute("aria-expanded", "false");
        if (searchDrop) searchDrop.classList.add("hidden");
      }

      function closeTransientMenus() {
        if (bmMenu) {
          bmMenu.classList.add("hidden");
          if (bmTrigger) bmTrigger.setAttribute("aria-expanded", "false");
        }
        if (updPanel) {
          updPanel.classList.add("hidden");
          if (updBtn) {
            updBtn.classList.remove("is-open");
            updBtn.setAttribute("aria-expanded", "false");
          }
        }
        if (ctxMenu) ctxMenu.classList.add("hidden");
        if (arrowPop) arrowPop.classList.add("hidden");
        if (searchDrop) searchDrop.classList.add("hidden");
        closeMobileDrawers();
        ctxTargetUid = null;
        arrowTargetId = null;
      }

      try {
        const packData = await loadFrontlineData();
        // 严格防并发竞态：若在异步加载期间被再次 mount 或 unmount，立即中止防止双引擎重叠闪屏！
        if (mySeq !== mountSeq || activeMount !== mountEl) return;

        const zonesData = packData.zones;
        const snapshots = packData.snapshots;
        const defaultSnapshotId = packData.defaultSnapshotId;
        loader.classList.add("hidden");
        const initSnapMeta = snapshots.find(s => s.id === defaultSnapshotId) || snapshots[0];
        if (dateValEl) dateValEl.textContent = formatEnDate((initSnapMeta && initSnapMeta.date) || zonesData.date);

        const canvas = mountEl.querySelector("#f25Canvas");

        function syncUnitCardSandboxBar(u) {
          if (!ucSbActions) return;
          const inSb = !!(activeEngine && activeEngine.isSandboxMode() && u);
          ucSbActions.classList.toggle("hidden", !inSb);
          if (!inSb) return;
          if (ucDimBtn) {
            ucDimBtn.textContent = u.dimmedStatus ? i18nT("f25.ucUndim", "取消标灰") : i18nT("f25.ucDim", "标灰");
            ucDimBtn.classList.toggle("is-on", !!u.dimmedStatus);
          }
          if (ucHideBtn) {
            ucHideBtn.textContent = u.hiddenStatus ? i18nT("f25.ucShow", "恢复显示") : i18nT("f25.ucHide", "隐藏");
            ucHideBtn.classList.toggle("is-on", !!u.hiddenStatus);
          }
        }

        function renderUnitCard(u) {
          focusedUnitUid = u ? u.uid : null;
          if (!u) {
            unitCard.classList.add("hidden");
            if (ucSbActions) ucSbActions.classList.add("hidden");
            return;
          }
          closeMobileDrawers();
          const isRu = u.faction === "ru";
          unitCard.classList.toggle("is-ru", isRu);
          unitCard.classList.toggle("is-ua", !isRu);

          ucName.textContent = u.name || u.num;
          const bCls = isRu ? "f25-uc-badge is-ru" : "f25-uc-badge";
          ucBadges.innerHTML = `<span class="${bCls}">${getBranchLabel(u.branch)}</span>`;

          const parentU = activeEngine ? activeEngine.getParent(u.uid) : null;
          const kids = activeEngine ? activeEngine.getChildren(u.uid) : [];

          const rows = [
            [i18nT("f25.ucNum", "算子番号"), u.num || "—"],
            [isRu ? i18nT("f25.ucCorpsRu", "所属师/军") : i18nT("f25.ucCorpsUa", "所属军团"), u.corps || "—"],
            [isRu ? i18nT("f25.ucArmyRu", "集团军/集群") : i18nT("f25.ucArmyUa", "上级集群"), u.army || "—"],
            [i18nT("f25.ucParent", "直属上级"), parentU ? `${parentU.name} (${getEchelonMark(parentU.level)})` : i18nT("f25.ucParentNone", "地图外/独立部队")]
          ];
          if (kids.length > 0) {
            const kidNames = kids.slice(0, 7).map(k => k.num).join(" · ") + (kids.length > 7 ? i18nT("f25.ucKidsMore", ` 等 ${kids.length} 部`, { n: kids.length }) : "");
            rows.push([i18nT("f25.ucKids", "下辖单位"), kidNames]);
          }
          ucGrid.innerHTML = rows.map(([k, v]) => `<div class="f25-uc-k">${k}</div><div class="f25-uc-v">${v}</div>`).join("");
          syncUnitCardSandboxBar(u);
          unitCard.classList.remove("hidden");
        }

        function setSectorActiveBtn(secId) {
          mountEl.querySelectorAll(".f25-sector-btn").forEach(b => {
            b.classList.toggle("is-active", b.dataset.sectorId === secId);
          });
        }

        function onYawChange(yawRad) {
          const deg = Math.round(((yawRad * 180 / Math.PI) % 360 + 360) % 360);
          if (yawDegEl) yawDegEl.textContent = `${deg}°`;
          if (compassSvg) compassSvg.style.transform = `rotate(${(-yawRad * 180 / Math.PI).toFixed(1)}deg)`;
        }

        function onSandboxChange(info) {
          lastSandboxInfo = info;
          const on = info.sandboxMode;
          if (sandboxBtn) {
            sandboxBtn.classList.toggle("is-on", on);
            sandboxBtn.setAttribute("aria-pressed", String(on));
            sandboxBtn.textContent = on ? i18nT("f25.btnSandboxOn", "推演中") : i18nT("f25.btnSandbox", "推演");
          }
          if (mobSandboxBtn) {
            mobSandboxBtn.classList.toggle("is-on", on);
            mobSandboxBtn.setAttribute("aria-pressed", String(on));
            mobSandboxBtn.textContent = on ? i18nT("f25.mobSandboxOn", "推演中") : i18nT("f25.mobSandbox", "推演");
          }
          if (sbBar) sbBar.classList.toggle("hidden", !on);
          if (stageEl) stageEl.classList.toggle("is-sandbox", on);
          mountEl.querySelectorAll(".f25-sb-tool").forEach(b => {
            b.classList.toggle("is-on", b.dataset.sbTool === info.sandboxTool);
          });
          if (sbTrailsBtn) {
            sbTrailsBtn.classList.toggle("is-on", info.showTrails);
            sbTrailsBtn.setAttribute("aria-pressed", String(info.showTrails));
          }
          const st = info.stats;
          if (sbUndoBtn) sbUndoBtn.disabled = st.undoLen === 0;
          if (sbResetBtn) sbResetBtn.disabled = !st.hasEdits;
          if (sbBadge) {
            const cnt = st.moved + st.styled + st.arrows;
            sbBadge.textContent = cnt > 0 ? i18nT("f25.sbBadgeCnt", `推演模式 · 已改动 ${cnt}`, { n: cnt }) : i18nT("f25.sbBadge", "推演模式");
          }
          if (activeEngine) {
            syncUnitCardSandboxBar(activeEngine.getSelectedUnit());
          }
        }

        function openArrowContext(arrowId, mx, my) {
          closeTransientMenus();
          if (!arrowPop) return;
          arrowTargetId = arrowId;
          const stW = mountEl.clientWidth || 1200;
          const stH = mountEl.clientHeight || 700;
          arrowPop.style.left = `${Math.max(10, Math.min(stW - 160, mx - 60))}px`;
          arrowPop.style.top = `${Math.max(54, Math.min(stH - 90, my - 42))}px`;
          arrowPop.classList.remove("hidden");
        }

        function openUnitContextMenu(u, mx, my) {
          closeTransientMenus();
          ctxTargetUid = u.uid;
          ctxTitle.textContent = u.name || u.num;
          ctxDimBtn.textContent = u.dimmedStatus ? i18nT("f25.ctxUndim", "取消标灰") : i18nT("f25.ctxDim", "标灰（撤防 / 损毁）");
          ctxHideBtn.textContent = u.hiddenStatus ? i18nT("f25.ctxShow", "恢复显示") : i18nT("f25.ctxHide", "临时隐藏");
          const stW = mountEl.clientWidth || 1200;
          const stH = mountEl.clientHeight || 700;
          ctxMenu.style.left = `${Math.max(10, Math.min(stW - 190, mx + 8))}px`;
          ctxMenu.style.top = `${Math.max(10, Math.min(stH - 150, my + 8))}px`;
          ctxMenu.classList.remove("hidden");
        }

        function getShotOptions(forceLocal = false) {
          return {
            aspect: shotAspect,
            includeLegend: shotIncLegend ? shotIncLegend.checked : true,
            includeCmdChain: shotIncCmd ? shotIncCmd.checked : true,
            includeTrails: shotIncTrails ? shotIncTrails.checked : true,
            forceLocalBasemap: forceLocal
          };
        }

        function refreshShotPreview() {
          if (!activeEngine || !shotPreviewCanvas) return;
          const isEdited = activeEngine.hasSandboxEdits();
          if (shotSandboxPill) shotSandboxPill.classList.toggle("hidden", !isEdited);
          if (shotIncTrailsWrap) shotIncTrailsWrap.classList.toggle("hidden", !isEdited);
          const isMob = (window.innerWidth <= 860);
          const optsNow = Object.assign(getShotOptions(false), { dpr: isMob ? 1.5 : 1.0 });
          activeEngine.renderExportToCanvas(shotPreviewCanvas, optsNow);
          if (shotPreviewImg) {
            try {
              const dataUrl = shotPreviewCanvas.toDataURL("image/png");
              shotPreviewImg.src = dataUrl;
              shotPreviewImg.classList.remove("hidden");
              shotPreviewCanvas.classList.add("hidden");
            } catch (_) {
              try {
                activeEngine.renderExportToCanvas(shotPreviewCanvas, Object.assign(getShotOptions(true), { dpr: isMob ? 1.5 : 1.0 }));
                shotPreviewImg.src = shotPreviewCanvas.toDataURL("image/png");
                shotPreviewImg.classList.remove("hidden");
                shotPreviewCanvas.classList.add("hidden");
              } catch (_e2) {
                shotPreviewImg.classList.add("hidden");
                shotPreviewCanvas.classList.remove("hidden");
              }
            }
          }
        }

        function openShotModal() {
          closeTransientMenus();
          closeMobileSearch();
          if (!activeEngine) return;
          if (shotIncCmd) shotIncCmd.checked = activeEngine.hasSelectedUnit();
          if (shotIncTrails) shotIncTrails.checked = activeEngine.hasSandboxEdits();
          shotModal.classList.remove("hidden");
          refreshShotPreview();
        }

        function exportShotPng() {
          if (!activeEngine) return;
          const outCanvas = document.createElement("canvas");
          const isEdited = activeEngine.hasSandboxEdits();
          const dateStr = activeEngine.getDateIso();
          const filename = isEdited ? `frontline-25d-sandbox-${dateStr}.png` : `frontline-25d-${dateStr}.png`;
          const exportDpr = (window.innerWidth <= 860) ? 1.5 : 2.0;

          const trySave = (forceLocal) => {
            activeEngine.renderExportToCanvas(outCanvas, Object.assign(getShotOptions(forceLocal), { dpr: exportDpr }));
            return new Promise((resolve, reject) => {
              try {
                outCanvas.toBlob(blob => {
                  if (!blob) { reject(new Error("empty blob")); return; }
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = filename;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  setTimeout(() => URL.revokeObjectURL(url), 1500);
                  resolve();
                }, "image/png");
              } catch (err) {
                reject(err);
              }
            });
          };

          trySave(false).then(() => {
            shotModal.classList.add("hidden");
          }).catch(() => {
            trySave(true).then(() => {
              shotModal.classList.add("hidden");
            }).catch(() => {
              // file:// 本地直开受浏览器安全策略拦截，保持预览窗不报错
            });
          });
        }

        function selectSearchResult(uid) {
          if (!activeEngine) return;
          const res = activeEngine.focusUnitByUid(uid);
          if (res && res.enabledLayer) {
            const layerBtn = mountEl.querySelector(`.f25-layer-btn[data-layer="${res.enabledLayer}"]`);
            if (layerBtn) {
              layerBtn.classList.add("is-on");
              layerBtn.setAttribute("aria-pressed", "true");
            }
          }
          if (searchDrop) searchDrop.classList.add("hidden");
          closeMobileSearch();
        }

        function renderSearchDropdown() {
          if (!activeEngine || !searchInput || !searchDrop) return;
          const q = searchInput.value.trim();
          if (searchClear) searchClear.classList.toggle("hidden", !q);
          if (!q) {
            searchDrop.classList.add("hidden");
            searchDrop.innerHTML = "";
            return;
          }
          const matches = activeEngine.searchUnits(searchFaction, q);
          if (!matches.length) {
            const facLbl = searchFaction === "ru" ? i18nT("f25.searchRu", "俄军") : i18nT("f25.searchUa", "乌军");
            searchDrop.innerHTML = `<div class="f25-sr-empty">${i18nT("f25.searchEmpty", `未在${facLbl}中找到匹配番号`, { faction: facLbl })}</div>`;
            searchDrop.classList.remove("hidden");
            return;
          }
          searchDrop.innerHTML = matches.map(m => `
            <button type="button" class="f25-sr-item" data-uid="${m.uid}" role="option">
              <span class="f25-sr-num is-${m.faction}">${m.num}</span>
              <span class="f25-sr-meta">
                <strong>${m.name}</strong>
                <small>${m.ech} · ${m.branchZh}</small>
              </span>
            </button>
          `).join("");
          searchDrop.querySelectorAll(".f25-sr-item").forEach(btn => {
            btn.addEventListener("click", e => {
              e.stopPropagation();
              selectSearchResult(btn.dataset.uid);
            });
          });
          searchDrop.classList.remove("hidden");
        }

        function getLocalTodayIso() {
          const d = new Date();
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");
          return `${y}-${m}-${day}`;
        }

        function formatUpdItemDate(iso) {
          if (isEnLang()) return formatEnDate(iso);
          const m = String(iso || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
          return m ? `${m[1]}年${Number(m[2])}月${Number(m[3])}日` : String(iso || "—");
        }

        function syncSnapshotUi(activeSnap) {
          if (!activeEngine) return;
          const cur = activeSnap || activeEngine.getActiveSnapshot();
          const snaps = activeEngine.getSnapshots();
          const todayIso = getLocalTodayIso();
          const hasTodayUpd = snaps.some(sn => sn.date === todayIso);

          if (dateValEl) dateValEl.textContent = formatEnDate(cur.date);
          if (updDot) updDot.classList.toggle("hidden", !hasTodayUpd);

          if (updList) {
            updList.innerHTML = snaps.map(sn => {
              const isOn = sn.id === cur.id;
              const isToday = sn.date === todayIso;
              return `<button type="button" class="f25-upd-item${isOn ? " is-on" : ""}" data-snap-id="${sn.id}" role="menuitemradio" aria-checked="${isOn}"><span class="f25-upd-item-date">${formatUpdItemDate(sn.date)}</span>${isToday ? '<span class="f25-upd-item-dot" aria-hidden="true"></span>' : ""}</button>`;
            }).join("");
            updList.querySelectorAll(".f25-upd-item").forEach(btn => {
              btn.addEventListener("click", e => {
                e.stopPropagation();
                const sid = btn.dataset.snapId;
                closeTransientMenus();
                if (activeEngine) activeEngine.setSnapshot(sid);
              });
            });
          }
          if (searchDrop && !searchDrop.classList.contains("hidden")) renderSearchDropdown();
          if (shotModal && !shotModal.classList.contains("hidden")) refreshShotPreview();
        }

        activeEngine = createEngine(canvas, {
          zonesData,
          snapshots,
          defaultSnapshotId,
          onUnitFocus: renderUnitCard,
          onSectorActive: setSectorActiveBtn,
          onYawChange,
          onSandboxChange,
          onSnapshotChange: syncSnapshotUi,
          onUnitContextMenu: openUnitContextMenu,
          onArrowContext: openArrowContext,
          onDismissMenus: closeTransientMenus,
          isModalOpen: () => !!(shotModal && !shotModal.classList.contains("hidden"))
        });

        syncSnapshotUi(activeEngine.getActiveSnapshot());

        if (updBtn && updPanel) {
          updBtn.addEventListener("click", e => {
            e.stopPropagation();
            const willOpen = updPanel.classList.contains("hidden");
            closeTransientMenus();
            if (willOpen) {
              updPanel.classList.remove("hidden");
              updBtn.classList.add("is-open");
              updBtn.setAttribute("aria-expanded", "true");
            }
          });
        }
        if (updClose) {
          updClose.addEventListener("click", e => {
            e.stopPropagation();
            closeTransientMenus();
          });
        }

        // 移动端搜索展开/收起
        if (mobSearchBtn) {
          mobSearchBtn.addEventListener("click", e => {
            e.stopPropagation();
            closeTransientMenus();
            if (stageEl) {
              const willOpen = !stageEl.classList.contains("is-search-open");
              stageEl.classList.toggle("is-search-open", willOpen);
              mobSearchBtn.setAttribute("aria-expanded", String(willOpen));
              if (willOpen && searchInput) setTimeout(() => searchInput.focus(), 60);
            }
          });
        }
        if (searchClose) {
          searchClose.addEventListener("click", e => {
            e.stopPropagation();
            closeMobileSearch();
            if (searchInput) searchInput.blur();
          });
        }

        // 移动端底部工具栏（图层抽屉 / 图例抽屉 / 简化推演 / 截图）与右侧缩放按钮
        if (mobLayerBtn && layerDrawer) {
          mobLayerBtn.addEventListener("click", e => {
            e.stopPropagation();
            const willOpen = !layerDrawer.classList.contains("is-mobile-open");
            closeTransientMenus();
            closeMobileSearch();
            if (willOpen) {
              layerDrawer.classList.add("is-mobile-open");
              mobLayerBtn.classList.add("is-on");
              mobLayerBtn.setAttribute("aria-expanded", "true");
            }
          });
        }
        if (mobLegendBtn && legendDrawer) {
          mobLegendBtn.addEventListener("click", e => {
            e.stopPropagation();
            const willOpen = !legendDrawer.classList.contains("is-mobile-open");
            closeTransientMenus();
            closeMobileSearch();
            if (willOpen) {
              legendDrawer.classList.add("is-mobile-open");
              mobLegendBtn.classList.add("is-on");
              mobLegendBtn.setAttribute("aria-expanded", "true");
            }
          });
        }
        if (layerCloseBtn) layerCloseBtn.addEventListener("click", closeMobileDrawers);
        if (legendCloseBtn) legendCloseBtn.addEventListener("click", closeMobileDrawers);
        if (mobSandboxBtn) {
          mobSandboxBtn.addEventListener("click", () => {
            closeTransientMenus();
            closeMobileSearch();
            if (activeEngine) activeEngine.setSandboxMode(!mobSandboxBtn.classList.contains("is-on"));
          });
        }
        if (mobShotBtn) mobShotBtn.addEventListener("click", openShotModal);
        if (zoomInBtn) zoomInBtn.addEventListener("click", () => { if (activeEngine) activeEngine.zoomBy(1.26); });
        if (zoomOutBtn) zoomOutBtn.addEventListener("click", () => { if (activeEngine) activeEngine.zoomBy(0.79); });

        // 单位情报卡内嵌的推演快捷操作按钮（移动端免右键操作）
        if (ucDimBtn) {
          ucDimBtn.addEventListener("click", () => {
            if (focusedUnitUid && activeEngine) activeEngine.toggleUnitDimmed(focusedUnitUid);
          });
        }
        if (ucHideBtn) {
          ucHideBtn.addEventListener("click", () => {
            if (focusedUnitUid && activeEngine) activeEngine.toggleUnitHidden(focusedUnitUid);
          });
        }
        if (ucResetBtn) {
          ucResetBtn.addEventListener("click", () => {
            if (focusedUnitUid && activeEngine) activeEngine.resetSingleUnit(focusedUnitUid);
          });
        }
        if (arrowDelBtn) {
          arrowDelBtn.addEventListener("click", () => {
            const aid = arrowTargetId;
            closeTransientMenus();
            if (aid !== null && activeEngine) activeEngine.deleteArrowById(aid);
          });
        }

        // 部队番号搜索事件绑定（区分俄军/乌军）
        mountEl.querySelectorAll(".f25-sf-btn").forEach(btn => {
          btn.addEventListener("click", e => {
            e.stopPropagation();
            searchFaction = btn.dataset.sf === "ru" ? "ru" : "ua";
            mountEl.querySelectorAll(".f25-sf-btn").forEach(b => {
              const on = b.dataset.sf === searchFaction;
              b.classList.toggle("is-on", on);
              b.setAttribute("aria-pressed", String(on));
            });
            searchInput.placeholder = searchFaction === "ru" ? i18nT("f25.searchPhRu", "搜俄军番号") : i18nT("f25.searchPhUa", "搜乌军番号");
            renderSearchDropdown();
          });
        });
        searchInput.addEventListener("input", renderSearchDropdown);
        searchInput.addEventListener("focus", () => { if (searchInput.value.trim()) renderSearchDropdown(); });
        searchInput.addEventListener("keydown", e => {
          if (e.key === "Enter") {
            const first = searchDrop.querySelector(".f25-sr-item");
            if (first) {
              e.preventDefault();
              selectSearchResult(first.dataset.uid);
            }
          } else if (e.key === "Escape") {
            searchDrop.classList.add("hidden");
            searchInput.blur();
          }
        });
        searchClear.addEventListener("click", e => {
          e.stopPropagation();
          searchInput.value = "";
          renderSearchDropdown();
          searchInput.focus();
        });

        ucClose.addEventListener("click", () => {
          unitCard.classList.add("hidden");
          if (activeEngine) activeEngine.clearSelection();
        });

        yawLeftBtn.addEventListener("click", () => { if (activeEngine) activeEngine.rotateBy(-Math.PI / 12); });
        yawRightBtn.addEventListener("click", () => { if (activeEngine) activeEngine.rotateBy(Math.PI / 12); });
        yawResetBtn.addEventListener("click", () => { if (activeEngine) activeEngine.resetYaw(); });

        mountEl.querySelectorAll(".f25-sector-btn").forEach(btn => {
          btn.addEventListener("click", () => {
            if (activeEngine) activeEngine.flyToSector(btn.dataset.sectorId);
          });
        });

        // 单个底图按钮 + 3 样式下拉菜单
        bmTrigger.addEventListener("click", e => {
          e.stopPropagation();
          const willOpen = bmMenu.classList.contains("hidden");
          closeTransientMenus();
          bmMenu.classList.toggle("hidden", !willOpen);
          bmTrigger.setAttribute("aria-expanded", String(willOpen));
        });
        mountEl.querySelectorAll(".f25-bm-opt").forEach(btn => {
          btn.addEventListener("click", e => {
            e.stopPropagation();
            const bm = btn.dataset.basemap;
            mountEl.querySelectorAll(".f25-bm-opt").forEach(b => b.classList.toggle("is-on", b.dataset.basemap === bm));
            if (bmCurrentTxt) bmCurrentTxt.textContent = getBmTriggerLabel(bm);
            closeTransientMenus();
            if (activeEngine) activeEngine.setBasemap(bm);
          });
        });

        // 推演模式与工具栏控制
        sandboxBtn.addEventListener("click", () => {
          closeTransientMenus();
          if (activeEngine) activeEngine.setSandboxMode(!sandboxBtn.classList.contains("is-on"));
        });
        mountEl.querySelectorAll(".f25-sb-tool").forEach(btn => {
          btn.addEventListener("click", () => {
            closeTransientMenus();
            if (activeEngine) activeEngine.setSandboxTool(btn.dataset.sbTool);
          });
        });
        sbTrailsBtn.addEventListener("click", () => {
          if (activeEngine) activeEngine.setShowTrails(!sbTrailsBtn.classList.contains("is-on"));
        });
        sbUndoBtn.addEventListener("click", () => { if (activeEngine) activeEngine.undo(); });
        sbResetBtn.addEventListener("click", () => { if (activeEngine) activeEngine.resetSandbox(); });
        sbShotBtn.addEventListener("click", openShotModal);
        sbExitBtn.addEventListener("click", () => {
          closeTransientMenus();
          if (activeEngine) activeEngine.setSandboxMode(false);
        });

        // 单算子右键菜单动作
        ctxDimBtn.addEventListener("click", () => {
          const uid = ctxTargetUid;
          closeTransientMenus();
          if (uid && activeEngine) activeEngine.toggleUnitDimmed(uid);
        });
        ctxHideBtn.addEventListener("click", () => {
          const uid = ctxTargetUid;
          closeTransientMenus();
          if (uid && activeEngine) activeEngine.toggleUnitHidden(uid);
        });
        ctxResetBtn.addEventListener("click", () => {
          const uid = ctxTargetUid;
          closeTransientMenus();
          if (uid && activeEngine) activeEngine.resetSingleUnit(uid);
        });

        // 截图导出弹窗绑定
        shotBtn.addEventListener("click", openShotModal);
        shotCloseBtn.addEventListener("click", () => shotModal.classList.add("hidden"));
        shotCancelBtn.addEventListener("click", () => shotModal.classList.add("hidden"));
        shotModal.addEventListener("click", e => { if (e.target === shotModal) shotModal.classList.add("hidden"); });
        shotConfirmBtn.addEventListener("click", exportShotPng);
        mountEl.querySelectorAll(".f25-shot-ratio-btn").forEach(btn => {
          btn.addEventListener("click", () => {
            shotAspect = btn.dataset.shotAspect;
            mountEl.querySelectorAll(".f25-shot-ratio-btn").forEach(b => b.classList.toggle("is-on", b === btn));
            refreshShotPreview();
          });
        });
        [shotIncLegend, shotIncCmd, shotIncTrails].forEach(el => {
          if (el) el.addEventListener("change", refreshShotPreview);
        });

        const onStageDocClick = e => {
          const inUpd = updPicker && updPicker.contains(e.target);
          const inPicker = bmPicker && bmPicker.contains(e.target);
          const inCtx = ctxMenu && ctxMenu.contains(e.target);
          const inArrow = arrowPop && arrowPop.contains(e.target);
          const inSearch = searchDock && searchDock.contains(e.target);
          const inMobSearch = mobSearchBtn && mobSearchBtn.contains(e.target);
          const inLayer = layerDrawer && layerDrawer.contains(e.target);
          const inLegend = legendDrawer && legendDrawer.contains(e.target);
          const inMobBar = mountEl.querySelector("#f25MobileBar") && mountEl.querySelector("#f25MobileBar").contains(e.target);
          if (!inUpd && !inPicker && !inCtx && !inArrow && !inSearch && !inMobSearch && !inLayer && !inLegend && !inMobBar) {
            closeTransientMenus();
          }
        };
        document.addEventListener("click", onStageDocClick);

        mountEl.querySelectorAll(".f25-layer-btn").forEach(btn => {
          btn.addEventListener("click", () => {
            const next = !btn.classList.contains("is-on");
            btn.classList.toggle("is-on", next);
            btn.setAttribute("aria-pressed", String(next));
            if (activeEngine) activeEngine.setLayer(btn.dataset.layer, next);
          });
        });

        const baseFsCleanup = setupFullscreen(mountEl, () => activeEngine);
        activeFsCleanup = () => {
          document.removeEventListener("click", onStageDocClick);
          if (baseFsCleanup) baseFsCleanup();
        };

        if (window.SiteI18n && window.SiteI18n.onChange) {
          activeLangUnsub = window.SiteI18n.onChange(() => {
            if (activeMount !== mountEl) return;
            window.SiteI18n.applyDom(mountEl);
            mountEl.querySelectorAll(".f25-sector-btn").forEach(btn => {
              const sec = FRONT_SECTORS.find(s => s.id === btn.dataset.sectorId);
              if (sec) btn.textContent = getSectorLabel(sec.id, sec.name);
            });
            if (searchInput) {
              searchInput.placeholder = searchFaction === "ru" ? i18nT("f25.searchPhRu", "搜俄军番号") : i18nT("f25.searchPhUa", "搜乌军番号");
            }
            if (searchDrop && !searchDrop.classList.contains("hidden")) renderSearchDropdown();
            if (bmCurrentTxt && activeEngine) bmCurrentTxt.textContent = getBmTriggerLabel(activeEngine.getBasemap());
            if (lastSandboxInfo) onSandboxChange(lastSandboxInfo);
            if (baseFsCleanup && baseFsCleanup.syncLabels) baseFsCleanup.syncLabels();
            if (activeEngine) {
              syncSnapshotUi(activeEngine.getActiveSnapshot());
              const sel = activeEngine.getSelectedUnit();
              if (sel) renderUnitCard(sel);
              activeEngine.resize();
            }
            if (shotModal && !shotModal.classList.contains("hidden")) refreshShotPreview();
          });
        }
      } catch (err) {
        if (mySeq !== mountSeq) return;
        loader.textContent = (err && err.code === "AUTH_HOST") ? i18nT("f25.errAuth", "当前域名未授权访问地图数据") : i18nT("f25.errLoad", "前线 2.5D 沙盘加载失败");
        console.error("[Frontline25DViewer]", err);
      }
    },
    unmount() {
      ++mountSeq;
      activeMount = null;
      if (activeLangUnsub) { activeLangUnsub(); activeLangUnsub = null; }
      if (activeFsCleanup) { activeFsCleanup(); activeFsCleanup = null; }
      if (activeEngine) { activeEngine.destroy(); activeEngine = null; }
    }
  };
})();
