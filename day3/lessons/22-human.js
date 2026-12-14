/* Day 3.5 — Checkpoints and human approval. Four parts, top to bottom: the graph (with a pause before the risky
   node), the checkpoint saved after each node, the human's decision, and the result. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const NODES = [['read order', 40], ['decide refund', 250], ['send refund', 540], ['reply', 750]];
  const W = 190;
  // the run as a list of phases: n0..n3 = a node runs, wait = paused for the human, crash, human = the decision
  function phases(ck, crash, human, stop) {
    const out = ['n0', 'n1', 'wait'];
    if (crash) { out.push('crash'); if (!ck) out.push('n0', 'n1', 'wait'); }
    if (stop === 'wait') return out;
    out.push('human');
    if (human === 'approve') out.push('n2');
    out.push('n3', 'end');
    return out;
  }
  const PLAN = [{ ck: false, crash: true, human: 'approve' }, { ck: true, crash: true, human: 'approve', stop: 'wait' }, { ck: true, crash: false, human: 'approve', stop: 'wait' },
    { ck: true, crash: false, human: 'approve' }, { ck: true, crash: false, human: 'reject' }, null, { ck: true, crash: true, human: 'approve', still: true }];

  function init(S) { Object.assign(S.vars, { ck: 'on', crash: 'yes', human: 'approve', t0: 0 }); }
  const reset = (S) => { S.vars.t0 = S.time; };

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const p = S.isTry ? { ck: v.ck === 'on', crash: v.crash === 'yes', human: v.human } : PLAN[S.step];
    const ph = phases(p.ck, p.crash, p.human, p.stop);
    const t = p.still ? 99 : S.isTry ? S.time - v.t0 : S.t;
    const cur = LB.clamp(Math.floor((t - 0.4) / 0.9), 0, ph.length - 1), now = ph[cur];
    const seen = ph.slice(0, cur + 1), has = (k) => seen.includes(k);
    const crashed = has('crash'), ended = now === 'end', approve = p.human === 'approve';
    const rerun = crashed && !p.ck ? seen.slice(seen.indexOf('crash')).filter((k) => k === 'n0' || k === 'n1').length : 0;
    const acc = LB.color('accent');
    // a node is done once it has run (a crash without checkpoints wipes the first two until they rerun)
    const ran = (i) => {
      const k = 'n' + i;
      if (crashed && !p.ck && i < 2) return seen.lastIndexOf(k) > seen.indexOf('crash') && now !== k;
      return has(k) && now !== k;
    };

    A.head(ctx, 1, 'THE GRAPH: IT PAUSES BEFORE THE RISKY NODE', 40, 40, F(19));
    NODES.forEach(([name, x], i) => {
      const on = !p.still && now === 'n' + i, did = ran(i), skipped = i === 2 && has('human') && !approve;
      SC.card(ctx, x, 66, W, 56, { fill: LB.color(skipped ? 'panel' : did ? 's-green' : i === 2 ? 's-amber' : 'panel'), r: 12, lift: 4, alpha: skipped ? 0.4 : 1 });
      A.text(ctx, name, x + W / 2, 94, { size: F(18), weight: 700, align: 'center', alpha: skipped ? 0.5 : 1, maxW: W - 16 });
      if (on) { ctx.save(); LB.rrect(ctx, x - 5, 61, W + 10, 66, 15); ctx.lineWidth = 4; ctx.strokeStyle = acc; ctx.stroke(); ctx.restore(); }
      if (i < 3 && i !== 1) SC.arrow(ctx, [[x + W + 3, 94], [NODES[i + 1][1] - 4, 94]], { lw: 3, head: 8, color: LB.color('ink-3') });
    });
    // the pause gate between "decide refund" and "send refund"
    const waiting = now === 'wait' || now === 'crash';
    SC.arrow(ctx, [[443, 94], [462, 94]], { lw: 3, head: 0, color: LB.color('ink-3') });
    SC.arrow(ctx, [[518, 94], [536, 94]], { lw: 3, head: 8, color: LB.color('ink-3') });
    ctx.save();
    ctx.beginPath(); ctx.arc(490, 94, 24, 0, Math.PI * 2);
    ctx.fillStyle = LB.color(waiting && !p.still ? 's-amber' : 'panel'); ctx.fill();
    ctx.lineWidth = waiting && !p.still ? 4 : 2.5; ctx.strokeStyle = waiting && !p.still ? acc : LB.color('ink'); ctx.stroke();
    ctx.fillStyle = LB.color('ink'); ctx.fillRect(482, 84, 5, 20); ctx.fillRect(493, 84, 5, 20);
    ctx.restore();
    A.text(ctx, 'pause', 490, 134, { size: F(14), weight: 700, align: 'center', color: LB.color('ink-3') });

    A.head(ctx, 2, p.ck ? 'CHECKPOINTS: THE STATE IS SAVED AFTER EVERY NODE' : 'NO CHECKPOINTS: THE STATE LIVES ONLY IN MEMORY', 40, 172, F(19));
    let saved = 0;
    NODES.forEach(([, x], i) => {
      const did = ran(i) && !(i === 2 && !approve);
      if (p.ck) { if (did) saved++; A.row(ctx, x, 192, W, 38, '', 'saved #' + (i + 1), { size: F(16), fill: LB.color('s-blue'), alpha: S.pop('ck' + i, did) }); }
      else A.ghost(ctx, x, 192, W, 38, 'not saved', F(15), 0.7);
    });

    const a3 = S.pop('p3', has('wait'));
    if (a3 > 0.01) A.head(ctx, 3, 'HUMAN: THE RUN WAITS, FOR MINUTES OR FOR DAYS', 40, 270, F(19));
    const decided = has('human');
    A.row(ctx, 40, 290, 920, 50, 'approve?', 'Refund Rs 2,400 for order 1182', { size: F(20), labW: 120, fill: LB.color(decided ? (approve ? 's-green' : 's-rose') : 's-amber'), alpha: a3,
      right: decided ? (approve ? 'approved' : 'rejected') : 'waiting…', rightW: 150, rightColor: LB.color(decided ? (approve ? 'good' : 'bad') : 'ink-2') });
    const ac = S.pop('crash', crashed);
    A.row(ctx, 40, 352, 920, 44, 'crash', 'The server restarted while the run was waiting', { size: F(18), labW: 120, fill: LB.color('s-rose'), alpha: ac });
    const resumed = crashed && cur > seen.indexOf('crash');
    A.row(ctx, 40, 404, 920, 44, 'restart', p.ck ? 'Loaded checkpoint #2 and went on waiting. Nothing ran twice.' : 'Nothing was saved, so the run started again from node 1.',
      { size: F(18), labW: 120, fill: LB.color(p.ck ? 's-green' : 's-amber'), alpha: S.pop('res', resumed) });

    const a4 = S.pop('p4', ended);
    if (a4 > 0.01) A.head(ctx, 4, 'RESULT', 40, 488, F(19));
    A.row(ctx, 40, 508, 920, 50, 'reply', approve ? 'Your refund of Rs 2,400 has been sent.' : 'A refund was not approved. Our team will email you the reason.', { size: F(20), labW: 120, fill: LB.color(approve ? 's-green' : 's-blue'), alpha: a4 });
    const wasted = rerun > 0;
    const msg = p.stop && cur === ph.length - 1 ? (crashed ? 'the wait survived the restart' : 'paused: no model, no server needed while it waits')
      : wasted ? 'two nodes ran twice: you paid for them twice' : approve ? 'the money moved only after a person said yes' : 'rejected: the refund node never ran';
    SC.pill(ctx, 500, 610, msg, { kind: wasted ? 'warn' : 'good', size: F(18), icon: wasted ? 'warn' : 'check', alpha: S.pop('v' + msg.length, !p.still && (ended || (p.stop && cur === ph.length - 1))) });
    S.when('good', ended && !wasted && !p.still, 'ding');
    S.when('bad', ended && wasted && !p.still, 'bad');

    S.metric('ck', p.ck ? String(saved) : 'Off', p.ck ? '' : 'warn');
    S.metric('rerun', String(rerun), rerun ? 'bad' : '');
    S.metric('human', decided ? (approve ? 'Approved' : 'Rejected') : has('wait') ? 'Waiting' : '…', decided ? (approve ? 'good' : 'warn') : '');
    S.metric('status', ended ? 'Finished' : waiting ? 'Paused' : 'Running', ended ? 'good' : '');
  }

  function controls(box, S) {
    const v = S.vars;
    reset(S);
    LB.seg(box, { label: 'Checkpoints', options: [['on', 'On'], ['off', 'Off']], value: v.ck, onchange: (x) => { v.ck = x; reset(S); } });
    LB.seg(box, { label: 'Server restarts', options: [['no', 'No'], ['yes', 'Yes']], value: v.crash, onchange: (x) => { v.crash = x; reset(S); } });
    LB.seg(box, { label: 'Human says', options: [['approve', 'Approve'], ['reject', 'Reject']], value: v.human, onchange: (x) => { v.human = x; reset(S); } });
    LB.btn(box, 'Run again', () => reset(S), 'primary');
  }

  LB.lesson({
    id: 'human', module: 2, title: 'Checkpoints and approval',
    blurb: 'Save the state after every node, and a run can pause for a person or survive a crash.',
    minutes: 5, level: 'Intermediate',
    learn: ['Without saved state, a crash restarts the whole run', 'A checkpointer saves the state after every node', 'An interrupt pauses the graph before a risky step', 'A person approves or rejects, and the run resumes'],
    metrics: [{ k: 'ck', label: 'Checkpoints saved' }, { k: 'rerun', label: 'Nodes run twice' }, { k: 'human', label: 'Human' }, { k: 'status', label: 'Run' }],
    steps: [
      { label: 'Crash', tag: 'problem', title: 'A crash loses the whole run', text: ['The state lives in memory. When the server restarts, the run begins again from the first node.', 'You pay for those model calls twice.'], learn: 0 },
      { label: 'Checkpoint', tag: 'fix', title: 'Save after every node', text: ['A <b>checkpointer</b> writes the state to a database after each node.', 'After a restart, the run loads the last checkpoint and continues.'], learn: 1 },
      { label: 'Pause', tag: 'watch', title: 'Pause before a risky step', text: ['Sending money should not be the model\'s decision alone.', 'An <b>interrupt</b> stops the graph and asks a person.'], learn: 2 },
      { label: 'Approve', tag: 'key', title: 'The human approves, the run resumes', text: ['The answer is passed in, and the graph continues from the saved checkpoint.'],
        callout: { kind: 'key', text: 'Each run has a thread id. Resume with the same id, even days later.' }, learn: 3 },
      { label: 'Reject', tag: 'watch', title: 'Or the human rejects', text: ['The graph takes the other branch. The refund node never runs.'],
        callout: { kind: 'life', text: 'Ask a person before anything you cannot undo: payments, emails, deletions.' } },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Restart the server with checkpoints off, then on.', 'Reject the refund and watch which node is skipped.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'Checkpoints and approval', text: ['<b>Checkpointer:</b> saves state after every node.', '<b>Thread id:</b> names a saved run.', '<b>Interrupt:</b> pauses for a person.', '<b>Resume:</b> continue from the checkpoint with their answer.'] },
    ],
    scene: { init, enter: reset, draw, controls },
  });
})();
