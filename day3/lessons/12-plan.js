/* Day 3.2 — ReAct and plan-first. Four parts, top to bottom: the goal, the plan (if one is written), the steps
   as they run, and the result. Call counts are illustrative: plan-first steps are run by your code here. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const GOAL = 'Book a vegetarian lunch for 8 people this Friday';
  // a step: [thought (ReAct only), action, observation, ok?]
  const SEARCH = ['Need a veg place', 'search("veg lunch")', 'Green Leaf, Tulsi', true];
  const HOURS = (name, open) => ['Open on Friday?', `check_hours("${name}")`, open ? 'open' : 'closed Friday', open];
  const BOOK = (name, ok) => ['Book it', `book("${name}", 8)`, ok ? 'booked' : 'error: closed', ok];
  const REPLAN = ['', 'replan: one more planner call', 'new plan: use Tulsi', true, 'plan'];

  function run(mode, closed) {
    if (!closed) return { rows: [SEARCH, HOURS('Green Leaf', true), BOOK('Green Leaf', true)], ok: true, place: 'Green Leaf' };
    if (mode === 'react') return { rows: [SEARCH, HOURS('Green Leaf', false), ['Try the next one', 'check_hours("Tulsi")', 'open', true], BOOK('Tulsi', true)], ok: true, place: 'Tulsi' };
    if (mode === 'plan') return { rows: [SEARCH, HOURS('Green Leaf', false), BOOK('Green Leaf', false)], ok: false };
    return { rows: [SEARCH, HOURS('Green Leaf', false), REPLAN, ['', 'check_hours("Tulsi")', 'open', true], BOOK('Tulsi', true)], ok: true, place: 'Tulsi' };
  }
  const calls = (mode, r) => (mode === 'react' ? r.rows.length + 1 : mode === 'plan' ? 2 : 2 + r.rows.filter((x) => x[4]).length);
  const PLAN = [{ mode: 'react', closed: false }, { mode: 'react', closed: true }, { mode: 'plan', closed: false }, { mode: 'plan', closed: true }, { mode: 'replan', closed: true }, null, { mode: 'react', closed: true, still: true }];

  function init(S) { Object.assign(S.vars, { mode: 'react', closed: 'yes', t0: 0 }); }
  const reset = (S) => { S.vars.t0 = S.time; };

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const p = S.isTry ? { mode: v.mode, closed: v.closed === 'yes' } : PLAN[S.step];
    const t = p.still ? 99 : S.isTry ? S.time - v.t0 : S.t;
    const react = p.mode === 'react', r = run(p.mode, p.closed);
    const shown = LB.clamp(Math.floor((t - 0.9) / 0.75) + 1, 0, r.rows.length), done = shown >= r.rows.length && t > 1.2 + r.rows.length * 0.75;

    A.head(ctx, 1, 'GOAL', 40, 40, F(19));
    A.row(ctx, 40, 62, 920, 50, 'user', GOAL, { size: F(21), fill: LB.color('s-blue'), labW: 80 });

    const a2 = S.pop('p2', t > 0.4);
    A.down(ctx, S, 500, 118, 138, a2);
    if (a2 > 0.01) A.head(ctx, 2, react ? 'NO PLAN: THE MODEL DECIDES ONE STEP AT A TIME' : 'PLAN: ONE BIG-MODEL CALL WRITES EVERY STEP FIRST', 40, 156, F(19));
    if (react) A.ghost(ctx, 40, 176, 920, 46, 'think, act, read the result, think again', F(19), a2);
    else A.row(ctx, 40, 176, 920, 46, 'plan', '1 search   2 check hours of the first result   3 book it', { size: F(19), fill: LB.color('s-lilac'), labW: 80, alpha: a2 });

    if (shown > 0) A.down(ctx, S, 500, 228, 246, 1);
    if (shown > 0) A.head(ctx, 3, react ? 'STEPS: EACH ONE IS A MODEL CALL (THOUGHT, ACTION, RESULT)' : 'STEPS: YOUR CODE RUNS THE PLAN, NO BIG MODEL NEEDED', 40, 264, F(19));
    r.rows.forEach((row, i) => {
      const a = S.pop('row' + i, i < shown);
      const str = react ? `"${row[0]}"  ${row[1]}` : row[1];
      A.row(ctx, 40, 284 + i * 48, 920, 40, row[4] ? 'plan' : String(i + 1), str,
        { size: F(18), labW: 60, alpha: a, fill: LB.color(row[4] ? 's-lilac' : row[3] ? 'panel' : 's-rose'), right: row[2], rightW: 250, rightColor: LB.color(row[3] ? 'good' : 'bad') });
    });

    const a4 = S.pop('p4', done);
    if (a4 > 0.01) A.head(ctx, 4, 'RESULT', 40, 548, F(19));
    A.row(ctx, 40, 568, 920, 50, r.ok ? 'done' : 'failed', r.ok ? `Table for 8 booked at ${r.place}, Friday 1 pm.` : 'The plan was written before the surprise, and nobody changed it.',
      { size: F(20), labW: 90, fill: LB.color(r.ok ? 's-green' : 's-rose'), alpha: a4 });
    const adapted = r.ok && p.closed;
    SC.pill(ctx, 500, 656, !r.ok ? 'a fixed plan cannot react to a surprise' : adapted ? (react ? 'it read the result and changed course' : 'the failed step sent it back to the planner') : 'no surprises: both patterns work',
      { kind: r.ok ? 'good' : 'bad', size: F(18), icon: r.ok ? 'check' : 'warn', alpha: S.pop('v' + p.mode + p.closed, done && a4 > 0.9) });
    S.when('good', done && r.ok, 'ding');
    S.when('bad', done && !r.ok, 'bad');

    S.metric('pattern', react ? 'ReAct' : p.mode === 'plan' ? 'Plan first' : 'Plan + replan');
    S.metric('steps', String(shown));
    S.metric('calls', done ? String(calls(p.mode, r)) : '…', done && react ? 'warn' : '');
    S.metric('result', done ? (r.ok ? 'Booked' : 'Failed') : '…', done ? (r.ok ? 'good' : 'bad') : '');
  }

  function controls(box, S) {
    const v = S.vars;
    reset(S);
    LB.seg(box, { label: 'Pattern', options: [['react', 'ReAct'], ['plan', 'Plan first'], ['replan', 'Plan + replan']], value: v.mode, onchange: (x) => { v.mode = x; reset(S); } });
    LB.seg(box, { label: 'First restaurant is closed', options: [['no', 'No'], ['yes', 'Yes']], value: v.closed, onchange: (x) => { v.closed = x; reset(S); } });
    LB.btn(box, 'Run again', () => reset(S), 'primary');
  }

  LB.lesson({
    id: 'plan', module: 1, title: 'ReAct and plan-first',
    blurb: 'Two ways an agent can work through a goal, and what each costs.',
    minutes: 5, level: 'Intermediate',
    learn: ['ReAct: think, act, read the result, repeat', 'ReAct adapts to surprises but calls the model every step', 'Plan-first: one call writes the plan, your code runs it', 'A plan needs a way back to the planner when a step fails'],
    metrics: [{ k: 'pattern', label: 'Pattern' }, { k: 'steps', label: 'Steps run' }, { k: 'calls', label: 'Big-model calls' }, { k: 'result', label: 'Result' }],
    steps: [
      { label: 'ReAct', tag: 'watch', title: 'ReAct: reason, then act', text: ['The model writes a short thought, picks one tool, reads the result, and repeats.', 'It is the agent loop from Day 1 with the thinking written out.'], learn: 0 },
      { label: 'Surprise', tag: 'key', title: 'ReAct adapts', text: ['The first restaurant is closed. The next thought sees that and tries another.'],
        callout: { kind: 'warn', text: 'The price: one model call per step, each resending the whole history.' }, learn: 1 },
      { label: 'Plan first', tag: 'fix', title: 'Plan first, then execute', text: ['One call to a strong model writes all the steps. Your code, or a small cheap model, carries them out.'], learn: 2 },
      { label: 'Stale plan', tag: 'problem', title: 'A plan can go stale', text: ['The plan says "book the first result". It was written before anyone knew that place was closed.'] },
      { label: 'Replan', tag: 'fix', title: 'Replan when a step fails', text: ['A failed step goes back to the planner, which writes a new plan from what is known now.'], learn: 3 },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Close the first restaurant and run all three patterns.', 'Compare the big-model calls each one needs.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'ReAct and plan-first', text: ['<b>ReAct:</b> flexible, one model call per step.', '<b>Plan-first:</b> fewer big calls, easy to inspect.', '<b>Replan:</b> the plan\'s way to handle surprises.', '<b>Choose by task:</b> unpredictable steps favour ReAct.'] },
    ],
    scene: { init, enter: reset, draw, controls },
  });
})();
