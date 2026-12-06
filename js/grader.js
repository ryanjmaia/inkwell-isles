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
  function normalize(pts) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const cx = mean(xs), cy = mean(ys);
    const s = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
    return pts.map(([x, y]) => [(x - cx) / s, (y - cy) / s]);
  }

  // How forgiving each practice stage is (Ghost Fade stage 0..3, and boss).
  const TOL = [
    { start: 0.42, shape: 0.11, line: 0.36 },   // trace
    { start: 0.38, shape: 0.10, line: 0.32 },   // dots
    { start: 0.34, shape: 0.095, line: 0.30 },  // start dot
    { start: 0.32, shape: 0.09, line: 0.28 },   // on my own / boss
  ];

  function grade(kidStrokes, model, stage) {
    const tol = TOL[Math.min(stage == null ? 3 : stage, 3)];
    const strokes = kidStrokes.filter((s) => s.length > 0);
    const kBox = LETTERS.bbox(strokes);
    const mBox = model.box;
    const inkLen = strokes.reduce((s, st) => s + pathLen(st), 0);
    const modelLen = model.strokes.reduce((s, st) => s + pathLen(st), 0);
    if (!strokes.length || inkLen < modelLen * 0.25) {
      return { ok: false, tooSmall: true, stars: 0, checks: [], tips: ['tooSmall'] };
    }
    const dx = mBox.cx - kBox.cx;
    const shifted = strokes.map((s) => s.map(([x, y]) => [x + dx, y]));

    // 1. Start spot
    const s0 = shifted[0][0], m0 = model.strokes[0][0];
    const startD = Math.hypot(s0[0] - m0[0], s0[1] - m0[1]);
    const startOk = startD <= tol.start;

    // 2. Direction / stroke order
    const K = resample(shifted, N), M = resample(model.strokes, N);
    const fwd = seqDist(K, M);
    const rev = seqDist(K.slice().reverse(), M);
    const dirOk = fwd < 0.22 || fwd <= rev * 0.8;

    // 3. Shape (size-free, order-free)
    const shapeD = chamfer(normalize(K), normalize(M));
    // Where the letter finishes (tells g from q, u from w, t from l).
    const lastK = shifted[shifted.length - 1], lastM = model.strokes[model.strokes.length - 1];
    const e0 = lastK[lastK.length - 1], e1 = lastM[lastM.length - 1];
    const endD = Math.hypot(e0[0] - e1[0], e0[1] - e1[1]);
    const shapeOk = shapeD <= tol.shape && endD <= tol.start * 1.15;
    // Stroke count: an extra stroke (like a missing dot) is a shape issue too.
    const strokeCountOk = strokes.length === model.strokes.length ||
      (model.strokes.length === 1 && strokes.length <= 2 && shapeOk);

    // 4. Sits on the lines (top and bottom in the right place)
    const topD = kBox.y0 - mBox.y0;    // + means too low / too short
    const botD = kBox.y1 - mBox.y1;    // + means hangs below
    const lineOk = Math.abs(topD) <= tol.line && Math.abs(botD) <= tol.line * 0.85;

    const checks = [
      { key: 'start', ok: startOk },
      { key: 'direction', ok: dirOk },
      { key: 'shape', ok: shapeOk && strokeCountOk },
      { key: 'line', ok: lineOk },
    ];
    const passed = checks.filter((c) => c.ok).length;
    const stars = passed === 4 ? 3 : passed === 3 ? 2 : passed === 2 ? 1 : 0;

    const tips = [];
    if (!startOk) tips.push('start');
    if (!dirOk) tips.push('direction');
    if (!(shapeOk && strokeCountOk)) tips.push(strokes.length < model.strokes.length ? 'missingStroke' : 'shape');
    if (!lineOk) {
      if (botD < -tol.line * 0.85) tips.push('lineTouchBase');
      else if (botD > tol.line * 0.85) tips.push('lineTooLow');
      else if (topD < -tol.line) tips.push('lineTooTall');
      else tips.push('lineTooShort');
    }
    return { ok: stars >= 2 && checks[2].ok, stars, checks, tips, detail: { startD, endD, fwd, rev, shapeD, topD, botD } };
  }

  window.GRADER = { grade, resample };
})();
