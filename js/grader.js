// Grades a child's strokes against a letter model. Everything is in line units
// (see letters.js). Horizontal position on the paper does not matter, so the
// child's letter is slid sideways to line up with the model before comparing.
// Vertical position DOES matter: that is the "sits on the line" check.

(function () {
  const N = 48;

  function pathLen(pts) {
    let d = 0;
    for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return d;
  }
  // Resample a list of strokes (in drawing order) into n evenly spaced points.
  // Pen lifts are bridged, so stroke order still shows up in the result.
  function resample(strokes, n) {
    const pts = [].concat(...strokes);
    if (pts.length === 1) return Array.from({ length: n }, () => pts[0].slice());
    const L = pathLen(pts);
    if (L === 0) return Array.from({ length: n }, () => pts[0].slice());
    const step = L / (n - 1);
    const out = [pts[0].slice()];
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      let a = pts[i - 1], b = pts[i];
      let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (acc + d >= step && out.length < n) {
        const k = (step - acc) / d;
        const q = [a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])];
        out.push(q);
        a = q; d = Math.hypot(b[0] - a[0], b[1] - a[1]); acc = 0;
      }
      acc += d;
    }
    while (out.length < n) out.push(pts[pts.length - 1].slice());
    return out;
  }
  const mean = (arr) => arr.reduce((s, v) => s + v, 0) / arr.length;
  function seqDist(a, b) { return mean(a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]))); }
  // Symmetric chamfer distance: order-free shape comparison.
  function chamfer(a, b) {
    const one = (p, q) => mean(p.map((x) => Math.min(...q.map((y) => Math.hypot(x[0] - y[0], x[1] - y[1])))));
    return Math.max(one(a, b), one(b, a));
  }
  function normalizeAxes(pts) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    const w = Math.max(Math.max(...xs) - x0, 0.25), h = Math.max(Math.max(...ys) - y0, 0.25);
    return pts.map(([x, y]) => [(x - x0) / w, (y - y0) / h]);
  }
  function normalize(pts) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const cx = mean(xs), cy = mean(ys);
    const s = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
    return pts.map(([x, y]) => [(x - cx) / s, (y - cy) / s]);
  }

  // Each check is scored 0..1 between a "great" distance and a "miss" distance
  // (in line units, where 1 unit = the height of a small letter).
  // 'easy' is for tracing with a guide; 'strict' is for writing on your own.
  const LEVELS = {
    easy:   { start: [0.22, 0.62], shape: [0.055, 0.15], end: [0.26, 0.70], line: [0.17, 0.52], aspect: [0.35, 1.0] },
    strict: { start: [0.15, 0.50], shape: [0.042, 0.12], end: [0.18, 0.55], line: [0.12, 0.42], aspect: [0.28, 0.85] },
  };
  const WEIGHTS = { start: 0.2, direction: 0.25, shape: 0.3, line: 0.25 };
  const ramp = (d, [good, bad]) => Math.max(0, Math.min(1, 1 - (d - good) / (bad - good)));

  // Returns a 0..100 score plus which parts need work.
  function grade(kidStrokes, model, level) {
    const L = LEVELS[level === 'easy' ? 'easy' : 'strict'];
    const strokes = kidStrokes.filter((s) => s.length > 0);
    const inkLen = strokes.reduce((s, st) => s + pathLen(st), 0);
    const modelLen = model.strokes.reduce((s, st) => s + pathLen(st), 0);
    if (!strokes.length || inkLen < modelLen * 0.3) {
      return { ok: false, score: 0, stars: 0, checks: [], tips: ['tooSmall'] };
    }
    const kBox = LETTERS.bbox(strokes), mBox = model.box;
    const dx = mBox.cx - kBox.cx;
    const shifted = strokes.map((s) => s.map(([x, y]) => [x + dx, y]));

    // 1. Start spot
    const s0 = shifted[0][0], m0 = model.strokes[0][0];
    const startD = Math.hypot(s0[0] - m0[0], s0[1] - m0[1]);
    const startS = ramp(startD, L.start);

    // 2. Direction and stroke order
    const K = resample(shifted, N), M = resample(model.strokes, N);
    const fwd = seqDist(K, M), rev = seqDist(K.slice().reverse(), M);
    const dirS = (fwd < 0.18 || fwd <= rev * 0.75) ? 1 : fwd <= rev ? 0.4 : 0;

    // 3. Shape: outline match (size-free) plus where the letter ends
    // Outline match with width and height stretched to fit, so a round or
    // slightly wide letter still matches; a separate gentle check on how
    // wide vs tall it is catches letters that are squashed flat.
    const shapeD = chamfer(normalizeAxes(K), normalizeAxes(M));
    const aspect = (b) => Math.max(b.w, 0.15) / Math.max(b.h, 0.15);
    const aspD = Math.abs(Math.log(aspect(kBox) / aspect(mBox)));
    const lastK = shifted[shifted.length - 1], lastM = model.strokes[model.strokes.length - 1];
    const e0 = lastK[lastK.length - 1], e1 = lastM[lastM.length - 1];
    const endD = Math.hypot(e0[0] - e1[0], e0[1] - e1[1]);
    // A closed letter (o) ends where it starts, so its end point says nothing new.
    // ...but it must close up: the pen should finish near where it began.
    const k0 = shifted[0][0], closeD = Math.hypot(e0[0] - k0[0], e0[1] - k0[1]);
    let shapeS = model.closed ? Math.min(ramp(shapeD, L.shape), ramp(closeD, [0.3, 0.7])) : Math.min(ramp(shapeD, L.shape), ramp(endD, L.end));
    shapeS *= 0.6 + 0.4 * ramp(aspD, L.aspect);
    const missing = strokes.length < model.strokes.length;
    if (missing) shapeS *= 0.5;
    else if (strokes.length > model.strokes.length + 1) shapeS *= 0.7;

    // 4. Size and position on the lines
    const topD = kBox.y0 - mBox.y0, botD = kBox.y1 - mBox.y1;
    const lineS = ramp(Math.max(Math.abs(topD), Math.abs(botD) * 1.15), L.line);

    const parts = { start: startS, direction: dirS, shape: shapeS, line: lineS };
    let score = Math.round(100 * Object.keys(WEIGHTS).reduce((t, k) => t + WEIGHTS[k] * parts[k], 0));
    if (shapeS < 0.3) score = Math.min(score, 60);   // looks like a different letter
    const checks = Object.keys(WEIGHTS).map((k) => ({ key: k, ok: parts[k] >= 0.65, value: parts[k] }));
    const stars = score >= 90 ? 3 : score >= 80 ? 2 : score >= 65 ? 1 : 0;

    // Tips, worst problem first
    const tips = [];
    const order = Object.keys(parts).sort((a, b) => parts[a] - parts[b]);
    for (const k of order) {
      if (parts[k] >= 0.65) continue;
      if (k === 'start') tips.push('start');
      if (k === 'direction') tips.push('direction');
      if (k === 'shape') tips.push(missing ? 'missingStroke' : 'shape');
      if (k === 'line') {
        if (botD < -0.15) tips.push('lineTouchBase');
        else if (botD > 0.15) tips.push('lineTooLow');
        else if (topD < -0.15) tips.push('lineTooTall');
        else tips.push('lineTooShort');
      }
    }
    const pass = (level === 'easy' ? 70 : 78) + (window.GRADER_PASS_SHIFT || 0);
    return { ok: score >= pass, score, stars, checks, tips,
      detail: { startD, endD, fwd, rev, shapeD, aspD, topD, botD }, parts };
  }

  // Split a line of writing into letters. Kids write left to right, so strokes
  // are taken in the order they were drawn: each long stroke starts a new letter
  // unless it mostly overlaps the letter before (a pen lift inside an "a").
  // Short marks (an i's dot, a t's cross) join whichever letter they sit over,
  // even when they're added at the end. Touching letters still split apart.
  function splitLetters(strokes) {
    const groups = [];
    strokes.forEach((s, i) => {
      const xs = s.map((p) => p[0]);
      const it = { i, s, x0: Math.min(...xs), x1: Math.max(...xs), len: pathLen(s) };
      const cx = (it.x0 + it.x1) / 2;
      if (it.len < 0.8) {
        // Dot or cross: attach to the letter it sits over, nearest first.
        let best = null, bestD = Infinity;
        groups.forEach((g) => {
          const d = cx < g.x0 ? g.x0 - cx : cx > g.x1 ? cx - g.x1 : 0;
          if (d < bestD) { bestD = d; best = g; }
        });
        if (best && bestD < 0.25) { best.items.push(it); best.x0 = Math.min(best.x0, it.x0); best.x1 = Math.max(best.x1, it.x1); return; }
      } else {
        const last = groups[groups.length - 1];
        if (last) {
          // Stays within the letter before (pen lift mid-letter) -> same letter.
          // Reaches well past it (the next letter, even touching) -> new letter.
          if (it.x0 < last.x1 + 0.1 && it.x1 < last.x1 + 0.25 && it.x0 > last.x0 - 0.25) {
            last.items.push(it); last.x0 = Math.min(last.x0, it.x0); last.x1 = Math.max(last.x1, it.x1); return;
          }
        }
      }
      groups.push({ x0: it.x0, x1: it.x1, items: [it] });
    });
    return groups.sort((a, b) => a.x0 - b.x0)
      .map((g) => ({ x0: g.x0, x1: g.x1, strokes: g.items.sort((a, b) => a.i - b.i).map((it) => it.s) }));
  }

  window.GRADER = { grade, splitLetters, resample };
})();
