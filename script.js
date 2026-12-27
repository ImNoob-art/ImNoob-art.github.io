// ================= 0. 运行与内存优化配置 =================
// 严格遵守“不打开具体地图绝不加载大图”：
// 总览页与时间轴默认 0 KB 地图流量，仅在点开具体某天地图时按需加载当前这 1 张图，并用视口 Canvas 控制显存。
const SITE_CONFIG = {
    assetBase: "",

    // 若后续生成了离线缩略图 thumbs/ 或预览图 previews/，将对应开关改为 true 即可启用
    usePrebuiltThumbs: false,
    usePrebuiltPreviews: false,
    thumbDir: "thumbs",
    previewDir: "previews",
    mapDir: "maps",
    prebuiltExt: "webp",

    // Canvas 渲染显存上限控制（防止 20MB 超大 JPEG 触发 GPU 纹理分片抖动与卡顿；移动端自动下调保护 iOS Safari 显存）
    normalMaxBitmapWidth: 2048,
    zoomMaxBitmapWidth: 4096,
    mobileNormalMaxBitmapWidth: 1600,
    mobileZoomMaxBitmapWidth: 2880
};

const IS_TOUCH_DEVICE = (() => {
    try {
        return (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
            ("ontouchstart" in window) ||
            (navigator.maxTouchPoints > 0);
    } catch (_) {
        return false;
    }
})();

function isMobileViewport() {
    return window.innerWidth <= 860 || (IS_TOUCH_DEVICE && Math.min(window.innerWidth, window.innerHeight) <= 860);
}

// ================= 1. 分类模组专属数据结构（已修复 7 处缺失与 1 处重复） =================
const mapProjectData = [
    {
        category: "兵力密度/兵力热力图",
        desc: "这里是定量化兵力配置图，采用不同公里网格进行离散化兵力统计与叠加显示。你可以明显看出哪些区域是某一方的兵力集中重点，又有哪些区域的兵力明显不足。",
        items: [
            {
                id: "xiao",
                name: "兵力密度 俄乌 (5km)",
                desc: "俄乌两军兵力密度图,单位格子长度为5km。",
                history: ["2026-12-1","2026-11-15",
                          "2026-11-1","2026-10-15", "2026-10-1", "2026-9-14",
                          "2026-9-1", "2026-8-15", "2026-8-1", "2026-7-16",
                          "2026-7-8", "2026-7-1", "2026-6-28", "2026-6-24",
                          "2026-6-20", "2026-6-16", "2026-6-12", "2026-6-8",
                          "2026-6-4", "2026-6-1", "2026-5-29", "2026-5-16",
                          "2026-4-18", "2026-3-16", "2026-2-27", "2026-2-2"]
            },
            {
                id: "zhong",
                name: "兵力密度 俄乌 (10km)",
                desc: "俄乌两军兵力密度图,单位格子长度为10km。图中俄乌双方格子会出现叠加的情况具体内容请看对应方的具体情况",
                history: ["2026-12-1","2026-11-15",
                          "2026-11-1","2026-10-15", "2026-10-1", "2026-9-14",
                          "2026-9-1", "2026-8-15", "2026-8-1", "2026-7-16",
                          "2026-7-8", "2026-7-1", "2026-6-28", "2026-6-24",
                          "2026-6-20", "2026-6-16", "2026-6-12", "2026-6-8",
                          "2026-6-4", "2026-6-1", "2026-5-29", "2026-5-16",
                          "2026-4-18"]
            },
            {
                id: "RUzhong",
                name: "兵力密度 俄军 (10km)",
                desc: "俄军兵力密度图,单位格子长度为10km。",
                history: ["2026-12-1","2026-11-15",
                          "2026-11-1","2026-10-15", "2026-10-1", "2026-9-14",
                          "2026-9-1", "2026-8-15", "2026-8-1", "2026-7-16",
                          "2026-7-8", "2026-7-1", "2026-6-28", "2026-6-24",
                          "2026-6-20", "2026-6-16", "2026-6-12", "2026-6-8",
                          "2026-6-4", "2026-6-1", "2026-5-29", "2026-5-16",
                          "2026-4-18", "2026-3-16", "2026-2-27", "2026-2-2"]
            },
            {
                id: "RUfull",
                name: "兵力密度 俄军 (full)",
                desc: "月底或月中更新的俄军兵力密度图,单位格子长度为10km。",
                history: ["2026-12-1","2026-11-15","2026-11-1","2026-10-15", "2026-10-1",
                          "2026-9-14", "2026-9-1", "2026-8-15", "2026-8-1",
                          "2026-7-16", "2026-7-1", "2026-6-16", "2026-6-1",
                          "2026-5-16", "2026-4-18", "2026-2-2", "2025-1-1",
                          "2024-10-1", "2024-8-1", "2024-6-1", "2024-1-1"]
            },
            {
                id: "UAzhong",
                name: "兵力密度 乌军 (10km)",
                desc: "乌军兵力密度图,单位格子长度为10km。",
                history: ["2026-12-1","2026-11-15",
                          "2026-11-1","2026-10-15", "2026-10-1", "2026-9-14",
                          "2026-9-1", "2026-8-15", "2026-8-1", "2026-7-16",
                          "2026-7-8", "2026-7-1", "2026-6-28", "2026-6-24",
                          "2026-6-20", "2026-6-16", "2026-6-12", "2026-6-8",
                          "2026-6-4", "2026-6-1", "2026-5-29", "2026-5-16",
                          "2026-4-18", "2026-3-16", "2026-2-27", "2026-2-2"]
            },
            {
                id: "UAfull",
                name: "兵力密度 乌军 (full)",
                desc: "月底或月中更新的乌军兵力密度图,单位格子长度为10km。",
                history: ["2026-12-1","2026-11-15","2026-11-1","2026-10-15",
                          "2026-10-1", "2026-9-14", "2026-9-1", "2026-8-15",
                          "2026-8-1", "2026-7-16", "2026-7-1", "2026-6-16",
                          "2026-6-1"]
            }
        ]
    },
    {
        category: "前线态势",
        desc: "包含 2.5D 俄乌番号兵棋沙盘与具体前线图集，以及北方、顿涅茨克与南方方向的总体战线演变。",
        items: [
            {
                id: "north",
                name: "北方",
                desc: "哈尔科夫及周边边界区域最新战势跟踪图。",
                history: ["2026-9-1", "2026-8-1", "2026-7-1", "2026-6-1", "2026-5-1",
                          "2026-4-1", "2026-3-1", "2026-2-1", "2026-1-1",
                          "2025-12-1", "2025-11-1", "2025-10-01", "2025-9-3"]
            },
            {
                id: "donbas",
                name: "顿涅茨克",
                desc: "顿涅茨克防御动态。",
                history: ["2026-9-1", "2026-8-1", "2026-7-1", "2026-6-1", "2026-1-1", "2025-9-3"]
            },
            {
                id: "south",
                name: "南方",
                desc: "扎波罗热和第聂伯罗比得罗夫斯克(亚历山德里夫卡)的局势动态。",
                history: ["2026-9-1", "2026-8-1", "2026-7-1", "2026-6-1", "2026-1-1", "2025-11-1"]
            },
            {
                id: "Kostiantynivka",
                name: "康斯坦丁尼夫卡",
                desc: "不定期更新的康斯坦丁尼夫卡方向态势图。负责该方向防御的乌军军团为19军。",
                history: ["2026-9-11", "2026-7-11", "2026-7-6", "2026-6-29", "2026-6-5"]
            },
            {
                id: "Oleksandrivka",
                name: "亚历山德里夫卡",
                desc: "或叫第聂伯罗比得罗夫斯克方向，不定期更新。联合快速反应部队（突击部队）、20军团、8快速反应军团、9军团部署在该方向。",
                history: ["2026-12-25","2026-10-28", "2026-8-13", "2026-7-18", "2026-7-6", "2026-7-4", "2026-6-26", "2026-6-15", "2026-6-5"]
            },
            {
                id: "Zaporizhzhia",
                name: "扎波罗热",
                desc: "扎波罗热州战场态势图，17军为当地的主要防御军团。不定期更新。",
                history: ["2026-12-25","2026-10-28", "2026-9-3", "2026-7-16", "2026-7-15", "2026-7-14", "2026-7-2", "2026-6-27", "2026-6-17", "2026-6-11", "2026-6-5"]
            },
            {
                id: "Lyman",
                name: "红利曼",
                desc: "红利曼周边战场态势图。防守此区域的军团为3军团。不定期更新。",
                history: ["2026-9-8", "2026-9-5", "2026-8-27", "2026-8-13", "2026-7-11", "2026-7-6", "2026-7-4", "2026-7-2", "2026-6-26", "2026-6-14", "2026-6-11"]
            },
            {
                id: "Kupiansk",
                name: "库普扬斯克",
                desc: "库普扬斯克周边战场态势图，10军和2军下属的搜打集群部署在该地。不定期更新该方向的局势。",
                history: ["2026-10-28", "2026-9-5", "2026-8-11", "2026-7-8", "2026-7-1", "2026-6-26"]
            },
            {
                id: "Dobropillia",
                name: "多布罗皮利亚",
                desc: "多布罗皮利亚方向的态势图。7快速反应军团和1亚速军团部署在该方向。不定期更新该方向的局势。",
                history: ["2026-10-28", "2026-9-1", "2026-8-11", "2026-7-3"]
            },
            {
                id: "Sumy",
                name: "苏梅市",
                desc: "苏梅市北部和东部边境地区，8军下属的库尔斯克集群和18军部署在苏梅市北部，14军团部署在东部。不定期更新该方向的局势。",
                history: ["2026-10-7", "2026-7-2"]
            },
            {
                id: "VelykyiBurluk",
                name: "大布尔卢克",
                desc: "哈尔科夫州边境东北角，16军团以及14军团的部分兵力部署在该地。不定期更新该方向的局势。",
                history: ["2026-10-28", "2026-10-6", "2026-9-11", "2026-8-5", "2026-7-31"]
            }
        ]
    },
    {
        category: "地图实验室",
        desc: "关于制图显示风格、自动化数据处理的测试沙盒。",
        items: [
            {
                id: "Lab1",
                name: "风格",
                desc: "不同的战线风格、乌军军团和指挥链的相关内容",
                history: ["2026-7-21", "2026-7-20", "2026-7-4", "2026-6-20", "2026-6-8", "2026-6-7", "2026-6-6", "2026-3-24"]
            }
        ]
    }
];

// ================= 2. 路径与日期工具 =================
function assetUrl(relativePath) {
    if (!SITE_CONFIG.assetBase) return relativePath;
    const encoded = relativePath.split("/").map(encodeURIComponent).join("/");
    return `${SITE_CONFIG.assetBase}${encoded}`;
}

function getOriginalMapUrl(frontId, dateStr) {
    return assetUrl(`${SITE_CONFIG.mapDir}/${frontId}/${dateStr}.jpeg`);
}

function getPrebuiltThumbUrl(frontId, dateStr) {
    return assetUrl(`${SITE_CONFIG.thumbDir}/${frontId}/${dateStr}.${SITE_CONFIG.prebuiltExt}`);
}

function getPrebuiltPreviewUrl(frontId, dateStr) {
    return assetUrl(`${SITE_CONFIG.previewDir}/${frontId}/${dateStr}.${SITE_CONFIG.prebuiltExt}`);
}

function parseDateValue(dateStr) {
    const parts = String(dateStr).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
    return parts[0] * 10000 + parts[1] * 100 + parts[2];
}

function tStr(key, params) {
    return (window.SiteI18n && window.SiteI18n.t) ? window.SiteI18n.t(key, params) : key;
}

function getFrontDisplay(front) {
    return (window.SiteI18n && window.SiteI18n.getFrontMeta)
        ? window.SiteI18n.getFrontMeta(front)
        : { name: front.name, desc: front.desc };
}

function formatSiteDate(dateStr) {
    if (window.SiteI18n && window.SiteI18n.formatDate) return window.SiteI18n.formatDate(dateStr);
    const parts = String(dateStr).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
    return `${parts[0]}年${parts[1]}月${parts[2]}日`;
}

function getLatestUpdateDate() {
    let bestStr = "";
    let bestVal = 0;
    mapProjectData.forEach(cat => {
        cat.items.forEach(front => {
            front.history.forEach(dateStr => {
                const val = parseDateValue(dateStr);
                if (val > bestVal) {
                    bestVal = val;
                    bestStr = dateStr;
                }
            });
        });
    });
    return bestStr;
}

function findFrontById(frontId) {
    for (const cat of mapProjectData) {
        for (const item of cat.items) {
            if (item.id === frontId) return item;
        }
    }
    return null;
}

function getChronologicalDates(front) {
    return Array.from(new Set(front.history)).sort((a, b) => parseDateValue(a) - parseDateValue(b));
}

// ================= 3. 零卡顿单图 Canvas 视口渲染与显存回收引擎 =================
const CanvasMapViewer = (() => {
    const canvas = document.getElementById("mapCanvas");
    const ctx = canvas.getContext("2d", { alpha: false });
    const fallbackImg = document.getElementById("fallbackMapImg");
    const viewerWindow = document.getElementById("zoomWindow");
    const loaderEl = document.getElementById("viewerLoader");
    const zoomResetBtn = document.getElementById("zoomResetBtn");
    const openRawLink = document.getElementById("openRawLink");

    const canUseCanvasEngine =
        typeof createImageBitmap === "function" &&
        typeof fetch === "function" &&
        window.location.protocol !== "file:";

    let activeController = null;
    let currentBlob = null;
    let currentBitmap = null;
    let currentBitmapMaxW = 0;
    let currentLoadToken = 0;

    let scale = 1;
    let translateX = 0;
    let translateY = 0;
    const MIN_SCALE = 1;
    const MAX_SCALE = 8;

    let rafId = 0;
    let isFallbackMode = false;

    function getEffectiveDpr() {
        const raw = window.devicePixelRatio || 1;
        return isMobileViewport() ? Math.min(raw, 1.5) : Math.min(raw, 2);
    }

    function getBitmapCap(wantZoomRes) {
        if (isMobileViewport()) {
            return wantZoomRes ? SITE_CONFIG.mobileZoomMaxBitmapWidth : SITE_CONFIG.mobileNormalMaxBitmapWidth;
        }
        return wantZoomRes ? SITE_CONFIG.zoomMaxBitmapWidth : SITE_CONFIG.normalMaxBitmapWidth;
    }

    function syncCanvasSize() {
        const rect = viewerWindow.getBoundingClientRect();
        const dpr = getEffectiveDpr();
        const w = Math.max(1, Math.round(rect.width * dpr));
        const h = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
    }

    function scheduleRender() {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
            rafId = 0;
            renderFrame();
        });
    }

    function renderFrame() {
        if (isFallbackMode) {
            fallbackImg.style.transform = `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`;
            updateZoomBadge();
            return;
        }
        syncCanvasSize();
        const cw = canvas.width;
        const ch = canvas.height;
        ctx.fillStyle = "#0b0d0e";
        ctx.fillRect(0, 0, cw, ch);

        if (!currentBitmap) return;

        const dpr = getEffectiveDpr();
        const iw = currentBitmap.width;
        const ih = currentBitmap.height;

        const fitScale = Math.min(cw / iw, ch / ih);
        const drawW = iw * fitScale * scale;
        const drawH = ih * fitScale * scale;
        const drawX = (cw - drawW) / 2 + translateX * dpr;
        const drawY = (ch - drawH) / 2 + translateY * dpr;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(currentBitmap, drawX, drawY, drawW, drawH);
        updateZoomBadge();
    }

    function updateZoomBadge() {
        if (isMaxZoom) {
            zoomResetBtn.textContent = tStr("detail.resetZoom", { pct: Math.round(scale * 100) });
            zoomResetBtn.classList.remove("hidden");
            openRawLink.classList.remove("hidden");
        } else {
            zoomResetBtn.classList.add("hidden");
            openRawLink.classList.add("hidden");
        }
    }

    function resetTransform() {
        scale = 1;
        translateX = 0;
        translateY = 0;
        scheduleRender();
    }

    function zoomAtPoint(nextScale, clientX, clientY) {
        const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, nextScale));
        if (clamped === scale) return;

        const rect = viewerWindow.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = clientX - cx;
        const dy = clientY - cy;
        const ratio = clamped / scale;

        translateX = dx - (dx - translateX) * ratio;
        translateY = dy - (dy - translateY) * ratio;
        scale = clamped;

        if (scale === 1) {
            translateX = 0;
            translateY = 0;
        }
        scheduleRender();
    }

    function panBy(nextTx, nextTy) {
        translateX = nextTx;
        translateY = nextTy;
        scheduleRender();
    }

    function getTransform() {
        return { scale, translateX, translateY };
    }

    async function decodeBlobWithCap(blob, maxWidth) {
        try {
            return await createImageBitmap(blob, {
                resizeWidth: maxWidth,
                resizeQuality: "high"
            });
        } catch (_) {
            return await createImageBitmap(blob);
        }
    }

    function releaseBitmapOnly() {
        if (currentBitmap) {
            currentBitmap.close();
            currentBitmap = null;
            currentBitmapMaxW = 0;
        }
    }

    function releaseAll() {
        currentLoadToken++;
        if (activeController) {
            activeController.abort();
            activeController = null;
        }
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
        releaseBitmapOnly();
        currentBlob = null;
        fallbackImg.removeAttribute("src");
        fallbackImg.classList.add("hidden");
        canvas.classList.remove("hidden");
        canvas.width = 0;
        canvas.height = 0;
        loaderEl.classList.add("hidden");
    }

    async function loadMap(frontId, dateStr, wantZoomRes) {
        const token = ++currentLoadToken;
        if (activeController) activeController.abort();
        const controller = new AbortController();
        activeController = controller;

        const originalUrl = getOriginalMapUrl(frontId, dateStr);
        openRawLink.href = originalUrl;

        const fetchUrl =
            !wantZoomRes && SITE_CONFIG.usePrebuiltPreviews
                ? getPrebuiltPreviewUrl(frontId, dateStr)
                : originalUrl;

        resetTransform();
        loaderEl.textContent = tStr("detail.loading");
        loaderEl.classList.remove("hidden");

        releaseBitmapOnly();
        currentBlob = null;
        if (canvas.width > 0 && canvas.height > 0) {
            ctx.fillStyle = "#0b0d0e";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        if (!canUseCanvasEngine) {
            isFallbackMode = true;
            canvas.classList.add("hidden");
            fallbackImg.classList.remove("hidden");
            fallbackImg.onload = () => {
                if (token !== currentLoadToken) return;
                loaderEl.classList.add("hidden");
                scheduleRender();
            };
            fallbackImg.onerror = () => {
                if (token !== currentLoadToken) return;
                loaderEl.textContent = tStr("detail.loadFailNet");
            };
            fallbackImg.src = fetchUrl;
            return;
        }

        isFallbackMode = false;
        canvas.classList.remove("hidden");
        fallbackImg.classList.add("hidden");

        try {
            const resp = await fetch(fetchUrl, { signal: controller.signal });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const blob = await resp.blob();
            if (token !== currentLoadToken || controller.signal.aborted) return;

            currentBlob = blob;
            const capWidth = getBitmapCap(wantZoomRes);

            const bmp = await decodeBlobWithCap(blob, capWidth);
            if (token !== currentLoadToken || controller.signal.aborted) {
                bmp.close();
                return;
            }

            releaseBitmapOnly();
            currentBitmap = bmp;
            currentBitmapMaxW = capWidth;
            loaderEl.classList.add("hidden");
            scheduleRender();
        } catch (err) {
            if (err && err.name === "AbortError") return;
            if (token !== currentLoadToken) return;
            isFallbackMode = true;
            canvas.classList.add("hidden");
            fallbackImg.classList.remove("hidden");
            fallbackImg.onload = () => {
                if (token === currentLoadToken) loaderEl.classList.add("hidden");
            };
            fallbackImg.onerror = () => {
                if (token === currentLoadToken) loaderEl.textContent = tStr("detail.loadFail");
            };
            fallbackImg.src = originalUrl;
        }
    }

    async function upgradeForZoomMode(frontId, dateStr) {
        if (isFallbackMode) {
            scheduleRender();
            return;
        }
        const targetZoomCap = getBitmapCap(true);
        if (currentBitmapMaxW >= targetZoomCap) {
            scheduleRender();
            return;
        }

        const token = currentLoadToken;
        if (!currentBlob || SITE_CONFIG.usePrebuiltPreviews) {
            await loadMap(frontId, dateStr, true);
            return;
        }

        loaderEl.textContent = tStr("detail.upgrading");
        loaderEl.classList.remove("hidden");
        try {
            const hiBmp = await decodeBlobWithCap(currentBlob, targetZoomCap);
            if (token !== currentLoadToken) {
                hiBmp.close();
                return;
            }
            releaseBitmapOnly();
            currentBitmap = hiBmp;
            currentBitmapMaxW = targetZoomCap;
            loaderEl.classList.add("hidden");
            scheduleRender();
        } catch (_) {
            loaderEl.classList.add("hidden");
            scheduleRender();
        }
    }

    async function downgradeFromZoomMode() {
        resetTransform();
        const targetNormalCap = getBitmapCap(false);
        if (isFallbackMode || !currentBlob || currentBitmapMaxW <= targetNormalCap) {
            scheduleRender();
            return;
        }
        const token = currentLoadToken;
        try {
            const normalBmp = await decodeBlobWithCap(currentBlob, targetNormalCap);
            if (token !== currentLoadToken) {
                normalBmp.close();
                return;
            }
            releaseBitmapOnly();
            currentBitmap = normalBmp;
            currentBitmapMaxW = targetNormalCap;
            scheduleRender();
        } catch (_) {
            scheduleRender();
        }
    }

    function handleViewportChange() {
        if (currentBitmap || isFallbackMode) scheduleRender();
    }
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("orientationchange", () => setTimeout(handleViewportChange, 120));
    if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", handleViewportChange);
    }

    return {
        loadMap,
        upgradeForZoomMode,
        downgradeFromZoomMode,
        resetTransform,
        zoomAtPoint,
        panBy,
        getTransform,
        scheduleRender,
        releaseAll
    };
})();

// ================= 4. 全局状态与 DOM 捕获 =================
const DENSITY_CATEGORY_NAME = "兵力密度/兵力热力图";
const DENSITY_FRONT_IDS = new Set(["xiao", "zhong", "RUzhong", "RUfull", "UAzhong", "UAfull"]);
function isDensityFront(front) { return !!(front && DENSITY_FRONT_IDS.has(front.id)); }

const FRONTLINE_CATEGORY_NAME = "前线态势";
const FRONTLINE_FRONT_IDS = new Set([
    "Kostiantynivka", "Oleksandrivka", "Zaporizhzhia", "Lyman",
    "Kupiansk", "Dobropillia", "Sumy", "VelykyiBurluk"
]);
function isFrontlineFront(front) { return !!(front && FRONTLINE_FRONT_IDS.has(front.id)); }

let currentView = "menu"; // "menu" | "density" | "frontline" | "detail"
let activeFront = null;
let activeDates = [];
let activeMapIndex = 0;

let isMaxZoom = false;
let isPointerDown = false;
let hasMovedDuringDrag = false;
let dragStartX = 0, dragStartY = 0;
let originTx = 0, originTy = 0;
let pinchStartDist = 0;
let pinchStartScale = 1;
let pinchPrevMidX = 0, pinchPrevMidY = 0;
let swipeStartX = 0, swipeStartY = 0, swipeActive = false;
let lastTouchTapTs = 0, lastTouchTapX = 0, lastTouchTapY = 0;
let suppressNextClickTs = 0;

const topBrandHome = document.getElementById("topBrandHome");
const liveDateEl = document.getElementById("liveDate");
const crumbHome = document.getElementById("crumbHome");
const crumbSep = document.getElementById("crumbSep");
const crumbDetail = document.getElementById("crumbDetail");
const siteGlobalIntro = document.getElementById("siteGlobalIntro");

const gridView = document.getElementById("gridView");
const densityView = document.getElementById("densityView");
const density25dMount = document.getElementById("density25dMount");
const densityFoldersGrid = document.getElementById("densityFoldersGrid");
const densityBackBtn = document.getElementById("densityBackBtn");
const frontlineView = document.getElementById("frontlineView");
const frontline25dMount = document.getElementById("frontline25dMount");
const frontlineFoldersGrid = document.getElementById("frontlineFoldersGrid");
const frontlineBackBtn = document.getElementById("frontlineBackBtn");
const detailView = document.getElementById("detailView");
const frontTitle = document.getElementById("frontTitle");
const mapMetaBadge = document.getElementById("mapMetaBadge");
const galleryTrack = document.getElementById("galleryTrack");
const backBtn = document.getElementById("backBtn");
const prevMapBtn = document.getElementById("prevMap");
const nextMapBtn = document.getElementById("nextMap");
const zoomWindow = document.getElementById("zoomWindow");
const zoomToggleBtn = document.getElementById("zoomToggleBtn");
const zoomResetBtn = document.getElementById("zoomResetBtn");

// ================= 4.5 专题访问统计埋点（51.LA V6） =================
const TopicTracker = (() => {
    let lastTopicKey = "";
    let lastMapKey = "";

    function getFrontSection(front) {
        if (!front) return "其他";
        if (isDensityFront(front)) return "兵力密度图集";
        if (isFrontlineFront(front)) return "具体前线";
        for (const cat of mapProjectData) {
            if (cat.items.some(item => item.id === front.id)) {
                return cat.category === FRONTLINE_CATEGORY_NAME ? "总体态势" : cat.category;
            }
        }
        return "其他";
    }

    function send(eventId, params) {
        if (window.SiteAnalytics && typeof window.SiteAnalytics.track === "function") {
            window.SiteAnalytics.track(eventId, params);
        }
    }

    function trackView(topicKey, section, topicId, topicName) {
        if (topicKey === lastTopicKey) return;
        lastTopicKey = topicKey;
        if (!topicKey.startsWith("detail:")) {
            lastMapKey = "";
        }
        send("topic_view", {
            section,
            topic_id: topicId,
            topic_name: topicName
        });
    }

    function trackMapDate(front, dateStr) {
        if (!front || !dateStr) return;
        const section = getFrontSection(front);
        trackView(`detail:${front.id}`, section, front.id, front.name);
        const mapKey = `${front.id}@${dateStr}`;
        if (mapKey === lastMapKey) return;
        lastMapKey = mapKey;
        send("map_date_view", {
            section,
            topic_id: front.id,
            topic_name: front.name,
            map_date: dateStr
        });
    }

    function trackZoomOpen(front, dateStr) {
        if (!front || !dateStr) return;
        send("map_zoom_open", {
            section: getFrontSection(front),
            topic_id: front.id,
            topic_name: front.name,
            map_date: dateStr
        });
    }

    return { trackView, trackMapDate, trackZoomOpen };
})();

function updateLiveDateLabel() {
    const latestDate = getLatestUpdateDate();
    liveDateEl.textContent = latestDate
        ? tStr("site.updatedPrefix", { date: formatSiteDate(latestDate) })
        : tStr("site.mapGallery");
}

function updateDetailBackLabel(front) {
    if (!front) return;
    if (isDensityFront(front)) {
        backBtn.textContent = tStr("detail.backDensity");
    } else if (isFrontlineFront(front)) {
        backBtn.textContent = tStr("detail.backFrontline");
    } else {
        backBtn.textContent = tStr("detail.backOverview");
    }
}

function refreshLanguageUi() {
    updateLiveDateLabel();
    renderGridOverviewOnce();

    if (currentView === "menu") {
        document.title = tStr("site.docTitleShort");
    } else if (currentView === "density") {
        crumbDetail.textContent = tStr("crumb.density");
        document.title = tStr("site.densityDocTitle");
    } else if (currentView === "frontline") {
        crumbDetail.textContent = tStr("crumb.frontline");
        document.title = tStr("site.frontlineDocTitle");
    } else if (currentView === "detail" && activeFront) {
        const disp = getFrontDisplay(activeFront);
        updateDetailBackLabel(activeFront);
        crumbDetail.textContent = disp.name;
        frontTitle.textContent = disp.name;
        const currentDate = activeDates[activeMapIndex] || "";
        document.title = tStr("site.detailDocTitle", { name: disp.name, date: currentDate });
        updateZoomToggleLabel();
        if (isMaxZoom) {
            const { scale } = CanvasMapViewer.getTransform();
            zoomResetBtn.textContent = tStr("detail.resetZoom", { pct: Math.round(scale * 100) });
        }
    }
}

// ================= 5. 初始化与 Hash 路由（支持 #/menu <-> #/detail/<id>/<date>） =================
function init() {
    updateLiveDateLabel();

    renderGridOverviewOnce();
    setupEventListeners();
    if (window.SiteI18n && window.SiteI18n.onChange) {
        window.SiteI18n.onChange(refreshLanguageUi);
    }
    handleRouteFromHash();
    if (window.SiteAnalytics && typeof window.SiteAnalytics.onAppReady === "function") {
        window.SiteAnalytics.onAppReady();
    }
}

function navigateHash(hashStr) {
    if (window.location.hash !== hashStr) {
        window.location.hash = hashStr;
    } else {
        handleRouteFromHash();
    }
}

function handleRouteFromHash() {
    const raw = window.location.hash.replace(/^#\/?/, "");
    if (!raw || raw === "menu") {
        showOverviewView(false);
        return;
    }
    if (raw === "density") {
        showDensityView(false);
        return;
    }
    if (raw === "frontline") {
        showFrontlineView(false);
        return;
    }
    const parts = raw.split("/").map(decodeURIComponent);
    if (parts[0] === "detail" && parts[1]) {
        const front = findFrontById(parts[1]);
        if (front) {
            showDetailView(front, parts[2] || null, false);
            return;
        }
    }
    showOverviewView(false);
}

// ================= 6. 总览 / 详情视图切换 =================
function showOverviewView(syncHash = true) {
    if (isMaxZoom) setMaxZoomMode(false);
    // 离开详情页或 2.5D 页时立刻释放地图位图、Blob 与 Canvas 内存
    CanvasMapViewer.releaseAll();
    if (window.Density25DViewer) window.Density25DViewer.unmount();
    if (window.Frontline25DViewer) window.Frontline25DViewer.unmount();

    currentView = "menu";
    activeFront = null;
    activeDates = [];

    detailView.classList.add("hidden");
    if (densityView) densityView.classList.add("hidden");
    if (frontlineView) frontlineView.classList.add("hidden");
    gridView.classList.remove("hidden");
    siteGlobalIntro.classList.remove("hidden");

    crumbHome.classList.add("active");
    crumbSep.classList.add("hidden");
    crumbDetail.classList.add("hidden");

    document.title = tStr("site.docTitleShort");
    TopicTracker.trackView("menu", "总览", "menu", "总览页");
    if (syncHash) navigateHash("#/menu");
}

function showDensityView(syncHash = true) {
    if (isMaxZoom) setMaxZoomMode(false);
    CanvasMapViewer.releaseAll();
    if (window.Frontline25DViewer) window.Frontline25DViewer.unmount();

    currentView = "density";
    activeFront = null;
    activeDates = [];

    gridView.classList.add("hidden");
    if (frontlineView) frontlineView.classList.add("hidden");
    detailView.classList.add("hidden");
    siteGlobalIntro.classList.add("hidden");
    if (densityView) densityView.classList.remove("hidden");

    crumbHome.classList.remove("active");
    crumbSep.classList.remove("hidden");
    crumbDetail.classList.remove("hidden");
    crumbDetail.textContent = tStr("crumb.density");
    crumbDetail.classList.add("active");

    document.title = tStr("site.densityDocTitle");
    TopicTracker.trackView("density", "兵力密度", "density_25d", "兵力密度2.5D沙盘");
    if (window.Density25DViewer && density25dMount) {
        window.Density25DViewer.mount(density25dMount);
    }
    if (syncHash) navigateHash("#/density");
}

function showFrontlineView(syncHash = true) {
    if (isMaxZoom) setMaxZoomMode(false);
    CanvasMapViewer.releaseAll();
    if (window.Density25DViewer) window.Density25DViewer.unmount();

    currentView = "frontline";
    activeFront = null;
    activeDates = [];

    gridView.classList.add("hidden");
    if (densityView) densityView.classList.add("hidden");
    detailView.classList.add("hidden");
    siteGlobalIntro.classList.add("hidden");
    if (frontlineView) frontlineView.classList.remove("hidden");

    crumbHome.classList.remove("active");
    crumbSep.classList.remove("hidden");
    crumbDetail.classList.remove("hidden");
    crumbDetail.textContent = tStr("crumb.frontline");
    crumbDetail.classList.add("active");

    document.title = tStr("site.frontlineDocTitle");
    TopicTracker.trackView("frontline", "前线态势", "frontline_25d", "兵棋2.5D展示与图集");
    if (window.Frontline25DViewer && frontline25dMount) {
        window.Frontline25DViewer.mount(frontline25dMount);
    }
    if (syncHash) navigateHash("#/frontline");
}

function showDetailView(front, targetDate = null, syncHash = true) {
    if (window.Density25DViewer) window.Density25DViewer.unmount();
    if (window.Frontline25DViewer) window.Frontline25DViewer.unmount();
    const isSameFront = activeFront && activeFront.id === front.id && currentView === "detail";
    currentView = "detail";
    activeFront = front;
    activeDates = getChronologicalDates(front);

    if (targetDate) {
        const idx = activeDates.indexOf(targetDate);
        activeMapIndex = idx >= 0 ? idx : Math.max(0, activeDates.length - 1);
    } else {
        activeMapIndex = Math.max(0, activeDates.length - 1);
    }

    gridView.classList.add("hidden");
    if (densityView) densityView.classList.add("hidden");
    if (frontlineView) frontlineView.classList.add("hidden");
    siteGlobalIntro.classList.add("hidden");
    detailView.classList.remove("hidden");
    updateDetailBackLabel(front);

    const disp = getFrontDisplay(front);
    crumbHome.classList.remove("active");
    crumbSep.classList.remove("hidden");
    crumbDetail.classList.remove("hidden");
    crumbDetail.textContent = disp.name;
    crumbDetail.classList.add("active");

    frontTitle.textContent = disp.name;

    if (!isSameFront) {
        buildTimelineOnce();
    }
    selectMapByIndex(activeMapIndex, syncHash);
}

// ================= 7. 总览页渲染（不打开具体地图绝不请求大图） =================
function createFrontCardEl(front, onClick) {
    const disp = front.customDisplay ? { name: front.name, desc: front.desc } : getFrontDisplay(front);
    const card = document.createElement("div");
    card.className = "front-card";

    const thumbWp = document.createElement("div");
    thumbWp.className = "card-thumb-wp";
    const img = document.createElement("img");
    img.src = front.coverSrc || `thumbs/covers/${front.id}.webp`;
    img.alt = disp.name;
    img.loading = "lazy";
    img.decoding = "async";
    thumbWp.appendChild(img);

    const info = document.createElement("div");
    info.className = "card-info";
    const h3 = document.createElement("h3");
    h3.textContent = disp.name;
    const p = document.createElement("p");
    p.textContent = disp.desc;
    info.appendChild(h3);
    info.appendChild(p);

    card.appendChild(thumbWp);
    card.appendChild(info);
    card.addEventListener("click", onClick);
    return card;
}

function renderGridOverviewOnce() {
    gridView.innerHTML = "";
    if (densityFoldersGrid) densityFoldersGrid.innerHTML = "";
    if (frontlineFoldersGrid) frontlineFoldersGrid.innerHTML = "";

    mapProjectData.forEach(catBlock => {
        const catMeta = (window.SiteI18n && window.SiteI18n.getCategoryMeta)
            ? window.SiteI18n.getCategoryMeta(catBlock.category, catBlock.desc)
            : { title: catBlock.category, desc: catBlock.desc };
        const catSection = document.createElement("section");
        catSection.className = "category-section";

        const headerGroup = document.createElement("div");
        headerGroup.className = "category-header-group";

        const catTitle = document.createElement("h2");
        catTitle.className = "category-title";
        catTitle.textContent = catMeta.title;
        headerGroup.appendChild(catTitle);

        const catDesc = document.createElement("div");
        catDesc.className = "category-desc";
        catDesc.textContent = catMeta.desc;
        headerGroup.appendChild(catDesc);

        catSection.appendChild(headerGroup);

        const catGrid = document.createElement("div");
        catGrid.className = "category-grid";

        if (catBlock.category === DENSITY_CATEGORY_NAME) {
            const entryCard = createFrontCardEl({
                id: "density_25d_entry",
                coverSrc: "thumbs/covers/density_25d_entry.webp",
                name: tStr("entry.density.title"),
                desc: tStr("entry.density.desc"),
                customDisplay: true
            }, () => showDensityView(true));
            catGrid.appendChild(entryCard);

            if (densityFoldersGrid) {
                catBlock.items.forEach(front => {
                    densityFoldersGrid.appendChild(
                        createFrontCardEl(front, () => showDetailView(front, null, true))
                    );
                });
            }
        } else if (catBlock.category === FRONTLINE_CATEGORY_NAME) {
            const entryCard = createFrontCardEl({
                id: "frontline_25d_entry",
                coverSrc: "thumbs/covers/frontline_25d_entry.webp",
                name: tStr("entry.frontline.title"),
                desc: tStr("entry.frontline.desc"),
                customDisplay: true
            }, () => showFrontlineView(true));
            catGrid.appendChild(entryCard);

            catBlock.items.forEach(front => {
                if (isFrontlineFront(front)) {
                    if (frontlineFoldersGrid) {
                        frontlineFoldersGrid.appendChild(
                            createFrontCardEl(front, () => showDetailView(front, null, true))
                        );
                    }
                } else {
                    catGrid.appendChild(
                        createFrontCardEl(front, () => showDetailView(front, null, true))
                    );
                }
            });
        } else {
            catBlock.items.forEach(front => {
                catGrid.appendChild(
                    createFrontCardEl(front, () => showDetailView(front, null, true))
                );
            });
        }

        catSection.appendChild(catGrid);
        gridView.appendChild(catSection);
    });
}

// ================= 8. 详情页时间轴（零后台大图预加载） =================
function buildTimelineOnce() {
    galleryTrack.innerHTML = "";

    activeDates.forEach((dateStr, index) => {
        if (SITE_CONFIG.usePrebuiltThumbs) {
            const thumb = document.createElement("div");
            thumb.className = "thumb-item";
            thumb.dataset.index = String(index);
            thumb.title = dateStr;

            const img = document.createElement("img");
            img.src = getPrebuiltThumbUrl(activeFront.id, dateStr);
            img.alt = `${activeFront.name} ${dateStr}`;
            img.loading = "lazy";
            img.decoding = "async";

            const label = document.createElement("span");
            label.className = "thumb-date-label";
            label.textContent = dateStr;

            thumb.appendChild(img);
            thumb.appendChild(label);
            thumb.addEventListener("click", () => selectMapByIndex(index, true));
            galleryTrack.appendChild(thumb);
        } else {
            const pill = document.createElement("button");
            pill.type = "button";
            pill.className = "date-pill-item";
            pill.dataset.index = String(index);
            pill.innerHTML = `
                <span class="pill-idx">#${String(index + 1).padStart(2, "0")}</span>
                <span class="pill-date">${dateStr}</span>
            `;
            pill.addEventListener("click", () => selectMapByIndex(index, true));
            galleryTrack.appendChild(pill);
        }
    });
}

function selectMapByIndex(index, syncHash = true) {
    if (!activeFront || activeDates.length === 0) return;
    const clamped = Math.max(0, Math.min(activeDates.length - 1, index));
    activeMapIndex = clamped;

    const currentDate = activeDates[activeMapIndex];
    const disp = getFrontDisplay(activeFront);
    mapMetaBadge.textContent = `${currentDate}  ·  ${activeMapIndex + 1} / ${activeDates.length}`;
    document.title = tStr("site.detailDocTitle", { name: disp.name, date: currentDate });

    prevMapBtn.disabled = activeMapIndex <= 0;
    nextMapBtn.disabled = activeMapIndex >= activeDates.length - 1;

    const items = galleryTrack.children;
    for (let i = 0; i < items.length; i++) {
        const isActive = i === activeMapIndex;
        items[i].classList.toggle("active", isActive);
        if (isActive) {
            items[i].scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        }
    }

    CanvasMapViewer.loadMap(activeFront.id, currentDate, isMaxZoom);
    TopicTracker.trackMapDate(activeFront, currentDate);

    if (syncHash) {
        const targetHash = `#/detail/${encodeURIComponent(activeFront.id)}/${encodeURIComponent(currentDate)}`;
        if (window.location.hash !== targetHash) {
            window.location.hash = targetHash;
        }
    }
}

// ================= 9. 放大模式切换 =================
function updateZoomToggleLabel() {
    if (isMaxZoom) {
        zoomToggleBtn.textContent = isMobileViewport() ? tStr("detail.zoomOutMobile") : tStr("detail.zoomOut");
    } else {
        zoomToggleBtn.textContent = isMobileViewport() ? tStr("detail.zoomInMobile") : tStr("detail.zoomIn");
    }
}

function setMaxZoomMode(enable) {
    if (isMaxZoom === enable) return;
    isMaxZoom = enable;

    if (isMaxZoom) {
        document.documentElement.classList.add("max-zoom-mode");
        document.body.classList.add("max-zoom-mode");
        zoomWindow.classList.add("zoom-window-active");
        updateZoomToggleLabel();

        document.getElementById("topBar").classList.add("hidden");
        document.getElementById("wrapperHeaderZone").classList.add("hidden");
        document.getElementById("controlHeader").classList.add("hidden");
        document.getElementById("galleryWrapper").classList.add("hidden");

        if (activeFront) {
            TopicTracker.trackZoomOpen(activeFront, activeDates[activeMapIndex]);
            CanvasMapViewer.upgradeForZoomMode(activeFront.id, activeDates[activeMapIndex]);
        }
    } else {
        document.documentElement.classList.remove("max-zoom-mode");
        document.body.classList.remove("max-zoom-mode");
        zoomWindow.classList.remove("zoom-window-active", "is-dragging");
        updateZoomToggleLabel();

        document.getElementById("topBar").classList.remove("hidden");
        document.getElementById("wrapperHeaderZone").classList.remove("hidden");
        document.getElementById("controlHeader").classList.remove("hidden");
        document.getElementById("galleryWrapper").classList.remove("hidden");

        CanvasMapViewer.downgradeFromZoomMode();
    }
}

// ================= 10. 事件监听绑定 =================
function setupEventListeners() {
    window.addEventListener("hashchange", handleRouteFromHash);

    topBrandHome.addEventListener("click", () => showOverviewView(true));
    crumbHome.addEventListener("click", () => showOverviewView(true));
    crumbHome.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            showOverviewView(true);
        }
    });
    if (densityBackBtn) densityBackBtn.addEventListener("click", () => showOverviewView(true));
    if (frontlineBackBtn) frontlineBackBtn.addEventListener("click", () => showOverviewView(true));
    backBtn.addEventListener("click", () => {
        if (activeFront && isDensityFront(activeFront)) showDensityView(true);
        else if (activeFront && isFrontlineFront(activeFront)) showFrontlineView(true);
        else showOverviewView(true);
    });

    prevMapBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (activeFront && activeMapIndex > 0) selectMapByIndex(activeMapIndex - 1, true);
    });
    nextMapBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (activeFront && activeMapIndex < activeDates.length - 1) selectMapByIndex(activeMapIndex + 1, true);
    });

    zoomToggleBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        setMaxZoomMode(!isMaxZoom);
    });
    zoomResetBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        CanvasMapViewer.resetTransform();
    });

    zoomWindow.addEventListener("click", (e) => {
        if (Date.now() - suppressNextClickTs < 420) return;
        if (e.target.closest(".zoom-controls-group") || e.target.closest(".arrow-btn")) return;
        if (!isMaxZoom && !hasMovedDuringDrag) {
            setMaxZoomMode(true);
        }
    });

    zoomWindow.addEventListener("dblclick", (e) => {
        if (!isMaxZoom || e.target.closest(".zoom-controls-group")) return;
        const { scale } = CanvasMapViewer.getTransform();
        if (scale > 1.05) {
            CanvasMapViewer.resetTransform();
        } else {
            CanvasMapViewer.zoomAtPoint(2.5, e.clientX, e.clientY);
        }
    });

    zoomWindow.addEventListener("wheel", (e) => {
        if (!isMaxZoom) return;
        e.preventDefault();
        const { scale } = CanvasMapViewer.getTransform();
        const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
        CanvasMapViewer.zoomAtPoint(scale * factor, e.clientX, e.clientY);
    }, { passive: false });

    zoomWindow.addEventListener("mousedown", (e) => {
        if (!isMaxZoom || e.button !== 0 || e.target.closest(".zoom-controls-group")) return;
        const { translateX, translateY } = CanvasMapViewer.getTransform();
        isPointerDown = true;
        hasMovedDuringDrag = false;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        originTx = translateX;
        originTy = translateY;
        zoomWindow.classList.add("is-dragging");
    });

    window.addEventListener("mousemove", (e) => {
        if (!isPointerDown || !isMaxZoom) return;
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        if (Math.hypot(dx, dy) > 5) hasMovedDuringDrag = true;
        CanvasMapViewer.panBy(originTx + dx, originTy + dy);
    });

    window.addEventListener("mouseup", () => {
        if (!isPointerDown) return;
        isPointerDown = false;
        zoomWindow.classList.remove("is-dragging");
        setTimeout(() => { hasMovedDuringDrag = false; }, 0);
    });

    zoomWindow.addEventListener("touchstart", (e) => {
        if (e.target.closest(".zoom-controls-group") || e.target.closest(".arrow-btn")) return;
        if (e.touches.length === 2) {
            // 非放大态下双指捏合，自动切入全屏缩放模式
            if (!isMaxZoom) setMaxZoomMode(true);
            isPointerDown = false;
            swipeActive = false;
            hasMovedDuringDrag = true;
            pinchStartDist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            pinchStartScale = CanvasMapViewer.getTransform().scale;
            pinchPrevMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
            pinchPrevMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            return;
        }
        if (e.touches.length === 1) {
            const t = e.touches[0];
            hasMovedDuringDrag = false;
            if (isMaxZoom) {
                const { translateX, translateY } = CanvasMapViewer.getTransform();
                isPointerDown = true;
                swipeActive = false;
                dragStartX = t.clientX;
                dragStartY = t.clientY;
                originTx = translateX;
                originTy = translateY;
                zoomWindow.classList.add("is-dragging");
            } else {
                // 普通预览态支持左右滑动切换上一期 / 下一期地图
                isPointerDown = false;
                swipeActive = true;
                swipeStartX = t.clientX;
                swipeStartY = t.clientY;
            }
        }
    }, { passive: true });

    zoomWindow.addEventListener("touchmove", (e) => {
        if (e.touches.length === 2 && pinchStartDist > 0) {
            e.preventDefault();
            const dist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
            const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            const { translateX, translateY } = CanvasMapViewer.getTransform();
            CanvasMapViewer.panBy(translateX + (midX - pinchPrevMidX), translateY + (midY - pinchPrevMidY));
            pinchPrevMidX = midX;
            pinchPrevMidY = midY;
            CanvasMapViewer.zoomAtPoint(pinchStartScale * (dist / pinchStartDist), midX, midY);
            return;
        }
        if (e.touches.length === 1 && isMaxZoom && isPointerDown) {
            const dx = e.touches[0].clientX - dragStartX;
            const dy = e.touches[0].clientY - dragStartY;
            if (Math.hypot(dx, dy) > 5) hasMovedDuringDrag = true;
            e.preventDefault();
            CanvasMapViewer.panBy(originTx + dx, originTy + dy);
            return;
        }
        if (e.touches.length === 1 && !isMaxZoom && swipeActive) {
            const dx = e.touches[0].clientX - swipeStartX;
            const dy = e.touches[0].clientY - swipeStartY;
            if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.25) {
                hasMovedDuringDrag = true;
                e.preventDefault();
            }
        }
    }, { passive: false });

    zoomWindow.addEventListener("touchend", (e) => {
        if (e.target.closest(".zoom-controls-group") || e.target.closest(".arrow-btn")) return;

        // 双指松开剩一根手指时平滑衔接单指平移，避免跳动
        if (e.touches.length === 1 && isMaxZoom) {
            pinchStartDist = 0;
            const { translateX, translateY } = CanvasMapViewer.getTransform();
            isPointerDown = true;
            dragStartX = e.touches[0].clientX;
            dragStartY = e.touches[0].clientY;
            originTx = translateX;
            originTy = translateY;
            return;
        }

        if (e.touches.length === 0) {
            const changed = e.changedTouches && e.changedTouches[0];
            if (!isMaxZoom && swipeActive && changed) {
                const dx = changed.clientX - swipeStartX;
                const dy = changed.clientY - swipeStartY;
                if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.45 && activeFront) {
                    suppressNextClickTs = Date.now();
                    if (dx < 0 && activeMapIndex < activeDates.length - 1) {
                        selectMapByIndex(activeMapIndex + 1, true);
                    } else if (dx > 0 && activeMapIndex > 0) {
                        selectMapByIndex(activeMapIndex - 1, true);
                    }
                }
            } else if (isMaxZoom && !hasMovedDuringDrag && pinchStartDist === 0 && changed) {
                // 放大模式下双击屏幕切换 2.4x / 1x
                const now = Date.now();
                const distTap = Math.hypot(changed.clientX - lastTouchTapX, changed.clientY - lastTouchTapY);
                if (now - lastTouchTapTs < 300 && distTap < 36) {
                    suppressNextClickTs = now;
                    const { scale } = CanvasMapViewer.getTransform();
                    if (scale > 1.05) {
                        CanvasMapViewer.resetTransform();
                    } else {
                        CanvasMapViewer.zoomAtPoint(2.4, changed.clientX, changed.clientY);
                    }
                    lastTouchTapTs = 0;
                } else {
                    lastTouchTapTs = now;
                    lastTouchTapX = changed.clientX;
                    lastTouchTapY = changed.clientY;
                }
            }

            isPointerDown = false;
            swipeActive = false;
            pinchStartDist = 0;
            zoomWindow.classList.remove("is-dragging");
            setTimeout(() => { hasMovedDuringDrag = false; }, 60);
        }
    });

    zoomWindow.addEventListener("touchcancel", () => {
        isPointerDown = false;
        swipeActive = false;
        pinchStartDist = 0;
        hasMovedDuringDrag = false;
        zoomWindow.classList.remove("is-dragging");
    });

    updateZoomToggleLabel();
    window.addEventListener("resize", updateZoomToggleLabel);

    window.addEventListener("keydown", (e) => {
        if (currentView !== "detail" || !activeFront) return;
        if (e.key === "Escape" && isMaxZoom) {
            setMaxZoomMode(false);
        } else if (e.key === "ArrowLeft" && activeMapIndex > 0) {
            selectMapByIndex(activeMapIndex - 1, true);
        } else if (e.key === "ArrowRight" && activeMapIndex < activeDates.length - 1) {
            selectMapByIndex(activeMapIndex + 1, true);
        } else if (isMaxZoom && (e.key === "+" || e.key === "=")) {
            const rect = zoomWindow.getBoundingClientRect();
            const { scale } = CanvasMapViewer.getTransform();
            CanvasMapViewer.zoomAtPoint(scale * 1.25, rect.left + rect.width / 2, rect.top + rect.height / 2);
        } else if (isMaxZoom && e.key === "-") {
            const rect = zoomWindow.getBoundingClientRect();
            const { scale } = CanvasMapViewer.getTransform();
            CanvasMapViewer.zoomAtPoint(scale / 1.25, rect.left + rect.width / 2, rect.top + rect.height / 2);
        } else if (isMaxZoom && e.key === "0") {
            CanvasMapViewer.resetTransform();
        }
    });

    document.getElementById("scrollLeft").addEventListener("click", () => {
        galleryTrack.scrollLeft -= 260;
    });
    document.getElementById("scrollRight").addEventListener("click", () => {
        galleryTrack.scrollLeft += 260;
    });
}

window.addEventListener("DOMContentLoaded", init);
