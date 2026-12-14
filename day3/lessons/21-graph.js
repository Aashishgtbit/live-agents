/* Day 3.4 — LangGraph: nodes, edges, state. Two parts, top to bottom: the graph (the active node is ringed,
   the edge just taken is coloured) and the state every node reads and updates. One step shows the code instead. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const NODES = {
    START: { x: 50, y: 82, w: 130, h: 48, fill: 's-grey', label: 'START' },
    agent: { x: 300, y: 76, w: 180, h: 60, fill: 's-lilac', label: 'agent', sub: 'calls the model' },
    tools: { x: 540, y: 186, w: 180, h: 60, fill: 's-green', label: 'tools', sub: 'runs the tool' },
    END: { x: 820, y: 82, w: 130, h: 48, fill: 's-grey', label: 'END' },
  };
  const EDGES = [
    { from: 'START', to: 'agent', pts: [[180, 106], [296, 106]] },
    { from: 'agent', to: 'tools', pts: [[370, 136], [370, 216], [536, 216]], label: 'tool call', lx: 356, ly: 190, align: 'right', cond: true },
    { from: 'tools', to: 'agent', pts: [[630, 186], [630, 160], [440, 160], [440, 140]], label: 'result', lx: 644, ly: 160, align: 'left' },
    { from: 'agent', to: 'END', pts: [[480, 106], [816, 106]], label: 'no tool call', lx: 650, ly: 86, align: 'center', cond: true },
  ];
  const call = (c) => ['assistant', `tool call: get_weather("${c}")`, 's-lilac'];
  const RUNS = {
    weather: { label: 'Weather', seq: [['START', ['user', 'Weather in Pune?', 's-blue']], ['agent', call('Pune')], ['tools', ['tool', '31°C, sunny', 's-green']], ['agent', ['assistant', 'It is 31°C and sunny in Pune.', 's-lilac']], ['END']] },
    joke: { label: 'Joke', seq: [['START', ['user', 'Tell me a joke', 's-blue']], ['agent', ['assistant', 'Why do agents like graphs? They always know the next step.', 's-lilac']], ['END']] },
    two: { label: 'Two cities', seq: [['START', ['user', 'Is Pune hotter than Delhi?', 's-blue']], ['agent', call('Pune')], ['tools', ['tool', '31°C', 's-green']], ['agent', call('Delhi')], ['tools', ['tool', '24°C', 's-green']], ['agent', ['assistant', 'Yes. Pune is 31°C and Delhi is 24°C.', 's-lilac']], ['END']] },
  };
  const CODE = ['g = StateGraph(State)', 'g.add_node("agent", call_model)', 'g.add_node("tools", run_tools)', 'g.add_edge(START, "agent")', 'g.add_edge("tools", "agent")', 'g.add_conditional_edges("agent", route)  # "tools" or END', 'app = g.compile()'];
  const PLAN = [{ show: 'nodes' }, { show: 'edges' }, { run: 'weather' }, { run: 'joke' }, { run: 'weather', still: true, code: true }, null, { run: 'two', still: true }];

  function init(S) { Object.assign(S.vars, { q: 'two', t0: 0 }); }
  const reset = (S) => { S.vars.t0 = S.time; };

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const p = S.isTry ? { run: v.q } : PLAN[S.step];
    const run = p.run ? RUNS[p.run] : null, seq = run ? run.seq : [];
    const t = p.still ? 99 : S.isTry ? S.time - v.t0 : S.t;
    const cur = run ? LB.clamp(Math.floor((t - 0.5) / 0.95), -1, seq.length - 1) : -1;
    const active = cur >= 0 ? seq[cur][0] : null, prev = cur > 0 ? seq[cur - 1][0] : null;
    const done = run && cur === seq.length - 1;
    const acc = LB.color('accent');

    A.head(ctx, 1, 'THE GRAPH: NODES ARE FUNCTIONS, EDGES SAY WHAT RUNS NEXT', 40, 40, F(19));
    const ea = S.pop('edges', p.show !== 'nodes');
    EDGES.forEach((e) => {
      if (ea <= 0.01) return;
      const hot = !p.still && prev === e.from && active === e.to;
      ctx.save();
      ctx.globalAlpha *= ea;
      SC.arrow(ctx, e.pts, { lw: hot ? 5 : 3.5, head: 11, color: hot ? acc : LB.color('ink-3'), flow: hot ? S.time : undefined });
      if (e.label) A.text(ctx, e.label, e.lx, e.ly, { size: F(16), weight: 700, align: e.align, color: hot ? acc : LB.color('ink-3') });
      ctx.restore();
    });
    Object.keys(NODES).forEach((k) => {
      const n = NODES[k], on = !p.still && active === k;
      SC.card(ctx, n.x, n.y, n.w, n.h, { fill: LB.color(n.fill), r: 12, lift: 4 });
      A.text(ctx, n.label, n.x + n.w / 2, n.y + (n.sub ? n.h * 0.36 : n.h / 2), { size: F(20), weight: 700, align: 'center' });
      if (n.sub) A.text(ctx, n.sub, n.x + n.w / 2, n.y + n.h * 0.72, { size: F(14), align: 'center', color: LB.color('ink-2') });
      if (on) { ctx.save(); LB.rrect(ctx, n.x - 5, n.y - 5, n.w + 10, n.h + 10, 15); ctx.lineWidth = 4; ctx.strokeStyle = acc; ctx.stroke(); ctx.restore(); }
    });

    if (p.code) {
      A.head(ctx, 2, 'THE SAME GRAPH IN LANGGRAPH', 40, 290, F(19));
      A.note(ctx, 40, 310, 920, 290, null, CODE, { size: F(20), fill: LB.color('s-grey') });
      SC.pill(ctx, 500, 640, 'route is your function: it returns the name of the next node', { kind: 'plain', size: F(17) });
    } else if (run) {
      A.head(ctx, 2, 'STATE: ONE SHARED OBJECT, EVERY NODE READS IT AND ADDS TO IT', 40, 290, F(19));
      let row = 0;
      seq.forEach((s, i) => {
        if (!s[1]) return;
        A.row(ctx, 40, 310 + row * 46, 920, 38, s[1][0], s[1][1], { size: F(18), labW: 120, fill: LB.color(s[1][2]), alpha: S.pop(p.run + 'm' + i, i <= cur) });
        row++;
      });
      const usedTools = seq.some((s) => s[0] === 'tools');
      SC.pill(ctx, 500, 650, usedTools ? 'the run looped through tools, then reached END' : 'no tool call, so the edge went straight to END',
        { kind: 'good', size: F(18), icon: 'check', alpha: S.pop('v' + p.run, done && !p.still) });
      S.when('end', done && !p.still, 'ding');
    } else {
      A.head(ctx, 2, 'STATE', 40, 290, F(19));
      A.ghost(ctx, 40, 310, 920, 60, p.show === 'nodes' ? 'two nodes so far: nothing connects them yet' : 'nothing has run yet', F(19), 1);
    }

    const msgs = seq.filter((s, i) => s[1] && i <= cur).length, laps = seq.filter((s, i) => s[0] === 'tools' && i <= cur).length;
    S.metric('node', p.still || !run ? '—' : active || 'waiting', active === 'END' ? 'good' : '');
    S.metric('msgs', run ? String(msgs) : '0');
    S.metric('laps', run ? String(laps) : '0');
    S.metric('status', !run ? 'Not run' : done ? 'Finished' : 'Running', done ? 'good' : '');
  }

  function controls(box, S) {
    const v = S.vars;
    reset(S);
    LB.seg(box, { label: 'Ask', options: Object.keys(RUNS).map((k) => [k, RUNS[k].label]), value: v.q, onchange: (x) => { v.q = x; reset(S); } });
    LB.btn(box, 'Run again', () => reset(S), 'primary');
  }

  LB.lesson({
    id: 'graph', module: 2, title: 'LangGraph: nodes, edges, state',
    blurb: 'The agent loop drawn as a graph you can read, test and change.',
    minutes: 5, level: 'Intermediate',
    learn: ['A node is a function that does one job', 'An edge says which node runs next', 'State is shared: each node reads it and adds to it', 'A conditional edge picks the next node at run time'],
    metrics: [{ k: 'node', label: 'Active node' }, { k: 'msgs', label: 'Messages in state' }, { k: 'laps', label: 'Tool laps' }, { k: 'status', label: 'Run' }],
    steps: [
      { label: 'Nodes', tag: 'watch', title: 'Nodes are functions', text: ['<b>agent</b> calls the model. <b>tools</b> runs whatever tool the model asked for.', 'START and END mark where a run begins and stops.'], learn: 0 },
      { label: 'Edges', tag: 'watch', title: 'Edges say what runs next', text: ['An edge from A to B means: when A finishes, run B.', 'This is the Day 1 agent loop, drawn out.'], learn: 1 },
      { label: 'State', tag: 'key', title: 'State is the shared memory', text: ['Each node receives the state and returns an update. Here the state is the list of messages.'],
        callout: { kind: 'key', text: 'Nodes never call each other. They only read and update the state.' }, learn: 2 },
      { label: 'Branch', tag: 'watch', title: 'A conditional edge chooses', text: ['After <b>agent</b>, a small function looks at the last message.', 'Tool call: go to <b>tools</b>. No tool call: go to END.'], learn: 3 },
      { label: 'Code', tag: 'watch', title: 'The same graph in code', text: ['Add the nodes, add the edges, compile. The compiled graph is what you run.'],
        callout: { kind: 'life', text: 'A graph makes the flow visible: you can test one node, or add a step, without touching the rest.' } },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Run each question and count the tool laps.', 'Find the one that never visits <b>tools</b>.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'Nodes, edges, state', text: ['<b>Node:</b> a function.', '<b>Edge:</b> what runs next.', '<b>Conditional edge:</b> a function that picks the next node.', '<b>State:</b> the shared object every node updates.'] },
    ],
    scene: { init, enter: reset, draw, controls },
  });
})();
