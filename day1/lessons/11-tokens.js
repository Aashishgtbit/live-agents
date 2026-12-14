/* Day 1.1 — Tokens, next-token prediction and temperature. Top: text broken into tokens. Bottom: the model's
   probabilities for the next token. The probabilities are illustrative, not measured from a real model. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const SENT = 'The agent booked a flight to Bengaluru for Friday.';
  const PROMPT = ['The', 'capital', 'of', 'India', 'is'];
  const POS = [
    [['New', 0.86], ['Delhi', 0.07], ['the', 0.03], ['a', 0.02], ['located', 0.02]],
    [['Delhi', 0.97], ['York', 0.01], ['Zealand', 0.01], ['Town', 0.005], ['and', 0.005]],
    [['.', 0.72], [',', 0.18], ['and', 0.05], ['which', 0.03], ['!', 0.02]],
  ];
  const WEATHER = ['The', 'weather', 'today', 'is'];
  const BASE = [['sunny', 0.5], ['warm', 0.22], ['cloudy', 0.14], ['humid', 0.09], ['purple', 0.05]];
  const STEP_T = { 3: 0, 4: 1.5, 6: 0.7 };

  // temperature reshapes the distribution: p^(1/T), renormalised. T = 0 always takes the most likely token.
  function atTemp(T) {
    if (T < 0.05) return BASE.map((b, i) => (i === 0 ? 1 : 0));
    const p = BASE.map((b) => Math.pow(b[1], 1 / T));
    const s = p.reduce((a, b) => a + b, 0);
    return p.map((x) => x / s);
  }
  function sample(p) {
    let r = Math.random();
    for (let i = 0; i < p.length; i++) { r -= p[i]; if (r <= 0) return i; }
    return p.length - 1;
  }

  function init(S) {
    const v = S.vars;
    v.text = 'नमस्ते, I am learning AI agents!';
    v.T = 0.7; v.hist = []; v.last = 0; v.pick = -1;
  }
  function enter(S) { const v = S.vars; v.hist = []; v.last = 0; v.pick = -1; }
  function take(S, probs) {
    const v = S.vars;
    v.pick = sample(probs);
    v.hist.push(v.pick);
    if (v.hist.length > 7) v.hist.shift();
    S.sfx('type', { vol: 0.6 });
  }

  function bars(ctx, S, words, probs, pick, y0) {
    const F = (n) => S.fs(n);
    words.forEach((wd, i) => {
      const y = y0 + i * 58;
      A.text(ctx, wd, 250, y, { size: F(24), align: 'right', maxW: 200 });
      const p = S.ease('bar' + i, probs[i], 7);
      const bw = Math.max(4, p * 520);
      LB.rrect(ctx, 270, y - 20, bw, 40, 8);
      ctx.fillStyle = i === pick ? LB.color('accent') : LB.color('s-blue');
      ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = LB.color('ink'); ctx.stroke();
      A.text(ctx, (p * 100 < 1 && p > 0 ? '<1' : Math.round(p * 100)) + '%', 270 + bw + 14, y, { size: F(20), color: LB.color('ink-2') });
    });
  }

  function draw(ctx, S) {
    const v = S.vars, step = S.step, F = (n) => S.fs(n);
    const head = (s, y, n) => (n ? A.head(ctx, n, s, 60, y, F(20)) : A.text(ctx, s, 60, y, { size: F(20), weight: 700, color: LB.color('ink-3') }));

    if (step <= 1) {
      // what you type, then the same text as tokens
      const toks = A.tok(SENT);
      head(step === 0 ? 'WHAT YOU TYPE' : 'WHAT THE MODEL READS', 70);
      if (step === 0) {
        A.text(ctx, 'The agent booked a flight', 60, 190, { size: F(34), maxW: 880 });
        A.text(ctx, 'to Bengaluru for Friday.', 60, 190 + F(52), { size: F(34), maxW: 880 });
      } else {
        A.chips(ctx, toks, 60, 170, { size: F(30), alpha: (i) => S.at(0.2 + i * 0.13, 0.3) });
        const done = S.at(0.2 + toks.length * 0.13, 0.4);
        SC.pill(ctx, 500, 520, `${A.words(SENT)} words became ${toks.length} tokens`, { kind: 'info', size: F(26), alpha: S.pop('count', done >= 1) });
        SC.pill(ctx, 500, 600, 'long or rare words split into pieces', { kind: 'plain', size: F(20), alpha: S.pop('split', done >= 1 && S.t > 2.6) });
      }
      S.metric('words', String(A.words(SENT)));
      S.metric('tokens', step === 0 ? '?' : String(toks.length), step === 0 ? 'warn' : '');
      S.metric('temp', '—'); S.metric('pick', '—');
      return;
    }

    if (step === 2) {
      // the model writes one token at a time
      const k = Math.min(3, Math.floor(S.t / 2.4)), phase = S.t - k * 2.4;
      const gen = POS.slice(0, k).map((p) => p[0][0]);
      head('TEXT SO FAR', 70, 1);
      A.chips(ctx, PROMPT.concat(gen), 60, 140, { size: F(28), fill: (i) => LB.color(i < PROMPT.length ? 's-grey' : 's-green') });
      head(k < 3 ? 'THE MODEL\'S GUESS FOR THE NEXT TOKEN' : 'IT CHOSE TO STOP', 260, 2);
      const cur = POS[Math.min(k, 2)];
      bars(ctx, S, cur.map((c) => c[0]), cur.map((c) => c[1]), k < 3 && phase > 1.2 ? 0 : -1, 330);
      S.cue('t' + k, k * 2.4 + 1.2, 'type');
      SC.pill(ctx, 760, 640, 'one token, then repeat', { kind: 'good', size: F(22), icon: 'check', alpha: S.pop('rep', k >= 1) });
      S.metric('words', '—'); S.metric('tokens', String(PROMPT.length + gen.length));
      S.metric('temp', '—'); S.metric('pick', k < 3 && phase > 1.2 ? cur[0][0] : k >= 3 ? 'stop' : '…');
      return;
    }

    // temperature: steps 3 and 4 are fixed, the try step uses the slider, the recap sits at 0.7
    const T = S.isTry ? v.T : STEP_T[step] ?? 0.7;
    const probs = atTemp(T);
    if (!S.isTry && step !== 6 && S.t - v.last > 1.0) { v.last = S.t; take(S, probs); }
    if (S.isTry) {
      const toks = A.tok(v.text);
      head('YOUR TEXT AS TOKENS', 50, 1);
      A.chips(ctx, toks.slice(0, 40), 60, 105, { size: F(22), maxW: 890 });
      S.metric('words', String(A.words(v.text))); S.metric('tokens', String(toks.length));
    } else {
      head('TEXT SO FAR', 70, 1);
      A.chips(ctx, WEATHER.concat(v.pick >= 0 ? [BASE[v.pick][0]] : []), 60, 140, { size: F(28), fill: (i) => LB.color(i < 4 ? 's-grey' : 's-green') });
      S.metric('words', '—'); S.metric('tokens', '—');
    }
    head(`NEXT TOKEN AFTER "The weather today is"  ·  TEMPERATURE ${T.toFixed(1)}`, 262, 2);
    bars(ctx, S, BASE.map((b) => b[0]), probs, v.pick, 322);
    head('PICKED', 640, 3);
    let x = 110 + A.width(ctx, 'PICKED ', F(20), 700);
    v.hist.forEach((h) => { x += A.chip(ctx, x, 640, BASE[h][0], { size: F(18), fill: LB.color(h === 0 ? 's-green' : h === 4 ? 's-rose' : 's-amber') }) + 8; });
    const same = v.hist.length >= 4 && v.hist.every((h) => h === 0);
    SC.pill(ctx, 800, 322, 'same answer every time', { kind: 'good', size: F(20), icon: 'check', alpha: S.pop('same', step === 3 && same) });
    SC.pill(ctx, 800, 322, 'answers vary, some odd', { kind: 'warn', size: F(20), icon: 'warn', alpha: S.pop('vary', step === 4 && v.hist.length >= 4) });
    S.metric('temp', T.toFixed(1), T < 0.3 ? 'good' : T > 1.2 ? 'warn' : '');
    S.metric('pick', v.pick >= 0 ? BASE[v.pick][0] : '…', v.pick === 4 ? 'bad' : '');
  }

  function controls(box, S) {
    const v = S.vars;
    A.input(box, 'Your text', v.text, (t) => { v.text = t; });
    LB.slider(box, { id: 'tk-temp', label: 'Temperature', min: 0, max: 2, step: 0.1, value: v.T, fmt: (x) => x.toFixed(1), oninput: (x) => { v.T = x; v.hist = []; v.pick = -1; } });
    LB.btn(box, 'Sample a token', () => take(S, atTemp(v.T)), 'primary');
    LB.btn(box, 'Sample 7', () => { for (let i = 0; i < 7; i++) take(S, atTemp(v.T)); });
  }

  LB.lesson({
    id: 'tokens', module: 1, title: 'Tokens and temperature',
    blurb: 'What a model actually reads, how it writes, and the one dial that makes it predictable or creative.',
    minutes: 5, level: 'Beginner',
    learn: ['Models read and write tokens, not words', 'A model only predicts the next token, again and again', 'Temperature controls how random the pick is', 'Agents and data extraction use a low temperature'],
    metrics: [{ k: 'words', label: 'Words' }, { k: 'tokens', label: 'Tokens' }, { k: 'temp', label: 'Temperature' }, { k: 'pick', label: 'Model picks' }],
    steps: [
      { label: 'Text', tag: 'setup', title: 'You send a sentence', text: ['You type words. The model never sees words.'], metrics: {} },
      { label: 'Tokens', tag: 'key', title: 'It is cut into tokens', text: ['A token is a word or a piece of a word.', 'Limits and prices are counted in tokens.'],
        callout: { kind: 'key', text: 'In English, 1 token is roughly ¾ of a word. Hindi needs more tokens per word.' }, learn: 0 },
      { label: 'Next token', tag: 'watch', title: 'It guesses the next token', text: ['The model scores every possible next token and takes one.', 'That token joins the text and it guesses again, until it picks "stop".'],
        callout: { kind: 'key', text: 'Every chatbot and agent is this one loop.' }, learn: 1 },
      { label: 'T = 0', tag: 'watch', title: 'Temperature 0: always the top pick', text: ['At temperature 0 the most likely token wins every time.', 'Same input, same output.'],
        callout: { kind: 'life', text: 'Use this for agents, extraction and anything your code depends on.' }, learn: 2 },
      { label: 'T = 1.5', tag: 'problem', title: 'High temperature: a dice roll', text: ['Higher temperature flattens the scores, so unlikely tokens get picked.', 'Good for variety. Bad for reliability.'],
        changes: [['up', 'Variety'], ['down', 'Consistency'], ['warn', 'Odd picks like "purple"']], learn: 3 },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Type any text, in English or Hindi, and count its tokens.', 'Then move the temperature and sample. Find where "purple" first shows up.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'Tokens and temperature', text: ['<b>Token:</b> the unit a model reads, writes and bills.', '<b>Generation:</b> predict one token, add it, repeat.', '<b>Temperature:</b> 0 for consistent, higher for varied.', '<b>For agents:</b> keep it low.'] },
    ],
    scene: { init, enter, draw, controls },
  });
})();
