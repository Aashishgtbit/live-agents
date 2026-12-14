/* Day 2.5 — Memory. Session 1 on top, a long-term store in the middle, session 2 below. Short-term memory is
   the messages of the current session; long-term memory is a store your code writes to and searches. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const FACTS = ['diet: vegetarian', 'allergy: peanuts', 'city: Pune'];
  const ASK = {
    dinner: { label: 'Dinner idea', q: 'Suggest a dinner for me.', use: [0, 1], on: 'Paneer tikka with mint chutney. No peanuts.', off: 'How about butter chicken with peanut chutney?' },
    dentist: { label: 'Find a dentist', q: 'Find me a dentist nearby.', use: [2], on: 'Here are three dentists in Pune.', off: 'Which city are you in?' },
  };
  // per step: is there a memory store, is session 2 shown, are the two kinds labelled
  const PLAN = [{ mem: false, s2: false }, { mem: false, s2: true }, { mem: true, s2: false }, { mem: true, s2: true }, { mem: true, s2: true, labels: true }, null, { mem: true, s2: true }];

  function init(S) { Object.assign(S.vars, { mem: 'on', ask: 'dentist', t0: 0 }); }
  const reset = (S) => { S.vars.t0 = S.time; };

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const p = S.isTry ? { mem: v.mem === 'on', s2: true } : PLAN[S.step];
    const ask = ASK[S.isTry ? v.ask : 'dinner'], t = S.isTry ? S.time - v.t0 : S.t;
    const at = (t0) => LB.clamp((t - t0) / 0.35, 0, 1);
    const storeShown = p.mem || S.step >= 1 || S.isTry;

    A.head(ctx, 1, 'SESSION 1 · MONDAY', 60, 40, F(19));
    A.row(ctx, 60, 62, 880, 44, 'user', 'I\'m vegetarian, allergic to peanuts, and I live in Pune.', { size: F(19), fill: LB.color('s-blue'), labW: 110 });
    A.row(ctx, 60, 112, 880, 44, 'assistant', 'Noted!', { size: F(19), fill: LB.color('s-lilac'), labW: 110 });
    if (p.labels) SC.pill(ctx, 740, 40, 'short-term: this session only', { kind: 'info', size: F(16), alpha: S.pop('st', true) });

    if (storeShown) {
      A.head(ctx, 2, 'LONG-TERM MEMORY: A STORE YOUR CODE OWNS', 60, 215, F(19));
      if (p.mem) {
        SC.card(ctx, 60, 238, 880, 92, { r: 12, fill: LB.color('s-amber'), lift: 4 });
        let x = 84;
        FACTS.forEach((f, i) => { x += A.chip(ctx, x, 284, f, { size: F(19), fill: LB.color('panel'), alpha: S.step === 2 ? S.at(0.8 + i * 0.4, 0.3) : 1 }) + 14; });
        A.down(ctx, S, 880, 162, 232, S.step === 2 ? S.at(0.3, 0.4) : 1);
        A.text(ctx, 'save', 866, 196, { size: F(15), align: 'right', color: LB.color('ink-2'), alpha: S.step === 2 ? S.at(0.3, 0.4) : 1 });
        if (p.labels) SC.pill(ctx, 440, 360, 'long-term: survives sessions', { kind: 'good', size: F(16), alpha: S.pop('lt', true) });
      } else A.ghost(ctx, 60, 238, 880, 92, 'no memory store: nothing was saved on Monday', F(19));
    }

    let recalled = 0, answered = false;
    if (p.s2) {
      const use = p.mem ? ask.use : [];
      A.head(ctx, 3, 'SESSION 2 · FRIDAY: A NEW, EMPTY CONTEXT', 60, 392, F(19));
      A.row(ctx, 60, 414, 880, 44, 'user', ask.q, { size: F(19), fill: LB.color('s-blue'), labW: 110, alpha: at(0.3) });
      if (p.mem) {
        A.down(ctx, S, 880, 336, 408, at(1.0));
        A.text(ctx, 'search', 866, 372, { size: F(15), align: 'right', color: LB.color('ink-2'), alpha: at(1.0) });
        SC.card(ctx, 60, 464, 880, 50, { r: 10, fill: LB.color('s-amber'), lift: 3, lw: 2, alpha: at(1.1) });
        A.text(ctx, 'recalled', 74, 489, { size: F(15), weight: 700, color: LB.color('ink-3'), alpha: at(1.1) });
        let x = 170;
        use.forEach((i) => { x += A.chip(ctx, x, 489, FACTS[i], { size: F(17), fill: LB.color('panel'), alpha: at(1.3) }) + 10; });
        if (at(1.3) >= 1) recalled = use.length;
      } else A.ghost(ctx, 60, 464, 880, 50, 'nothing recalled: the model starts from zero', F(18), at(1.1));
      A.row(ctx, 60, 520, 880, 52, 'assistant', p.mem ? ask.on : ask.off, { size: F(20), fill: LB.color(p.mem ? 's-green' : 's-rose'), labW: 110, alpha: at(2.0) });
      answered = at(2.0) >= 1;
      SC.pill(ctx, 500, 622, 'only the facts that match the question are recalled', { kind: 'good', size: F(19), icon: 'check', alpha: S.pop('good', answered && p.mem) });
      SC.pill(ctx, 500, 622, 'it has forgotten everything from Monday', { kind: 'bad', size: F(19), icon: 'warn', alpha: S.pop('bad', answered && !p.mem) });
      S.when('good', answered && p.mem, 'ding');
      S.when('bad', answered && !p.mem, 'bad');
    }

    S.metric('stored', p.mem ? '3 facts' : '0', p.mem ? 'good' : '');
    S.metric('recalled', p.s2 ? String(recalled) : '—');
    S.metric('answer', !p.s2 ? '—' : !answered ? '…' : p.mem ? 'Personal' : 'Generic', !answered ? '' : p.mem ? 'good' : 'bad');
  }

  function controls(box, S) {
    const v = S.vars;
    reset(S);
    LB.seg(box, { label: 'Long-term memory', options: [['on', 'On'], ['off', 'Off']], value: v.mem, onchange: (x) => { v.mem = x; reset(S); } });
    LB.seg(box, { label: 'Ask on Friday', options: Object.keys(ASK).map((k) => [k, ASK[k].label]), value: v.ask, onchange: (x) => { v.ask = x; reset(S); } });
    LB.btn(box, 'Run again', () => reset(S), 'primary');
  }

  LB.lesson({
    id: 'memory', module: 2, title: 'Agent memory',
    blurb: 'How an agent remembers you next week, when the model itself remembers nothing.',
    minutes: 4, level: 'Beginner',
    learn: ['Short-term memory is the current session\'s messages', 'A new session starts with an empty context', 'Long-term memory is a store your code writes facts to', 'Recall is a search: only relevant facts go back into the context'],
    metrics: [{ k: 'stored', label: 'Stored' }, { k: 'recalled', label: 'Recalled' }, { k: 'answer', label: 'Friday\'s answer' }],
    steps: [
      { label: 'Monday', tag: 'setup', title: 'The user tells the agent about themselves', text: ['During this session the facts sit in the context, so the agent can use them.', 'That is short-term memory.'], learn: 0 },
      { label: 'Friday', tag: 'problem', title: 'A new session starts empty', text: ['Friday\'s context holds none of Monday\'s messages.', 'The suggestion ignores the diet and the allergy.'], learn: 1 },
      { label: 'Write', tag: 'fix', title: 'Save the facts worth keeping', text: ['Before the session ends, your code extracts the lasting facts and writes them to a store.', 'The store lives outside the model.'], learn: 2 },
      { label: 'Read', tag: 'watch', title: 'Search the store, add what matches', text: ['On Friday your code searches the store with the new question.', 'Matching facts go into the context before the model is called.'], learn: 3 },
      { label: 'Two kinds', tag: 'key', title: 'Short-term and long-term', text: ['Short-term: the messages of this session. Gone when it ends.', 'Long-term: saved facts, searched when needed.'],
        callout: { kind: 'key', text: 'Long-term memory is RAG over notes the agent wrote itself.' } },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Ask both questions and see which facts are recalled for each.', 'Then switch memory off.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'Agent memory', text: ['<b>Short-term:</b> the context of the current session.', '<b>Long-term:</b> a store outside the model.', '<b>Write:</b> save facts worth keeping.', '<b>Read:</b> search, then add matches to the context.'] },
    ],
    scene: { init, enter: reset, draw, controls },
  });
})();
