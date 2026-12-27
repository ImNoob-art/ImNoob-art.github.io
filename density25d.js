// =========================================================================
// 2.5D 晨光地质剖面兵力密度沙盘模块（严格按需加载、离开即销毁释放内存）
// =========================================================================
(function () {

  const CITIES = [["基辅",30.52,50.45,"ua",1,"capital"],["哈尔科夫",36.23,49.99,"ua",1,"major"],["第聂伯罗",35.04,48.46,"ua",1,"major"],["扎波罗热",35.14,47.84,"ua",1,"major"],["敖德萨",30.73,46.48,"ua",1,"major"],["利沃夫",24.03,49.84,"ua",1,"major"],["赫尔松",32.62,46.64,"ua",1,"oblast"],["苏梅",34.8,50.91,"ua",1,"oblast"],["文尼察",28.47,49.23,"ua",1,"oblast"],["切尔诺夫策",25.93,48.29,"ua",1,"oblast"],["乌日霍罗德",22.29,48.62,"ua",1,"oblast"],["卢茨克",25.33,50.75,"ua",1,"oblast"],["伊万诺-弗兰科夫斯克",24.71,48.92,"ua",2,"oblast"],["罗夫诺",26.25,50.62,"ua",2,"oblast"],["捷尔诺波尔",25.59,49.55,"ua",2,"oblast"],["赫梅利尼茨基",26.98,49.42,"ua",2,"oblast"],["日托米尔",28.66,50.25,"ua",2,"oblast"],["切尔尼戈夫",31.29,51.5,"ua",2,"oblast"],["波尔塔瓦",34.55,49.59,"ua",2,"oblast"],["切尔卡瑟",32.06,49.44,"ua",2,"oblast"],["尼古拉耶夫",31.99,46.97,"ua",2,"oblast"],["顿涅茨克",37.8,48.02,"occ",1,"major"],["马里乌波尔",37.54,47.1,"occ",1,"major"],["塞瓦斯托波尔",33.52,44.62,"occ",1,"major"],["卢甘斯克",39.31,48.57,"occ",1,"oblast"],["辛菲罗波尔",34.1,44.95,"occ",1,"oblast"],["梅利托波尔",35.37,46.84,"occ",1,"town"],["波克罗夫斯克",37.18,48.28,"occ",2,"town"],["北顿涅茨克",38.49,48.95,"occ",2,"town"],["顿河畔罗斯托夫",39.72,47.23,"ru",1,"major"],["沃罗涅日",39.2,51.66,"ru",1,"major"],["克拉斯诺达尔",38.98,45.04,"ru",1,"major"],["库尔斯克",36.19,51.73,"ru",1,"oblast"],["别尔哥罗德",36.59,50.6,"ru",1,"oblast"],["布良斯克",34.37,53.25,"ru",1,"oblast"],["华沙",21.01,52.23,"cap",1,"capital"],["基希讷乌",28.86,47.01,"cap",1,"capital"],["布加勒斯特",26.1,44.43,"cap",1,"capital"]];
  function i18nT(key, fallback, params) {
    if (window.SiteI18n && window.SiteI18n.t) return window.SiteI18n.t(key, params);
    return fallback || key;
  }
  function getCityLabel(zhName) {
    if (window.SiteI18n && window.SiteI18n.getPlaceName) return window.SiteI18n.getPlaceName(zhName);
    return zhName;
  }
  const CITY_COLORS = {
    ua:  "#a8dcff", // 更淡的天蓝（乌克兰控制城市）
    ru:  "#ff8f94", // 淡红（俄罗斯本土省会）
    occ: "#ffc8ce", // 更淡的浅红（俄占乌克兰城市）
    cap: "#d8e0e8"  // 浅银灰（其他国家首都）
  };
  const RAMP = [
    [0.00, [90,   10,   8]],
    [0.18, [158,  24,  12]],
    [0.36, [217,  58,  10]],
    [0.54, [242, 116,  12]],
    [0.70, [244, 212,  28]],
    [0.84, [136, 224,  60]],
    [0.94, [24,  224, 102]],
    [1.00, [56,  245, 136]]
  ];

  const R_EARTH = 6378137.0;
  const COS45 = Math.SQRT1_2;
  const SIN45 = Math.SQRT1_2;
  const SLAB_DEPTH = 155000.0;
  const SH_WX = -1.05, SH_WY = 1.25;

  function lonlatToMerc(lon, lat) {
    return [
      lon * Math.PI / 180 * R_EARTH,
      Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * R_EARTH
    ];
  }

  const HEX_ANGLES = [0, 60, 120, 180, 240, 300].map(a => a * Math.PI / 180);
  const HEX_NORMALS = HEX_ANGLES.map((a, i) => {
    const a2 = HEX_ANGLES[(i + 1) % 6];
    const mx = (Math.cos(a) + Math.cos(a2)) * 0.5;
    const my = (Math.sin(a) + Math.sin(a2)) * 0.5;
    const len = Math.hypot(mx, my);
    return [mx / len, my / len];
  });

  // SE morning sunrise vector (azimuth=140° -> vector toward sun = (+0.6428, -0.7660), matching NW shadows!)
  const SUN_X = 0.6428, SUN_Y = -0.7660;
  const VISIBLE_WALLS = [];
  for (let i = 0; i < 6; i++) {
    const [nx, ny] = HEX_NORMALS[i];
    if (nx * (-SIN45) + ny * (-COS45) > 1e-4) {
      const sunDot = nx * SUN_X + ny * SUN_Y;
      let mul, add;
      if (sunDot > 0.30)       { mul = 1.12; add = [ 24,  9, -14]; } // 向阳右面（暖橙晨光）
      else if (sunDot > -0.50) { mul = 0.62; add = [ -8, -2,  10]; } // 斜背光面（明显暗于向阳面）
      else                     { mul = 0.38; add = [-12, -5,  14]; } // 全背光左面（最深背光阴影）
      VISIBLE_WALLS.push({ i, i2: (i + 1) % 6, mul, add, nx, ny, sunlit: sunDot > 0.30 });
    }
  }

  const HEX_APOTHEM = 4975.0;
  const HEX_SLAB_AXES = [
    [ 0.8660254, 0.5,  0.2843267],
    [ 0.0,       1.0, -1.25],
    [-0.8660254, 0.5, -1.5343267]
  ];
  function maxColShadowHeight(px, py, cands) {
    let best = 0;
    for (let j = 0; j < cands.length; j++) {
      const b = cands[j];
      const dx = px - b.cx, dy = py - b.cy;
      let tLo = -1e18, tHi = 1e18, hit = true;
      for (let m = 0; m < 3; m++) {
        const [ax, ay, d] = HEX_SLAB_AXES[m];
        const cv = dx * ax + dy * ay;
        let t1 = (-HEX_APOTHEM - cv) / d;
        let t2 = ( HEX_APOTHEM - cv) / d;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tLo) tLo = t1;
        if (t2 < tHi) tHi = t2;
        if (tHi <= tLo) { hit = false; break; }
      }
      if (hit && tHi > Math.max(20, tLo)) {
        const tEnter = tLo > 0 ? tLo : 0;
        const zSh = b.h - tEnter;
        if (zSh > best) best = zSh;
      }
    }
    return best;
  }

  function formatEnDate(dateStr) {
    const m = String(dateStr || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!m) return dateStr || "—";
    const mons = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const mo = Math.max(1, Math.min(12, Number(m[2]))) - 1;
    return `${mons[mo]} ${Number(m[3])}, ${m[1]}`;
  }

  function sampleRamp(t) {
    const u = Math.max(0, Math.min(1, t));
    for (let i = 0; i < RAMP.length - 1; i++) {
      const [t0, c0] = RAMP[i], [t1, c1] = RAMP[i + 1];
      if (u <= t1) {
        const f = (u - t0) / Math.max(1e-6, t1 - t0);
        return [
          Math.round(c0[0] + (c1[0] - c0[0]) * f),
          Math.round(c0[1] + (c1[1] - c0[1]) * f),
          Math.round(c0[2] + (c1[2] - c0[2]) * f)
        ];
      }
    }
    return RAMP[RAMP.length - 1][1];
  }
  function normVal(val) { return Math.min(1, Math.pow(Math.max(val, 100) / 25000, 0.65)); }
  function heightMeters(val) { return 6500 + 138000 * Math.pow(Math.max(val, 100) / 28000, 0.72); }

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

  function makeRng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  // Smooth elliptical edge-feather mask -> ZERO rectangular cloud clipping lines!
  function applyEdgeFeather(ctx2d, w, h) {
    ctx2d.save();
    ctx2d.globalCompositeOperation = "destination-in";
    ctx2d.translate(w * 0.5, h * 0.5);
    ctx2d.scale(1, (h * 0.44) / (w * 0.45));
    const r = w * 0.45;
    const fg = ctx2d.createRadialGradient(0, 0, r * 0.25, 0, 0, r);
    fg.addColorStop(0,    "rgba(0,0,0,1)");
    fg.addColorStop(0.62, "rgba(0,0,0,0.92)");
    fg.addColorStop(0.84, "rgba(0,0,0,0.35)");
    fg.addColorStop(1,    "rgba(0,0,0,0)");
    ctx2d.fillStyle = fg;
    ctx2d.beginPath();
    ctx2d.arc(0, 0, r, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.restore();
  }

  function buildThickCloudSprite(seed) {
    const w = 280, h = 156;
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d");
    const sh = document.createElement("canvas"); sh.width = w; sh.height = h;
    const sg = sh.getContext("2d");
    const rnd = makeRng(seed);

    // Layer 1: Dense shaded cumulus cloud base
    for (let i = 0; i < 20; i++) {
      const px = w * (0.24 + rnd() * 0.52);
      const py = h * (0.34 + rnd() * 0.32);
      const rx = w * (0.12 + rnd() * 0.13);
      const ry = h * (0.14 + rnd() * 0.14);
      const a  = 0.44 + rnd() * 0.28;
      g.save();
      g.translate(px, py); g.scale(1, ry / rx);
      const grad = g.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      grad.addColorStop(0, `rgba(196, 206, 218, ${a.toFixed(3)})`);
      grad.addColorStop(0.62, `rgba(182, 194, 210, ${(a * 0.72).toFixed(3)})`);
      grad.addColorStop(1, "rgba(176, 188, 204, 0)");
      g.fillStyle = grad;
      g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
      g.restore();

      sg.save();
      sg.translate(px, py); sg.scale(1, ry / rx);
      const sgrad = sg.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      sgrad.addColorStop(0, `rgba(12, 18, 32, ${(a * 0.56).toFixed(3)})`);
      sgrad.addColorStop(0.62, `rgba(12, 18, 32, ${(a * 0.30).toFixed(3)})`);
      sgrad.addColorStop(1, "rgba(12, 18, 32, 0)");
      sg.fillStyle = sgrad;
      sg.beginPath(); sg.arc(0, 0, rx, 0, Math.PI * 2); sg.fill();
      sg.restore();
    }
    // Layer 2: Bright billowing sunrise-lit cumulus dome tops
    for (let i = 0; i < 16; i++) {
      const px = w * (0.28 + rnd() * 0.46);
      const py = h * (0.28 + rnd() * 0.28);
      const rx = w * (0.10 + rnd() * 0.12);
      const ry = h * (0.12 + rnd() * 0.13);
      const warm = Math.min(1, Math.max(0, (px / w) * 0.95));
      const cr = Math.round(234 + 21 * warm);
      const cg = Math.round(234 + 16 * warm);
      const cb = Math.round(236 + 6 * warm);
      const a  = 0.56 + rnd() * 0.30;
      g.save();
      g.translate(px, py); g.scale(1, ry / rx);
      const grad = g.createRadialGradient(rx * 0.18, -ry * 0.12, rx * 0.08, 0, 0, rx);
      grad.addColorStop(0, `rgba(${cr},${cg},${cb},${a.toFixed(3)})`);
      grad.addColorStop(0.58, `rgba(${cr - 6},${cg - 6},${cb - 4},${(a * 0.78).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${cr - 14},${cg - 12},${cb - 8},0)`);
      g.fillStyle = grad;
      g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // Soft elliptical feather guarantees zero hard bounding-box cut lines!
    applyEdgeFeather(g, w, h);
    applyEdgeFeather(sg, w, h);
    return { img: c, sh };
  }

  function drawAffineQuad(ctx, img, p00, p10, p01) {
    const iw = img.naturalWidth, ih = img.naturalHeight;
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
    ctx.closePath(); ctx.clip();
    ctx.transform(a, b, c, d, e, f);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function createEngine(canvas, opts) {
    const ctx = canvas.getContext("2d");
    const shadowCanvas = document.createElement("canvas");
    const sctx = shadowCanvas.getContext("2d");
    const maskCanvas = document.createElement("canvas");
    const mctx = maskCanvas.getContext("2d");

    const IS_COARSE = !!(
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
      ("ontouchstart" in window) ||
      (navigator.maxTouchPoints > 0)
    );
    function isMobilePerf(W) {
      return IS_COARSE || (W || canvas.clientWidth || window.innerWidth) <= 860;
    }

    const LMETA = opts.lmeta;
    const BORDER_MERC = opts.border.map(ring => ring.map(([lo, la]) => lonlatToMerc(lo, la)));
    const TIER_ORD = { capital: 0, major: 1, oblast: 2, town: 3 };
    const CITY_MERC = CITIES.map(([name, lo, la, kind, prio, tier]) => {
      const [x, y] = lonlatToMerc(lo, la);
      return { name, x, y, kind, prio, tier: tier || "oblast" };
    }).sort((a, b) => (a.prio - b.prio) || ((TIER_ORD[a.tier] ?? 9) - (TIER_ORD[b.tier] ?? 9)));

    function buildCells(rawList) {
      const rad = 5773.5 * 0.995;
      const cells = rawList.map(([lon, lat, val]) => {
        const [cx, cy] = lonlatToMerc(lon, lat);
        const ring = HEX_ANGLES.map(a => [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
        return { lon, lat, val, cx, cy, h: heightMeters(val), ring, depthV: cx * SIN45 + cy * COS45, wallSh: null, topSh: null };
      }).filter(c =>
        c.cx > LMETA.xmin + 5000 && c.cx < LMETA.xmax - 5000 &&
        c.cy > LMETA.ymin + 5000 && c.cy < LMETA.ymax - 5000
      ).sort((a, b) => b.depthV - a.depthV);

      // Precompute exact 3D column-on-column cast shadows once at load time (< 2ms, 0 per-frame cost!)
      const sunlitWalls = VISIBLE_WALLS.filter(w => w.sunlit);
      for (let idx = 0; idx < cells.length; idx++) {
        const a = cells[idx];
        const cands = [];
        for (let j = 0; j < cells.length; j++) {
          if (j === idx) continue;
          const b = cells[j];
          const dx = b.cx - a.cx, dy = b.cy - a.cy;
          if (dx > -12000 && dy < 12000 && dx < b.h * 1.05 + 12000 && -dy < b.h * 1.25 + 12000) {
            cands.push(b);
          }
        }
        if (!cands.length) continue;

        for (const w of sunlitWalls) {
          const [x0, y0] = a.ring[w.i];
          const [x1, y1] = a.ring[w.i2];
          const prof = [];
          let hasSh = false;
          for (let s = 0; s <= 6; s++) {
            const frac = s / 6;
            const wx = x0 + (x1 - x0) * frac;
            const wy = y0 + (y1 - y0) * frac;
            const zHit = Math.min(a.h, maxColShadowHeight(wx + w.nx * 40, wy + w.ny * 40, cands));
            if (zHit > 200) hasSh = true;
            prof.push([wx, wy, zHit]);
          }
          if (hasSh) {
            if (!a.wallSh) a.wallSh = {};
            a.wallSh[w.i] = prof;
          }
        }

        const tFlags = [];
        let hasTopSh = false;
        for (let k = 0; k < 6; k++) {
          const k2 = (k + 1) % 6;
          const tx = (a.cx + a.ring[k][0] + a.ring[k2][0]) / 3;
          const ty = (a.cy + a.ring[k][1] + a.ring[k2][1]) / 3;
          const shaded = maxColShadowHeight(tx, ty, cands) > a.h + 100;
          if (shaded) hasTopSh = true;
          tFlags.push(shaded);
        }
        if (hasTopSh) a.topSh = tFlags;
      }
      return cells;
    }
    const CELLS_RU = buildCells(opts.ru);
    const CELLS_UA = buildCells(opts.ua);

    const CLOUD_SPRITES = [101, 207, 313, 419, 523, 631, 743, 857].map(buildThickCloudSprite);
    const cRng = makeRng(20261225);
    const CLOUDS = Array.from({ length: 24 }, (_, idx) => ({
      spriteIdx: idx % CLOUD_SPRITES.length,
      mx: LMETA.xmin + cRng() * (LMETA.xmax - LMETA.xmin),
      my: LMETA.ymin + (0.06 + cRng() * 0.88) * (LMETA.ymax - LMETA.ymin),
      alt: 205000 + cRng() * 65000,
      sizeM: 340000 + cRng() * 240000,
      speedMPerSec: 38000 + cRng() * 34000,
      opacity: 0.85 + cRng() * 0.15
    }));

    const basemapImg = new Image(), neighborMaskImg = new Image(), wallWestImg = new Image(), wallSouthImg = new Image();
    let bmReady = false, nmReady = false, wwReady = false, wsReady = false;
    basemapImg.onload = () => { bmReady = true; render(); };
    if (opts.fallbackMapSrc) {
      basemapImg.onerror = () => { if (basemapImg.src !== opts.fallbackMapSrc) basemapImg.src = opts.fallbackMapSrc; };
    }
    neighborMaskImg.onload = () => { nmReady = true; render(); };
    if (opts.fallbackNeighborMaskSrc) {
      neighborMaskImg.onerror = () => { if (neighborMaskImg.src !== opts.fallbackNeighborMaskSrc) neighborMaskImg.src = opts.fallbackNeighborMaskSrc; };
    }
    wallWestImg.onload = () => { wwReady = true; render(); };
    wallSouthImg.onload = () => { wsReady = true; render(); };
    basemapImg.src = opts.mapSrc || opts.fallbackMapSrc;
    if (opts.neighborMaskSrc || opts.fallbackNeighborMaskSrc) {
      neighborMaskImg.src = opts.neighborMaskSrc || opts.fallbackNeighborMaskSrc;
    }
    wallWestImg.src = opts.westSrc;
    wallSouthImg.src = opts.southSrc;

    const [MIN_CX, MIN_CY] = lonlatToMerc(23.5, 45.2);
    const [MAX_CX, MAX_CY] = lonlatToMerc(38.8, 51.4);
    const [INIT_CX, INIT_CY] = lonlatToMerc(33.35, 48.28);

    const state = {
      cx: INIT_CX, cy: INIT_CY, scale: 0.00084, mode: "ru",
      showClouds: true, showBorder: true, showNeighborShadow: true
    };
    let destroyed = false;
    let isInteracting = false;
    let crispTimer = null;
    let cloudRaf = null, lastTick = 0, lastCloudDraw = 0;

    function getMinScale(W) {
      const vw = W || canvas.clientWidth || 1200;
      if (vw <= 560) return Math.max(0.00022, (vw / 1860) * 0.00050);
      return Math.max(0.00028, (vw / 2060) * 0.00050);
    }
    function getMaxScale(W) { return Math.max(0.00145, (W / 1920) * 0.00248); }
    function getCloudFactor(W) {
      if (!state.showClouds) return 0;
      const minS = getMinScale(W);
      const thresh = minS * 1.48;
      return Math.max(0, Math.min(1, (thresh - state.scale) / (thresh - minS)));
    }
    function clampCamera(W) {
      const vw = W || canvas.clientWidth || 1200;
      state.scale = Math.max(getMinScale(vw), Math.min(getMaxScale(vw), state.scale));
      state.cx = Math.max(MIN_CX, Math.min(MAX_CX, state.cx));
      state.cy = Math.max(MIN_CY, Math.min(MAX_CY, state.cy));
    }
    function proj(x, y, z, W, H, sc) {
      const dx = x - state.cx, dy = y - state.cy;
      const u = dx * COS45 - dy * SIN45;
      const v = dx * SIN45 + dy * COS45;
      return [W * 0.5 + sc * u, H * 0.5 - sc * (v * COS45 + z * SIN45)];
    }

    function ensureCloudLoop() {
      if (destroyed) return;
      const W = canvas.clientWidth || 1200;
      if (getCloudFactor(W) > 0.005) {
        if (!cloudRaf) {
          lastTick = performance.now();
          cloudRaf = requestAnimationFrame(tickClouds);
        }
      } else if (cloudRaf) {
        cancelAnimationFrame(cloudRaf);
        cloudRaf = null;
      }
    }
    function tickClouds(now) {
      cloudRaf = null;
      if (destroyed) return;
      const W = canvas.clientWidth || 1200;
      const mobile = isMobilePerf(W);
      if (mobile && now - lastCloudDraw < 33) {
        if (!destroyed) cloudRaf = requestAnimationFrame(tickClouds);
        return;
      }
      const dt = Math.min(0.1, Math.max(0.001, (now - lastTick) / 1000));
      lastTick = now;
      lastCloudDraw = now;
      if (getCloudFactor(W) <= 0.005) return;
      const margin = 440000;
      const cloudCount = mobile ? Math.ceil(CLOUDS.length * 0.55) : CLOUDS.length;
      for (let i = 0; i < cloudCount; i++) {
        const cl = CLOUDS[i];
        cl.mx -= cl.speedMPerSec * dt;
        if (cl.mx < LMETA.xmin - margin) {
          cl.mx = LMETA.xmax + margin;
          cl.my = LMETA.ymin + (0.06 + Math.random() * 0.88) * (LMETA.ymax - LMETA.ymin);
        }
      }
      render(true);
      if (!destroyed) cloudRaf = requestAnimationFrame(tickClouds);
    }

    function scheduleCrispRedraw() {
      if (crispTimer) clearTimeout(crispTimer);
      crispTimer = setTimeout(() => {
        crispTimer = null;
        if (!destroyed && !isInteracting) render();
      }, 110);
    }

    function render(fromRaf = false) {
      if (destroyed) return;
      const W = canvas.clientWidth, H = canvas.clientHeight;
      if (!W || !H) return;
      const mobile = isMobilePerf(W);
      const rawDpr = window.devicePixelRatio || 1;
      const dpr = mobile
        ? Math.min(rawDpr, isInteracting ? 1.2 : 1.5)
        : Math.min(rawDpr, 2);
      clampCamera(W);
      const sc = state.scale;

      const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw; canvas.height = ch;
        shadowCanvas.width = cw; shadowCanvas.height = ch;
        maskCanvas.width = cw; maskCanvas.height = ch;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0f1217"); bg.addColorStop(1, "#161b22");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      const pNW  = proj(LMETA.xmin, LMETA.ymax, 0, W, H, sc);
      const pNE  = proj(LMETA.xmax, LMETA.ymax, 0, W, H, sc);
      const pSE  = proj(LMETA.xmax, LMETA.ymin, 0, W, H, sc);
      const pSW  = proj(LMETA.xmin, LMETA.ymin, 0, W, H, sc);
      const pNWb = proj(LMETA.xmin, LMETA.ymax, -SLAB_DEPTH, W, H, sc);
      const pSWb = proj(LMETA.xmin, LMETA.ymin, -SLAB_DEPTH, W, H, sc);
      const pSEb = proj(LMETA.xmax, LMETA.ymin, -SLAB_DEPTH, W, H, sc);

      ctx.save();
      if (mobile) {
        // 移动端避免每帧触发昂贵的 ctx.filter CPU/WebKit 高斯模糊，改用双层柔和投影
        ctx.fillStyle = "rgba(3, 5, 8, 0.28)";
        ctx.beginPath();
        ctx.moveTo(pNWb[0] - 24, pNWb[1] + 28);
        ctx.lineTo(pSWb[0] - 12, pSWb[1] + 36);
        ctx.lineTo(pSEb[0] + 12, pSEb[1] + 28);
        ctx.lineTo(pNE[0] + 6,   pNE[1] + 42);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(3, 5, 8, 0.42)";
        ctx.beginPath();
        ctx.moveTo(pNWb[0] - 14, pNWb[1] + 18);
        ctx.lineTo(pSWb[0] - 6,  pSWb[1] + 24);
        ctx.lineTo(pSEb[0] + 4,  pSEb[1] + 18);
        ctx.lineTo(pNE[0],       pNE[1] + 30);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.filter = "blur(16px)";
        ctx.fillStyle = "rgba(3, 5, 8, 0.72)";
        ctx.beginPath();
        ctx.moveTo(pNWb[0] - 18, pNWb[1] + 22);
        ctx.lineTo(pSWb[0] - 8,  pSWb[1] + 28);
        ctx.lineTo(pSEb[0] + 6,  pSEb[1] + 22);
        ctx.lineTo(pNE[0],       pNE[1] + 36);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      if (wwReady) drawAffineQuad(ctx, wallWestImg,  pNW, pSW, pNWb);
      if (wsReady) drawAffineQuad(ctx, wallSouthImg, pSW, pSE, pSWb);
      ctx.beginPath(); ctx.moveTo(pSW[0], pSW[1]); ctx.lineTo(pSWb[0], pSWb[1]);
      ctx.strokeStyle = "rgba(14, 16, 20, 0.65)"; ctx.lineWidth = 1.4; ctx.stroke();

      if (bmReady) drawAffineQuad(ctx, basemapImg, pNW, pNE, pSW);
      if (state.showNeighborShadow && nmReady) drawAffineQuad(ctx, neighborMaskImg, pNW, pNE, pSW);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pNW[0], pNW[1]); ctx.lineTo(pNE[0], pNE[1]);
      ctx.lineTo(pSE[0], pSE[1]); ctx.lineTo(pSW[0], pSW[1]);
      ctx.closePath(); ctx.clip();

      if (state.showBorder) {
        for (const ring of BORDER_MERC) {
          ctx.beginPath();
          for (let i = 0; i < ring.length; i++) {
            const [sx, sy] = proj(ring[i][0], ring[i][1], 0, W, H, sc);
            if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
          }
          ctx.closePath(); ctx.lineJoin = "round";
          ctx.strokeStyle = "rgba(24, 28, 34, 0.92)"; ctx.lineWidth = 5.4; ctx.stroke();
          ctx.strokeStyle = "rgba(255, 250, 234, 0.96)"; ctx.lineWidth = 2.8; ctx.stroke();
        }
      }

      const activeCells = state.mode === "ru" ? CELLS_RU : CELLS_UA;

      // Ground cast shadows (NW morning long shadows) — NO ctx.filter inside clip() (fixes Chromium Skia silent drop!)
      sctx.save();
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sctx.clearRect(0, 0, W, H);
      sctx.globalCompositeOperation = "source-over";
      sctx.globalAlpha = 1;
      sctx.filter = "none";
      sctx.fillStyle = "#101626";
      sctx.strokeStyle = "rgba(16, 22, 38, 0.36)";
      sctx.lineJoin = "round";
      sctx.lineWidth = 3.2;
      for (const c of activeCells) {
        const [cxS, cyS] = proj(c.cx, c.cy, 0, W, H, sc);
        if (cxS < -360 || cxS > W + 360 || cyS < -320 || cyS > H + 360) continue;
        const h = c.h;
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const [rx, ry] = c.ring[i];
          pts.push(proj(rx, ry, 0, W, H, sc), proj(rx + h * SH_WX, ry + h * SH_WY, 0, W, H, sc));
        }
        const hull = convexHull2D(pts);
        if (hull.length < 3) continue;
        sctx.beginPath(); sctx.moveTo(hull[0][0], hull[0][1]);
        for (let i = 1; i < hull.length; i++) sctx.lineTo(hull[i][0], hull[i][1]);
        sctx.closePath();
        sctx.stroke();
        sctx.fill();
      }
      sctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.38;
      ctx.drawImage(shadowCanvas, 0, 0, W, H);
      ctx.restore();

      const cloudFactor = getCloudFactor(W);
      ctx.restore();

      // Draw 3D force-density hexagonal columns + precomputed column-on-column cast shadows!
      const colPolysForShadow = cloudFactor > 0.005 ? [] : null;
      for (const c of activeCells) {
        const [cxS, cyS] = proj(c.cx, c.cy, 0, W, H, sc);
        if (cxS < -180 || cxS > W + 180 || cyS < -180 || cyS > H + 380) continue;
        const h = c.h;
        const col = sampleRamp(normVal(c.val));
        const bot = [], top = [];
        for (let i = 0; i < 6; i++) {
          const [rx, ry] = c.ring[i];
          bot.push(proj(rx, ry, 0, W, H, sc));
          top.push(proj(rx, ry, h, W, H, sc));
        }
        for (const w of VISIBLE_WALLS) {
          const r = Math.max(0, Math.min(255, Math.round(col[0] * w.mul + w.add[0])));
          const g = Math.max(0, Math.min(255, Math.round(col[1] * w.mul + w.add[1])));
          const b = Math.max(0, Math.min(255, Math.round(col[2] * w.mul + w.add[2])));
          ctx.beginPath();
          ctx.moveTo(bot[w.i][0], bot[w.i][1]); ctx.lineTo(bot[w.i2][0], bot[w.i2][1]);
          ctx.lineTo(top[w.i2][0], top[w.i2][1]); ctx.lineTo(top[w.i][0], top[w.i][1]);
          ctx.closePath(); ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fill();

          if (c.wallSh && c.wallSh[w.i]) {
            const prof = c.wallSh[w.i];
            ctx.beginPath();
            ctx.moveTo(bot[w.i][0], bot[w.i][1]);
            ctx.lineTo(bot[w.i2][0], bot[w.i2][1]);
            for (let s = prof.length - 1; s >= 0; s--) {
              const [sx, sy] = proj(prof[s][0], prof[s][1], prof[s][2], W, H, sc);
              ctx.lineTo(sx, sy);
            }
            ctx.closePath();
            ctx.fillStyle = "rgba(12, 18, 34, 0.46)";
            ctx.fill();
          }
        }
        const tr = Math.max(0, Math.min(255, Math.round(col[0] * 1.04 + 14)));
        const tg = Math.max(0, Math.min(255, Math.round(col[1] * 1.04 + 6)));
        const tb = Math.max(0, Math.min(255, Math.round(col[2] * 1.04 - 8)));
        ctx.beginPath(); ctx.moveTo(top[0][0], top[0][1]);
        for (let i = 1; i < 6; i++) ctx.lineTo(top[i][0], top[i][1]);
        ctx.closePath(); ctx.fillStyle = `rgb(${tr},${tg},${tb})`; ctx.fill();

        if (c.topSh) {
          const [tcx, tcy] = proj(c.cx, c.cy, h, W, H, sc);
          ctx.fillStyle = "rgba(12, 18, 34, 0.42)";
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            if (!c.topSh[k]) continue;
            const k2 = (k + 1) % 6;
            ctx.moveTo(tcx, tcy);
            ctx.lineTo(top[k][0], top[k][1]);
            ctx.lineTo(top[k2][0], top[k2][1]);
            ctx.closePath();
          }
          ctx.fill();
        }
        if (colPolysForShadow) colPolysForShadow.push({ bot, top });
      }

      // Cloud Shadows cast OVER BOTH the map terrain AND the 3D force-density columns!
      // Uses dedicated maskCanvas union (slabTop ∪ all 3D column silhouettes) -> NEVER erases map terrain!
      if (cloudFactor > 0.005) {
        mctx.save();
        mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        mctx.clearRect(0, 0, W, H);
        mctx.globalCompositeOperation = "source-over";
        mctx.fillStyle = "#000";
        mctx.beginPath();
        mctx.moveTo(pNW[0], pNW[1]); mctx.lineTo(pNE[0], pNE[1]);
        mctx.lineTo(pSE[0], pSE[1]); mctx.lineTo(pSW[0], pSW[1]);
        mctx.closePath();
        mctx.fill();
        if (colPolysForShadow && colPolysForShadow.length) {
          mctx.beginPath();
          for (const cp of colPolysForShadow) {
            for (const w of VISIBLE_WALLS) {
              mctx.moveTo(cp.bot[w.i][0], cp.bot[w.i][1]);
              mctx.lineTo(cp.bot[w.i2][0], cp.bot[w.i2][1]);
              mctx.lineTo(cp.top[w.i2][0], cp.top[w.i2][1]);
              mctx.lineTo(cp.top[w.i][0], cp.top[w.i][1]);
              mctx.closePath();
            }
            mctx.moveTo(cp.top[0][0], cp.top[0][1]);
            for (let i = 1; i < 6; i++) mctx.lineTo(cp.top[i][0], cp.top[i][1]);
            mctx.closePath();
          }
          mctx.fill();
        }
        mctx.restore();

        sctx.save();
        sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        sctx.clearRect(0, 0, W, H);
        sctx.globalCompositeOperation = "source-over";
        const activeCloudCount = mobile ? Math.ceil(CLOUDS.length * 0.55) : CLOUDS.length;
        for (let ci = 0; ci < activeCloudCount; ci++) {
          const cl = CLOUDS[ci];
          const edgeFadeE = Math.min(1, Math.max(0, (LMETA.xmax + 300000 - cl.mx) / 360000));
          const edgeFadeW = Math.min(1, Math.max(0, (cl.mx - (LMETA.xmin - 300000)) / 360000));
          const a = cloudFactor * cl.opacity * edgeFadeE * edgeFadeW;
          if (a <= 0.01) continue;
          const sp = CLOUD_SPRITES[cl.spriteIdx];
          const [sx, sy] = proj(cl.mx - 185000, cl.my + 215000, 0, W, H, sc);
          const dw = cl.sizeM * sc * 1.18;
          const dh = dw * (sp.sh.height / sp.sh.width);
          sctx.globalAlpha = a;
          sctx.drawImage(sp.sh, sx - dw * 0.5, sy - dh * 0.5, dw, dh);
        }
        sctx.globalAlpha = 1;
        sctx.globalCompositeOperation = "destination-in";
        sctx.drawImage(maskCanvas, 0, 0, W, H);
        sctx.restore();

        ctx.save();
        ctx.drawImage(shadowCanvas, 0, 0, W, H);
        ctx.restore();
      }

      // Smoothly Feathered Billowing Morning Clouds (Geographic East -> West!)
      if (cloudFactor > 0.005) {
        ctx.save();
        const activeCloudCount = mobile ? Math.ceil(CLOUDS.length * 0.55) : CLOUDS.length;
        for (let ci = 0; ci < activeCloudCount; ci++) {
          const cl = CLOUDS[ci];
          const edgeFadeE = Math.min(1, Math.max(0, (LMETA.xmax + 300000 - cl.mx) / 360000));
          const edgeFadeW = Math.min(1, Math.max(0, (cl.mx - (LMETA.xmin - 300000)) / 360000));
          const a = cloudFactor * cl.opacity * edgeFadeE * edgeFadeW;
          if (a <= 0.01) continue;
          const sp = CLOUD_SPRITES[cl.spriteIdx];
          const [cxC, cyC] = proj(cl.mx, cl.my, cl.alt, W, H, sc);
          const dw = cl.sizeM * sc * 1.18;
          const dh = dw * (sp.img.height / sp.img.width);
          ctx.globalAlpha = a;
          ctx.drawImage(sp.img, cxC - dw * 0.5, cyC - dh * 0.5, dw, dh);
        }
        ctx.restore();
      }

      // Tiered Cartographic City Markers (◉ capital | ■ major | ○ oblast | • town) + Bold Black Outline
      // Automatically hidden whenever clouds appear (zoomed-out view)!
      if (cloudFactor <= 0.005) {
        const showSecondary = sc >= getMinScale(W) * 1.32;
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.miterLimit = 2;
        const placed = [];
        for (const ct of CITY_MERC) {
          if (ct.prio > 1 && !showSecondary) continue;
          const [px, py] = proj(ct.x, ct.y, 1200, W, H, sc);
          if (px < 24 || px > W - 92 || py < 24 || py > H - 24) continue;
          const fSize = ct.prio === 1 ? 12.5 : 11;
          const label = getCityLabel(ct.name);
          ctx.font = `700 ${fSize}px "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif`;
          const tw = ctx.measureText(label).width;
          const gap = (ct.tier === "capital" || ct.tier === "major") ? 8 : 7;
          const box = [px - 6, py - fSize * 0.60, px + gap + tw + 2, py + fSize * 0.60];
          if (placed.some(o => !(box[2] < o[0] - 4 || box[0] > o[2] + 4 || box[3] < o[1] - 3 || box[1] > o[3] + 3))) continue;
          placed.push(box);

          const col = CITY_COLORS[ct.kind];
          const dark = "#080b10";
          if (ct.tier === "capital") {
            ctx.beginPath(); ctx.arc(px, py, 5.2, 0, Math.PI * 2); ctx.fillStyle = dark; ctx.fill();
            ctx.beginPath(); ctx.arc(px, py, 4.0, 0, Math.PI * 2);
            ctx.fillStyle = dark; ctx.fill();
            ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
            ctx.beginPath(); ctx.arc(px, py, 1.6, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
          } else if (ct.tier === "major") {
            ctx.fillStyle = dark; ctx.fillRect(px - 4.0, py - 4.0, 8.0, 8.0);
            ctx.fillStyle = col;  ctx.fillRect(px - 2.8, py - 2.8, 5.6, 5.6);
          } else if (ct.tier === "oblast") {
            ctx.beginPath(); ctx.arc(px, py, 4.4, 0, Math.PI * 2); ctx.fillStyle = dark; ctx.fill();
            ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(18, 23, 30, 0.92)"; ctx.fill();
            ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
          } else {
            ctx.beginPath(); ctx.arc(px, py, 3.4, 0, Math.PI * 2); ctx.fillStyle = dark; ctx.fill();
            ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
          }
          ctx.lineWidth = ct.prio === 1 ? 3.8 : 3.3;
          ctx.strokeStyle = "rgba(8, 11, 16, 0.96)";
          ctx.strokeText(label, px + gap, py);
          ctx.fillStyle = col;
          ctx.fillText(label, px + gap, py);
        }
      }

      if (!fromRaf) ensureCloudLoop();
    }

    function zoomAtScreenPoint(factor, mx, my) {
      const rect = canvas.getBoundingClientRect();
      const W = rect.width || canvas.clientWidth || 1200;
      const H = rect.height || canvas.clientHeight || 600;
      const u0 = (mx - W * 0.5) / state.scale;
      const v0 = (H * 0.5 - my) / (state.scale * COS45);
      const wx = state.cx + u0 * COS45 + v0 * SIN45;
      const wy = state.cy - u0 * SIN45 + v0 * COS45;
      state.scale *= factor;
      clampCamera(W);
      const u1 = (mx - W * 0.5) / state.scale;
      const v1 = (H * 0.5 - my) / (state.scale * COS45);
      state.cx = wx - (u1 * COS45 + v1 * SIN45);
      state.cy = wy - (-u1 * SIN45 + v1 * COS45);
      render();
    }

    const activePointers = new Map();
    let dragging = false, lastX = 0, lastY = 0;
    let downX = 0, downY = 0, movedInGesture = false;
    let pinchPrevDist = 0, pinchPrevMidX = 0, pinchPrevMidY = 0;
    let lastTapTs = 0, lastTapX = 0, lastTapY = 0;

    function getTwoPointerMetrics() {
      const pts = Array.from(activePointers.values());
      const a = pts[0], b = pts[1];
      return {
        dist: Math.hypot(b.x - a.x, b.y - a.y),
        midX: (a.x + b.x) * 0.5,
        midY: (a.y + b.y) * 0.5
      };
    }

    const onDown = e => {
      if (opts.onCanvasInteract) opts.onCanvasInteract();
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      isInteracting = true;

      if (activePointers.size === 1) {
        dragging = true;
        movedInGesture = false;
        downX = lastX = e.clientX;
        downY = lastY = e.clientY;
        pinchPrevDist = 0;
      } else if (activePointers.size === 2) {
        dragging = false;
        movedInGesture = true;
        const m = getTwoPointerMetrics();
        pinchPrevDist = Math.max(10, m.dist);
        pinchPrevMidX = m.midX;
        pinchPrevMidY = m.midY;
      }
    };

    const onMove = e => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });

      if (activePointers.size >= 2) {
        const m = getTwoPointerMetrics();
        const rect = canvas.getBoundingClientRect();
        const W = rect.width || canvas.clientWidth || 1200;
        const H = rect.height || canvas.clientHeight || 600;
        const dmx = m.midX - pinchPrevMidX;
        const dmy = m.midY - pinchPrevMidY;
        if (dmx !== 0 || dmy !== 0) {
          const du = -dmx / state.scale;
          const dv = dmy / (state.scale * COS45);
          state.cx += du * COS45 + dv * SIN45;
          state.cy += -du * SIN45 + dv * COS45;
        }
        const nextDist = Math.max(10, m.dist);
        const ratio = pinchPrevDist > 0 ? (nextDist / pinchPrevDist) : 1;
        pinchPrevDist = nextDist;
        pinchPrevMidX = m.midX;
        pinchPrevMidY = m.midY;

        if (Math.abs(ratio - 1) > 0.002) {
          const mx = m.midX - rect.left;
          const my = m.midY - rect.top;
          const u0 = (mx - W * 0.5) / state.scale;
          const v0 = (H * 0.5 - my) / (state.scale * COS45);
          const wx = state.cx + u0 * COS45 + v0 * SIN45;
          const wy = state.cy - u0 * SIN45 + v0 * COS45;
          state.scale *= ratio;
          clampCamera(W);
          const u1 = (mx - W * 0.5) / state.scale;
          const v1 = (H * 0.5 - my) / (state.scale * COS45);
          state.cx = wx - (u1 * COS45 + v1 * SIN45);
          state.cy = wy - (-u1 * SIN45 + v1 * COS45);
        }
        render();
        return;
      }

      if (!dragging) return;
      const dsx = e.clientX - lastX, dsy = e.clientY - lastY;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) movedInGesture = true;
      lastX = e.clientX; lastY = e.clientY;
      const du = -dsx / state.scale;
      const dv =  dsy / (state.scale * COS45);
      state.cx += du * COS45 + dv * SIN45;
      state.cy += -du * SIN45 + dv * COS45;
      render();
    };

    const onUp = e => {
      const wasTouch = e && e.pointerType === "touch";
      if (e && activePointers.has(e.pointerId)) {
        activePointers.delete(e.pointerId);
      } else if (!e) {
        activePointers.clear();
      }

      if (activePointers.size === 1) {
        // 双指松开剩一根手指时平滑切换回单指平移
        const rem = activePointers.values().next().value;
        dragging = true;
        pinchPrevDist = 0;
        lastX = rem.x;
        lastY = rem.y;
        return;
      }

      if (activePointers.size === 0) {
        if (wasTouch && !movedInGesture && e) {
          const now = Date.now();
          if (now - lastTapTs < 300 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 36) {
            const rect = canvas.getBoundingClientRect();
            const W = rect.width || canvas.clientWidth || 1200;
            const factor = state.scale >= getMaxScale(W) * 0.85 ? 0.62 : 1.55;
            zoomAtScreenPoint(factor, e.clientX - rect.left, e.clientY - rect.top);
            lastTapTs = 0;
          } else {
            lastTapTs = now;
            lastTapX = e.clientX;
            lastTapY = e.clientY;
          }
        }
        dragging = false;
        pinchPrevDist = 0;
        isInteracting = false;
        scheduleCrispRedraw();
      }
    };

    const onWheel = e => {
      e.preventDefault();
      if (opts.onCanvasInteract) opts.onCanvasInteract();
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
      if (mx !== 0 && my !== 0) { mx *= Math.SQRT1_2; my *= Math.SQRT1_2; }
      const speedPx = 680;
      const du = (mx * speedPx * dt) / state.scale;
      const dv = (my * speedPx * dt) / (state.scale * COS45);
      state.cx += du * COS45 + dv * SIN45;
      state.cy += -du * SIN45 + dv * COS45;
      render();
      return true;
    }
    function stopWasdPan() {
      heldMoveKeys.clear();
      if (panRaf) { cancelAnimationFrame(panRaf); panRaf = null; }
    }
    function stepWasdPan(now) {
      if (destroyed || heldMoveKeys.size === 0) { panRaf = null; return; }
      const dt = Math.min(0.05, Math.max(0.004, (now - panLastTs) / 1000));
      panLastTs = now;
      applyWasdStep(dt);
      panRaf = requestAnimationFrame(stepWasdPan);
    }
    const onKeyDown = e => {
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const dir = resolveWasdDir(e);
        if (dir) {
          e.preventDefault();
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
        }
      }
    };
    const onKeyUp = e => {
      const dir = resolveWasdDir(e);
      if (dir && heldMoveKeys.delete(dir) && heldMoveKeys.size === 0 && panRaf) {
        cancelAnimationFrame(panRaf); panRaf = null;
      }
    };
    const onVisChange = () => { if (document.hidden) stopWasdPan(); };
    const onResize = () => render();
    const onOrient = () => setTimeout(() => { if (!destroyed) render(); }, 120);

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("lostpointercapture", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", stopWasdPan);
    document.addEventListener("visibilitychange", onVisChange);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onOrient);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", onResize);

    const initVw = canvas.clientWidth || window.innerWidth || 1200;
    state.scale = getMinScale(initVw) * (initVw <= 560 ? 1.45 : 1.65);
    render();

    return {
      setMode(m) { state.mode = m === "ua" ? "ua" : "ru"; render(); },
      setLayer(key, val) {
        if (key in state) {
          state[key] = !!val;
          render();
        }
      },
      zoomBy(factor) {
        const W = canvas.clientWidth || 1200;
        const H = canvas.clientHeight || 600;
        zoomAtScreenPoint(factor, W * 0.5, H * 0.5);
      },
      resize() { render(); },
      destroy() {
        destroyed = true;
        stopWasdPan();
        if (crispTimer) { clearTimeout(crispTimer); crispTimer = null; }
        if (cloudRaf) { cancelAnimationFrame(cloudRaf); cloudRaf = null; }
        canvas.removeEventListener("pointerdown", onDown);
        canvas.removeEventListener("pointermove", onMove);
        canvas.removeEventListener("pointerup", onUp);
        canvas.removeEventListener("pointercancel", onUp);
        canvas.removeEventListener("lostpointercapture", onUp);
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
        maskCanvas.width = 0; maskCanvas.height = 0;
      }
    };
  }


  const MAP_META = {"lmeta":{"year":"2025","res_m":380.0,"xmin":2280000.0,"ymin":5400000.0,"xmax":4614720.0,"ymax":7072000.0,"width":6144,"height":4400},"border":[[[32.547,46.066],[32.633,46.058],[32.765,46.031],[32.863,46.061],[33.082,46.016],[32.877,46.015],[32.756,46.032],[32.547,46.066]],[[33.2,52.374],[33.509,52.358],[33.483,52.314],[33.56,52.302],[33.827,52.363],[34.052,52.201],[34.116,52.141],[34.062,52.073],[34.094,52.011],[34.259,51.91],[34.245,51.881],[34.415,51.826],[34.438,51.758],[34.4,51.715],[34.08,51.666],[34.308,51.519],[34.221,51.417],[34.338,51.356],[34.231,51.265],[34.662,51.247],[34.717,51.172],[34.835,51.169],[34.98,51.236],[35.15,51.223],[35.123,51.165],[35.189,51.053],[35.406,51.048],[35.324,51.013],[35.325,50.947],[35.4,50.914],[35.412,50.802],[35.488,50.777],[35.46,50.689],[35.496,50.679],[35.393,50.65],[35.425,50.603],[35.39,50.58],[35.58,50.455],[35.626,50.352],[35.739,50.354],[35.832,50.434],[36.067,50.451],[36.16,50.431],[36.297,50.292],[36.434,50.331],[36.586,50.285],[36.56,50.251],[36.648,50.218],[36.87,50.335],[37.153,50.356],[37.491,50.457],[37.472,50.368],[37.636,50.311],[37.64,50.176],[37.755,50.079],[37.923,50.036],[38.033,49.9],[38.217,49.979],[38.179,50.08],[38.313,50.088],[38.35,50.006],[38.488,49.963],[38.647,49.956],[38.686,50.008],[38.694,49.935],[38.901,49.869],[38.93,49.797],[39.18,49.889],[39.285,49.755],[39.61,49.734],[39.659,49.615],[39.808,49.557],[40.136,49.616],[40.169,49.569],[40.038,49.52],[40.029,49.453],[40.195,49.347],[40.222,49.25],[40.031,49.179],[39.938,49.056],[39.694,49.05],[39.664,49.001],[39.752,48.986],[39.827,48.886],[39.993,48.868],[40.035,48.916],[40.079,48.87],[39.976,48.793],[39.8,48.842],[39.661,48.609],[39.851,48.567],[39.846,48.475],[39.947,48.355],[39.841,48.31],[39.915,48.27],[39.99,48.317],[40.02,48.254],[39.941,48.228],[39.833,48.066],[39.882,48.045],[39.776,48.04],[39.823,47.983],[39.794,47.869],[39.738,47.828],[39.52,47.825],[39.383,47.871],[38.842,47.867],[38.789,47.816],[38.773,47.686],[38.663,47.7],[38.616,47.645],[38.457,47.644],[38.311,47.576],[38.302,47.393],[38.221,47.305],[38.335,47.306],[38.331,47.264],[38.234,47.231],[38.23,47.119],[38.149,47.058],[38.09,47.024],[38.135,47.061],[38.065,47.112],[37.575,47.1],[37.52,47.072],[37.498,47.041],[37.475,47.029],[37.44,46.988],[37.335,46.89],[37.308,46.871],[37.321,46.911],[37.236,46.951],[36.968,46.854],[36.898,46.81],[36.816,46.678],[36.766,46.632],[36.829,46.7],[36.81,46.733],[36.615,46.779],[36.372,46.707],[36.307,46.651],[36.268,46.601],[36.252,46.581],[36.226,46.551],[36.176,46.504],[36.113,46.489],[36.222,46.549],[36.253,46.583],[36.252,46.585],[36.271,46.606],[36.279,46.62],[36.282,46.621],[36.287,46.63],[36.29,46.632],[36.289,46.634],[36.293,46.636],[36.296,46.642],[36.272,46.652],[36.295,46.639],[36.27,46.635],[36.277,46.622],[36.258,46.596],[36.195,46.671],[35.907,46.657],[35.445,46.436],[35.193,46.159],[35.139,46.122],[34.983,46.077],[35.038,46.148],[35.213,46.188],[35.275,46.265],[35.103,46.302],[34.846,46.213],[34.81,46.159],[34.853,45.998],[34.974,45.764],[35.27,45.443],[35.464,45.304],[35.718,45.333],[35.85,45.473],[35.874,45.416],[35.979,45.371],[36.126,45.462],[36.344,45.484],[36.596,45.438],[36.646,45.383],[36.479,45.359],[36.494,45.318],[36.417,45.285],[36.402,45.212],[36.453,45.096],[36.375,45.059],[35.838,44.999],[35.696,45.106],[35.497,45.118],[35.387,45.049],[35.425,45.013],[35.357,44.987],[35.384,44.947],[35.263,44.966],[35.082,44.792],[34.965,44.841],[34.723,44.81],[34.46,44.712],[34.347,44.549],[34.168,44.496],[34.126,44.429],[33.738,44.387],[33.598,44.503],[33.487,44.498],[33.379,44.583],[33.602,44.61],[33.51,44.625],[33.534,44.791],[33.613,44.914],[33.511,45.135],[33.391,45.198],[33.26,45.148],[32.911,45.36],[32.755,45.365],[32.652,45.315],[32.498,45.345],[32.48,45.391],[32.584,45.48],[32.83,45.548],[32.822,45.587],[32.898,45.633],[33.141,45.721],[33.157,45.739],[33.166,45.784],[33.171,45.8],[33.179,45.807],[33.238,45.751],[33.614,45.89],[33.683,45.843],[33.679,45.906],[33.759,45.935],[33.691,45.956],[33.618,45.947],[33.642,46.083],[33.605,46.149],[33.511,46.122],[33.569,46.076],[33.495,46.074],[33.505,46.028],[33.421,46.031],[33.33,46.115],[33.315,46.076],[33.286,46.076],[33.283,46.133],[33.202,46.108],[33.224,46.216],[33.135,46.125],[33.032,46.156],[33.028,46.111],[32.767,46.122],[32.543,46.066],[31.647,46.233],[31.578,46.257],[31.536,46.287],[31.517,46.363],[31.565,46.267],[31.677,46.253],[31.797,46.331],[31.807,46.479],[31.713,46.48],[31.709,46.429],[31.493,46.625],[31.164,46.627],[30.748,46.542],[30.752,46.375],[30.482,46.082],[30.222,45.866],[29.607,45.487],[29.648,45.452],[29.781,45.467],[29.757,45.223],[29.686,45.203],[29.651,45.34],[29.427,45.443],[29.238,45.433],[28.964,45.33],[28.94,45.279],[28.798,45.335],[28.752,45.282],[28.791,45.242],[28.719,45.224],[28.339,45.326],[28.279,45.446],[28.211,45.467],[28.247,45.508],[28.306,45.547],[28.427,45.531],[28.428,45.486],[28.515,45.5],[28.492,45.571],[28.544,45.58],[28.481,45.679],[28.519,45.737],[28.709,45.78],[28.697,45.818],[28.786,45.832],[28.757,45.957],[28.979,46.003],[29.004,46.045],[28.95,46.094],[29.068,46.196],[28.949,46.26],[28.994,46.332],[28.93,46.457],[29.235,46.558],[29.247,46.419],[29.207,46.386],[29.241,46.376],[29.324,46.415],[29.35,46.504],[29.397,46.425],[29.448,46.499],[29.603,46.353],[29.677,46.361],[29.66,46.436],[29.734,46.435],[29.741,46.473],[29.891,46.352],[29.938,46.4],[30.089,46.384],[30.164,46.413],[30.023,46.442],[29.987,46.51],[29.936,46.494],[29.876,46.547],[29.945,46.555],[29.949,46.561],[29.974,46.754],[29.935,46.806],[29.969,46.832],[29.905,46.82],[29.884,46.886],[29.749,46.861],[29.719,46.932],[29.556,46.958],[29.628,47.045],[29.612,47.1],[29.53,47.075],[29.495,47.131],[29.581,47.136],[29.574,47.37],[29.427,47.292],[29.318,47.448],[29.245,47.414],[29.242,47.462],[29.19,47.425],[29.191,47.468],[29.157,47.459],[29.19,47.514],[29.116,47.555],[29.234,47.642],[29.204,47.719],[29.275,47.804],[29.199,47.819],[29.281,47.888],[29.202,47.884],[29.174,47.993],[29.07,47.944],[28.925,47.961],[28.839,48.035],[28.834,48.129],[28.569,48.176],[28.503,48.151],[28.49,48.066],[28.421,48.122],[28.427,48.173],[28.305,48.141],[28.369,48.206],[28.352,48.247],[28.207,48.205],[28.176,48.258],[28.088,48.235],[28.071,48.319],[27.953,48.329],[27.762,48.456],[27.622,48.447],[27.594,48.492],[27.447,48.409],[27.32,48.444],[27.286,48.371],[27.128,48.378],[27.085,48.435],[27.014,48.425],[27.047,48.379],[26.995,48.359],[26.775,48.418],[26.709,48.405],[26.824,48.344],[26.817,48.295],[26.682,48.355],[26.621,48.24],[26.333,48.184],[26.185,47.995],[25.311,47.914],[25.23,47.893],[25.115,47.755],[24.883,47.724],[24.828,47.82],[24.706,47.84],[24.573,47.968],[24.436,47.97],[24.228,47.897],[24.008,47.967],[23.863,47.932],[23.771,47.996],[23.529,48.02],[23.494,47.968],[23.174,48.12],[23.09,48.005],[22.927,48.019],[22.947,47.967],[22.896,47.954],[22.836,47.99],[22.882,48.055],[22.825,48.117],[22.59,48.108],[22.57,48.196],[22.489,48.254],[22.384,48.234],[22.318,48.354],[22.24,48.386],[22.265,48.41],[22.137,48.416],[22.171,48.587],[22.34,48.684],[22.384,48.865],[22.477,48.991],[22.545,49.007],[22.553,49.079],[22.892,49.008],[22.89,49.097],[22.707,49.174],[22.748,49.215],[22.715,49.226],[22.747,49.36],[22.641,49.53],[23.28,50.101],[23.709,50.379],[23.997,50.412],[24.07,50.503],[24.075,50.714],[23.957,50.795],[24.146,50.869],[23.97,50.95],[23.857,51.1],[23.869,51.151],[23.648,51.287],[23.703,51.42],[23.616,51.503],[23.677,51.506],[23.604,51.621],[23.678,51.653],[23.783,51.667],[23.913,51.631],[23.881,51.592],[23.996,51.58],[24.319,51.751],[24.297,51.809],[24.389,51.882],[24.955,51.896],[25.192,51.969],[25.41,51.922],[25.78,51.949],[26.043,51.926],[26.191,51.862],[26.395,51.878],[26.396,51.831],[26.467,51.8],[26.692,51.823],[26.791,51.757],[26.948,51.736],[27.201,51.773],[27.208,51.664],[27.273,51.654],[27.24,51.602],[27.503,51.587],[27.55,51.637],[27.723,51.603],[27.663,51.517],[27.753,51.473],[27.849,51.543],[27.836,51.625],[27.975,51.594],[27.939,51.557],[28.044,51.566],[28.261,51.682],[28.255,51.621],[28.353,51.54],[28.469,51.593],[28.658,51.567],[28.683,51.444],[28.736,51.465],[28.752,51.415],[28.819,51.559],[28.999,51.574],[29.117,51.656],[29.252,51.567],[29.321,51.377],[29.495,51.397],[29.537,51.483],[29.58,51.462],[29.707,51.528],[29.793,51.442],[30.181,51.512],[30.345,51.424],[30.335,51.352],[30.539,51.262],[30.654,51.376],[30.584,51.431],[30.585,51.545],[30.506,51.6],[30.579,51.645],[30.561,51.704],[30.625,51.714],[30.651,51.76],[30.612,51.765],[30.707,51.867],[30.94,52.014],[30.95,52.089],[31.14,52.103],[31.254,52.042],[31.432,52.143],[31.867,52.111],[31.96,52.075],[31.914,52.043],[32.096,52.034],[32.368,52.147],[32.325,52.151],[32.324,52.222],[32.4,52.247],[32.376,52.338],[32.55,52.327],[32.701,52.248],[32.833,52.279],[32.902,52.245],[33.2,52.374]]]};

  let cachedData = null;
  let dataPromise = null;
  let activeEngine = null;
  let activeMount = null;
  let activeFsCleanup = null;
  let activeLangUnsub = null;

  function setupFullscreenControl(mountEl, getEngine) {
    const fsBtns = Array.from(mountEl.querySelectorAll("#d25FsBtn, #d25MobileFsBtn"));
    if (!fsBtns.length) return null;
    const EXPAND_PATH = '<path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/>';
    const SHRINK_PATH = '<path d="M6 2v4H2M10 6V2h4M10 14v-4h4M6 10v4H2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/>';

    let isFs = false;
    function syncFsLabels() {
      fsBtns.forEach(btn => {
        const fsTxt = btn.querySelector(".d25-fs-txt");
        if (fsTxt) fsTxt.textContent = isFs ? i18nT("d25.fsExit", "退出") : i18nT("d25.fsEnter", "全屏");
      });
    }
    function applyFs(next) {
      isFs = !!next;
      mountEl.classList.toggle("is-fullscreen", isFs);
      document.documentElement.classList.toggle("d25-fs-lock", isFs);
      document.body.classList.toggle("d25-fs-lock", isFs);
      fsBtns.forEach(btn => {
        btn.classList.toggle("is-on", isFs);
        btn.setAttribute("aria-pressed", isFs ? "true" : "false");
        const fsIco = btn.querySelector(".d25-fs-ico");
        if (fsIco) fsIco.innerHTML = isFs ? SHRINK_PATH : EXPAND_PATH;
      });
      syncFsLabels();
      const eng = getEngine();
      if (eng) requestAnimationFrame(() => eng.resize());
    }
    const onClick = () => applyFs(!isFs);
    const onKeyDown = e => {
      if (isFs && e.key === "Escape") applyFs(false);
    };
    fsBtns.forEach(btn => btn.addEventListener("click", onClick));
    window.addEventListener("keydown", onKeyDown);
    const cleanup = () => {
      if (isFs) applyFs(false);
      fsBtns.forEach(btn => btn.removeEventListener("click", onClick));
      window.removeEventListener("keydown", onKeyDown);
    };
    cleanup.syncLabels = syncFsLabels;
    return cleanup;
  }

  function getRampCssVertical() {
    const stops = RAMP.slice().reverse().map(([t, c]) => `rgb(${c[0]},${c[1]},${c[2]}) ${Math.round((1 - t) * 100)}%`).join(", ");
    return `linear-gradient(180deg, ${stops})`;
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

  let densityScriptPromise = null;
  function loadDensityBundleViaScript() {
    const resolveFromGlobal = async () => {
      if (window.__D25_PACK__) {
        return decodeKmp1(b64ToBytes(window.__D25_PACK__), "density");
      }
      throw new Error("density_data.js loaded without pack");
    };
    if (window.__D25_PACK__) return resolveFromGlobal();
    if (!densityScriptPromise) {
      densityScriptPromise = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "assets/density/density_data.js";
        s.onload = () => resolveFromGlobal().then(resolve, reject);
        s.onerror = () => reject(new Error("Failed to load assets/density/density_data.js"));
        document.head.appendChild(s);
      });
    }
    return densityScriptPromise;
  }

  async function loadDensityData() {
    if (cachedData) return cachedData;
    if (!dataPromise) {
      const fetchPack = (async () => {
        resolveAuthDomain();
        if (window.location.protocol === "file:") {
          return loadDensityBundleViaScript();
        }
        try {
          const r = await fetch("assets/density/pack.bin");
          if (!r.ok) throw new Error("density pack HTTP " + r.status);
          const buf = await r.arrayBuffer();
          return await decodeKmp1(new Uint8Array(buf), "density");
        } catch (err) {
          if (err && err.code === "AUTH_HOST") throw err;
          return loadDensityBundleViaScript();
        }
      })();

      dataPromise = fetchPack.then(payload => {
        const ruCells = payload.ru || [];
        const uaCells = payload.ua || [];
        const ruTotal = ruCells.reduce((acc, c) => acc + (Number(c[2]) || 0), 0);
        const uaTotal = uaCells.reduce((acc, c) => acc + (Number(c[2]) || 0), 0);
        const ratio = uaTotal > 0 ? `1 : ${(ruTotal / uaTotal).toFixed(2)}` : "1 : -";
        cachedData = {
          lmeta: MAP_META.lmeta,
          border: MAP_META.border,
          ru: ruCells,
          ua: uaCells,
          ratio,
          dateEn: formatEnDate(payload.date || "")
        };
        return cachedData;
      });
    }
    return dataPromise;
  }

  function bindToggleSwitch(rootEl, onChange) {
    let mode = "ru";
    const track = rootEl.querySelector("#d25SwitchTrack");
    const sideBtns = rootEl.querySelectorAll(".d25-sw-side");
    if (!track) return;

    function applyMode(next) {
      mode = next === "ua" ? "ua" : "ru";
      track.classList.toggle("is-ru", mode === "ru");
      track.classList.toggle("is-ua", mode === "ua");
      track.setAttribute("aria-checked", mode === "ua" ? "true" : "false");
      sideBtns.forEach(b => b.classList.toggle("is-active", b.dataset.setMode === mode));
      onChange(mode);
    }

    sideBtns.forEach(b => b.addEventListener("click", () => applyMode(b.dataset.setMode)));

    // Support both click and horizontal drag-slide on the pill switch!
    let startX = null, dragged = false;
    track.addEventListener("pointerdown", e => {
      startX = e.clientX;
      dragged = false;
      track.setPointerCapture(e.pointerId);
    });
    track.addEventListener("pointermove", e => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 10) {
        dragged = true;
        if (dx > 10 && mode !== "ua") applyMode("ua");
        else if (dx < -10 && mode !== "ru") applyMode("ru");
      }
    });
    track.addEventListener("pointerup", () => {
      if (startX !== null && !dragged) applyMode(mode === "ru" ? "ua" : "ru");
      startX = null;
    });
    track.addEventListener("pointercancel", () => { startX = null; });
  }

  function buildStageDom(mountEl, ratioStr) {
    mountEl.innerHTML = `
      <div class="d25-stage" id="d25Stage">
        <canvas class="d25-canvas" id="d25Canvas"></canvas>
        <div class="d25-loader hidden" id="d25Loader" data-i18n="d25.loader">${i18nT("d25.loader", "正在加载 2.5D 兵力密度沙盘...")}</div>

        <!-- 左上角：简洁英文数据更新日期 -->
        <div class="d25-hud-date">
          <span class="d25-ratio-accent" aria-hidden="true"></span>
          <span class="d25-date-label" data-i18n="d25.dateLabel">${i18nT("d25.dateLabel", "UPDATED")}</span>
          <span class="d25-date-val" id="d25DateVal">${i18nT("site.loading", "Loading...")}</span>
        </div>

        <!-- 右上角：左侧橙色竖条 + 无边框深色尖角矩形比例栏 -->
        <div class="d25-hud-ratio">
          <span class="d25-ratio-accent" aria-hidden="true"></span>
          <span class="d25-ratio-label" data-i18n="d25.ratioLabel">${i18nT("d25.ratioLabel", "乌军 : 俄军")}</span>
          <span class="d25-ratio-val" id="d25RatioVal">${ratioStr}</span>
        </div>

        <!-- 左下角组合区（统一右上角深色橙条风格）：上=竖直密度色阶 + 下=竖直 LULC 图例，右侧下方=国旗拨动开关 -->
        <div class="d25-bottom-left-cluster">
          <div class="d25-legend-stack">
            <div class="d25-hud-legend">
              <div class="d25-legend-head">
                <span class="d25-legend-accent" aria-hidden="true"></span>
                <span class="d25-legend-title" data-i18n="d25.legendTitle">${i18nT("d25.legendTitle", "兵力密度色阶")}</span>
              </div>
              <div class="d25-legend-body">
                <div class="d25-legend-bar" id="d25LegendBar"></div>
                <div class="d25-legend-ticks">
                  <span data-i18n="d25.tickExtreme">${i18nT("d25.tickExtreme", "极高")}</span>
                  <span data-i18n="d25.tickHigh">${i18nT("d25.tickHigh", "高密度")}</span>
                  <span data-i18n="d25.tickMid">${i18nT("d25.tickMid", "中密度")}</span>
                  <span data-i18n="d25.tickLow">${i18nT("d25.tickLow", "低密度")}</span>
                </div>
              </div>
            </div>
            <div class="d25-lulc-legend">
            <div class="d25-legend-head">
              <span class="d25-legend-accent" aria-hidden="true"></span>
              <span class="d25-legend-title" data-i18n="d25.lulcTitle">${i18nT("d25.lulcTitle", "地表覆盖")}</span>
            </div>
            <div class="d25-lulc-list">
              <div class="d25-lulc-item"><span class="d25-lulc-swatch" style="background:#419BDF"></span><span data-i18n="d25.lulcWater">${i18nT("d25.lulcWater", "水体")}</span></div>
              <div class="d25-lulc-item"><span class="d25-lulc-swatch" style="background:#6eb56f"></span><span data-i18n="d25.lulcForest">${i18nT("d25.lulcForest", "林地")}</span></div>
              <div class="d25-lulc-item"><span class="d25-lulc-swatch" style="background:#f5de89"></span><span data-i18n="d25.lulcCrop">${i18nT("d25.lulcCrop", "耕地")}</span></div>
              <div class="d25-lulc-item"><span class="d25-lulc-swatch" style="background:#ecf1c8"></span><span data-i18n="d25.lulcGrass">${i18nT("d25.lulcGrass", "草地/灌木")}</span></div>
              <div class="d25-lulc-item"><span class="d25-lulc-swatch" style="background:#e04f43"></span><span data-i18n="d25.lulcBuilt">${i18nT("d25.lulcBuilt", "建设用地")}</span></div>
              <div class="d25-lulc-item"><span class="d25-lulc-swatch" style="background:#7A87C6"></span><span data-i18n="d25.lulcWetland">${i18nT("d25.lulcWetland", "湿地植被")}</span></div>
              <div class="d25-lulc-item"><span class="d25-lulc-swatch" style="background:#fdfaad"></span><span data-i18n="d25.lulcBare">${i18nT("d25.lulcBare", "裸地")}</span></div>
            </div>
          </div>
          </div>

          <div class="d25-switch-dock" id="d25Dock">
            <span class="d25-ratio-accent" aria-hidden="true"></span>
          <button type="button" class="d25-sw-side is-ru is-active" data-set-mode="ru" data-i18n="d25.sideRu">${i18nT("d25.sideRu", "俄军")}</button>
          <button type="button" class="d25-sw-track is-ru" id="d25SwitchTrack" role="switch" aria-checked="false" data-i18n-aria="d25.switchAria" aria-label="${i18nT("d25.switchAria", "切换俄军与乌军兵力密度")}">
            <span class="d25-sw-flag d25-sw-flag-ru" aria-hidden="true"></span>
            <span class="d25-sw-flag d25-sw-flag-ua" aria-hidden="true"></span>
            <span class="d25-sw-veil" aria-hidden="true"></span>
            <span class="d25-sw-knob" aria-hidden="true"></span>
          </button>
          <button type="button" class="d25-sw-side is-ua" data-set-mode="ua" data-i18n="d25.sideUa">${i18nT("d25.sideUa", "乌军")}</button>
          </div>
        </div>

        <!-- 右下角：三个图层显示开关（云层 / 边界 / 邻国阴影，统一深色橙条风格；移动端收纳为点击弹出的抽屉） -->
        <div class="d25-layer-dock" id="d25LayerDock">
          <span class="d25-ratio-accent" aria-hidden="true"></span>
          <button type="button" class="d25-layer-btn is-on" data-layer="showClouds" aria-pressed="true"><span class="d25-layer-dot"></span><span data-i18n="d25.layerClouds">${i18nT("d25.layerClouds", "云层")}</span></button>
          <button type="button" class="d25-layer-btn is-on" data-layer="showBorder" aria-pressed="true"><span class="d25-layer-dot"></span><span data-i18n="d25.layerBorder">${i18nT("d25.layerBorder", "边界")}</span></button>
          <button type="button" class="d25-layer-btn is-on" data-layer="showNeighborShadow" aria-pressed="true"><span class="d25-layer-dot"></span><span data-i18n="d25.layerNeighbor">${i18nT("d25.layerNeighbor", "邻国阴影")}</span></button>
          <span class="d25-layer-sep" aria-hidden="true"></span>
          <button type="button" class="d25-fs-btn" id="d25FsBtn" aria-pressed="false" data-i18n-title="d25.fsTitle" title="${i18nT("d25.fsTitle", "切换全屏 / 小屏 (Esc 退出)")}">
            <svg class="d25-fs-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>
            <span class="d25-fs-txt">${i18nT("d25.fsEnter", "全屏")}</span>
          </button>
        </div>

        <!-- 移动端专属：右侧缩放按钮 + 右下角精简动作栏（图例 / 图层 / 全屏） -->
        <div class="d25-zoom-dock" aria-label="Zoom">
          <button type="button" class="d25-zoom-btn" id="d25ZoomInBtn" aria-label="Zoom in">+</button>
          <button type="button" class="d25-zoom-btn" id="d25ZoomOutBtn" aria-label="Zoom out">−</button>
        </div>

        <div class="d25-mobile-actions" id="d25MobileActions">
          <span class="d25-ratio-accent" aria-hidden="true"></span>
          <button type="button" class="d25-mob-btn" id="d25LegendToggleBtn" aria-expanded="false" data-i18n="d25.mobLegend">${i18nT("d25.mobLegend", "图例")}</button>
          <button type="button" class="d25-mob-btn" id="d25LayerToggleBtn" aria-expanded="false" data-i18n="d25.mobLayer">${i18nT("d25.mobLayer", "图层")}</button>
          <button type="button" class="d25-mob-btn d25-mob-fs-btn" id="d25MobileFsBtn" aria-pressed="false">
            <svg class="d25-fs-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>
            <span class="d25-fs-txt">${i18nT("d25.fsEnter", "全屏")}</span>
          </button>
        </div>
      </div>
    `;
    const bar = mountEl.querySelector("#d25LegendBar");
    if (bar) bar.style.background = getRampCssVertical();
  }

  window.Density25DViewer = {
    async mount(mountEl) {
      if (!mountEl) return;
      if (activeEngine && activeMount === mountEl) {
        activeEngine.resize();
        return;
      }
      this.unmount();
      const mySeq = (this._seq = (this._seq || 0) + 1);
      activeMount = mountEl;
      buildStageDom(mountEl, i18nT("site.loading", "加载中..."));
      const loader = mountEl.querySelector("#d25Loader");
      if (loader) loader.classList.remove("hidden");

      try {
        const data = await loadDensityData();
        if (this._seq !== mySeq || activeMount !== mountEl) return;
        if (loader) loader.classList.add("hidden");
        const ratioEl = mountEl.querySelector("#d25RatioVal");
        if (ratioEl) ratioEl.textContent = data.ratio;
        const dateEl = mountEl.querySelector("#d25DateVal");
        if (dateEl) dateEl.textContent = data.dateEn;

        const legendStack = mountEl.querySelector(".d25-legend-stack");
        const layerDock = mountEl.querySelector("#d25LayerDock");
        const legendToggleBtn = mountEl.querySelector("#d25LegendToggleBtn");
        const layerToggleBtn = mountEl.querySelector("#d25LayerToggleBtn");
        const zoomInBtn = mountEl.querySelector("#d25ZoomInBtn");
        const zoomOutBtn = mountEl.querySelector("#d25ZoomOutBtn");

        function closeMobileDrawers() {
          if (legendStack) legendStack.classList.remove("is-mobile-open");
          if (layerDock) layerDock.classList.remove("is-mobile-open");
          if (legendToggleBtn) {
            legendToggleBtn.classList.remove("is-on");
            legendToggleBtn.setAttribute("aria-expanded", "false");
          }
          if (layerToggleBtn) {
            layerToggleBtn.classList.remove("is-on");
            layerToggleBtn.setAttribute("aria-expanded", "false");
          }
        }

        const canvas = mountEl.querySelector("#d25Canvas");
        activeEngine = createEngine(canvas, {
          lmeta: data.lmeta,
          border: data.border,
          ru: data.ru,
          ua: data.ua,
          mapSrc: "assets/density/basemap.webp",
          neighborMaskSrc: "assets/density/neighbor_mask.webp",
          westSrc: "assets/density/wall_west.webp",
          southSrc: "assets/density/wall_south.webp",
          onCanvasInteract: closeMobileDrawers
        });

        bindToggleSwitch(mountEl, nextMode => {
          if (activeEngine) activeEngine.setMode(nextMode);
        });
        mountEl.querySelectorAll(".d25-layer-btn").forEach(btn => {
          btn.addEventListener("click", () => {
            const next = !btn.classList.contains("is-on");
            btn.classList.toggle("is-on", next);
            btn.setAttribute("aria-pressed", next ? "true" : "false");
            if (activeEngine) activeEngine.setLayer(btn.dataset.layer, next);
          });
        });
        if (legendToggleBtn && legendStack) {
          legendToggleBtn.addEventListener("click", e => {
            e.stopPropagation();
            const willOpen = !legendStack.classList.contains("is-mobile-open");
            closeMobileDrawers();
            if (willOpen) {
              legendStack.classList.add("is-mobile-open");
              legendToggleBtn.classList.add("is-on");
              legendToggleBtn.setAttribute("aria-expanded", "true");
            }
          });
        }
        if (layerToggleBtn && layerDock) {
          layerToggleBtn.addEventListener("click", e => {
            e.stopPropagation();
            const willOpen = !layerDock.classList.contains("is-mobile-open");
            closeMobileDrawers();
            if (willOpen) {
              layerDock.classList.add("is-mobile-open");
              layerToggleBtn.classList.add("is-on");
              layerToggleBtn.setAttribute("aria-expanded", "true");
            }
          });
        }
        if (zoomInBtn) {
          zoomInBtn.addEventListener("click", () => { if (activeEngine) activeEngine.zoomBy(1.26); });
        }
        if (zoomOutBtn) {
          zoomOutBtn.addEventListener("click", () => { if (activeEngine) activeEngine.zoomBy(0.79); });
        }
        activeFsCleanup = setupFullscreenControl(mountEl, () => activeEngine);
        if (window.SiteI18n && window.SiteI18n.onChange) {
          activeLangUnsub = window.SiteI18n.onChange(() => {
            if (activeMount !== mountEl) return;
            window.SiteI18n.applyDom(mountEl);
            if (activeFsCleanup && activeFsCleanup.syncLabels) activeFsCleanup.syncLabels();
            if (activeEngine) activeEngine.resize();
          });
        }
      } catch (err) {
        if (loader) loader.textContent = (err && err.code === "AUTH_HOST") ? i18nT("d25.errAuth", "当前域名未授权访问地图数据") : i18nT("d25.errLoad", "2.5D 沙盘数据加载失败");
        console.error("[Density25DViewer]", err);
      }
    },
    unmount() {
      this._seq = (this._seq || 0) + 1;
      if (activeLangUnsub) {
        activeLangUnsub();
        activeLangUnsub = null;
      }
      if (activeFsCleanup) {
        activeFsCleanup();
        activeFsCleanup = null;
      }
      if (activeEngine) {
        activeEngine.destroy();
        activeEngine = null;
      }
      activeMount = null;
    }
  };
})();
