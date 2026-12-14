/* Day 1.4 — Tool calling. Three lanes (user, model, your code); messages appear down the page as the call
   moves between them. The model only writes a request; your code runs the tool. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const Q = {
    weather: { label: 'Weather', q: ['Weather in Pune', 'right now?'], tool: 'get_weather', args: ['{"city": "Pune"}'], result: ['{"temp": 29,', ' "sky": "clear"}'], ans: ['29 °C and clear', 'in Pune.'] },
    math: { label: '23 × 47', q: ['What is 23 × 47?'], tool: 'calculator', args: ['{"expr": "23 * 47"}'], result: ['1081'], ans: ['23 × 47 = 1081.'] },
    order: { label: 'Order', q: ['Where is my', 'order 8841?'], tool: 'get_order', args: ['{"id": 8841}'], result: ['{"status":', ' "shipped"}'], ans: ['Order 8841 has', 'shipped.'] },
    joke: { label: 'Joke', q: ['Tell me a joke.'], tool: null, ans: ['Why did the agent', 'never finish? No', 'stop condition.'] },
  };
  const TOOLS = ['get_weather', 'calculator', 'get_order'];
  const COL = { user: 30, model: 350, code: 670 }, CW = 300;
  // rows shown per step: [has tools, rows visible]; the try step plays all rows on a clock
  const PLAN = [[false, 2], [true, 1], [true, 2], [true, 3], [true, 4], null, [true, 4]];

  function init(S) { Object.assign(S.vars, { q: 'weather', t0: 0 }); }
  const reset = (S) => { S.vars.t0 = S.time; };

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n), step = S.step;
    const q = Q[S.isTry ? v.q : 'weather'];
    const hasTools = S.isTry ? true : PLAN[step][0];
    const t = S.isTry ? S.time - v.t0 : S.t;
    const uses = hasTools && q.tool;
    // rows: question, (tool call, result,) answer
    const rows = [{ col: 'user', title: 'USER', lines: q.q, fill: 's-blue' }];
    if (uses) {
      rows.push({ col: 'model', title: 'TOOL CALL: ' + q.tool, lines: q.args, fill: 's-lilac' });
      rows.push({ col: 'code', title: 'TOOL RESULT', lines: q.result, fill: 's-green' });
      rows.push({ col: 'model', title: 'ANSWER', lines: q.ans, fill: 's-lilac' });
    } else if (hasTools) rows.push({ col: 'model', title: 'ANSWER', lines: q.ans, fill: 's-lilac' });
    else rows.push({ col: 'model', title: 'ANSWER', lines: ['I can\'t know that.', 'I have no live data.'], fill: 's-rose' });
    const visible = S.isTry ? Math.min(rows.length, 1 + Math.floor(t / 1.3)) : Math.min(rows.length, step === 0 ? 1 + (t > 1.2 ? 1 : 0) : PLAN[step][1]);

    // lane headers
    [['user', 'USER'], ['model', 'MODEL'], ['code', 'YOUR CODE']].forEach(([k, name]) => {
      SC.card(ctx, COL[k], 30, CW, 52, { fill: LB.color('s-grey'), r: 12, lift: 3 });
      A.text(ctx, name, COL[k] + CW / 2, 57, { size: F(22), weight: 700, align: 'center' });
      ctx.save();
      ctx.setLineDash([6, 10]); ctx.strokeStyle = LB.color('rule'); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(COL[k] + CW / 2, 90); ctx.lineTo(COL[k] + CW / 2, 690); ctx.stroke();
      ctx.restore();
    });
    // the tools your code offers
    if (hasTools) {
      const lit = uses && visible >= 2 ? q.tool : null;
      TOOLS.forEach((name, i) => {
        const a = S.pop('tool' + i, step !== 1 || S.t > 0.3 + i * 0.3);
        A.chip(ctx, COL.code + 20, 122 + i * 44, name + '()', { size: F(17), alpha: a, fill: LB.color(name === lit ? 's-amber' : 'panel') });
      });
      const told = S.pop('told', step !== 1 || S.t > 1.4);
      SC.arrow(ctx, [[COL.code - 6, 122], [COL.model + CW + 8, 122]], { lw: 3, head: 10, color: LB.color('accent'), progress: told });
      SC.pill(ctx, COL.model + CW / 2, 122, 'knows 3 tools exist', { kind: 'accent', size: F(18), alpha: told });
    }
    // message rows
    const ROW_Y = 260, ROW_H = 112;
    rows.forEach((r, i) => {
      const a = S.pop('row' + i, i < visible);
      const y = ROW_Y + i * ROW_H;
      A.note(ctx, COL[r.col] + 10, y, CW - 20, 96, r.title, r.lines, { size: F(18), fill: LB.color(r.fill), alpha: a });
      A.badge(ctx, COL[r.col] + 14, y + 4, i + 1, { alpha: a });
      if (i > 0 && a > 0.01) {
        // from the side of the previous card, down the gap between the lanes, into the side of this card
        const prev = rows[i - 1], x0 = COL[prev.col] + CW / 2, x1 = COL[r.col] + CW / 2, dir = Math.sign(x1 - x0);
        const e0 = x0 + dir * (CW / 2 - 10), e1 = x1 - dir * (CW / 2 - 10), xm = (e0 + e1) / 2;
        SC.arrow(ctx, [[e0, y - ROW_H + 48], [xm, y - ROW_H + 48], [xm, y + 48], [e1 - dir * 4, y + 48]], { lw: 3, head: 10, progress: a, color: LB.color('ink-2') });
      }
    });
    // the user sees only the final answer
    const done = visible >= rows.length;
    const last = rows[rows.length - 1];
    if (done && last.title === 'ANSWER') {
      const y = ROW_Y + (rows.length - 1) * ROW_H + 48;
      SC.arrow(ctx, [[COL.model + 4, y], [COL.user + CW / 2 + 60, y]], { lw: 3, head: 10, progress: S.pop('back', true), color: LB.color('ink-2') });
    }
    SC.pill(ctx, COL.user + CW / 2, 610, 'the model only asks', { kind: 'warn', size: F(18), alpha: S.pop('asks', step === 2 && S.t > 0.8) });
    SC.pill(ctx, COL.code + CW / 2, 640, 'your code runs it', { kind: 'good', size: F(18), icon: 'check', alpha: S.pop('runs', step === 3 && S.t > 0.6) });
    SC.pill(ctx, COL.code + CW / 2, 420, 'no tool needed', { kind: 'info', size: F(18), alpha: S.pop('none', S.isTry && !q.tool && done) });
    S.when('call', uses && visible >= 2, 'click');
    S.when('res', uses && visible >= 3, 'beep');
    S.when('ans', done && hasTools, 'ding');
    S.when('stuck', done && !hasTools, 'bad');

    S.metric('tools', hasTools ? '3' : '0', hasTools ? 'good' : 'bad');
    S.metric('call', !hasTools ? 'None' : uses ? (visible >= 2 ? q.tool : '…') : 'None needed', '');
    S.metric('runs', uses && visible >= 3 ? 'Your code' : '—', uses && visible >= 3 ? 'good' : '');
    S.metric('answer', !done ? '…' : hasTools ? 'Grounded' : 'Cannot answer', !done ? '' : hasTools ? 'good' : 'bad');
  }

  function controls(box, S) {
    const v = S.vars;
    reset(S);
    LB.seg(box, { label: 'Ask', options: Object.keys(Q).map((k) => [k, Q[k].label]), value: v.q, onchange: (x) => { v.q = x; reset(S); } });
    LB.btn(box, 'Run again', () => reset(S), 'primary');
  }

  LB.lesson({
    id: 'tools', module: 2, title: 'Tool calling',
    blurb: 'A model can only write text. This is how that text turns into real actions.',
    minutes: 5, level: 'Beginner',
    learn: ['A model alone cannot look anything up or do anything', 'You describe tools; the model chooses one and writes the arguments', 'Your code runs the tool, never the model', 'The result goes back to the model, which writes the answer'],
    metrics: [{ k: 'tools', label: 'Tools offered' }, { k: 'call', label: 'Tool requested' }, { k: 'runs', label: 'Who runs it' }, { k: 'answer', label: 'Answer' }],
    steps: [
      { label: 'Stuck', tag: 'problem', title: 'A model alone cannot check the weather', text: ['It knows only its training data and what is in the context.', 'Anything live is out of reach.'], learn: 0 },
      { label: 'Describe', tag: 'fix', title: 'Tell it which tools exist', text: ['With each call you send a list of tools: a name, what it does, and the inputs it takes.', 'That input list is a schema, as in the last lesson.'], learn: 1 },
      { label: 'Request', tag: 'key', title: 'The model writes a tool call', text: ['Instead of an answer, it returns structured output: which tool, with which arguments.'],
        callout: { kind: 'key', text: 'A tool call is only a request. Nothing has happened yet.' }, learn: 1 },
      { label: 'Run', tag: 'watch', title: 'Your code runs the tool', text: ['Your code reads the request, calls the real function or API, and gets a result.', 'You decide whether to allow it at all.'],
        callout: { kind: 'warn', text: 'This is where permissions and safety checks live.' }, learn: 2 },
      { label: 'Answer', tag: 'watch', title: 'The result goes back to the model', text: ['You call the model again with the result added to the context.', 'Now it can answer from real data.'], learn: 3 },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Ask different things and watch which tool is requested.', 'One of them needs no tool at all.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'Tool calling', text: ['<b>Describe:</b> name, purpose, input schema.', '<b>Request:</b> the model picks a tool and fills the arguments.', '<b>Run:</b> your code executes it and may refuse.', '<b>Return:</b> the result goes into the context for the next call.'] },
    ],
    scene: { init, enter: reset, draw, controls },
  });
})();
