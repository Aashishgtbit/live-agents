/* Shared drawing helpers for the agent lessons (LB.ag). Plain text here is drawn with fillText, so underscores and
   carets in code and JSON are safe (SC.rich and SC.pill would turn them into sub/superscripts). */
(function () {
  'use strict';
  const SC = LB.sc;
  const A = (LB.ag = {});
  A.FILLS = ['s-blue', 's-green', 's-amber', 's-rose', 's-lilac'];

  A.width = (ctx, str, size, weight) => {
    ctx.font = LB.font(weight || 600, size, 'mono');
    return ctx.measureText(str).width;
  };
  /** plain text; o: size, weight, color, align, alpha, maxW (shrinks to fit) */
  A.text = (ctx, str, x, y, o = {}) => {
    let size = o.size || 24;
    if (o.maxW) {
      const w = A.width(ctx, str, size, o.weight);
      if (w > o.maxW) size *= o.maxW / w;
    }
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    ctx.font = LB.font(o.weight || 600, size, 'mono');
    ctx.fillStyle = o.color || LB.color('ink');
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
    const w = ctx.measureText(str).width;
    ctx.restore();
    return w;
  };
  /** a numbered marker: the order to read the parts of a scene in */
  A.badge = (ctx, x, y, n, o = {}) => {
    const a = o.alpha ?? 1, r = o.r || 15;
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = LB.color('ink'); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = LB.color('panel'); ctx.stroke();
    A.text(ctx, String(n), x, y + 1, { size: r * 1.15, weight: 700, align: 'center', color: LB.color('panel') });
    ctx.restore();
  };
  /** a section heading with its reading-order number */
  A.head = (ctx, n, str, x, y, size) => {
    A.badge(ctx, x + 13, y, n, { r: 13 });
    A.text(ctx, str, x + 36, y, { size, weight: 700, color: LB.color('ink-3'), maxW: 960 - x - 36 });
  };
  /** one labelled line in a card: label on the left, text, optional right-aligned note (o.right) */
  A.row = (ctx, x, y, w, h, label, str, o = {}) => {
    const a = o.alpha ?? 1;
    if (a <= 0.01) return;
    SC.card(ctx, x, y, w, h, { fill: o.fill, alpha: a, r: 10, lift: 3, lw: 2 });
    const size = Math.min(o.size || 19, h * 0.55), lw = label ? o.labW ?? 120 : 0, rw = o.right ? o.rightW || 90 : 0;
    if (label) A.text(ctx, label, x + 14, y + h / 2, { size: size * 0.8, weight: 700, color: LB.color('ink-3'), alpha: a, maxW: lw - 10 });
    A.text(ctx, str, x + 14 + lw, y + h / 2, { size, alpha: a, maxW: w - 28 - lw - rw, color: o.color });
    if (o.right) A.text(ctx, o.right, x + w - 14, y + h / 2, { size: size * 0.9, weight: 700, align: 'right', alpha: a, color: o.rightColor || LB.color('ink-2'), maxW: rw });
  };
  /** a short arrow pointing down, between two parts of a scene */
  A.down = (ctx, S, x, y0, y1, a = 1) => {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= a;
    SC.arrow(ctx, [[x, y0], [x, y1]], { lw: 4, head: 11, flow: S.time });
    ctx.restore();
  };
  /** a dashed empty slot with a line of grey text */
  A.ghost = (ctx, x, y, w, h, str, size, a = 1) => {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= a;
    LB.rrect(ctx, x, y, w, h, 10);
    ctx.setLineDash([7, 7]); ctx.lineWidth = 2; ctx.strokeStyle = LB.color('ink-3'); ctx.stroke();
    ctx.restore();
    A.text(ctx, str, x + w / 2, y + h / 2, { size, align: 'center', color: LB.color('ink-3'), maxW: w - 30, alpha: a });
  };
  /** a token chip, left edge at x, centred on y; returns its width */
  A.chip = (ctx, x, y, str, o = {}) => {
    const size = o.size || 24, w = A.width(ctx, str, size) + size * 0.8, h = size * 1.7, a = o.alpha ?? 1;
    if (a <= 0.01) return w;
    ctx.save();
    ctx.globalAlpha *= a;
    LB.rrect(ctx, x, y - h / 2, w, h, size * 0.35);
    ctx.fillStyle = o.fill || LB.color('s-blue');
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = o.stroke || LB.color('ink');
    ctx.stroke();
    A.text(ctx, str, x + w / 2, y + 1, { size, align: 'center', color: o.color });
    ctx.restore();
    return w;
  };
  /** wrapped row of chips; o: size, maxW, alpha(i), fill(i). Returns the y of the last row. */
  A.chips = (ctx, toks, x, y, o = {}) => {
    const size = o.size || 24, gap = size * 0.3, maxW = o.maxW || 880;
    let cx = x, cy = y;
    toks.forEach((t, i) => {
      const w = A.width(ctx, t, size) + size * 0.8;
      if (cx + w > x + maxW && cx > x) { cx = x; cy += size * 2.1; }
      A.chip(ctx, cx, cy, t, { size, alpha: o.alpha ? o.alpha(i) : 1, fill: o.fill ? o.fill(i) : LB.color(A.FILLS[i % A.FILLS.length]) });
      cx += w + gap;
    });
    return cy;
  };
  /** a titled card with centred lines of text that shrink to fit */
  A.note = (ctx, x, y, w, h, title, lines, o = {}) => {
    const a = o.alpha ?? 1;
    if (a <= 0.01) return;
    SC.card(ctx, x, y, w, h, { fill: o.fill, alpha: a, r: 14, lift: o.lift ?? 5 });
    // shrink the text when the lines would not fit the card (phones enlarge text)
    const rows = (lines || []).length * 1.4 + (title ? 1.35 : 0) + 0.9;
    const size = Math.min(o.size || 20, h / rows);
    let ty = y + size * 1.1;
    if (title) {
      A.text(ctx, title, x + 16, ty, { size: size * 0.8, weight: 700, color: LB.color('ink-3'), alpha: a, maxW: w - 32 });
      ty += size * 1.35;
    }
    (lines || []).forEach((s, i) => A.text(ctx, s, x + 16, ty + i * size * 1.4, { size, alpha: a, maxW: w - 32, color: o.color }));
  };
  /** rough tokeniser for the demos: short words are one token, long words split into pieces, other scripts
      break into syllable-sized pieces. Real tokenisers differ in detail; the proportions are similar. */
  A.tok = (str) => {
    const out = [];
    (String(str).match(/[A-Za-z]+|\d+|\p{L}\p{M}*|[^\s]/gu) || []).forEach((w) => {
      const n = /^[A-Za-z]+$/.test(w) && w.length > 7 ? 4 : /^\d+$/.test(w) && w.length > 3 ? 3 : 0;
      if (!n) out.push(w);
      else for (let i = 0; i < w.length; i += n) out.push(w.slice(i, i + n));
    });
    return out;
  };
  A.words = (str) => (String(str).trim().match(/\S+/g) || []).length;
  A.num = (n) => Math.round(n).toLocaleString('en-IN');
  /** text field for a "Your turn" box */
  A.input = (parent, label, value, oninput) => {
    const input = LB.h('input', { type: 'text', value, maxlength: 90, 'aria-label': label });
    input.addEventListener('input', () => oninput(input.value));
    parent.append(LB.h('label', { class: 'ag-field' }, LB.h('span', { class: 'lb-lab' }, label), input));
    return input;
  };
})();
