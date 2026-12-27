// 日本語音導覽 App
// 沒有框架、沒有建置步驟，GitHub Pages 直接提供這些檔案。配色依規格 3.7 節設計稿。
(() => {
  "use strict";

  const CFG = window.APP_CONFIG || {};
  const NEAR = CFG.NEARBY_RADIUS_M || 200;
  const FAR = CFG.EXPANDED_RADIUS_M || 500;
  const WALK = CFG.WALK_RADIUS_M || 2000;      // 「走一走就到」的範圍
  const AUDIO_BYTES_PER_SEC = 8000;            // 語音是 64 kbps mp3，用來估計下載大小

  // ---------- 圖示（線條 SVG） ----------
  const svg = (inner, size = 20, extra = "") =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${inner}</svg>`;
  const ICON = {
    play: (s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>`,
    pause: (s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>`,
    back: svg('<path d="M15 5l-7 7 7 7"/>', 20, 'stroke-width="2"'),
    chev: svg('<path d="M9 5l7 7-7 7"/>', 18, 'stroke-width="2"'),
    locate: svg('<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/>'),
    pin: svg('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', 16, 'stroke-width="2"'),
    walk: svg('<circle cx="13" cy="4" r="2"/><path d="M10 21l2-6 3 3v3M8 12l2-4 4 1 2 4M10 8l-2 5"/>', 18),
    share: svg('<path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>', 18),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 18),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 14, 'stroke-width="2.6"'),
    next: svg('<path d="M6 6l8 6-8 6zM17 6v12"/>', 20, 'stroke-width="2"'),
    download: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', 18),
    cloud: svg('<path d="M3 3l18 18M8.5 8.6A4.5 4.5 0 0 0 7 17h10.5M20.6 15.5A4 4 0 0 0 17 10a5.5 5.5 0 0 0-7-3.8"/>', 16),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>', 18),
    map: svg('<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>', 18),
  };
  // 類型圖示：沒有照片時的佔位圖（純色底加圖示，規格 4.2.1 節）
  const TYPES = {
    shrine: { label: "神社", icon: '<path d="M3 6h18M5 6l1-2h12l1 2M6 10h12M8 6v14M16 6v14M12 6v4"/>' },
    temple: { label: "寺院", icon: '<path d="M3 10l9-6 9 6M5 10h14M6 10v10M18 10v10M4 20h16M10 20v-5h4v5"/>' },
    statue: { label: "雕像", icon: '<circle cx="12" cy="6" r="2.5"/><path d="M8 20v-6l2-4h4l2 4v6M6 20h12"/>' },
    building: { label: "建築", icon: '<path d="M4 20V9l8-5 8 5v11M4 20h16M9 20v-6h6v6M9 10h.01M15 10h.01"/>' },
    street: { label: "街道", icon: '<path d="M8 3L5 21M16 3l3 18M12 5v2M12 11v2M12 17v2"/>' },
    other: { label: "景點", icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1.5"/>' },
  };
  const KINDS = { history: "史實", legend: "傳說", gossip: "八卦", anime: "動漫典故" };
  const TINTS = ["#C9D6CF", "#D8CBBF", "#C7D0DC", "#DCC9C4", "#D3D0BE"];
  const WEEK = "日一二三四五六";

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const view = $("#view");
  const audio = $("#audio");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // 測試用網址參數：?lat=25.045&lng=121.517 假裝目前位置；?date=2027-01-22 假裝今天日期
  const params = new URLSearchParams(location.search);
  const testPos = params.has("lat") && params.has("lng")
    ? { lat: +params.get("lat"), lng: +params.get("lng"), test: true } : null;

  const state = {
    spots: [], areas: [], regions: [], countries: [], trip: null,
    pos: null, posError: null,
    current: null,        // 目前載入播放器的景點
    navigated: false,     // App 內換過頁（播放器返回鍵用）
    cached: new Set(),    // 已存在手機裡、離線也能聽的語音
    online: navigator.onLine,
    installPrompt: null,
    query: "",
  };

  // ---------- 小工具 ----------
  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      if (val === null) localStorage.removeItem(key); else localStorage.setItem(key, val);
    } catch { return null; }
  }
  function distance(a, b) {
    const R = 6371000, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const fmtDist = (m) => m < 1000 ? `${Math.round(m / 10) * 10 || 10} 公尺` : `${(m / 1000).toFixed(m < 100000 ? 1 : 0)} 公里`;
  // 人不在附近（例如還在台灣）時，清單上就不顯示距離
  const distIfNear = (sp) => state.pos && distance(state.pos, sp) < 50000 ? distance(state.pos, sp) : null;
  // 步行時間：每分鐘約 75 公尺
  const fmtWalk = (m) => m < 2500 ? `步行 ${Math.max(1, Math.round(m / 75))} 分` : fmtDist(m);
  const fmtTime = (s) => {
    s = Math.max(0, Math.floor(s || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  const fmtMin = (s) => `${Math.max(1, Math.round((s || 0) / 60))} 分鐘`;
  const fmtMB = (b) => `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0)} MB`;
  const typeOf = (sp) => TYPES[sp.type] || TYPES.other;
  const walkUrl = (sp) => `https://www.google.com/maps/dir/?api=1&destination=${sp.lat},${sp.lng}&travelmode=walking`;
  const areaOf = (sp) => state.areas.find((a) => a.id === sp.area);
  const tagsOf = (sp) => [...new Set(sp.sections.map((s) => KINDS[s.kind] || s.kind))].join(" · ");
  // 相鄰、同一種的段落合成一組（同一個分類分兩段寫時，只顯示一個標籤）
  const secGroups = (sp) => sp.sections.reduce((g, s, i) => {
    const last = g[g.length - 1];
    if (last && last.kind === s.kind) last.end = i; else g.push({ kind: s.kind, start: i, end: i });
    return g;
  }, []);
  const spotIndex = (sp) => state.spots.indexOf(sp);
  const spotById = (id) => state.spots.find((s) => s.id === id);
  const audioUrl = (sp) => new URL(sp.audio, location.href).href;

  let toastTimer;
  function toast(msg, ms = 2600) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    requestAnimationFrame(() => t.classList.add("show"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove("show"); setTimeout(() => (t.hidden = true), 250); }, ms);
  }

  // ---------- 日期 ----------
  function localDate(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function tripDays() {
    const out = [];
    const d = new Date(state.trip.start + "T00:00:00");
    const end = new Date(state.trip.end + "T00:00:00");
    for (; d <= end; d.setDate(d.getDate() + 1)) out.push(localDate(d));
    return out;
  }
  // 「今天」：行程期間內就是今天；行程還沒開始就用第一個有故事的日子
  function today() {
    const t = params.get("date") || localDate();
    const days = tripDays();
    if (days.includes(t)) return { date: t, inTrip: true };
    const firstWithSpots = days.find((d) => daySpots(d).length) || days[0];
    return { date: t < days[0] ? firstWithSpots : days[days.length - 1], inTrip: false, before: t < days[0] };
  }
  const dayLabel = (iso) => {
    const d = new Date(iso + "T00:00:00");
    return { md: `${d.getMonth() + 1}/${d.getDate()}`, wd: WEEK[d.getDay()] };
  };
  const daySpots = (date) => state.spots.filter((s) => s.days.includes(date));
  // 只列出這天有故事的街區（池袋、河口湖這類跳過的地區不顯示）
  const dayAreas = (date) => state.areas.filter((a) => a.days.includes(date) && state.spots.some((s) => s.area === a.id));
  const dayTitle = (date) => dayAreas(date).map((a) => a.name).join("・");
  function daysUntilTrip() {
    const t = new Date((params.get("date") || localDate()) + "T00:00:00");
    const s = new Date(state.trip.start + "T00:00:00");
    return Math.round((s - t) / 864e5);
  }

  // ---------- 收聽紀錄（存在手機裡：每個景點聽到哪裡、是否聽完） ----------
  let progress = {};
  try { progress = JSON.parse(store("progress") || "{}") || {}; } catch { progress = {}; }
  const saveProgress = () => store("progress", JSON.stringify(progress));
  const isDone = (sp) => !!progress[sp.id]?.done;
  const pct = (sp) => {
    const p = progress[sp.id];
    if (!p) return 0;
    if (p.done) return 1;
    return sp.duration ? Math.min(1, p.t / sp.duration) : 0;
  };
  function recordProgress(final) {
    const sp = state.current;
    if (!sp || !audio.duration) return;
    const p = progress[sp.id] || { t: 0, done: false };
    p.t = audio.currentTime;
    if (final || audio.currentTime / audio.duration > 0.9) p.done = true;
    progress[sp.id] = p;
    saveProgress();
  }

  // ---------- 照片 ----------
  const tintOf = (sp) => TINTS[Math.max(0, spotIndex(sp)) % TINTS.length];
  function photoHtml(sp, cls = "") {
    const p = pct(sp);
    const bar = p > 0 && p < 1 ? `<i class="ph-bar" style="width:${Math.round(p * 100)}%"></i>` : "";
    const done = isDone(sp) ? `<b class="ph-done" title="聽過了">${ICON.check}</b>` : "";
    const inner = sp.photo
      ? `<img src="${esc(sp.photo)}" alt="" loading="lazy" decoding="async">`
      : svg(typeOf(sp).icon, 24, 'stroke-width="1.6"');
    return `<span class="photo ${cls}" style="${sp.photo ? "" : "background:" + tintOf(sp)}">${inner}${bar}${done}</span>`;
  }

  // ---------- 定位 ----------
  function setPos(p) {
    state.pos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy };
    state.posError = null;
  }
  function locate() {
    if (testPos) { state.pos = testPos; return Promise.resolve(); }
    if (!("geolocation" in navigator)) {
      state.posError = "這個瀏覽器不支援定位";
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (p) => { setPos(p); resolve(); },
        (e) => { state.posError = e.code === 1 ? "沒有定位權限" : "暫時拿不到定位"; resolve(); },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
      );
    });
  }
  // 附近、地圖頁開著時持續更新位置（螢幕關掉就停，規格 2 節）
  let watchId = null, watchCb = null;
  function watch(cb) {
    watchCb = cb;
    if (watchId !== null || testPos || !("geolocation" in navigator)) return;
    watchId = navigator.geolocation.watchPosition((p) => { setPos(p); watchCb && watchCb(); },
      () => {}, { enableHighAccuracy: true, maximumAge: 10000 });
  }
  function unwatch() {
    watchCb = null;
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }

  // ---------- 卡片 ----------
  // 整張卡片點了打開故事頁（不自動播放），右邊的播放鍵點了直接開始聽
  const offlineMissing = (sp) => !state.online && !state.cached.has(sp.id);
  function cardMeta(sp, dist) {
    return [typeOf(sp).label, dist != null ? fmtWalk(dist) : null, sp.duration ? fmtMin(sp.duration) : null]
      .filter(Boolean).join(" · ");
  }
  function playBtn(sp, size = 20) {
    return `<button class="play" data-play="${esc(sp.id)}" aria-label="播放 ${esc(sp.name)}">${ICON.play(size)}</button>`;
  }
  function spotCard(sp, sub, opts = {}) {
    return `<li><div class="card ${opts.compact ? "compact" : ""} ${offlineMissing(sp) ? "unavailable" : ""}">
      ${photoHtml(sp, opts.compact ? "s56" : "")}
      <div class="card-body">
        <a class="card-name stretch" href="#/spot/${esc(sp.id)}">${esc(sp.name)}</a>
        <div class="meta">${esc(sub)}</div>
        ${opts.tags ? `<div class="tags">${esc(tagsOf(sp))}</div>` : ""}
      </div>
      ${playBtn(sp, opts.compact ? 18 : 20)}
    </div></li>`;
  }
  function featureCard(sp, dist) {
    return `<div class="feature ${offlineMissing(sp) ? "unavailable" : ""}">
      <div class="feature-photo" style="${sp.photo ? "" : "background:" + tintOf(sp)}">
        ${sp.photo ? `<img src="${esc(sp.photo)}" alt="">` : svg(typeOf(sp).icon, 44, 'stroke-width="1.4"')}
        <span class="feature-dist">${ICON.pin}${esc(fmtDist(dist))}</span>
        ${isDone(sp) ? `<span class="feature-done">${ICON.check}聽過了</span>` : ""}
      </div>
      <div class="feature-body">
        <div class="card-body">
          <a class="feature-name stretch" href="#/spot/${esc(sp.id)}">${esc(sp.name)}</a>
          <div class="summary">${esc(sp.summary)}</div>
          <div class="meta">${esc(cardMeta(sp, null))} · ${esc(tagsOf(sp))}</div>
        </div>
        ${playBtn(sp, 24)}
      </div>
    </div>`;
  }
  // 點播放 → 在點擊當下就開始播放（瀏覽器規定播放要由使用者操作觸發），再切到故事頁
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-play]");
    if (!b) return;
    e.preventDefault();
    const sp = spotById(b.dataset.play);
    if (sp && offlineMissing(sp)) { toast("離線中，這個故事還沒下載，連上網路後才能聽"); return; }
    playSpot(b.dataset.play, true);
    if (currentRoute().name !== "spot" || currentRoute().id !== b.dataset.play) location.hash = `#/spot/${b.dataset.play}`;
  });

  // ---------- 共用頁首 ----------
  function offlinePill() {
    return state.online ? "" : `<span class="pill warn">${ICON.cloud}離線中</span>`;
  }

  // ---------- 附近（首頁） ----------
  function nearbyHead(where) {
    const t = today();
    const l = dayLabel(t.date);
    const title = dayTitle(t.date);
    const until = daysUntilTrip();
    const pill = t.inTrip
      ? `${l.md}（${l.wd}）${esc(title || "自由活動")}`
      : until > 0 ? `距離出發還有 ${until} 天` : "行程已結束";
    return `<header class="head">
      <div class="head-row">
        <div class="pills"><a class="pill" href="#/today">${pill}</a>${offlinePill()}</div>
        <div class="head-btns">
          <button class="icon-btn" id="relocate" aria-label="重新定位">${ICON.locate}</button>
          <a class="icon-btn" href="#/settings" aria-label="設定與離線下載">${ICON.gear}</a>
        </div>
      </div>
      <h1>附近景點</h1>
      ${where ? `<div class="where">${ICON.pin}<span>${where}</span></div>` : ""}
    </header>`;
  }
  let lastNearbyPos = null;
  async function renderNearby() {
    setTab("nearby", "附近景點");
    if (!state.pos && !state.posError) {
      view.innerHTML = nearbyHead("正在取得目前位置…") + `<div class="skeleton"></div><div class="skeleton short"></div>`;
      bindRelocate();
      await locate();
      if (currentRoute().name !== "nearby") return;
    }
    drawNearby();
    // 邊走邊更新：移動超過 25 公尺才重畫，避免畫面一直跳
    lastNearbyPos = state.pos;
    watch(() => {
      if (currentRoute().name !== "nearby") return unwatch();
      if (!lastNearbyPos || distance(lastNearbyPos, state.pos) > 25) { lastNearbyPos = state.pos; drawNearby(); }
    });
  }
  function drawNearby() {
    const testNote = state.pos?.test ? `<p class="note">使用網址裡的測試座標（${state.pos.lat}, ${state.pos.lng}）。</p>` : "";
    const t = today();
    const dayName = t.inTrip ? "今天" : `${dayLabel(t.date).md}`;

    if (!state.pos) {
      view.innerHTML = nearbyHead(`${esc(state.posError)}，先列出${dayName}的景點`) +
        `<div class="note">在手機設定裡允許這個 App 使用位置，就能看到身邊的故事。<button class="link-btn" id="retry">再試一次</button></div>` +
        dayListHtml(t.date);
      bindRelocate();
      const r = $("#retry"); if (r) r.onclick = () => $("#relocate").click();
      return;
    }
    const withDist = state.spots.map((sp) => ({ sp, d: distance(state.pos, sp) })).sort((a, b) => a.d - b.d);
    let near = withDist.filter((x) => x.d <= NEAR);
    let where = `${NEAR} 公尺內有 ${near.length} 個故事`;
    if (!near.length) {
      near = withDist.filter((x) => x.d <= FAR);
      if (near.length) where = `${NEAR} 公尺內沒有，已擴大到 ${FAR} 公尺 · ${near.length} 個故事`;
    }
    if (!near.length) {
      const nearest = withDist[0];
      const walkable = withDist.filter((x) => x.d <= WALK).slice(0, 8);
      if (walkable.length) {
        view.innerHTML = nearbyHead(`${FAR} 公尺內沒有故事`) + testNote +
          `<h2 class="sec-title">走一走就到</h2><ul class="list">${walkable.map((x) => spotCard(x.sp, cardMeta(x.sp, x.d), { tags: true })).join("")}</ul>`;
      } else {
        view.innerHTML = nearbyHead(`${FAR} 公尺內沒有故事`) + testNote +
          (nearest ? `<p class="note">最近的是「${esc(nearest.sp.name)}」，在 ${fmtDist(nearest.d)}外。下面是${dayName}的景點。</p>` : "") +
          `<h2 class="sec-title">${dayName}・${esc(dayTitle(t.date) || "行程")}</h2>` + dayListHtml(t.date);
      }
      bindRelocate();
      return;
    }
    const [first, ...rest] = near;
    const more = withDist.filter((x) => x.d > (near[near.length - 1].d) && x.d <= WALK).slice(0, 6);
    view.innerHTML = nearbyHead(where) + testNote +
      `<section class="feature-wrap"><h2 class="sec-title">離你最近</h2>${featureCard(first.sp, first.d)}</section>` +
      (rest.length ? `<h2 class="sec-title">也在附近</h2><ul class="list">${rest.map((x) => spotCard(x.sp, cardMeta(x.sp, x.d), { tags: true })).join("")}</ul>` : "") +
      (more.length ? `<h2 class="sec-title">走一走就到</h2><ul class="list">${more.map((x) => spotCard(x.sp, cardMeta(x.sp, x.d), { compact: true })).join("")}</ul>` : "");
    bindRelocate();
  }
  function bindRelocate() {
    const b = $("#relocate");
    if (b) b.onclick = async () => {
      b.disabled = true; b.classList.add("spin");
      state.pos = null; state.posError = null;
      await locate(); render();
    };
  }

  // ---------- 行程 ----------
  function dayListHtml(date) {
    const spots = daySpots(date);
    if (!spots.length) return `<div class="empty">這天沒有安排導覽，好好休息或自由逛逛吧。</div>`;
    // 依街區分組，每組照檔案裡的順序（就是路線順序）
    return dayAreas(date).map((a) => {
      const list = spots.filter((s) => s.area === a.id);
      if (!list.length) return "";
      const done = list.filter(isDone).length;
      return `<h3 class="group">${esc(a.name)}<span>${done ? `聽過 ${done}／` : ""}${list.length} 個</span></h3>
        <ul class="list">${list.map((s) => {
          const sub = [typeOf(s).label, s.duration ? fmtMin(s.duration) : null, distIfNear(s) != null ? fmtWalk(distIfNear(s)) : null].filter(Boolean).join(" · ");
          return spotCard(s, sub, { compact: true });
        }).join("")}</ul>`;
    }).join("");
  }
  function renderTrip(date) {
    setTab("trip", "行程");
    const t = today();
    if (!date || !tripDays().includes(date)) date = t.date;
    const tabs = tripDays().map((d) => {
      const l = dayLabel(d);
      const isToday = d === t.date && t.inTrip;
      const has = daySpots(d).length > 0;
      return `<a class="day ${has ? "" : "off"}" href="#/trip/${d}" ${d === date ? 'aria-current="page"' : ""}><b>${l.md}</b><small>${isToday ? "今天" : "週" + l.wd}</small></a>`;
    }).join("");
    const spots = daySpots(date);
    const total = spots.reduce((k, s) => k + (s.duration || 0), 0);
    const done = spots.filter(isDone).length;
    view.innerHTML = `<header class="head"><div class="head-row"><h1>行程</h1>${offlinePill()}</div></header>
      <nav class="days" aria-label="日期">${tabs}</nav>
      ${spots.length ? `<div class="day-card">
        <div class="day-card-top"><div><b>${esc(dayTitle(date))}</b>
          <span>${spots.length} 個故事 · 共 ${fmtMin(total)}</span></div>
          <a class="btn-line small" href="#/map/${date}">${ICON.map}看地圖</a></div>
        <div class="day-progress"><i style="width:${Math.round(done / spots.length * 100)}%"></i></div>
        <small>${done ? `已經聽了 ${done} 個，還有 ${spots.length - done} 個` : "還沒開始聽"}</small>
      </div>` : ""}
      ${dayListHtml(date)}`;
    const cur = $(".day[aria-current]");
    if (cur) cur.scrollIntoView({ inline: "center", block: "nearest" });
  }

  // ---------- 導覽：地區 → 街區 → 景點（只有一個國家時省略國家那層） ----------
  const regionSpots = (regionId) => {
    const ids = state.areas.filter((a) => a.region === regionId).map((a) => a.id);
    return state.spots.filter((s) => ids.includes(s.area));
  };
  function guideHead(heading, crumb, backHref) {
    return `<header class="head">
      <div class="head-title">
        ${backHref ? `<a class="icon-btn" href="${backHref}" aria-label="回上一層">${ICON.back}</a>` : ""}
        <h1>${esc(heading)}</h1>
      </div>
      ${crumb ? `<div class="crumb">${esc(crumb)}</div>` : ""}
    </header>`;
  }
  function searchBox() {
    return `<label class="search">${ICON.search}<input id="q" type="search" placeholder="搜尋景點，例如：大佛、Hachiko、雷門" value="${esc(state.query)}" autocomplete="off" enterkeyhint="search"></label>`;
  }
  function searchResults(q) {
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return "";
    const hits = state.spots.filter((s) => {
      const hay = [s.name, s.name_ja, s.name_en, s.summary, areaOf(s)?.name, typeOf(s).label].join(" ").toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
    if (!hits.length) return `<div class="empty">找不到「${esc(q)}」。試試看用中文、日文或英文名稱。</div>`;
    return `<p class="result-count">找到 ${hits.length} 個</p><ul class="list">${hits.map((s) =>
      spotCard(s, `${areaOf(s)?.name || ""} · ${typeOf(s).label}`, { compact: true })).join("")}</ul>`;
  }
  function renderGuide(countryId, regionId) {
    setTab("guide", "導覽");
    const single = state.countries.length === 1;
    const country = state.countries.find((c) => c.id === countryId) || (single ? state.countries[0] : null);
    const region = country && state.regions.find((r) => r.id === regionId && r.country === country.id);

    if (!country) {
      view.innerHTML = guideHead("導覽", "依國家、地區瀏覽所有故事") +
        `<ul class="list">${state.countries.map((c) => {
          const regs = state.regions.filter((r) => r.country === c.id);
          const n = regs.reduce((k, r) => k + regionSpots(r.id).length, 0);
          return `<li><a class="card" href="#/guide/${c.id}">
            <span class="mark">${esc(c.mark || c.name[0])}</span>
            <span class="card-body"><span class="card-name">${esc(c.name)}</span>
            <span class="meta">${regs.length} 個地區 · ${n} 個故事</span></span>
            <span class="chev">${ICON.chev}</span></a></li>`;
        }).join("")}</ul>`;
      return;
    }

    if (!region) {
      const regs = state.regions.filter((r) => r.country === country.id && regionSpots(r.id).length);
      const total = state.spots.length;
      const hours = state.spots.reduce((k, s) => k + (s.duration || 0), 0) / 3600;
      view.innerHTML = guideHead(single ? "導覽" : country.name, `${country.name} · ${total} 個故事 · 約 ${hours.toFixed(1)} 小時`, single ? null : "#/guide") +
        searchBox() + `<div id="results"></div><div id="browse">` +
        (regs.length ? `<ul class="region-grid">${regs.map((r) => {
          const spots = regionSpots(r.id);
          const sub = state.areas.filter((a) => a.region === r.id && spots.some((s) => s.area === a.id)).map((a) => a.name).join("、");
          const withPhoto = spots.find((s) => s.photo);
          const done = spots.filter(isDone).length;
          return `<li><a class="region" href="#/guide/${country.id}/${r.id}">
            ${withPhoto ? `<img src="${esc(withPhoto.photo)}" alt="" loading="lazy">` : ""}
            <span class="region-text"><b>${esc(r.name)}</b><small>${esc(sub)}</small></span>
            <span class="region-count">${spots.length} 個故事${done ? ` · 聽過 ${done}` : ""}</span></a></li>`;
        }).join("")}</ul>` : `<div class="empty">這個國家還沒有故事。</div>`) + `</div>`;
      bindSearch();
      return;
    }

    const spots = regionSpots(region.id);
    const groups = state.areas.filter((a) => a.region === region.id)
      .map((a) => ({ a, list: spots.filter((s) => s.area === a.id) })).filter((g) => g.list.length);
    view.innerHTML = guideHead(region.name, `${country.name} › ${region.name} · ${spots.length} 個故事`, single ? "#/guide" : `#/guide/${country.id}`) +
      (spots.length
        ? groups.map((g) => `<h3 class="group">${esc(g.a.name)}<span>${g.list.length} 個</span></h3>
            <ul class="list">${g.list.map((s) => spotCard(s, cardMeta(s, distIfNear(s)), { compact: true })).join("")}</ul>`).join("")
        : `<div class="empty">${esc(region.name)}的故事還沒製作。</div>`);
  }
  function bindSearch() {
    const q = $("#q");
    const run = () => {
      state.query = q.value;
      $("#results").innerHTML = searchResults(q.value);
      $("#browse").hidden = !!q.value.trim();
    };
    q.addEventListener("input", run);
    if (state.query) run();
  }

  // ---------- 地圖 ----------
  function mapCardHtml(sp, staticCard) {
    const meta = [typeOf(sp).label, distIfNear(sp) != null ? fmtWalk(distIfNear(sp)) : null,
      sp.duration ? fmtMin(sp.duration) : null].filter(Boolean).join(" · ");
    return `<div class="map-card ${staticCard ? "static" : ""}">
      ${staticCard ? "" : `<button class="map-close" aria-label="關閉">${ICON.x}</button>`}
      <div class="map-card-top">
        ${photoHtml(sp, "s72")}
        <div class="card-body">
          <a class="map-card-name" href="#/spot/${esc(sp.id)}">${esc(sp.name)}</a>
          <div class="meta">${esc(meta)}</div>
          <div class="summary">${esc(sp.summary)}</div>
        </div>
      </div>
      <div class="btn-row">
        <button class="btn-main" data-play="${esc(sp.id)}">${ICON.play(18)}聽故事</button>
        <a class="btn-line" href="${walkUrl(sp)}" target="_blank" rel="noopener">${ICON.walk}步行導航</a>
      </div>
    </div>`;
  }
  function renderMap(date) {
    setTab("map", "地圖");
    view.innerHTML = `<div class="map-wrap"><div id="map-canvas"></div>
      <div class="map-top">
        ${date ? `<a class="map-chip" href="#/map">${esc(dayLabel(date).md)} ${esc(dayTitle(date))}<span>${ICON.x}</span></a>` : `<span class="map-chip info">${state.spots.length} 個故事</span>`}
        <button class="icon-btn" id="map-me" aria-label="回到目前位置">${ICON.locate}</button>
      </div>
      <div id="map-card-slot"></div></div>`;
    loadLeaflet().then(() => drawMap(date)).catch(() => {
      view.innerHTML = `<header class="head"><h1>地圖</h1></header>
        <p class="note warn">地圖載入失敗（可能是離線），先用卡片清單代替。</p>
        <ul class="list">${(date ? daySpots(date) : state.spots).map((sp) => `<li>${mapCardHtml(sp, true)}</li>`).join("")}</ul>`;
    });
  }
  // 地圖用 Leaflet（放在 vendor/leaflet）＋ OpenStreetMap 圖磚，不需要金鑰
  let leafletPromise;
  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    leafletPromise ||= new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet"; css.href = "vendor/leaflet/leaflet.css";
      document.head.appendChild(css);
      const s = document.createElement("script");
      s.src = "vendor/leaflet/leaflet.js";
      s.onload = resolve; s.onerror = () => { leafletPromise = null; reject(); };
      document.head.appendChild(s);
    });
    return leafletPromise;
  }
  async function drawMap(date) {
    const el = $("#map-canvas");
    if (!el) return;
    if (!state.pos && !state.posError) await locate();
    if (!el.isConnected) return;
    const map = L.map(el, { zoomControl: false, attributionControl: true });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(map);
    map.attributionControl.setPrefix(false);
    const slot = $("#map-card-slot");
    const dayIds = date ? new Set(daySpots(date).map((s) => s.id)) : null;
    // 同一個座標的景點合成一個圖釘（成田山境內有幾棟共用座標），點了列出全部
    const groups = new Map();
    state.spots.forEach((sp) => {
      const k = `${sp.lat},${sp.lng}`;
      groups.has(k) ? groups.get(k).push(sp) : groups.set(k, [sp]);
    });
    let selected = null;
    groups.forEach((list) => {
      const n = list.length;
      const done = list.every(isDone);
      const dim = dayIds && !list.some((s) => dayIds.has(s.id));
      const label = n > 1 ? `${list[0].name} 等 ${n} 個` : list[0].name;
      const icon = L.divIcon({
        className: "pin" + (n > 1 ? " multi" : "") + (done ? " done" : "") + (dim ? " dim" : ""),
        html: `<span>${n > 1 ? n : ""}</span><em>${esc(label)}</em>`,
        iconSize: n > 1 ? [30, 30] : [22, 22], iconAnchor: n > 1 ? [15, 15] : [11, 11],
      });
      const m = L.marker([list[0].lat, list[0].lng], { icon, title: list.map((sp) => sp.name).join("、"), zIndexOffset: dim ? -500 : 0 }).addTo(map);
      m.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        if (selected) selected.getElement()?.classList.remove("sel");
        selected = m; m.getElement()?.classList.add("sel");
        slot.innerHTML = n > 1
          ? `<div class="map-multi"><div class="map-multi-head"><b>這裡有 ${n} 個景點</b><button class="map-close" aria-label="關閉">${ICON.x}</button></div>${list.map((sp) => mapCardHtml(sp, true)).join("")}</div>`
          : mapCardHtml(list[0]);
        const c = slot.querySelector(".map-close");
        if (c) c.onclick = close;
      });
    });
    const close = () => { slot.innerHTML = ""; if (selected) selected.getElement()?.classList.remove("sel"); selected = null; };
    map.on("click", close);
    // 放大到街道程度才顯示景點名稱
    const zoomClass = () => el.classList.toggle("labels", map.getZoom() >= 16);
    map.on("zoomend", zoomClass);

    // 目前位置：藍點＋附近範圍圈，走路時跟著移動
    let me = null, ring = null;
    const showMe = () => {
      if (!state.pos || !el.isConnected) return;
      const ll = [state.pos.lat, state.pos.lng];
      if (!me) {
        ring = L.circle(ll, { radius: NEAR, color: "#B8402A", weight: 1.5, opacity: .5, fillOpacity: .05, interactive: false, dashArray: "4 4" }).addTo(map);
        me = L.marker(ll, { icon: L.divIcon({ className: "me", html: "<i></i>", iconSize: [22, 22], iconAnchor: [11, 11] }), interactive: false, zIndexOffset: 1000 }).addTo(map);
      } else { me.setLatLng(ll); ring.setLatLng(ll); }
    };
    const nearest = state.pos ? Math.min(...state.spots.map((sp) => distance(state.pos, sp))) : Infinity;
    if (date) {
      map.fitBounds(daySpots(date).map((sp) => [sp.lat, sp.lng]), { padding: [48, 48], maxZoom: 16 });
    } else if (nearest < 30000) {
      // 人在景點附近（30 公里內）就對準自己，否則對準今天行程的景點
      map.setView([state.pos.lat, state.pos.lng], 16);
    } else {
      const list = daySpots(today().date);
      map.fitBounds((list.length ? list : state.spots).map((sp) => [sp.lat, sp.lng]), { padding: [48, 48], maxZoom: 16 });
    }
    zoomClass();
    showMe();
    watch(() => { if (currentRoute().name !== "map") return unwatch(); showMe(); });
    $("#map-me").onclick = async () => {
      if (!testPos) { state.pos = null; state.posError = null; await locate(); }
      if (state.pos) { showMe(); map.setView([state.pos.lat, state.pos.lng], Math.max(map.getZoom(), 16)); }
      else toast(state.posError || "暫時拿不到定位");
    };
  }

  // ---------- 播放器 ----------
  const SPEEDS = [1, 1.25, 1.5];
  let speed = +store("speed") || 1;
  if (!SPEEDS.includes(speed)) speed = 1;
  const speedLabel = (s) => `${s === 1 ? "1.0" : s}×`;

  function playSpot(id, autoplay) {
    const sp = spotById(id);
    if (!sp) return;
    if (state.current !== sp) {
      if (state.current) recordProgress();
      state.current = sp;
      audio.src = sp.audio;
      audio.defaultPlaybackRate = speed;
      audio.playbackRate = speed;
      setMediaSession(sp);
      // 上次沒聽完：從上次的地方接著聽
      const p = progress[sp.id];
      if (p && !p.done && p.t > 10 && p.t < (sp.duration || Infinity) - 15) {
        audio.addEventListener("loadedmetadata", () => {
          audio.currentTime = p.t;
          toast(`從上次的 ${fmtTime(p.t)} 繼續`);
        }, { once: true });
      }
    }
    if (autoplay) {
      if (audio.ended) audio.currentTime = 0;
      audio.play().catch(() => {});
      cacheAudio(sp);
    }
  }
  function sectionAt(sp, t) {
    let idx = 0;
    sp.sections.forEach((s, i) => { if ((s.start ?? Infinity) <= t + 0.05) idx = i; });
    return idx;
  }
  function jumpSection(delta) {
    const sp = state.current;
    if (!sp) return;
    const groups = secGroups(sp);
    const i = sectionAt(sp, audio.currentTime);
    const gi = groups.findIndex((g) => g.start <= i && i <= g.end);
    const inSec = audio.currentTime - (sp.sections[groups[gi].start].start || 0);
    // 「上一段」：已經播了 3 秒以上就回到這段開頭，否則跳到前一段
    const target = delta < 0 && inSec > 3 ? gi : gi + delta;
    if (target >= groups.length) { seekTo(audio.duration || sp.duration); return; }
    seekTo(sp.sections[groups[Math.max(0, target)].start].start || 0);
  }
  function seekTo(t) {
    const d = audio.duration || state.current?.duration || 0;
    audio.currentTime = Math.min(Math.max(t, 0), d ? d - 0.1 : t);
  }
  // 播完之後推薦的下一個：同一天（或同街區）還沒聽過、離這裡最近的
  function nextSpot(sp) {
    const pool = state.spots.filter((s) => s !== sp && !isDone(s) &&
      (s.area === sp.area || s.days.some((d) => sp.days.includes(d))));
    return pool.map((s) => ({ s, d: distance(sp, s) })).sort((a, b) => a.d - b.d)[0] || null;
  }
  function nextHtml(sp) {
    const n = nextSpot(sp);
    if (!n) return `<div class="next-card all-done"><b>這一帶的故事都聽完了</b><span>到導覽頁看看其他地區吧。</span></div>`;
    return `<div class="next-card"><div class="next-label">接著聽</div>
      <ul class="list flat">${spotCard(n.s, `從這裡${fmtWalk(n.d)} · ${fmtMin(n.s.duration)}`, { compact: true })}</ul></div>`;
  }

  function renderSpot(id) {
    const sp = spotById(id);
    if (!sp) { setTab(null, "找不到景點"); view.innerHTML = `<div class="empty">找不到這個景點。<a href="#/nearby">回首頁</a></div>`; return; }
    setTab(null, sp.name);
    playSpot(id, false);
    const t = typeOf(sp);
    const sub = [areaOf(sp)?.name, t.label, distIfNear(sp) != null ? fmtWalk(distIfNear(sp)) : null].filter(Boolean).join(" · ");
    const hasStarts = sp.sections.every((s) => typeof s.start === "number");
    const groups = secGroups(sp);
    const alt = [sp.name_ja !== sp.name ? sp.name_ja : null, sp.name_en].filter(Boolean).join(" · ");
    view.innerHTML = `<article class="player">
      <div class="p-hero" style="${sp.photo ? "" : "background:" + tintOf(sp)}">
        ${sp.photo ? `<img src="${esc(sp.photo)}" alt="${esc(sp.name)}">` : `<span class="p-hero-icon">${svg(t.icon, 56, 'stroke-width="1.3"')}</span>`}
        <div class="p-bar">
          <button class="p-back" id="p-back" aria-label="返回">${ICON.back}</button>
          <div class="p-bar-right">
            ${sp.verified ? `<span class="p-ver">已核對</span>` : ""}
            <button class="p-back" id="p-share" aria-label="分享">${ICON.share}</button>
          </div>
        </div>
        <div class="p-title">
          <div class="p-sub">${esc(sub)}</div>
          <h1>${esc(sp.name)}</h1>
          ${alt ? `<div class="p-ja">${esc(alt)}</div>` : ""}
        </div>
      </div>
      <div class="p-panel">
        ${offlineMissing(sp) ? `<p class="p-offline">${ICON.cloud}離線中，這個故事還沒下載。連上網路後就能聽。</p>` : ""}
        <div class="p-seek">
          <input class="seek" id="seek" type="range" min="0" step="0.1" value="0" max="${sp.duration || 0}" aria-label="播放進度">
          <div class="p-times"><span id="t-cur">0:00</span><span id="t-sec"></span><span id="t-dur">-${fmtTime(sp.duration)}</span></div>
        </div>
        <div class="p-ctrl">
          <button class="p-speed" id="speed" aria-label="播放速度">${speedLabel(speed)}</button>
          <button class="p-skip" id="back" aria-label="倒退 15 秒">${svg('<path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/>', 26)}<span>15</span></button>
          <button class="p-main" id="toggle" aria-label="播放">${ICON.play(30)}</button>
          <button class="p-skip" id="fwd" aria-label="快轉 15 秒">${svg('<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/>', 26)}<span>15</span></button>
          <button class="p-speed" id="nextsec" aria-label="下一段" ${groups.length > 1 && hasStarts ? "" : "disabled"}>${ICON.next}</button>
        </div>
      </div>
      <div class="p-sticky" id="p-sticky">
        <button class="mini-toggle" id="toggle2" aria-label="播放">${ICON.play(16)}</button>
        ${groups.length > 1 && hasStarts
          ? `<div class="chips">${groups.map((g) => `<button class="chip" data-sec="${g.start}" data-end="${g.end}" aria-pressed="false">${KINDS[g.kind] || g.kind}<small>${fmtTime(sp.sections[g.start].start)}</small></button>`).join("")}</div>`
          : `<span class="p-sticky-name">${esc(sp.name)}</span>`}
      </div>
      <div class="transcript">${sp.sections.map((s, i) => {
        const g = groups.find((x) => x.start <= i && i <= x.end);
        const srcs = g.end === i ? [...new Set(sp.sections.slice(g.start, g.end + 1).flatMap((x) => x.sources || []))] : [];
        return `<section class="t-card ${g.start === i ? "" : "cont"} ${g.end === i ? "" : "open"}" data-i="${i}">
        ${g.start === i ? `<div class="t-label">${KINDS[s.kind] || s.kind}</div>` : ""}
        ${s.text.split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("")}
        ${srcs.length ? `<details class="t-src"><summary>資料來源（${srcs.length}）</summary>${srcs.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(srcLabel(u))}</a>`).join("")}</details>` : ""}
      </section>`;
      }).join("")}</div>
      <div class="p-actions">
        <a class="btn-line" href="${walkUrl(sp)}" target="_blank" rel="noopener">${ICON.walk}步行導航</a>
        <a class="btn-line" href="#/map/${esc(sp.days[0] || "")}">${ICON.map}附近地圖</a>
      </div>
      <div id="next-slot">${nextHtml(sp)}</div>
      <footer class="p-foot">
        ${sp.photo_credit ? `<p>照片：${creditHtml(sp.photo_credit)}</p>` : ""}
        <p>語音由 AI 朗讀。${sp.verified ? "內容已核對。" : "內容整理自網路資料，傳說與網友說法僅供參考。"}</p>
      </footer>
    </article>`;

    $("#p-back").onclick = () => (state.navigated ? history.back() : (location.hash = "#/nearby"));
    $("#p-share").onclick = () => share(sp);
    const toggle = () => {
      if (offlineMissing(sp) && audio.paused) { toast("離線中，這個故事還沒下載"); return; }
      audio.paused ? (audio.play().catch(() => {}), cacheAudio(sp)) : audio.pause();
    };
    $("#toggle").onclick = toggle;
    $("#toggle2").onclick = toggle;
    $("#back").onclick = () => seekTo(audio.currentTime - 15);
    $("#fwd").onclick = () => seekTo(audio.currentTime + 15);
    $("#nextsec").onclick = () => jumpSection(1);
    $("#speed").onclick = () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]);
    const seek = $("#seek");
    seek.addEventListener("input", () => { seek.dataset.drag = "1"; $("#t-cur").textContent = fmtTime(+seek.value); paintSeek(); });
    seek.addEventListener("change", () => { delete seek.dataset.drag; seekTo(+seek.value); });
    $$("[data-sec]").forEach((b) => (b.onclick = () => {
      seekTo(sp.sections[+b.dataset.sec].start);
      if (audio.paused) toggle();
    }));
    lastSec = -1;
    updatePlayerUi();
  }
  function paintSeek() {
    const s = $("#seek");
    if (s) s.style.setProperty("--p", `${(+s.value / (+s.max || 1)) * 100}%`);
  }
  async function share(sp) {
    const url = location.href.split("#")[0].split("?")[0] + `#/spot/${sp.id}`;
    const data = { title: sp.name, text: `${sp.name}：${sp.summary}`, url };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(url); toast("已複製連結"); }
    } catch { /* 使用者取消 */ }
  }
  // 照片出處「作者 / 授權 / 原始網址」：網址顯示成連結
  function creditHtml(c) {
    return c.split(" / ").map((p) => /^https?:\/\//.test(p)
      ? `<a href="${esc(p)}" target="_blank" rel="noopener">原始檔案</a>` : esc(p)).join(" / ");
  }
  // 來源連結顯示成比較好讀的名稱
  function srcLabel(u) {
    try {
      const url = new URL(u);
      const host = url.hostname.replace(/^www\./, "");
      const wiki = host.match(/^(ja|zh|en)\.wikipedia\.org$/);
      if (wiki) return `${{ ja: "日文", zh: "中文", en: "英文" }[wiki[1]]}維基百科：${decodeURIComponent(url.pathname.split("/").pop()).replace(/_/g, " ")}`;
      const path = decodeURIComponent(url.pathname);
      return host + (path.length > 1 ? (path.length > 40 ? path.slice(0, 40) + "…" : path) : "");
    } catch { return u; }
  }
  function setSpeed(s) {
    speed = s; store("speed", String(s));
    audio.defaultPlaybackRate = s; audio.playbackRate = s;
    const b = $("#speed"); if (b) b.textContent = speedLabel(s);
    $$("[data-speed]").forEach((x) => x.setAttribute("aria-pressed", String(+x.dataset.speed === s)));
  }

  let lastSec = -1, lastSave = 0;
  function updatePlayerUi() {
    const sp = state.current;
    const route = currentRoute();
    const onPlayer = route.name === "spot";
    // 迷你播放列
    const mini = $("#mini");
    const showMini = !!sp && !onPlayer && (!audio.paused || audio.currentTime > 0);
    mini.hidden = !showMini;
    document.body.classList.toggle("has-mini", showMini);
    const dur = audio.duration || sp?.duration || 0;
    if (sp) {
      const sec = sp.sections[sectionAt(sp, audio.currentTime)];
      $("#mini-title").textContent = sp.name;
      $("#mini-sub").textContent = `${audio.paused ? "已暫停" : KINDS[sec?.kind] || "播放中"} · ${fmtTime(audio.currentTime)} / ${fmtTime(dur)}`;
      $("#mini-bar").style.width = dur ? `${Math.min(100, audio.currentTime / dur * 100)}%` : "0";
      $("#mini-photo").innerHTML = sp.photo ? `<img src="${esc(sp.photo)}" alt="">` : svg(typeOf(sp).icon, 18);
      const mb = $("#mini-btn");
      mb.innerHTML = audio.paused ? ICON.play(18) : ICON.pause(18);
      mb.setAttribute("aria-label", audio.paused ? "播放" : "暫停");
    }
    if (!onPlayer || !sp || route.id !== sp.id) return;
    const toggle = $("#toggle");
    if (!toggle) return;
    toggle.innerHTML = audio.paused ? ICON.play(30) : ICON.pause(30);
    toggle.setAttribute("aria-label", audio.paused ? "播放" : "暫停");
    $("#toggle2").innerHTML = audio.paused ? ICON.play(16) : ICON.pause(16);
    const seek = $("#seek");
    if (dur) seek.max = dur;
    if (!seek.dataset.drag) {
      seek.value = audio.currentTime;
      $("#t-cur").textContent = fmtTime(audio.currentTime);
      $("#t-dur").textContent = `-${fmtTime(dur - audio.currentTime)}`;
    }
    paintSeek();
    const i = sectionAt(sp, audio.currentTime);
    $("#t-sec").textContent = audio.currentTime > 0 ? KINDS[sp.sections[i].kind] || "" : "";
    $$("[data-sec]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.sec <= i && i <= +b.dataset.end)));
    $$(".t-card").forEach((s) => s.classList.toggle("current", +s.dataset.i === i && audio.currentTime > 0));
    if (i !== lastSec && lastSec !== -1 && !audio.paused) {
      const el = $(`.t-card[data-i="${i}"]`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      const chip = $(`[data-sec][aria-pressed="true"]`);
      if (chip) chip.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    }
    lastSec = i;
  }
  audio.addEventListener("timeupdate", () => {
    if (Date.now() - lastSave > 5000) { lastSave = Date.now(); recordProgress(); }
  });
  audio.addEventListener("pause", () => recordProgress());
  audio.addEventListener("ended", () => {
    recordProgress(true);
    const sp = state.current;
    if (currentRoute().name === "spot" && sp && currentRoute().id === sp.id) {
      const slot = $("#next-slot");
      if (slot) { slot.innerHTML = nextHtml(sp); slot.scrollIntoView({ behavior: "smooth", block: "center" }); }
    }
    const n = sp && nextSpot(sp);
    toast(n ? `聽完了！下一個推薦：${n.s.name}` : "聽完了！");
  });
  ["timeupdate", "play", "pause", "ended", "loadedmetadata", "seeked"].forEach((ev) =>
    audio.addEventListener(ev, () => { updatePlayerUi(); updatePositionState(); }));
  audio.addEventListener("error", () => {
    if (state.current && audio.src) toast(state.online ? "語音載入失敗，請稍後再試" : "離線中，這個故事還沒下載");
  });
  $("#mini-open").onclick = () => { if (state.current) location.hash = `#/spot/${state.current.id}`; };
  $("#mini-btn").onclick = () => (audio.paused ? audio.play().catch(() => {}) : audio.pause());

  // ---------- Media Session：通知列／鎖定畫面的播放控制，切到別的 App 也能控制 ----------
  function setMediaSession(sp) {
    if (!("mediaSession" in navigator)) return;
    const art = sp.photo
      ? [{ src: sp.photo, type: sp.photo.endsWith(".webp") ? "image/webp" : "image/jpeg" }]
      : [{ src: "icons/icon-512.png", sizes: "512x512", type: "image/png" }];
    navigator.mediaSession.metadata = new MediaMetadata({ title: sp.name, artist: "日本語音導覽", album: areaOf(sp)?.name || "", artwork: art });
  }
  if ("mediaSession" in navigator) {
    const h = {
      play: () => audio.play(),
      pause: () => audio.pause(),
      seekbackward: (d) => seekTo(audio.currentTime - (d.seekOffset || 15)),
      seekforward: (d) => seekTo(audio.currentTime + (d.seekOffset || 15)),
      seekto: (d) => seekTo(d.seekTime),
      previoustrack: () => jumpSection(-1),
      nexttrack: () => jumpSection(1),
    };
    for (const [k, fn] of Object.entries(h)) { try { navigator.mediaSession.setActionHandler(k, fn); } catch { /* 不支援的動作 */ } }
  }
  function updatePositionState() {
    if (!("mediaSession" in navigator) || !audio.duration || !isFinite(audio.duration)) return;
    try {
      navigator.mediaSession.setPositionState({ duration: audio.duration, playbackRate: audio.playbackRate, position: Math.min(audio.currentTime, audio.duration) });
    } catch { /* ignore */ }
  }

  // ---------- 離線：語音存進手機（Service Worker 從這裡拿） ----------
  const hasCaches = "caches" in window;
  async function refreshCached() {
    if (!hasCaches) return;
    try {
      const c = await caches.open("audio");
      const urls = new Set((await c.keys()).map((r) => r.url));
      state.cached = new Set(state.spots.filter((s) => urls.has(audioUrl(s))).map((s) => s.id));
    } catch { /* 私密瀏覽等情況 */ }
  }
  // 聽過的故事順便存起來，之後離線也能再聽
  async function cacheAudio(sp) {
    if (!hasCaches || !state.online || state.cached.has(sp.id)) return;
    try {
      const c = await caches.open("audio");
      const res = await fetch(sp.audio, { cache: "no-store" });
      if (res.ok && res.status === 200) { await c.put(audioUrl(sp), res); state.cached.add(sp.id); }
    } catch { /* 下次再試 */ }
  }
  let downloading = null;
  async function downloadSpots(list, onStep) {
    if (!hasCaches) { toast("這個瀏覽器不支援離線下載"); return; }
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
    downloading = { done: 0, total: list.length, failed: 0, stop: false };
    const ac = await caches.open("audio");
    const pc = await caches.open("media");
    let i = 0;
    const worker = async () => {
      while (i < list.length && !downloading.stop) {
        const sp = list[i++];
        try {
          if (!state.cached.has(sp.id)) {
            const res = await fetch(sp.audio, { cache: "no-store" });
            if (!res.ok) throw new Error(res.status);
            await ac.put(audioUrl(sp), res);
            state.cached.add(sp.id);
          }
          if (sp.photo && !(await pc.match(new URL(sp.photo, location.href).href))) await pc.add(sp.photo).catch(() => {});
        } catch { downloading.failed++; }
        downloading.done++;
        onStep && onStep();
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    const r = downloading;
    downloading = null;
    onStep && onStep();
    toast(r.stop ? "已停止下載" : r.failed ? `下載完成，有 ${r.failed} 個失敗，可以再按一次補下載` : "下載完成，離線也能聽了");
  }
  // 照片不大（全部約 12 MB），有網路時在背景慢慢存好，離線時清單才不會破圖
  async function precachePhotos() {
    if (!hasCaches || !state.online || navigator.connection?.saveData) return;
    try {
      const c = await caches.open("media");
      const have = new Set((await c.keys()).map((r) => r.url));
      for (const sp of state.spots) {
        if (!sp.photo || have.has(new URL(sp.photo, location.href).href)) continue;
        if (!state.online) return;
        await c.add(sp.photo).catch(() => {});
      }
    } catch { /* ignore */ }
  }
  // 照片載入失敗（離線又沒存到）：拿掉破圖，露出底下的色塊
  document.addEventListener("error", (e) => {
    if (e.target.tagName === "IMG") e.target.remove();
  }, true);
  async function clearDownloads() {
    if (!hasCaches) return;
    await caches.delete("audio");
    state.cached = new Set();
  }

  // ---------- 設定與離線下載 ----------
  async function renderSettings() {
    setTab("settings", "設定");
    const est = (list) => list.reduce((k, s) => k + (s.duration || 0) * AUDIO_BYTES_PER_SEC, 0);
    const total = state.spots.length;
    const t = today();
    const todayList = daySpots(t.date);
    const draw = async () => {
      if (currentRoute().name !== "settings") return;
      const n = state.cached.size;
      const missing = state.spots.filter((s) => !state.cached.has(s.id));
      const todayMissing = todayList.filter((s) => !state.cached.has(s.id));
      let used = "";
      try { const e = await navigator.storage?.estimate?.(); if (e?.usage) used = `目前用掉 ${fmtMB(e.usage)}`; } catch { /* ignore */ }
      const doneCount = state.spots.filter(isDone).length;
      const dl = downloading;
      view.innerHTML = guideHead("設定", "", "#/nearby") + `
      <section class="set-card">
        <h2>離線收聽</h2>
        <p class="set-text">日本街上網路不穩、漫遊又貴。出發前在 Wi-Fi 下先把語音存進手機，到現場不用網路也能聽。</p>
        <div class="dl-stat"><b>${n}</b><span>／${total} 個故事已下載</span></div>
        <div class="day-progress"><i style="width:${Math.round(n / total * 100)}%"></i></div>
        ${used ? `<small class="set-muted">${used}</small>` : ""}
        ${dl ? `<div class="dl-running"><span>下載中 ${dl.done}／${dl.total}</span><button class="btn-line small" id="dl-stop">停止</button></div>`
          : `<div class="btn-col">
          ${missing.length ? `<button class="btn-main" id="dl-all">${ICON.download}下載全部（約 ${fmtMB(est(missing))}）</button>` : `<p class="ok-line">${ICON.check}全部都下載好了</p>`}
          ${todayMissing.length && todayMissing.length < missing.length ? `<button class="btn-line" id="dl-today">只下載${t.inTrip ? "今天" : dayLabel(t.date).md}的 ${todayMissing.length} 個（約 ${fmtMB(est(todayMissing))}）</button>` : ""}
          ${n ? `<button class="link-btn danger" id="dl-clear">刪除已下載的語音</button>` : ""}
        </div>`}
      </section>
      <section class="set-card">
        <h2>播放速度</h2>
        <div class="chips left">${SPEEDS.map((s) => `<button class="chip" data-speed="${s}" aria-pressed="${s === speed}">${speedLabel(s)}</button>`).join("")}</div>
      </section>
      <section class="set-card">
        <h2>收聽紀錄</h2>
        <p class="set-text">已經聽完 ${doneCount} 個故事。沒聽完的故事，下次打開會從上次的地方接著播。</p>
        ${Object.keys(progress).length ? `<button class="link-btn danger" id="clear-progress">清除收聽紀錄</button>` : ""}
      </section>
      ${state.installPrompt ? `<section class="set-card"><h2>安裝到主畫面</h2><p class="set-text">像一般 App 一樣從桌面打開，長按圖示還有「附近景點」「今天行程」捷徑。</p><button class="btn-main" id="install">安裝 App</button></section>` : ""}
      <section class="set-card about">
        <h2>關於</h2>
        <p class="set-text">${total} 個景點故事，共約 ${(state.spots.reduce((k, s) => k + (s.duration || 0), 0) / 3600).toFixed(1)} 小時。每個故事分成史實、傳說、八卦、動漫典故，每段都附資料來源。</p>
        <ul class="credits">
          <li>地圖：© OpenStreetMap 貢獻者（ODbL），地圖程式 Leaflet（BSD）</li>
          <li>照片：Wikimedia Commons，作者與授權列在每個景點頁</li>
          <li>語音：AI 朗讀（Google Gemini）</li>
        </ul>
        <p class="set-muted">內容整理自公開資料，傳說與網友說法僅供參考；營業時間、參拜規定請以現場公告為準。</p>
      </section>`;
      const on = (id, fn) => { const b = $("#" + id); if (b) b.onclick = fn; };
      on("dl-all", () => downloadSpots(missing, draw));
      on("dl-today", () => downloadSpots(todayMissing, draw));
      on("dl-stop", () => { if (downloading) downloading.stop = true; });
      on("dl-clear", async () => { if (confirm("刪除後，離線時就不能聽這些故事。確定要刪除嗎？")) { await clearDownloads(); draw(); } });
      on("clear-progress", () => { if (confirm("清除所有「聽過了」和播放進度？")) { progress = {}; saveProgress(); draw(); } });
      on("install", async () => { const p = state.installPrompt; state.installPrompt = null; p.prompt(); await p.userChoice.catch(() => {}); draw(); });
      $$("[data-speed]").forEach((b) => (b.onclick = () => setSpeed(+b.dataset.speed)));
    };
    await refreshCached();
    draw();
  }

  // ---------- 路由 ----------
  function currentRoute() {
    const parts = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
    return { name: parts[0] || "nearby", id: parts[1], sub: parts[2] };
  }
  function setTab(tab, title) {
    document.title = `${title} · 日本語音導覽`;
    document.body.classList.toggle("on-player", tab === null);
    $$(".nav a").forEach((a) => {
      if (a.dataset.tab === tab) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }
  function render() {
    const r = currentRoute();
    if (r.name !== "nearby" && r.name !== "map") unwatch();
    window.scrollTo(0, 0);
    if (r.name === "map") renderMap(tripDays().includes(r.id) ? r.id : null);
    else if (r.name === "today") renderTrip(today().date);
    else if (r.name === "trip") renderTrip(r.id);
    else if (r.name === "guide") renderGuide(r.id, r.sub);
    else if (r.name === "spot") renderSpot(r.id);
    else if (r.name === "settings") renderSettings();
    else renderNearby();
    updatePlayerUi();
  }
  window.addEventListener("hashchange", () => { state.navigated = true; render(); });
  const onNet = () => {
    state.online = navigator.onLine;
    toast(state.online ? "已恢復連線" : "離線中：已下載的故事照樣能聽");
    const r = currentRoute().name;
    if (r !== "spot" && r !== "map") render();
  };
  window.addEventListener("online", onNet);
  window.addEventListener("offline", onNet);
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); state.installPrompt = e; });
  document.addEventListener("visibilitychange", () => { if (document.hidden) recordProgress(); });

  // ---------- 啟動 ----------
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  Promise.all([
    fetch("data/spots.json").then((r) => r.json()),
    fetch("data/areas.json").then((r) => r.json()),
  ]).then(async ([spots, areas]) => {
    state.spots = spots;
    state.areas = areas.areas;
    state.regions = areas.regions || [];
    state.countries = areas.countries || [];
    state.trip = areas.trip;
    await refreshCached();
    render();
    setTimeout(() => (window.requestIdleCallback || setTimeout)(precachePhotos), 4000);
  }).catch((e) => {
    view.innerHTML = `<div class="empty">資料載入失敗：${esc(e.message)}。請確認網路後重新整理。</div>`;
  });
})();
