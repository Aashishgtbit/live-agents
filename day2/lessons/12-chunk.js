/* Day 2.2 — Chunking. A 60-word document is cut into chunks of a chosen size and overlap. One fact spans six
   words (27 to 32); the lesson shows whether any single chunk still holds it whole. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const N = 60, F0 = 27, F1 = 32;
  const WORDS = { 27: 'return', 28: 'items', 29: 'within', 30: '30', 31: 'days', 32: 'free' };
  // per step: [chunk size, overlap]
  const PLAN = [[60, 0], [20, 0], [15, 0], [15, 5], [5, 0], null, [15, 5]];

  function split(size, ov) {
    const st = Math.max(1, size - ov), out = [];
    for (let s = 0; ; s += st) { out.push([s, Math.min(N - 1, s + size - 1)]); if (s + size >= N) break; }
    return out;
  }
  const phrase = (a, b) => { const w = []; for (let i = a; i <= b; i++) w.push(WORDS[i]); return w.join(' '); };

  function init(S) { Object.assign(S.vars, { size: 15, ov: 0 }); }

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const size = S.isTry ? v.size : PLAN[S.step][0];
    const ov = Math.min(S.isTry ? v.ov : PLAN[S.step][1], size - 5);
    const cs = split(size, ov);
    const whole = cs.findIndex((c) => c[0] <= F0 && c[1] >= F1);
    const stored = cs.reduce((a, c) => a + c[1] - c[0] + 1, 0);
    const col = (c) => LB.color(A.FILLS[c % A.FILLS.length]);

    A.head(ctx, 1, 'THE DOCUMENT: 60 WORDS, COLOURED BY CHUNK', 60, 50, F(19));
    for (let i = 0; i < N; i++) {
      const x = 60 + (i % 12) * 74, y = 78 + Math.floor(i / 12) * 40, w = 68, h = 32;
      const mine = cs.map((c, j) => (c[0] <= i && c[1] >= i ? j : -1)).filter((j) => j >= 0);
      ctx.save();
      LB.rrect(ctx, x, y, w, h, 7);
      ctx.fillStyle = col(mine[0]); ctx.fill();
      if (mine.length > 1) { ctx.clip(); ctx.fillStyle = col(mine[1]); ctx.fillRect(x + w / 2, y, w / 2, h); }
      ctx.restore();
      const fact = i >= F0 && i <= F1;
      LB.rrect(ctx, x, y, w, h, 7);
      ctx.lineWidth = fact ? 4 : 1.5; ctx.strokeStyle = LB.color(fact ? 'accent' : 'ink'); ctx.stroke();
      if (fact) A.text(ctx, WORDS[i], x + w / 2, y + h / 2 + 1, { size: F(15), weight: 700, align: 'center', maxW: w - 8 });
      else { LB.rrect(ctx, x + 14, y + 13, w - 28, 6, 3); ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = LB.color('ink'); ctx.fill(); ctx.restore(); }
    }

    A.head(ctx, 2, `${cs.length} ${cs.length === 1 ? 'CHUNK' : 'CHUNKS'}: EACH IS EMBEDDED AND STORED ON ITS OWN`, 60, 318, F(19));
    const X = (i) => 60 + (i * 880) / N;
    cs.forEach((c, j) => {
      const x = X(c[0]), w = X(c[1] + 1) - x - 3, y = 342 + (ov > 0 ? (j % 2) * 30 : 0);
      ctx.save();
      ctx.globalAlpha = S.isTry ? 1 : S.at(0.2 + j * 0.12, 0.3);
      LB.rrect(ctx, x, y, w, 24, 6);
      ctx.fillStyle = col(j); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = LB.color('ink'); ctx.stroke();
      A.text(ctx, w > 90 ? 'chunk ' + (j + 1) : String(j + 1), x + w / 2, y + 13, { size: F(14), align: 'center', maxW: w - 6 });
      ctx.restore();
    });
    LB.rrect(ctx, X(F0), 410, X(F1 + 1) - X(F0), 8, 4);
    ctx.fillStyle = LB.color('accent'); ctx.fill();
    A.text(ctx, 'the fact', (X(F0) + X(F1 + 1)) / 2, 434, { size: F(15), weight: 700, align: 'center', color: LB.color('accent') });

    A.head(ctx, 3, 'QUESTION: "HOW LONG DO I HAVE TO RETURN AN ITEM?"', 60, 484, F(19));
    let title, lines, fill, kind;
    if (whole < 0) {
      const a = cs.reduce((best, c, j) => (c[0] <= F0 && c[1] >= F0 && c[1] > cs[best][1] ? j : best), cs.findIndex((c) => c[0] <= F0 && c[1] >= F0));
      const e = cs[a][1];
      title = 'THE FACT IS CUT IN TWO'; fill = 's-rose'; kind = 'bad';
      lines = [`Chunk ${a + 1} ends with "${phrase(F0, e)}".`, `The next one has "${phrase(e + 1, F1)}".`, 'Neither chunk can answer the question.'];
    } else if (size >= 40) {
      title = 'FOUND, BUT BURIED'; fill = 's-amber'; kind = 'warn';
      lines = [`Chunk ${whole + 1} has the fact, among ${size - 6} other words.`, 'Its embedding is a blur of many topics,', 'and you pay to send every word.'];
    } else {
      title = 'ONE CHUNK ANSWERS IT'; fill = 's-green'; kind = 'good';
      lines = [`Chunk ${whole + 1} holds the whole fact:`, `"${phrase(F0, F1)}"`, ov > 0 ? 'Overlap repeated the words at the boundary.' : 'The cut happened to fall outside it.'];
    }
    A.note(ctx, 60, 508, 880, 140, title, lines, { size: F(21), fill: LB.color(fill) });
    S.when('cut', whole < 0, 'bad');
    S.when('ok', kind === 'good', 'ding');

    S.metric('size', size + ' words');
    S.metric('ov', ov + ' words');
    S.metric('n', String(cs.length));
    S.metric('stored', stored + ' words', stored > 90 ? 'warn' : '');
    S.metric('fact', whole < 0 ? 'Cut in two' : kind === 'warn' ? 'Buried' : 'Whole', kind);
  }

  function controls(box, S) {
    const v = S.vars;
    LB.slider(box, { id: 'ck-size', label: 'Chunk size', min: 5, max: 60, step: 5, value: v.size, oninput: (x) => { v.size = x; } });
    LB.slider(box, { id: 'ck-ov', label: 'Overlap', min: 0, max: 20, step: 5, value: v.ov, oninput: (x) => { v.ov = x; } });
  }

  LB.lesson({
    id: 'chunk', module: 1, title: 'Chunking',
    blurb: 'Documents are cut into pieces before they are embedded. Where you cut decides what can be found.',
    minutes: 5, level: 'Beginner',
    learn: ['Long documents are split into chunks, each with its own embedding', 'A cut through a fact makes it unfindable', 'Overlap repeats the boundary so facts survive', 'Chunk size trades precision against context'],
    metrics: [{ k: 'size', label: 'Chunk size' }, { k: 'ov', label: 'Overlap' }, { k: 'n', label: 'Chunks' }, { k: 'stored', label: 'Stored' }, { k: 'fact', label: 'The fact' }],
    steps: [
      { label: 'Too long', tag: 'problem', title: 'One embedding for a whole document is a blur', text: ['A real handbook covers hundreds of topics. One vector for all of it matches every question weakly.', 'Sending the whole document to the model is slow and costly.'] },
      { label: 'Split', tag: 'fix', title: 'Cut it into chunks', text: ['Split the document into pieces and embed each piece.', 'A search now returns the one small piece that matters.'], learn: 0 },
      { label: 'Cut', tag: 'problem', title: 'A cut can slice through a fact', text: ['With 15-word chunks the boundary falls inside the return policy.', 'Half a fact answers nothing.'], learn: 1 },
      { label: 'Overlap', tag: 'fix', title: 'Overlap the chunks', text: ['Each chunk repeats the last few words of the one before.', 'A fact on a boundary now sits whole inside at least one chunk.'],
        changes: [['up', 'Facts kept whole'], ['warn', 'More text stored and embedded']], learn: 2 },
      { label: 'Size', tag: 'key', title: 'Size is a trade-off', text: ['Tiny chunks, as here, cut facts and lose the words around them.', 'Huge chunks keep everything and bury it in noise.'],
        callout: { kind: 'life', text: 'A common starting point is a few hundred tokens per chunk with 10 to 20% overlap. Then measure.' }, learn: 3 },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['With no overlap, find the sizes that keep the fact whole.', 'Then set size 15 and add overlap until it survives.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'Chunking', text: ['<b>Chunk:</b> a piece of a document with its own embedding.', '<b>Overlap:</b> shared words between neighbours.', '<b>Too small:</b> facts cut, context lost.', '<b>Too large:</b> blurry matches, higher cost.'] },
    ],
    scene: { init, draw, controls },
  });
})();
