/* Live Book kit — shared drawing, formatting and control helpers (copied from ch01, page chrome removed). */
(function () {
  'use strict';
  const LB = (window.LB = {});
  const registry = new Map();
  LB.demo = (id, setup) => registry.set(id, setup);
  LB.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- math ---------- */
  LB.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  LB.lerp = (a, b, t) => a + (b - a) * t;
  LB.rand = (a, b) => a + Math.random() * (b - a);
  LB.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  LB.ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  LB.easeOut = (t) => 1 - Math.pow(1 - t, 3);
  LB.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /* ---------- DOM ---------- */
  LB.h = function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      for (const k in props) {
        const v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'text') el.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const c of kids.flat(Infinity)) {
      if (c == null || c === false) continue;
      el.append(c.nodeType ? c : String(c));
    }
    return el;
  };
  const h = LB.h;
  let uidN = 0;
  LB.uid = (p = 'lb') => `${p}-${++uidN}`;

  /* ---------- formatting ---------- */
  const MINUS = '−';
  const neg = (s) => String(s).replace(/^-/, MINUS);
  LB.fix = (x, d = 2) => neg(Number(x).toFixed(d));
  /** significant-figure string, e.g. LB.sig(0.004567, 3) -> "0.00457" */
  LB.sig = (x, s = 3) => {
    if (!isFinite(x)) return '—';
    if (x === 0) return '0';
    const p = Number(x).toPrecision(s);
    if (/e/.test(p)) return LB.sci(x, s);
    return neg(p);
  };
  /** scientific notation as HTML: LB.sci(6.02214076e23, 4) -> "6.022 × 10<sup>23</sup>" */
  LB.sci = (x, s = 4, opts = {}) => {
    if (!isFinite(x)) return '—';
    if (x === 0) return '0';
    const [m, e] = Number(x).toExponential(Math.max(0, s - 1)).split('e');
    const ex = parseInt(e, 10);
    if (opts.plain) return `${neg(m)}e${ex}`;
    if (ex === 0 && !opts.always) return neg(m);
    return `${neg(m)} × 10<sup>${neg(String(ex))}</sup>`;
  };
  /** chemical formula as HTML: "C6H12O6" -> C<sub>6</sub>H<sub>12</sub>O<sub>6</sub>; "Na^+" -> Na<sup>+</sup>; leading coefficient stays full size */
  LB.chem = (f) =>
    '<span class="chem">' +
    String(f)
      .replace(/([A-Za-z)\]])(\d+)/g, '$1<sub>$2</sub>')
      .replace(/\^(\d*)([+-])/g, (_, n, s) => `<sup>${n}${s === '-' ? MINUS : '+'}</sup>`) +
    '</span>';
  /** read a number typed by a student: accepts 6.022e23, 6.022x10^23, 6.022 × 10^23, commas, unicode minus */
  LB.num = (str) => {
    if (typeof str === 'number') return str;
    let s = String(str).trim().replace(/[−–]/g, '-').replace(/,/g, '').replace(/\s+/g, '');
    s = s.replace(/[x×*]10\^?\(?(-?\d+)\)?/i, 'e$1');
    if (/^10\^?(-?\d+)$/.test(s)) s = '1e' + s.match(/^10\^?(-?\d+)$/)[1];
    if (s === '' || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
    return parseFloat(s);
  };

  /* ---------- theme colours (canvas reads CSS tokens) ---------- */
  let colorCache = {};
  const themeFns = new Set();
  LB.color = (name) => {
    if (colorCache[name] !== undefined) return colorCache[name];
    const v = getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim();
    return (colorCache[name] = v || '#888');
  };
  LB.onTheme = (fn) => themeFns.add(fn);
  LB.isDark = () => {
    const t = document.documentElement.getAttribute('data-theme');
    if (t) return t === 'dark';
    return matchMedia('(prefers-color-scheme: dark)').matches;
  };
  function themeChanged() {
    colorCache = {};
    themeFns.forEach((f) => {
      try { f(); } catch (e) { console.error(e); }
    });
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themeChanged);
  new MutationObserver(themeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /** mix two hex colours, t in 0..1 */
  LB.mix = (a, b, t) => {
    const pa = hexToRgb(a), pb = hexToRgb(b);
    if (!pa || !pb) return a;
    const r = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
    return `rgb(${r[0]},${r[1]},${r[2]})`;
  };
  LB.alpha = (hex, a) => {
    const p = hexToRgb(hex);
    return p ? `rgba(${p[0]},${p[1]},${p[2]},${a})` : hex;
  };
  function hexToRgb(c) {
    if (!c) return null;
    c = c.trim();
    let m = c.match(/^#([0-9a-f]{3})$/i);
    if (m) return m[1].split('').map((x) => parseInt(x + x, 16));
    m = c.match(/^#([0-9a-f]{6})/i);
    if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
    m = c.match(/^rgba?\(([^)]+)\)/);
    if (m) return m[1].split(',').slice(0, 3).map((x) => parseFloat(x));
    return null;
  }
  LB.FONT = {
    ui: '"Bricolage Grotesque", "Avenir Next", system-ui, sans-serif',
    mono: '"IBM Plex Mono", ui-monospace, Menlo, monospace',
    body: '"Newsreader", Georgia, serif',
  };
  /** canvas font shorthand: LB.font(600, 14) or LB.font(500, 12, 'mono') */
  LB.font = (weight, px, fam = 'ui') => `${weight} ${px}px ${LB.FONT[fam]}`;

  /* ---------- canvas ---------- */
  /** LB.canvas(parent, {aspect, minH, maxH, height(w), drag}) -> {cv, ctx, w, h, draw, redraw()}
      Sizes itself to the parent width; set c.draw = () => {...} for static drawings (redrawn on resize and theme change). */
  LB.canvas = function (parent, opts = {}) {
    const aspect = opts.aspect || 16 / 9;
    const minH = opts.minH || 200;
    const maxH = opts.maxH || 520;
    const wrap = h('div', { class: 'lb-stage' + (opts.drag ? ' drag' : '') + (opts.cls ? ' ' + opts.cls : '') });
    const cv = h('canvas', { role: 'img', 'aria-label': opts.label || 'Live demonstration' });
    wrap.append(cv);
    parent.append(wrap);
    const ctx = cv.getContext('2d');
    const c = { cv, ctx, wrap, w: 0, h: 0, dpr: 1, onresize: null };
    // assigning c.draw schedules a first paint, so a static drawing never stays blank
    let drawFn = null, pending = false;
    Object.defineProperty(c, 'draw', {
      get: () => drawFn,
      set: (fn) => {
        drawFn = fn;
        if (fn && !pending) {
          pending = true;
          requestAnimationFrame(() => { pending = false; if (c.w && drawFn) drawFn(); });
        }
      },
    });
    // repaint once web fonts arrive, so canvas text uses the real faces
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (c.w && drawFn) drawFn(); });
    function fit() {
      const w = Math.floor(wrap.clientWidth);
      if (!w) return;
      const hh = Math.round(
        opts.height ? opts.height(w) : LB.clamp(w / aspect, minH, maxH)
      );
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (w === c.w && hh === c.h && dpr === c.dpr) return;
      c.w = w; c.h = hh; c.dpr = dpr;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(hh * dpr);
      cv.style.width = w + 'px';
      cv.style.height = hh + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (c.onresize) c.onresize(w, hh);
      if (c.draw) c.draw();
    }
    c.fit = fit;
    c.redraw = () => c.draw && c.draw();
    new ResizeObserver(fit).observe(wrap);
    fit();
    LB.onTheme(() => c.draw && c.draw());
    return c;
  };

  /** animation loop that only runs while `root` is on screen and the tab is visible. fn(dt, t) */
  LB.loop = function (root, fn) {
    let raf = 0, last = 0, visible = false, t = 0, paused = false;
    function frame(now) {
      raf = 0;
      if (!visible || document.hidden || paused) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      t += dt;
      try { fn(dt, t); } catch (e) { console.error(e); return; }
      raf = requestAnimationFrame(frame);
    }
    function kick() {
      if (!raf && visible && !document.hidden && !paused) { last = 0; raf = requestAnimationFrame(frame); }
    }
    const io = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; kick(); }, { rootMargin: '120px' });
    io.observe(root);
    document.addEventListener('visibilitychange', kick);
    return {
      kick,
      pause() { paused = true; },
      resume() { paused = false; kick(); },
      get visible() { return visible; },
    };
  };

  /** a one-off tween: LB.animate(ms, p => {...}, ease).then(...) — runs regardless of visibility */
  LB.animate = (ms, fn, ease = LB.ease) =>
    new Promise((res) => {
      if (LB.reduced) ms = Math.min(ms, 120);
      const t0 = performance.now();
      function step(now) {
        const p = Math.min(1, (now - t0) / ms);
        fn(ease(p), p);
        if (p < 1) requestAnimationFrame(step);
        else res();
      }
      requestAnimationFrame(step);
    });
  LB.sleep = (ms) => new Promise((r) => setTimeout(r, LB.reduced ? Math.min(ms, 60) : ms));

  /** pointer helper in CSS px relative to the element: {down(x,y,e) -> false to ignore, move, up, hover} */
  LB.pointer = function (el, hd) {
    const pos = (e) => {
      const r = el.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    let active = false;
    el.addEventListener('pointerdown', (e) => {
      const [x, y] = pos(e);
      if (hd.down && hd.down(x, y, e) === false) return;
      active = true;
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
      const [x, y] = pos(e);
      if (active) hd.move && hd.move(x, y, e);
      else hd.hover && hd.hover(x, y, e);
    });
    const end = (e) => {
      if (!active) return;
      active = false;
      const [x, y] = pos(e);
      hd.up && hd.up(x, y, e);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', (e) => { if (!active && hd.leave) hd.leave(e); });
  };

  /* ---------- controls ---------- */
  /** LB.slider(parent, {id, label, min, max, step, value, unit, fmt(v)->html, oninput(v)}) */
  LB.slider = function (parent, o) {
    const id = o.id || LB.uid('sl');
    const out = h('output', { class: 'lb-val', for: id });
    const input = h('input', { type: 'range', id, min: o.min, max: o.max, step: o.step ?? 'any', value: o.value });
    const lab = h('label', { class: 'lb-slider', for: id }, h('span', { class: 'lb-lab' }, o.label), input, out);
    const fmt = o.fmt || ((v) => String(v));
    const upd = () => { out.innerHTML = fmt(+input.value) + (o.unit ? ' ' + o.unit : ''); };
    input.addEventListener('input', () => { upd(); o.oninput && o.oninput(+input.value); });
    upd();
    parent.append(lab);
    return {
      el: lab,
      input,
      get value() { return +input.value; },
      set(v, fire) { input.value = v; upd(); if (fire && o.oninput) o.oninput(+input.value); },
    };
  };

  /** LB.seg(parent, {label, options:[[value, html], ...], value, onchange(v)}) — segmented buttons */
  LB.seg = function (parent, o) {
    const box = h('div', { class: 'lb-seg', role: 'group', 'aria-label': o.label || 'Options' });
    const btns = [];
    let value = o.value;
    const opts = o.options.map((x) => (Array.isArray(x) ? { value: x[0], label: x[1] } : x));
    opts.forEach((op) => {
      const b = h('button', { type: 'button', html: op.label, 'aria-pressed': String(op.value === value) });
      b.addEventListener('click', () => api.set(op.value, true));
      btns.push([op.value, b]);
      box.append(b);
    });
    const api = {
      el: box,
      get value() { return value; },
      set(v, fire) {
        value = v;
        btns.forEach(([bv, b]) => b.setAttribute('aria-pressed', String(bv === v)));
        if (fire && o.onchange) o.onchange(v);
      },
    };
    if (o.label && o.showLabel !== false) {
      parent.append(h('div', { class: 'lb-segwrap' }, h('span', { class: 'lb-lab' }, o.label), box));
    } else parent.append(box);
    return api;
  };

  /** LB.btn(parent, html, onclick, kind) — kind: 'primary' | undefined */
  LB.btn = function (parent, label, onclick, kind) {
    const b = h('button', { type: 'button', class: 'lb-btn' + (kind ? ' ' + kind : ''), html: label });
    b.addEventListener('click', onclick);
    parent.append(b);
    return b;
  };

  /** LB.readout(parent, [{k, label}]) -> {set(k, html), el} */
  LB.readout = function (parent, items) {
    const box = h('div', { class: 'lb-readout' });
    const cells = {};
    items.forEach((it) => {
      const v = h('span', { class: 'v', html: it.value ?? '—' });
      cells[it.k] = v;
      box.append(h('div', null, h('span', { class: 'k', html: it.label }), v));
    });
    parent.append(box);
    return {
      el: box,
      set(k, html) { if (cells[k] && cells[k].innerHTML !== String(html)) cells[k].innerHTML = html; },
    };
  };

  LB.row = (parent, cls) => { const r = h('div', { class: 'lb-row' + (cls ? ' ' + cls : '') }); parent.append(r); return r; };
  LB.note = (parent, html) => { const p = h('p', { class: 'lb-note', html }); parent.append(p); return p; };

  /** Practice question.
      LB.ask(parent, {n, q, answer: number, tol (relative, default 0.02), unit, solution, accept(v)->bool})
      LB.ask(parent, {n, q, choices:[html...], correct: index, solution}) */
  LB.ask = function (parent, o) {
    const box = h('div', { class: 'lb-ask' });
    box.append(h('div', { class: 'q', html: (o.n ? `<span class="qn">${o.n}</span>` : '') + o.q }));
    const fb = h('div', { class: 'fb', 'aria-live': 'polite' });
    const sol = h('div', { class: 'sol', html: o.solution || '' });
    sol.hidden = true;
    const showSol = () => { if (o.solution) sol.hidden = false; };
    if (o.choices) {
      const ch = h('div', { class: 'choices' });
      o.choices.forEach((c, i) => {
        const b = h('button', { type: 'button', class: 'lb-chip', html: `<span>${c}</span>` });
        b.addEventListener('click', () => {
          ch.querySelectorAll('.lb-chip').forEach((x) => x.classList.remove('right', 'wrong'));
          if (i === o.correct) {
            b.classList.add('right');
            fb.className = 'fb good';
            fb.innerHTML = o.right || 'Correct.';
            showSol();
          } else {
            b.classList.add('wrong');
            fb.className = 'fb bad';
            fb.innerHTML = (o.hints && o.hints[i]) || 'Not quite. Try another option.';
          }
        });
        ch.append(b);
      });
      box.append(ch);
    } else {
      const id = o.id || LB.uid('ask');
      const inp = h('input', { class: 'lb-input', id, inputmode: 'decimal', autocomplete: 'off', placeholder: o.placeholder || 'your answer', 'aria-label': 'Answer' });
      const go = h('button', { type: 'button', class: 'lb-btn primary', text: 'Check' });
      const show = h('button', { type: 'button', class: 'lb-btn', text: 'Show solution' });
      const check = () => {
        const v = LB.num(inp.value);
        if (!isFinite(v)) {
          fb.className = 'fb bad';
          fb.innerHTML = 'Type a number, for example 18.02 or 6.022e23.';
          return;
        }
        const tol = o.tol ?? 0.02;
        const ok = o.accept ? o.accept(v) : Math.abs(v - o.answer) <= Math.abs(o.answer) * tol + 1e-12;
        fb.className = 'fb ' + (ok ? 'good' : 'bad');
        fb.innerHTML = ok ? (o.right || 'Correct.') : (o.wrong ? o.wrong(v) : 'Not yet. Check your working, or open the solution.');
        if (ok) showSol();
      };
      go.addEventListener('click', check);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
      show.addEventListener('click', () => { sol.hidden = !sol.hidden; show.textContent = sol.hidden ? 'Show solution' : 'Hide solution'; });
      box.append(h('div', { class: 'ans' }, inp, o.unit ? h('span', { class: 'unit', html: o.unit }) : null, go, o.solution ? show : null));
    }
    box.append(fb, sol);
    parent.append(box);
    return box;
  };

  /* ---------- atoms and molecules ---------- */
  /** element data: standard atomic masses (IUPAC, rounded) and drawing colours */
  LB.EL = {
    H: { name: 'Hydrogen', m: 1.008, col: '#f3f5f9', txt: '#1b2436', r: 0.62, val: 1 },
    He: { name: 'Helium', m: 4.003, col: '#cfe9f2', txt: '#123', r: 0.6, val: 0 },
    Li: { name: 'Lithium', m: 6.94, col: '#b47ee0', txt: '#fff', r: 0.95, val: 1 },
    C: { name: 'Carbon', m: 12.011, col: '#3b414d', txt: '#fff', r: 0.85, val: 4 },
    N: { name: 'Nitrogen', m: 14.007, col: '#3d6fe0', txt: '#fff', r: 0.82, val: 3 },
    O: { name: 'Oxygen', m: 15.999, col: '#e0433b', txt: '#fff', r: 0.8, val: 2 },
    Na: { name: 'Sodium', m: 22.99, col: '#9a5be3', txt: '#fff', r: 1.0, val: 1 },
    Mg: { name: 'Magnesium', m: 24.305, col: '#6fbf4a', txt: '#0d2608', r: 1.0, val: 2 },
    Si: { name: 'Silicon', m: 28.085, col: '#c9a77a', txt: '#2a1d0a', r: 1.0, val: 4 },
    P: { name: 'Phosphorus', m: 30.974, col: '#ef8a2d', txt: '#fff', r: 0.95, val: 3 },
    S: { name: 'Sulphur', m: 32.06, col: '#f0c22c', txt: '#3a2c00', r: 0.95, val: 2 },
    Cl: { name: 'Chlorine', m: 35.45, col: '#3fbb57', txt: '#06250d', r: 0.95, val: 1 },
    Ar: { name: 'Argon', m: 39.95, col: '#86c8d8', txt: '#0c2a33', r: 0.95, val: 0 },
    K: { name: 'Potassium', m: 39.098, col: '#8c4fd0', txt: '#fff', r: 1.1, val: 1 },
    Ca: { name: 'Calcium', m: 40.078, col: '#8ea2b6', txt: '#0f1b27', r: 1.05, val: 2 },
    Fe: { name: 'Iron', m: 55.845, col: '#c2652f', txt: '#fff', r: 1.0, val: 3 },
    Cu: { name: 'Copper', m: 63.546, col: '#c97c48', txt: '#fff', r: 1.0, val: 2 },
    Zn: { name: 'Zinc', m: 65.38, col: '#9aa3b5', txt: '#141a26', r: 1.0, val: 2 },
    Ag: { name: 'Silver', m: 107.87, col: '#c7ccd6', txt: '#1a2030', r: 1.05, val: 1 },
    Au: { name: 'Gold', m: 196.97, col: '#e3b21f', txt: '#3a2a00', r: 1.05, val: 1 },
    Hg: { name: 'Mercury', m: 200.59, col: '#b8c0cc', txt: '#1a2030', r: 1.05, val: 2 },
  };
  const hiCache = {};
  /** draw one atom as a shaded ball. o: {label (default auto), flat, alpha, ring} */
  LB.atom = function (ctx, x, y, r, sym, o = {}) {
    const e = LB.EL[sym] || { col: o.col || '#9aa', txt: '#000' };
    const col = o.col || e.col;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (o.flat || r < 5) ctx.fillStyle = col;
    else {
      const hi = hiCache[col] || (hiCache[col] = LB.mix(col, '#ffffff', 0.55));
      const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.08, x, y, r);
      g.addColorStop(0, hi);
      g.addColorStop(0.55, col);
      g.addColorStop(1, LB.mix(col, '#000000', 0.22));
      ctx.fillStyle = g;
    }
    ctx.fill();
    ctx.lineWidth = Math.max(0.8, r * 0.07);
    ctx.strokeStyle = o.ring || LB.color('atom-edge');
    ctx.stroke();
    const showLabel = o.label === undefined ? r >= 9 : o.label;
    if (showLabel) {
      ctx.fillStyle = e.txt || '#fff';
      ctx.font = LB.font(650, Math.max(8, Math.round(r * (sym.length > 1 ? 0.78 : 0.95))));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(typeof o.label === 'string' ? o.label : sym, x, y + r * 0.05);
    }
    ctx.restore();
  };

  /** molecule templates: [symbol, x, y] in units of one "atom size"; drawn space-filling */
  LB.MOL = {
    H2: [['H', -0.36, 0], ['H', 0.36, 0]],
    O2: [['O', -0.46, 0], ['O', 0.46, 0]],
    N2: [['N', -0.46, 0], ['N', 0.46, 0]],
    Cl2: [['Cl', -0.55, 0], ['Cl', 0.55, 0]],
    H2O: [['H', -0.62, 0.42], ['H', 0.62, 0.42], ['O', 0, 0]],
    CO2: [['O', -0.98, 0], ['O', 0.98, 0], ['C', 0, 0]],
    CH4: [['H', -0.6, -0.6], ['H', 0.6, -0.6], ['H', -0.6, 0.6], ['H', 0.6, 0.6], ['C', 0, 0]],
    NH3: [['H', -0.68, 0.4], ['H', 0.68, 0.4], ['H', 0, -0.76], ['N', 0, 0]],
    H2O2: [['H', -1.0, -0.55], ['H', 1.0, 0.55], ['O', -0.45, 0], ['O', 0.45, 0]],
    HCl: [['H', -0.62, 0], ['Cl', 0.25, 0]],
    CO: [['C', -0.45, 0], ['O', 0.45, 0]],
    NO: [['N', -0.45, 0], ['O', 0.45, 0]],
    NO2: [['O', -0.72, 0.42], ['O', 0.72, 0.42], ['N', 0, 0]],
  };
  /** draw a molecule. spec = key of LB.MOL or an array of [sym, x, y]; s = atom size in px; ang radians */
  LB.molecule = function (ctx, x, y, spec, s, ang = 0, o = {}) {
    const atoms = typeof spec === 'string' ? LB.MOL[spec] : spec;
    if (!atoms) return;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const list = atoms
      .map(([sym, dx, dy]) => [sym, x + (dx * ca - dy * sa) * s, y + (dx * sa + dy * ca) * s, (LB.EL[sym] || { r: 0.8 }).r * s * 0.62])
      .sort((a, b) => a[3] - b[3]);
    for (const [sym, ax, ay, r] of list) LB.atom(ctx, ax, ay, r, sym, o);
  };

  /** formula -> {C:1, H:4} ; supports parentheses like Ca(OH)2 */
  LB.parseFormula = function (f) {
    const stack = [{}];
    const s = String(f).replace(/\s/g, '');
    const tok = /([A-Z][a-z]?|\(|\)|\d+)/g;
    const parts = s.match(tok) || [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p === '(') stack.push({});
      else if (p === ')') {
        const grp = stack.pop();
        let n = 1;
        if (/^\d+$/.test(parts[i + 1] || '')) n = parseInt(parts[++i], 10);
        const top = stack[stack.length - 1];
        for (const k in grp) top[k] = (top[k] || 0) + grp[k] * n;
      } else if (/^[A-Z]/.test(p)) {
        let n = 1;
        if (/^\d+$/.test(parts[i + 1] || '')) n = parseInt(parts[++i], 10);
        const top = stack[stack.length - 1];
        top[p] = (top[p] || 0) + n;
      }
    }
    return stack[0];
  };
  /** molar mass from a formula using LB.EL masses, or an override table {H:1.008, ...} */
  LB.molarMass = (f, masses) => {
    const c = typeof f === 'string' ? LB.parseFormula(f) : f;
    let sum = 0;
    for (const k in c) sum += c[k] * ((masses && masses[k]) || (LB.EL[k] ? LB.EL[k].m : NaN));
    return sum;
  };

  /** rounded rectangle path */
  LB.rrect = (ctx, x, y, w, hh, r) => {
    w = Math.max(0, w);
    hh = Math.max(0, hh);
    r = Math.max(0, Math.min(r, w / 2, hh / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + hh, r);
    ctx.arcTo(x + w, y + hh, x, y + hh, r);
    ctx.arcTo(x, y + hh, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  /** text helper: LB.text(ctx, str, x, y, {size, weight, color, align, base, fam}) */
  LB.text = (ctx, str, x, y, o = {}) => {
    ctx.font = LB.font(o.weight || 500, o.size || 13, o.fam || 'ui');
    ctx.fillStyle = o.color || LB.color('ink');
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.base || 'alphabetic';
    ctx.fillText(str, x, y);
  };

  /** draw a chemical formula on canvas with real subscripts: LB.formulaText(ctx, 'H2O', x, y, {size, color, align, weight}) */
  LB.formulaText = (ctx, f, x, y, o = {}) => {
    const size = o.size || 14, small = Math.round(size * 0.68);
    const parts = String(f).match(/(\d+|[^\d]+)/g) || [];
    // a number is a subscript only straight after an element symbol or a bracket; coefficients stay full size
    const runs = parts.map((p, i) => ({ p, sub: /^\d+$/.test(p) && i > 0 && /[A-Za-z)\]]$/.test(parts[i - 1]) }));
    const big = LB.font(o.weight || 650, size, o.fam || 'ui'), sm = LB.font(o.weight || 650, small, o.fam || 'ui');
    let width = 0;
    runs.forEach((r) => { ctx.font = r.sub ? sm : big; r.w = ctx.measureText(r.p).width; width += r.w; });
    let cx = o.align === 'center' ? x - width / 2 : o.align === 'right' ? x - width : x;
    ctx.fillStyle = o.color || LB.color('ink');
    ctx.textAlign = 'left';
    ctx.textBaseline = o.base || 'middle';
    runs.forEach((r) => {
      ctx.font = r.sub ? sm : big;
      ctx.fillText(r.p, cx, r.sub ? y + size * 0.28 : y);
      cx += r.w;
    });
    return width;
  };

})();
