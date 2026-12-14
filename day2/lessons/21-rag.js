/* Day 2.3 — RAG. Four parts, top to bottom: the question, the chunks a search brings back, the prompt built
   from them, and the answer. With RAG off the model answers from training data alone. Scores are illustrative. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const QS = {
    ret: { label: 'Return window', q: 'How long do I have to return an item?',
      chunks: [['returns.md', ['Items can be returned', 'within 30 days.'], 0.86], ['refunds.md', ['Refunds reach your bank', 'in 5 to 7 days.'], 0.61], ['shipping.md', ['Delivery takes 3 days', 'in metros.'], 0.34]],
      alone: ['Most shops allow 14 days, so probably 14 days.'],
      ans: () => ({ lines: ['You have 30 days to return it.'], src: 'returns.md', kind: 'good' }) },
    sale: { label: 'Sale item', q: 'Can I return a sale item?',
      chunks: [['returns.md', ['Items can be returned', 'within 30 days.'], 0.8], ['sale-terms.md', ['Sale items cannot', 'be returned.'], 0.74], ['refunds.md', ['Refunds reach your bank', 'in 5 to 7 days.'], 0.52]],
      alone: ['Yes, sale items can usually be returned.'],
      ans: (k) => (k >= 2 ? { lines: ['No. Sale items cannot be returned.'], src: 'sale-terms.md', kind: 'good' } : { lines: ['Yes, within 30 days.'], src: 'returns.md', kind: 'miss' }) },
    gift: { label: 'Gift cards', q: 'Do you sell gift cards?',
      chunks: [['shipping.md', ['Shipping is free', 'above Rs 499.'], 0.31], ['returns.md', ['Items can be returned', 'within 30 days.'], 0.27], ['refunds.md', ['Refunds reach your bank', 'in 5 to 7 days.'], 0.22]],
      alone: ['Yes! Gift cards start at Rs 500.'],
      ans: () => ({ lines: ['I can\'t find that in the help docs.'], src: null, kind: 'honest' }) },
  };
  const VERDICT = {
    made: ['bad', 'made up: the model never saw your policy', 'Made up'],
    miss: ['bad', 'the right chunk was ranked 2nd and never sent', 'Wrong: chunk missed'],
    honest: ['good', 'no chunk is close, so it says so', 'Honest "not found"'],
    good: ['good', 'grounded in your document', 'Grounded'],
  };
  // per step: RAG on?, parts shown (or play them on a clock), question
  const PLAN = [{ rag: false, play: true }, { rag: true, rows: 2 }, { rag: true, rows: 3 }, { rag: true, rows: 4 }, { rag: true, play: true, q: 'gift' }, null, { rag: true, rows: 4 }];

  function init(S) { Object.assign(S.vars, { q: 'sale', rag: 'on', k: 1, t0: 0 }); }
  const reset = (S) => { S.vars.t0 = S.time; };

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const p = S.isTry ? { rag: v.rag === 'on', play: true, q: v.q } : PLAN[S.step];
    const q = QS[p.q || 'ret'], k = S.isTry ? v.k : 2, t = S.isTry ? S.time - v.t0 : S.t;
    const vis = p.play ? Math.min(4, 1 + Math.floor(t / 0.8)) : p.rows;
    const on = (n) => S.pop('part' + n, n <= vis);
    const out = p.rag ? q.ans(k) : { lines: q.alone, src: null, kind: 'made' };

    A.head(ctx, 1, 'QUESTION', 40, 40, F(19));
    A.row(ctx, 40, 62, 920, 50, 'user', q.q, { size: F(21), fill: LB.color('s-blue'), labW: 80 });

    A.down(ctx, S, 500, 118, 142, on(2));
    if (on(2) > 0.01) A.head(ctx, 2, p.rag ? `SEARCH YOUR DOCUMENTS: THE ${k === 1 ? 'TOP CHUNK IS' : 'TOP ' + k + ' CHUNKS ARE'} KEPT` : 'SEARCH YOUR DOCUMENTS', 40, 158, F(19));
    if (p.rag) q.chunks.forEach((c, i) => {
      const kept = i < k;
      A.note(ctx, 40 + i * 312, 178, 296, 104, `${c[0]}  ·  ${c[2].toFixed(2)}${kept ? '' : '  ·  not sent'}`, c[1],
        { size: F(18), fill: LB.color(kept ? (c[2] >= 0.5 ? 's-green' : 's-amber') : 'panel'), alpha: on(2) * (kept ? 1 : 0.4) });
    });
    else A.ghost(ctx, 40, 178, 920, 104, 'no search: the model has only what it learned in training', F(19), on(2));

    A.down(ctx, S, 500, 290, 312, on(3));
    if (on(3) > 0.01) A.head(ctx, 3, 'THE PROMPT YOUR CODE BUILDS', 40, 328, F(19));
    const files = q.chunks.slice(0, k).map((c) => '[' + c[0] + ']').join(' ');
    A.note(ctx, 40, 348, 920, 110, null, p.rag
      ? ['Answer only from the context. If it is not there, say so.', 'Context: ' + files, 'Question: ' + q.q]
      : ['You are a helpful assistant.', 'Question: ' + q.q], { size: F(19), fill: LB.color('s-grey'), alpha: on(3) });

    A.down(ctx, S, 500, 466, 488, on(4));
    if (on(4) > 0.01) A.head(ctx, 4, 'THE MODEL\'S ANSWER', 40, 504, F(19));
    A.note(ctx, 40, 524, 920, 92, null, out.lines.concat(out.src ? ['source: ' + out.src] : []),
      { size: F(21), fill: LB.color(out.kind === 'good' ? 's-green' : out.kind === 'honest' ? 's-blue' : 's-rose'), alpha: on(4) });
    const ver = VERDICT[out.kind], done = vis >= 4 && on(4) > 0.9;
    SC.pill(ctx, 500, 652, ver[1], { kind: ver[0], size: F(19), icon: ver[0] === 'good' ? 'check' : 'warn', alpha: S.pop('ver-' + out.kind, done) });
    S.when('good', done && ver[0] === 'good', 'ding');
    S.when('bad', done && ver[0] === 'bad', 'bad');

    S.metric('rag', p.rag ? 'On' : 'Off', p.rag ? 'good' : 'warn');
    S.metric('sent', p.rag && vis >= 2 ? String(k) : '0');
    S.metric('size', vis >= 3 ? `about ${p.rag ? 40 + k * 45 : 20} tok` : '…');
    S.metric('answer', done ? ver[2] : '…', done ? ver[0] : '');
  }

  function controls(box, S) {
    const v = S.vars;
    reset(S);
    LB.seg(box, { label: 'Ask', options: Object.keys(QS).map((k) => [k, QS[k].label]), value: v.q, onchange: (x) => { v.q = x; reset(S); } });
    LB.seg(box, { label: 'RAG', options: [['on', 'On'], ['off', 'Off']], value: v.rag, onchange: (x) => { v.rag = x; reset(S); } });
    LB.slider(box, { id: 'rg-k', label: 'Chunks to send', min: 1, max: 3, step: 1, value: v.k, oninput: (x) => { v.k = x; reset(S); } });
    LB.btn(box, 'Run again', () => reset(S), 'primary');
  }

  LB.lesson({
    id: 'rag', module: 2, title: 'RAG',
    blurb: 'Retrieval-augmented generation: look the answer up first, then let the model write it.',
    minutes: 5, level: 'Beginner',
    learn: ['A model alone guesses about your private data', 'Retrieve: search your documents for the closest chunks', 'Augment: paste those chunks into the prompt', 'Generate: the model answers from them and names its source'],
    metrics: [{ k: 'rag', label: 'RAG' }, { k: 'sent', label: 'Chunks sent' }, { k: 'size', label: 'Prompt size' }, { k: 'answer', label: 'Answer' }],
    steps: [
      { label: 'Guess', tag: 'problem', title: 'The model never read your policy', text: ['Ask about your own shop and it answers from general knowledge.', 'It sounds confident and it is wrong.'], learn: 0 },
      { label: 'Retrieve', tag: 'fix', title: 'First, search your documents', text: ['Embed the question and fetch the closest chunks, as in the last two lessons.'], learn: 1 },
      { label: 'Augment', tag: 'watch', title: 'Put the chunks in the prompt', text: ['Your code builds a prompt: an instruction, the retrieved chunks, then the question.', 'The model now has the facts in front of it.'], learn: 2 },
      { label: 'Generate', tag: 'key', title: 'The model answers from the context', text: ['It reads the chunks and writes the answer, with the source.'],
        callout: { kind: 'key', text: 'RAG changes what the model reads, not the model. No training is involved.' }, learn: 3 },
      { label: 'No match', tag: 'watch', title: 'When nothing relevant is found', text: ['Every chunk scores low. Because the prompt says "answer only from the context", the model admits it does not know.'],
        callout: { kind: 'warn', text: 'Without that instruction it would fall back to guessing.' } },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Ask about the sale item while sending 1 chunk, then 2.', 'Turn RAG off and compare the answers.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'RAG', text: ['<b>Retrieve:</b> find the closest chunks.', '<b>Augment:</b> add them to the prompt.', '<b>Generate:</b> answer from them, with a source.', '<b>Most failures:</b> the right chunk was never retrieved.'] },
    ],
    scene: { init, enter: reset, draw, controls },
  });
})();
