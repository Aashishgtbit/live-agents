/* Day 1.5 — The agent loop. A ring of four stations (model decides, tool call, your code runs it, result into
   the context) with a marker going round; each lap adds a row to the log. The loop ends when the model answers
   without a tool call, or when the step limit stops it.
   Context model for the cost chip: call k (0-based) sends 500 + 400k input tokens. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const LAP = 2.2, CX = 315, CY = 385, R = 185;
  const NODES = [['Model decides', 's-lilac'], ['Tool call', 's-blue'], ['Your code runs it', 's-green'], ['Result joins context', 's-amber']];
  // what the task needs, by how the booking tool behaves
  const SCRIPT = {
    ok: [['search_flights', 1], ['check_calendar', 1], ['book_flight', 1]],
    flaky: [['search_flights', 1], ['check_calendar', 1], ['book_flight', 0], ['book_flight', 0], ['book_flight', 1]],
    down: [['search_flights', 1], ['check_calendar', 1]],
  };
  // per step: tool behaviour, step limit, clock offset (99 = show the finished run)
  const PLAN = [['ok', 10, -1], ['ok', 10, 0], ['ok', 10, 99], ['down', 999, 0], ['down', 6, 0], null, ['ok', 10, 99]];
  const lapAt = (mode, k) => SCRIPT[mode][k] || (mode === 'down' ? ['book_flight', 0] : null);

  function init(S) { Object.assign(S.vars, { mode: 'flaky', max: 6, t0: 0 }); }
  const reset = (S) => { S.vars.t0 = S.time; };

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const [mode, max, off] = S.isTry ? [v.mode, v.max, 0] : PLAN[S.step];
    const idle = off < 0;
    const t = idle ? 0 : (S.isTry ? S.time - v.t0 : S.t) + off * LAP;
    const need = mode === 'down' ? Infinity : SCRIPT[mode].length;   // laps before the model can answer
    const laps = Math.min(need, max);                               // laps that actually run
    const k = Math.min(laps, Math.floor(t / LAP));                  // laps finished
    const running = !idle && k < laps;
    const ended = !idle && !running && t >= laps * LAP + 0.5;
    const outcome = need <= max ? 'done' : 'limit';
    const calls = idle ? 0 : k + (running || outcome === 'done' ? 1 : 0);
    let billed = 0;
    for (let i = 0; i < calls; i++) billed += 500 + 400 * i;

    A.text(ctx, 'GOAL', 40, 42, { size: F(18), weight: 700, color: LB.color('ink-3') });
    A.text(ctx, 'Book the cheapest Friday flight to Delhi that fits my calendar', 40, 78, { size: F(24), maxW: 920 });

    // the ring and its four stations
    ctx.save();
    ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2);
    ctx.lineWidth = 5; ctx.strokeStyle = LB.color('rule'); ctx.setLineDash([4, 12]); ctx.stroke();
    ctx.restore();
    const frac = running ? (t / LAP) % 1 : 0, at = Math.floor(frac * 4);
    NODES.forEach(([name, fill], i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 2, x = CX + Math.cos(a) * R, y = CY + Math.sin(a) * R;
      const on = running && at === i;
      const w = 210, h = 62;
      SC.card(ctx, x - w / 2, y - h / 2, w, h, { fill: LB.color(fill), r: 16, lift: on ? 9 : 4, lw: on ? 4 : 2.5 });
      A.text(ctx, name, x, y, { size: F(19), weight: 700, align: 'center', maxW: w - 20 });
      A.badge(ctx, x - w / 2 + 4, y - h / 2 + 4, i + 1);
    });
    if (running) {
      const a = -Math.PI / 2 + frac * Math.PI * 2;
      ctx.beginPath(); ctx.arc(CX + Math.cos(a) * R, CY + Math.sin(a) * R, 13, 0, Math.PI * 2);
      ctx.fillStyle = LB.color('accent'); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = LB.color('ink'); ctx.stroke();
      S.sfx('tick', { gap: LAP / 4, vol: 0.4 });
    }
    A.text(ctx, idle ? 'ready' : running ? 'step ' + (k + 1) : outcome === 'done' ? 'done' : 'stopped', CX, CY, { size: F(30), weight: 700, align: 'center', color: LB.color(idle || running ? 'ink' : outcome === 'done' ? 'good' : 'bad') });

    // the log
    A.text(ctx, 'LOG: ONE ROW PER LAP', 620, 140, { size: F(18), weight: 700, color: LB.color('ink-3'), maxW: 350 });
    const first = Math.max(0, k - 7);
    for (let i = first; i < k; i++) {
      const [tool, ok] = lapAt(mode, i), y = 182 + (i - first) * 50;
      SC.card(ctx, 620, y - 20, 350, 42, { fill: LB.color(ok ? 's-green' : 's-rose'), r: 10, lift: 3, lw: 2 });
      A.text(ctx, `${i + 1}  ${tool}`, 634, y + 1, { size: F(18), maxW: 240 });
      A.text(ctx, ok ? 'ok' : 'failed', 956, y + 1, { size: F(17), align: 'right', color: LB.color(ok ? 'good' : 'bad'), weight: 700 });
    }
    const yEnd = 182 + Math.min(k, 8) * 50 + 14;
    SC.pill(ctx, 795, Math.min(650, yEnd), 'no tool call: final answer', { kind: 'good', size: F(18), icon: 'check', alpha: S.pop('done', ended && outcome === 'done') });
    SC.pill(ctx, 795, Math.min(650, yEnd), `step limit of ${max} reached`, { kind: 'bad', size: F(18), icon: 'warn', alpha: S.pop('limit', ended && outcome === 'limit') });
    SC.pill(ctx, 795, 110, 'nothing stops it', { kind: 'bad', size: F(18), icon: 'warn', alpha: S.pop('runaway', max > 100 && k >= 5) });
    S.when('fin', ended && outcome === 'done', 'ding');
    S.when('lim', ended && outcome === 'limit', 'bad');
    const lastLap = k > 0 ? lapAt(mode, k - 1) : null;
    S.when('lapped', lastLap && t - k * LAP < 0.3, lastLap && lastLap[1] ? 'click' : 'warn');

    S.metric('step', idle ? '0' : String(Math.min(k + 1, Math.max(1, calls))));
    S.metric('tool', lastLap ? lastLap[0] : '—', lastLap && !lastLap[1] ? 'bad' : '');
    S.metric('ctx', A.num(billed) + ' tok', billed > 12000 ? 'bad' : billed > 5000 ? 'warn' : '');
    S.metric('status', idle ? 'Ready' : running ? 'Running' : outcome === 'done' ? 'Finished' : 'Stopped by limit', idle || running ? '' : outcome === 'done' ? 'good' : 'bad');
  }

  function controls(box, S) {
    const v = S.vars;
    reset(S);
    LB.seg(box, { label: 'Booking tool', options: [['ok', 'Works'], ['flaky', 'Fails twice'], ['down', 'Always fails']], value: v.mode, onchange: (x) => { v.mode = x; reset(S); } });
    LB.slider(box, { id: 'lp-max', label: 'Step limit', min: 1, max: 12, step: 1, value: v.max, oninput: (x) => { v.max = x; reset(S); } });
    LB.btn(box, 'Run again', () => reset(S), 'primary');
  }

  LB.lesson({
    id: 'loop', module: 2, title: 'The agent loop',
    blurb: 'An agent is tool calling in a loop. Here is the whole machine, and the two ways it stops.',
    minutes: 5, level: 'Beginner',
    learn: ['An agent is a model calling tools in a loop', 'The loop ends when the model answers without a tool call', 'A step limit stops a loop that will never finish', 'Each lap resends a longer context, so laps get dearer'],
    metrics: [{ k: 'step', label: 'Step' }, { k: 'tool', label: 'Last tool' }, { k: 'ctx', label: 'Input billed' }, { k: 'status', label: 'Status' }],
    steps: [
      { label: 'Goal', tag: 'setup', title: 'A goal that needs several actions', text: ['One tool call cannot do this. It needs a search, a calendar check and a booking, in an order nobody wrote down.'] },
      { label: 'Loop', tag: 'watch', title: 'Decide, call, run, read. Repeat.', text: ['The model picks a tool. Your code runs it. The result joins the context. The model decides again.', 'The model chooses each next step itself.'],
        callout: { kind: 'key', text: 'That is all an agent is: a model using tools in a loop.' }, learn: 0 },
      { label: 'Stop', tag: 'key', title: 'It stops when no tool is requested', text: ['When the model has what it needs, it replies with plain text instead of a tool call.', 'Your loop sees that and exits.'], learn: 1 },
      { label: 'Runaway', tag: 'problem', title: 'A failing tool, and no limit', text: ['The booking tool is down. The model keeps trying.', 'Every lap costs money, and nothing ends it.'], learn: 3 },
      { label: 'Limit', tag: 'fix', title: 'Add a step limit', text: ['Count the laps and stop at a maximum.', 'Then report what happened instead of spinning.'],
        callout: { kind: 'warn', text: 'Every production agent has a step limit and a cost limit.' }, learn: 2 },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Break the booking tool and find the smallest step limit that still finishes the job.', 'Then set it to "Always fails".'], try: true },
      { label: 'Recap', tag: 'recap', title: 'The agent loop', text: ['<b>Loop:</b> model decides, code runs the tool, result goes back.', '<b>Normal stop:</b> a reply with no tool call.', '<b>Safety stop:</b> step and cost limits.', '<b>Cost:</b> every lap resends the growing context.'],
        callout: { kind: 'formula', text: 'while steps &lt; limit: reply = model(messages); if no tool call: stop; messages += run(tool)' } },
    ],
    scene: { init, enter: reset, draw, controls },
  });
})();
