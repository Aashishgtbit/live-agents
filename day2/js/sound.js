/* Sound effects, synthesised with the Web Audio API (no audio files).
   One-shots:  LB.audio.play(name, {vol, rate, delay})
   Ambients:   LB.audio.ambient(name, level 0..1) — call every frame while the sound should run; it fades out
               by itself once the calls stop.
   The context starts on the first click or key press (browsers block sound before that).
   LB.audio.history keeps the last 200 requests, for tests. */
(function () {
  'use strict';
  const A = (LB.audio = {});
  let ctx = null, master = null, noiseBuf = null, muted = false, unlocked = false;
  A.history = [];
  try { muted = localStorage.getItem('lb-sound') === 'off'; } catch (_) {}

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (_) { return null; }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(comp);
    comp.connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  A.unlock = () => {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    unlocked = true;
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, A.unlock, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (unlocked) ctx.resume().catch(() => {});
  });
  A.isMuted = () => muted;
  A.setMuted = (m) => {
    muted = !!m;
    try { localStorage.setItem('lb-sound', muted ? 'off' : 'on'); } catch (_) {}
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.05);
  };
  const live = () => ctx && unlocked && !muted && ctx.state === 'running';

  /* ---------- building blocks ---------- */
  function gainEnv(t, attack, hold, release, peak) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    if (hold) g.gain.setValueAtTime(Math.max(0.0002, peak), t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
    return g;
  }
  /** oscillator from f0 to f1 */
  function tone(t, type, f0, f1, dur, vol, o = {}) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = gainEnv(t, o.attack ?? 0.004, o.hold ?? 0, Math.max(0.01, dur - (o.attack ?? 0.004)), vol);
    let node = osc;
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); node = f; }
    if (o.vibrato) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = o.vibrato[0]; lg.gain.value = o.vibrato[1];
      lfo.connect(lg); lg.connect(osc.frequency);
      lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    node.connect(g);
    g.connect(o.out || master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
  /** filtered noise burst, filter frequency sweeping f0 -> f1 */
  function noise(t, dur, vol, ftype, f0, f1, q = 0.8, o = {}) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = o.rate || 1;
    const f = ctx.createBiquadFilter();
    f.type = ftype;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = gainEnv(t, o.attack ?? 0.005, o.hold ?? 0, Math.max(0.01, dur - (o.attack ?? 0.005) - (o.hold ?? 0)), vol);
    src.connect(f); f.connect(g); g.connect(o.out || master);
    const off = Math.random() * Math.max(0, 1.9 - dur);
    src.start(t, off);
    src.stop(t + dur + 0.05);
  }
  /** bell: a few inharmonic sine partials with a long decay */
  function bell(t, f, vol, dur = 1.2) {
    [[1, 1], [2.76, 0.35], [5.4, 0.12]].forEach(([m, a]) => tone(t, 'sine', f * m, f * m, dur / (m > 1 ? 2 : 1), vol * a, { attack: 0.003 }));
  }
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- the sound library ---------- */
  const LIB = {
    tick: (t, v) => { tone(t, 'sine', 1500, 1150, 0.05, 0.1 * v); noise(t, 0.02, 0.03 * v, 'highpass', 5000, 5000); },
    back: (t, v) => { tone(t, 'sine', 950, 720, 0.06, 0.09 * v); },
    click: (t, v) => { tone(t, 'triangle', 1100, 900, 0.03, 0.07 * v); },
    slide: (t, v) => { tone(t, 'sine', 2300, 2300, 0.015, 0.025 * v); },
    type: (t, v) => { noise(t, 0.018, 0.05 * v, 'highpass', 3000, 3000); tone(t, 'square', 1800, 1800, 0.012, 0.012 * v, { lp: 3000 }); },
    pop: (t, v) => { tone(t, 'sine', rnd(320, 420), rnd(900, 1150), 0.07, 0.11 * v); },
    good: (t, v) => { tone(t, 'triangle', 784, 784, 0.12, 0.09 * v); tone(t + 0.085, 'triangle', 1046.5, 1046.5, 0.2, 0.09 * v); },
    bad: (t, v) => { tone(t, 'sawtooth', 220, 150, 0.2, 0.06 * v, { lp: 800 }); },
    warn: (t, v) => { tone(t, 'triangle', 660, 640, 0.14, 0.07 * v); tone(t + 0.16, 'triangle', 660, 640, 0.14, 0.06 * v); },
    chime: (t, v) => { bell(t, 1318.5, 0.07 * v, 1.1); bell(t + 0.12, 1975.5, 0.05 * v, 1.1); },
    ding: (t, v) => { bell(t, 1760, 0.08 * v, 1.4); },
    success: (t, v) => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(t + i * 0.09, 'triangle', f, f, i === 3 ? 0.5 : 0.16, 0.08 * v));
      bell(t + 0.3, 2093, 0.035 * v, 1.2);
    },
    whoosh: (t, v) => { noise(t, 0.55, 0.12 * v, 'bandpass', 350, 2600, 1.2, { attack: 0.12 }); },
    whooshDown: (t, v) => { noise(t, 0.55, 0.11 * v, 'bandpass', 2600, 350, 1.2, { attack: 0.08 }); },
    hiss: (t, v) => { noise(t, 1.0, 0.07 * v, 'highpass', 3500, 2500, 0.7, { attack: 0.15, hold: 0.3 }); },
    fizz: (t, v) => {
      noise(t, 1.8, 0.05 * v, 'highpass', 6000, 4000, 0.7, { attack: 0.08, hold: 0.6 });
      for (let i = 0; i < 46; i++) { const tt = t + Math.pow(Math.random(), 1.6) * 1.7; tone(tt, 'sine', rnd(2200, 4800), rnd(2600, 5600), 0.012, rnd(0.015, 0.04) * v); }
    },
    bang: (t, v) => { noise(t, 0.16, 0.38 * v, 'lowpass', 2400, 260, 0.9); tone(t, 'sine', 160, 55, 0.18, 0.3 * v); tone(t, 'square', 900, 500, 0.04, 0.03 * v, { lp: 2000 }); },
    ignite: (t, v) => { noise(t, 0.5, 0.22 * v, 'lowpass', 300, 1800, 0.7, { attack: 0.05 }); tone(t, 'sine', 70, 110, 0.35, 0.12 * v); },
    clunk: (t, v) => { tone(t, 'sine', 150, 85, 0.14, 0.24 * v); noise(t, 0.03, 0.07 * v, 'bandpass', 1800, 1800, 2); },
    clink: (t, v) => { tone(t, 'sine', 2350, 2350, 0.25, 0.06 * v); tone(t, 'sine', 3520, 3520, 0.18, 0.035 * v); },
    thud: (t, v) => { tone(t, 'sine', 95, 48, 0.22, 0.26 * v); },
    beep: (t, v) => { tone(t, 'sine', 2000, 2000, 0.08, 0.06 * v); },
    drip: (t, v) => { tone(t, 'sine', 1500, 480, 0.09, 0.11 * v); },
    splash: (t, v) => {
      noise(t, 0.45, 0.18 * v, 'lowpass', 2600, 500, 0.7);
      for (let i = 0; i < 5; i++) tone(t + 0.05 + Math.random() * 0.35, 'sine', rnd(300, 500), rnd(800, 1300), 0.06, 0.06 * v);
    },
    pour: (t, v) => {
      const out = ctx.createGain();
      out.gain.value = 1;
      out.connect(master);
      noise(t, 1.3, 0.1 * v, 'bandpass', 700, 1100, 1.6, { attack: 0.15, hold: 0.7, out });
      for (let i = 0; i < 12; i++) tone(t + 0.1 + Math.random() * 1.0, 'sine', rnd(250, 450), rnd(600, 1000), 0.05, 0.035 * v, { out });
    },
    bubbles: (t, v) => { for (let i = 0; i < 7; i++) tone(t + Math.random() * 0.6, 'sine', rnd(260, 420), rnd(700, 1200), 0.06, 0.07 * v); },
    whistle: (t, v) => {
      tone(t, 'sine', 2500, 2650, 1.5, 0.06 * v, { attack: 0.25, hold: 0.8, vibrato: [7, 45] });
      noise(t, 1.5, 0.05 * v, 'bandpass', 2600, 2700, 9, { attack: 0.25, hold: 0.8 });
    },
    zap: (t, v) => { noise(t, 0.16, 0.08 * v, 'bandpass', 3200, 1800, 2); tone(t, 'sawtooth', 120, 100, 0.16, 0.05 * v, { lp: 1400 }); },
    crack: (t, v) => { noise(t, 0.08, 0.2 * v, 'highpass', 1800, 900, 0.8); tone(t, 'square', 300, 120, 0.05, 0.03 * v, { lp: 1500 }); },
    swish: (t, v) => { noise(t, 0.25, 0.06 * v, 'bandpass', 1200, 3000, 1.5, { attack: 0.05 }); },
    count: (t, v) => { tone(t, 'sine', 1250, 1250, 0.04, 0.05 * v); },
  };
  A.names = Object.keys(LIB);
  A.ambientNames = () => Object.keys(AMB);
  let lastAt = {};
  /** play a one-shot. o: {vol 0..2 (default 1), delay seconds, gap: minimum seconds since the same sound} */
  A.play = (name, o = {}) => {
    A.history.push([name, Math.round(performance.now())]);
    if (A.history.length > 200) A.history.shift();
    if (!LIB[name] || !live()) return;
    const now = ctx.currentTime;
    const gap = o.gap ?? 0.04;
    if (lastAt[name] && now - lastAt[name] < gap) return;
    lastAt[name] = now;
    try { LIB[name](now + (o.delay || 0), o.vol ?? 1); } catch (e) { console.error('[sound]', name, e); }
  };

  /* ---------- ambient loops ---------- */
  const AMB = {
    flame: { setup(out) { const s = loopNoise(out, 'lowpass', 520, 0.6); return { level: 0.11, step(dt, lv) { s.g.gain.value = 1 + (Math.random() - 0.5) * 0.5; } }; } },
    hum: {
      setup(out) {
        const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
        o1.type = 'sine'; o1.frequency.value = 100; o2.type = 'sine'; o2.frequency.value = 200; g2.gain.value = 0.35;
        o1.connect(out); o2.connect(g2); g2.connect(out); o1.start(); o2.start();
        return { level: 0.035, stop() { o1.stop(); o2.stop(); } };
      },
    },
    boil: {
      setup(out) { loopNoise(out, 'lowpass', 260, 0.7); return { level: 0.05, acc: 0, step(dt, lv) { this.acc += dt * (6 + 22 * lv); while (this.acc > 1) { this.acc -= 1; tone(ctx.currentTime + Math.random() * 0.05, 'sine', rnd(220, 380), rnd(600, 1100), 0.06, 0.09 * lv, { out: master }); } } }; },
    },
    simmer: {
      setup(out) { return { level: 0, acc: 0, step(dt, lv) { this.acc += dt * 4 * lv; while (this.acc > 1) { this.acc -= 1; tone(ctx.currentTime, 'sine', rnd(280, 420), rnd(700, 1000), 0.06, 0.05 * lv, { out: master }); } } }; },
    },
    fizz: {
      setup(out) { loopNoise(out, 'highpass', 5200, 0.7); return { level: 0.035, acc: 0, step(dt, lv) { this.acc += dt * 40 * lv; while (this.acc > 1) { this.acc -= 1; tone(ctx.currentTime + Math.random() * 0.03, 'sine', rnd(2400, 5200), rnd(2800, 6000), 0.012, 0.03 * lv, { out: master }); } } }; },
    },
    sizzle: {
      setup(out) { loopNoise(out, 'highpass', 3000, 0.9); return { level: 0.04, acc: 0, step(dt, lv) { this.acc += dt * 25 * lv; while (this.acc > 1) { this.acc -= 1; noise(ctx.currentTime, 0.02, 0.05 * lv, 'highpass', 2500, 2500, 1); } } }; },
    },
    bubbling: {
      setup(out) { return { level: 0, acc: 0, step(dt, lv) { this.acc += dt * 7 * lv; while (this.acc > 1) { this.acc -= 1; tone(ctx.currentTime, 'sine', rnd(300, 520), rnd(900, 1400), 0.05, 0.05 * lv, { out: master }); } } }; },
    },
    gas: { setup(out) { loopNoise(out, 'highpass', 2600, 0.6); return { level: 0.035 }; } },
    tick: {
      setup(out) { return { level: 0, acc: 0, step(dt, lv) { this.acc += dt * (1 + 9 * lv); while (this.acc > 1) { this.acc -= 1; tone(ctx.currentTime, 'sine', 1250, 1250, 0.035, 0.04, { out: master }); } } }; },
    },
  };
  let created = [];
  function loopNoise(out, type, freq, q) {
    const src = ctx.createBufferSource();
    created.push(src);
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = 1;
    src.connect(f); f.connect(g); g.connect(out);
    src.start();
    return { src, g };
  }
  const running = {}; // name -> {out, inst, target, seen, nodes}
  A.ambientsHeard = new Set(); // for tests
  A.ambient = (name, level = 1) => {
    if (!AMB[name]) return;
    A.ambientsHeard.add(name);
    const r = running[name];
    if (r) { r.target = LB.clamp(level, 0, 1); r.seen = performance.now(); return; }
    if (!live() || level <= 0.001) return;
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.connect(master);
    created = [];
    const inst = AMB[name].setup(out);
    running[name] = { out, inst, srcs: created, target: LB.clamp(level, 0, 1), cur: 0, seen: performance.now() };
    created = [];
  };
  /** called by the player every frame; fades ambients toward their targets and stops forgotten ones */
  A.frame = (dt) => {
    const now = performance.now();
    for (const name in running) {
      const r = running[name];
      const want = now - r.seen > 160 || !live() ? 0 : r.target;
      r.cur += (want - r.cur) * Math.min(1, dt * 6);
      try {
        r.out.gain.setTargetAtTime(Math.max(0.0001, r.cur * (r.inst.level || 0.05)), ctx.currentTime, 0.03);
        if (r.inst.step && r.cur > 0.01) r.inst.step(dt, r.cur);
      } catch (_) {}
      if (want === 0 && r.cur < 0.01) {
        try { r.srcs.forEach((x) => x.stop()); r.out.disconnect(); if (r.inst.stop) r.inst.stop(); } catch (_) {}
        delete running[name];
      }
    }
  };
  A.stopAll = () => { for (const n in running) running[n].target = 0, running[n].seen = 0; };
})();
