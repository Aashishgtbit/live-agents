/* Scene helpers. Every lesson scene draws in a fixed world of 1000 x 700 units; the player scales it to the stage.
   Style: pastel fills, 2.5-unit ink outlines, a small offset "lift" shadow, mono labels.
   Rich text markup (used by rich, pill, label): H_2O, CO_2, 10^23, cm^3, m^-3, _{12}C, Na^+, Cl^-, x_{A}. */
(function () {
  'use strict';
  const SC = (LB.sc = {});
  const C = (k) => LB.color(k);
  SC.INK = 2.5;

  /* ---------- rich text ---------- */
  function runs(str) {
    const out = [];
    const s = String(str);
    let i = 0, buf = '';
    const push = (t, kind) => { if (t) out.push({ t, k: kind }); };
    while (i < s.length) {
      const ch = s[i];
      if ((ch === '_' || ch === '^') && i + 1 < s.length) {
        push(buf, 'n'); buf = '';
        const kind = ch === '_' ? 'sub' : 'sup';
        let t = '';
        if (s[i + 1] === '{') {
          const j = s.indexOf('}', i + 2);
          t = s.slice(i + 2, j < 0 ? s.length : j);
          i = j < 0 ? s.length : j + 1;
        } else {
          let j = i + 1;
          if (s[j] === '-' || s[j] === '+') j++;
          while (j < s.length && /[0-9]/.test(s[j])) j++;
          if (j === i + 1) j = i + 2;
          t = s.slice(i + 1, j);
          i = j;
        }
        push(t.replace(/-/g, '−'), kind);
        continue;
      }
      buf += ch;
      i++;
    }
    push(buf, 'n');
    return out;
  }
  function fontFor(o, kind) {
    const size = o.size || 26;
    const px = kind === 'n' ? size : Math.round(size * 0.68);
    return LB.font(o.weight || 600, px, o.fam || 'mono');
  }
  /** width of rich text in world units */
  SC.measure = (ctx, str, o = {}) => {
    let w = 0;
    for (const r of runs(str)) { ctx.font = fontFor(o, r.k); w += ctx.measureText(r.t).width; }
    return w;
  };
  /** draw rich text; o: {size, weight, color, align: left|center|right, fam: mono|ui|body} ; y is the middle line */
  SC.rich = (ctx, str, x, y, o = {}) => {
    const size = o.size || 26;
    const w = SC.measure(ctx, str, o);
    let cx = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
    ctx.fillStyle = o.color || C('ink');
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const r of runs(str)) {
      ctx.font = fontFor(o, r.k);
      const dy = r.k === 'sub' ? size * 0.3 : r.k === 'sup' ? -size * 0.32 : 0;
      ctx.fillText(r.t, cx, y + dy);
      cx += ctx.measureText(r.t).width;
    }
    return w;
  };
  SC.label = SC.rich;

  /* ---------- shapes ---------- */
  /** card with ink outline and a lift shadow. o: {fill, stroke, r, lift, lw, alpha} */
  SC.card = (ctx, x, y, w, h, o = {}) => {
    const r = o.r ?? 14, lift = o.lift ?? 5;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (lift) {
      LB.rrect(ctx, x, y + lift, w, h, r);
      ctx.fillStyle = C('lift');
      ctx.globalAlpha *= 0.9;
      ctx.fill();
      ctx.globalAlpha /= 0.9;
    }
    LB.rrect(ctx, x, y, w, h, r);
    // paint an opaque base first so a see-through fill never shows the lift shadow behind it
    ctx.fillStyle = C('panel');
    ctx.fill();
    ctx.fillStyle = o.fill || C('panel');
    ctx.fill();
    ctx.lineWidth = o.lw ?? SC.INK;
    ctx.strokeStyle = o.stroke || C('ink');
    ctx.stroke();
    ctx.restore();
  };

  const PILL = {
    plain: ['panel', 'ink', 'ink'],
    good: ['good-soft', 'good', 'good'],
    bad: ['bad-soft', 'bad', 'bad'],
    warn: ['warn-soft', 'warn', 'warn'],
    info: ['info-soft', 'info', 'info'],
    accent: ['accent', 'accent', 'accent-ink'],
    lilac: ['s-lilac', 'ink', 'ink'],
  };
  /** status pill centred at (x, y). o: {kind, size, alpha (0..1, also pops the scale), icon: check|cross|warn|dot, align} -> {w, h} */
  SC.pill = (ctx, x, y, str, o = {}) => {
    const a = o.alpha ?? 1;
    if (a <= 0.01) return { w: 0, h: 0 };
    const [bg, bd, fg] = PILL[o.kind || 'plain'];
    const size = o.size || 24;
    const tw = SC.measure(ctx, str, { size, weight: 600 });
    const ic = o.icon ? size * 1.05 : 0;
    const w = tw + size * 1.2 + ic, hh = size * 1.75;
    const s = 0.82 + 0.18 * LB.easeOut(a);
    const left = o.align === 'left' ? x : x - w / 2;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(left + w / 2, y);
    ctx.scale(s, s);
    ctx.translate(-w / 2, 0);
    LB.rrect(ctx, 0, -hh / 2 + 3, w, hh, hh / 2);
    ctx.fillStyle = C('lift');
    ctx.globalAlpha *= 0.85;
    ctx.fill();
    ctx.globalAlpha /= 0.85;
    LB.rrect(ctx, 0, -hh / 2, w, hh, hh / 2);
    ctx.fillStyle = C(bg);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = C(bd);
    ctx.stroke();
    let tx = size * 0.6;
    if (o.icon) {
      SC.icon(ctx, o.icon, tx + size * 0.38, 0, size * 0.42, C(fg));
      tx += ic;
    }
    SC.rich(ctx, str, tx, 0, { size, color: C(fg), weight: 600 });
    ctx.restore();
    return { w, h: hh };
  };

  /** small icons: check, cross, warn, dot, arrow */
  SC.icon = (ctx, kind, x, y, r, color) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(2, r * 0.32);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (kind === 'check') { ctx.moveTo(x - r * 0.75, y); ctx.lineTo(x - r * 0.2, y + r * 0.6); ctx.lineTo(x + r * 0.8, y - r * 0.6); ctx.stroke(); }
    else if (kind === 'cross') { ctx.moveTo(x - r * 0.6, y - r * 0.6); ctx.lineTo(x + r * 0.6, y + r * 0.6); ctx.moveTo(x + r * 0.6, y - r * 0.6); ctx.lineTo(x - r * 0.6, y + r * 0.6); ctx.stroke(); }
    else if (kind === 'warn') {
      ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8); ctx.lineTo(x - r, y + r * 0.8); ctx.closePath(); ctx.lineWidth = Math.max(1.5, r * 0.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - r * 0.3); ctx.lineTo(x, y + r * 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y + r * 0.52, r * 0.1, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'dot') { ctx.arc(x, y, r * 0.5, 0, Math.PI * 2); ctx.fill(); }
    else if (kind === 'arrow') { ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x + r * 0.3, y - r * 0.6); ctx.lineTo(x + r, y); ctx.lineTo(x + r * 0.3, y + r * 0.6); ctx.stroke(); }
    ctx.restore();
  };

  /** arrow along a polyline. o: {color, lw, head (size, 0 for none), dash, flow: t (moving dashes), progress 0..1 (draw only that much)} */
  SC.arrow = (ctx, pts, o = {}) => {
    if (pts.length < 2) return;
    const color = o.color || C('ink');
    const prog = o.progress ?? 1;
    if (prog <= 0) return;
    let total = 0;
    const seg = [];
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push(l);
      total += l;
    }
    let left = total * prog;
    const path = [pts[0]];
    for (let i = 1; i < pts.length && left > 0; i++) {
      const l = seg[i - 1];
      if (left >= l) { path.push(pts[i]); left -= l; }
      else {
        const f = left / l;
        path.push([LB.lerp(pts[i - 1][0], pts[i][0], f), LB.lerp(pts[i - 1][1], pts[i][1], f)]);
        left = 0;
      }
    }
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = o.lw || 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (o.dash || o.flow != null) {
      ctx.setLineDash(o.dash || [10, 9]);
      if (o.flow != null) ctx.lineDashOffset = -o.flow * 40;
    }
    ctx.beginPath();
    ctx.moveTo(path[0][0], path[0][1]);
    for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0], path[i][1]);
    ctx.stroke();
    ctx.setLineDash([]);
    const head = o.head ?? 14;
    if (head && prog >= 1) {
      const [ax, ay] = path[path.length - 2], [bx, by] = path[path.length - 1];
      const ang = Math.atan2(by - ay, bx - ax);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx - head * Math.cos(ang - 0.45), by - head * Math.sin(ang - 0.45));
      ctx.lineTo(bx - head * Math.cos(ang + 0.45), by - head * Math.sin(ang + 0.45));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  /* ---------- lab objects ---------- */
  /** digital balance: pan centred at x, top of the body at y. reading is a string ("120.80 g"). o: {w, unit, tint} */
  SC.balance = (ctx, x, y, reading, o = {}) => {
    const w = o.w || 300, hh = w * 0.3;
    // pan
    ctx.save();
    ctx.fillStyle = C('s-grey');
    ctx.strokeStyle = C('ink');
    ctx.lineWidth = SC.INK;
    LB.rrect(ctx, x - w * 0.36, y - 16, w * 0.72, 12, 6);
    ctx.fill(); ctx.stroke();
    ctx.fillRect(x - 6, y - 4, 12, 6);
    ctx.restore();
    SC.card(ctx, x - w / 2, y, w, hh, { fill: C('s-grey'), r: 16 });
    // display
    const dw = w * 0.62, dh = hh * 0.5;
    ctx.save();
    LB.rrect(ctx, x - dw / 2, y + hh * 0.25, dw, dh, 8);
    ctx.fillStyle = '#0f1a14';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = C('ink');
    ctx.stroke();
    ctx.font = LB.font(600, Math.round(dh * 0.58), 'mono');
    ctx.fillStyle = o.tint || '#7cf0a8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(reading, x, y + hh * 0.5 + 1);
    ctx.restore();
  };

  /** beaker: (x, y) = top-left of the glass. o: {level 0..1, liquid, marks: count, label, lip} */
  SC.beaker = (ctx, x, y, w, h, o = {}) => {
    ctx.save();
    const lvl = LB.clamp(o.level ?? 0, 0, 1);
    if (h * lvl > 3) {
      const ly = y + h - h * lvl;
      ctx.fillStyle = o.liquid || C('s-water');
      ctx.globalAlpha = o.liquidAlpha ?? 0.75;
      LB.rrect(ctx, x + 2, ly, w - 4, y + h - ly - 2, 10);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = C('s-glass');
    LB.rrect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.lineWidth = SC.INK;
    ctx.strokeStyle = C('ink');
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 4);
    ctx.lineTo(x, y + 6);
    ctx.lineTo(x, y + h - 12);
    ctx.quadraticCurveTo(x, y + h, x + 12, y + h);
    ctx.lineTo(x + w - 12, y + h);
    ctx.quadraticCurveTo(x + w, y + h, x + w, y + h - 12);
    ctx.lineTo(x + w, y);
    ctx.stroke();
    if (o.marks) {
      ctx.lineWidth = 2;
      for (let i = 1; i <= o.marks; i++) {
        const my = y + h - (h * 0.85 * i) / o.marks;
        ctx.beginPath();
        ctx.moveTo(x + 6, my);
        ctx.lineTo(x + (i % 2 ? 22 : 34), my);
        ctx.stroke();
      }
    }
    ctx.restore();
    if (o.label) SC.rich(ctx, o.label, x + w / 2, y + h + 26, { size: 22, align: 'center', color: C('ink-2') });
  };

  /** thermometer: centre line x, from top to bottom (bulb centre). value in °C. o: {min, max, ticks, label} */
  SC.thermometer = (ctx, x, top, bottom, value, o = {}) => {
    const min = o.min ?? -20, max = o.max ?? 120;
    const yOf = (v) => LB.lerp(bottom - 22, top + 10, (v - min) / (max - min));
    ctx.save();
    ctx.lineWidth = SC.INK;
    ctx.strokeStyle = C('ink');
    ctx.fillStyle = C('panel');
    LB.rrect(ctx, x - 12, top, 24, bottom - top, 12);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, bottom, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e0433b';
    ctx.beginPath(); ctx.arc(x, bottom, 15, 0, Math.PI * 2); ctx.fill();
    const vy = yOf(LB.clamp(value, min, max));
    ctx.fillRect(x - 5, vy, 10, bottom - vy);
    const step = o.ticks || 20;
    ctx.fillStyle = C('ink-3');
    ctx.font = LB.font(500, 18, 'mono');
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let v = Math.ceil(min / step) * step; v <= max; v += step) {
      const yy = yOf(v);
      ctx.fillRect(x - 20, yy - 1, 7, 2);
      ctx.fillText(String(v).replace('-', '−'), x - 26, yy);
    }
    ctx.restore();
  };

  /** Bunsen burner / gas stove flame: base centre (x, y). o: {on 0..1, color (flame tint hex), t, h} */
  SC.burner = (ctx, x, y, o = {}) => {
    const on = o.on ?? 1, t = o.t || 0, fh = (o.h || 110) * on;
    ctx.save();
    SC.card(ctx, x - 60, y, 120, 20, { fill: C('s-grey'), r: 6, lift: 3 });
    ctx.fillStyle = C('s-grey');
    ctx.strokeStyle = C('ink');
    ctx.lineWidth = SC.INK;
    ctx.fillRect(x - 14, y - 70, 28, 70);
    ctx.strokeRect(x - 14, y - 70, 28, 70);
    if (fh > 2) {
      const tint = o.color || '#3f7bff';
      for (let L = 0; L < 3; L++) {
        const hh = fh * (1 - L * 0.22) * (1 + 0.06 * Math.sin(t * 11 + L * 2));
        const w = 34 - L * 8;
        const sway = Math.sin(t * 4 + L) * 3;
        ctx.beginPath();
        ctx.moveTo(x - w / 2, y - 70);
        ctx.bezierCurveTo(x - w / 2, y - 70 - hh * 0.5, x + sway - w * 0.15, y - 70 - hh * 0.8, x + sway, y - 70 - hh);
        ctx.bezierCurveTo(x + sway + w * 0.15, y - 70 - hh * 0.8, x + w / 2, y - 70 - hh * 0.5, x + w / 2, y - 70);
        ctx.closePath();
        ctx.fillStyle = LB.alpha(L === 2 ? '#bcd6ff' : tint, L === 0 ? 0.45 : 0.7);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  /** pick n distinct, well spread random points inside a rect (for particle scenes) */
  SC.scatter = (n, x, y, w, h, minD, seed = 1) => {
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pts = [];
    let tries = 0;
    while (pts.length < n && tries < n * 400) {
      tries++;
      const p = [x + rnd() * w, y + rnd() * h];
      if (pts.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) >= minD)) pts.push(p);
    }
    while (pts.length < n) pts.push([x + rnd() * w, y + rnd() * h]);
    return pts;
  };
})();
