/* seasonal.js — holiday themes. Loaded by customize.js on every page.
   On its own dates each holiday changes the accent colour and adds a light layer of falling things:
     Winter (snow, 1 Dec – 1 Jan) · Valentine's (hearts, 7–14 Feb) · Lucky March (clovers and coins, 10–17 Mar)
     Easter (eggs and petals, the week before Easter Sunday to Easter Monday) · Halloween (bats and embers, 20–31 Oct)
   Hidden extras: click the logo five times fast, and now and then a little surprise peeks in at the bottom of the screen.
   Settings → Appearance → Holiday themes: Auto (default), Off, or try any holiday now. Stored in localStorage "sf-season".
   Reduced motion: colours and the logo decoration only, nothing falls. */
(() => {
  const d = document, root = d.documentElement;
  if (window.SFSeason) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // <script src="seasonal.js" data-colors="off" data-hello="off">: falling layer and extras only (used on the landing page)
  const opt = document.currentScript?.dataset || {}, COLORS = opt.colors !== "off", HELLO = opt.hello !== "off";

  const SEASONS = {
    winter:    { name: "Winter",        hello: "It's snowing on StudyFlow",            acc: "186,216,240", hi: "236,246,255", lo: "84,116,148",  deep: "140,176,206", find: "present" },
    valentine: { name: "Valentine's",   hello: "Happy Valentine's week",               acc: "236,112,146", hi: "255,196,212", lo: "128,40,70",   deep: "200,70,110",  find: "heart" },
    luck:      { name: "Lucky March",   hello: "Feeling lucky? Happy St Patrick's",    acc: "84,200,128",  hi: "184,242,196", lo: "24,100,52",   deep: "44,150,88",   find: "clover" },
    easter:    { name: "Easter",        hello: "Happy Easter",                         acc: "196,168,240", hi: "236,222,255", lo: "100,80,150",  deep: "160,130,210", find: "egg" },
    halloween: { name: "Halloween",     hello: "Spooky season is here",                acc: "245,140,40",  hi: "255,198,120", lo: "128,58,10",   deep: "210,100,20",  find: "pumpkin" }
  };

  // Easter Sunday (Gregorian calendar)
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3), h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  function seasonOn(now = new Date()) {
    const y = now.getFullYear(), m = now.getMonth() + 1, day = now.getDate();
    const t = new Date(y, now.getMonth(), day).getTime(), E = easter(y).getTime(), D = 864e5;
    if (t >= E - 7 * D && t <= E + D) return "easter";
    if (m === 12 || (m === 1 && day === 1)) return "winter";
    if (m === 2 && day >= 7 && day <= 14) return "valentine";
    if (m === 3 && day >= 10 && day <= 17) return "luck";
    if (m === 10 && day >= 20) return "halloween";
    return null;
  }
  const getChoice = () => { try { return new URLSearchParams(location.search).get("season") || localStorage.getItem("sf-season") || "auto"; } catch { return "auto"; } };
  const pick = c => c === "off" ? null : SEASONS[c] ? c : seasonOn();

  /* ── colours: drawn over the accent picked in Settings while the holiday is on ── */
  const VARS = ["--acc", "--acc-hi", "--acc-lo", "--acc-deep", "--gold", "--gold-hi", "--gold-lo", "--gold-deep"];
  function paintVars(id) {
    const s = SEASONS[id], st = root.style;
    if (!s || !COLORS) return;
    st.setProperty("--acc", s.acc); st.setProperty("--acc-hi", s.hi); st.setProperty("--acc-lo", s.lo); st.setProperty("--acc-deep", s.deep);
    st.setProperty("--gold", `rgb(${s.acc})`); st.setProperty("--gold-hi", `rgb(${s.hi})`); st.setProperty("--gold-lo", `rgb(${s.lo})`); st.setProperty("--gold-deep", `rgb(${s.deep})`);
  }

  const css = d.createElement("style");
  css.textContent = `
#sf-season{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:250;}
html[data-season]:not([data-season-colors]) ::selection{background:rgba(var(--acc),.35);}
html[data-season="winter"] .brand-mark,html[data-season="winter"] .ai-mark{position:relative;}
html[data-season="winter"] .brand-mark::after{content:"";position:absolute;left:-3px;right:-3px;top:-5px;height:11px;border-radius:9px 9px 6px 6px;
  background:radial-gradient(circle at 20% 100%,#fff 4px,transparent 5px),radial-gradient(circle at 55% 110%,#fff 5px,transparent 6px),linear-gradient(#fff,#e8f2fb);
  box-shadow:0 2px 6px rgba(160,200,235,.5);pointer-events:none;}
html[data-season="halloween"] .brand-mark{box-shadow:0 0 22px rgba(245,140,40,.55);}
html[data-season="valentine"] .brand-mark{animation:sfBeat 1.6s ease-in-out infinite;}
@keyframes sfBeat{0%,40%,100%{transform:scale(1)}20%{transform:scale(1.08)}}
.sf-hello{position:fixed;left:50%;bottom:calc(88px + env(safe-area-inset-bottom));transform:translate(-50%,16px);opacity:0;z-index:260;display:flex;align-items:center;gap:.7rem;
  padding:.6rem .7rem .6rem 1rem;border-radius:14px;background:rgba(14,12,9,.92);border:1px solid rgba(var(--acc),.45);color:#f6ecd6;font:500 .86rem/1.3 'DM Sans',system-ui,sans-serif;
  box-shadow:0 14px 40px rgba(0,0,0,.5);transition:all .45s cubic-bezier(.2,.8,.2,1);max-width:calc(100vw - 2rem);}
.sf-hello.on{opacity:1;transform:translate(-50%,0);}
.sf-hello b{color:rgb(var(--acc-hi));font-weight:700;}
.sf-hello a{color:rgb(var(--acc-hi));}
.sf-hello button{border:0;background:none;color:#a89c84;cursor:pointer;font-size:1.1rem;line-height:1;padding:.3rem .45rem;border-radius:8px;}
.sf-hello button:hover{color:#fff;}
.sf-find{position:fixed;bottom:-70px;z-index:255;width:58px;height:58px;border:0;padding:0;background:none;cursor:pointer;transition:bottom .9s cubic-bezier(.3,1.5,.5,1),transform .3s;
  filter:drop-shadow(0 6px 14px rgba(0,0,0,.5));}
.sf-find.on{bottom:calc(8px + env(safe-area-inset-bottom));}
.sf-find:hover{transform:rotate(-8deg) scale(1.08);}
.sf-find:focus-visible{outline:2px solid rgb(var(--acc-hi));outline-offset:4px;border-radius:12px;}
.sf-find svg{width:100%;height:100%;}
@media (max-width:860px){.sf-hello{bottom:calc(84px + env(safe-area-inset-bottom));}.sf-find.on{bottom:calc(70px + env(safe-area-inset-bottom));}}`;
  d.head.appendChild(css);

  /* ── falling things ── */
  const TAU = Math.PI * 2;
  const DRAW = {
    flake(c, p) {                                     // soft snow, some as six-armed flakes
      if (p.kind) {
        c.strokeStyle = `rgba(240,248,255,${p.a})`; c.lineWidth = Math.max(1, p.r / 5); c.beginPath();
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6; c.moveTo(0, 0); c.lineTo(Math.cos(a) * p.r, Math.sin(a) * p.r);
          c.moveTo(Math.cos(a) * p.r * .55, Math.sin(a) * p.r * .55); c.lineTo(Math.cos(a + .5) * p.r * .8, Math.sin(a + .5) * p.r * .8); }
        c.stroke();
      } else { c.fillStyle = `rgba(255,255,255,${p.a})`; c.shadowColor = "rgba(200,230,255,.8)"; c.shadowBlur = p.r * 2; c.beginPath(); c.arc(0, 0, p.r * .45, 0, TAU); c.fill(); c.shadowBlur = 0; }
    },
    heart(c, p) {
      const r = p.r; c.fillStyle = p.kind ? `rgba(255,190,210,${p.a})` : `rgba(236,90,130,${p.a})`; c.beginPath();
      c.moveTo(0, r * .35); c.bezierCurveTo(-r * 1.1, -r * .35, -r * .45, -r * 1.05, 0, -r * .45); c.bezierCurveTo(r * .45, -r * 1.05, r * 1.1, -r * .35, 0, r * .35); c.fill();
    },
    clover(c, p) {
      if (p.kind) {                                   // gold coin
        c.fillStyle = `rgba(232,190,70,${p.a})`; c.beginPath(); c.ellipse(0, 0, p.r * .7 * Math.abs(Math.cos(p.flip)) + 1, p.r * .7, 0, 0, TAU); c.fill();
        c.strokeStyle = `rgba(255,236,160,${p.a})`; c.lineWidth = 1; c.stroke(); return;
      }
      const r = p.r * .42; c.fillStyle = `rgba(80,190,110,${p.a})`;
      for (let i = 0; i < 3; i++) { const a = i * TAU / 3 - Math.PI / 2; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, r, 0, TAU); c.fill(); }
      c.strokeStyle = `rgba(60,150,80,${p.a})`; c.lineWidth = Math.max(1, p.r / 7); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r, r * 1.6, r * .4, r * 2.6); c.stroke();
    },
    egg(c, p) {
      if (p.kind) { c.fillStyle = `rgba(255,236,246,${p.a * .9})`; c.beginPath(); c.ellipse(0, 0, p.r * .35, p.r * .65, 0, 0, TAU); c.fill(); return; } // petal
      const cols = ["196,168,240", "250,190,210", "170,220,200", "255,226,150", "170,206,250"], col = cols[p.c % cols.length];
      c.fillStyle = `rgba(${col},${p.a})`; c.beginPath(); c.ellipse(0, 0, p.r * .62, p.r * .82, 0, 0, TAU); c.fill();
      c.save(); c.clip(); c.fillStyle = `rgba(255,255,255,${p.a * .55})`; c.fillRect(-p.r, -p.r * .12, p.r * 2, p.r * .18); c.fillRect(-p.r, p.r * .3, p.r * 2, p.r * .1); c.restore();
    },
    bat(c, p) {
      if (p.kind) { c.fillStyle = `rgba(255,${130 + p.c % 60},40,${p.a})`; c.shadowColor = "rgba(255,140,40,.9)"; c.shadowBlur = 8; c.beginPath(); c.arc(0, 0, p.r * .22, 0, TAU); c.fill(); c.shadowBlur = 0; return; } // ember
      const w = Math.sin(p.flip * 3) * .5 + .6, r = p.r; c.fillStyle = `rgba(20,14,24,${Math.min(1, p.a + .3)})`; c.strokeStyle = `rgba(245,140,40,${p.a * .6})`; c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, 0);
      c.quadraticCurveTo(-r * .5, -r * w, -r * 1.3, -r * .2 * w); c.quadraticCurveTo(-r * .9, r * .05, -r * .7, r * .3); c.quadraticCurveTo(-r * .4, r * .1, 0, r * .3);
      c.quadraticCurveTo(r * .4, r * .1, r * .7, r * .3); c.quadraticCurveTo(r * .9, r * .05, r * 1.3, -r * .2 * w); c.quadraticCurveTo(r * .5, -r * w, 0, 0);
      c.fill(); c.stroke();
    }
  };
  const SHAPE = { winter: "flake", valentine: "heart", luck: "clover", easter: "egg", halloween: "bat" };
  const KINDS = { winter: .35, valentine: .4, luck: .2, easter: .45, halloween: .5 };   // share of the second kind (flakes, pink hearts, coins, petals, embers)

  let cv, cx, parts = [], raf = 0, cur = null, W = 0, H = 0, last = 0, bursts = [];
  function mk(id, top) {
    const r = id === "winter" ? 3 + Math.random() * 6 : 7 + Math.random() * 9, kind = Math.random() < KINDS[id] ? 1 : 0;
    const up = id === "halloween" && kind;                            // embers rise
    return { x: Math.random() * W, y: top ? Math.random() * H : up ? H + 20 : -20, r, kind, c: (Math.random() * 99) | 0,
      vy: (up ? -1 : 1) * (id === "winter" ? 18 + r * 5 : 22 + Math.random() * 26), vx: (Math.random() - .5) * (id === "halloween" && !kind ? 60 : 14),
      sw: Math.random() * TAU, ss: .6 + Math.random() * 1.2, rot: Math.random() * TAU, vr: (Math.random() - .5) * 1.4, flip: Math.random() * TAU,
      a: id === "winter" ? .35 + Math.random() * .5 : id === "easter" ? .5 + Math.random() * .35 : .28 + Math.random() * .35 };
  }
  function size() { W = innerWidth; H = innerHeight; const dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  const count = () => Math.round(Math.min(W * H / 22000, cur === "winter" ? 70 : 34));
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
    cx.clearRect(0, 0, W, H);
    const draw = DRAW[SHAPE[cur]];
    const all = parts.concat(bursts);
    for (const p of all) {
      p.sw += dt * p.ss; p.flip += dt * 4; p.rot += p.vr * dt;
      if (p.g) p.vy += 260 * dt;                                       // bursts fall back down
      p.x += (p.vx + Math.sin(p.sw) * 16) * dt; p.y += p.vy * dt;
      if (p.life != null) p.life -= dt;
      cx.save(); cx.translate(p.x, p.y); if (SHAPE[cur] !== "bat") cx.rotate(p.rot * .5);
      if (p.life != null) cx.globalAlpha = Math.max(0, Math.min(1, p.life));
      draw(cx, p); cx.restore();
    }
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.y > H + 30 || p.y < -40 || p.x < -60 || p.x > W + 60) parts[i] = mk(cur, false);
    }
    bursts = bursts.filter(p => p.life > 0 && p.y < H + 40);
    const n = count(); while (parts.length < n) parts.push(mk(cur, true)); if (parts.length > n) parts.length = n;
  }
  function start() {
    if (reduced || raf) return;
    if (!cv) { cv = d.createElement("canvas"); cv.id = "sf-season"; cv.setAttribute("aria-hidden", "true"); cx = cv.getContext("2d"); }
    d.body.appendChild(cv); size(); parts = []; last = 0; raf = requestAnimationFrame(frame);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; cv?.remove(); parts = []; bursts = []; }
  addEventListener("resize", () => { if (raf) size(); });
  d.addEventListener("visibilitychange", () => { if (!cur) return; if (d.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (cv && !raf && !reduced) { last = 0; raf = requestAnimationFrame(frame); } });

  function burst(x, y, n = 70) {
    if (!cur || reduced) return;
    if (!raf) start();
    for (let i = 0; i < n; i++) {
      const p = mk(cur, false), a = Math.random() * TAU, sp = 120 + Math.random() * 320;
      Object.assign(p, { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160, g: 1, life: 1.6 + Math.random() * 1.2, a: Math.min(1, p.a + .35) });
      bursts.push(p);
    }
  }

  /* ── hello note, once per holiday per year ── */
  function hello(id) {
    if (!HELLO) return;
    const key = `sf-season-hello-${id}-${new Date().getFullYear()}`;
    try { if (localStorage.getItem(key) || getChoice() !== "auto") return; localStorage.setItem(key, "1"); } catch { return; }
    const n = d.createElement("div"); n.className = "sf-hello"; n.setAttribute("role", "status");
    n.innerHTML = `<span><b>${SEASONS[id].hello}.</b> Holiday theme on until the day's over. <a href="settings.html#s-look">Change</a></span><button type="button" aria-label="Close">×</button>`;
    d.body.appendChild(n); requestAnimationFrame(() => requestAnimationFrame(() => n.classList.add("on")));
    const bye = () => { n.classList.remove("on"); setTimeout(() => n.remove(), 500); };
    n.querySelector("button").onclick = bye; setTimeout(bye, 7000);
  }

  /* ── easter eggs ── */
  const ART = {
    present: `<svg viewBox="0 0 64 64"><rect x="9" y="26" width="46" height="32" rx="4" fill="#c0392b"/><rect x="6" y="18" width="52" height="11" rx="3" fill="#e74c3c"/><rect x="28" y="18" width="8" height="40" fill="#f5dc8a"/><path d="M32 18c-6-10-16-9-14-3 1 4 9 3 14 3zm0 0c6-10 16-9 14-3-1 4-9 3-14 3z" fill="#f5dc8a"/></svg>`,
    heart: `<svg viewBox="0 0 64 64"><path d="M32 56C10 40 4 30 4 20 4 11 11 5 19 5c6 0 10 3 13 8 3-5 7-8 13-8 8 0 15 6 15 15 0 10-6 20-28 36z" fill="#ec5a82"/><path d="M18 14c-4 1-7 5-6 10" stroke="#ffd1de" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`,
    clover: `<svg viewBox="0 0 64 64"><g fill="#3fa65e"><circle cx="22" cy="20" r="11"/><circle cx="42" cy="20" r="11"/><circle cx="22" cy="38" r="11"/><circle cx="42" cy="38" r="11"/></g><circle cx="32" cy="29" r="5" fill="#2e8a4a"/><path d="M33 34q4 14-4 26" stroke="#2e8a4a" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`,
    egg: `<svg viewBox="0 0 64 64"><ellipse cx="32" cy="35" rx="20" ry="25" fill="#c4a8f0"/><path d="M12 30q10-6 20 0t20 0" stroke="#fff" stroke-width="4" fill="none"/><path d="M13 42q10 6 19 0t19 0" stroke="#fbd0e0" stroke-width="4" fill="none"/><circle cx="25" cy="21" r="3" fill="#fff8c8"/><circle cx="40" cy="22" r="2.5" fill="#fff8c8"/></svg>`,
    pumpkin: `<svg viewBox="0 0 64 64"><path d="M31 14c0-5 3-8 7-9" stroke="#4a7a2a" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="20" cy="38" rx="14" ry="18" fill="#e07a1f"/><ellipse cx="44" cy="38" rx="14" ry="18" fill="#e07a1f"/><ellipse cx="32" cy="38" rx="14" ry="20" fill="#f58c28"/><path d="M22 32l5 5h-7zM42 32l-5 5h7zM22 46q10 7 20 0l-4 2-3-3-3 3-3-3-3 3z" fill="#2a1606"/></svg>`
  };
  function foundCount(id) { try { return JSON.parse(localStorage.getItem("sf-season-found") || "{}")[`${id}-${new Date().getFullYear()}`] || 0; } catch { return 0; } }
  function addFound(id) {
    try { const o = JSON.parse(localStorage.getItem("sf-season-found") || "{}"), k = `${id}-${new Date().getFullYear()}`; o[k] = (o[k] || 0) + 1; localStorage.setItem("sf-season-found", JSON.stringify(o)); return o[k]; } catch { return 1; }
  }
  function note(html, ms = 4200) {
    d.querySelectorAll(".sf-hello").forEach(x => x.remove());
    const n = d.createElement("div"); n.className = "sf-hello"; n.setAttribute("role", "status"); n.innerHTML = `<span>${html}</span>`;
    d.body.appendChild(n); requestAnimationFrame(() => requestAnimationFrame(() => n.classList.add("on")));
    setTimeout(() => { n.classList.remove("on"); setTimeout(() => n.remove(), 500); }, ms);
  }
  let peekT = 0;
  function peek(id) {                                // now and then a little surprise peeks in at the bottom; click it
    clearTimeout(peekT);
    if (Math.random() > .4) return;
    peekT = setTimeout(() => {
      if (cur !== id || d.hidden) return;
      const b = d.createElement("button"); b.type = "button"; b.className = "sf-find"; b.setAttribute("aria-label", `You found a hidden ${SEASONS[id].find}. Click it`);
      b.innerHTML = ART[SEASONS[id].find]; b.style.left = (10 + Math.random() * 75) + "%";
      d.body.appendChild(b); requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add("on")));
      const gone = setTimeout(() => { b.classList.remove("on"); setTimeout(() => b.remove(), 900); }, 14000);
      b.onclick = () => {
        clearTimeout(gone); const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 90);
        const n = addFound(id); b.remove();
        note(`<b>You found one!</b> That's ${n} hidden ${SEASONS[id].find}${n === 1 ? "" : "s"} this ${SEASONS[id].name === "Winter" ? "winter" : SEASONS[id].name}.`);
      };
    }, 15000 + Math.random() * 25000);
  }
  let clicks = [], goT = 0;
  d.addEventListener("click", e => {                 // five quick clicks on the logo
    const m = e.target.closest(".brand-mark,.ai-mark"); if (!m || !cur || e.button) return;
    const link = m.closest("a[href]"), now = Date.now();
    clicks = clicks.filter(t => now - t < 1500); clicks.push(now);
    clearTimeout(goT);
    if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey) {   // the logo is a link: follow it only if no second click comes
      e.preventDefault();
      if (clicks.length < 5) goT = setTimeout(() => { if (clicks.length === 1) location.href = link.href; clicks = []; }, 380);
    }
    if (clicks.length >= 5) {
      clicks = [];
      const r = m.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 110);
      note(`<b>${SEASONS[cur].hello}!</b>${reduced ? "" : " You found the logo surprise."}`);
    }
  }, true);

  /* ── switching ── */
  function apply() {
    const id = pick(getChoice());
    if (id === cur) { if (id) paintVars(id); return; }
    cur = id; stop(); clearTimeout(peekT); d.querySelectorAll(".sf-find").forEach(x => x.remove());
    if (!id) {
      delete root.dataset.season;
      VARS.forEach(v => root.style.removeProperty(v));
      window.SFPrefs?.reapply?.();                                       // put the accent picked in Settings back
      return;
    }
    root.dataset.season = id; if (!COLORS) root.dataset.seasonColors = "off"; paintVars(id);
    const go = () => { start(); hello(id); peek(id); };
    if (d.body) go(); else d.addEventListener("DOMContentLoaded", go, { once: true });
  }
  apply();
  addEventListener("storage", e => { if (e.key === "sf-season") apply(); });

  window.SFSeason = {
    SEASONS, easter, seasonOn,
    get: () => ({ choice: getChoice(), active: cur, auto: seasonOn() }),
    set(choice) { try { localStorage.setItem("sf-season", choice); } catch {} apply(); },
    found: foundCount, burst,
    repaint: () => cur && paintVars(cur)                // customize.js calls this after it sets the accent
  };
})();
