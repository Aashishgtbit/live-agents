/* Day 1.2 — The context window. Left: every message sent on this call. Right: how full the window is.
   Model: a 200-token system prompt; each turn adds one user message and one reply of `m` tokens each.
   Call t sends 200 + (2t - 1) * m input tokens, so n calls send 200n + m * n^2 in total. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const SYS = 200, PRICE = 3; // example price: dollars per million input tokens
  const PLAN = [
    { turns: 1, m: 300, win: 4000 }, { turns: 2, m: 300, win: 4000 }, { turns: 'grow', m: 300, win: 4000 },
    { turns: 8, m: 300, win: 4000 }, { turns: 20, m: 150, win: 200000, view: 'cost' }, null, { turns: 5, m: 300, win: 4000 },
  ];

  /** the messages of call `t`, with the oldest dropped until they fit the window */
  function call(t, m, win) {
    const msgs = [{ r: 'system', tok: SYS }];
    for (let i = 1; i <= t; i++) {
      msgs.push({ r: 'user', n: i, tok: m });
      if (i < t) msgs.push({ r: 'assistant', n: i, tok: m });
    }
    let sent = msgs.reduce((a, x) => a + x.tok, 0), dropped = 0;
    for (let i = 1; i < msgs.length - 1 && sent > win; i++) { msgs[i].drop = true; sent -= msgs[i].tok; dropped++; }
    return { msgs, sent, dropped, over: sent > win };
  }

  function init(S) { Object.assign(S.vars, { turns: 10, m: 300, win: 4000, view: 'msgs' }); }

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const p = S.isTry ? v : PLAN[S.step];
    const turns = p.turns === 'grow' ? Math.min(6, 2 + Math.floor(S.t / 1.1)) : p.turns;
    const view = S.isTry ? v.view : p.view || 'msgs';
    const c = call(turns, p.m, p.win);
    let total = 0;
    const per = [];
    for (let t = 1; t <= turns; t++) { const s = call(t, p.m, p.win).sent; per.push(s); total += s; }

    A.head(ctx, 1, view === 'cost' ? 'INPUT TOKENS BILLED ON EACH CALL' : `EVERYTHING SENT ON CALL ${turns}`, 60, 50, F(20));
    if (view === 'cost') {
      // one bar per call: each call pays again for all the history before it
      const max = Math.max(...per), bw = Math.min(40, 520 / per.length);
      per.forEach((s, i) => {
        const h = (s / max) * 480 * S.at(i * 0.05, 0.4), x = 60 + i * (bw + 4);
        LB.rrect(ctx, x, 620 - h, bw, h, 5);
        ctx.fillStyle = LB.color('s-amber'); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = LB.color('ink'); ctx.stroke();
      });
      A.text(ctx, 'call 1', 60, 650, { size: F(18), color: LB.color('ink-3') });
      A.text(ctx, 'call ' + turns, 60 + per.length * (bw + 4), 650, { size: F(18), color: LB.color('ink-3'), align: 'right' });
    } else {
      const rowH = Math.min(50, 550 / c.msgs.length), fills = { system: 's-lilac', user: 's-blue', assistant: 's-green' };
      c.msgs.forEach((msg, i) => {
        const y = 80 + i * rowH, a = msg.drop ? 0.28 : 1;
        ctx.save();
        ctx.globalAlpha = a * S.pop('row' + i, true, 10);
        LB.rrect(ctx, 60, y, 520, rowH - 5, Math.min(10, rowH / 3));
        ctx.fillStyle = LB.color(fills[msg.r]); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = LB.color('ink'); ctx.stroke();
        if (rowH >= 24) {
          const ts = Math.min(F(20), rowH * 0.5);
          A.text(ctx, msg.drop ? 'forgotten' : msg.r + (msg.n ? ' ' + msg.n : ' prompt'), 76, y + (rowH - 5) / 2, { size: ts });
          A.text(ctx, msg.tok + ' tok', 564, y + (rowH - 5) / 2, { size: ts, align: 'right', color: LB.color('ink-2') });
        }
        ctx.restore();
      });
      SC.pill(ctx, 320, 665, 'the whole history is sent again', { kind: 'info', size: F(20), alpha: S.pop('resend', S.step === 1) });
      SC.pill(ctx, 320, 665, `${c.dropped} oldest messages no longer fit`, { kind: 'bad', size: F(20), icon: 'warn', alpha: S.pop('drop', c.dropped > 0) });
    }

    // the window meter
    const frac = S.ease('fill', Math.min(1, c.sent / p.win), 5), kind = c.dropped > 0 ? 'bad' : frac > 0.8 ? 'warn' : 'good';
    A.head(ctx, 2, 'HOW FULL IS THE WINDOW', 660, 50, F(20));
    SC.arrow(ctx, [[592, 350], [722, 350]], { lw: 4, head: 12, flow: S.time });
    SC.card(ctx, 730, 80, 120, 540, { r: 14 });
    ctx.save();
    LB.rrect(ctx, 736, 86 + 528 * (1 - frac), 108, 528 * frac, 9);
    ctx.fillStyle = LB.color(kind === 'good' ? 's-green' : kind === 'warn' ? 's-amber' : 's-rose');
    ctx.fill();
    ctx.restore();
    A.text(ctx, Math.round((c.sent / p.win) * 100) + '%', 790, 350, { size: F(30), weight: 700, align: 'center' });
    A.text(ctx, 'holds ' + A.num(p.win), 790, 652, { size: F(18), align: 'center', color: LB.color('ink-2') });

    S.metric('call', String(turns));
    S.metric('sent', A.num(c.sent) + ' tok', kind === 'good' ? '' : kind);
    S.metric('lost', String(c.dropped), c.dropped ? 'bad' : 'good');
    S.metric('total', `${A.num(total)} tok · $${((total / 1e6) * PRICE).toFixed(2)}`);
    S.when('lost', c.dropped > 0, 'bad');
  }

  function controls(box, S) {
    const v = S.vars;
    LB.slider(box, { id: 'cx-turns', label: 'Turns', min: 1, max: 40, step: 1, value: v.turns, oninput: (x) => { v.turns = x; } });
    LB.slider(box, { id: 'cx-m', label: 'Tokens per message', min: 50, max: 2000, step: 50, value: v.m, oninput: (x) => { v.m = x; } });
    LB.seg(box, { label: 'Window', options: [[4000, '4k'], [32000, '32k'], [200000, '200k']], value: v.win, onchange: (x) => { v.win = x; } });
    LB.seg(box, { label: 'Show', options: [['msgs', 'Messages'], ['cost', 'Cost per call']], value: v.view, onchange: (x) => { v.view = x; } });
  }

  LB.lesson({
    id: 'context', module: 1, title: 'The context window',
    blurb: 'Why a chatbot forgets, and why step ten of an agent costs more than step one.',
    minutes: 5, level: 'Beginner',
    learn: ['The model remembers nothing between calls', 'Your code resends the whole history every time', 'When the window is full, something must be dropped', 'Total cost grows with the square of the number of turns'],
    metrics: [{ k: 'call', label: 'Call' }, { k: 'sent', label: 'Sent this call' }, { k: 'lost', label: 'Forgotten' }, { k: 'total', label: 'Billed so far' }],
    steps: [
      { label: 'One call', tag: 'setup', title: 'One call, two messages', text: ['A call is a list of messages: the system prompt with your rules, then the user.', 'The model reads them, replies, and forgets everything.'], learn: 0 },
      { label: 'Stateless', tag: 'key', title: 'The second call resends the first', text: ['The model has no memory. To continue the chat, your code sends the old messages again with the new one.'],
        callout: { kind: 'key', text: 'Memory is never in the model. It is whatever your code puts back into the context.' }, learn: 1 },
      { label: 'Grows', tag: 'watch', title: 'Every turn makes the next call bigger', text: ['Two more messages each turn. The window fills a little more on every call.'] },
      { label: 'Full', tag: 'problem', title: 'The window is full', text: ['The context window is a hard limit on tokens per call.', 'Past it, the oldest messages are cut, or summarised. The model cannot see them any more.'],
        callout: { kind: 'life', text: 'This is why a long chat "forgets" what you said at the start.' }, learn: 2 },
      { label: 'Cost', tag: 'key', title: 'You pay for the history every time', text: ['Each bar is one call. Later calls are taller because they carry everything before them.', '20 turns of 150-token messages bill 64,000 input tokens, not 6,000.'],
        callout: { kind: 'formula', text: 'Twice the turns costs about four times as much.' }, learn: 3 },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Make the model forget something with a 4k window. Then fix it with a bigger window.', 'Switch to cost and watch the total as you add turns.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'The context window', text: ['<b>Stateless:</b> each call starts from nothing.', '<b>Context:</b> everything the model can see on this call.', '<b>Limit:</b> when it is full, old messages drop out.', '<b>Cost:</b> history is paid for again on every call.'] },
    ],
    scene: { init, draw, controls },
  });
})();
