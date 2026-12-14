/* Day 2.1 — Embeddings. A map of nine help articles where distance means difference in meaning; a question is
   placed on the same map and its nearest articles are listed. Positions and scores are illustrative: a real
   embedding has about 1,500 dimensions, drawn here as two. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const FILL = { refund: 's-rose', ship: 's-blue', acct: 's-green' };
  const DOCS = [
    ['refund time', 'Refunds reach your bank in 5 to 7 days', 150, 160, 'refund'],
    ['return window', 'Return an item within 30 days', 300, 130, 'refund'],
    ['damaged goods', 'Money back for damaged goods', 230, 240, 'refund'],
    ['delivery time', 'Delivery takes 3 days in metros', 680, 140, 'ship'],
    ['track parcel', 'Track your parcel in the app', 830, 180, 'ship'],
    ['free shipping', 'Shipping is free above Rs 499', 740, 260, 'ship'],
    ['reset password', 'Reset your password by email', 400, 320, 'acct'],
    ['change phone', 'Change your phone number', 580, 355, 'acct'],
    ['delete account', 'Delete your account', 470, 425, 'acct'],
  ];
  const QS = {
    money: { label: 'Money back', q: 'How do I get my money back?', x: 228, y: 178 },
    parcel: { label: 'My package', q: 'Where is my package?', x: 748, y: 195 },
    login: { label: 'Forgot login', q: 'I forgot my login', x: 482, y: 368 },
    sky: { label: 'Off-topic', q: 'Why is the sky blue?', x: 890, y: 405 },
  };
  const sim = (d, q) => 1 / (1 + Math.pow(Math.hypot(d[2] - q.x, d[3] - q.y) / 150, 2));

  function init(S) { Object.assign(S.vars, { q: 'money', k: 3 }); }

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n), step = S.step;
    S.metric('docs', '9');
    if (step === 0) {
      A.head(ctx, 1, 'THE QUESTION', 60, 80, F(20));
      A.chips(ctx, ['How', 'do', 'I', 'get', 'my', 'money', 'back', '?'], 60, 140, { size: F(28), fill: () => LB.color('s-grey') });
      A.head(ctx, 2, 'THE ARTICLE THAT ANSWERS IT', 60, 270, F(20));
      A.chips(ctx, ['Refunds', 'reach', 'your', 'bank', 'in', '5', 'to', '7', 'days'], 60, 330, { size: F(28), fill: () => LB.color('s-rose'), alpha: (i) => S.at(0.3 + i * 0.1, 0.3) });
      SC.pill(ctx, 500, 470, '0 words in common', { kind: 'bad', size: F(26), icon: 'warn', alpha: S.pop('zero', S.t > 1.6) });
      SC.pill(ctx, 500, 545, 'a search for matching words finds nothing', { kind: 'plain', size: F(20), alpha: S.pop('none', S.t > 2.4) });
      S.when('zero', S.t > 1.6, 'bad');
      S.metric('ask', 'money back'); S.metric('best', '—'); S.metric('verdict', 'No word match', 'bad');
      return;
    }
    if (step === 1) {
      const nums = ['0.12', '-0.83', '0.44', '0.07', '-0.31', '0.91', '…'];
      A.head(ctx, 1, 'TEXT', 60, 70, F(20));
      A.text(ctx, 'Refunds reach your bank in 5 to 7 days', 60, 125, { size: F(28), maxW: 880 });
      A.down(ctx, S, 500, 165, 215);
      SC.card(ctx, 350, 220, 300, 76, { fill: LB.color('s-lilac'), r: 16 });
      A.badge(ctx, 354, 224, 2);
      A.text(ctx, 'EMBEDDING MODEL', 500, 258, { size: F(21), weight: 700, align: 'center', maxW: 270 });
      A.down(ctx, S, 500, 305, 355);
      A.head(ctx, 3, 'ITS EMBEDDING: A LIST OF NUMBERS', 60, 395, F(20));
      A.chips(ctx, nums, 60, 455, { size: F(26), fill: () => LB.color('s-amber'), alpha: (i) => S.at(0.6 + i * 0.22, 0.3) });
      A.text(ctx, 'About 1,500 numbers for a typical model.', 60, 545, { size: F(21), color: LB.color('ink-2'), maxW: 880, alpha: S.at(2.4, 0.4) });
      A.text(ctx, 'Together they are a position: a point on a map of meaning.', 60, 590, { size: F(21), color: LB.color('ink-2'), maxW: 880, alpha: S.at(3.0, 0.4) });
      S.metric('ask', '—'); S.metric('best', '—'); S.metric('verdict', '—');
      return;
    }

    const q = QS[S.isTry ? v.q : 'money'], k = S.isTry ? v.k : 3;
    const showQ = S.isTry || step >= 3, showList = S.isTry || step >= 4;
    const ranked = DOCS.map((d) => ({ d, s: sim(d, q) })).sort((a, b) => b.s - a.s);
    const top = ranked.slice(0, k), close = top[0].s >= 0.5;

    A.head(ctx, 1, showQ ? 'MEANING MAP: DOTS ARE ARTICLES, Q IS THE QUESTION' : 'MEANING MAP: EACH DOT IS ONE HELP ARTICLE', 60, 50, F(19));
    SC.card(ctx, 60, 76, 880, 378, { r: 14, lift: 3 });
    if (showQ) top.forEach((r, i) => {
      ctx.save();
      ctx.globalAlpha = S.isTry ? 1 : S.at(0.6 + i * 0.25, 0.3);
      ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(r.d[2], r.d[3]);
      ctx.lineWidth = 4; ctx.strokeStyle = LB.color(r.s >= 0.5 ? 'accent' : 'ink-3'); ctx.setLineDash(r.s >= 0.5 ? [] : [6, 8]); ctx.stroke();
      ctx.restore();
    });
    DOCS.forEach((d, i) => {
      const a = step === 2 ? S.at(0.2 + i * 0.2, 0.3) : 1;
      if (a <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(d[2], d[3], 12, 0, Math.PI * 2);
      ctx.fillStyle = LB.color(FILL[d[4]]); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = LB.color('ink'); ctx.stroke();
      ctx.restore();
      A.text(ctx, d[0], d[2], d[3] - 26, { size: F(15), align: 'center', alpha: a, color: LB.color('ink-2'), maxW: 150 });
    });
    if (step === 2) SC.pill(ctx, 500, 100, 'similar meaning sits close together', { kind: 'good', size: F(19), icon: 'check', alpha: S.pop('near', S.t > 2.2) });
    if (showQ) {
      const a = S.isTry ? 1 : S.pop('q', S.t > 0.3);
      A.badge(ctx, S.ease('qx', q.x, 8), S.ease('qy', q.y, 8), 'Q', { r: 18, alpha: a });
    }
    if (showList) {
      A.head(ctx, 2, close ? `THE ${k} CLOSEST ARTICLES, WITH A SIMILARITY SCORE` : 'NOTHING IS CLOSE: THE HONEST ANSWER IS "NOT IN OUR DOCS"', 60, 486, F(19));
      top.forEach((r, i) => {
        A.row(ctx, 60, 506 + i * 36, 880, 33, String(i + 1), r.d[1], { size: F(18), labW: 36, fill: LB.color(r.s >= 0.5 ? FILL[r.d[4]] : 's-grey'),
          right: r.s.toFixed(2), rightColor: LB.color(r.s >= 0.5 ? 'good' : 'ink-3'), alpha: S.isTry ? 1 : S.at(0.3 + i * 0.3, 0.3) });
      });
    }
    S.metric('ask', showQ ? q.label : '—');
    S.metric('best', showQ ? top[0].s.toFixed(2) : '—', !showQ ? '' : close ? 'good' : 'bad');
    S.metric('verdict', !showQ ? '—' : close ? 'Match found' : 'No close match', !showQ ? '' : close ? 'good' : 'bad');
  }

  function controls(box, S) {
    const v = S.vars;
    LB.seg(box, { label: 'Ask', options: Object.keys(QS).map((k) => [k, QS[k].label]), value: v.q, onchange: (x) => { v.q = x; } });
    LB.slider(box, { id: 'em-k', label: 'How many to fetch', min: 1, max: 5, step: 1, value: v.k, oninput: (x) => { v.k = x; } });
  }

  LB.lesson({
    id: 'embed', module: 1, title: 'Embeddings',
    blurb: 'How a computer finds text that means the same thing, even when no words match.',
    minutes: 5, level: 'Beginner',
    learn: ['Matching words is not matching meaning', 'An embedding turns text into a list of numbers', 'Texts with similar meaning get similar numbers', 'Search means: embed the question, take the nearest texts'],
    metrics: [{ k: 'docs', label: 'Articles' }, { k: 'ask', label: 'Question' }, { k: 'best', label: 'Best score' }, { k: 'verdict', label: 'Result' }],
    steps: [
      { label: 'Words', tag: 'problem', title: 'Same meaning, no shared words', text: ['The user says "money back". The article says "refunds".', 'A search for matching words finds nothing.'], learn: 0 },
      { label: 'Vector', tag: 'fix', title: 'Turn text into numbers', text: ['An embedding model reads a text and returns a long list of numbers, called a vector.', 'The numbers encode what the text is about.'], learn: 1 },
      { label: 'Map', tag: 'key', title: 'Meaning becomes position', text: ['Treat each list as a point. Articles about the same thing land close together.'],
        callout: { kind: 'key', text: 'Nobody labelled these groups. Closeness comes from the meaning alone.' }, learn: 2 },
      { label: 'Question', tag: 'watch', title: 'Embed the question too', text: ['The question goes through the same model and lands on the same map.', '"Money back" lands among the refund articles.'], learn: 3 },
      { label: 'Nearest', tag: 'watch', title: 'Take the nearest ones', text: ['Measure how close each article is and keep the top few.', 'The closeness is the similarity score.'],
        callout: { kind: 'life', text: 'A vector database does exactly this, fast, over millions of texts.' }, learn: 3 },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Ask each question and watch where Q lands.', 'Ask the off-topic one and read the scores.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'Embeddings', text: ['<b>Embedding:</b> text turned into a vector of numbers.', '<b>Similar meaning:</b> nearby vectors.', '<b>Semantic search:</b> embed the question, fetch the nearest.', '<b>Low scores:</b> nothing relevant exists.'] },
    ],
    scene: { init, draw, controls },
  });
})();
