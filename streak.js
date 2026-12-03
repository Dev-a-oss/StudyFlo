/* streak.js — study streaks, streak freezes and the rewards they unlock. window.SFStreak.
   A streak is the run of days you opened StudyFlow (users/{uid}.loginDates).
   Freezes: every 7 days in a row earns one (hold up to 2). When you miss days, the next visit spends freezes to cover the gap,
   as long as there are enough. Stored on users/{uid}.streakFreeze = { n, used: [days], earned: [days] }.
   Rewards unlock from your BEST streak, so they stay yours even if a streak ends. */
(() => {
  if (window.SFStreak) return;
  const dk = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const back = (d, n = 1) => { const x = new Date(d); x.setDate(x.getDate() - n); return x; };
  const MAX_FREEZE = 2;

  const REWARDS = [
    { need: 3,   id: "spark",    type: "badge",  name: "Spark",          icon: "flame",          desc: "A flame badge next to your name" },
    { need: 7,   id: "freeze",   type: "perk",   name: "Streak freezes", icon: "snowflake",      desc: "Earn a freeze for every 7 days in a row. It covers a missed day for you" },
    { need: 7,   id: "ember",    type: "accent", name: "Ember",          icon: "palette",        desc: "A copper-red accent colour" },
    { need: 14,  id: "flame",    type: "frame",  name: "Flame ring",     icon: "circle-dashed",  desc: "A fiery ring around your profile photo" },
    { need: 30,  id: "sapphire", type: "accent", name: "Sapphire",       icon: "palette",        desc: "A deep blue accent colour" },
    { need: 60,  id: "laurel",   type: "frame",  name: "Laurel ring",    icon: "circle-dashed",  desc: "A green and gold laurel ring" },
    { need: 100, id: "amethyst", type: "accent", name: "Amethyst",       icon: "palette",        desc: "A rich violet accent colour" },
    { need: 100, id: "century",  type: "badge",  name: "Century",        icon: "medal",          desc: "A badge for 100 days in a row" },
    { need: 180, id: "aurora",   type: "frame",  name: "Aurora ring",    icon: "circle-dashed",  desc: "A slowly shifting northern-lights ring" },
    { need: 365, id: "crown",    type: "frame",  name: "Crown ring",     icon: "crown",          desc: "The gold crown ring for a full year" }
  ];
  const MILESTONES = [...new Set(REWARDS.map(r => r.need))];

  const cleanFreeze = f => ({ n: Math.max(0, Math.min(MAX_FREEZE, +f?.n || 0)),
    used: Array.isArray(f?.used) ? f.used.filter(x => typeof x === "string").slice(-60) : [],
    earned: Array.isArray(f?.earned) ? f.earned.filter(x => typeof x === "string").slice(-60) : [] });

  // current and best streak; days covered by a freeze count towards the run but not as days studied
  function compute(loginDates, freeze, now = new Date()) {
    const seen = new Set((loginDates || []).filter(x => typeof x === "string")), fz = new Set(cleanFreeze(freeze).used);
    const on = k => seen.has(k) || fz.has(k);
    let d = new Date(now); d.setHours(0, 0, 0, 0);
    if (!on(dk(d))) d = back(d);                         // yesterday still counts until midnight
    let cur = 0; while (on(dk(d))) { cur++; d = back(d); }
    let best = 0, run = 0, prev = null;
    [...new Set([...seen, ...fz])].sort().forEach(k => {
      const t = new Date(k + "T00:00:00"); run = prev && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = t;
    });
    return { cur, best: Math.max(best, cur), studied: seen.size };
  }

  // Run once per visit (the dashboard does, after recording today). Spends freezes on a gap, earns one every 7 days.
  // Returns { freeze, changed, events: [{ type: "used", days } | { type: "earned" }] }
  function settle(loginDates, freeze, now = new Date()) {
    const f = cleanFreeze(freeze), events = [], seen = new Set(loginDates || []);
    const today = new Date(now); today.setHours(0, 0, 0, 0); const tk = dk(today);
    const on = k => seen.has(k) || f.used.includes(k);
    // gap: missed days between the last day you were here and today
    const gap = []; let d = back(today);
    while (!on(dk(d)) && gap.length <= MAX_FREEZE) { gap.push(dk(d)); d = back(d); }
    if (gap.length && gap.length <= f.n && on(dk(d)) && seen.has(tk)) {
      f.used.push(...gap); f.n -= gap.length; events.push({ type: "used", days: gap.slice().reverse() });
    }
    const { cur } = compute([...seen], f, now);
    if (seen.has(tk) && cur >= 7 && cur % 7 === 0 && !f.earned.includes(tk) && f.n < MAX_FREEZE) {
      f.n++; f.earned.push(tk); events.push({ type: "earned" });
    }
    return { freeze: f, changed: events.length > 0, events };
  }

  const unlocked = best => REWARDS.filter(r => best >= r.need);
  const next = best => REWARDS.find(r => best < r.need) || null;
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  // pages that know the real numbers remember them, so the appearance settings can show unlocked colours
  function remember(best, frame) {
    if (best > +LS.get("sf-best-streak", 0)) LS.set("sf-best-streak", String(best));
    if (frame !== undefined) LS.set("sf-frame", frame || "");
    paintFrames();
  }
  const bestKnown = () => +LS.get("sf-best-streak", 0) || 0;
  // rewards unlocked since the last celebration (shown once)
  function fresh(best) {
    let seen = []; try { seen = JSON.parse(LS.get("sf-rewards-seen", "[]")); } catch {}
    const out = unlocked(best).filter(r => !seen.includes(r.id));
    return { list: out, mark() { LS.set("sf-rewards-seen", JSON.stringify(unlocked(best).map(r => r.id))); } };
  }
  // the chosen frame on your own avatars (sidebar, top bar, profile)
  function paintFrames() {
    const f = LS.get("sf-frame", ""), ok = f && REWARDS.some(r => r.id === f && r.type === "frame" && bestKnown() >= r.need);
    document.querySelectorAll("[data-my-avatar],#topAv,#sideAv").forEach(el => {
      [...el.classList].filter(c => c.startsWith("sf-fr-")).forEach(c => el.classList.remove(c));
      if (ok && el.id !== "pfp") el.classList.add("sf-fr-" + f);
    });
    const ring = document.getElementById("ring");
    if (ring && ring.classList.contains("pfp-ring")) {
      [...ring.classList].filter(c => c.startsWith("pf-")).forEach(c => ring.classList.remove(c));
      if (ok) ring.classList.add("pf-" + f);
    }
  }

  const css = document.createElement("style");
  css.textContent = `
.sf-fr-flame{box-shadow:0 0 0 2px #0b0907,0 0 0 4px #f97316,0 0 14px rgba(249,115,22,.55)!important;}
.sf-fr-laurel{box-shadow:0 0 0 2px #0b0907,0 0 0 4px #4ead6b,0 0 0 6px #d4af37!important;}
.sf-fr-aurora{animation:sfAur 6s linear infinite;}
.sf-fr-crown{box-shadow:0 0 0 2px #0b0907,0 0 0 4px #f5dc8a,0 0 0 6px #b8860b,0 0 18px rgba(245,220,138,.6)!important;}
@keyframes sfAur{0%{box-shadow:0 0 0 2px #0b0907,0 0 0 4px #34d399,0 0 14px rgba(52,211,153,.5)}33%{box-shadow:0 0 0 2px #0b0907,0 0 0 4px #60a5fa,0 0 14px rgba(96,165,250,.5)}66%{box-shadow:0 0 0 2px #0b0907,0 0 0 4px #c084fc,0 0 14px rgba(192,132,252,.5)}100%{box-shadow:0 0 0 2px #0b0907,0 0 0 4px #34d399,0 0 14px rgba(52,211,153,.5)}}
.pfp-ring.pf-flame{background:conic-gradient(from 200deg,#fde68a,#f97316,#dc2626,#f97316,#fde68a,#f97316,#dc2626,#fde68a);box-shadow:0 0 44px rgba(249,115,22,.45);}
.pfp-ring.pf-laurel{background:repeating-conic-gradient(from 0deg,#4ead6b 0 14deg,#2e7d4a 14deg 22deg,#d4af37 22deg 30deg);box-shadow:0 0 40px rgba(78,173,107,.35);}
.pfp-ring.pf-aurora{background:conic-gradient(#34d399,#60a5fa,#c084fc,#f472b6,#34d399);animation:spin 12s linear infinite;box-shadow:0 0 50px rgba(96,165,250,.4);}
.pfp-ring.pf-crown{background:conic-gradient(from 210deg,#fff4c2,#f5dc8a,#b8860b,#fff4c2,#d4af37,#8a6416,#fff4c2);box-shadow:0 0 60px rgba(245,220,138,.55);padding:6px;}
@keyframes spin{to{transform:rotate(360deg)}}
#sf-reward{position:fixed;inset:0;z-index:400;display:grid;place-items:center;padding:1rem;background:rgba(0,0,0,.62);backdrop-filter:blur(5px);opacity:0;transition:opacity .3s;
  --sfr-ember:226,110,64;--sfr-sapphire:86,140,230;--sfr-amethyst:160,120,226;}
#sf-reward.on{opacity:1;}
.sfr-card{width:min(440px,100%);max-height:calc(100dvh - 2rem);overflow:auto;padding:1.6rem 1.4rem 1.2rem;border-radius:22px;background:#0d0b08;border:1px solid rgba(var(--acc),.35);
  text-align:center;box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 60px rgba(var(--acc),.12);transform:scale(.94) translateY(8px);transition:transform .45s cubic-bezier(.3,1.5,.5,1);font-family:'DM Sans',system-ui,sans-serif;color:#f6ecd6;}
#sf-reward.on .sfr-card{transform:none;}
.sfr-burst{width:96px;height:96px;margin:0 auto .9rem;border-radius:50%;display:grid;place-content:center;color:#120e06;
  background:radial-gradient(circle at 35% 30%,rgb(var(--acc-hi)),rgb(var(--acc)) 55%,rgb(var(--acc-deep)));box-shadow:0 0 0 6px rgba(var(--acc),.15),0 0 50px rgba(var(--acc),.45);}
.sfr-burst span{font:700 2.3rem/1 'Cormorant Garamond',Georgia,serif;}
.sfr-burst small{font-size:.7rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin-top:-.1rem;}
.sfr-card h3{font:600 1.7rem/1.1 'Cormorant Garamond',Georgia,serif;}
.sfr-card > p{color:#a89c84;font-size:.88rem;margin:.35rem 0 1rem;}
.sfr-card ul{list-style:none;display:grid;gap:.5rem;text-align:left;margin:0;padding:0;}
.sfr-card li{display:flex;align-items:center;gap:.75rem;padding:.65rem .75rem;border-radius:14px;border:1px solid rgba(255,255,255,.07);background:rgba(255,255,255,.02);}
.sfr-i{width:38px;height:38px;flex:none;border-radius:12px;display:grid;place-items:center;background:rgba(var(--acc),.12);color:rgb(var(--acc-hi));}
.sfr-i.accent{background:linear-gradient(145deg,rgba(var(--c),.9),rgba(var(--c),.45));color:#fff;}
.sfr-i svg{width:18px;height:18px;}
.sfr-t{flex:1;min-width:0;}
.sfr-t b{display:block;font-size:.92rem;}
.sfr-t small{display:block;font-size:.76rem;color:#a89c84;line-height:1.4;}
.sfr-b{flex:none;min-height:34px;padding:0 .8rem;border-radius:10px;border:1px solid rgba(var(--acc),.45);background:rgba(var(--acc),.1);color:rgb(var(--acc-hi));font-weight:600;font-size:.78rem;cursor:pointer;}
.sfr-b:disabled{opacity:.7;cursor:default;}
.sfr-ft{display:flex;align-items:center;justify-content:space-between;margin-top:1.1rem;}
.sfr-ft a{color:rgb(var(--acc-hi));font-size:.85rem;}
.sfr-ok{min-height:44px;padding:0 1.4rem;border-radius:12px;border:0;font-weight:700;cursor:pointer;color:#120e06;background:linear-gradient(145deg,rgb(var(--acc-hi)),rgb(var(--acc)) 55%,rgb(var(--acc-deep)));}
.sfr-ok:focus-visible,.sfr-b:focus-visible{outline:2px solid rgb(var(--acc-hi));outline-offset:2px;}
@media (prefers-reduced-motion:reduce){.sf-fr-aurora,.pfp-ring.pf-aurora{animation:none;}}`;
  document.head.appendChild(css);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paintFrames); else paintFrames();
  // avatars are often painted after sign-in, so repaint a few times early on
  [800, 2500, 6000].forEach(t => setTimeout(paintFrames, t));

  // wear a frame: remembered here, and pages that can write to the account save it (listen for "sf:frame")
  function wear(id) {
    LS.set("sf-frame", id || ""); paintFrames();
    dispatchEvent(new CustomEvent("sf:frame", { detail: { frame: id || "" } }));
  }

  // the "you unlocked something" card, shown once per reward
  function celebrate(list, cur, best, done) {
    if (!list.length || document.getElementById("sf-reward")) return;
    const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const top = list[list.length - 1].need, ov = document.createElement("div");
    ov.id = "sf-reward"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "sfRwT");
    const acts = r => r.type === "accent" ? `<button type="button" class="sfr-b" data-accent="${r.id}">Use it</button>`
      : r.type === "frame" ? `<button type="button" class="sfr-b" data-frame="${r.id}">Wear it</button>` : "";
    ov.innerHTML = `<div class="sfr-card">
      <div class="sfr-burst" aria-hidden="true"><span>${Math.max(cur, top)}</span><small>days</small></div>
      <h3 id="sfRwT">${list.length === 1 ? "You unlocked a reward" : `You unlocked ${list.length} rewards`}</h3>
      <p>${best >= top && cur >= top ? `${cur} days in a row. Keep the flow going.` : `For your best streak of ${best} days.`}</p>
      <ul>${list.map(r => `<li><span class="sfr-i ${r.type}" ${r.type === "accent" ? `style="--c:var(--sfr-${r.id})"` : ""}><i data-lucide="${r.icon}"></i></span>
        <span class="sfr-t"><b>${esc(r.name)}</b><small>${esc(r.desc)}</small></span>${acts(r)}</li>`).join("")}</ul>
      <div class="sfr-ft"><a href="profile.html#rewards">All rewards</a><button type="button" class="sfr-ok">Nice</button></div></div>`;
    document.body.appendChild(ov); window.lucide && lucide.createIcons();
    requestAnimationFrame(() => ov.classList.add("on"));
    const r = ov.querySelector(".sfr-burst").getBoundingClientRect(); window.SFSeason?.burst?.(r.left + r.width / 2, r.top + r.height / 2, 80);
    const close = () => { done?.(); ov.classList.remove("on"); setTimeout(() => ov.remove(), 300); removeEventListener("keydown", key); };
    const key = e => { if (e.key === "Escape") close(); };
    addEventListener("keydown", key);
    ov.addEventListener("click", e => {
      const a = e.target.closest("[data-accent]"), f = e.target.closest("[data-frame]");
      if (a) { window.SFPrefs?.set({ accent: a.dataset.accent }); a.textContent = "Using it"; a.disabled = true; }
      if (f) { wear(f.dataset.frame); f.textContent = "Wearing it"; f.disabled = true; }
      if (e.target === ov || e.target.closest(".sfr-ok")) close();
    });
    ov.querySelector(".sfr-ok").focus();
  }

  window.SFStreak = { dk, compute, settle, REWARDS, MILESTONES, MAX_FREEZE, unlocked, next, remember, bestKnown, fresh, paintFrames, cleanFreeze, celebrate, wear };
})();
