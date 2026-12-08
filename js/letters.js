// Letter models, in "line units":
//   y = 0 top line, y = 1 dashed midline, y = 2 baseline, y = 3 bottom of descenders.
//   x runs from 0 to about 1.3.
// Each letter is a list of strokes; each stroke is a list of [x, y] points in the
// order a child should draw them. Shapes follow Handwriting Without Tears style:
// vertical print with "Magic c" letters, and simple vertical cursive.

(function () {
  const TAU = Math.PI * 2;

  // Points on an ellipse. On screen y points down, so a DECREASING angle moves
  // counterclockwise, which is the "Magic c" direction.
  function arc(cx, cy, rx, ry, t0, t1, n) {
    n = n || 40;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = t0 + (t1 - t0) * (i / n);
      pts.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
    }
    return pts;
  }
  function line(a, b, n) {
    n = n || 12;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      pts.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
    return pts;
  }
  function bez(p0, p1, p2, p3, n) {
    n = n || 20;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      pts.push([
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
      ]);
    }
    return pts;
  }
  // Join segments into one stroke, dropping repeated joints.
  function join() {
    const out = [];
    for (const seg of arguments) {
      seg.forEach((p, i) => { if (!(out.length && i === 0)) out.push(p); });
    }
    return out;
  }
  const last = (s) => s[s.length - 1];

  // Magic c: starts just right of the top, travels counterclockwise.
  const CX = 0.6, CY = 1.5, RX = 0.44, RY = 0.5;
  const C_START = -0.55;                 // upper right
  const C_END = -TAU + 0.55;             // lower right
  const magicC = (end) => arc(CX, CY, RX, RY, C_START, end === undefined ? C_END : end, 44);

  // For a/d/g/q: after the c, go "up like a helicopter" on the right side.
  const RIGHT = CX + RX;                 // x of the up-and-down line
  function cUpDown(topY, bottomY) {
    const c = magicC(-TAU + 0.12);       // end close to the right side
    return join(c, line(last(c), [RIGHT, topY], 10), line([RIGHT, topY], [RIGHT, bottomY], 14));
  }

  const print = {
    c: { strokes: [magicC()], word: 'cat',
         steps: ['Start just right of the top.', 'Go back and around, like a c.'] },
    o: { closed: true, strokes: [arc(CX, CY, RX, RY, -Math.PI / 2 - 0.15, -Math.PI / 2 - 0.15 - TAU + 0.02, 52)], word: 'octopus',
         steps: ['Start at the top.', 'Go back and around, all the way.', 'Close it up at the top.'] },
    a: { strokes: [cUpDown(1.0, 2.0)], word: 'apple',
         steps: ['Make a Magic c.', 'Go up like a helicopter.', 'Come back down.'] },
    d: { strokes: [cUpDown(0.0, 2.0)], word: 'dog',
         steps: ['Make a Magic c.', 'Go up high to the top line.', 'Come back down.'] },
    g: { strokes: [(function () {
            const s = cUpDown(1.0, 2.55);
            return join(s, arc(RIGHT - 0.3, 2.55, 0.3, 0.32, 0, Math.PI, 16));
         })()], word: 'goat',
         steps: ['Make a Magic c.', 'Go up, then down below the line.', 'Turn at the bottom.'] },
    q: { strokes: [cUpDown(1.0, 2.9)], word: 'queen',
         steps: ['Make a Magic c.', 'Go up, then down below the line.', 'Stop at the bottom.'] },
  };

  // Cursive "undercurve" group (vertical, HWT style). Each starts on the baseline
  // with an undercurve and ends with a little swing up.
  const swing = (from) => bez(from, [from[0] + 0.12, from[1] + 0.05], [from[0] + 0.3, from[1] - 0.15], [from[0] + 0.42, from[1] - 0.42], 10);
  const cursive = {
    i: { strokes: (function () {
            const up = bez([0.05, 2], [0.35, 2.0], [0.48, 1.4], [0.5, 1.0], 16);
            const down = line([0.5, 1.0], [0.52, 1.92], 10);
            const body = join(up, down, swing([0.52, 1.92]));
            return [body, [[0.5, 0.62], [0.505, 0.64]]];
         })(), word: 'igloo',
         steps: ['Swing up from the baseline.', 'Slide back down.', 'Swing up. Then add the dot.'] },
    t: { strokes: (function () {
            const up = bez([0.05, 2], [0.35, 2.0], [0.5, 1.0], [0.52, 0.3], 18);
            const down = line([0.52, 0.3], [0.54, 1.92], 14);
            return [join(up, down, swing([0.54, 1.92])), line([0.22, 0.8], [0.84, 0.8], 10)];
         })(), word: 'turtle',
         steps: ['Swing up high.', 'Slide back down.', 'Swing up. Then cross the t.'] },
    u: { strokes: [(function () {
            const up = bez([0.0, 2], [0.25, 2.0], [0.34, 1.4], [0.36, 1.0], 14);
            const d1 = bez([0.36, 1.0], [0.36, 1.6], [0.42, 1.95], [0.6, 1.95], 12);
            const u2 = bez([0.6, 1.95], [0.78, 1.95], [0.84, 1.5], [0.86, 1.0], 12);
            const d2 = line([0.86, 1.0], [0.88, 1.92], 10);
            return join(up, d1, u2, d2, swing([0.88, 1.92]));
         })()], word: 'umbrella',
         steps: ['Swing up.', 'Down and around, swing up again.', 'Down and swing up.'] },
    w: { strokes: [(function () {
            const up = bez([0.0, 2], [0.2, 2.0], [0.28, 1.4], [0.3, 1.0], 14);
            const d1 = bez([0.3, 1.0], [0.3, 1.6], [0.36, 1.95], [0.52, 1.95], 12);
            const u2 = bez([0.52, 1.95], [0.66, 1.95], [0.7, 1.5], [0.72, 1.0], 12);
            const d2 = bez([0.72, 1.0], [0.72, 1.6], [0.78, 1.95], [0.94, 1.95], 12);
            const u3 = bez([0.94, 1.95], [1.08, 1.95], [1.12, 1.5], [1.14, 1.0], 12);
            const side = bez([1.14, 1.0], [1.2, 1.12], [1.3, 1.12], [1.42, 1.04], 8);
            return join(up, d1, u2, d2, u3, side);
         })()], word: 'whale',
         steps: ['Swing up.', 'Down, around and up. Do it twice.', 'Finish with a little sidestroke.'] },
    e: { strokes: [(function () {
            const up = bez([0.05, 1.7], [0.35, 1.7], [0.7, 1.4], [0.62, 1.08], 16);
            const loop = bez([0.62, 1.08], [0.55, 0.85], [0.28, 1.0], [0.34, 1.5], 14);
            const down = bez([0.34, 1.5], [0.38, 1.9], [0.6, 1.98], [0.78, 1.9], 12);
            return join(up, loop, down, swing([0.78, 1.9]));
         })()], word: 'egg',
         steps: ['Swing up and loop back.', 'Come down around the loop.', 'Swing up.'] },
    l: { strokes: [(function () {
            const up = bez([0.05, 1.8], [0.4, 1.6], [0.78, 0.6], [0.62, 0.15], 18);
            const loop = bez([0.62, 0.15], [0.5, -0.1], [0.3, 0.3], [0.38, 1.2], 16);
            const down = bez([0.38, 1.2], [0.4, 1.8], [0.5, 1.98], [0.72, 1.9], 12);
            return join(up, loop, down, swing([0.72, 1.9]));
         })()], word: 'lion',
         steps: ['Swing up high and loop back.', 'Slide down to the baseline.', 'Swing up.'] },
  };

  function bbox(strokes) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    strokes.forEach((s) => s.forEach(([x, y]) => {
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
    }));
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  for (const set of [print, cursive]) {
    for (const k in set) set[k].box = bbox(set[k].strokes);
  }

  window.LETTERS = { print, cursive, bbox };
})();
