/* glass.js — StudyFlow "liquid glass" motion.
   A glass lens slides (and briefly stretches, like liquid) under whatever is selected:
   the phone tab bar, the sidebar, in-page tabs, segmented controls and filter chips.
   Loaded on every app page by customize.js. No dependencies. */
(() => {
  if (window.SFGlass) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const crossPage = "CSSViewTransitionRule" in window;   // browser animates between pages itself
  const canHover = matchMedia("(hover: hover)").matches;

  // SVG filter that bends the backdrop of the tab bar (used by Chromium; ignored elsewhere)
  function addRefraction() {
    if (document.getElementById("sfg-refract")) return;
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("width", "0"); s.setAttribute("height", "0"); s.setAttribute("aria-hidden", "true");
    s.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    s.innerHTML = `<filter id="sfg-refract" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.006 0.02" numOctaves="2" seed="11" result="n"/>
      <feGaussianBlur in="n" stdDeviation="2.5" result="nb"/>
      <feDisplacementMap in="SourceGraphic" in2="nb" scale="26" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    document.body.appendChild(s);
  }

  /* ── the lens ── */
  class Lens {
    constructor(host, cls = "") {
      this.host = host; this.el = document.createElement("span");
      this.el.className = "sfg-lens " + cls; this.el.setAttribute("aria-hidden", "true");
      host.appendChild(this.el); this.r = null; this.anim = null;
    }
    attach() { if (this.el.parentNode !== this.host) this.host.appendChild(this.el); }
    rectOf(t) { return { x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight }; }
    now() { // where the lens is right now, even mid-animation
      if (!this.r) return null;
      if (!this.anim) return this.r;
      const m = new DOMMatrixReadOnly(getComputedStyle(this.el).transform);
      return { x: m.m41, y: m.m42, w: this.el.offsetWidth, h: this.el.offsetHeight };
    }
    set(r) {
      this.r = r; const s = this.el.style;
      s.width = r.w + "px"; s.height = r.h + "px"; s.transform = `translate(${r.x}px,${r.y}px)`;
    }
    show(on) { this.el.classList.toggle("on", on); }
    to(target, { animate = true, duration = 520 } = {}) {
      const r = target.nodeType ? this.rectOf(target) : target, from = this.now();
      this.anim?.cancel(); this.anim = null;
      if (!from || !animate || reduced || !this.el.classList.contains("on")) { this.set(r); return; }
      const dx = r.x - from.x, dy = r.y - from.y, dist = Math.hypot(dx, dy);
      if (dist < 1 && Math.abs(r.w - from.w) < 1) { this.set(r); return; }
      // stretch along the direction of travel, squeeze across it: the "liquid" part
      const k = Math.min(.38, dist / 420), horiz = Math.abs(dx) >= Math.abs(dy);
      const sx = horiz ? 1 + k : 1 - k * .45, sy = horiz ? 1 - k * .45 : 1 + k;
      const ox = Math.sign(dx) * Math.min(6, dist * .04), oy = Math.sign(dy) * Math.min(5, dist * .04);
      const mid = (a, b) => a + (b - a) * .5;
      const tf = (x, y, a = 1, b = 1) => `translate(${x}px,${y}px) scale(${a},${b})`;
      this.set(r);
      this.anim = this.el.animate([
        { transform: tf(from.x, from.y), width: from.w + "px", height: from.h + "px" },
        { transform: tf(mid(from.x, r.x), mid(from.y, r.y), sx, sy), width: mid(from.w, r.w) + "px", height: mid(from.h, r.h) + "px", offset: .45 },
        { transform: tf(r.x + ox, r.y + oy, 1 - k * .15, 1 + k * .15), width: r.w + "px", height: r.h + "px", offset: .8 },
        { transform: tf(r.x, r.y), width: r.w + "px", height: r.h + "px" }
      ], { duration, easing: "cubic-bezier(.25,.8,.25,1)" });
      this.anim.onfinish = () => { this.anim = null; };
    }
    pop(target) { // appear in place with a small wobble
      this.set(this.rectOf(target)); this.show(true);
      if (reduced) return;
      const { x, y } = this.r;
      this.el.animate([
        { transform: `translate(${x}px,${y}px) scale(.6,.6)`, opacity: 0 },
        { transform: `translate(${x}px,${y}px) scale(1.08,.94)`, opacity: 1, offset: .6 },
        { transform: `translate(${x}px,${y}px) scale(1,1)`, opacity: 1 }
      ], { duration: 420, easing: "cubic-bezier(.3,.8,.3,1)" });
    }
  }

  /* ── phone tab bar ── */
  function tabbar() {
    const bar = document.querySelector(".tabbar"); if (!bar) return;
    const tabs = [...bar.querySelectorAll("a")]; if (!tabs.length) return;
    const file = p => (p.split("/").pop() || "index.html").split("?")[0].split("#")[0] || "index.html";
    const here = file(location.pathname);
    let active = tabs.findIndex(a => a.classList.contains("on"));
    if (active < 0) active = tabs.findIndex(a => file(a.getAttribute("href") || "") === here);
    tabs.forEach((a, i) => { a.classList.toggle("on", i === active); if (i === active) a.setAttribute("aria-current", "page"); });
    const fixed = getComputedStyle(bar).position === "fixed";
    bar.classList.toggle("inflow", !fixed); document.documentElement.classList.toggle("sfg-float", fixed);
    const lens = new Lens(bar);
    const visible = () => getComputedStyle(bar).display !== "none";

    // continue the slide from the tab you tapped on the previous page
    let from = -1; try { from = +(sessionStorage.getItem("sf-tab-from") ?? -1); sessionStorage.removeItem("sf-tab-from"); } catch {}
    const place = () => {
      if (!visible()) return;
      if (active >= 0) {
        if (from >= 0 && from !== active && tabs[from]) { lens.set(lens.rectOf(tabs[from])); lens.show(true); requestAnimationFrame(() => lens.to(tabs[active])); }
        else { lens.set(lens.rectOf(tabs[active])); lens.show(true); }
      } else if (from >= 0 && tabs[from]) { lens.set(lens.rectOf(tabs[from])); lens.show(true); requestAnimationFrame(() => lens.show(false)); }
      from = -1;
    };
    requestAnimationFrame(place);
    addEventListener("resize", () => { if (visible() && active >= 0) { lens.to(tabs[active], { animate: false }); lens.show(true); } });

    const go = i => {
      const a = tabs[i]; if (!a) return;
      if (i === active) { lens.to(a); return; }
      if (!crossPage) try { sessionStorage.setItem("sf-tab-from", String(active >= 0 ? active : i)); } catch {}
      tabs.forEach((t, j) => t.classList.toggle("on", j === i));
      if (active < 0) lens.pop(a); else lens.to(a);
      active = i;
      setTimeout(() => { location.href = a.href; }, reduced ? 0 : 300);
    };

    // tap, or press and slide your finger along the bar
    let drag = null, suppress = false;
    const tabAt = x => { let best = 0, d = 1e9; tabs.forEach((t, i) => { const r = t.getBoundingClientRect(), c = r.left + r.width / 2; if (Math.abs(c - x) < d) { d = Math.abs(c - x); best = i; } }); return best; };
    bar.addEventListener("pointerdown", e => { if (e.button) return; drag = { x: e.clientX, id: e.pointerId, moved: false }; });
    bar.addEventListener("pointermove", e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x) < 8) return;
      if (!drag.moved) { drag.moved = true; bar.setPointerCapture?.(e.pointerId); lens.show(true); }
      const br = bar.getBoundingClientRect(), i = tabAt(e.clientX), w = tabs[i].offsetWidth;
      const x = Math.max(6, Math.min(br.width - w - 6, e.clientX - br.left - w / 2));
      lens.anim?.cancel(); lens.anim = null;
      lens.set({ x, y: tabs[i].offsetTop, w, h: tabs[i].offsetHeight });
      tabs.forEach((t, j) => t.classList.toggle("hot", j === i));
    });
    const end = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved; drag = null; tabs.forEach(t => t.classList.remove("hot"));
      if (moved) { suppress = true; setTimeout(() => suppress = false, 50); go(tabAt(e.clientX)); }
    };
    bar.addEventListener("pointerup", end); bar.addEventListener("pointercancel", end);
    bar.addEventListener("click", e => {
      const a = e.target.closest("a"); if (!a) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); if (suppress) return;
      go(tabs.indexOf(a));
    });

    // shrink a little while you scroll down, come back when you scroll up
    let lastY = 0;
    addEventListener("scroll", e => {
      const t = e.target === document ? document.scrollingElement : e.target;
      if (!t || typeof t.scrollTop !== "number") return;
      const y = t.scrollTop, dy = y - lastY; lastY = y;
      if (Math.abs(dy) < 4) return;
      if (fixed) bar.classList.toggle("min", dy > 0 && y > 60);
    }, { passive: true, capture: true });
  }

  /* ── sidebar ── */
  function sidebar() {
    const box = document.querySelector(".side-scroll"); if (!box) return;
    const items = [...box.querySelectorAll(".nav")]; if (!items.length) return;
    const lens = new Lens(box, "rest");
    const cur = () => box.querySelector(".nav.on");
    const rest = (animate = true) => {
      const c = cur(); items.forEach(i => i.classList.remove("hot"));
      if (!c) { lens.show(false); return; }
      lens.el.classList.add("rest"); lens.to(c, { animate }); lens.show(true);
    };
    requestAnimationFrame(() => rest(false));
    if (canHover) {
      box.addEventListener("pointerover", e => {
        const n = e.target.closest(".nav"); if (!n || !box.contains(n)) return;
        items.forEach(i => i.classList.toggle("hot", i === n));
        lens.el.classList.toggle("rest", n.classList.contains("on"));
        if (!lens.el.classList.contains("on")) { lens.pop(n); return; }
        lens.to(n, { duration: 420 });
      });
      box.addEventListener("pointerleave", () => rest());
    }
    new ResizeObserver(() => rest(false)).observe(box);
  }

  /* ── tabs, segmented controls, chips ── */
  const GROUPS = ['.tabs[role="tablist"]', ".seg", ".bill", "#snav", ".cats", "#chips", "#cats", ".durs"];
  function group(box) {
    if (box.hasAttribute("data-sfg")) return;
    box.setAttribute("data-sfg", "");
    const lens = new Lens(box);
    const pick = () => box.querySelector(':scope > [aria-pressed="true"], :scope > [aria-selected="true"], :scope > .on');
    let raf = 0;
    const sync = (animate = true) => {
      lens.attach();
      const s = pick();
      if (!s || !s.offsetWidth) { lens.show(false); return; }
      box.style.setProperty("--sfg-r", getComputedStyle(s).borderRadius);
      if (!lens.el.classList.contains("on")) { if (animate && lens.r) lens.pop(s); else { lens.set(lens.rectOf(s)); lens.show(true); } return; }
      lens.to(s, { animate });
    };
    sync(false);
    new MutationObserver(muts => {
      const lensOnly = m => m.type === "childList"
        ? [...m.addedNodes, ...m.removedNodes].every(n => n === lens.el)
        : m.target === lens.el;
      if (muts.every(lensOnly)) return;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => sync(true));
    }).observe(box, { attributes: true, subtree: true, childList: true, attributeFilter: ["aria-pressed", "aria-selected", "class"] });
    new ResizeObserver(() => sync(false)).observe(box);
  }
  function groups(root = document) {
    GROUPS.forEach(sel => root.querySelectorAll(sel).forEach(group));
  }

  /* ── cards rise in as the page opens, and as you scroll to them ── */
  function entrance() {
    if (reduced || !Element.prototype.animate) return;
    const SEL = "main .card, main .pick, main .plan, main .topic";
    const els = [...document.querySelectorAll(SEL)].filter(e => !e.parentElement.closest(".card, .pick, .plan, .topic"));  // outermost only
    const vh = innerHeight; let n = 0;
    const play = (el, delay) => el.animate([{ opacity: 0, transform: "translateY(16px) scale(.99)" }, { opacity: 1, transform: "none" }],
      { duration: 620, delay, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
    const later = [];
    els.forEach(el => { const r = el.getBoundingClientRect(); if (r.top < vh && r.bottom > 0) play(el, 60 + Math.min(n++, 10) * 55); else if (r.top >= vh) later.push(el); });
    if (!later.length) return;
    later.forEach(el => el.style.opacity = "0");
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; io.unobserve(e.target); e.target.style.opacity = ""; play(e.target, 0);
    }), { rootMargin: "0px 0px -6% 0px" });
    later.forEach(el => io.observe(el));
  }

  function init() {
    addRefraction(); tabbar(); sidebar(); groups(); entrance();
    // groups that appear later (rendered by page scripts)
    let t = 0; new MutationObserver(() => { cancelAnimationFrame(t); t = requestAnimationFrame(() => groups()); }).observe(document.body, { childList: true, subtree: true });
  }
  window.SFGlass = { group, Lens };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
