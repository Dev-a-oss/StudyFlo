/* intro.js — StudyFlow logo intro, "Liquid Gold".
   A gold drop falls, splashes and ripples; the Rising Book forms from the liquid, settles like
   jelly, the spark slides in with a chime, then the wordmark and tagline appear.
   Everything is drawn on one canvas (so it can be recorded as a video) and every sound is
   synthesised with the Web Audio API.

   SFIntro.play(canvas, { variant: "full" | "short", sound: true, onDone, audioDest })
     → { stop(), duration }
*/
(() => {
  if (window.SFIntro) return;

  // The Rising Book mark (same path as icons/logo-mark.svg), split so the spark can move on its own
  const BOOK = "M248 404C204 374 148 364 98 370L98 236C150 228 208 240 248 274ZM264 404C308 374 364 364 414 370L414 236C362 228 304 240 264 274ZM256 268C226 226 232 168 282 128C272 166 286 190 304 206C312 178 330 160 354 150C350 202 320 246 256 268Z";
  const SPARK = "M378 62C381.1 83 387 88.8 408 92C387 95.2 381.1 101 378 122C374.9 101 369 95.2 348 92C369 88.8 374.9 83 378 62Z";
  const GCX = 256, GCY = 233, GSIZE = 360;              // centre and size of the mark in its own units

  // Timelines in seconds. "full" follows the spec's Animation 3; "short" is the boot-up version.
  const T = {
    full:  { dur: 8.5, fadeIn: [0, .5], drop: [.6, 1.35], form: [1.45, 2.7], ripple: [1.35, 3.5], jelly: [2.7, 3.4],
             spark: [3.1, 3.55], word: [3.9, .07], tag: [5.0, 5.6], sweep: [5.2, 6.6], fadeOut: [7.7, 8.5] },
    short: { dur: 2.8, fadeIn: [0, .12], drop: [.05, .42], form: [.46, 1.05], ripple: [.42, 1.6], jelly: [1.05, 1.45],
             spark: [.95, 1.25], word: [1.1, .035], tag: [1.45, 1.8], sweep: [1.35, 2.1], fadeOut: [2.25, 2.8] }
  };
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const prog = (t, [a, b]) => clamp((t - a) / (b - a));
  const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
  const smooth = x => x * x * (3 - 2 * x);
  const easeOutBack = (x, c = 1.7) => 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);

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
    const noiseBuf = (() => { const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
    const noise = (t, len, type, freq, q, peak, freqEnd) => {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + len);
      f.Q.value = q; env(g, t, .004, peak, len); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + len + .05);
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
        let r = seed; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
        for (let i = 0; i < 9; i++) drip(t + .12 + rnd() * .55, 900 + rnd() * 1300, .05 + rnd() * .05, .07 + rnd() * .05);
      },
      chime: t => [987, 1318, 1975, 2637].forEach((f, i) => tone("triangle", f, f, t + i * .06, .01, .07 - i * .012, 1.6)),
      sparkle: t => { tone("sine", 2637, 3520, t, .005, .05, .35); noise(t, .06, "bandpass", 6000, 2, .05); },
      tick: t => noise(t, .025, "bandpass", 4200, 4, .06),
      drip
    };
  }
  function makeAudio(dest) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ac = new AC(), out = ac.createGain(); out.gain.value = .9; out.connect(ac.destination);
    let rec = null; if (dest) { rec = ac.createMediaStreamDestination(); out.connect(rec); }
    return { ac, stream: rec?.stream, ...voices(ac, out), close: () => { try { ac.close(); } catch {} } };
  }
  // the intro's whole soundtrack, scheduled the same way as when it plays
  function scheduleAll(v, V, t0) {
    v.fall(t0 + V.drop[0]); v.impact(t0 + V.drop[1]); v.chime(t0 + V.jelly[0]); v.sparkle(t0 + V.spark[0] + (V.spark[1] - V.spark[0]) * .7);
    for (let i = 0; i < 9; i++) v.tick(t0 + V.word[0] + i * V.word[1]);
  }
  // render the soundtrack offline (for "Download sound") as a WAV blob
  async function renderSound(variant = "full", rate = 44100) {
    const V = T[variant === "short" ? "short" : "full"], OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ac = new OAC(2, Math.ceil((V.dur + .5) * rate), rate), out = ac.createGain(); out.gain.value = .9; out.connect(ac.destination);
    scheduleAll(voices(ac, out), V, .05);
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

  function play(canvas, opts = {}) {
    const V = T[opts.variant === "short" ? "short" : "full"], ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height, U = Math.min(W, H) / 1080;       // 1 unit = 1px at 1080 wide
    const portrait = H >= W, S = Math.min(W, H) * (portrait ? .54 : .38), k = S / GSIZE;
    const MX = W / 2, MY = portrait ? H * .42 : H * .4;                          // mark centre
    const IX = MX, IY = MY + (290 - GCY) * k;                                    // impact: the book's spine
    const fg = document.createElement("canvas"); fg.width = W; fg.height = H; const f = fg.getContext("2d");
    const G = grain();
    const sfx = opts.sound !== false && opts.still == null ? makeAudio(opts.audioDest) : null;
    const drops = Array.from({ length: 14 }, (_, i) => { const a = Math.PI * (.12 + .76 * (i / 13)) + (Math.random() - .5) * .2, v = (320 + Math.random() * 380) * U;
      return { vx: Math.cos(a) * v, vy: -Math.sin(a) * v, r: (6 + Math.random() * 7) * U }; });
    const word = [["S", 0], ["t", 0], ["u", 0], ["d", 0], ["y", 0], ["F", 1], ["l", 1], ["o", 1], ["w", 1]];
    const fs = (portrait ? 132 : 124) * U, WY = MY + S * .6 + fs * .95;
    const font = it => `${it ? "italic " : ""}600 ${fs}px "Cormorant Garamond", Georgia, serif`;
    // letter positions, measured again once the brand font has loaded
    let xs = [], WX = 0;
    const measure = () => { xs = []; let total = 0; word.forEach(([c, it]) => { ctx.font = font(it); xs.push(total); total += ctx.measureText(c).width; }); WX = MX - total / 2; };
    measure();

    // sounds, scheduled on the audio clock when the picture starts
    const schedule = () => { if (sfx) scheduleAll(sfx, V, sfx.ac.currentTime + .05); };

    let raf = 0, start = performance.now() + 50, done = false;
    const frame = now => {
      const t = Math.max(0, (now - start) / 1000);
      draw(t);
      if (t < V.dur) raf = requestAnimationFrame(frame); else finish();
    };
    function finish() { if (done) return; done = true; cancelAnimationFrame(raf); setTimeout(() => sfx?.close(), 1600); opts.onDone?.(); }

    function draw(t) {
      // background: near-black with four drifting light blobs
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      ctx.fillStyle = "#0a0806"; ctx.fillRect(0, 0, W, H);
      const blobs = [["212,175,55", .18, .18, 430], ["138,100,22", .86, .48, 380], ["245,184,65", .2, .86, 400], ["232,180,160", .84, .12, 330]];
      ctx.globalCompositeOperation = "screen";
      blobs.forEach(([c, bx, by, r], i) => {
        const x = W * bx + Math.sin(t * .35 + i * 1.7) * 60 * U, y = H * by + Math.cos(t * .3 + i) * 50 * U, R = r * U * 1.4;
        const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(${c},.35)`); g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g; ctx.fillRect(x - R, y - R, R * 2, R * 2);
      });
      ctx.globalCompositeOperation = "source-over";

      // ripple rings after impact
      const rt = t - V.ripple[0];
      if (rt > 0 && t < V.ripple[1]) for (const lag of [0, .16]) {
        const tt = rt - lag; if (tt <= 0) continue;
        const r = 700 * U * tt * (V === T.short ? 1.6 : 1), a = .45 * Math.exp(-1.6 * tt * (V === T.short ? 2 : 1));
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

      // foreground layer: mark + words (so the light sweep only touches them)
      f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, W, H);
      const fp = prog(t, V.form);
      if (t >= V.form[0]) {
        // glow pooling behind the mark
        const gl = smooth(fp) * .55, g = f.createRadialGradient(MX, MY, 0, MX, MY, S * .9);
        g.addColorStop(0, `rgba(245,200,90,${gl * .5})`); g.addColorStop(1, "rgba(245,200,90,0)"); f.fillStyle = g; f.fillRect(MX - S, MY - S, S * 2, S * 2);
        // jelly settle
        const jt = Math.max(0, t - V.jelly[0]), jj = t >= V.jelly[0] ? .06 * Math.sin(14 * jt) * Math.exp(-4 * jt) : 0;
        f.save();
        // the liquid front grows out from the impact point with a wobbly edge
        if (fp < 1) { blob(f, IX, IY, S * 1.3 * smooth(fp), .2 * (1 - fp), t); f.clip(); }
        f.translate(MX, MY); f.scale(k * (1 + jj), k * (1 - jj)); f.translate(-GCX, -GCY);
        glassMark(f, P_BOOK, k, fp < 1 ? (1 - fp) * .6 : 0);
        f.restore();
      }
      // the spark slides in from the right with a glow
      const kp = prog(t, V.spark);
      if (kp > 0) {
        const off = (1 - easeOutBack(kp)) * 180 * U, sc = .6 + .4 * easeOutBack(kp);
        f.save(); f.globalAlpha = clamp(kp * 2.2);
        f.translate(MX + off, MY); f.scale(k, k); f.translate(-GCX, -GCY);
        f.translate(378, 92); f.scale(sc, sc); f.rotate((1 - kp) * .9); f.translate(-378, -92);
        f.shadowColor = "rgba(255,214,110,.95)"; f.shadowBlur = 28 * U * (1.4 - kp * .6);
        glassMark(f, P_SPARK, k, .35);
        f.restore();
      }
      // wordmark: each letter unblurs and rises
      word.forEach(([c, it], i) => {
        const lp = clamp((t - V.word[0] - i * V.word[1]) / (V === T.short ? .3 : .45)); if (!lp) return;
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

      // finish: vignette, grain, fades
      const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.6)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = .05; ctx.globalCompositeOperation = "overlay";
      const ox = Math.random() * 256, oy = Math.random() * 256; ctx.translate(-ox, -oy);
      ctx.fillStyle = ctx.createPattern(G, "repeat"); ctx.fillRect(ox, oy, W + 256, H + 256); ctx.restore();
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

  window.SFIntro = { play, renderSound, timelines: T };
})();
