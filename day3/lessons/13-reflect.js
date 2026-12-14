/* Day 3.3 — Reflection. Four parts, top to bottom: the task, the writer's draft, the critic's review, and what
   ships. The loop runs draft, review, revise for a set number of rounds, or until the critic approves. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const DRAFTS = [
    ['def average(xs):', '    return sum(xs) / len(xs)'],
    ['def average(xs):', '    if not xs: return 0', '    return sum(xs) / len(xs)'],
    ['def average(xs):', '    """Mean of xs, or None if xs is empty."""', '    if not xs: return None', '    return sum(xs) / len(xs)'],
  ];
  const REVIEWS = [
    { fill: 's-rose', lines: ['Crashes on an empty list: division by zero.'] },
    { fill: 's-amber', lines: ['An empty list returns 0, which looks like a real average.', 'Return None, and say so in a docstring.'] },
    { fill: 's-green', lines: ['Approved. Nothing to change.'] },
  ];
  const SHIP = [
    { kind: 'bad', text: 'v1 ships. It crashes on an empty list.', pill: 'nobody checked the first draft', left: '1 serious' },
    { kind: 'warn', text: 'v2 ships. One small issue is left.', pill: 'one round fixed the crash', left: '1 small' },
    { kind: 'good', text: 'v3 ships. No known issues.', pill: 'two rounds: both issues fixed', left: '0' },
    { kind: 'good', text: 'v3 ships, approved by the critic.', pill: 'the critic approved, so the loop stops', left: '0' },
  ];
  // phases for R rounds: draft 1, then (review i, draft i+1) per round; round 3 is a review that approves
  function phases(R) {
    const out = [['d', 0]];
    for (let i = 0; i < R; i++) { out.push(['r', i]); if (i < 2) out.push(['d', i + 1]); }
    return out;
  }
  const PLAN = [{ R: 0 }, { R: 1, max: 2 }, { R: 1 }, { R: 3 }, { R: 3, still: true }, null, { R: 2, still: true }];

  function init(S) { Object.assign(S.vars, { R: 1, t0: 0 }); }
  const reset = (S) => { S.vars.t0 = S.time; };

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const p = S.isTry ? { R: v.R } : PLAN[S.step];
    const t = p.still ? 99 : S.isTry ? S.time - v.t0 : S.t;
    const ph = phases(p.R).slice(0, p.max || 99);
    const cur = LB.clamp(Math.floor((t - 0.5) / 1.2), 0, ph.length - 1), done = !p.max && t > 0.9 + ph.length * 1.2;
    let d = 0, rv = -1;
    for (let i = 0; i <= cur; i++) { if (ph[i][0] === 'd') d = ph[i][1]; else rv = ph[i][1]; }
    const callsNow = cur + 1, reviewing = ph[cur][0] === 'r';

    A.head(ctx, 1, 'TASK', 40, 40, F(19));
    A.row(ctx, 40, 62, 860, 50, 'user', 'Write a function that averages a list of numbers', { size: F(21), fill: LB.color('s-blue'), labW: 80 });

    A.down(ctx, S, 470, 118, 138, 1);
    A.head(ctx, 2, `WRITER: DRAFT v${d + 1}`, 40, 156, F(19));
    const dl = S.pop('d' + d, true);
    A.note(ctx, 40, 176, 860, 150, null, DRAFTS[d], { size: F(20), fill: LB.color('s-grey'), alpha: 0.4 + 0.6 * dl });

    const a3 = S.pop('p3', rv >= 0);
    A.down(ctx, S, 470, 332, 352, a3);
    if (p.R === 0) { A.head(ctx, 3, 'CRITIC', 40, 370, F(19)); A.ghost(ctx, 40, 390, 860, 86, 'no review: the first draft goes straight out', F(19), 1); }
    else if (a3 > 0.01 && rv >= 0) {
      A.head(ctx, 3, `CRITIC: A SECOND CALL REVIEWS v${rv + 1}`, 40, 370, F(19));
      A.note(ctx, 40, 390, 860, 86, null, REVIEWS[rv].lines, { size: F(20), fill: LB.color(REVIEWS[rv].fill), alpha: a3 * (reviewing ? 1 : 0.55) });
      // the way back: the review returns to the writer
      const back = rv < 2 && a3 > 0.5;
      if (back) {
        SC.arrow(ctx, [[900, 433], [950, 433], [950, 250], [906, 250]], { lw: 4, head: 11, flow: S.time, color: LB.color('ink-2') });
        ctx.save(); ctx.translate(972, 342); ctx.rotate(-Math.PI / 2);
        A.text(ctx, 'revise', 0, 0, { size: F(17), weight: 700, align: 'center', color: LB.color('ink-3') });
        ctx.restore();
      }
    }

    const s = SHIP[p.R], a4 = S.pop('p4', done);
    A.down(ctx, S, 470, 482, 502, a4);
    if (a4 > 0.01) A.head(ctx, 4, 'WHAT SHIPS', 40, 520, F(19));
    A.row(ctx, 40, 540, 860, 50, 'ship', s.text, { size: F(20), labW: 80, fill: LB.color(s.kind === 'good' ? 's-green' : s.kind === 'warn' ? 's-amber' : 's-rose'), alpha: a4 });
    SC.pill(ctx, 470, 634, s.pill, { kind: s.kind, size: F(18), icon: s.kind === 'good' ? 'check' : 'warn', alpha: S.pop('v' + p.R, done && a4 > 0.9) });
    S.when('good', done && s.kind === 'good', 'ding');
    S.when('bad', done && s.kind === 'bad', 'bad');

    S.metric('rounds', String(p.R));
    S.metric('draft', 'v' + (d + 1));
    S.metric('calls', String(callsNow), callsNow >= 6 ? 'warn' : '');
    S.metric('left', done ? s.left : '…', done ? s.kind : '');
  }

  function controls(box, S) {
    const v = S.vars;
    reset(S);
    LB.slider(box, { id: 'rf-r', label: 'Review rounds', min: 0, max: 3, step: 1, value: v.R, oninput: (x) => { v.R = x; reset(S); } });
    LB.btn(box, 'Run again', () => reset(S), 'primary');
  }

  LB.lesson({
    id: 'reflect', module: 1, title: 'Reflection',
    blurb: 'A second call reviews the first one\'s work, and the writer tries again.',
    minutes: 4, level: 'Beginner',
    learn: ['A first draft often ships with a mistake', 'A critic call reviews the draft and lists problems', 'The writer revises, and the loop repeats', 'Each round costs calls and finds less: set a limit'],
    metrics: [{ k: 'rounds', label: 'Review rounds' }, { k: 'draft', label: 'Draft' }, { k: 'calls', label: 'Model calls' }, { k: 'left', label: 'Issues left' }],
    steps: [
      { label: 'First draft', tag: 'problem', title: 'The first draft has a bug', text: ['One call writes the function and it goes straight out.', 'Nobody asked what happens with an empty list.'], learn: 0 },
      { label: 'Critic', tag: 'fix', title: 'Add a critic', text: ['A second call gets the draft with one instruction: find what is wrong.', 'It can be the same model with a different prompt.'], learn: 1 },
      { label: 'Revise', tag: 'watch', title: 'The writer revises', text: ['The review goes back to the writer, which produces a second draft.'], learn: 2 },
      { label: 'Loop', tag: 'key', title: 'Repeat until approved', text: ['Review, revise, review again. The loop ends when the critic approves.'],
        callout: { kind: 'key', text: 'Always add a round limit too. Two critics can argue for ever.' } },
      { label: 'Cost', tag: 'watch', title: 'Each round finds less', text: ['Round 1 fixed a crash. Round 2 fixed a detail. Round 3 only said "approved".', 'Every round still costs two calls.'],
        callout: { kind: 'life', text: 'The strongest critic is a real check: run the tests and feed the errors back.' }, learn: 3 },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Slide the rounds from 0 to 3.', 'Find where extra calls stop improving the code.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'Reflection', text: ['<b>Writer:</b> produces a draft.', '<b>Critic:</b> a second call, or real tests, finds problems.', '<b>Loop:</b> revise until approved or the limit is hit.', '<b>Cost:</b> about two calls per round.'] },
    ],
    scene: { init, enter: reset, draw, controls },
  });
})();
