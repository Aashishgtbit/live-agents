/* Lesson player.
   A lesson file calls LB.lesson({...}) with:
     id, module (number), order, title, blurb, minutes, level, learn: [..],
     metrics: [{k, label}],
     steps: [{label, tag, title, text: [..], callout: {kind, title, text}, changes: [[kind, text]],
              metrics: {k: value | [value, kind]}, learn: index | [indexes], try: true}],
     scene: { init(S), enter(S, i, prev), draw(ctx, S), controls(box, S), pointer(type, x, y, S) }
   The scene draws in world units (S.W x S.H = 1000 x 700). S.step is the current step (0-based), S.t the seconds
   since the step began, S.ease(key, target, rate) smooths any number between steps, S.pop(key, on) gives a 0..1
   appear value, S.at(t0, dur) a 0..1 progress inside the step, S.metric(k, value, kind) sets a live status chip,
   S.fs(size) enlarges text on small screens, S.vars is free scene state. */
(function () {
  'use strict';
  const { h } = LB;
  const W = 1000, H = 700;
  const lessons = LB.lessons || (LB.lessons = []);
  LB.lesson = (def) => lessons.push(def);
  const MODULES = () => LB.COURSE || [];
  const TAGS = { setup: 'Setup', watch: 'Watch', problem: 'Problem', key: 'Key step', fix: 'Fix', life: 'Real life', try: 'Your turn', recap: 'Recap' };
  const ICON = {
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    replay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l12-7z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    chev: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2l4 4-4 4"/></svg>',
    key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/></svg>',
    life: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.6 1 2.5h6c0-.9.2-1.7 1-2.5A6 6 0 0 0 12 3z"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
    formula: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h6M7 5v6M14 7h6M14 17h6M5 15l4 4M9 15l-4 4"/></svg>',
  };
  const CALLOUT_TITLE = { key: 'Key idea', warn: 'Watch out', life: 'In real life', formula: 'Formula' };
  const $ = (id) => document.getElementById(id);

  let L = null, idx = 0, S = null, paused = false, lastNow = 0;
  let ctx = null, dpr = 1, cw = 0, ch = 0, bg = null, bgKey = '';
  let progress = { done: {} };
  // the book: which day this page is, and its neighbours (set in course.js)
  const BOOK = LB.BOOK || { day: 1, key: 'la-d1', days: [] };
  const dayUrl = (n) => (/\/dist\//.test(location.pathname) ? `../../day${n}/dist/live-agents-day${n}.html` : `../day${n}/index.html`);
  const dayInfo = (n) => BOOK.days.find((d) => d[0] === n);
  function buildDays() {
    const box = $('days');
    if (!box || BOOK.days.length < 2) return;
    box.innerHTML = '';
    BOOK.days.forEach(([n, title]) => {
      const cur = n === BOOK.day;
      box.append(h(cur ? 'span' : 'a', { class: 'day' + (cur ? ' cur' : ''), href: cur ? null : dayUrl(n), title: `Day ${n}: ${title}` },
        h('b', { text: 'Day ' + n }), h('i', { text: title })));
    });
  }
  const metricEls = {};
  let shownMetrics = {};

  /* ---------- storage (optional convenience) ---------- */
  function loadProgress() {
    try { const p = JSON.parse(localStorage.getItem(BOOK.key) || 'null'); if (p && p.done) progress = p; } catch (_) {}
  }
  function saveProgress() {
    try { localStorage.setItem(BOOK.key, JSON.stringify(progress)); } catch (_) {}
  }

  /* ---------- scene state ---------- */
  function makeS(lesson) {
    const eased = new Map();
    const s = {
      W, H, step: 0, t: 0, time: 0, dt: 0, snap: false, vars: {}, lesson, sc: 1, mv: {},
      ease(key, target, rate = 5) {
        let v = eased.get(key);
        if (v === undefined || s.snap) { eased.set(key, target); return target; }
        v += (target - v) * (1 - Math.exp(-rate * s.dt));
        if (Math.abs(target - v) < 1e-4 * (1 + Math.abs(target))) v = target;
        eased.set(key, v);
        return v;
      },
      /** linear approach at `speed` units per second (good for temperatures and counters) */
      approach(key, target, speed) {
        let v = eased.get(key);
        if (v === undefined || s.snap) { eased.set(key, target); return target; }
        const d = target - v, m = speed * s.dt;
        v = Math.abs(d) <= m ? target : v + Math.sign(d) * m;
        eased.set(key, v);
        return v;
      },
      pop(key, on, rate = 7) {
        const was = s.popOn.get(key);
        s.popOn.set(key, !!on);
        // at most six automatic pops per step, so a step that reveals many labels never turns into a rattle
        if (on && was === false && !s.snap && !paused && !s.popPlayed.has(key) && s.popPlayed.size < 6) {
          s.popPlayed.add(key);
          LB.audio.play('pop', { gap: 0.09, vol: 0.8 });
        }
        return s.ease('pop:' + key, on ? 1 : 0, rate);
      },
      at(t0, dur) { return LB.clamp((s.t - t0) / (dur || 1), 0, 1); },
      metric(k, v, kind) { s.mv[k] = [v, kind]; },
      /* sound: one-shots are skipped while snapping or paused; ambients fade out when not called */
      sfx(name, o) { if (!s.snap && !paused) LB.audio.play(name, o); },
      cue(key, t0, name, o) {
        if (s.snap || paused || s.cues.has(key) || s.t < t0) return;
        s.cues.add(key);
        if (s.t - t0 < 0.6) LB.audio.play(name, o);
      },
      when(key, cond, name, o) {
        const was = s.edges.get(key);
        s.edges.set(key, !!cond);
        if (cond && was === false && !s.snap && !paused) LB.audio.play(name, o);
      },
      ambient(name, level = 1) { if (!s.snap && !paused && level > 0) LB.audio.ambient(name, level); },
      cues: new Set(), edges: new Map(), popOn: new Map(), popPlayed: new Set(),
      fs(size) { return size * LB.clamp(0.62 / s.sc, 1, 1.45); },
      get isTry() { return !!(lesson.steps[s.step] && lesson.steps[s.step].try); },
    };
    return s;
  }

  /* ---------- shell ---------- */
  function buildCourse() {
    buildDays();
    const list = $('course-list');
    list.innerHTML = '';
    const byId = Object.fromEntries(lessons.map((l) => [l.id, l]));
    let total = 0;
    MODULES().forEach((m) => {
      const ls = m.lessons.map((id) => byId[id]).filter(Boolean);
      if (!ls.length) return;
      total += ls.length;
      const wrap = h('div', { class: 'mod', 'data-group': m.group, 'data-mod': m.n });
      const done = ls.filter((l) => progress.done[l.id]).length;
      const btn = h('button', { type: 'button', class: 'mod-btn', 'aria-expanded': 'false' },
        h('span', { class: 'chev', html: ICON.chev }), h('span', { class: 'sq' }), h('span', { class: 'nm', text: `${m.n}. ${m.title}` }), h('span', { class: 'ct', text: `${done}/${ls.length}` }));
      btn.addEventListener('click', () => { wrap.classList.toggle('open'); btn.setAttribute('aria-expanded', String(wrap.classList.contains('open'))); });
      const ul = h('ul', { class: 'mod-lessons' });
      ls.forEach((l) => {
        ul.append(h('li', { class: progress.done[l.id] ? 'done' : '' },
          h('a', { href: `#${l.id}-1`, 'data-id': l.id }, h('span', { class: 'tick' }), h('span', { text: l.title }))));
      });
      wrap.append(btn, ul);
      list.append(wrap);
    });
    const doneAll = lessons.filter((l) => progress.done[l.id]).length;
    $('prog-n').textContent = `${doneAll} / ${total}`;
    $('prog-bar').style.width = total ? (100 * doneAll) / total + '%' : '0';
    $('lesson-count').textContent = `${total} lessons`;
    markCourse();
  }
  function markCourse() {
    document.querySelectorAll('.mod-lessons a').forEach((a) => {
      const on = L && a.dataset.id === L.id;
      a.setAttribute('aria-current', on ? 'page' : 'false');
      if (on) {
        const mod = a.closest('.mod');
        if (!mod.classList.contains('open')) { mod.classList.add('open'); mod.querySelector('.mod-btn').setAttribute('aria-expanded', 'true'); }
      }
    });
  }

  function ordered() {
    const order = [];
    MODULES().forEach((m) => m.lessons.forEach((id) => { const l = lessons.find((x) => x.id === id); if (l) order.push(l); }));
    lessons.forEach((l) => { if (!order.includes(l)) order.push(l); });
    return order;
  }

  function buildLessonUI() {
    const mod = MODULES().find((m) => m.lessons.includes(L.id)) || { n: '', title: '', group: 'matter', lessons: [L.id] };
    document.getElementById('app').setAttribute('data-group', mod.group);
    const inMod = mod.lessons.filter((id) => lessons.some((l) => l.id === id));
    const pos = inMod.indexOf(L.id) + 1;
    $('lesson-head').innerHTML = '';
    $('lesson-head').append(
      h('div', { class: 'crumbs', html: `<b>${mod.n}. ${mod.title}</b> / Lesson ${pos} of ${inMod.length}` }),
      h('div', { class: 'head-row' },
        h('h1', { text: L.title }),
        h('div', { class: 'meta' },
          h('span', { class: 'chip t', text: `${L.minutes || 5} min` }),
          h('span', { class: 'chip l', text: L.level || 'Beginner' }),
          h('span', { class: 'chip s', text: `${L.steps.length} steps` }))),
      h('p', { class: 'blurb', html: L.blurb || '' }));
    // metrics
    const mbox = $('metrics');
    mbox.innerHTML = '';
    for (const k in metricEls) delete metricEls[k];
    shownMetrics = {};
    (L.metrics || []).forEach((m) => {
      const v = h('span', { class: 'v', text: '—' });
      const el = h('div', { class: 'metric' }, h('span', { class: 'k', html: m.label }), v);
      metricEls[m.k] = { el, v };
      mbox.append(el);
    });
    // timeline
    const tl = $('tl');
    tl.innerHTML = '';
    L.steps.forEach((st, i) => {
      const b = h('button', { type: 'button', class: 'tl-step', 'aria-label': `Step ${i + 1}: ${st.label}` },
        h('span', { class: 'tl-dot', text: String(i + 1) }), h('span', { class: 'tl-name', text: st.label }));
      b.addEventListener('click', () => go(L, i));
      tl.append(b);
    });
    // learn list
    const ul = $('learn');
    ul.innerHTML = '';
    (L.learn || []).forEach((t) => ul.append(h('li', null, h('span', { html: t }))));
    // try box
    const tb = $('try');
    tb.innerHTML = '';
    tb.hidden = true;
    S.controlsBuilt = false;
    document.title = `${L.title} · Live Agents`;
    markCourse();
  }

  function renderStep() {
    const st = L.steps[idx];
    const card = $('step-card');
    card.innerHTML = '';
    const tagKey = st.tag || 'watch';
    card.append(h('div', { class: 'step-top' },
      h('span', { class: 'step-n', text: `STEP ${idx + 1} / ${L.steps.length}` }),
      h('span', { class: 'tag ' + tagKey, text: TAGS[tagKey] || tagKey })));
    card.append(h('h2', { html: st.title }));
    const tx = h('div', { class: 'step-text' });
    (st.text || []).forEach((p) => tx.append(h('p', { html: p })));
    card.append(tx);
    if (st.callout) {
      const k = st.callout.kind || 'key';
      card.append(h('div', { class: 'callout ' + k },
        h('span', { class: 'ic', html: ICON[k] || ICON.key }),
        h('span', { class: 'ct', text: st.callout.title || CALLOUT_TITLE[k] || '' }),
        h('span', { class: 'cx', html: st.callout.text })));
    }
    if (st.changes && st.changes.length) {
      card.append(h('div', { class: 'changes' }, h('h4', { text: 'What changes' }),
        h('ul', null, st.changes.map(([kind, text]) => h('li', { class: kind }, h('span', { html: text }))))));
    }
    const nav = navButtons();
    // Back and Next sit under the scene, at the end of the reading path
    const fn = $('flow-nav');
    fn.innerHTML = '';
    fn.append(nav.back, h('div', { class: 'keys', html: '<kbd>←</kbd> <kbd>→</kbd> step · <kbd>R</kbd> replay · <kbd>Space</kbd> pause' }), nav.next);
    const m = navButtons();
    const mnav = $('mnav');
    mnav.innerHTML = '';
    mnav.append(m.back, m.next);
    $('tl-pos').textContent = `Step ${idx + 1} of ${L.steps.length}`;
    document.querySelectorAll('.tl-step').forEach((b, i) => {
      b.classList.toggle('past', i < idx);
      b.classList.toggle('cur', i === idx);
      b.setAttribute('aria-current', i === idx ? 'step' : 'false');
    });
    const cur = document.querySelector('.tl-step.cur');
    if (cur && cur.scrollIntoView) {
      const tr = $('tl');
      tr.scrollLeft = Math.max(0, cur.offsetLeft - tr.clientWidth / 2 + cur.clientWidth / 2);
    }
    // learn ticks
    const on = new Set();
    for (let j = 0; j <= idx; j++) {
      const lv = L.steps[j].learn;
      if (lv != null) [].concat(lv).forEach((x) => on.add(x));
    }
    if (idx === L.steps.length - 1) (L.learn || []).forEach((_, i) => on.add(i));
    document.querySelectorAll('#learn li').forEach((li, i) => li.classList.toggle('on', on.has(i)));
    // try box
    const tb = $('try');
    if (st.try) {
      if (!S.controlsBuilt && L.scene.controls) {
        tb.append(h('span', { class: 'try-label', text: 'Your turn' }));
        L.scene.controls(tb, S);
        S.controlsBuilt = true;
      }
      tb.hidden = !S.controlsBuilt;
    } else tb.hidden = true;
    $('cv').setAttribute('aria-label', `${L.title}, step ${idx + 1}: ${st.title.replace(/<[^>]+>/g, '')}`);
  }

  function navButtons() {
    const order = ordered();
    const li = order.indexOf(L);
    const back = h('button', { type: 'button', class: 'btn back', html: `${ICON.back}<span>Back</span>` });
    const atStart = idx === 0 && li === 0;
    const pd = dayInfo(BOOK.day - 1), nd = dayInfo(BOOK.day + 1);
    if (atStart && pd) {
      back.innerHTML = `${ICON.back}<span>Day ${pd[0]}</span>`;
      back.title = `Day ${pd[0]}: ${pd[1]}`;
      back.addEventListener('click', () => { location.href = dayUrl(pd[0]); });
    } else {
      if (atStart) back.disabled = true;
      back.addEventListener('click', prev);
    }
    let label;
    if (idx < L.steps.length - 1) label = `Next: ${L.steps[idx + 1].label}`;
    else if (li < order.length - 1) label = `Next lesson: ${order[li + 1].title}`;
    else label = nd ? `Next: Day ${nd[0]} · ${nd[1]}` : 'All days complete';
    const next = h('button', { type: 'button', class: 'btn next', html: `<span>${label}</span>${ICON.next}` });
    const atEnd = idx === L.steps.length - 1 && li === order.length - 1;
    if (atEnd && nd) next.addEventListener('click', () => { location.href = dayUrl(nd[0]); });
    else {
      if (atEnd) next.disabled = true;
      next.addEventListener('click', nextStep);
    }
    return { back, next };
  }

  /* ---------- metrics ---------- */
  function computeMetrics() {
    const vals = {};
    for (let j = 0; j <= idx; j++) {
      const m = L.steps[j].metrics;
      if (m) for (const k in m) vals[k] = Array.isArray(m[k]) ? m[k] : [m[k], ''];
    }
    for (const k in S.mv) vals[k] = S.mv[k];
    return vals;
  }
  function updateMetrics() {
    const vals = computeMetrics();
    for (const k in metricEls) {
      const [v, kind] = vals[k] || ['—', ''];
      const key = v + '|' + (kind || '');
      if (shownMetrics[k] === key) continue;
      const first = shownMetrics[k] === undefined;
      const oldKind = first ? null : shownMetrics[k].split('|')[1];
      shownMetrics[k] = key;
      if (!first && (kind || '') !== oldKind && kind && performance.now() - navAt > 400) {
        LB.audio.play(kind === 'good' ? 'good' : kind === 'bad' ? 'bad' : 'warn', { gap: 0.35 });
      }
      const m = metricEls[k];
      m.v.innerHTML = v;
      m.el.className = 'metric' + (kind ? ' ' + kind : '');
      if (!first) { void m.el.offsetWidth; m.el.classList.add('flash'); }
    }
  }

  /* ---------- navigation ---------- */
  let navAt = 0;
  function go(lesson, i, opts = {}) {
    i = LB.clamp(i, 0, lesson.steps.length - 1);
    const newLesson = lesson !== L;
    let prevIdx = idx;
    if (L && !opts.silent) {
      const st = lesson.steps[i];
      const sound = newLesson ? 'whoosh' : st.try ? 'chime' : i < idx ? 'back' : 'tick';
      LB.audio.play(sound, { gap: 0.06 });
    }
    navAt = performance.now();
    if (newLesson) {
      L = lesson;
      S = makeS(L);
      buildLessonUI();
      if (L.scene.init) L.scene.init(S);
      prevIdx = i > 0 ? i - 1 : -1;
      if (i > 0) { S.step = i - 1; snapFrame(); }
    } else if (i !== idx + 1) {
      // a jump or a step back: start from the state just before step i, then play step i itself
      const from = Math.max(0, i - 1);
      S.step = from;
      if (L.scene.enter) L.scene.enter(S, from, idx);
      snapFrame();
      prevIdx = from === i ? -1 : from;
    }
    idx = i;
    S.step = i;
    S.t = 0;
    S.mv = {};
    S.cues.clear();
    S.popPlayed.clear();
    if (L.scene.enter) L.scene.enter(S, i, prevIdx);
    renderStep();
    if (i === L.steps.length - 1 && !progress.done[L.id]) {
      progress.done[L.id] = true;
      saveProgress();
      buildCourse();
      LB.audio.play('success', { delay: 0.15 });
    }
    const hash = `#${L.id}-${i + 1}`;
    if (location.hash !== hash && !opts.fromHash) {
      try { history.replaceState(null, '', hash); } catch (_) { location.hash = hash; }
    }
    updateMetrics();
    closeMenu();
  }
  function snapFrame() {
    S.snap = true;
    S.dt = 0;
    drawFrame();
    S.snap = false;
  }
  function nextStep() {
    if (idx < L.steps.length - 1) return go(L, idx + 1);
    const order = ordered(), li = order.indexOf(L);
    if (li < order.length - 1) go(order[li + 1], 0);
  }
  function prev() {
    if (idx > 0) return go(L, idx - 1);
    const order = ordered(), li = order.indexOf(L);
    if (li > 0) go(order[li - 1], order[li - 1].steps.length - 1);
  }
  function replay() {
    if (idx > 0) {
      const keep = idx;
      S.step = idx - 1;
      if (L.scene.enter) L.scene.enter(S, idx - 1, idx);
      snapFrame();
      idx = keep;
    }
    S.step = idx;
    S.t = 0;
    S.mv = {};
    S.cues.clear();
    S.popPlayed.clear();
    if (L.scene.enter) L.scene.enter(S, idx, idx - 1);
    LB.audio.play('back', { gap: 0.06 });
    setPaused(false);
  }
  function setPaused(p) {
    if (p !== paused && S) LB.audio.play('click');
    paused = p;
    $('pause').innerHTML = p ? `${ICON.play}<span>Play</span>` : `${ICON.pause}<span>Pause</span>`;
    $('pause').setAttribute('aria-pressed', String(p));
  }
  function route() {
    const m = (location.hash || '').match(/^#([a-z0-9-]+?)-(\d+)$/i);
    const order = ordered();
    if (!order.length) return;
    let lesson = order[0], i = 0;
    if (m) {
      const l = lessons.find((x) => x.id === m[1]);
      if (l) { lesson = l; i = parseInt(m[2], 10) - 1; }
    }
    if (lesson === L && i === idx) return;
    go(lesson, i, { fromHash: true, silent: !L });
  }
  function openMenu() { $('app').classList.add('menu-open'); }
  function closeMenu() { $('app').classList.remove('menu-open'); }

  /* ---------- drawing ---------- */
  function fit() {
    const st = $('stage');
    const w = st.clientWidth, hh = st.clientHeight;
    const d = Math.min(2, window.devicePixelRatio || 1);
    if (w === cw && hh === ch && d === dpr) return;
    cw = w; ch = hh; dpr = d;
    const cv = $('cv');
    cv.width = Math.max(1, Math.round(w * d));
    cv.height = Math.max(1, Math.round(hh * d));
  }
  function background() {
    const key = `${cw}x${ch}x${dpr}x${LB.isDark()}`;
    if (bg && bgKey === key) return bg;
    bgKey = key;
    bg = document.createElement('canvas');
    bg.width = Math.max(1, Math.round(cw * dpr));
    bg.height = Math.max(1, Math.round(ch * dpr));
    const g = bg.getContext('2d');
    g.scale(dpr, dpr);
    g.fillStyle = LB.color('stage');
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = LB.color('dot');
    for (let y = 12; y < ch; y += 22) for (let x = 12; x < cw; x += 22) g.fillRect(x, y, 2, 2);
    return bg;
  }
  function drawFrame() {
    if (!L || !ctx) return;
    fit();
    if (!cw || !ch) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(background(), 0, 0);
    const sc = Math.min(cw / W, ch / H);
    const ox = (cw - W * sc) / 2, oy = (ch - H * sc) / 2;
    S.sc = sc; S.ox = ox; S.oy = oy;
    ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy);
    try {
      L.scene.draw(ctx, S);
    } catch (e) {
      if (!S.err) { S.err = true; console.error('[lesson]', L.id, e); }
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0;
    lastNow = now;
    if (LB.audio) LB.audio.frame(dt);
    if (!S || document.hidden) return;
    S.dt = paused ? 0 : dt;
    if (!paused) { S.t += dt; S.time += dt; }
    drawFrame();
    updateMetrics();
  }

  /* ---------- input ---------- */
  function worldPoint(e) {
    const r = $('cv').getBoundingClientRect();
    return [(e.clientX - r.left - S.ox) / S.sc, (e.clientY - r.top - S.oy) / S.sc];
  }
  function bindPointer() {
    const cv = $('cv');
    let down = false;
    cv.addEventListener('pointerdown', (e) => {
      if (!S || !L.scene.pointer) return;
      const [x, y] = worldPoint(e);
      if (L.scene.pointer('down', x, y, S) === false) return;
      down = true;
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    });
    cv.addEventListener('pointermove', (e) => {
      if (!S || !L.scene.pointer) return;
      const [x, y] = worldPoint(e);
      const r = L.scene.pointer(down ? 'drag' : 'hover', x, y, S);
      cv.style.cursor = r === 'grab' ? 'grab' : r === 'pointer' ? 'pointer' : down ? 'grabbing' : 'default';
    });
    const up = (e) => {
      if (!down) return;
      down = false;
      const [x, y] = worldPoint(e);
      if (L.scene.pointer) L.scene.pointer('up', x, y, S);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
  }
  function bindKeys() {
    document.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); nextStep(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
      else if (e.key === 'r' || e.key === 'R') replay();
      else if (e.key === ' ' && !(t && t.tagName === 'BUTTON')) { e.preventDefault(); setPaused(!paused); }
      else if (e.key === 'Escape') closeMenu();
    });
  }
  function bindSound() {
    const b = $('sound-btn');
    const show = () => {
      const m = LB.audio.isMuted();
      b.innerHTML = m ? ICON.soundOff : ICON.soundOn;
      b.setAttribute('aria-label', m ? 'Sound is off. Turn sound on' : 'Sound is on. Turn sound off');
      b.setAttribute('aria-pressed', String(!m));
      b.title = m ? 'Sound off' : 'Sound on';
    };
    show();
    b.addEventListener('click', () => {
      LB.audio.setMuted(!LB.audio.isMuted());
      show();
      LB.audio.play('click');
    });
    const tb = $('try');
    tb.addEventListener('click', (e) => { if (e.target.closest('button')) LB.audio.play('click', { gap: 0.05 }); });
    tb.addEventListener('input', (e) => { if (e.target.type === 'range') LB.audio.play('slide', { gap: 0.05 }); });
    $('replay').addEventListener('pointerdown', LB.audio.unlock);
  }
  function bindTheme() {
    const b = $('theme-btn');
    const label = () => {
      const t = document.documentElement.getAttribute('data-theme');
      b.textContent = t === 'dark' ? 'Dark' : t === 'light' ? 'Light' : 'Auto';
      b.setAttribute('aria-label', 'Colour theme: ' + b.textContent);
    };
    try {
      const saved = localStorage.getItem('lb-theme');
      if (saved === 'light' || saved === 'dark') document.documentElement.setAttribute('data-theme', saved);
    } catch (_) {}
    label();
    b.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme');
      const next = cur === null ? (LB.isDark() ? 'light' : 'dark') : cur === 'light' ? 'dark' : null;
      if (next) document.documentElement.setAttribute('data-theme', next);
      else document.documentElement.removeAttribute('data-theme');
      try { next ? localStorage.setItem('lb-theme', next) : localStorage.removeItem('lb-theme'); } catch (_) {}
      label();
    });
    LB.onTheme(() => { bgKey = ''; shownMetrics = {}; });
  }

  function start() {
    loadProgress();
    ctx = $('cv').getContext('2d');
    $('menu-btn').innerHTML = ICON.menu;
    $('menu-btn').addEventListener('click', openMenu);
    $('scrim').addEventListener('click', closeMenu);
    $('replay').innerHTML = `${ICON.replay}<span>Replay</span>`;
    $('replay').addEventListener('click', replay);
    $('pause').addEventListener('click', () => setPaused(!paused));
    setPaused(false);
    bindTheme();
    bindSound();
    bindKeys();
    bindPointer();
    buildCourse();
    window.addEventListener('hashchange', route);
    new ResizeObserver(() => { fit(); drawFrame(); }).observe($('stage'));
    route();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => drawFrame());
    requestAnimationFrame(frame);
    LB.player = { go: (id, i) => go(lessons.find((l) => l.id === id), i), lessons, get S() { return S; }, get L() { return L; }, get idx() { return idx; } };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else setTimeout(start, 0);
})();
