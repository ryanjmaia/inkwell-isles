// The Inkwell Isles: app screens, saving, audio and reading levels.
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const app = $('#app');
  const KEY = 'inkwell-isles-v1';

  // ---------- Saved data (per iPad) ----------
  const COLORS = ['#A8DEC5', '#FFD84D', '#FFC48A', '#9FD8F5', '#C9B3FF', '#FFB3B3', '#BFF0EA', '#E8D5B0'];
  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.students) return d; } catch (e) {}
    return { pin: '1234', students: [] };
  }
  let data = load();
  function applyGrading() { window.GRADER_PASS_SHIFT = { gentle: -8, standard: 0, strict: 6 }[data.grading || 'standard']; }
  applyGrading();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} };
  let me = null;   // current student

  // ---------- Islands ----------
  const ISLANDS = {
    print: [
      { id: 'warmup', name: 'Warm-Up Cove', x: 17, y: 72, soon: true },
      { id: 'lagoon', name: 'Lowercase Lagoon', sub: 'Magic c letters', x: 40, y: 52, letters: ['c', 'o', 'a', 'd', 'g', 'q'] },
      { id: 'cliffs', name: 'Capital Cliffs', x: 62, y: 74, soon: true },
      { id: 'forge', name: 'Number Forge', x: 84, y: 54, soon: true },
      { id: 'woods', name: 'Word Woods', x: 66, y: 24, soon: true },
      { id: 'harbor', name: 'Sentence Harbor', x: 42, y: 17, soon: true },
      { id: 'peak', name: 'Paragraph Peak', x: 17, y: 30, soon: true },
    ],
    cursive: [
      { id: 'undercurve', name: 'Undercurve Bay', sub: 'swing-up letters', x: 20, y: 62, letters: ['i', 't', 'u', 'w', 'e', 'l'] },
      { id: 'overcurve', name: 'Overcurve Cove', x: 42, y: 30, soon: true },
      { id: 'downcurve', name: 'Downcurve Docks', x: 62, y: 66, soon: true },
      { id: 'connect', name: 'Connection Bridge', x: 82, y: 36, soon: true },
      { id: 'capitals', name: 'Lighthouse Capitals', x: 84, y: 80, soon: true },
    ],
  };
  const MAPNAME = { print: 'The Inkwell Isles', cursive: 'The Looping Coast' };
  const findIsland = (camp, id) => ISLANDS[camp].find((i) => i.id === id);

  // ---------- Audio ----------
  // iPads ship basic voices; the "Premium" and "Enhanced" ones sound far more
  // natural. We pick the best one installed unless the teacher chose one.
  const VOICE_RANK = [/Ava.*Premium/i, /Zoe.*Premium/i, /Evan.*Premium/i, /Premium/i,
    /Ava.*Enhanced/i, /Zoe.*Enhanced/i, /Samantha.*Enhanced/i, /Nicky.*Enhanced/i, /Enhanced/i,
    /Google US English/i, /Samantha/i, /Nicky/i, /Allison/i, /Ava/i];
  let voices = [];
  function loadVoices() {
    voices = speechSynthesis.getVoices().filter((v) => /^en(-|_)(US|GB|AU|CA)/i.test(v.lang) && !/Novelty|Bells|Bad News|Boing|Bubbles|Cellos|Jester|Organ|Whisper|Zarvox|Trinoids|Wobble|Superstar|Albert|Fred|Junior|Ralph|Kathy|Bahh/i.test(v.name));
  }
  function bestVoice() {
    if (data.voice) { const v = voices.find((x) => x.name === data.voice); if (v) return v; }
    const us = voices.filter((v) => /US/i.test(v.lang));
    for (const re of VOICE_RANK) { const v = us.find((x) => re.test(x.name)) || voices.find((x) => re.test(x.name)); if (v) return v; }
    return us[0] || voices[0] || null;
  }
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  function say(text, el) {
    if (!('speechSynthesis' in window) || !text) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = bestVoice();
    if (v) { u.voice = v; u.lang = v.lang; }
    // A lighter, quicker voice sounds younger; "kid" pitch is on by default.
    const kid = data.kidVoice !== false;
    u.pitch = kid ? 1.35 : 1.05;
    u.rate = kid ? 1.02 : 0.95;
    // Read-along: light up words as they are spoken (where the browser supports it).
    if (el && me && me.level === 'along') {
      const words = el.querySelectorAll('[data-w]');
      u.onboundary = (ev) => {
        if (ev.name && ev.name !== 'word') return;
        words.forEach((w) => w.classList.toggle('hl', +w.dataset.w <= ev.charIndex && ev.charIndex < +w.dataset.w + w.textContent.length));
      };
      u.onend = () => words.forEach((w) => w.classList.remove('hl'));
    }
    speechSynthesis.speak(u);
  }
  function wordSpans(text) {
    let i = 0;
    return text.split(/(\s+)/).map((t) => {
      const start = i; i += t.length;
      return /\s/.test(t) ? t : `<span data-w="${start}">${esc(t)}</span>`;
    }).join('');
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const letterName = (l) => `the letter ${l.toUpperCase()}`;

  // Pick wording by reading level: full sentence, short version, or none (listen).
  function words(full, short) {
    const lvl = me ? me.level : 'read';
    if (lvl === 'listen') return '';
    return lvl === 'along' ? (short || full) : full;
  }

  // ---------- Little drawings ----------
  const ICON = {
    blot: (s = 78) => `<svg class="blot" width="${s}" height="${s * 80 / 78}" viewBox="0 0 78 80" role="img" aria-label="Blot the ink drop"><path d="M39 4 C50 18 70 30 70 50 C70 68 56 76 39 76 C22 76 8 68 8 50 C8 30 28 18 39 4Z" fill="#1a1a1a"/><circle cx="29" cy="47" r="8" fill="#fff"/><circle cx="50" cy="47" r="8" fill="#fff"/><circle cx="31" cy="48" r="3.5" fill="#1a1a1a"/><circle cx="52" cy="48" r="3.5" fill="#1a1a1a"/><path d="M31 62 q8 6 16 0" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>`,
    star: (on) => `<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 7 7 .6-5.4 4.7 1.7 7.2L12 17.8 5.7 21.5l1.7-7.2L2 9.6 9 9z" fill="${on ? '#FFD84D' : '#fff'}" stroke="#1a1a1a" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    lock: `<svg width="18" height="22" viewBox="0 0 18 22" aria-hidden="true"><rect x="2" y="9" width="14" height="11" rx="2" fill="#fff" stroke="#1a1a1a" stroke-width="2"/><path d="M5 9 V6 a4 4 0 0 1 8 0 V9" fill="none" stroke="#1a1a1a" stroke-width="2"/></svg>`,
    speaker: `<svg width="30" height="28" viewBox="0 0 26 24" aria-hidden="true"><path d="M3 9 H8 L14 3 V21 L8 15 H3 Z" fill="#fff" stroke="#1a1a1a" stroke-width="2" stroke-linejoin="round"/><path d="M18 8 q3 4 0 8 M21 5 q6 7 0 14" fill="none" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round"/></svg>`,
    play: `<svg width="18" height="20" viewBox="0 0 16 18" aria-hidden="true"><path d="M2 2 L14 9 L2 16Z" fill="#1a1a1a"/></svg>`,
    undo: `<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M8 12 H19 a6 6 0 0 1 0 12 H12 M8 12 l5 -5 M8 12 l5 5" fill="none" stroke="#1a1a1a" stroke-width="2.5" stroke-linecap="round"/></svg>`,
    eraser: `<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M4 20 L16 6 L26 14 L16 26 H9 Z" fill="#FFB3B3" stroke="#1a1a1a" stroke-width="2" stroke-linejoin="round"/></svg>`,
    check: `<svg width="34" height="34" viewBox="0 0 30 30" aria-hidden="true"><path d="M5 16 L12 23 L25 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    back: `<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M16 4 L7 13 L16 22" fill="none" stroke="#1a1a1a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    heart: (on) => `<svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true"><path d="M17 28 C4 18 2 12 3 8 C5 1 14 1 17 8 C20 1 29 1 31 8 C32 12 30 18 17 28Z" fill="${on ? '#E25B5B' : '#fff'}" stroke="#1a1a1a" stroke-width="2"/></svg>`,
    smudge: `<svg viewBox="0 0 440 420" width="100%" style="max-width:400px" role="img" aria-label="The Smudge"><ellipse cx="220" cy="210" rx="195" ry="185" fill="none" stroke="#8B5CF6" stroke-width="3" stroke-dasharray="14 8"/><path d="M110 230 C80 190 100 130 150 128 C160 90 220 80 245 110 C280 85 340 110 330 160 C375 175 370 250 325 262 C330 310 270 330 240 305 C210 340 140 325 140 285 C95 290 80 250 110 230Z" fill="#2a2a2a" stroke="#1a1a1a" stroke-width="3"/><g fill="none" stroke="#555" stroke-width="2.5" stroke-linecap="round"><path d="M130 200 c20 -30 40 10 60 -20 c20 -30 40 20 60 -10 c20 -25 40 15 55 -5"/><path d="M140 260 c25 -20 45 15 70 -10 c25 -20 45 15 70 -5"/></g><ellipse cx="185" cy="185" rx="26" ry="30" fill="#fff" stroke="#1a1a1a" stroke-width="2"/><ellipse cx="265" cy="185" rx="26" ry="30" fill="#fff" stroke="#1a1a1a" stroke-width="2"/><circle cx="192" cy="192" r="11" fill="#8B5CF6"/><circle cx="258" cy="192" r="11" fill="#8B5CF6"/><path d="M160 150 l40 15 M290 150 l-40 15" stroke="#1a1a1a" stroke-width="5" stroke-linecap="round"/><path d="M175 250 l15 -12 l15 14 l15 -14 l15 14 l15 -14 l15 12" fill="#fff" stroke="#1a1a1a" stroke-width="2.5" stroke-linejoin="round"/><g fill="#2a2a2a"><circle cx="90" cy="320" r="9"/><circle cx="360" cy="330" r="7"/><circle cx="120" cy="360" r="5"/><circle cx="340" cy="90" r="6"/></g></svg>`,
  };
  const starsHTML = (n) => `<div class="stars" aria-label="${n} of 3 stars">${[0, 1, 2].map((i) => ICON.star(i < n)).join('')}</div>`;

  // Draw a model letter on a small canvas (used for cards and the model panel).
  function drawLetter(canvas, model, opts) {
    opts = opts || {};
    const r = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = r.width * dpr; canvas.height = r.height * dpr;
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const U = Math.min(r.height / 3.4, r.width / 1.9), oy = (r.height - 3 * U) / 2;
    const ox = r.width / 2 - model.box.cx * U;
    const P = ([x, y]) => [ox + x * U, oy + y * U];
    if (opts.lines) {
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(4, oy); g.lineTo(r.width - 4, oy); g.stroke();
      g.strokeStyle = '#8A9199'; g.setLineDash([6, 6]);
      g.beginPath(); g.moveTo(4, oy + U); g.lineTo(r.width - 4, oy + U); g.stroke();
      g.setLineDash([]); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(4, oy + 2 * U); g.lineTo(r.width - 4, oy + 2 * U); g.stroke();
    }
    g.strokeStyle = '#1a1a1a'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = Math.max(3, U * 0.09);
    model.strokes.forEach((s) => {
      g.beginPath();
      s.forEach((p, i) => { const [x, y] = P(p); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      if (s.length < 3) { const [x, y] = P(s[0]); g.arc(x, y, U * 0.05, 0, Math.PI * 2); g.fillStyle = '#1a1a1a'; g.fill(); }
      g.stroke();
    });
    if (opts.start) {
      model.strokes.forEach((s, i) => {
        const [x, y] = P(s[0]);
        g.fillStyle = i === 0 ? '#3DBE7A' : '#FFD84D'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, Math.max(7, U * 0.075), 0, Math.PI * 2); g.fill(); g.stroke();
        if (model.strokes.length > 1) { g.fillStyle = '#1a1a1a'; g.font = `${Math.round(U * 0.16)}px Patrick Hand`; g.fillText(String(i + 1), x + U * 0.1, y - U * 0.08); }
      });
    }
  }

  // ---------- Screen plumbing ----------
  let cleanup = [];
  function show(html, cls) {
    cleanup.forEach((f) => f()); cleanup = [];
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    app.className = (cls || '') + (me ? ' reading-' + me.level : '');
    app.innerHTML = html;
    window.scrollTo(0, 0);
  }
  function modal(html, onReady) {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="modal sk2">${html}</div>`;
    document.body.appendChild(back);
    const close = () => back.remove();
    onReady && onReady(back, close);
    return close;
  }
  const progressOf = (camp) => { me.progress = me.progress || {}; me.progress[camp] = me.progress[camp] || {}; return me.progress[camp]; };
  // Every attempt is kept (newest 3000) for the teacher reports planned next.
  function logAttempt(camp, letter, mode, stage, r) {
    me.attempts = me.attempts || [];
    me.attempts.push({ t: Date.now(), camp, letter, mode, stage, stars: r.stars, ok: r.ok,
      fails: r.tips, d: r.detail ? Object.fromEntries(Object.entries(r.detail).map(([k, v]) => [k, Math.round(v * 1000) / 1000])) : null });
    if (me.attempts.length > 3000) me.attempts.splice(0, me.attempts.length - 3000);
    save();
  }
  const bossWon = (camp, id) => !!(me.boss && me.boss[camp + ':' + id]);

  // ---------- 1. Who's writing? ----------
  function profiles() {
    me = null;
    show(`
      <div class="topbar">
        <div class="grow"><h1>The Inkwell Isles</h1><p class="sub">Who's writing today?</p></div>
        <button class="sk2" id="teacher">Teacher</button>
      </div>
      ${data.students.length ? `<div class="scribes">${data.students.map((s, i) => `
        <button class="sk${i % 2 ? '2' : ''} scribe" data-i="${i}">
          <span class="avatar" style="background:${s.color}">${esc(s.name[0] || '?')}</span>${esc(s.name)}
        </button>`).join('')}</div>` : `
        <div class="row" style="margin-top:40px">${ICON.blot(90)}
          <div class="bubble sk">No scribes yet! Ask your teacher to tap <b>Teacher</b> and add your name.</div></div>`}
    `);
    app.querySelectorAll('.scribe').forEach((b) => b.onclick = () => {
      me = data.students[+b.dataset.i];
      say(`Hi ${me.name}!`);
      map(me.campaign);
    });
    $('#teacher').onclick = () => askPin(teacher);
  }

  function askPin(next) {
    let entered = '';
    modal(`
      <h2>Teacher code</h2>
      <div class="pindots">${'<i></i>'.repeat(4)}</div>
      <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((k) => k === '' ? '<span></span>' : `<button class="sk" data-k="${k}">${k}</button>`).join('')}</div>
      <button class="sk2" data-k="x">Cancel</button>
      <p class="sub" style="font-size:17px">First time? The code is 1234. You can change it in Teacher settings.</p>`,
      (el, close) => {
        const dots = el.querySelectorAll('.pindots i');
        el.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => {
          const k = b.dataset.k;
          if (k === 'x') return close();
          if (k === '⌫') entered = entered.slice(0, -1); else if (entered.length < 4) entered += k;
          dots.forEach((d, i) => d.classList.toggle('on', i < entered.length));
          if (entered.length === 4) {
            if (entered === data.pin) { close(); next(); }
            else { el.querySelector('.modal').classList.add('shake'); entered = ''; setTimeout(() => { dots.forEach((d) => d.classList.remove('on')); el.querySelector('.modal').classList.remove('shake'); }, 500); }
          }
        });
      });
  }

  // ---------- 2. Teacher settings ----------
  function teacher() {
    const seg = (i, field, opts) => `<span class="seg">${opts.map(([v, label]) => `<button class="${data.students[i][field] === v ? 'on' : ''}" data-i="${i}" data-f="${field}" data-v="${v}">${label}</button>`).join('')}</span>`;
    show(`
      <div class="topbar">
        <button class="sk" id="back">${ICON.back} Done</button>
        <div class="grow"><h1><span class="hl">Teacher settings</span></h1><p class="sub">Saved on this iPad. Add each student on every iPad they use.</p></div>
      </div>
      <div class="card sk2">
        <table class="roster">
          <tr><th>Scribe</th><th>Reading level</th><th>Starts in</th><th>Cursive map</th><th></th></tr>
          ${data.students.map((s, i) => `<tr>
            <td><span class="row"><span class="avatar" style="width:40px;height:40px;font-size:24px;background:${s.color}">${esc(s.name[0])}</span>${esc(s.name)}</span></td>
            <td>${seg(i, 'level', [['listen', 'Listen'], ['along', 'Read along'], ['read', 'Read']])}</td>
            <td>${seg(i, 'campaign', [['print', 'Print'], ['cursive', 'Cursive']])}</td>
            <td>${seg(i, 'cursiveOpen', [[false, 'Locked'], [true, 'Open']])}</td>
            <td class="row"><button class="sk" data-reset="${i}" style="font-size:18px">Reset</button><button class="sk2" data-del="${i}" style="font-size:18px">Remove</button></td>
          </tr>`).join('') || '<tr><td colspan="5">No scribes yet. Add one below.</td></tr>'}
        </table>
      </div>
      <div class="row">
        <input type="text" id="newname" placeholder="Student name" maxlength="20" aria-label="Student name">
        <button class="sk go" id="add">Add scribe</button>
        <span class="spacer"></span>
        <button class="sk2" id="pin">Change teacher code</button>
      </div>
      <div class="card sk2 row" style="gap:18px">
        <label class="row" style="font-size:21px">Voice
          <select id="voice" style="font-family:inherit;font-size:19px;padding:6px;border:2px solid #1a1a1a;border-radius:8px;max-width:260px">
            <option value="">Best one on this iPad</option>
            ${voices.map((v) => `<option ${data.voice === v.name ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}
          </select></label>
        <span class="seg"><button class="${data.kidVoice !== false ? 'on' : ''}" data-kid="1">Kid voice</button><button class="${data.kidVoice === false ? 'on' : ''}" data-kid="0">Grown-up</button></span>
        <button class="sk go" id="testvoice">${ICON.speaker} Test</button>
        <span class="spacer"></span>
        <span class="row" style="font-size:21px">Spacing guides
          <span class="seg"><button class="${data.spacingGuides !== false ? 'on' : ''}" data-space="1">On</button><button class="${data.spacingGuides === false ? 'on' : ''}" data-space="0">Off</button></span></span>
        <span class="row" style="font-size:21px">Grading
          <span class="seg">${[['gentle', 'Gentle'], ['standard', 'Standard'], ['strict', 'Strict']].map(([v, l]) => `<button class="${(data.grading || 'standard') === v ? 'on' : ''}" data-grade="${v}">${l}</button>`).join('')}</span></span>
      </div>
      <div class="card sk" style="font-size:19px;line-height:1.35">
        <b>Voices.</b> For the most natural voice, download one on each iPad: Settings › Accessibility › Spoken Content › Voices › English, then pick a voice marked Premium or Enhanced (Ava and Zoe sound great). It will show up here.<br>
        <b>Spacing guides.</b> When trace guides are off, faint numbered boxes show where each letter goes on the line. Turn them off once kids can space letters on their own.<br>
        <b>Grading.</b> Standard asks for 78% to pass a step or a line. Gentle asks for 70%, Strict for 84%.<br>
        <b>Reading levels.</b> Listen: no text, everything is read aloud and buttons are pictures. Read along: short text that lights up as it's read. Read: full text, speaker button for help.<br>
        <b>Starts in.</b> Kids already writing cursive can start on the Looping Coast. Picking Cursive opens that map.
      </div>`);
    $('#back').onclick = profiles;
    $('#voice').onchange = (e) => { data.voice = e.target.value; save(); };
    app.querySelectorAll('[data-space]').forEach((b) => b.onclick = () => { data.spacingGuides = b.dataset.space === '1'; save(); teacher(); });
    app.querySelectorAll('[data-kid]').forEach((b) => b.onclick = () => { data.kidVoice = b.dataset.kid === '1'; save(); teacher(); });
    app.querySelectorAll('[data-grade]').forEach((b) => b.onclick = () => { data.grading = b.dataset.grade; applyGrading(); save(); teacher(); });
    $('#testvoice').onclick = () => say("Hi! I'm Blot. Let's write some letters together!");
    app.querySelectorAll('.seg button[data-f]').forEach((b) => b.onclick = () => {
      const s = data.students[+b.dataset.i];
      let v = b.dataset.v; if (v === 'true') v = true; if (v === 'false') v = false;
      s[b.dataset.f] = v;
      if (b.dataset.f === 'campaign' && v === 'cursive') s.cursiveOpen = true;
      save(); teacher();
    });
    app.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => {
      const s = data.students[+b.dataset.del];
      modal(`<h2>Remove ${esc(s.name)}?</h2><p class="sub">Their stars on this iPad will be erased.</p><div class="row"><button class="sk" data-n>Keep</button><button class="sk2 primary" data-y>Remove</button></div>`, (el, close) => {
        el.querySelector('[data-n]').onclick = close;
        el.querySelector('[data-y]').onclick = () => { data.students.splice(+b.dataset.del, 1); save(); close(); teacher(); };
      });
    });
    app.querySelectorAll('[data-reset]').forEach((b) => b.onclick = () => {
      const s = data.students[+b.dataset.reset];
      modal(`<h2>Reset ${esc(s.name)}'s stars?</h2><div class="row"><button class="sk" data-n>Cancel</button><button class="sk2 primary" data-y>Reset</button></div>`, (el, close) => {
        el.querySelector('[data-n]').onclick = close;
        el.querySelector('[data-y]').onclick = () => { s.progress = {}; s.boss = {}; save(); close(); teacher(); };
      });
    });
    $('#add').onclick = () => {
      const name = $('#newname').value.trim();
      if (!name) return;
      data.students.push({ id: Date.now(), name, color: COLORS[data.students.length % COLORS.length], level: 'read', campaign: 'print', cursiveOpen: false, progress: {}, boss: {} });
      save(); teacher();
    };
    $('#pin').onclick = () => {
      modal(`<h2>New teacher code</h2><input type="text" id="np" inputmode="numeric" maxlength="4" placeholder="4 digits"><div class="row"><button class="sk" data-n>Cancel</button><button class="sk2 go" data-y>Save</button></div>`, (el, close) => {
        el.querySelector('[data-n]').onclick = close;
        el.querySelector('[data-y]').onclick = () => { const v = el.querySelector('#np').value; if (/^\d{4}$/.test(v)) { data.pin = v; save(); close(); } };
      });
    };
  }

  // ---------- 3. Map ----------
  function map(camp) {
    camp = camp || 'print';
    if (camp === 'cursive' && !me.cursiveOpen) camp = 'print';
    const isl = ISLANDS[camp];
    const playable = isl.filter((i) => !i.soon);
    const here = playable.find((i) => !bossWon(camp, i.id)) || playable[0];
    const pts = isl.map((i) => `${i.x},${i.y}`).join(' ');
    const intro = camp === 'print'
      ? words(`The storm washed the ink off ${here.name}. Rewrite its letters to fix the signs!`, `Fix the letters on ${here.name}!`)
      : words(`Welcome to the Looping Coast. Every cursive letter here starts with a swing up from the baseline.`, `Cursive letters swing up!`);
    const spoken = camp === 'print' ? `Hi ${me.name}! Tap ${here.name} to start writing.` : `Welcome to the Looping Coast, ${me.name}! Tap ${here.name} to start.`;
    show(`
      <div class="topbar">
        <button class="sk" id="who" aria-label="Switch scribe"><span class="avatar" style="width:40px;height:40px;font-size:24px;background:${me.color}">${esc(me.name[0])}</span><span class="textonly">${esc(me.name)}</span></button>
        <div class="grow"><h1>${MAPNAME[camp]}</h1></div>
        ${me.cursiveOpen ? `<div class="tabs"><button class="sk ${camp === 'print' ? 'on' : ''}" data-c="print">Print</button><button class="sk2 ${camp === 'cursive' ? 'on' : ''}" data-c="cursive">Cursive</button></div>` : ''}
      </div>
      <div class="map">
        <svg class="path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="#1a1a1a" stroke-width="0.5" stroke-dasharray="0.4 2" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:3px"/></svg>
        ${isl.map((i, n) => {
          const done = !i.soon && bossWon(camp, i.id);
          const cls = i.soon ? 'locked' : done ? 'done' : i === here ? 'here' : '';
          const prog = i.letters ? i.letters.filter((l) => (progressOf(camp)[l] || 0) > 0).length : 0;
          return `<button class="island ${n % 2 ? 'sk2' : 'sk'} ${cls}" data-id="${i.id}" style="left:${i.x}%;top:${i.y}%" ${i.soon ? 'aria-disabled="true"' : ''}>
            ${i.soon ? ICON.lock : ''}<span>${i.name}</span>
            ${i.soon ? '<small class="textonly">coming soon</small>' : done ? starsHTML(3) : `<small>${prog} of ${i.letters.length} letters</small>`}
          </button>`;
        }).join('')}
      </div>
      <div class="bottom">
        ${ICON.blot(70)}
        <button class="speak sk" id="hear" aria-label="Hear it">${ICON.speaker}</button>
        ${intro ? `<div class="bubble sk textonly" id="say">${wordSpans(intro)}</div>` : ''}
      </div>`);
    $('#who').onclick = profiles;
    app.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => map(b.dataset.c));
    app.querySelectorAll('.island').forEach((b) => b.onclick = () => {
      const i = findIsland(camp, b.dataset.id);
      if (i.soon) { say(`${i.name} is still blank. It's coming soon!`); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 500); return; }
      island(camp, i.id);
    });
    $('#hear').onclick = () => say(intro || spoken, $('#say'));
    if (me.level === 'listen') setTimeout(() => say(spoken), 300);
  }

  // ---------- 4. Island: pick a letter ----------
  function island(camp, id) {
    const i = findIsland(camp, id);
    const set = LETTERS[camp];
    const prog = progressOf(camp);
    const practiced = i.letters.filter((l) => (prog[l] || 0) > 0).length;
    const bossOpen = practiced >= Math.min(3, i.letters.length);
    const hint = words(`Pick a letter to practice. Practice ${Math.min(3, i.letters.length)} letters to wake up the Smudge!`, 'Pick a letter!');
    show(`
      <div class="topbar">
        <button class="sk" id="back" aria-label="Back to map">${ICON.back}<span class="textonly">Map</span></button>
        <div class="grow"><h1><span class="hl">${i.name}</span></h1><p class="sub textonly">${camp === 'cursive' ? 'Cursive · ' : ''}${i.sub}</p></div>
      </div>
      <div class="letters">
        ${i.letters.map((l, n) => `<button class="lettercard ${n % 2 ? 'sk2' : 'sk'}" data-l="${l}" aria-label="${letterName(l)}">
          <canvas data-draw="${l}" style="width:110px;height:110px"></canvas>
          ${starsHTML(prog[l] || 0)}
          ${me.best && me.best[camp + ':' + l] ? `<small class="textonly">best line ${me.best[camp + ':' + l]}%</small>` : ''}
        </button>`).join('')}
        <button class="lettercard boss ${bossOpen ? 'sk' : 'sk2'}" id="boss" ${bossOpen ? '' : 'aria-disabled="true"'} aria-label="Boss: The Smudge">
          <div style="width:110px">${ICON.smudge}</div>
          <span>${bossWon(camp, id) ? 'Beaten!' : bossOpen ? 'Boss!' : ICON.lock}</span>
        </button>
      </div>
      <div class="bottom">${ICON.blot(70)}<button class="speak sk" id="hear" aria-label="Hear it">${ICON.speaker}</button>${hint ? `<div class="bubble sk textonly" id="say">${wordSpans(hint)}</div>` : ''}</div>`);
    requestAnimationFrame(() => app.querySelectorAll('[data-draw]').forEach((c) => drawLetter(c, set[c.dataset.draw])));
    $('#back').onclick = () => map(camp);
    app.querySelectorAll('[data-l]').forEach((b) => b.onclick = () => practice(camp, id, b.dataset.l));
    $('#boss').onclick = () => bossOpen ? boss(camp, id) : say(`Practice ${Math.min(3, i.letters.length)} letters first to wake up the Smudge.`);
    const spoken = 'Pick a letter to practice.';
    $('#hear').onclick = () => say(hint || spoken, $('#say'));
    if (me.level === 'listen') setTimeout(() => say(spoken), 300);
  }

  // ---------- 5. Practice: big guided reps, then a full line ----------
  const STAGES = [
    { ghost: 'trace', name: 'Trace', level: 'easy' },
    { ghost: 'dots', name: 'Dots', level: 'easy' },
    { ghost: 'start', name: 'Start dot', level: 'strict' },
    { ghost: 'line', name: 'Full line', level: 'strict' },
  ];
  // Blot talks like a kid: short, warm, specific.
  const TIPS = {
    tooSmall: ['Hmm, that one\'s tiny! Make it fill the lines.', 'Bigger!'],
    start: ['Ooh, try starting right on the green dot.', 'Green dot first!'],
    direction: ['Wait, other way around! Want to watch me do it?', 'Other way!'],
    shape: ['So close! Peek at the shape and try again.', 'Check the shape!'],
    missingStroke: ['Hey, you\'re missing a part! Count them.', 'Missing a part!'],
    lineTouchBase: ['Bring it all the way down to the bottom line!', 'Touch the line!'],
    lineTooLow: ['Oops, stop right on the bottom line.', 'Stop at the line!'],
    lineTooTall: ['Whoa, too tall! Stay between the lines.', 'Too tall!'],
    lineTooShort: ['Stretch up a little higher!', 'Go higher!'],
    spacing: ['Give your letters a little space, like they need room to breathe.', 'Space them out!'],
    fillLine: ['Keep going! Fill the whole line.', 'Keep going!'],
  };
  const CHECKNAME = { start: 'Start spot', direction: 'Right way', shape: 'Shape', line: 'On the line' };
  const PRAISE = ['Whoa, nice!', 'Yesss, nailed it!', 'Ooh, super neat!', 'Look at that!', 'That\'s a good one!'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const LINE_UNIT = 46;          // px per line unit on the full line: about real paper size
  const LETTER_GAP = 0.55;       // space between letters, in units

  function practice(camp, id, letter) {
    const set = LETTERS[camp], model = set[letter], i = findIsland(camp, id);
    let stage = 0, fails = 0, timer = null, pad = null, lineNo = 0, guides = null, lastResults = null;
    const bestKey = camp + ':' + letter;
    const passMark = () => 78 + (window.GRADER_PASS_SHIFT || 0);
    const cursive = camp === 'cursive';
    show(`
      <div class="topbar">
        <button class="sk" id="back" aria-label="Back">${ICON.back}<span class="textonly">${i.name}</span></button>
        <div class="grow"><h1><span class="hl">${cursive ? 'Cursive' : 'Letter'} ${letter}</span></h1><p class="sub textonly">${letterName(letter)}, like ${model.word}</p></div>
        <div class="stagebar" id="stages"></div>
      </div>
      <div class="practice" id="practice">
        <div class="model card sk2">
          <canvas id="modelc"></canvas>
          <ol class="textonly">${model.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          <button class="sk go" id="watch">${ICON.play}<span class="textonly">Watch it</span></button>
        </div>
        <div class="paperwrap">
          <div class="linebar" id="linebar">
            <div class="count sk" id="count"></div>
            <span class="spacer"></span>
            <button class="sk2" id="guides" aria-pressed="true"></button>
          </div>
          <div class="pad sk" id="padbox"><canvas id="padc" aria-label="Writing paper"></canvas></div>
          <div class="feedback" id="fb"></div>
        </div>
      </div>
      <div class="bottom">
        ${ICON.blot(70)}
        <button class="speak sk" id="hear" aria-label="Hear it">${ICON.speaker}</button>
        <div class="bubble sk textonly" id="say"></div>
        <span class="spacer"></span>
        <button class="sk2 icon-btn" id="undo" aria-label="Undo">${ICON.undo}</button>
        <button class="sk icon-btn" id="clear" aria-label="Erase all">${ICON.eraser}</button>
        <button class="sk2 primary" id="done" aria-label="Check my writing" style="height:64px">${ICON.check}<span class="textonly">Done</span></button>
      </div>`);
    cleanup.push(() => { clearTimeout(timer); pad && pad.destroy(); });
    requestAnimationFrame(() => drawLetter($('#modelc'), model, { lines: true, start: true }));

    let speech = '';
    function bubble(full, short, spoken) {
      speech = spoken || full;
      const t = words(full, short);
      const el = $('#say');
      el.innerHTML = t ? wordSpans(t) : '';
      el.style.display = t ? '' : 'none';
      if (me.level !== 'read') say(speech, el);
    }
    function makePad(lineMode) {
      const seen = pad && pad.penSeen;   // keep palm rejection on between steps
      if (pad) pad.destroy();
      const old = $('#padc'), c = old.cloneNode(false);
      old.replaceWith(c);
      pad = new WritingPad(c, lineMode ? {
        unit: LINE_UNIT, align: 'left',
        onLockedTap: (x) => explainAt(x),
        onStrokeStart: () => clearTimeout(timer),
        onStrokeEnd: () => {
          clearTimeout(timer);
          const n = updateCount();
          // Auto-check once the line is full (the kid can always tap Done sooner).
          if (n >= lineInfo().target) timer = setTimeout(checkLine, 1600);
        },
      } : {
        onStrokeStart: () => clearTimeout(timer),
        onStrokeEnd: () => { clearTimeout(timer); if (pad.strokes.length >= model.strokes.length) timer = setTimeout(checkBig, 900); },
      });
      pad.penSeen = !!seen;
      pad.ghostDx = lineMode ? 0.15 - model.box.x0 : 0;
    }
    // Line mode helpers
    function lineInfo() {
      const step = model.box.w + LETTER_GAP;
      return { step, target: Math.max(3, pad.slots(model.box.w, LETTER_GAP) - 1) };
    }
    function splitLine() {
      const groups = GRADER.splitLetters(pad.unitStrokes());
      // Only the first letter can be the traced example, and only if it sits in the first slot.
      const first = groups[0];
      const isExample = first && (first.x0 + first.x1) / 2 < pad.ghostDx + model.box.x1 + 0.1;
      return { example: isExample ? [first] : [], own: isExample ? groups.slice(1) : groups };
    }
    function updateCount() {
      if (STAGES[stage].ghost !== 'line' || !pad) return 0;
      const n = splitLine().own.length, { target } = lineInfo();
      $('#count').innerHTML = `<b>${Math.min(n, target)}</b> of ${target} <span class="textonly">${esc(letter)}'s</span>`;
      $('#count').classList.toggle('full', n >= target);
      return n;
    }
    function applyGuides() {
      const { step, target } = lineInfo();
      pad.ghostRepeat = guides ? { count: target + 1, step } : null;
      // Without trace guides, show where each letter goes (teacher can turn this off).
      pad.slotGuides = !guides && data.spacingGuides !== false ? { count: target + 1, step, from: 1 } : null;
      pad.render();
      const b = $('#guides');
      b.innerHTML = `<span class="textonly">Trace guides: </span><b>${guides ? 'On' : 'Off'}</b>`;
      b.setAttribute('aria-pressed', guides ? 'true' : 'false');
      b.classList.toggle('go', guides);
    }
    function lineHow(intro) {
      const { target } = lineInfo();
      const start = intro ? 'Now a whole line, small like on real paper! ' : '';
      bubble(start + (guides ? `Trace all ${target + 1} of them across the line.` : `Trace the first one, then write ${target} more on your own.`),
        guides ? `Trace ${target + 1} ${letter}'s!` : `Write ${target} ${letter}'s!`,
        start + (guides ? `Trace all ${target + 1} of them.` : `Trace the first one, then write ${target} more ${letterName(letter)}s.`));
    }
    function setStage(n) {
      stage = n; fails = 0;
      const lineMode = STAGES[n].ghost === 'line';
      $('#practice').classList.toggle('linemode', lineMode);
      $('#padbox').classList.toggle('now', n === 2 || lineMode);
      $('#stages').innerHTML = STAGES.map((s, k) => `<div class="${k < n ? 'done' : k === n ? 'now' : ''}"><b class="${k % 2 ? 'sk2' : 'sk'}"></b><span class="textonly">${s.name}</span></div>`).join('');
      $('#fb').innerHTML = '';
      requestAnimationFrame(() => {
        makePad(lineMode);
        pad.setModel(model, lineMode ? 'trace' : STAGES[n].ghost);
        drawLetter($('#modelc'), model, { lines: true, start: true });
        if (lineMode) {
          // Early on, every slot has a trace guide. Once a kid passes a line
          // without guides, they start off. Either way, kids can flip it.
          if (guides === null) guides = !((me.unguided || {})[bestKey]);
          applyGuides();
          updateCount();
          lineHow(true);
        }
      });
      const lines = [
        [`Let's trace ${letterName(letter)}! Start on the green dot.`, 'Trace it!'],
        ['Now follow the dots.', 'Follow the dots!'],
        ['Just the green dot this time. You got this!', 'Start at the dot!'],
        null,
      ][n];
      if (lines) bubble(lines[0], lines[1], n === 0 ? `Let's write ${letterName(letter)}, like ${model.word}! ${lines[0]}` : lines[0]);
    }
    const chipsHTML = (checks) => checks.map((c, k) =>
      `<div class="chip ${k % 2 ? 'sk2' : 'sk'} ${c.ok ? 'good' : 'fix'}">${c.ok ? '✓ ' : ''}<span class="textonly">${CHECKNAME[c.key]}</span>${me.level === 'listen' && !c.ok ? '•' : ''}</div>`).join('');

    // Big letter: pass to move on to the next step.
    function checkBig() {
      clearTimeout(timer);
      if (pad.locked) return;            // already checking, or Blot is drawing
      if (!pad.hasInk()) { say('Write your letter first, then tap the check!'); nudge(); return; }
      const r = GRADER.grade(pad.unitStrokes(), model, STAGES[stage].level);
      logAttempt(camp, letter, 'practice', stage, r);
      $('#fb').innerHTML = chipsHTML(r.checks) + `<div class="score">${r.score}%</div>`;
      if (r.ok) {
        bubble(pick(PRAISE), pick(PRAISE));
        pad.locked = true;
        setTimeout(() => { pad.locked = false; setStage(stage + 1); }, 1400);
      } else {
        fails++;
        const tip = TIPS[r.tips[0]] || TIPS.shape;
        bubble(tip[0], tip[1]);
        pad.locked = true;
        setTimeout(() => {
          pad.locked = false; pad.clear();
          if (fails >= 3) { bubble("Watch me first, then you try!", 'Watch Blot!'); pad.playModel(); fails = 0; }
        }, 1600);
      }
    }

    // Full line: split into letters, score each, report a line percentage.
    // Tap a graded letter: show what it got right and what to fix.
    function explainAt(x) {
      if (!lastResults || !$('#explain')) return;
      const k = lastResults.findIndex(({ g }) => x >= g.x0 - 0.2 && x <= g.x1 + 0.2);
      if (k < 0) return;
      const r = lastResults[k].r;
      pad.marks.forEach((m) => { m.selected = false; });
      const mark = pad.marks.find((m) => m.x0 === lastResults[k].g.x0);
      if (mark) mark.selected = true;
      pad.render();
      const tip = r.tips.length ? TIPS[r.tips[0]] : null;
      $('#explain').innerHTML = `<b>Letter ${k + 1}: ${r.score}%</b> ` +
        (r.checks || []).map((c, j) => `<span class="chip ${j % 2 ? 'sk2' : 'sk'} ${c.ok ? 'good' : 'fix'}">${c.ok ? '✓' : '✗'} <span class="textonly">${CHECKNAME[c.key]}</span></span>`).join(' ') +
        (tip ? ` <span class="textonly">${esc(tip[0])}</span>` : '');
      say(tip ? `${r.score} percent. ${tip[0]}` : `${r.score} percent. That one looks great!`);
    }
    function nudge() {
      const b = $('#padbox'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
      setTimeout(() => b.classList.remove('shake'), 500);
    }
    function checkLine(manual) {
      clearTimeout(timer);
      if (pad.locked) return;            // already checked; the result is on screen
      const { example, own } = splitLine();
      const { target } = lineInfo();
      if (!own.length) {
        // Always speak this one, even at Read level, so Done never feels dead.
        const t = ['Write your own letters after the first one, then tap the check!', 'Keep writing!'];
        bubble(t[0], t[1]); if (me.level === 'read') say(t[0]); nudge(); return;
      }
      if (own.length < target - 1 && !manual) return;
      const want = target;
      const results = own.map((g) => ({ g, r: GRADER.grade(g.strokes, model, guides ? 'easy' : 'strict') }));
      results.forEach(({ r }) => logAttempt(camp, letter, guides ? 'line-guided' : 'line', 3, r));
      // Letters jammed together look like one wide blob.
      const crowded = own.some((g) => g.x1 - g.x0 > model.box.w * 1.75);
      let pct = Math.round(results.reduce((t, x) => t + x.r.score, 0) / results.length);
      if (own.length < want - 1) pct = Math.round(pct * own.length / want);   // a short line can't score full marks
      const stars = pct >= 90 ? 3 : pct >= 80 ? 2 : pct >= 65 ? 1 : 0;
      lastResults = results;
      pad.setMarks(own.map((g, k) => ({ x0: g.x0, x1: g.x1, good: results[k].r.score >= passMark(), label: me.level === 'listen' ? '' : results[k].r.score + '' })).concat(
        example.map((g) => ({ x0: g.x0, x1: g.x1, good: true, label: '' }))));
      pad.locked = true;
      // Most common problem across the line
      const count = {};
      results.forEach(({ r }) => { if (r.score < passMark() && r.tips[0]) count[r.tips[0]] = (count[r.tips[0]] || 0) + 1; });
      let top = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      if (crowded) top = 'spacing';
      if (own.length < want - 1) top = 'fillLine';
      const good = results.filter((x) => x.r.score >= passMark()).length;
      lineNo++;
      const passed = pct >= passMark();
      // Only lines written without guides count toward stars and best score.
      if (!guides) {
        const prog = progressOf(camp);
        prog[letter] = Math.max(prog[letter] || 0, stars);
        me.best = me.best || {};
        me.best[bestKey] = Math.max(me.best[bestKey] || 0, pct);
        if (passed) { me.unguided = me.unguided || {}; me.unguided[bestKey] = true; }
      }
      save();
      const head = guides ? (passed ? 'Great tracing!' : 'Good try!') : pct >= 90 ? 'Whoa, amazing line!' : passed ? 'Nice line!' : 'Good try!';
      const tipText = top ? TIPS[top][0] : '';
      bubble(`${pct}%! ${head} ${tipText}`.trim(), `${pct}%! ${head}`, `${pct} percent! ${head} ${passed ? '' : tipText}`);
      if (me.level === 'read') say(speech);
      const idx = i.letters.indexOf(letter), next = i.letters[idx + 1];
      // Results sit under the line (no pop-up), so the colored letter scores stay visible.
      const resultsHTML = `
        <div class="results card sk2">
          <div class="resnum"><div class="score big">${pct}%</div>${starsHTML(stars)}</div>
          <div class="restext">
            <div class="reshead">${head}${guides ? ' <span class="chip sk" style="font-size:17px">traced</span>' : ''}</div>
            <div class="textonly">${good} of ${results.length} letters look great.${top ? ' ' + esc(TIPS[top][0]) : ''}</div>
            <div class="explain" id="explain"><span class="textonly">Tap any letter to see how it scored.</span></div>
            ${me.level === 'listen' && top ? `<div class="chip sk2 fix">${TIPS[top][1]}</div>` : ''}
          </div>
          <div class="resbtns">
            <button class="sk ${passed ? '' : 'primary'}" data-a="again">${ICON.undo}<span class="textonly">Another line</span></button>
            ${guides && passed ? `<button class="sk2 primary" data-a="noguides"><span class="textonly">Try it with </span>guides off</button>` :
              passed ? (next ? `<button class="sk2 primary" data-a="next">Next: ${next}</button>` : `<button class="sk2 primary" data-a="island">${i.name}</button>`) : `<button class="sk2" data-a="island">${i.name}</button>`}
          </div>
        </div>`;
      $('#fb').innerHTML = resultsHTML;
      app.classList.add('showing-results');   // tools hide; the next step is one of the buttons above
      $('#fb').querySelectorAll('[data-a]').forEach((btn) => btn.onclick = () => {
        app.classList.remove('showing-results');
        if (btn.dataset.a === 'again') { pad.locked = false; setStage(3); }
        else if (btn.dataset.a === 'noguides') { guides = false; pad.locked = false; setStage(3); }
        else if (btn.dataset.a === 'next') practice(camp, id, next);
        else island(camp, id);
      });
    }
    $('#back').onclick = () => island(camp, id);
    $('#watch').onclick = () => {
      if (!pad) return;
      if (STAGES[stage].ghost !== 'line') pad.clear();
      pad.playModel(); say(model.steps.join(' '));
    };
    $('#hear').onclick = () => say(speech, $('#say'));
    $('#undo').onclick = () => { clearTimeout(timer); if (pad.locked) return; pad.undo(); updateCount(); };
    $('#clear').onclick = () => { clearTimeout(timer); if (pad.locked) return; pad.clear(); updateCount(); };
    $('#guides').onclick = () => {
      if (pad.locked) return;
      guides = !guides; applyGuides();
      lineHow(false);
      if (me.level === 'read') say(guides ? 'Trace guides on!' : 'Trace guides off. You got this!');
    };
    $('#done').onclick = () => STAGES[stage].ghost === 'line' ? checkLine(true) : checkBig();
    setStage(0);
  }

  // ---------- 6. Boss: Rune Caster ----------
  function boss(camp, id) {
    const i = findIsland(camp, id), set = LETTERS[camp];
    const HP = 9;
    let hp = HP, hearts = 3, combo = 0, letter = null, timer = null, busy = false;
    const pool = i.letters.slice();
    show(`
      <div class="topbar">
        <button class="sk" id="back" aria-label="Back">${ICON.back}<span class="textonly">${i.name}</span></button>
        <div class="grow"><h1>Boss: <span class="hl" style="--hl:#C9B3FF">The Smudge</span></h1><p class="sub textonly">Write each rune to crack its shield</p></div>
        <div class="hearts" id="hearts"></div>
      </div>
      <div class="arena">
        <div class="smudge">
          <div class="hp sk"><i id="hp" style="width:100%"></i></div>
          <div id="monster">${ICON.smudge}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:18px">
          <div class="row"><div class="bubble sk2" id="cast" style="font-size:28px"></div><button class="speak sk" id="hear" aria-label="Hear it">${ICON.speaker}</button></div>
          <div class="circle"><canvas id="bossc" aria-label="Casting circle"></canvas></div>
        </div>
      </div>
      <div class="bottom">
        <div class="feedback" id="fb"></div><span class="spacer"></span>
        <button class="sk2 icon-btn" id="undo" aria-label="Undo">${ICON.undo}</button>
        <button class="sk2 primary" id="done" aria-label="Cast it" style="height:64px">${ICON.check}<span class="textonly">Cast</span></button>
      </div>`);
    const pad = new WritingPad($('#bossc'), {
      onStrokeStart: () => clearTimeout(timer),
      onStrokeEnd: () => { clearTimeout(timer); if (letter && pad.strokes.length >= set[letter].strokes.length) timer = setTimeout(cast, 900); },
    });
    cleanup.push(() => { clearTimeout(timer); pad.destroy(); });
    const drawHearts = () => $('#hearts').innerHTML = [0, 1, 2].map((k) => ICON.heart(k < hearts)).join('');
    function nextRune() {
      let l; do { l = pool[Math.floor(Math.random() * pool.length)]; } while (l === letter && pool.length > 1);
      letter = l;
      pad.clear(); pad.setModel(set[l], 'none');
      const t = words(`Cast ${l}!`, `Cast ${l}!`);
      $('#cast').innerHTML = me.level === 'listen'
        ? `<canvas data-draw style="width:70px;height:70px"></canvas>`
        : `${esc(t)}`;
      if (me.level === 'listen') requestAnimationFrame(() => drawLetter($('#cast canvas'), set[l]));
      say(`Write ${letterName(l)}, like ${set[l].word}!`);
    }
    function cast() {
      clearTimeout(timer);
      if (busy || !pad.hasInk()) return;
      busy = true;
      const r = GRADER.grade(pad.unitStrokes(), set[letter], 'strict');
      logAttempt(camp, letter, 'boss', 3, r);
      const dmg = r.score >= 90 ? 3 : r.score >= 80 ? 2 : r.score >= 70 ? 1 : 0;
      $('#fb').innerHTML = `<div class="score">${r.score}%</div>` + (dmg ? `<span class="chip sk good">${dmg === 3 ? 'Critical hit!' : 'Hit!'}</span>` : `<span class="chip sk fix textonly">${(TIPS[r.tips[0]] || TIPS.shape)[1]}</span>`);
      const mon = $('#monster');
      if (dmg) {
        combo++; hp = Math.max(0, hp - dmg - (combo >= 3 ? 1 : 0));
        mon.classList.add('zap'); setTimeout(() => mon.classList.remove('zap'), 600);
        say(dmg === 3 ? 'Critical hit!' : 'Hit!');
      } else {
        combo = 0; hearts--;
        mon.classList.add('shake'); setTimeout(() => mon.classList.remove('shake'), 500);
        say((TIPS[r.tips[0]] || TIPS.shape)[0]);
      }
      $('#hp').style.width = (hp / HP * 100) + '%';
      drawHearts();
      setTimeout(() => {
        busy = false;
        if (hp <= 0) return win();
        if (hearts <= 0) return lose();
        nextRune();
      }, 1600);
    }
    function win() {
      me.boss = me.boss || {}; me.boss[camp + ':' + id] = true; save();
      say(`You beat the Smudge! ${i.name} is rewritten!`);
      modal(`${ICON.blot(80)}<h2>You beat the Smudge!</h2><p class="sub textonly">${i.name} is rewritten.</p>${starsHTML(3)}<button class="sk2 primary" data-a>Back to the map</button>`,
        (el, close) => el.querySelector('[data-a]').onclick = () => { close(); map(camp); });
    }
    function lose() {
      say('The Smudge slipped away. Practice a little and try again!');
      modal(`${ICON.blot(80)}<h2>The Smudge slipped away!</h2><div class="row"><button class="sk" data-a="practice">${i.name}</button><button class="sk2 primary" data-a="again">Try again</button></div>`,
        (el, close) => el.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { close(); b.dataset.a === 'again' ? boss(camp, id) : island(camp, id); }));
    }
    $('#back').onclick = () => island(camp, id);
    $('#hear').onclick = () => letter && say(`Write ${letterName(letter)}, like ${set[letter].word}!`);
    $('#undo').onclick = () => { clearTimeout(timer); pad.undo(); };
    $('#done').onclick = cast;
    drawHearts();
    requestAnimationFrame(nextRune);
  }

  // Keep the screen from scrolling or zooming while writing.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  window.INKWELL = { profiles, data: () => data };
  profiles();
})();
