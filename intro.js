/* intro.js — StudyFlow logo intros. Four cinematic styles, each with a full cut and a short app-opener:
     liquid   "Liquid Gold"    a gold drop splashes, the Rising Book forms from the liquid and settles like jelly
     stars    "Constellation"  stars light along the mark, gold lines join them, a shooting star becomes the spark
     sunrise  "Golden Hour"    letterboxed; the mark stands in silhouette before a rising sun, then turns to gold
     ink      "Gold Ink"       a glowing nib writes the mark, gold ink floods it, and the spark is flicked on
   Everything is drawn on one canvas (so it can be recorded as a video) and every sound is
   synthesised with the Web Audio API.

   SFIntro.play(canvas, { style, variant: "full" | "short", sound: true, onDone, audioDest, keepEnd, still })
     → { stop(), duration, audioStream, audioContext }
   SFIntro.renderSound(variant, style) → WAV Blob
*/
(() => {
  if (window.SFIntro) return;

  // The Rising Book mark (same path as icons/logo-mark.svg), split so the spark can move on its own
  const BOOK = "M248 404C204 374 148 364 98 370L98 236C150 228 208 240 248 274ZM264 404C308 374 364 364 414 370L414 236C362 228 304 240 264 274ZM256 268C226 226 232 168 282 128C272 166 286 190 304 206C312 178 330 160 354 150C350 202 320 246 256 268Z";
  const SPARK = "M378 62C381.1 83 387 88.8 408 92C387 95.2 381.1 101 378 122C374.9 101 369 95.2 348 92C369 88.8 374.9 83 378 62Z";
  const GCX = 256, GCY = 233, GSIZE = 360;              // centre and size of the mark in its own units

  const STYLES = { liquid: "Liquid Gold", stars: "Constellation", sunrise: "Golden Hour", ink: "Gold Ink" };
  // Timelines in seconds. Every style shares word / tag / sweep / fade keys; the rest are its own.
  const T = {
    liquid: {
      full:  { dur: 8.5, fadeIn: [0, .5], drop: [.6, 1.35], form: [1.45, 2.7], ripple: [1.35, 3.5], jelly: [2.7, 3.4],
               spark: [3.1, 3.55], word: [3.9, .07], tag: [5.0, 5.6], sweep: [5.2, 6.6], fadeOut: [7.7, 8.5] },
      short: { dur: 2.8, fadeIn: [0, .12], drop: [.05, .42], form: [.46, 1.05], ripple: [.42, 1.6], jelly: [1.05, 1.45],
               spark: [.95, 1.25], word: [1.1, .035], tag: [1.45, 1.8], sweep: [1.35, 2.1], fadeOut: [2.25, 2.8] }
    },
    stars: {
      full:  { dur: 8.5, fadeIn: [0, .8], stars: [.5, 2.4], lines: .45, fill: [2.7, 3.6], spark: [3.2, 4.0],
               word: [4.1, .07], tag: [5.1, 5.7], sweep: [5.3, 6.7], fadeOut: [7.7, 8.5] },
      short: { dur: 2.8, fadeIn: [0, .15], stars: [.05, .62], lines: .14, fill: [.72, 1.1], spark: [.85, 1.3],
               word: [1.15, .035], tag: [1.5, 1.85], sweep: [1.4, 2.1], fadeOut: [2.25, 2.8] }
    },
    sunrise: {
      full:  { dur: 8.5, fadeIn: [0, .6], bars: [0, 1.1], sil: [.5, 1.4], sun: [.4, 3.4], rays: [2.2, 3.6], gold: [3.1, 4.1],
               spark: [3.7, 4.1], word: [4.3, .07], tag: [5.3, 5.9], sweep: [5.5, 6.9], fadeOut: [7.7, 8.5] },
      short: { dur: 2.8, fadeIn: [0, .12], bars: [0, .35], sil: [0, .2], sun: [0, 1.0], rays: [.6, 1.1], gold: [.85, 1.25],
               spark: [1.05, 1.32], word: [1.15, .035], tag: [1.5, 1.85], sweep: [1.4, 2.1], fadeOut: [2.25, 2.8] }
    },
    ink: {
      full:  { dur: 8.5, fadeIn: [0, .5], draw: [.5, 3.0], fill: [2.85, 3.9], spark: [3.55, 3.95],
               word: [4.1, .07], tag: [5.1, 5.7], sweep: [5.3, 6.7], fadeOut: [7.7, 8.5] },
      short: { dur: 2.8, fadeIn: [0, .12], draw: [.05, .8], fill: [.72, 1.15], spark: [1.0, 1.28],
               word: [1.15, .035], tag: [1.5, 1.85], sweep: [1.4, 2.1], fadeOut: [2.25, 2.8] }
    }
  };
  const styleOf = s => (T[s] ? s : "liquid");
  const timeline = (style, variant) => T[styleOf(style)][variant === "short" ? "short" : "full"];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const prog = (t, [a, b]) => clamp((t - a) / (b - a));
  const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
  const easeInOut = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const smooth = x => x * x * (3 - 2 * x);
  const easeOutBack = (x, c = 1.7) => 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
  const rng = seed => { let r = seed; return () => (r = (r * 9301 + 49297) % 233280) / 233280; };
  const lerp = (a, b, x) => a + (b - a) * x;

  /* ── sound ── */
  // The voices are written against any AudioContext, so the same sounds can play live
  // or be rendered offline to a file.
  function voices(ac, out) {
    const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
    const tone = (type, f0, f1, t, a, peak, d, dest = out) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
      o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d * .8);
      env(g, t, a, peak, d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + a + d + .05);
    };
    const noiseBuf = (() => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
    const noise = (t, len, type, freq, q, peak, freqEnd, attack = .004) => {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + attack + len);
      f.Q.value = q; env(g, t, attack, peak, len); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + attack + len + .05);
    };
    // A real water drop: a tiny trapped bubble rings with a quick upward pitch sweep ("bloop").
    const drip = (t, f0 = 520, peak = .32, len = .16) => {
      const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
      o.type = "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 3.4, t + .045);
      o.frequency.exponentialRampToValueAtTime(f0 * 3.9, t + len);
      lp.type = "lowpass"; lp.frequency.value = f0 * 6;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + .003); g.gain.exponentialRampToValueAtTime(peak * .35, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + len + .05);
      // the click of the surface breaking
      noise(t, .018, "highpass", 3000, .7, peak * .35);
    };
    // a held chord: detuned saws through a slowly opening filter
    const pad = (t, len, freqs, peak = .05) => freqs.forEach(f => [-7, 7].forEach(dt => {
      const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(), v = peak / freqs.length;
      o.type = "sawtooth"; o.frequency.value = f; o.detune.value = dt;
      lp.type = "lowpass"; lp.Q.value = .4; lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(1500, t + len * .55); lp.frequency.linearRampToValueAtTime(500, t + len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .3); g.gain.setValueAtTime(v, t + len * .62); g.gain.linearRampToValueAtTime(0, t + len);
      o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + len + .05);
    }));
    // air moving: band-passed noise that swells and sweeps
    const whoosh = (t, len, f0, f1, peak = .14) => {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf; s.loop = true; f.type = "bandpass"; f.Q.value = 1.2;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + len * .75); g.gain.linearRampToValueAtTime(0, t + len);
      s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + len + .05);
    };
    const chime = (t, m = 1) => [987, 1318, 1975, 2637].forEach((f, i) => tone("triangle", f, f, t + i * .06, .01, (.07 - i * .012) * m, 1.6));
    const sparkle = t => { tone("sine", 2637, 3520, t, .005, .05, .35); noise(t, .06, "bandpass", 6000, 2, .05); };
    return {
      // the drop breaking away at the top, then falling
      fall: t => { drip(t, 1500, .07, .08); tone("sine", 900, 300, t + .02, .05, .06, .7); },
      // impact: bloop + splash + bass, then the droplets landing around it
      impact: (t, seed = 7) => {
        drip(t, 430, .42, .22);
        drip(t + .028, 760, .14, .12);
        noise(t, .38, "bandpass", 2400, .8, .16, 700);              // splash, darkening as it settles
        noise(t + .02, .5, "lowpass", 600, .5, .07);                 // body of the water
        tone("sine", 135, 45, t, .01, .5, 1.5);                      // bass hit
        const rnd = rng(seed);
        for (let i = 0; i < 9; i++) drip(t + .12 + rnd() * .55, 900 + rnd() * 1300, .05 + rnd() * .05, .07 + rnd() * .05);
      },
      chime, sparkle, drip, pad, whoosh,
      tick: t => noise(t, .025, "bandpass", 4200, 4, .06),
      // a star lighting: a soft glassy ping with a quiet octave
      twinkle: (t, f, peak = .045) => { tone("sine", f, f, t, .004, peak, .9); tone("sine", f * 2.005, f * 2.005, t, .004, peak * .3, .4); },
      // the sky warming: rising filtered noise under a low chord
      swell: (t, len) => { noise(t, .6, "lowpass", 180, .7, .12, 2600, len); pad(t, len + 1.4, [110, 164.8, 220, 277.2], .06); },
      // light breaking through: a shimmering cluster of high bells
      shimmer: (t, len) => { const fs = [1568, 2093, 2349, 2637, 3136, 3520], rnd = rng(11);
        for (let i = 0; i < 16; i++) tone("triangle", fs[i % fs.length], fs[i % fs.length], t + rnd() * len, .02, .022, 1.1); },
      // the cinematic hit as everything turns gold
      hit: t => { tone("sine", 120, 36, t, .008, .6, 2.0); noise(t, .9, "lowpass", 900, .6, .14, 120); noise(t, .12, "bandpass", 3200, .8, .08);
        [196, 293.7, 392, 587.3].forEach((f, i) => tone("triangle", f, f, t + .02, .03, .05 - i * .008, 2.4)); },
      // a nib on paper: short gritty grains
      scratch: (t, len, seed = 5) => { const rnd = rng(seed); for (let x = 0; x < len; x += .018 + rnd() * .016) noise(t + x, .015 + rnd() * .02, "bandpass", 3200 + rnd() * 3500, 1.4, .05 + rnd() * .07); },
      // ink flooding in: a low pour with bubbles
      pour: (t, len) => { noise(t, .5, "lowpass", 300, .8, .22, 1400, len * .7); const rnd = rng(3);
        for (let i = 0; i < 10; i++) drip(t + rnd() * len, 260 + rnd() * 420, .1 + rnd() * .1, .1 + rnd() * .06); }
    };
  }
  function makeAudio(dest) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ac = new AC(), out = ac.createGain(); out.gain.value = .9; out.connect(ac.destination);
    let rec = null; if (dest) { rec = ac.createMediaStreamDestination(); out.connect(rec); }
    return { ac, stream: rec?.stream, ...voices(ac, out), close: () => { try { ac.close(); } catch {} } };
  }
  // the intro's whole soundtrack, scheduled the same way as when it plays
  function scheduleAll(v, V, t0, style) {
    const at = x => t0 + x, short = V.dur < 4;
    if (style === "stars") {
      v.pad(at(0), V.dur - (short ? .2 : .6), [220, 277.18, 329.63, 415.3], short ? .1 : .13);
      const notes = [1319, 1480, 1661, 1976, 2217, 2489, 2637, 2960, 3322, 3951], n = short ? 6 : 10;
      for (let i = 0; i < n; i++) v.twinkle(at(lerp(V.stars[0], V.stars[1], i / (n - 1))), notes[Math.round(i * (notes.length - 1) / (n - 1))], .1);
      const fly = (V.spark[1] - V.spark[0]) * .62;
      v.whoosh(at(V.spark[0]), fly, 700, 5200, .32);
      v.chime(at(V.spark[0] + fly), 2); v.sparkle(at(V.spark[0] + fly));
    } else if (style === "sunrise") {
      v.swell(at(V.sun[0]), V.gold[0] - V.sun[0]);
      v.shimmer(at(V.rays[0]), short ? .7 : 1.8);
      v.hit(at(V.gold[0]));
      v.sparkle(at(V.spark[0] + (V.spark[1] - V.spark[0]) * .5));
    } else if (style === "ink") {
      // three strokes, a breath between each
      const [a, b] = V.draw, seg = (b - a) / 3;
      for (let i = 0; i < 3; i++) v.scratch(at(a + seg * i), seg * .9, 5 + i);
      v.pour(at(V.fill[0]), V.fill[1] - V.fill[0]);
      v.drip(at(V.spark[0]), 1200, .08, .1); v.chime(at(V.spark[0] + .08), 2); v.sparkle(at(V.spark[0] + .08));
    } else {
      v.fall(at(V.drop[0])); v.impact(at(V.drop[1])); v.chime(at(V.jelly[0])); v.sparkle(at(V.spark[0] + (V.spark[1] - V.spark[0]) * .7));
    }
    for (let i = 0; i < 9; i++) v.tick(at(V.word[0] + i * V.word[1]));
  }
  // render the soundtrack offline (for "Download sound") as a WAV blob
  async function renderSound(variant = "full", style = "liquid", rate = 44100) {
    style = styleOf(style);
    const V = timeline(style, variant), OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ac = new OAC(2, Math.ceil((V.dur + .5) * rate), rate), out = ac.createGain(); out.gain.value = .9; out.connect(ac.destination);
    scheduleAll(voices(ac, out), V, .05, style);
    const buf = await ac.startRendering();
    const ch = [buf.getChannelData(0), buf.getChannelData(1)], n = buf.length, dv = new DataView(new ArrayBuffer(44 + n * 4));
    const w = (o, str) => [...str].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
    w(0, "RIFF"); dv.setUint32(4, 36 + n * 4, true); w(8, "WAVE"); w(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, rate, true); dv.setUint32(28, rate * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); w(36, "data"); dv.setUint32(40, n * 4, true);
    for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < 2; c++, o += 2) dv.setInt16(o, Math.max(-1, Math.min(1, ch[c][i])) * 0x7fff, true);
    return new Blob([dv], { type: "audio/wav" });
  }

  /* ── drawing helpers ── */
  const P_BOOK = new Path2D(BOOK), P_SPARK = new Path2D(SPARK);
  function grain(w, h) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 256;
    const x = c.getContext("2d"), d = x.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (Math.random() - .5) * 2 * 4.5 * 3; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); return c;
  }
  function goldFill(ctx) {   // in mark units
    const g = ctx.createLinearGradient(98, 62, 414, 404);
    g.addColorStop(0, "#fff3c8"); g.addColorStop(.3, "#f5dc8a"); g.addColorStop(.62, "#d4af37"); g.addColorStop(1, "#8a6416");
    return g;
  }
  function glassMark(ctx, path, k, glow) {
    // body with a soft shadow beneath
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 40 * k; ctx.shadowOffsetY = 22 * k;
    ctx.fillStyle = goldFill(ctx); ctx.fill(path); ctx.restore();
    ctx.save(); ctx.clip(path);
    // light from the top-left, depth at the bottom
    let g = ctx.createRadialGradient(170, 130, 10, 170, 130, 300);
    g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(.45, "rgba(255,255,255,.08)"); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.fillRect(60, 40, 400, 400);
    g = ctx.createLinearGradient(0, 260, 0, 410); g.addColorStop(0, "rgba(70,45,0,0)"); g.addColorStop(1, "rgba(70,45,0,.35)");
    ctx.fillStyle = g; ctx.fillRect(60, 40, 400, 400);
    // thin bright rim (inner stroke)
    ctx.lineWidth = 6; ctx.strokeStyle = "rgba(255,246,214,.75)"; ctx.stroke(path);
    ctx.restore();
    if (glow) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = glow; ctx.shadowColor = "rgba(245,200,90,1)"; ctx.shadowBlur = 50 * k; ctx.fillStyle = "rgba(245,210,120,.25)"; ctx.fill(path); ctx.restore(); }
  }
  function blob(ctx, x, y, r, wob, t) {   // wobbly liquid front
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = i / 96 * Math.PI * 2;
      const n = Math.sin(a * 5 + t * 9) * .5 + Math.sin(a * 9 - t * 13) * .3 + Math.sin(a * 3 + t * 5) * .2;
      const rr = r * (1 + wob * n); i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  // points along each of the mark's three outlines (left page, right page, flame), for the
  // constellation and the pen. Measured once with an SVG path.
  let OUTL = null;
  function outlines() {
    if (OUTL) return OUTL;
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden");
    document.documentElement.appendChild(svg);
    OUTL = BOOK.split("Z").filter(s => s.trim()).map(d => {
      d += "Z"; const p = document.createElementNS(ns, "path"); p.setAttribute("d", d); svg.appendChild(p);
      const L = p.getTotalLength(), pts = [];
      for (let i = 0; i <= 300; i++) { const q = p.getPointAtLength(L * i / 300); pts.push([q.x, q.y]); }
      return { path: new Path2D(d), L, pts, at: x => pts[Math.round(clamp(x) * 300)] };
    });
    svg.remove(); return OUTL;
  }

  function play(canvas, opts = {}) {
    const style = styleOf(opts.style), V = timeline(style, opts.variant), short = opts.variant === "short", ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height, U = Math.min(W, H) / 1080;       // 1 unit = 1px at 1080 wide
    const portrait = H >= W, S = Math.min(W, H) * (portrait ? .54 : .38), k = S / GSIZE;
    const MX = W / 2, MY = portrait ? H * .42 : H * .4;                          // mark centre
    const IX = MX, IY = MY + (290 - GCY) * k;                                    // liquid impact: the book's spine
    const toX = x => MX + (x - GCX) * k, toY = y => MY + (y - GCY) * k;         // mark units → canvas
    const inMark = (c, fn, sx = 1, sy = 1) => { c.save(); c.translate(MX, MY); c.scale(k * sx, k * sy); c.translate(-GCX, -GCY); fn(); c.restore(); };
    const fg = document.createElement("canvas"); fg.width = W; fg.height = H; const f = fg.getContext("2d");
    const G = grain();
    const sfx = opts.sound !== false && opts.still == null ? makeAudio(opts.audioDest) : null;
    const word = [["S", 0], ["t", 0], ["u", 0], ["d", 0], ["y", 0], ["F", 1], ["l", 1], ["o", 1], ["w", 1]];
    const fs = (portrait ? 132 : 124) * U, WY = MY + S * .6 + fs * .95;
    const font = it => `${it ? "italic " : ""}600 ${fs}px "Cormorant Garamond", Georgia, serif`;
    // letter positions, measured again once the brand font has loaded
    let xs = [], WX = 0;
    const measure = () => { xs = []; let total = 0; word.forEach(([c, it]) => { ctx.font = font(it); xs.push(total); total += ctx.measureText(c).width; }); WX = MX - total / 2; };
    measure();

    /* per-style scenery, built once */
    const R = rng(17);
    const drops = Array.from({ length: 14 }, (_, i) => { const a = Math.PI * (.12 + .76 * (i / 13)) + (R() - .5) * .2, v = (320 + R() * 380) * U;
      return { vx: Math.cos(a) * v, vy: -Math.sin(a) * v, r: (6 + R() * 7) * U }; });
    const sky = style === "stars" ? Array.from({ length: Math.round(W * H / 7000) }, () => ({ x: R() * W, y: R() * H, r: (.5 + R() * R() * 2.4) * U, ph: R() * 6.28, sp: .8 + R() * 2.5, w: R() < .12 })) : [];
    const motes = style === "sunrise" ? Array.from({ length: 80 }, () => ({ x: R() * W, y: R() * H, r: (1 + R() * 3) * U, sp: (8 + R() * 22) * U, ph: R() * 6.28 })) : [];
    let cons = null, ink = null;
    if (style === "stars") {
      // stars at even steps round each outline, lit in drawing order
      const O = outlines(), total = O.reduce((s, o) => s + o.L, 0), N = 28; cons = [];
      O.forEach((o, j) => { const n = Math.max(5, Math.round(N * o.L / total)); for (let i = 0; i < n; i++) cons.push({ j, p: o.at(i / n), i, n }); });
      cons.forEach((s, i) => { s.t = lerp(V.stars[0], V.stars[1], i / (cons.length - 1)); s.big = R() < .3; });
    }
    if (style === "ink") {
      const O = outlines(), total = O.reduce((s, o) => s + o.L, 0), gap = .06;       // a breath between strokes
      let acc = 0; const span = V.draw[1] - V.draw[0], each = (span - gap * 2) / total;
      ink = O.map((o, j) => { const a = V.draw[0] + acc * each + gap * j; acc += o.L; return { ...o, a, b: a + o.L * each }; });
      ink.nib = t => { for (const s of ink) if (t <= s.b) return t < s.a ? null : s.at(easeInOut(prog(t, [s.a, s.b]))); return null; };
      const NS = short ? 70 : 200;
      ink.sparks = Array.from({ length: NS }, (_, i) => { const tb = lerp(V.draw[0], V.draw[1], i / NS) + R() * .02, a = R() * 6.28, v = (60 + R() * 240) * U;
        return { tb, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * U, life: .4 + R() * .55, r: (2 + R() * 3) * U }; });
    }
    const spk = [toX(378), toY(92)];                                            // the spark's centre on the canvas

    // sounds, scheduled on the audio clock when the picture starts
    const schedule = () => { if (sfx) scheduleAll(sfx, V, sfx.ac.currentTime + .05, style); };

    let raf = 0, start = performance.now() + 50, done = false;
    const frame = now => {
      const t = Math.max(0, (now - start) / 1000);
      draw(t);
      if (t < V.dur) raf = requestAnimationFrame(frame); else finish();
    };
    function finish() { if (done) return; done = true; cancelAnimationFrame(raf); setTimeout(() => sfx?.close(), 1600); opts.onDone?.(); }

    const glow = (c, x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    const star4 = (c, x, y, r, a) => {    // a bright point with a four-way flare
      c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = a;
      glow(c, x, y, r * 4, "245,210,120", .45); glow(c, x, y, r * 1.3, "255,248,225", 1);
      c.fillStyle = "rgba(255,240,200,.8)"; c.beginPath();
      c.moveTo(x - r * 5, y); c.quadraticCurveTo(x, y, x, y - r * 5); c.quadraticCurveTo(x, y, x + r * 5, y); c.quadraticCurveTo(x, y, x, y + r * 5); c.quadraticCurveTo(x, y, x - r * 5, y); c.fill();
      c.restore();
    };
    // the spark arriving: pops up from nothing with a flash ring (stars / sunrise / ink)
    function popSpark(t, p, flash = 1) {
      if (p <= 0) return;
      const sc = easeOutBack(clamp(p), 2.4), fl = Math.max(0, 1 - Math.abs(p - .25) / .35);
      f.save(); f.globalAlpha = clamp(p * 3);
      inMark(f, () => { f.translate(378, 92); f.scale(sc, sc); f.rotate((1 - clamp(p)) * -1.4); f.translate(-378, -92);
        f.shadowColor = "rgba(255,214,110,.95)"; f.shadowBlur = 30 * U * (1.6 - clamp(p) * .7); glassMark(f, P_SPARK, k, .35); });
      f.restore();
      if (fl > 0 && flash) {
        ctx.save(); ctx.globalCompositeOperation = "lighter"; glow(ctx, spk[0], spk[1], 220 * U, "255,226,150", .6 * fl * flash); ctx.restore();
        const rr = 30 * U + p * 260 * U; ctx.strokeStyle = `rgba(255,230,160,${.5 * (1 - clamp(p))})`; ctx.lineWidth = 3 * U; ctx.beginPath(); ctx.arc(spk[0], spk[1], rr, 0, 6.283); ctx.stroke();
      }
    }

    /* ── Liquid Gold ── */
    function liquid(t) {
      ctx.fillStyle = "#0a0806"; ctx.fillRect(0, 0, W, H);
      const blobs = [["212,175,55", .18, .18, 430], ["138,100,22", .86, .48, 380], ["245,184,65", .2, .86, 400], ["232,180,160", .84, .12, 330]];
      ctx.globalCompositeOperation = "screen";
      blobs.forEach(([c, bx, by, r], i) => glow(ctx, W * bx + Math.sin(t * .35 + i * 1.7) * 60 * U, H * by + Math.cos(t * .3 + i) * 50 * U, r * U * 1.4, c, .35));
      ctx.globalCompositeOperation = "source-over";
      // ripple rings after impact
      const rt = t - V.ripple[0];
      if (rt > 0 && t < V.ripple[1]) for (const lag of [0, .16]) {
        const tt = rt - lag; if (tt <= 0) continue;
        const r = 700 * U * tt * (short ? 1.6 : 1), a = .45 * Math.exp(-1.6 * tt * (short ? 2 : 1));
        ctx.strokeStyle = `rgba(245,220,138,${a})`; ctx.lineWidth = (5 - lag * 12) * U;
        ctx.beginPath(); ctx.ellipse(IX, IY, r, r * .32, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // the falling drop
      const dp = prog(t, V.drop);
      if (t >= V.drop[0] && dp < 1) {
        const y0 = -60 * U, y = y0 + (IY - y0) * dp * dp, st = 1 + 1.8 * dp, r = 22 * U;
        ctx.save(); ctx.translate(IX, y);
        const g = ctx.createLinearGradient(-r, -r * st, r, r * st); g.addColorStop(0, "#fff3c8"); g.addColorStop(.5, "#d4af37"); g.addColorStop(1, "#8a6416");
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r / Math.sqrt(st), r * st, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.ellipse(-r * .25, -r * st * .35, r * .12, r * .3 * st, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // splash droplets
      const sp = t - V.drop[1];
      if (sp > 0 && sp < .75) drops.forEach(d => {
        const x = IX + d.vx * sp, y = IY + d.vy * sp + .5 * 1800 * U * sp * sp, r = d.r * (1 - sp / .75);
        ctx.fillStyle = "#e9c766"; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.fill();
      });
      const fp = prog(t, V.form);
      if (t >= V.form[0]) {
        glow(f, MX, MY, S * .9, "245,200,90", smooth(fp) * .27);
        const jt = Math.max(0, t - V.jelly[0]), jj = t >= V.jelly[0] ? .06 * Math.sin(14 * jt) * Math.exp(-4 * jt) : 0;
        f.save();
        // the liquid front grows out from the impact point with a wobbly edge
        if (fp < 1) { blob(f, IX, IY, S * 1.3 * smooth(fp), .2 * (1 - fp), t); f.clip(); }
        inMark(f, () => glassMark(f, P_BOOK, k, fp < 1 ? (1 - fp) * .6 : 0), 1 + jj, 1 - jj);
        f.restore();
      }
      // the spark slides in from the right with a glow
      const kp = prog(t, V.spark);
      if (kp > 0) {
        const off = (1 - easeOutBack(kp)) * 180 * U, sc = .6 + .4 * easeOutBack(kp);
        f.save(); f.globalAlpha = clamp(kp * 2.2); f.translate(off, 0);
        inMark(f, () => { f.translate(378, 92); f.scale(sc, sc); f.rotate((1 - kp) * .9); f.translate(-378, -92);
          f.shadowColor = "rgba(255,214,110,.95)"; f.shadowBlur = 28 * U * (1.4 - kp * .6); glassMark(f, P_SPARK, k, .35); });
        f.restore();
      }
    }

    /* ── Constellation ── */
    function stars(t) {
      ctx.fillStyle = "#04050b"; ctx.fillRect(0, 0, W, H);
      // nebula haze, and gold dust gathering where the mark will be
      ctx.globalCompositeOperation = "screen";
      glow(ctx, W * .2 + Math.sin(t * .2) * 40 * U, H * .22, 620 * U, "40,52,120", .32);
      glow(ctx, W * .85, H * .7 + Math.cos(t * .25) * 40 * U, 560 * U, "88,40,110", .25);
      glow(ctx, MX, MY, S * 1.3, "212,175,55", .1 + .14 * smooth(prog(t, V.fill)));
      ctx.globalCompositeOperation = "source-over";
      // the starfield, pushing in slowly towards the camera
      const z = 1 + .09 * (t / V.dur);
      ctx.save(); ctx.translate(MX, MY); ctx.scale(z, z); ctx.translate(-MX, -MY);
      for (const s of sky) {
        const a = .35 + .65 * (.5 + .5 * Math.sin(t * s.sp + s.ph));
        ctx.globalAlpha = a; ctx.fillStyle = s.w ? "#ffe9b0" : "#dfe6ff"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
      }
      ctx.restore(); ctx.globalAlpha = 1;
      // the constellation: stars light one by one, lines draw between neighbours
      const fp = smooth(prog(t, V.fill)), dim = 1 - fp * .75;
      ctx.save(); ctx.lineCap = "round"; ctx.shadowColor = "rgba(245,210,120,.9)"; ctx.shadowBlur = 10 * U;
      cons.forEach((s, i) => {
        const nx = cons.find(c => c.j === s.j && c.i === (s.i + 1) % s.n), lp = easeOutCubic(prog(t, [s.t, s.t + V.lines]));
        if (lp <= 0) return;
        const [x0, y0] = [toX(s.p[0]), toY(s.p[1])], [x1, y1] = [toX(nx.p[0]), toY(nx.p[1])];
        ctx.strokeStyle = `rgba(245,220,150,${.55 * dim})`; ctx.lineWidth = 2.2 * U;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(lerp(x0, x1, lp), lerp(y0, y1, lp)); ctx.stroke();
      });
      ctx.restore();
      cons.forEach(s => { const a = prog(t, [s.t, s.t + .12]); if (a <= 0) return;
        const pop = 1 + 1.2 * Math.exp(-9 * (t - s.t)) , tw = .8 + .2 * Math.sin(t * 5 + s.i);
        star4(ctx, toX(s.p[0]), toY(s.p[1]), (s.big ? 4.6 : 3.2) * U * pop * tw, a * (dim * .8 + .2)); });
      // the mark fills with light
      if (fp > 0) {
        glow(f, MX, MY, S * .95, "245,200,90", fp * .25);
        f.save(); f.globalAlpha = fp; inMark(f, () => glassMark(f, P_BOOK, k, (1 - fp) * .9 + .1), .97 + .03 * fp, .97 + .03 * fp); f.restore();
      }
      // a shooting star streaks in and becomes the spark
      const kp = prog(t, V.spark), fly = .62;
      if (kp > 0 && kp < fly + .1) {
        const q = easeInOut(clamp(kp / fly)), sx = spk[0] - W * .75, sy = spk[1] - H * .32;
        const hx = lerp(sx, spk[0], q), hy = lerp(sy, spk[1], q), ang = Math.atan2(spk[1] - sy, spk[0] - sx), len = 420 * U * (1 - Math.max(0, (kp - fly) / .1));
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const g = ctx.createLinearGradient(hx, hy, hx - Math.cos(ang) * len, hy - Math.sin(ang) * len);
        g.addColorStop(0, "rgba(255,246,214,.95)"); g.addColorStop(.25, "rgba(245,200,90,.45)"); g.addColorStop(1, "rgba(245,200,90,0)");
        ctx.strokeStyle = g; ctx.lineWidth = 6 * U; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - Math.cos(ang) * len, hy - Math.sin(ang) * len); ctx.stroke();
        ctx.restore(); star4(ctx, hx, hy, 5.5 * U, 1);
      }
      popSpark(t, (kp - fly) / (1 - fly));
    }

    /* ── Golden Hour ── */
    function sunrise(t) {
      const sp = easeOutCubic(prog(t, V.sun)), rp = smooth(prog(t, V.rays)), gp = smooth(prog(t, V.gold));
      const HZ = MY + S * .5;                                                    // horizon: the book stands on it
      // sky warming from night to gold
      const sk = ctx.createLinearGradient(0, 0, 0, HZ);
      sk.addColorStop(0, `rgb(${lerp(5, 18, sp) | 0},${lerp(4, 10, sp) | 0},${lerp(8, 10, sp) | 0})`);
      sk.addColorStop(.6, `rgb(${lerp(9, 70, sp) | 0},${lerp(7, 34, sp) | 0},${lerp(8, 12, sp) | 0})`);
      sk.addColorStop(1, `rgb(${lerp(14, 168, sp) | 0},${lerp(9, 92, sp) | 0},${lerp(8, 30, sp) | 0})`);
      ctx.fillStyle = sk; ctx.fillRect(0, 0, W, H);
      // the sun rises from behind the horizon
      const SX = MX, SY = lerp(HZ + S * .45, MY - S * .02, sp), SR = S * .4;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      glow(ctx, SX, SY, SR * 4.2, "245,160,50", .26 * sp);
      glow(ctx, SX, SY, SR * 1.9, "255,205,110", .5 * sp);
      ctx.restore();
      const dg = ctx.createRadialGradient(SX, SY, 0, SX, SY, SR);
      dg.addColorStop(0, "#fffbe8"); dg.addColorStop(.55, "#ffe3a0"); dg.addColorStop(.9, "#f5b54a"); dg.addColorStop(1, "rgba(240,160,60,0)");
      ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(SX, SY, SR, 0, 6.283); ctx.fill();
      // god rays turning slowly
      if (rp > 0) {
        const L = Math.max(W, H) * 1.2, rg = ctx.createRadialGradient(SX, SY, SR * .6, SX, SY, L);
        rg.addColorStop(0, `rgba(255,225,150,${.2 * rp})`); rg.addColorStop(.45, `rgba(255,200,110,${.045 * rp})`); rg.addColorStop(1, "rgba(255,200,110,0)");
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = rg; ctx.beginPath();
        const rr = rng(5);
        for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + t * .04 + rr() * .12, w = .01 + rr() * .03;
          ctx.moveTo(SX, SY); ctx.lineTo(SX + Math.cos(a - w) * L, SY + Math.sin(a - w) * L); ctx.lineTo(SX + Math.cos(a + w) * L, SY + Math.sin(a + w) * L); ctx.closePath(); }
        ctx.fill(); ctx.restore();
      }
      // the ground, a glow on the horizon and the sun's reflection
      const gd = ctx.createLinearGradient(0, HZ, 0, H); gd.addColorStop(0, "#120b05"); gd.addColorStop(.35, "#090604"); gd.addColorStop(1, "#050403");
      ctx.fillStyle = gd; ctx.fillRect(0, HZ, W, H - HZ);
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.translate(SX, HZ); ctx.scale(1, .09); glow(ctx, 0, 0, W * .55, "255,190,90", .55 * sp); ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.translate(SX, HZ); ctx.scale(.16, 1); glow(ctx, 0, 0, S * .9, "255,200,110", .2 * sp); ctx.restore();
      ctx.fillStyle = `rgba(255,214,140,${.5 * sp})`; ctx.fillRect(0, HZ - 1 * U, W, 2 * U);
      // dust in the light
      if (rp > 0) { ctx.save(); ctx.globalCompositeOperation = "lighter";
        for (const m of motes) { const y = ((m.y - t * m.sp) % H + H) % H, x = m.x + Math.sin(t * .7 + m.ph) * 14 * U;
          const near = Math.max(0, 1 - Math.hypot(x - SX, y - SY) / (S * 1.6));
          ctx.globalAlpha = rp * (.15 + .7 * near) * (.6 + .4 * Math.sin(t * 2 + m.ph)); ctx.fillStyle = "#ffe2a0"; ctx.beginPath(); ctx.arc(x, y, m.r, 0, 6.283); ctx.fill(); }
        ctx.restore(); }
      // the mark: a silhouette with a burning rim, then gold
      const sil = smooth(prog(t, V.sil));
      if (sil > 0) inMark(f, () => {
        f.globalAlpha = sil * (1 - gp); f.fillStyle = "#070504"; f.fill(P_BOOK);
        f.save(); f.clip(P_BOOK); f.lineWidth = 5; f.strokeStyle = `rgba(255,200,120,${.9 * sp})`; f.shadowColor = "rgba(255,190,90,1)"; f.shadowBlur = 5 * U; f.stroke(P_BOOK); f.restore();
        if (gp > 0) { f.globalAlpha = gp; glassMark(f, P_BOOK, k, gp * (1 - gp) * 1.6); }
      });
      // an anamorphic streak through the sun as it crests
      const st = Math.max(0, 1 - Math.abs(t - V.gold[0]) / (short ? .5 : 1.2));
      if (st > 0) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.translate(SX, SY); ctx.scale(1, .025); glow(ctx, 0, 0, W * .8, "255,214,140", .8 * st); ctx.restore(); }
      // lens flare: ghosts strung from the sun through the frame
      if (rp > 0) { ctx.save(); ctx.globalCompositeOperation = "lighter";
        const dx = W * .5 - SX + W * .18, dy = H * .62 - SY;
        [[.35, 40, "255,200,120", .16], [.7, 18, "200,230,255", .2], [1.05, 90, "245,170,80", .08], [1.4, 26, "255,230,160", .18], [1.9, 60, "180,150,255", .06]]
          .forEach(([m, r, c, a]) => glow(ctx, SX + dx * m, SY + dy * m, r * U, c, a * rp));
        ctx.restore(); }
      popSpark(t, prog(t, V.spark));
    }

    /* ── Gold Ink ── */
    function inkStyle(t) {
      ctx.fillStyle = "#0b0906"; ctx.fillRect(0, 0, W, H);
      // warm paper-dark ground with a soft pool of light
      glow(ctx, MX, MY, S * 1.6, "120,90,40", .22);
      const fp = prog(t, V.fill), fade = 1 - prog(t, [V.fill[1] - .1, V.fill[1] + .5]);
      // the drawn outline, with a glowing wet edge
      inMark(f, () => {
        f.lineCap = "round"; f.lineJoin = "round";
        for (const s of ink) {
          const q = easeInOut(prog(t, [s.a, s.b])); if (q <= 0) continue;
          f.save(); f.setLineDash([s.L * q, s.L + 10]); f.lineWidth = 5.5; f.strokeStyle = `rgba(245,214,130,${fade})`;
          f.shadowColor = "rgba(255,200,90,.9)"; f.shadowBlur = 16 * U; f.stroke(s.path); f.restore();
        }
        // ink flooding up from the bottom, its surface rippling
        if (fp > 0) {
          const e = smooth(fp), top = lerp(412, 118, e);
          f.save(); f.beginPath(); f.moveTo(80, 430); f.lineTo(80, top);
          for (let x = 80; x <= 440; x += 6) f.lineTo(x, top + Math.sin(x * .045 + t * 7) * 7 * (1 - e) + Math.sin(x * .11 - t * 9) * 3 * (1 - e));
          f.lineTo(440, 430); f.closePath(); f.clip();
          glassMark(f, P_BOOK, k, (1 - e) * .5); f.restore();
        }
      });
      // the nib and its sparks
      const n = ink.nib(t);
      if (n) { const [x, y] = [toX(n[0]), toY(n[1])];
        ctx.save(); ctx.globalCompositeOperation = "lighter"; glow(ctx, x, y, 120 * U, "255,200,90", .35); ctx.restore(); }
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (const s of ink.sparks) { const age = t - s.tb; if (age < 0 || age > s.life) continue;
        const p = ink.nib(s.tb); if (!p) continue;
        const x = toX(p[0]) + s.vx * age, y = toY(p[1]) + s.vy * age + 600 * U * age * age, a = 1 - age / s.life;
        ctx.globalAlpha = a; ctx.fillStyle = a > .6 ? "#fff6d8" : "#f5c95a"; ctx.beginPath(); ctx.arc(x, y, s.r * (.4 + .6 * a), 0, 6.283); ctx.fill(); }
      ctx.restore();
      if (n) star4(f, toX(n[0]), toY(n[1]), 4.5 * U, 1);
      // the spark flicked on, with a few ink drops
      const kp = prog(t, V.spark);
      if (kp > 0 && kp < 1) { const rr = rng(9); ctx.fillStyle = "#e9c766";
        for (let i = 0; i < 7; i++) { const a = rr() * 6.283, d = (30 + rr() * 90) * U * easeOutCubic(kp); ctx.globalAlpha = 1 - kp;
          ctx.beginPath(); ctx.arc(spk[0] + Math.cos(a) * d, spk[1] + Math.sin(a) * d, (2 + rr() * 4) * U * (1 - kp), 0, 6.283); ctx.fill(); }
        ctx.globalAlpha = 1; }
      popSpark(t, kp, .7);
    }

    function draw(t) {
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.setTransform(1, 0, 0, 1, 0, 0);
      // foreground layer: mark + words (so the light sweep only touches them)
      f.setTransform(1, 0, 0, 1, 0, 0); f.globalAlpha = 1; f.globalCompositeOperation = "source-over"; f.clearRect(0, 0, W, H);
      (style === "stars" ? stars : style === "sunrise" ? sunrise : style === "ink" ? inkStyle : liquid)(t);
      // wordmark: each letter unblurs and rises
      word.forEach(([c, it], i) => {
        const lp = clamp((t - V.word[0] - i * V.word[1]) / (short ? .3 : .45)); if (!lp) return;
        const e = easeOutCubic(lp);
        f.save(); f.font = font(it); f.textBaseline = "alphabetic"; f.globalAlpha = e;
        if ("filter" in f) f.filter = `blur(${(1 - e) * 14 * U}px)`;
        if (it) { const g = f.createLinearGradient(0, WY - fs, 0, WY); g.addColorStop(0, "#f5dc8a"); g.addColorStop(1, "#c9971c"); f.fillStyle = g; } else f.fillStyle = "#f6efe0";
        f.fillText(c, WX + xs[i], WY + (1 - e) * 30 * U);
        f.restore();
      });
      // tagline
      const tp = prog(t, V.tag);
      if (tp > 0) {
        const s = (portrait ? 30 : 28) * U, txt = "STUDY  ·  FOCUS  ·  GROW";
        f.save(); f.globalAlpha = .8 * easeOutCubic(tp); f.fillStyle = "#d9cdb1"; f.font = `600 ${s}px "DM Sans", system-ui, sans-serif`; f.textAlign = "center";
        if ("letterSpacing" in f) f.letterSpacing = `${s * .38}px`;
        f.fillText(txt, MX, WY + fs * .62 + (1 - easeOutCubic(tp)) * 12 * U);
        f.restore();
      }
      // diagonal light sweep over the bright things
      const wp = prog(t, V.sweep);
      if (wp > 0 && wp < 1) {
        f.save(); f.globalCompositeOperation = "source-atop";
        const x = -W * .4 + wp * W * 1.8, g = f.createLinearGradient(x - 160 * U, 0, x + 160 * U, H * .25);
        g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.5, "rgba(255,250,230,.55)"); g.addColorStop(1, "rgba(255,255,255,0)");
        f.fillStyle = g; f.fillRect(0, 0, W, H); f.restore();
      }
      ctx.drawImage(fg, 0, 0);

      // finish: vignette, grain, letterbox, fades
      const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.6)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = .05; ctx.globalCompositeOperation = "overlay";
      const ox = Math.random() * 256, oy = Math.random() * 256; ctx.translate(-ox, -oy);
      ctx.fillStyle = ctx.createPattern(G, "repeat"); ctx.fillRect(ox, oy, W + 256, H + 256); ctx.restore();
      if (style === "sunrise") {
        const bh = H * (portrait ? .085 : .1) * easeOutCubic(prog(t, V.bars));
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh);
      }
      const fade = Math.max(1 - prog(t, V.fadeIn), opts.keepEnd ? 0 : prog(t, V.fadeOut));
      if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, W, H); }
    }

    const go = () => { measure(); if (sfx?.ac.state === "suspended") sfx.ac.resume().catch(() => {}); schedule(); start = performance.now() + 50; raf = requestAnimationFrame(frame); };
    // wait for the brand fonts so the wordmark is right from the first letter
    const fontsReady = document.fonts ? Promise.race([Promise.all([document.fonts.load(font(0)), document.fonts.load(font(1)), document.fonts.load(`600 20px "DM Sans"`)]), new Promise(r => setTimeout(r, 700))]) : Promise.resolve();
    if (opts.still != null) { draw(0); fontsReady.then(() => { measure(); draw(opts.still); }); return { duration: V.dur, stop() {}, audioStream: null, audioContext: null }; }
    draw(0); fontsReady.then(go);
    return { duration: V.dur, stop: finish, audioStream: sfx?.stream || null, audioContext: sfx?.ac || null };
  }

  window.SFIntro = { play, renderSound, styles: STYLES, timeline };
})();
