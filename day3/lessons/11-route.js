/* Day 3.1 — Workflows: chain and route. Four parts, top to bottom: the request, the router's label, the path
   your code sends it down (a fixed chain of small steps), and the reply. Prompt sizes are illustrative. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const LANES = [
    { key: 'billing', title: 'BILLING', fill: 's-green', steps: ['find the payment', 'check refund rules', 'write the reply'] },
    { key: 'tech', title: 'TECH', fill: 's-amber', steps: ['read the error', 'search known fixes', 'write the reply'] },
    { key: 'other', title: 'OTHER', fill: 's-lilac', steps: ['hand to a person'] },
  ];
  const QS = {
    refund: { label: 'Refund', q: 'I was charged twice. I want one payment back.', lane: 0, reply: ['Found the duplicate charge of Rs 899.', 'Refund started: 5 to 7 days.'], big: ['Try reinstalling the app, and we may', 'refund you within 30 days.'] },
    crash: { label: 'App crash', q: 'The app closes when I open my cart.', lane: 1, reply: ['Known bug in version 4.2.', 'Update to 4.3 and the cart opens.'], big: ['Sorry! A refund has been started', 'for your cart.'] },
    thanks: { label: 'Thank you', q: 'Just wanted to say your support is great!', lane: 2, reply: ['Passed to the team, with a thank-you', 'reply from a person.'], big: ['Thanks! Your refund is on the way.'] },
    odd: { label: 'Unusual', q: 'Can I pay my invoice in two currencies?', lane: 2, reply: ['No fixed path fits this request,', 'so a person picks it up.'], big: ['Yes, just update the app to 4.3.'] },
  };
  // per step: mode (big = one prompt, chain = one fixed path, route = router + paths), parts shown, question
  const PLAN = [{ mode: 'big', q: 'crash' }, { mode: 'chain', q: 'refund' }, { mode: 'route', q: 'crash', rows: 2 }, { mode: 'route', q: 'crash' }, { mode: 'route', q: 'odd' }, null, { mode: 'route', q: 'refund', still: true }];

  function init(S) { Object.assign(S.vars, { q: 'refund', mode: 'route', t0: 0 }); }
  const reset = (S) => { S.vars.t0 = S.time; };

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const p = S.isTry ? { mode: v.mode, q: v.q } : PLAN[S.step];
    const q = QS[p.q], t = S.isTry ? S.time - v.t0 : S.t;
    const big = p.mode === 'big', route = p.mode === 'route';
    const lane = route ? q.lane : 0;
    const L = LANES[lane], nSteps = L.steps.length;
    // clock: part 2 at 0.7 s, then one chain step every 0.6 s, then the reply
    const tick = p.still ? 99 : t;
    const part2 = tick > 0.7, chainN = LB.clamp(Math.floor((tick - 1.4) / 0.6) + 1, 0, nSteps);
    const part4 = (p.rows || 4) >= 4 && (big ? tick > 1.6 : chainN >= nSteps && tick > 1.4 + nSteps * 0.6);
    const wrongPath = p.mode === 'chain' && q.lane !== 0;

    A.head(ctx, 1, 'REQUEST', 40, 40, F(19));
    A.row(ctx, 40, 62, 920, 50, 'user', q.q, { size: F(21), fill: LB.color('s-blue'), labW: 80 });

    const a2 = S.pop('p2', part2);
    A.down(ctx, S, 500, 118, 140, a2);
    if (big) {
      if (a2 > 0.01) A.head(ctx, 2, 'ONE PROMPT DOES EVERYTHING', 40, 158, F(19));
      A.note(ctx, 40, 178, 920, 270, 'ABOUT 2,400 TOKENS, SENT ON EVERY REQUEST',
        ['Billing rules: refunds, duplicates, invoices, tax ...', 'Tech rules: crashes, versions, devices, logins ...', 'Tone rules, escalation rules, 9 tools ...', '', 'The model must work out which rules apply,', 'and sometimes mixes them up.'], { size: F(20), fill: LB.color('s-grey'), alpha: a2 });
    } else {
      if (a2 > 0.01) A.head(ctx, 2, route ? 'ROUTER: ONE SMALL MODEL CALL PICKS A LABEL' : 'NO ROUTER: EVERY REQUEST TAKES THE SAME PATH', 40, 158, F(19));
      if (route) A.row(ctx, 40, 178, 920, 46, 'label', L.key, { size: F(21), fill: LB.color(L.fill), labW: 80, alpha: a2, right: 'about 60 tok', rightW: 150 });
      else A.ghost(ctx, 40, 178, 920, 46, 'your code always runs the billing steps', F(19), a2);

      const a3 = S.pop('p3', part2 && tick > 1.2);
      A.down(ctx, S, 500, 230, 250, a3);
      if (a3 > 0.01) A.head(ctx, 3, 'YOUR CODE RUNS THAT PATH: FIXED STEPS, ONE SMALL CALL EACH', 40, 268, F(19));
      LANES.forEach((ln, i) => {
        if (!route && i > 0) return;
        const x = 40 + i * 312, mine = i === lane, al = a3 * (mine ? 1 : 0.3);
        SC.card(ctx, x, 288, 296, 190, { fill: LB.color('panel'), alpha: al, r: 14, lift: 4 });
        A.text(ctx, ln.title, x + 16, 310, { size: F(17), weight: 700, color: LB.color('ink-3'), alpha: al });
        ln.steps.forEach((s, j) => {
          const done = mine && j < chainN;
          A.row(ctx, x + 12, 328 + j * 48, 272, 40, String(j + 1), s, { size: F(17), labW: 26, fill: LB.color(done ? ln.fill : 'panel'), alpha: al * (mine && !done ? 0.55 : 1) });
        });
      });
    }

    const a4 = S.pop('p4', part4);
    A.down(ctx, S, 500, big ? 454 : 484, big ? 476 : 504, a4);
    if (a4 > 0.01) A.head(ctx, big ? 3 : 4, 'REPLY', 40, big ? 494 : 522, F(19));
    const bad = big || wrongPath;
    A.note(ctx, 40, big ? 514 : 542, 920, 84, null, bad ? q.big : q.reply, { size: F(21), fill: LB.color(bad ? 's-rose' : 's-green'), alpha: a4 });
    const y = big ? 634 : 660;
    SC.pill(ctx, 500, y, big ? 'rules from two topics got mixed' : wrongPath ? 'wrong path: one chain cannot fit every request' : lane === 2 ? 'no fixed path fits, so a person takes over' : 'right path, short prompts',
      { kind: bad ? 'bad' : 'good', size: F(18), icon: bad ? 'warn' : 'check', alpha: S.pop('ver' + bad, part4 && a4 > 0.9) });
    S.when('good', part4 && !bad, 'ding');
    S.when('bad', part4 && bad, 'bad');

    S.metric('design', big ? 'One prompt' : route ? 'Router + chains' : 'One chain');
    S.metric('route', big ? 'none' : route ? (part2 ? L.key : '…') : 'billing (fixed)');
    S.metric('size', big ? '2,400 tok' : 'about 300 tok', big ? 'warn' : 'good');
    S.metric('reply', part4 ? (bad ? 'Wrong' : lane === 2 ? 'Handed over' : 'Correct') : '…', part4 ? (bad ? 'bad' : 'good') : '');
  }

  function controls(box, S) {
    const v = S.vars;
    reset(S);
    LB.seg(box, { label: 'Ask', options: Object.keys(QS).map((k) => [k, QS[k].label]), value: v.q, onchange: (x) => { v.q = x; reset(S); } });
    LB.seg(box, { label: 'Design', options: [['big', 'One prompt'], ['chain', 'One chain'], ['route', 'Router']], value: v.mode, onchange: (x) => { v.mode = x; reset(S); } });
    LB.btn(box, 'Run again', () => reset(S), 'primary');
  }

  LB.lesson({
    id: 'route', module: 1, title: 'Workflows: chain and route',
    blurb: 'Before you reach for an agent: fixed steps and a router solve most jobs.',
    minutes: 5, level: 'Beginner',
    learn: ['One prompt for everything is long and mixes rules up', 'A chain splits a job into fixed, small steps', 'A router picks which chain a request takes', 'Workflow: your code picks the path. Agent: the model does'],
    metrics: [{ k: 'design', label: 'Design' }, { k: 'route', label: 'Route' }, { k: 'size', label: 'Prompt per call' }, { k: 'reply', label: 'Reply' }],
    steps: [
      { label: 'One prompt', tag: 'problem', title: 'One prompt for every job', text: ['All rules and all tools go into one long prompt.', 'It costs more on every request, and rules from different topics get mixed.'], learn: 0 },
      { label: 'Chain', tag: 'fix', title: 'A chain: fixed steps in order', text: ['Split the job into small steps. Each step is one short model call, and its output feeds the next.'], learn: 1 },
      { label: 'Router', tag: 'watch', title: 'A router picks the path', text: ['One small call reads the request and returns only a label.'], learn: 2 },
      { label: 'Path', tag: 'key', title: 'Your code follows the label', text: ['An <b>if</b> statement sends the request down that chain. The other chains never run.'],
        callout: { kind: 'key', text: 'In a workflow your code picks the path. In an agent the model picks it.' }, learn: 3 },
      { label: 'No fit', tag: 'watch', title: 'When no path fits', text: ['The router needs an "other" label. That path goes to a person, or to an agent that can improvise.'],
        callout: { kind: 'life', text: 'Use a workflow when you know the steps. Use an agent when you cannot list them in advance.' } },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Send the app crash through "One chain", then through the router.', 'Find the request that no path fits.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'Chain and route', text: ['<b>Chain:</b> fixed steps, one small call each.', '<b>Router:</b> a small call that returns a label.', '<b>Workflow:</b> your code decides the path.', '<b>Agent:</b> the model decides. Next lesson.'] },
    ],
    scene: { init, enter: reset, draw, controls },
  });
})();
