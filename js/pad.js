// A writing surface for Apple Pencil (also works with a finger or mouse for testing).
// Draws handwriting guide lines, an optional "ghost" model letter, and the child's ink.
// Coordinates are converted to line units (see letters.js) for grading.

(function () {
  const INK = '#1a1a1a';

  class WritingPad {
    constructor(canvas, opts) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.opts = Object.assign({ lines: true, onStrokeEnd: null, onStrokeStart: null }, opts || {});
      this.strokes = [];        // each: [{x, y, p}] in CSS px
      this.current = null;
      this.model = null;
      this.ghost = 'none';      // 'trace' | 'dots' | 'start' | 'none'
      this.penSeen = false;
      this.anim = null;
      this._bind();
      window.__lastPad = this; // handy for testing
      this.resize();
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(canvas);
    }
    destroy() { this._ro.disconnect(); cancelAnimationFrame(this._raf); this.anim = null; }

    resize() {
      const r = this.c.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = window.devicePixelRatio || 1;
      this.W = r.width; this.H = r.height;
      this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Lines: y=0 top, 1 mid, 2 base, room to 3 for descenders.
      this.U = Math.min(this.H / 3.45, this.W / 2.2);
      if (this.opts.unit) this.U = Math.min(this.opts.unit, this.H / 3.3);
      this.oy = (this.H - 3.0 * this.U) / 2 - 0.05 * this.U;
      this._layoutX();
      this.render();
    }
    _layoutX() {
      if (this.opts.align === 'left') { this.ox = 18 + 0.2 * this.U; return; }
      const cx = this.model ? this.model.box.cx : 0.65;
      this.ox = this.W / 2 - cx * this.U;
    }
    // How many letters fit on the line (line mode).
    slots(letterW, gapU) { return Math.max(3, Math.floor((this.W - this.ox - 10) / ((letterW + gapU) * this.U))); }
    // Colored boxes behind graded letters: [{x0, x1, good}] in units.
    setMarks(marks) { this.marks = marks || []; this.render(); }
    setModel(model, ghost) {
      this.model = model; this.ghost = ghost || 'none';
      this._layoutX(); this.render();
    }
    clear() { this.strokes = []; this.current = null; this.marks = []; this.render(); }
    undo() { this.strokes.pop(); this.render(); }
    hasInk() { return this.strokes.length > 0; }
    toUnits(p) { return [(p.x - this.ox) / this.U, (p.y - this.oy) / this.U]; }
    unitStrokes() { return this.strokes.map((s) => s.map((p) => this.toUnits(p))); }
    toPx([x, y]) { return [this.ox + x * this.U, this.oy + y * this.U]; }

    _bind() {
      const c = this.c;
      const pos = (e) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, p: e.pressure || 0.5 }; };
      const accept = (e) => {
        if (e.pointerType === 'pen') { this.penSeen = true; return true; }
        // Palm rejection: once a Pencil has been used, ignore fingers on the paper.
        return !this.penSeen;
      };
      c.addEventListener('pointerdown', (e) => {
        if (this.locked) {
          // After a line is graded, taps (pencil or finger) pick a letter to explain.
          if (this.opts.onLockedTap && !this.anim) this.opts.onLockedTap(this.toUnits(pos(e))[0]);
          return;
        }
        if (!accept(e)) return;
        e.preventDefault();
        try { c.setPointerCapture(e.pointerId); } catch (err) {}
        this.pid = e.pointerId;
        this.current = [pos(e)];
        this.strokes.push(this.current);
        this.opts.onStrokeStart && this.opts.onStrokeStart();
        this.render();
      });
      c.addEventListener('pointermove', (e) => {
        if (!this.current || e.pointerId !== this.pid) return;
        e.preventDefault();
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
        (evs.length ? evs : [e]).forEach((ev) => this.current.push(pos(ev)));
        this._schedule();
      });
      const end = (e) => {
        if (!this.current || e.pointerId !== this.pid) return;
        this.current = null;
        this.render();
        this.opts.onStrokeEnd && this.opts.onStrokeEnd();
      };
      c.addEventListener('pointerup', end);
      c.addEventListener('pointercancel', end);
      // Stop iPadOS Scribble / selection from grabbing Pencil input.
      c.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    }
    _schedule() {
      if (this._pending) return;
      this._pending = true;
      this._raf = requestAnimationFrame(() => { this._pending = false; this.render(); });
    }

    _guides() {
      const g = this.ctx, U = this.U, W = this.W;
      const y = (v) => this.oy + v * U;
      g.save();
      g.lineCap = 'round';
      g.strokeStyle = INK; g.lineWidth = 2;
      g.beginPath(); g.moveTo(12, y(0)); g.lineTo(W - 12, y(0)); g.stroke();
      g.strokeStyle = '#8A9199'; g.setLineDash([10, 9]);
      g.beginPath(); g.moveTo(12, y(1)); g.lineTo(W - 12, y(1)); g.stroke();
      g.setLineDash([]);
      g.strokeStyle = INK; g.lineWidth = 3;
      g.beginPath(); g.moveTo(12, y(2)); g.lineTo(W - 12, y(2)); g.stroke();
      g.strokeStyle = '#D3D7DB'; g.lineWidth = 1.5; g.setLineDash([3, 8]);
      g.beginPath(); g.moveTo(12, y(3)); g.lineTo(W - 12, y(3)); g.stroke();
      g.restore();
    }
    _modelPath(strokes, upto) {
      const g = this.ctx;
      let left = upto == null ? Infinity : upto;
      g.beginPath();
      for (const s of strokes) {
        if (left <= 0) break;
        s.forEach((p, i) => {
          if (left <= 0) return;
          const [x, y] = this.toPx([p[0] + (this.ghostDx || 0), p[1]]);
          i ? g.lineTo(x, y) : g.moveTo(x, y);
          left--;
        });
      }
    }
    _ghost() {
      if (!this.model) return;
      // ghostRepeat: {count, step} draws the guide in every slot along the line.
      const rep = this.ghostRepeat || { count: 1, step: 0 };
      const base = this.ghostDx || 0;
      for (let k = 0; k < rep.count; k++) {
        this.ghostDx = base + k * rep.step;
        this._ghostOne(k === 0 ? 1 : 0.75);
      }
      this.ghostDx = base;
    }
    _ghostOne(alpha) {
      const g = this.ctx, U = this.U;
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = alpha;
      if (this.ghost === 'trace') {
        g.strokeStyle = '#D2D2CC'; g.lineWidth = U * 0.16;
        this._modelPath(this.model.strokes); g.stroke();
      } else if (this.ghost === 'dots') {
        g.strokeStyle = '#8F8F89'; g.lineWidth = U * 0.05; g.setLineDash([1, U * 0.11]);
        this._modelPath(this.model.strokes); g.stroke();
      }
      if (this.ghost !== 'none') {
        this.model.strokes.forEach((s, i) => {
          const [x, y] = this.toPx([s[0][0] + (this.ghostDx || 0), s[0][1]]);
          g.setLineDash([]);
          g.fillStyle = i === 0 ? '#3DBE7A' : '#FFD84D';
          g.strokeStyle = INK; g.lineWidth = 2;
          g.beginPath(); g.arc(x, y, U * 0.075, 0, Math.PI * 2); g.fill(); g.stroke();
        });
      }
      g.restore();
    }
    _ink() {
      const g = this.ctx, k = this.U / 110;
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK;
      for (const s of this.strokes) {
        if (s.length === 1) {
          g.fillStyle = INK; g.beginPath(); g.arc(s[0].x, s[0].y, 3.5 * k, 0, Math.PI * 2); g.fill(); continue;
        }
        for (let i = 1; i < s.length; i++) {
          g.lineWidth = (2.6 + (s[i].p || 0.5) * 4.5) * k;
          g.beginPath(); g.moveTo(s[i - 1].x, s[i - 1].y); g.lineTo(s[i].x, s[i].y); g.stroke();
        }
      }
      g.restore();
    }
    render() {
      if (!this.W) return;
      this.ctx.clearRect(0, 0, this.W, this.H);
      // Spacing guide: a faint box for each letter's spot on the line.
      if (this.slotGuides && this.model) {
        const g = this.ctx, { count, step, from } = this.slotGuides, b = this.model.box;
        g.save();
        for (let k = from; k < count; k++) {
          const dx = (this.ghostDx || 0) + k * step;
          const [x0, y0] = this.toPx([b.x0 + dx - 0.08, Math.min(b.y0, 1) - 0.12]);
          const [x1, y1] = this.toPx([b.x1 + dx + 0.08, Math.max(b.y1, 2) + 0.08]);
          g.fillStyle = 'rgba(59,125,216,0.07)'; g.strokeStyle = 'rgba(59,125,216,0.38)';
          g.lineWidth = 1.5; g.setLineDash([5, 5]);
          g.beginPath(); g.roundRect ? g.roundRect(x0, y0, x1 - x0, y1 - y0, 8) : g.rect(x0, y0, x1 - x0, y1 - y0);
          g.fill(); g.stroke();
          g.setLineDash([]); g.fillStyle = 'rgba(59,125,216,0.6)';
          g.font = `${Math.round(Math.max(12, this.U * 0.26))}px Patrick Hand, sans-serif`; g.textAlign = 'center';
          g.fillText(String(k), (x0 + x1) / 2, this.oy + 2.85 * this.U);
        }
        g.restore();
      }
      (this.marks || []).forEach((m) => {
        const g = this.ctx, [x0] = this.toPx([m.x0 - 0.12, 0]), [x1] = this.toPx([m.x1 + 0.12, 0]);
        g.fillStyle = m.good ? 'rgba(61,190,122,.22)' : 'rgba(255,159,67,.32)';
        if (m.selected) { g.save(); g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.setLineDash([6, 5]);
          g.strokeRect(x0, this.oy - 0.25 * this.U, x1 - x0, 3.3 * this.U); g.restore(); }
        g.beginPath(); g.roundRect ? g.roundRect(x0, this.oy - 0.25 * this.U, x1 - x0, 3.3 * this.U, 10) : g.rect(x0, this.oy - 0.25 * this.U, x1 - x0, 3.3 * this.U); g.fill();
        if (m.label) {
          g.fillStyle = '#1a1a1a'; g.font = `${Math.round(Math.max(15, this.U * 0.3))}px Patrick Hand, sans-serif`; g.textAlign = 'center';
          g.fillText(m.label, (x0 + x1) / 2, this.oy - 0.32 * this.U);
        }
      });
      if (this.opts.lines) this._guides();
      this._ghost();
      if (this.anim) {
        const g = this.ctx;
        g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
        g.strokeStyle = '#3B7DD8'; g.lineWidth = this.U * 0.085;
        this._modelPath(this.model.strokes, this.anim.n); g.stroke();
        if (this.anim.tip) {
          const [x, y] = this.toPx([this.anim.tip[0] + (this.ghostDx || 0), this.anim.tip[1]]);
          g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x, y, this.U * 0.09, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(x - this.U * 0.03, y - this.U * 0.01, this.U * 0.022, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.arc(x + this.U * 0.03, y - this.U * 0.01, this.U * 0.022, 0, Math.PI * 2); g.fill();
        }
        g.restore();
      }
      this._ink();
    }
    // Blot draws the model letter, stroke by stroke.
    playModel(done) {
      if (!this.model) return;
      const pts = [].concat(...this.model.strokes);
      const total = pts.length;
      const start = performance.now(), dur = 1400 + total * 22;
      this.locked = true;
      const tick = (t) => {
        if (!this.anim) return;
        const n = Math.min(total, Math.ceil(((t - start) / dur) * total));
        this.anim.n = n; this.anim.tip = pts[Math.max(0, n - 1)];
        this.render();
        if (n < total) this._raf = requestAnimationFrame(tick);
        else setTimeout(() => { this.anim = null; this.locked = false; this.render(); done && done(); }, 700);
      };
      this.anim = { n: 0, tip: pts[0] };
      this._raf = requestAnimationFrame(tick);
    }
  }
  window.WritingPad = WritingPad;
})();
