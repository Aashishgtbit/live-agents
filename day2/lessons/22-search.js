/* Day 2.4 — Keyword, vector and hybrid search. One question, one search method, a ranked list, and a verdict on
   whether the right article came first. Rankings are illustrative; hybrid merges the two lists by rank. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const DOCS = {
    A: ['error-codes', 'Error E-4417: payment gateway timeout'], B: ['refunds', 'Refunds reach your bank in 5 to 7 days'],
    C: ['damaged-items', 'Damaged items: send a photo for a replacement'], D: ['payments', 'Payment failed? Try another card'],
    E: ['tracking', 'Track your order in the app'],
  };
  const QS = {
    code: { label: 'Error code', q: 'What does E-4417 mean?', want: 'A',
      keyword: [['A', 'exact word: E-4417']],
      vector: [['D', 'about payments'], ['A', 'about payments'], ['B', 'about money']],
      hybrid: [['A', 'keyword #1, vector #2'], ['D', 'vector #1 only'], ['B', 'vector #3 only']] },
    broken: { label: 'Broken parcel', q: 'My parcel arrived broken', want: 'C',
      keyword: [],
      vector: [['C', 'broken ≈ damaged'], ['E', 'about deliveries'], ['B', 'weak match']],
      hybrid: [['C', 'vector #1'], ['E', 'vector #2'], ['B', 'vector #3']] },
    money: { label: 'Money back', q: 'When will I get my money back?', want: 'B',
      keyword: [],
      vector: [['B', 'money back ≈ refund'], ['D', 'about payments'], ['A', 'weak match']],
      hybrid: [['B', 'vector #1'], ['D', 'vector #2'], ['A', 'vector #3']] },
  };
  const NAME = { keyword: 'KEYWORD', vector: 'VECTOR', hybrid: 'HYBRID' };
  const WHY_BAD = {
    vector: ['Vectors capture topics, not exact strings.', 'A code like E-4417 carries almost no meaning,', 'so a general payments article outranks it.'],
    keyword: ['Keyword search needs the same words.', 'None of the question\'s key words', 'appears in the right article.'],
  };
  const PLAN = [['broken', 'vector'], ['code', 'vector'], ['code', 'keyword'], ['broken', 'keyword'], ['code', 'hybrid'], null, ['code', 'hybrid']];

  function init(S) { Object.assign(S.vars, { q: 'code', m: 'vector' }); }

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const [qk, m] = S.isTry ? [v.q, v.m] : PLAN[S.step];
    const q = QS[qk], res = q[m];
    const right = res.length > 0 && res[0][0] === q.want;

    A.head(ctx, 1, 'QUESTION', 60, 50, F(19));
    A.row(ctx, 60, 72, 880, 52, 'user', q.q, { size: F(22), fill: LB.color('s-blue'), labW: 80 });
    A.down(ctx, S, 500, 132, 160);

    A.head(ctx, 2, m === 'hybrid' ? 'HYBRID: KEYWORD LIST + VECTOR LIST, MERGED BY RANK' : `RESULTS FROM ${NAME[m]} SEARCH, BEST FIRST`, 60, 180, F(19));
    if (!res.length) A.ghost(ctx, 60, 204, 880, 56, 'no results: no article shares a key word with the question', F(19));
    res.forEach(([id, why], i) => {
      const hit = id === q.want;
      A.row(ctx, 60, 204 + i * 64, 880, 54, String(i + 1), DOCS[id][1], { size: F(20), labW: 40, fill: LB.color(hit ? 's-green' : 's-grey'),
        right: why, rightW: 260, rightColor: LB.color(hit ? 'good' : 'ink-3'), alpha: S.isTry ? 1 : S.at(0.3 + i * 0.3, 0.3) });
    });

    A.down(ctx, S, 500, 404, 432);
    A.head(ctx, 3, 'DID THE RIGHT ARTICLE COME FIRST?', 60, 452, F(19));
    const lines = right
      ? [`"${DOCS[q.want][0]}" is ranked first.`, m === 'hybrid' ? 'Either method finding it is enough to surface it.' : m === 'keyword' ? 'The exact word matched.' : 'The meaning matched, with no shared words.']
      : res.length ? WHY_BAD[m] : WHY_BAD.keyword;
    A.note(ctx, 60, 476, 880, 150, right ? 'YES' : res.length ? 'NO: THE TOP RESULT IS WRONG' : 'NO: NOTHING FOUND', lines, { size: F(21), fill: LB.color(right ? 's-green' : 's-rose') });
    S.when('ok', right, 'ding');
    S.when('bad', !right, 'bad');

    S.metric('method', NAME[m][0] + NAME[m].slice(1).toLowerCase());
    S.metric('top', res.length ? DOCS[res[0][0]][0] : 'nothing', right ? 'good' : 'bad');
    S.metric('verdict', right ? 'Right article first' : res.length ? 'Wrong article first' : 'Nothing found', right ? 'good' : 'bad');
  }

  function controls(box, S) {
    const v = S.vars;
    LB.seg(box, { label: 'Ask', options: Object.keys(QS).map((k) => [k, QS[k].label]), value: v.q, onchange: (x) => { v.q = x; } });
    LB.seg(box, { label: 'Search', options: [['keyword', 'Keyword'], ['vector', 'Vector'], ['hybrid', 'Hybrid']], value: v.m, onchange: (x) => { v.m = x; } });
  }

  LB.lesson({
    id: 'search', module: 2, title: 'Keyword, vector, hybrid',
    blurb: 'Two ways to search, each blind where the other sees. Good RAG uses both.',
    minutes: 4, level: 'Beginner',
    learn: ['Vector search matches meaning', 'Keyword search matches exact words, codes and names', 'Each one fails where the other works', 'Hybrid search runs both and merges the rankings'],
    metrics: [{ k: 'method', label: 'Search method' }, { k: 'top', label: 'Top result' }, { k: 'verdict', label: 'Verdict' }],
    steps: [
      { label: 'Vector', tag: 'setup', title: 'Vector search matches meaning', text: ['"Broken" and "damaged" share no letters, yet the right article comes first.'], learn: 0 },
      { label: 'Blind spot', tag: 'problem', title: 'Vectors blur exact codes', text: ['Ask about error E-4417. The embedding knows it is "something about payments".', 'A general payments article wins.'], learn: 2 },
      { label: 'Keyword', tag: 'watch', title: 'Keyword search finds the exact string', text: ['Keyword search (often an algorithm called BM25) scores articles by the words they share with the question.', 'E-4417 appears in one article only.'], learn: 1 },
      { label: 'Its blind spot', tag: 'problem', title: 'Keywords miss a rephrased question', text: ['Back to the broken parcel. No article contains "broken" or "parcel".', 'Keyword search returns nothing.'], learn: 2 },
      { label: 'Hybrid', tag: 'fix', title: 'Run both and merge', text: ['Hybrid search runs the two searches and combines their rankings.', 'An article ranked high by either method rises to the top.'],
        callout: { kind: 'life', text: 'Many production systems add a reranker: a second model that re-orders the top results more carefully.' }, learn: 3 },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['For each question, find a search method that fails.', 'Then check that hybrid gets all three right.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'Keyword, vector, hybrid', text: ['<b>Vector:</b> meaning, synonyms, rephrasing.', '<b>Keyword:</b> exact codes, names, rare words.', '<b>Hybrid:</b> both lists merged by rank.', '<b>Reranker:</b> a careful second pass over the top results.'] },
    ],
    scene: { init, draw, controls },
  });
})();
