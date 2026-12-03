/* customize.js — StudyFlow appearance preferences
   Load in <head> (not deferred) so the chosen look applies before first paint.
   Exposes window.SFPrefs: get(), set(patch), on(fn), openPanel(), ACCENTS, BACKGROUNDS. */
(() => {
  const KEY = "sf-prefs", IMG_KEY = "sf-bg-image";

  const ACCENTS = {
    gold:      { name: "Gold",      acc: "212,175,55",  hi: "245,220,138", lo: "138,100,22", deep: "184,134,11" },
    rose:      { name: "Rose gold", acc: "214,150,132", hi: "245,206,193", lo: "128,74,62",  deep: "184,112,96" },
    champagne: { name: "Champagne", acc: "222,198,150", hi: "248,234,204", lo: "140,118,80", deep: "190,163,112" },
    platinum:  { name: "Platinum",  acc: "196,201,209", hi: "238,240,244", lo: "104,110,122", deep: "156,163,175" },
    emerald:   { name: "Emerald",   acc: "72,196,146",  hi: "170,238,204", lo: "26,104,74",  deep: "44,150,108" },
    // streak rewards (streak.js): unlocked by your best study streak
    ember:     { name: "Ember",     acc: "226,110,64",  hi: "255,190,152", lo: "120,44,18",  deep: "196,80,40",   need: 7 },
    sapphire:  { name: "Sapphire",  acc: "86,140,230",  hi: "178,208,255", lo: "30,60,130",  deep: "60,104,200",  need: 30 },
    amethyst:  { name: "Amethyst",  acc: "160,120,226", hi: "218,198,255", lo: "72,48,128",  deep: "124,88,196",  need: 100 }
  };
  const bestStreak = () => { try { return +localStorage.getItem("sf-best-streak") || 0; } catch { return 0; } };
  const open_ = k => !ACCENTS[k]?.need || bestStreak() >= ACCENTS[k].need;
  const BACKGROUNDS = {
    aurora: "Aurora",
    dust:   "Gold dust",
    grid:   "Blueprint",
    plain:  "Plain",
    image:  "Your photo"
  };
  const DEFAULTS = { accent: "gold", bg: "aurora", dim: 0.6, blur: 0, font: "serif", density: "comfortable",
                     widgets: { order: [], hidden: ["log"] }, t: 0 };   // the study log is on Profile too, so it starts hidden here

  const read = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { ...DEFAULTS }; } };
  let prefs = read();
  const listeners = new Set();
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── Apply to CSS variables (runs immediately, before paint) ── */
  function applyVars() {
    const a = (open_(prefs.accent) && ACCENTS[prefs.accent]) || ACCENTS.gold;
    const st = root.style;
    st.setProperty("--acc", a.acc); st.setProperty("--acc-hi", a.hi);
    st.setProperty("--acc-lo", a.lo); st.setProperty("--acc-deep", a.deep);
    st.setProperty("--gold", `rgb(${a.acc})`); st.setProperty("--gold-hi", `rgb(${a.hi})`);
    st.setProperty("--gold-lo", `rgb(${a.lo})`); st.setProperty("--gold-deep", `rgb(${a.deep})`);
    st.setProperty("--serif", prefs.font === "sans" ? "'DM Sans',system-ui,sans-serif" : "'Cormorant Garamond',Georgia,serif");
    root.dataset.density = prefs.density;
    root.dataset.bg = prefs.bg;
    root.dataset.font = prefs.font;
    window.SFSeason?.repaint();                       // a holiday theme (seasonal.js) keeps its colours on top
  }
  applyVars();

  /* ── Background layer ── */
  let bgEl, dustStop = null;
  function ensureBg() {
    if (bgEl) return bgEl;
    bgEl = document.createElement("div");
    bgEl.className = "sf-bg"; bgEl.setAttribute("aria-hidden", "true");
    document.body.prepend(bgEl);
    return bgEl;
  }
  function stopDust() { if (dustStop) { dustStop(); dustStop = null; } }
  function startDust(host) {
    const c = document.createElement("canvas"); host.appendChild(c);
    const x = c.getContext("2d");
    let w, h, dpr, parts, raf;
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = c.width = innerWidth * dpr; h = c.height = innerHeight * dpr;
      c.style.width = innerWidth + "px"; c.style.height = innerHeight + "px";
      const n = Math.round(Math.min(140, innerWidth * innerHeight / 9000));
      parts = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h,
        r: (Math.random() * 1.6 + .4) * dpr, s: (Math.random() * .25 + .05) * dpr, p: Math.random() * 6.28 }));
    };
    const draw = t => {
      x.clearRect(0, 0, w, h);
      const col = getComputedStyle(root).getPropertyValue("--acc-hi").trim() || "245,220,138";
      for (const q of parts) {
        q.y -= q.s; q.x += Math.sin(t / 3000 + q.p) * .15 * dpr;
        if (q.y < -5) { q.y = h + 5; q.x = Math.random() * w; }
        const a = .25 + .55 * Math.abs(Math.sin(t / 1400 + q.p));
        x.beginPath(); x.arc(q.x, q.y, q.r, 0, 6.283);
        x.fillStyle = `rgba(${col},${a})`; x.shadowColor = `rgba(${col},.8)`; x.shadowBlur = 6 * dpr; x.fill();
      }
      if (!reduced) raf = requestAnimationFrame(draw);
    };
    resize(); addEventListener("resize", resize);
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", resize); c.remove(); };
  }
  function renderBg() {
    const host = ensureBg();
    stopDust();
    host.innerHTML = "";
    host.style.backgroundImage = "";
    host.dataset.kind = prefs.bg;
    if (prefs.bg === "aurora") {
      host.innerHTML = '<i class="sf-blob b1"></i><i class="sf-blob b2"></i><i class="sf-blob b3"></i>';
    } else if (prefs.bg === "dust") {
      dustStop = startDust(host);
    } else if (prefs.bg === "image") {
      let img = null; try { img = localStorage.getItem(IMG_KEY); } catch {}
      if (img) {
        const pic = document.createElement("div"); pic.className = "sf-pic";
        pic.style.backgroundImage = `url("${img}")`;
        pic.style.filter = prefs.blur ? `blur(${prefs.blur}px)` : "";
        const shade = document.createElement("div"); shade.className = "sf-shade";
        shade.style.opacity = prefs.dim;
        host.append(pic, shade);
      }
    }
  }

  /* ── Widgets (order / visibility) ── */
  function applyWidgets() {
    const all = [...document.querySelectorAll("[data-widget]")];
    if (!all.length) return;
    const order = prefs.widgets.order.length ? prefs.widgets.order : all.map(w => w.dataset.widget);
    all.forEach(w => {
      const id = w.dataset.widget, i = order.indexOf(id);
      w.style.order = i < 0 ? 99 : i;
      w.hidden = prefs.widgets.hidden.includes(id);
    });
  }

  function emit() { listeners.forEach(fn => { try { fn(prefs); } catch (e) { console.error(e); } }); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {} }
  function set(patch, { silent = false, fromRemote = false } = {}) {
    prefs = { ...prefs, ...patch, t: fromRemote ? (patch.t || Date.now()) : Date.now() };
    save(); applyVars(); renderBg(); applyWidgets();
    if (!silent) emit();
  }

  /* ── Panel ── */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let panel, scrim, lastFocus;
  function buildPanel() {
    scrim = document.createElement("div"); scrim.className = "sfp-scrim";
    panel = document.createElement("aside");
    panel.className = "sfp"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-labelledby", "sfpTitle");
    document.body.append(scrim, panel);
    scrim.addEventListener("click", closePanel);
    panel.addEventListener("keydown", e => { if (e.key === "Escape") closePanel(); });
  }
  function paint() {
    const widgets = [...document.querySelectorAll("[data-widget]")];
    const order = prefs.widgets.order.length ? prefs.widgets.order.filter(id => widgets.some(w => w.dataset.widget === id))
                                             : widgets.map(w => w.dataset.widget);
    widgets.forEach(w => { if (!order.includes(w.dataset.widget)) order.push(w.dataset.widget); });
    const nameOf = id => widgets.find(w => w.dataset.widget === id)?.dataset.name || id;
    let hasImg = false; try { hasImg = !!localStorage.getItem(IMG_KEY); } catch {}

    panel.innerHTML = `
      <header class="sfp-hd"><h2 id="sfpTitle">Customize</h2>
        <button class="sfp-x" data-act="close" aria-label="Close">&times;</button></header>
      <div class="sfp-body">
        <section><h3>Accent</h3><div class="sfp-swatches">
          ${Object.entries(ACCENTS).map(([k, a]) => open_(k) ? `<button class="sfp-sw" data-accent="${k}" aria-pressed="${prefs.accent === k}"
             style="--c:${a.acc};--h:${a.hi};--l:${a.lo}"><i></i><span>${a.name}</span></button>`
             : `<button class="sfp-sw locked" disabled title="Unlocks with a ${a.need}-day study streak" style="--c:${a.acc};--h:${a.hi};--l:${a.lo}"><i></i><span>${a.need}-day streak</span></button>`).join("")}
        </div></section>

        <section><h3>Background</h3><div class="sfp-bgs">
          ${Object.entries(BACKGROUNDS).map(([k, n]) => `<button class="sfp-bg" data-bg="${k}" aria-pressed="${prefs.bg === k}"><i class="pv pv-${k}"></i><span>${n}</span></button>`).join("")}
        </div>
        <div class="sfp-photo" ${prefs.bg === "image" ? "" : "hidden"}>
          <label class="sfp-file"><input type="file" accept="image/*" data-act="photo"><span>${hasImg ? "Change photo" : "Choose a photo"}</span></label>
          ${hasImg ? '<button class="sfp-link" data-act="rmphoto">Remove</button>' : ""}
          <p class="sfp-hint" data-hint>${hasImg ? "" : "JPG or PNG. Stays on this device."}</p>
          <label class="sfp-range">Dim <input type="range" min="0.2" max="0.9" step="0.05" value="${prefs.dim}" data-act="dim"></label>
          <label class="sfp-range">Blur <input type="range" min="0" max="16" step="1" value="${prefs.blur}" data-act="blur"></label>
        </div></section>

        <section><h3>Headings</h3><div class="sfp-seg">
          <button data-font="serif" aria-pressed="${prefs.font === "serif"}" style="font-family:'Cormorant Garamond',serif;font-size:1.05rem">Classic</button>
          <button data-font="sans" aria-pressed="${prefs.font === "sans"}">Modern</button>
        </div></section>

        <section><h3>Layout</h3><div class="sfp-seg">
          <button data-density="comfortable" aria-pressed="${prefs.density === "comfortable"}">Comfortable</button>
          <button data-density="compact" aria-pressed="${prefs.density === "compact"}">Compact</button>
        </div></section>

        ${order.length ? `<section><h3>Widgets</h3><ul class="sfp-widgets">
          ${order.map((id, i) => `<li><label><input type="checkbox" data-wid="${esc(id)}" ${prefs.widgets.hidden.includes(id) ? "" : "checked"}> ${esc(nameOf(id))}</label>
            <span><button data-up="${i}" aria-label="Move ${esc(nameOf(id))} up" ${i === 0 ? "disabled" : ""}>&uarr;</button>
            <button data-down="${i}" aria-label="Move ${esc(nameOf(id))} down" ${i === order.length - 1 ? "disabled" : ""}>&darr;</button></span></li>`).join("")}
        </ul></section>` : ""}
      </div>
      <footer class="sfp-ft"><button class="sfp-link" data-act="reset">Reset to default</button><span class="sfp-sync" id="sfpSync"></span></footer>`;

    panel.querySelector('[data-act="close"]').onclick = closePanel;
    panel.querySelectorAll("[data-accent]").forEach(b => b.onclick = () => { set({ accent: b.dataset.accent }); paint(); });
    panel.querySelectorAll("[data-bg]").forEach(b => b.onclick = () => { set({ bg: b.dataset.bg }); paint(); panel.querySelector(`[data-bg="${b.dataset.bg}"]`).focus(); });
    panel.querySelectorAll("[data-font]").forEach(b => b.onclick = () => { set({ font: b.dataset.font }); paint(); });
    panel.querySelectorAll("[data-density]").forEach(b => b.onclick = () => { set({ density: b.dataset.density }); paint(); });
    const dim = panel.querySelector('[data-act="dim"]'), blur = panel.querySelector('[data-act="blur"]');
    if (dim) dim.oninput = () => set({ dim: +dim.value });
    if (blur) blur.oninput = () => set({ blur: +blur.value });
    const file = panel.querySelector('[data-act="photo"]');
    if (file) file.onchange = () => file.files[0] && loadPhoto(file.files[0]);
    const rm = panel.querySelector('[data-act="rmphoto"]');
    if (rm) rm.onclick = () => { try { localStorage.removeItem(IMG_KEY); } catch {} renderBg(); paint(); };
    panel.querySelector('[data-act="reset"]').onclick = () => {
      try { localStorage.removeItem(IMG_KEY); } catch {}
      set({ ...DEFAULTS, widgets: { order: [], hidden: [] } }); paint();
    };
    panel.querySelectorAll("[data-wid]").forEach(cb => cb.onchange = () => {
      const hidden = new Set(prefs.widgets.hidden);
      cb.checked ? hidden.delete(cb.dataset.wid) : hidden.add(cb.dataset.wid);
      set({ widgets: { order, hidden: [...hidden] } });
    });
    const move = (i, d) => { const o = order.slice(); [o[i], o[i + d]] = [o[i + d], o[i]];
      set({ widgets: { order: o, hidden: prefs.widgets.hidden } }); paint();
      panel.querySelector(`[data-${d < 0 ? "up" : "down"}="${i + d}"]`)?.focus(); };
    panel.querySelectorAll("[data-up]").forEach(b => b.onclick = () => move(+b.dataset.up, -1));
    panel.querySelectorAll("[data-down]").forEach(b => b.onclick = () => move(+b.dataset.down, 1));
    const sync = panel.querySelector("#sfpSync");
    if (sync) sync.textContent = window.SFPrefs.synced ? "Saved to your account" : "Saved on this device";
  }

  function loadPhoto(f) {
    const hint = panel.querySelector("[data-hint]");
    if (!f.type.startsWith("image/")) { hint.textContent = "Please choose an image file."; return; }
    hint.textContent = "Processing…";
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      const max = 1920, s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let data = c.toDataURL("image/jpeg", .82);
      if (data.length > 3.2e6) data = c.toDataURL("image/jpeg", .6);
      try { localStorage.setItem(IMG_KEY, data); }
      catch { hint.textContent = "That image is too large to store. Try a smaller one."; return; }
      set({ bg: "image" }); paint();
    };
    img.onerror = () => { URL.revokeObjectURL(url); hint.textContent = "Couldn't read that image."; };
    img.src = url;
  }

  function openPanel() {
    if (!panel) buildPanel();
    lastFocus = document.activeElement;
    paint();
    scrim.classList.add("on"); panel.classList.add("on");
    setTimeout(() => panel.querySelector("button")?.focus(), 30);
  }
  function closePanel() {
    panel?.classList.remove("on"); scrim?.classList.remove("on");
    lastFocus?.focus?.();
  }

  window.SFPrefs = {
    ACCENTS, BACKGROUNDS, synced: false,
    get: () => prefs,
    set, openPanel, closePanel,
    on: fn => (listeners.add(fn), () => listeners.delete(fn)),
    // adopt prefs saved to the account if they are newer than this device's copy
    adoptRemote(remote) {
      if (remote && typeof remote === "object" && (remote.t || 0) > (prefs.t || 0)) {
        set({ ...DEFAULTS, ...remote }, { silent: true, fromRemote: true });
        if (panel?.classList.contains("on")) paint();
      }
    },
    refreshWidgets: applyWidgets,
    accentOpen: open_,
    reapply: applyVars
  };


  // Broken profile photos (expired or rate-limited links) fall back to a person icon
  if (!window.__sfAvFallback) {
    window.__sfAvFallback = true;
    const AV = ".av,.bav,.conv-av,.mu-av,.pu-av,.big-av,.ch-av,.av-inner,.sp-av,.ss-av,.feed-av,.mcard-av,.lb-av,.modal-av,.gm-av,.shout-from,.cmt .av,.p-hd .av,#callAv,#icAv,#topAvatar,[data-my-avatar]";
    const ICON = '<svg viewBox="0 0 24 24" width="55%" height="55%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>';
    document.addEventListener("error", e => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || img.dataset.sfFallback) return;
      const box = img.closest(AV); if (!box) return;
      img.dataset.sfFallback = "1";
      const wrap = document.createElement("span");
      wrap.style.cssText = "display:grid;place-items:center;width:100%;height:100%;color:inherit";
      wrap.innerHTML = ICON; img.replaceWith(wrap);
    }, true);
  }

  const boot = () => { renderBg(); applyWidgets(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

/* Liquid glass layer: glass.css styles it, glass.js moves it. Loaded here so every app page gets it. */
(() => {
  const d = document, root = d.documentElement;
  if (root.classList.contains("sfg")) return;
  root.classList.add("sfg");
  const l = d.createElement("link"); l.rel = "stylesheet"; l.href = "glass.css"; d.head.appendChild(l);
  const s = d.createElement("script"); s.src = "glass.js"; s.defer = true; d.head.appendChild(s);
})();

/* Boot-up intro: the short logo animation in the style picked in Settings (Gold Ink by default) (or a different one
   each time with "Surprise me"), once per browser session.
   Tap or press any key to skip. Off with Settings → Appearance, reduced motion, or ?nointro. */
(() => {
  const d = document, root = d.documentElement;
  let off = false;
  try { off = localStorage.getItem("sf-intro") === "off" || sessionStorage.getItem("sf-intro-seen") === "1"; } catch {}
  if (off || /[?&]nointro\b/.test(location.search) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try { sessionStorage.setItem("sf-intro-seen", "1"); } catch {}
  const ov = d.createElement("div"); ov.id = "sf-intro"; ov.setAttribute("role", "presentation");
  ov.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:#0a0806;transition:opacity .5s ease;cursor:pointer";
  ov.innerHTML = '<canvas style="width:100%;height:100%;display:block"></canvas><span style="position:absolute;left:0;right:0;bottom:calc(18px + env(safe-area-inset-bottom));text-align:center;font:600 11px/1 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:rgba(217,205,177,.45)">Tap to skip</span>';
  root.appendChild(ov);
  const cv = ov.firstChild;
  let run = null, gone = false;
  const end = () => {
    if (gone) return; gone = true; run?.stop();
    ov.style.opacity = "0"; ov.style.pointerEvents = "none"; setTimeout(() => ov.remove(), 520);
    removeEventListener("keydown", end, true);
  };
  ov.addEventListener("click", end); addEventListener("keydown", end, true);
  setTimeout(end, 6000);                                   // never block the app
  const s = d.createElement("script"); s.src = "intro.js";
  s.onload = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    let sound = true; try { sound = localStorage.getItem("sf-intro-sound") !== "off"; } catch {}
    const all = Object.keys(window.SFIntro.styles || { liquid: 1 });
    let style = "ink"; try { style = localStorage.getItem("sf-intro-style") || "ink"; } catch {}
    if (style === "random") {             // a different one from last time
      let last = ""; try { last = localStorage.getItem("sf-intro-last") || ""; } catch {}
      const pool = all.filter(x => x !== last); style = pool[Math.floor(Math.random() * pool.length)];
      try { localStorage.setItem("sf-intro-last", style); } catch {}
    }
    run = window.SFIntro.play(cv, { style, variant: "short", sound, keepEnd: true, onDone: end });
  };
  s.onerror = end; d.head.appendChild(s);
})();
