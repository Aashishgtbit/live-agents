# Writing a lesson for the Unit 1 lesson player

The unit is a set of short lessons. Each lesson is **one animated scene** that changes as the student steps
through **7–10 steps**. A step has a tiny amount of text; the scene does the explaining.
Model lesson: `lessons/11-states.js`. Read it first and follow its shape.

## Files

- One lesson = one file `lessons/<module><order>-<id>.js` (for example `lessons/31-conservation.js`).
- Optional lesson CSS: `css/<module><order>-<id>.css` (rarely needed; scenes are canvas).
- Do **not** edit `js/player.js`, `js/scene.js`, `js/kit.js`, `js/course.js`, `css/app.css`, `template.html`, `build.py`
  or anyone else's lesson. If you need a helper, write it inside your own file.
- The lesson `id` must match the id listed in `js/course.js`.

## Lesson definition

```js
(function () {
  'use strict';
  const SC = LB.sc;
  LB.lesson({
    id: 'conservation', module: 3, title: 'Nothing disappears',
    blurb: 'One sentence: the everyday question this lesson answers.',
    minutes: 5, level: 'Beginner',
    learn: ['3–4 short outcomes, each ticked by a step'],
    metrics: [{ k: 'mass', label: 'Balance reads' }, ...],      // 2–4 live status chips above the stage
    steps: [
      {
        label: 'Sealed',            // 1–2 words, shown in the timeline and on the Next button
        tag: 'setup',               // setup | watch | problem | key | fix | life | try | recap
        title: 'Seal the bottle and weigh it',
        text: ['Short sentence.', 'Another short sentence.'],   // at most ~45 words in total
        callout: { kind: 'key', text: '...' },                  // optional, one: key | warn | life | formula
        changes: [['up', '...'], ['down', '...']],              // optional "What changes": up | down | info | warn
        metrics: { mass: '120.0 g', open: ['No', 'bad'] },      // optional static chip values (kind: good|bad|warn)
        learn: 0,                                                // optional: ticks learn[0] from this step on
        try: true,                                               // only on the "Your turn" step
      },
    ],
    scene: { init(S) {}, enter(S, i, prev) {}, draw(ctx, S) {}, controls(box, S) {}, pointer(type, x, y, S) {} },
  });
})();
```

### The scene

- Draw in a fixed **world of 1000 × 700** units. The player scales it to the screen (on a phone, about 0.37 px per unit).
- `draw(ctx, S)` runs every frame. Read `S.step` (0-based) and decide what the picture should look like for that
  step; never assume the previous step was shown (students jump around the timeline).
- Smooth everything with the helpers, so steps animate into each other:
  - `S.ease(key, target, rate)` — eases a number toward a target (positions, levels, colours via mix).
  - `S.approach(key, target, speed)` — linear approach (temperatures, counters).
  - `S.pop(key, on)` — 0..1 for things appearing (pass it as `alpha` to `SC.pill`).
  - `S.at(t0, dur)` — 0..1 progress of a timed sequence inside the step (`S.t` = seconds since the step began).
  - `S.snap` is true for one frame when the player jumps; eased values then land on their targets immediately.
- `S.metric(k, html, kind)` sets a live status chip from the scene (overrides the step's static value).
- `S.vars` is yours for scene state. `init(S)` runs once per lesson visit; `enter(S, i, prev)` runs on every step change.
- Text sizes: always `S.fs(n)` (it enlarges text on small screens). Main labels 24–34, small notes ≥ 18.
- `try: true` step: the player shows a "Your turn" box under the stage and calls `controls(box, S)` once to fill it
  (`LB.slider`, `LB.seg`, `LB.btn`, `LB.h`). Keep the controls' values in `S.vars` and draw from them.
- `pointer(type, x, y, S)` gets world coordinates (`type` = down | drag | up | hover). Return `'pointer'` or `'grab'`
  from hover for the cursor, `false` from down to ignore. Use it only where dragging helps.

### Drawing helpers

- `SC.rich(ctx, 'H_2O + CO_2, 10^23, cm^3, Na^+', x, y, {size, weight, color, align})` — text with sub/superscripts.
- `SC.pill(ctx, x, y, text, {kind: plain|good|bad|warn|info|accent|lilac, icon: check|cross|warn|dot, size, alpha})`
  — status callouts on the stage, like "same mass" or "CO_2 escapes".
- `SC.card(ctx, x, y, w, h, {fill, r, lift})` — outlined object with a lift shadow.
- `SC.arrow(ctx, [[x,y],...], {color, lw, head, flow: S.time, progress})` — arrows, moving dashed flows.
- `SC.balance(ctx, x, y, '120.0 g')`, `SC.beaker(...)`, `SC.thermometer(...)`, `SC.burner(...)`, `SC.icon(...)`.
- Atoms and molecules: `LB.atom(ctx, x, y, r, 'O')`, `LB.molecule(ctx, x, y, 'H2O', size, angle)`, `LB.MOL`.
- Colours: `LB.color('ink' | 'ink-2' | 'ink-3' | 'panel' | 'rule' | 'accent' | 'good' | 'bad' | 'warn' | 'info' | 'live')`,
  scene fills `LB.color('s-blue' | 's-green' | 's-amber' | 's-rose' | 's-lilac' | 's-grey' | 's-glass' | 's-water')`.
  These follow light and dark mode. Use fixed colours only for real-world colours (a flame, copper, an atom).
- Numbers: `LB.fix`, `LB.sig`, `LB.sci` (HTML), `LB.molarMass('C6H12O6')`, `LB.EL` (atomic masses).

## Sound

All sounds are synthesised in `js/sound.js` (no audio files). The player already plays, for every lesson:
a tick on Next, a softer tick on Back, a whoosh when the lesson changes, a pop when anything appears through
`S.pop(...)`, a rising or falling tone when a status chip turns good / bad / warn, clicks and slider ticks in the
"Your turn" box, a chime on the try step and a fanfare when a lesson is finished. **Do not add those again.**

Your job in a scene is the sound of the *event itself*. Call these from `draw(ctx, S)`:

- `S.cue(key, t0, name, opts)` — play once when the step clock passes `t0` seconds (match the animation's `S.at` timing).
- `S.when(key, condition, name, opts)` — play once each time `condition` turns from false to true
  (a weight lands, the beam levels, a chip turns balanced, a molecule forms).
- `S.sfx(name, opts)` — play now; use `opts.gap` (seconds) to rate-limit anything that can fire every frame.
- `S.ambient(name, level 0..1)` — a continuous sound for as long as you keep calling it each frame (a flame burning,
  water boiling, a reaction fizzing). It fades out by itself when you stop calling it.
- `opts`: `{ vol: 0..2 (default 1), gap: seconds, delay: seconds }`.

One-shot names: `tick back click slide type pop good bad warn chime ding success whoosh whooshDown hiss fizz bang
ignite clunk clink thud beep drip splash pour bubbles whistle zap crack swish count`.
Ambient names: `flame hum boil simmer fizz sizzle bubbling gas tick`.

Guidelines: sound the real-world event the student is watching (vinegar fizzing, a hydrogen "pop", a flame catching,
a weight clunking onto a pan, a balance beeping when it settles, water pouring, digits ticking as a number counts).
Keep it sparse: one or two event sounds per step, plus an ambient only while a process is visibly running.
`ding` is for a correct result (balanced, solved); `bad` for an impossible one. Never play sounds every frame
without a `gap`. Lesson 1 (`lessons/11-states.js`, search for "sounds:") is the model.

To check sounds in tests: `LB.audio.unlock()`, step through, then read `LB.audio.history` (one-shots, newest last)
and `LB.audio.ambientsHeard` (a Set of ambient names requested).

## Writing rules

- **Practical first.** Open every lesson with a real situation a student has seen: the kitchen, a medicine strip,
  a fertiliser bag, a gas stove, a jeweller's balance. Give the textbook idea a name only after the scene shows it.
- **Minimal theory.** One idea per step. Two or three short sentences. Plain words. One callout at most.
- **Every number must be correct.** Check arithmetic with python3. When a step replays an NCERT example,
  use the textbook's numbers; if the book has a misprint, use the correct value.
- Write fresh sentences; do not copy the textbook's wording. No emoji.
- Last two steps: a `try` step with real controls, then a `recap` step listing the 3–4 takeaways.

## Check your lesson

```bash
python3 chemistry11/unit1/build.py --out /tmp/u1-mine.html
node tools/shoot.mjs /tmp/u1-mine.html --w 1440 --h 900 --out /tmp/shots --shot ".stage-card|LB.player.go('conservation',0)|2500"
node tools/shoot.mjs /tmp/u1-mine.html --w 390 --h 844 --dark --out /tmp/shots --shot ".stage-card|LB.player.go('conservation',3)|2500"
```

`LB.player.go(id, stepIndex)` jumps to a step. Look at every step on desktop, and a few on phone (390) and dark.
Fix every console error from your file. Do not run `build.py` without `--out`, and do not use the shared browser pane.
