/* Day 1.3 — Structured output. A document goes into the model; the reply is either prose or JSON that matches
   a schema; a line of code then tries to read one field from it. */
(function () {
  'use strict';
  const SC = LB.sc, A = LB.ag;
  const DOCS = {
    invoice: {
      name: 'Invoice', doc: ['INVOICE #4471', 'Sharma Traders', 'Total: Rs 12,400', 'Due: 5 Jan 2027'],
      prose: ['Sure! This invoice is from', 'Sharma Traders. The total', 'comes to Rs 12,400 and it', 'is due on 5 January.'],
      fields: [['vendor', 'string', '"Sharma Traders"'], ['amount', 'number', '12400'], ['due', 'date', '"2027-01-05"']],
      read: 'amount', slip: '"twelve thousand"',
    },
    hotel: {
      name: 'Booking', doc: ['Booking confirmed', 'Lake View Inn, Udaipur', '2 nights from 14 Feb', 'Guests: 3'],
      prose: ['Great news, your stay at', 'Lake View Inn is confirmed', 'for two nights starting', '14 February, three guests.'],
      fields: [['hotel', 'string', '"Lake View Inn"'], ['nights', 'number', '2'], ['guests', 'number', '3']],
      read: 'nights', slip: '"two"',
    },
    ticket: {
      name: 'Support ticket', doc: ['From: Meera', '"My order 8841 arrived', 'broken. I want a', 'refund today."'],
      prose: ['The customer, Meera, is', 'upset that order 8841', 'arrived broken and would', 'like a refund.'],
      fields: [['order_id', 'number', '8841'], ['issue', 'string', '"damaged"'], ['wants_refund', 'boolean', 'true']],
      read: 'order_id', slip: '"order 8841"',
    },
  };
  // per step: reply mode. prose | schema (empty slots) | json | slip (wrong type, then a retry fixes it)
  const MODE = ['prose', 'schema', 'json', 'slip', null, 'json'];

  function init(S) { Object.assign(S.vars, { doc: 'invoice', schema: 'on', slip: 'no', t0: 0 }); }
  const reset = (S) => { S.vars.t0 = S.time; };

  function draw(ctx, S) {
    const v = S.vars, F = (n) => S.fs(n);
    const d = DOCS[S.isTry ? v.doc : 'invoice'];
    const mode = S.isTry ? (v.schema === 'off' ? 'prose' : v.slip === 'yes' ? 'slip' : 'json') : MODE[S.step];
    const t = S.isTry ? S.time - v.t0 : S.t;
    const retried = mode === 'slip' && t > 3.4;   // the validator has rejected the reply and the retry is back
    const caught = mode === 'slip' && t > 1.8 && !retried;

    // document -> model -> reply
    A.note(ctx, 40, 110, 300, 250, d.name.toUpperCase(), d.doc, { size: F(20), fill: LB.color('s-amber') });
    SC.card(ctx, 400, 185, 170, 100, { fill: LB.color('s-lilac'), r: 18 });
    A.text(ctx, 'MODEL', 485, 235, { size: F(24), weight: 700, align: 'center' });
    SC.arrow(ctx, [[344, 235], [396, 235]], { lw: 4, head: 12, flow: S.time });
    SC.arrow(ctx, [[574, 235], [626, 235]], { lw: 4, head: 12, flow: S.time });
    if (mode !== 'prose') {
      SC.pill(ctx, 485, 64, 'schema: the shape you want', { kind: 'accent', size: F(18), alpha: S.pop('sch', true) });
      SC.arrow(ctx, [[485, 86], [485, 180]], { lw: 3, head: 10, color: LB.color('accent') });
    }
    const X = 630, W = 340;
    A.badge(ctx, 44, 114, 1); A.badge(ctx, 404, 189, 2);
    if (mode === 'prose') {
      A.note(ctx, X, 110, W, 250, 'REPLY: FREE TEXT', d.prose, { size: F(19) });
    } else {
      SC.card(ctx, X, 110, W, 250, { r: 14, fill: caught ? LB.color('s-rose') : undefined });
      A.text(ctx, mode === 'schema' ? 'SCHEMA' : 'REPLY: JSON', X + 16, 136, { size: F(16), weight: 700, color: LB.color('ink-3') });
      A.text(ctx, '{', X + 16, 170, { size: F(20) });
      d.fields.forEach(([k, type, val], i) => {
        const y = 204 + i * 36, isRead = k === d.read;
        const shown = mode === 'schema' ? type : isRead && mode === 'slip' && !retried ? d.slip : val;
        const a = mode === 'schema' ? 1 : S.isTry ? LB.clamp((t - 0.3 - i * 0.35) / 0.3, 0, 1) : S.at(0.3 + i * 0.35, 0.3);
        const kw = A.text(ctx, `"${k}":`, X + 36, y, { size: F(19), maxW: 170 });
        A.text(ctx, shown, X + 48 + kw, y, { size: F(19), maxW: W - 64 - kw, alpha: a, weight: mode === 'schema' ? 500 : 700,
          color: mode === 'schema' ? LB.color('ink-3') : isRead && mode === 'slip' && !retried ? LB.color('bad') : LB.color('good') });
      });
      A.text(ctx, '}', X + 16, 204 + d.fields.length * 36, { size: F(20) });
    }
    A.badge(ctx, X + 4, 114, 3);
    SC.pill(ctx, X + W / 2, 395, `"${d.read.replace(/_/g, ' ')}" must be a ${d.fields.find((f) => f[0] === d.read)[1]}: retry`, { kind: 'bad', size: F(18), icon: 'warn', alpha: S.pop('caught', caught) });
    SC.pill(ctx, X + W / 2, 395, 'second try passes the check', { kind: 'good', size: F(18), icon: 'check', alpha: S.pop('retry', retried) });

    // your code reads one field
    const ready = mode === 'json' ? t > 1.6 : mode === 'slip' ? retried : mode === 'prose';
    const ok = mode === 'json' || (mode === 'slip' && retried);
    A.head(ctx, 4, 'YOUR CODE READS ONE FIELD', 40, 470, F(18));
    SC.arrow(ctx, [[X + W / 2, 420], [X + W / 2, 488]], { lw: 4, head: 12, flow: S.time });
    SC.card(ctx, 40, 495, 930, 150, { r: 14, fill: LB.color('s-grey') });
    A.text(ctx, `value = reply["${d.read}"]`, 64, 545, { size: F(26), maxW: 880 });
    const val = d.fields.find((f) => f[0] === d.read)[2];
    if (mode === 'schema') A.text(ctx, 'waiting for a reply…', 64, 600, { size: F(22), color: LB.color('ink-3') });
    else if (!ready) A.text(ctx, caught ? 'validator rejected the reply, asking again…' : '…', 64, 600, { size: F(22), color: LB.color('ink-3'), maxW: 880 });
    else A.text(ctx, ok ? `value = ${val}` : 'Error: the reply is a paragraph, not data', 64, 600, { size: F(24), weight: 700, color: LB.color(ok ? 'good' : 'bad'), maxW: 880 });
    S.when('ok', ready && ok, 'ding');
    S.when('fail', ready && !ok && t > 0.8, 'bad');
    S.when('catch', caught, 'warn');

    S.metric('format', mode === 'prose' ? 'Free text' : mode === 'schema' ? 'Schema set' : 'JSON', mode === 'prose' ? 'warn' : 'good');
    S.metric('valid', mode === 'prose' ? 'No schema' : mode === 'schema' ? '—' : caught ? 'Rejected' : ready || mode === 'json' ? 'Matches' : '…', caught || mode === 'prose' ? 'bad' : 'good');
    S.metric('read', mode === 'schema' || !ready ? '…' : ok ? 'Yes' : 'No', mode === 'schema' || !ready ? '' : ok ? 'good' : 'bad');
  }

  function controls(box, S) {
    const v = S.vars;
    reset(S);
    LB.seg(box, { label: 'Document', options: [['invoice', 'Invoice'], ['hotel', 'Booking'], ['ticket', 'Ticket']], value: v.doc, onchange: (x) => { v.doc = x; reset(S); } });
    LB.seg(box, { label: 'Schema', options: [['on', 'On'], ['off', 'Off']], value: v.schema, onchange: (x) => { v.schema = x; reset(S); } });
    LB.seg(box, { label: 'Model slips', options: [['no', 'No'], ['yes', 'Yes']], value: v.slip, onchange: (x) => { v.slip = x; reset(S); } });
    LB.btn(box, 'Run again', () => reset(S), 'primary');
  }

  LB.lesson({
    id: 'structured', module: 2, title: 'Structured output',
    blurb: 'How to get an answer your code can read, instead of a paragraph it has to guess at.',
    minutes: 4, level: 'Beginner',
    learn: ['Free text is for people; code needs fields', 'A schema tells the model the exact shape to return', 'Always validate the reply, and retry when it fails'],
    metrics: [{ k: 'format', label: 'Reply format' }, { k: 'valid', label: 'Matches schema' }, { k: 'read', label: 'Code can read it' }],
    steps: [
      { label: 'Free text', tag: 'problem', title: 'A friendly paragraph breaks your code', text: ['You ask for the invoice amount. The model answers like a person.', 'Your code wanted a number in a known place.'], learn: 0 },
      { label: 'Schema', tag: 'fix', title: 'Give it a schema', text: ['A schema lists the fields you want and the type of each.', 'You send it with the request.'],
        callout: { kind: 'key', text: 'A schema is a form. The model fills in the blanks.' }, learn: 1 },
      { label: 'JSON', tag: 'watch', title: 'The reply is data', text: ['Now the reply is JSON in exactly that shape.', 'One line of code reads the amount.'] },
      { label: 'Validate', tag: 'key', title: 'Check it, then retry', text: ['Models still slip: here the amount came back as words.', 'A validator catches it and your code asks again.'],
        callout: { kind: 'warn', text: 'Never trust a reply because it looks like JSON. Validate every time.' }, learn: 2 },
      { label: 'Try it', tag: 'try', title: 'Your turn', text: ['Turn the schema off and see what your code gets.', 'Turn it on, make the model slip, and watch the retry.'], try: true },
      { label: 'Recap', tag: 'recap', title: 'Structured output', text: ['<b>Schema:</b> the fields and types you want back.', '<b>JSON reply:</b> data your code reads directly.', '<b>Validate and retry:</b> the safety net.', 'Tool calling, next, is built on exactly this.'] },
    ],
    scene: { init, enter: reset, draw, controls },
  });
})();
