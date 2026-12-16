// Screens, map and clock. The rules are in engine.js.
(function () {
  'use strict';
  const { D, I, CAT, Q, TNAME, ROLE } = IL;
  const $ = (s, el = document) => el.querySelector(s), ui = $('#ui'), app = $('#app');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const READ = 3, CLOCK = 25, PIN_OK = 25;

  /* ---------- saved on this phone only ---------- */
  const KEY = 'ilgame-v1'; let st = IL.blank();
  try { st = Object.assign(IL.blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { /* private mode: play without saving */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) { /* same */ } };
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  /* ---------- sound and touch ---------- */
  let ac = null;
  function tone(list) {
    if (!st.snd) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      let t = ac.currentTime;
      list.forEach(([f, d, g = 0.08]) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d); t += d * 0.7; });
    } catch (_) { /* no audio, no problem */ }
  }
  const buzz = (p) => { if (st.snd && navigator.vibrate) navigator.vibrate(p); };
  const SND = { 10: [[392, 0.14], [440, 0.16]], 20: [[392, 0.14], [440, 0.16]], 30: [[392, 0.12], [523, 0.18]], 60: [[392, 0.12], [523, 0.12], [659, 0.2]], 85: [[392, 0.1], [523, 0.1], [659, 0.1], [784, 0.24]], 100: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.35]] };

  /* ---------- map ---------- */
  const NS = 'http://www.w3.org/2000/svg', svg = $('#map'), M = D.map;
  const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  (function draw() {
    const defs = el('defs', {}, svg);
    [['u', M.out], ['i', M.isr], ['w', M.wb]].forEach(([k, d]) => el('path', { d }, el('clipPath', { id: 'cl-' + k }, defs)));
    M.land.forEach((d) => el('path', { d, class: 'land' }, svg));
    M.reg.forEach((r) => { const g = el('g', r.c ? { 'clip-path': `url(#cl-${r.c})` } : {}, svg); el('path', { d: r.d, class: 'reg' + (r.w ? ' w' : '') + (r.a === 'gaza' ? ' gz' : ''), style: `--h:${r.h}` }, g); });
    el('path', { d: M.kin, class: 'reg w' }, svg); el('path', { d: M.dead, class: 'reg w' }, svg);
    el('path', { d: M.jor, class: 'riv' }, svg); el('path', { d: M.gl, class: 'gline' }, svg); el('path', { d: M.gaza, class: 'cline' }, svg); el('path', { d: M.out, class: 'cline' }, svg);
  })();
  const gHl = el('g', {}, svg);
  const roadD = M.route.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join('');
  const gRoad = el('g', {}, svg); el('path', { d: roadD, class: 'road' }, gRoad); el('path', { d: roadD, class: 'road2' }, gRoad);
  const trail = el('path', { class: 'trail', d: '' }, gRoad);
  const gDots = el('g', {}, svg), jeep = el('g', {}, svg);
  jeep.innerHTML = '<ellipse cx="0" cy="11" rx="19" ry="3.5" fill="rgba(0,0,0,.25)"/><g class="jb"><rect x="-17" y="-13" width="21" height="3" rx="1.5" fill="#3b2a20"/><path d="M-18 6V-3Q-18-6-15-6L-13-10H2L7-4L15-2Q18-1 18 2V6Z" fill="var(--jeep)" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/><path d="M-11-4.5L-9.5-8.5H-4V-4.5ZM-2-4.5V-8.5H1.2L4.6-4.5Z" fill="#dff0f5"/><circle cx="-10" cy="7" r="4.6" fill="#22302b" stroke="#fff" stroke-width="1.2"/><circle cx="10" cy="7" r="4.6" fill="#22302b" stroke="#fff" stroke-width="1.2"/><circle cx="-10" cy="7" r="1.5" fill="#cfd8d3"/><circle cx="10" cy="7" r="1.5" fill="#cfd8d3"/></g>';
  let cam = { x: 190, y: 480, s: 2.4 }, jf = 0, dots = [];
  const size = () => [app.clientWidth || 375, app.clientHeight || 700];
  function paint() {
    const [w, h] = size(), s = cam.s;
    svg.setAttribute('viewBox', `${cam.x - w / 2 * s} ${cam.y - h / 2 * s} ${w * s} ${h * s}`);
    svg.classList.toggle('far', s > 1.5);
    const p = IL.along(jf); jeep.setAttribute('transform', `translate(${p.x} ${p.y - 8 * s}) scale(${s})`);
    $('.jb', jeep).setAttribute('transform', p.dx < -0.01 ? 'scale(-1 1)' : '');
    trail.setAttribute('d', jf > 0 ? M.route.filter((q) => q[2] < jf).map((q, i) => (i ? 'L' : 'M') + q[0] + ' ' + q[1]).join('') + `L${p.x} ${p.y}` : '');
    dots.forEach((d) => d.g.setAttribute('transform', `translate(${d.x} ${d.y}) scale(${s})`));
  }
  // where the map is free of panels, in px from the top
  function free() { const [, h] = size(), a = $('[data-top]', ui), b = $('[data-bot]', ui), r0 = app.getBoundingClientRect().top; const t = a ? a.getBoundingClientRect().bottom - r0 : 0, u = b ? h - b.offsetHeight : h; return u - t > 90 ? [t, u] : [0, h]; }
  function aim(box, pad = 34, min = 0.28) {
    const [w, h] = size(), [t, u] = free(), bw = box[2] - box[0], bh = box[3] - box[1];
    const s = Math.max(min, bw / Math.max(60, w - 2 * pad), bh / Math.max(50, u - t - 2 * pad));
    return { s, x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2 + (h / 2 - (t + u) / 2) * s };
  }
  let anim = 0;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function go(to, ms, jTo) {
    const id = ++anim, c0 = { ...cam }, j0 = jf, j1 = jTo == null ? jf : jTo; if (still.matches || document.hidden) ms = 0;
    return new Promise((done) => {
      if (!ms) { cam = { ...to }; jf = j1; paint(); done(id === anim); return; }
      const t0 = performance.now();
      const step = (now) => {
        if (id !== anim) { done(false); return; }
        const t = Math.min(1, Math.max(0, (now - t0) / ms)), k = ease(t);
        cam = { x: c0.x + (to.x - c0.x) * k, y: c0.y + (to.y - c0.y) * k, s: Math.exp(Math.log(c0.s) + (Math.log(to.s) - Math.log(c0.s)) * k) }; jf = j0 + (j1 - j0) * k; paint();
        if (t < 1) requestAnimationFrame(step); else done(true);
      }; requestAnimationFrame(step);
    });
  }
  const ISRAEL = [40, 0, 420, 1005];
  const around = (f, r = 95) => { const p = IL.along(f); return [p.x - r, p.y - r * 0.7, p.x + r, p.y + r * 0.7]; };
  const ahead = (f) => { const p = IL.along(f); return [p.x - 100, p.y - 25, p.x + 100, p.y + 120]; };   // while thinking, look at the road still to come
  function clearMap() { gHl.textContent = ''; gDots.textContent = ''; dots = []; }
  function dot(xy, text, cls = '', dy = -9) { const g = el('g', { class: 'dot ' + cls }, gDots); el('circle', { r: cls ? 6 : 4 }, g); if (text) el('text', { y: dy }, g).textContent = text; dots.push({ g, x: xy[0], y: xy[1], w: (text || '').length * 7.5, dy }); return g; }
  const regs = (id) => { const x = I[id]; return M.reg.filter((r) => (x.k === 'a' ? r.a === x.key : r.id === x.key)); };
  function light(id, cls = '') { regs(id).forEach((r) => { const g = el('g', r.c ? { 'clip-path': `url(#cl-${r.c})` } : {}, gHl); el('path', { d: r.d, class: 'hl ' + cls }, g); }); }
  const boxOf = (id) => { const x = I[id]; if (x.k === 'a' || x.k === 'r') { const b = regs(id).map((r) => r.bb); return [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[2])), Math.max(...b.map((q) => q[3]))]; } return x.xy ? [x.xy[0] - 4, x.xy[1] - 4, x.xy[0] + 4, x.xy[1] + 4] : null; };
  const join = (a, b) => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  // hide names that would sit on top of a more important one (dots are added least important first)
  function tidy() {
    const s = cam.s, kept = [];
    dots.slice().reverse().forEach((d) => { const t = $('text', d.g); if (!t) return; const b = [d.x / s - d.w / 2, d.y / s + d.dy - 12, d.x / s + d.w / 2, d.y / s + d.dy + 4]; const hit = kept.some((k) => b[0] < k[2] && b[2] > k[0] && b[1] < k[3] && b[3] > k[1]); t.style.display = hit ? 'none' : ''; if (!hit) kept.push(b); });
  }

  /* ---------- keyboard: keep everything inside the part of the screen that is really visible ---------- */
  const vv = window.visualViewport; let refit = null, fullH = 0;
  function fit() {
    if (vv) { const inField = document.activeElement && document.activeElement.tagName === 'INPUT'; if (!inField) fullH = Math.max(vv.height, window.innerHeight); app.style.height = vv.height + 'px'; app.style.transform = vv.offsetTop > 1 ? `translateY(${vv.offsetTop}px)` : ''; app.classList.toggle('kb', inField && fullH - vv.height > 120); }
    paint(); if (refit) refit();
  }
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); } window.addEventListener('resize', fit);

  /* ---------- cards ---------- */
  const KC = { l: () => 'geo', p: (x) => x.r, c: () => 'geo', a: () => 'geo', r: () => 'geo', e: () => 'ev' };
  const PK = { city: 'עיר או מועצה מקומית', kib: 'קיבוץ', mosh: 'מושב', vil: 'יישוב', water: 'נחל, נהר או מעיין', nat: 'טבע', old: 'אתר עתיק', hood: 'שכונה', site: 'אתר' };
  const tc = (p) => `var(--t${p >= 100 ? 100 : p >= 80 ? 85 : p >= 60 ? 60 : p >= 30 ? 30 : 10})`, tune = (p) => SND[p >= 100 ? 100 : p >= 80 ? 85 : p >= 60 ? 60 : p >= 30 ? 30 : 10];
  const ROLES = ['pm', 'pres', 'def', 'cos'];
  const kind = (x) => (x.k === 'p' ? IL.label(x) : x.k === 'l' ? `${PK[x.pk]} · ${I['r:' + x.rg].sh}` : x.k === 'c' ? (x.cap ? `בירת ${x.cap}` : I['r:' + x.rg].sh) : x.k === 'a' ? 'חבל ארץ' : x.k === 'r' ? 'אזור במפה' : 'ציר הזמן');
  // the four people in office when it happened
  const cast = (x, now) => `<div class="cast">${ROLES.filter((q) => x.h[q]).map((q) => { const a = x.h[q].map((id) => I[id]); return `<div class="${q === now ? 'now' : ''}" style="--kc:var(--${q})"><img src="${a[0].img}" alt=""><b>${a.map((p) => p.sh).join(' ואז ')}</b><span>${{ pm: 'ראש ממשלה', pres: 'נשיא', def: 'שר ביטחון', cos: 'רמטכ״ל' }[q]}</span></div>`; }).join('')}</div>`;
  function card(id, r = Math.random) {
    const x = I[id]; let body = '', y = '';
    if (x.k === 'p') {
      y = x.sp + (x.party.length ? ' · ' + [...new Set(x.party)].join(', ') : '');
      const two = IL.shuffle(x.ev, r).slice(0, 2).sort((a, b) => x.ev.indexOf(a) - x.ev.indexOf(b));
      body = `<ul>${two.map((e) => `<li>${e}</li>`).join('')}</ul>`;
      const also = Object.values(I).filter((q) => q.k === 'p' && q.who === x.who && q !== x); if (also.length) body += `<p>היה גם ${also.map((q) => IL.label(q)).join(', ')}.</p>`;
    } else if (x.k === 'c') body = x.cap ? '' : `${x.d ? `<p>${x.d}</p>` : ''}<ul>${x.facts.map((e) => `<li>${e}</li>`).join('')}</ul>`;
    else if (x.k === 'e') { y = x.when; body = `<p>${x.d}</p>`; }
    else body = x.d ? `<p>${x.d}</p>` : '';
    return `<div class="card" style="--kc:var(--${KC[x.k](x)})">${x.img ? `<img src="${x.img}" alt="">` : ''}<div class="b"><div class="k">${kind(x)}</div><h3>${x.n}</h3>${y ? `<div class="y num">${y}</div>` : ''}${body}</div></div>${x.k === 'e' ? cast(x) : ''}`;
  }

  /* ---------- home ---------- */
  let R = null;   // the round being played
  const TOPICS = [['pm', 'ראשי ממשלה'], ['def', 'שרי ביטחון'], ['cos', 'רמטכ״לים'], ['pres', 'נשיאים'], ['event', 'מלחמות ואירועים'], ['map', 'מקומות בארץ']];
  const GROUPS = [['pm', 'ראשי ממשלה', (x) => x.k === 'p' && x.r === 'pm'], ['def', 'שרי ביטחון', (x) => x.k === 'p' && x.r === 'def'], ['cos', 'רמטכ״לים', (x) => x.k === 'p' && x.r === 'cos'], ['pres', 'נשיאים', (x) => x.k === 'p' && x.r === 'pres'],
    ['event', 'מלחמות ואירועים', (x) => x.k === 'e'], ['place', 'מקומות', (x) => x.k === 'l' || (x.k === 'c' && !x.cap)], ['reg', 'אזורים', (x) => x.k === 'a' || x.k === 'r'], ['cap', 'בירות', (x) => x.k === 'c' && x.cap]];
  function home() {
    stopClock(); R = null; gRoad.style.display = jeep.style.display = ''; svg.classList.remove('tap'); document.activeElement && document.activeElement.blur(); clearMap();
    const t = today(), done = st.days[t] != null, mid = !done && st.daily && st.daily.date === t && st.daily.ans.length, sk = IL.streak(st.days, t);
    ui.innerHTML = `<div class="hero" data-top><h1>מהחרמון לאילת</h1><p>7 שאלות. כל נקודה מקדמת אותך דרומה.</p></div><div class="grow"></div>
      <div class="sheet" data-bot>
        <button class="btn p" data-a="daily">${done ? `האתגר היומי: ${st.days[t]} נקודות` : mid ? 'להמשיך את האתגר היומי' : 'האתגר היומי'}</button>
        <div class="two"><button class="btn" data-a="free" data-t="all">סיבוב חופשי</button><button class="btn" data-a="album">ללמוד</button></div>
        <div class="lab">סיבוב בנושא אחד</div>
        <div class="chips">${TOPICS.map(([k, s]) => `<button class="chip" data-a="free" data-t="${k}">${s}</button>`).join('')}</div>
        <div class="facts num"><span>רצף: <b>${sk}</b> ${sk === 1 ? 'יום' : 'ימים'}</span><span>שיא: <b>${st.best}</b></span><span>סיבובים: <b>${st.rounds}</b></span></div>
        <div class="two low"><button class="btn" data-a="atlas">המפה המלאה</button><button class="btn" data-a="how">הסבר והגדרות</button></div>
      </div>`;
    refit = () => { go(aim(ISRAEL, 14), 0); }; jf = 0; refit();
  }

  /* ---------- a round ---------- */
  function startRound(mode, topic) {
    const t = today(), rnd = Math.random;
    if (mode === 'daily') {
      if (st.days[t] != null && st.daily && st.daily.date === t) { R = { mode, cats: st.daily.cats, ans: st.daily.ans, score: st.daily.score, shown: [], over: true }; jf = Math.min(1, R.score / 700); return end(true); }
      if (!st.daily || st.daily.date !== t || !st.daily.cats.every((c) => CAT[c])) st.daily = { date: t, cats: IL.daily(t), ans: [], score: 0, shown: [] };
      R = { mode, date: t, cats: st.daily.cats, ans: st.daily.ans.slice(), score: st.daily.score, shown: (st.daily.shown || []).slice(), i: st.daily.ans.length };
    } else R = { mode, topic, cats: IL.free(topic, st.recent, rnd), ans: [], score: 0, shown: [], i: 0 };
    jf = Math.min(1, R.score / 700);
    if (R.i >= Q) return closingStart(); ask();
  }
  const usedNow = () => R.ans.map((a) => a.id).filter(Boolean);
  const bar = (now) => `<div class="top"><button class="x" data-a="quit" aria-label="יציאה">✕</button><div class="prog">${R.cats.map((_, i) => `<i class="${i < R.ans.length ? 'd' : i === now ? 'n' : ''}"></i>`).join('')}</div><div class="pts num" aria-label="נקודות">${R.score}</div></div>`;
  let tick = 0, left = 0, pre = 0, shownAt = 0;
  function stopClock() { clearInterval(tick); tick = 0; }
  function ask() {
    const c = CAT[R.cats[R.i]]; R.c = c; R.hint = null; R.miss = 0; R.state = 'ask'; shownAt = Date.now(); clearMap();
    ui.innerHTML = `<div data-top>${bar(R.i)}<div class="sign"><div><h2>${c.t}</h2>${c.sub ? `<p class="sub">${c.sub}</p>` : ''}<span class="worth num">${c.one ? `שווה ${c.pt} נקודות` : 'הרבה תשובות נכונות · נדירה שווה יותר'}</span></div></div>
      ${st.clock ? `<div class="clock" id="clk"><b class="num">${CLOCK}</b><div class="bar"><i></i></div></div>` : ''}</div><div class="grow"></div>
      <form class="dock" data-bot autocomplete="off"><div id="sub"><div class="rowb"><div class="msg" id="msg" aria-live="polite">${st.clock ? 'קוראים את השאלה…' : 'בלי שעון. קח את הזמן.'}</div><button type="button" class="link" data-a="hint">רמז</button></div></div>
      <div class="ask"><input id="inp" type="text" enterkeyhint="go" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="התשובה שלך" aria-label="התשובה שלך"><button class="btn p">נוסעים</button></div></form>`;
    $('#inp').focus({ preventScroll: true });
    refit = () => go(aim(ahead(jf), 10), 0); go(aim(ahead(jf), 10), 500);
    stopClock(); if (st.clock) { pre = READ; left = CLOCK; R.t = Date.now(); tick = setInterval(beat, 200); }
  }
  function beat() {
    if (R.state !== 'ask') return stopClock(); const now = Date.now(); let dt = (now - R.t) / 1000; R.t = now; if (dt > 2) dt = 0.2;   // coming back from another app does not burn the clock
    if (pre > 0) { pre -= dt; if (pre <= 0 && $('#msg').textContent.startsWith('קוראים')) $('#msg').textContent = ''; return; }
    const b4 = Math.ceil(left); left -= dt; const n = Math.max(0, Math.ceil(left)), k = $('#clk');
    $('b', k).textContent = n; $('i', k).style.transform = `scaleX(${Math.max(0, left / CLOCK)})`; k.classList.toggle('low', n <= 5);
    if (n < b4 && n <= 5 && n > 0) tone([[660, 0.07, 0.04]]);
    if (left <= 0) reveal(null);
  }
  const why = (id) => { const x = I[id]; return x.k === 'p' ? `${IL.label(x)}, ${x.sp}` : x.k === 'l' ? kind(x) : x.k === 'c' ? (x.cap ? `בירת ${x.cap}` : I['r:' + x.rg].sh) : x.k === 'e' ? x.when : kind(x); };
  function say(t, bad = true) { const m = $('#msg'); if (!m) return; m.textContent = t; m.className = 'msg' + (bad ? ' bad' : ''); if (bad) { tone([[196, 0.16, 0.06]]); buzz(30); } }
  function submit(text) {
    if (R.state !== 'ask') return; const c = R.c, m = IL.match(c, text), x = m.id && I[m.id], i = $('#inp');
    if (m.s === 'short') return;
    if (m.s === 'ok') return take(m.id, m.fix);
    if (m.s === 'choose') {
      $('#sub').innerHTML = `<div class="msg" id="msg">${m.fix ? 'התכוונת לזה?' : 'למי או למה התכוונת?'}</div><div class="chips">${m.ids.slice(0, 4).map((id) => `<button type="button" class="chip" data-a="pick" data-id="${esc(id)}">${I[id].n}</button>`).join('')}</div>`; return;
    }
    i.select();
    if (c.one && m.s === 'wrong') { R.miss++; const n = IL.score(c, c.m[0], 0, false, R.miss).p; say(`לא ${x.n.replace(/\s*\(.*?\)/g, '')}. נסה שוב, עכשיו זה שווה ${n}.`); }
    else if (m.s === 'wrong') say(x.k === 'e' || x.k === 'p' ? `${x.sh || x.n} לא מתאים כאן (${why(m.id)}). נסה אחר.` : `${x.sh || x.n} לא עונה על השאלה (${why(m.id)}). נסה אחר.`);
    else if (m.s === 'maybe') say(`${x.sh || x.n}: מקרה גבולי, לא נספר ולא נפסל. נסה אחר.`);
    else if (m.s === 'first') say('צריך גם שם משפחה.');
    else say(c.topic === 'map' ? 'לא מצאתי מקום כזה. בדוק את הכתיב או נסה אחר.' : c.topic === 'event' ? 'לא מצאתי אירוע כזה. נסה אחר.' : 'לא זיהיתי את השם. נסה שוב או אחר.');
  }
  function take(id, fix) {
    if (R.state !== 'ask') return; const w = I[id].who; if (!R.c.one && usedNow().some((u) => u === id || (w && I[u].who === w))) { $('#inp') && $('#inp').select(); return say('כבר ענית את זה בסיבוב הזה. נסה אחר.'); }
    reveal(id, fix);
  }
  function askHint() {
    if (R.state !== 'ask' || R.hint) return; shownAt = Date.now(); R.hint = IL.hint(R.c, st, usedNow(), Math.random); $('#inp').blur(); $('.ask').remove();
    $('#sub').innerHTML = `<div class="msg" id="msg">אחת מהארבע נכונה. ניסיון אחד, עד 20 נקודות.</div><div class="opts">${R.hint.opts.map((id) => `<button type="button" class="btn" data-a="opt" data-id="${esc(id)}">${!I[id] ? id.slice(2) : I[id].k === 'p' ? I[id].n : I[id].sh || I[id].n}</button>`).join('')}</div>`;
    go(aim(ahead(jf), 10), 300);
  }
  function reveal(id, fix) {
    if (R.state !== 'ask') return; stopClock(); R.state = 'reveal'; shownAt = Date.now(); const c = R.c, hinted = !!R.hint; document.activeElement && document.activeElement.blur();
    const s = id ? IL.score(c, id, st.got[id] || 0, hinted, R.miss) : { p: 0 };
    const more = c.one ? c.e || null : IL.suggest(c, st, [...usedNow(), ...(id ? [id] : []), ...R.shown], Math.random) || IL.suggest(c, st, id ? [id] : [], Math.random);
    R.ans.push({ c: c.id, id: id || null, p: s.p }); R.score += s.p;
    if (id) { st.got[id] = (st.got[id] || 0) + 1; if (st.box[id]) IL.grade(st, id, true, today()); }
    if (more) { st.seen[more] = (st.seen[more] || 0) + 1; R.shown.unshift(more); }
    if (c.one && !id) { const key = c.e || c.m[0]; IL.grade(st, key, false, today()).k = c.e ? c.topic : 'fact'; R.missed = (R.missed || []).concat(key); st.seen[c.m[0]] = (st.seen[c.m[0]] || 0) + 1; }   // comes back in a later round
    else if (hinted && !id) R.shown.unshift(R.hint.ok);
    st.recent = st.recent.filter((x) => x !== c.id).concat(c.id).slice(-200);
    if (R.mode === 'daily') st.daily = { date: R.date, cats: R.cats, ans: R.ans, score: R.score, shown: R.shown };
    save(); R.i++;
    tone(id ? tune(s.p) : [[262, 0.2, 0.06], [196, 0.3, 0.06]]); if (id) buzz(s.p >= 60 ? [20, 40, 40] : 20);
    const label = (q) => I[q].k === 'p' ? I[q].n : I[q].sh || I[q].n, geo = IL.group(I[c.m[0]]) === 'm';
    const head = id ? `<div class="res" style="--tc:${tc(s.p)}"><b class="num">${s.p}+</b><span>${s.name}</span></div>${s.worn ? '<div class="small">ענית את זה כבר לפחות שלוש פעמים, ולכן ירדה דרגה. תשובה חדשה שווה יותר.</div>' : ''}${fix ? `<div class="small">תיקנתי כתיב: ${label(id)}</div>` : ''}`
      : `<div class="res" style="--tc:var(--bad)"><b class="num">0</b><span>${c.one ? `התשובה: ${label(c.m[0])}` : hinted && R.hint.miss ? `לא, התשובה הייתה ${label(R.hint.ok)}` : 'נגמר הזמן'}</span></div>`;
    const second = c.one ? c.e : !id && hinted ? R.hint.ok : more, main = c.one ? c.m[0] : id;
    let list = '';
    if (!c.one) {   // a few of the best known and a few of the rare ones; all of them when there are not many
      const by = c.m.slice().sort((a, b) => I[b].v - I[a].v), rows = by.length <= 45 ? by : by.slice(0, 20).concat(by.slice(60).filter((q) => I[q].d).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 15)) === 0).slice(0, 15));
      list = `<details><summary>עוד תשובות נכונות (${c.m.length.toLocaleString('he')})</summary><div class="all">${rows.map((q) => `<div style="--tc:${tc(IL.points(c, q))}"><span>${label(q)}</span><span class="num">${IL.points(c, q)}</span></div>`).join('')}</div></details>`;
    }
    ui.innerHTML = `<div data-top>${bar(-1)}</div><div class="grow"></div><div class="sheet in" data-bot style="max-height:${geo ? 52 : 66}%"><div class="scroll">${head}${c.one && c.e ? `<div class="sec">${I[c.e].n} · ${I[c.e].when}</div>${cast(I[c.e], c.topic)}` : ''}${main ? card(main) : ''}
      ${c.one && c.e ? `<p>${I[c.e].d}</p>` : ''}${second && !c.one ? `<div class="sec">${id ? `תשובה שלא חשבת עליה (${IL.points(c, second)} נקודות)` : 'אחת התשובות הנכונות'}</div>${card(second)}` : ''}${list}</div>
      <button class="btn p" data-a="next">${R.i >= Q ? 'לשאלות הסיום' : 'לשאלה הבאה'}</button></div>`;
    drive(c, main, c.one ? null : second, s.p);
  }
  async function drive(c, id, more, p) {
    const f = Math.min(1, R.score / 700), me = R; refit = null; let b = around(f, 60);
    if (p) { if (!(await go(aim(join(around(jf, 40), around(f, 40)), 20), 350))) return; if (!(await go(aim(around(f, 80), 10), 900 + p * 8, f))) return; }
    if (R !== me || R.state !== 'reveal') return;
    const first = I[c.m[0]], geo = IL.group(first) === 'm', flat = geo && first.k !== 'a' && first.k !== 'r', top = flat ? c.m.slice().sort((a, z) => I[z].v - I[a].v).slice(0, 28) : [];
    if (flat) top.filter((q) => q !== id && q !== more).reverse().forEach((q) => dot(I[q].xy, I[q].n)); else if (geo) [more, id].filter(Boolean).forEach((q) => light(q, q === id ? 'ok' : ''));
    [[more, 'new'], [id, 'me']].forEach(([q, k]) => { if (!q || !I[q].xy) return; const x = I[q], V = { buried: 'קבר', born: 'לידה', lives: 'מגורים', grew: 'ילדות' }; dot(x.xy, x.k === 'p' ? `${x.last} (${V[x.rel]})` : x.sh || x.n, k); b = join(b, boxOf(q)); });
    if (flat && !first.cap && !c.m.some((q) => I[q].cap)) top.forEach((q) => { b = join(b, boxOf(q)); });
    if (!id && !geo && more && !I[more].xy) b = around(f, 90);
    refit = () => { go(aim(b, 40), 0).then(tidy); }; if (await go(aim(b, 40), 700)) tidy();
  }

  /* ---------- three closing questions ---------- */
  function closingStart() { R.state = 'closing'; R.q = IL.closing(st, [...new Set(R.shown.concat(usedNow()))].filter((id) => !(R.missed || []).includes(id)).slice(0, 12), today(), Math.random)
    .map((id) => IL.question(id, Math.random, st.box[id] && st.box[id].b === 0 ? st.box[id].k : '')); R.qi = 0; R.qok = 0; R.q.length ? closingAsk() : end(); }
  function closingAsk() {
    const q = R.q[R.qi]; R.qa = null; shownAt = Date.now(); clearMap(); svg.classList.toggle('tap', q.map === 'pin'); gRoad.style.display = jeep.style.display = q.map ? 'none' : '';
    ui.innerHTML = `<div data-top>${bar(-1)}</div><div class="grow"></div><div class="sheet in" data-bot><div class="rowb small"><span>זוכר מה ראית? שאלה ${R.qi + 1} מתוך ${R.q.length}</span><span class="num">${R.qok} נכונות</span></div>
      <div class="qask">${q.ask}</div>${q.img ? `<img class="qimg" src="${q.img}" alt="">` : ''}${q.big ? `<div class="qbig">${q.big}</div>` : ''}
      ${q.map === 'pin' ? `<div class="qask">לחץ על המקום במפה. עד ${PIN_OK} ק״מ נחשב נכון.</div>` : `<div class="opts">${q.opts.map((o) => `<button class="btn" data-a="cans" data-id="${esc(o.id)}">${o.t}</button>`).join('')}</div>`}<div id="cf"></div></div>`;
    if (q.map === 'hl') light(q.id);
    const box = q.map === 'hl' ? join(boxOf(q.id), [100, 120, 400, 520]) : q.map ? ISRAEL : around(jf, 120);
    refit = () => go(aim(box, 12), 0); go(aim(box, 12), 450);
  }
  function closingAnswer(ans, xy) {
    const q = R.q[R.qi]; if (R.qa) return; let ok, txt;
    if (q.map === 'pin') { const km = IL.kmXY(xy, I[q.id].xy); ok = km <= PIN_OK; txt = ok ? (km <= 8 ? 'מדויק!' : `קרוב: ${Math.round(km)} ק״מ מהמקום.`) : `רחוק: ${Math.round(km)} ק״מ מהמקום.`;
      el('line', { x1: xy[0], y1: xy[1], x2: I[q.id].xy[0], y2: I[q.id].xy[1], class: 'pinl' }, gHl); dot(xy, '', ok ? 'ok' : 'bad'); dot(I[q.id].xy, I[q.id].n, 'ok'); paint();
    } else { ok = ans === q.ans; txt = ok ? 'נכון!' : `התשובה: ${q.opts.find((o) => o.id === q.ans).t}.`; ui.querySelectorAll('[data-a=cans]').forEach((b) => { b.disabled = true; if (b.dataset.id === q.ans) b.classList.add('ok'); else if (b.dataset.id === ans) b.classList.add('no'); }); if (q.map === 'hl') { gHl.textContent = ''; light(q.id, 'ok'); dot(I[q.id].xy, I[q.id].sh, 'ok'); paint(); } }
    R.qa = { ok }; if (ok) R.qok++; IL.grade(st, q.id, ok, today()).k = ok ? '' : q.kind; save(); tone(ok ? SND[30] : [[196, 0.2, 0.06]]);
    $('#cf').innerHTML = `<div class="rowb"><div class="msg ${ok ? 'okc' : 'noc'}">${txt}${ok ? '' : ' נחזור לזה בסיבוב הבא.'}</div><button class="btn p" data-a="cnext">${R.qi + 1 < R.q.length ? 'הבאה' : 'לסיכום'}</button></div>`;
  }
  svg.addEventListener('click', (e) => { if (!R || R.state !== 'closing' || R.qa || !R.q[R.qi] || R.q[R.qi].map !== 'pin') return; const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); closingAnswer(null, [p.x, p.y]); });

  /* ---------- end of the round ---------- */
  function end(again) {
    R.state = 'end'; shownAt = Date.now(); clearMap(); svg.classList.remove('tap'); gRoad.style.display = jeep.style.display = '';
    const f = Math.min(1, R.score / 700), stop = IL.stopAt(f), nx = M.stops[M.stops.indexOf(stop) + 1], best = !again && R.score > st.best;
    if (!again) { st.rounds++; if (best) st.best = R.score; if (R.mode === 'daily') st.days[R.date] = R.score; save(); }
    const sk = IL.streak(st.days, today());
    ui.innerHTML = `<div class="grow"></div><div class="sheet in" data-bot style="max-height:62%"><div class="scroll">
      <div><div class="small">${f >= 1 ? 'הגעת עד הסוף' : f === 0 ? 'עוד לא יצאת לדרך' : 'הגעת עד'}</div><div class="qbig" style="text-align:start;font-size:36px">${f >= 1 ? 'אילת!' : stop[0]}</div>
      <p class="num"><b>${R.score}</b> מתוך 700 נקודות · ${Math.round(f * M.km)} ק״מ בדרך${best ? ' · <b class="okc">שיא חדש</b>' : ''}</p>${nx ? `<p class="small">עוד ${Math.max(1, Math.ceil(nx[1] * 700 - R.score))} נקודות והיית ב${nx[0].replace(/^ה(?=חרמון)/, '')}.</p>` : ''}
      ${R.q && R.q.length ? `<p class="small">שאלות הסיום: ${R.qok} נכונות מתוך ${R.q.length}.</p>` : ''}${R.mode === 'daily' ? `<p class="small">${sk === 1 ? 'יום אחד ברצף.' : sk + ' ימים ברצף.'} אתגר חדש נפתח בחצות.</p>` : ''}</div>
      <div class="all">${R.ans.map((a) => `<div style="--tc:${tc(a.p)}"><span>${CAT[a.c] ? CAT[a.c].sub || CAT[a.c].t : ''}<br><b>${a.id && I[a.id] ? I[a.id].sh && I[a.id].k !== 'p' ? I[a.id].sh : I[a.id].n : 'בלי תשובה'}</b></span><span class="num">${a.p}</span></div>`).join('')}</div></div>
      <div class="two"><button class="btn p" data-a="free" data-t="${R.topic || 'all'}">סיבוב ${R.topic && R.topic !== 'all' ? 'נוסף' : 'חופשי'}</button><button class="btn" data-a="home">למסך הבית</button></div></div>`;
    M.stops.forEach((s) => { if (s !== stop && s[1] <= f) dot([s[2], s[3]], s[0], 'stop'); }); if (stop) dot([stop[2], stop[3]], stop[0], 'stop fin', 22);
    const to = () => aim([60, 0, 400, 1005], 12); refit = () => go(to(), 0).then(tidy); go(to(), 800).then((k) => k && tidy());
    if (!again) tone(f >= 0.6 ? SND[100] : SND[60]);
  }

  /* ---------- album, help ---------- */
  let tab = 'pm', reg = 'all', find = '';
  const isP = (x) => x.k === 'l' || (x.k === 'c' && !x.cap);
  const row = (id) => { const x = I[id]; return `<button class="line" data-a="card" data-id="${esc(id)}"><span><b>${x.k === 'e' ? x.n : x.sh || x.n}</b><span class="small">${x.k === 'e' ? x.when : x.k === 'l' ? kind(x) : x.k === 'c' && !x.cap ? `${PK[x.pk]} · ${I['r:' + x.rg].sh}` : kind(x)}</span></span>${st.got[id] ? '<i aria-label="ענית נכון">✓</i>' : ''}</button>`; };
  function places() {   // the list under the search box
    const L = find ? IL.search(find, (id) => isP(I[id]) || I[id].k === 'r' || I[id].k === 'a') : IL.TOP.filter((id) => reg === 'all' || I[id].rg === reg);
    $('#plist').innerHTML = L.length ? L.slice(0, 80).map(row).join('') + (L.length > 80 ? `<p class="small">מוצגים 80 הבולטים מתוך ${L.length.toLocaleString('he')}. אפשר לחפש כל מקום לפי שם.</p>` : '') : '<p class="small">לא נמצא מקום בשם הזה.</p>';
  }
  function album() {
    const G = GROUPS.find((g) => g[0] === tab), L = IL.IDS.filter((id) => G[2](I[id])), ppl = ROLES.includes(tab); refit = null; clearMap();
    const keep = $('.page .tabs') ? $('.page .tabs').scrollLeft : 0;
    const body = ppl ? `<p class="small">לפי הסדר שבו נכנסו לתפקיד. לחיצה פותחת את הכרטיס. ✓ = כבר ענית נכון.</p><div class="grid">${L.map((id) => { const x = I[id]; return `<button class="tile" data-a="card" data-id="${id}"><img class="im" src="${x.img}" alt="" loading="lazy"><span class="t"><b>${x.sh}${st.got[id] ? ' ✓' : ''}</b><span class="num">${x.sp}</span></span></button>`; }).join('')}</div>`
      : tab === 'place' ? `<input id="find" type="search" placeholder="חיפוש מקום: עיר, קיבוץ, נחל, הר…" aria-label="חיפוש מקום" autocomplete="off" autocorrect="off" spellcheck="false">
        <div class="chips" id="regs"><button class="chip" data-a="reg" data-id="all" aria-pressed="${reg === 'all'}">כל הארץ</button>${IL.IDS.filter((id) => I[id].k === 'r' && !['kinneret', 'deadsea'].includes(I[id].key)).map((id) => `<button class="chip" data-a="reg" data-id="${I[id].key}" aria-pressed="${reg === I[id].key}">${I[id].sh}</button>`).join('')}</div>
        <button class="btn" data-a="regmap">להראות על המפה</button><div id="plist"></div>`
      : `<div>${(tab === 'event' ? L.slice().sort((a, b) => (I[a].s < I[b].s ? -1 : 1)) : L).map(row).join('')}</div>`;
    ui.innerHTML = `<div class="page"><header><h2>ללמוד</h2><button class="x" data-a="home" aria-label="סגירה">✕</button></header>
      <div class="tabs">${GROUPS.map(([k, t]) => `<button class="chip" data-a="tab" data-t="${k}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div><div class="scroll">${body}</div></div>`;
    $('.tabs').scrollLeft = keep; if (tab === 'place') { places(); $('#find').value = find; }
  }
  function pop(id) {
    const x = I[id], d = document.createElement('div'); d.className = 'mask'; d.dataset.a = 'unpop';
    const more = x.k === 'p' && x.ev.length > 2 ? `<div class="sec">מה עוד זוכרים</div><ul class="more">${x.ev.slice(2).map((e) => `<li>${e}</li>`).join('')}</ul>` : '';
    d.innerHTML = `<div class="sheet in" role="dialog"><div class="scroll">${card(id, () => 0.99)}${more}${x.k === 'p' ? `<p class="small">${x.bio}</p><p class="cred">תמונה: ${x.cr}</p>` : x.k === 'l' ? '<p class="cred">התיאור: ויקיפדיה העברית, CC BY-SA.</p>' : ''}</div><div class="${x.xy ? 'two' : 'solo'}">${x.xy ? `<button class="btn p" data-a="show" data-id="${esc(id)}">להראות על המפה</button>` : ''}<button class="btn" data-a="unpop">סגירה</button></div></div>`;
    ui.appendChild(d);
  }
  // one thing, or the best known places of an area, on our map
  function onMap(id) {
    clearMap(); gRoad.style.display = jeep.style.display = 'none'; let b, sheet;
    if (id) {
      const x = I[id], near = IL.TOP.filter((q) => q !== id).slice(0, 60); near.reverse().forEach((q) => dot(I[q].xy, I[q].n));
      if (x.k === 'a' || x.k === 'r') light(id); dot(x.xy, x.k === 'p' ? `${x.last}: ${x.ln}` : x.sh || x.n, 'me'); const c = x.xy; b = x.k === 'a' || x.k === 'r' ? boxOf(id) : [c[0] - 75, c[1] - 75, c[0] + 75, c[1] + 75]; sheet = card(id, () => 0.99);
    } else {
      const L = IL.TOP.filter((q) => reg === 'all' || I[q].rg === reg).slice(0, 45); if (reg !== 'all') light('r:' + reg); L.slice().reverse().forEach((q) => dot(I[q].xy, I[q].n));
      b = reg === 'all' ? ISRAEL : boxOf('r:' + reg); sheet = `<div class="sec">${reg === 'all' ? 'המקומות הבולטים בארץ' : I['r:' + reg].n}</div>${reg === 'all' ? '<p class="small">לתקריב ולכל השכבות: המפה המלאה במסך הבית.</p>' : `<p>${I['r:' + reg].d}</p>`}`;
    }
    ui.innerHTML = `<div class="top" data-top><button class="x" data-a="album" aria-label="חזרה">✕</button></div><div class="grow"></div><div class="sheet in" data-bot style="max-height:45%"><div class="scroll">${sheet}</div><button class="btn p" data-a="album">חזרה ללימוד</button></div>`;
    refit = () => go(aim(b, 26), 0).then(tidy); go(aim(b, 26), 450).then((k) => k && tidy());
  }
  function how() {
    refit = null; const sw = (k, t, d) => `<button class="btn" style="display:flex;justify-content:space-between;gap:12px;text-align:start" data-a="set" data-k="${k}" aria-pressed="${!!st[k]}"><span>${t}<br><span class="small" style="font-weight:400">${d}</span></span><b>${st[k] ? 'פועל' : 'כבוי'}</b></button>`;
    const by = [...new Set(Object.values(I).filter((x) => x.k === 'p').map((x) => `${x.n}: ${x.cr}`))];
    ui.innerHTML = `<div class="page"><header><h2>הסבר והגדרות</h2><button class="x" data-a="home" aria-label="סגירה">✕</button></header><div class="scroll prose">
      <ol><li>יש שאלות עם תשובה אחת, כמו ״מי היה שר הביטחון בזמן מלחמת ששת הימים?״. ככל שהשאלה קשה יותר, היא שווה יותר. כל ניסיון שגוי מוריד 10 נקודות.</li><li>יש שאלות פתוחות, כמו ״מקום בצפון הארץ״. כל תשובה נכונה מתקבלת, ותשובה פחות מוכרת שווה יותר.</li><li>אפשר לענות על כל יישוב, נחל, הר ואתר בארץ: ${D.nPlaces.toLocaleString('he')} מקומות.</li><li>כל נקודה מקדמת את הג׳יפ מהחרמון לכיוון אילת. 700 נקודות מגיעות עד הסוף.</li><li>בסוף הסיבוב שלוש שאלות על מה שראית. מה שלא זכרת חוזר בסיבובים הבאים.</li></ol>
      ${sw('clock', 'שעון', '25 שניות לכל שאלה')}${sw('snd', 'צליל ורטט', 'באייפון יש צליל בלבד')}
      <p class="small">הקושי והנדירות נקבעים לפי כמה קוראים וכותבים על הנושא בוויקיפדיה, ובמקומות גם לפי גודל היישוב. זו הערכה, לא סקר. רשימות האישים נכונות ל־${D.asOf}. ההתקדמות נשמרת רק בטלפון הזה.</p>
      <details><summary>מקורות וקרדיטים לתמונות</summary><p class="cred">גבולות: Natural Earth. מיקומי ערים: GeoNames. צפיות: Wikimedia. רשימת המקומות: Wikidata. תיאורי המקומות: ויקיפדיה העברית, CC BY-SA 4.0. התמונות מוויקישיתוף, הוקטנו ונחתכו.<br>${by.map(esc).join('<br>')}</p></details></div></div>`;
  }

  /* ---------- taps ---------- */
  ui.addEventListener('submit', (e) => { e.preventDefault(); const i = $('#inp'); if (i) submit(i.value); });
  ui.addEventListener('input', (e) => { if (e.target.id === 'find') { find = e.target.value.trim(); places(); return; } const c = $('#sub .chips'); if (c) { $('#sub').innerHTML = '<div class="rowb"><div class="msg" id="msg" aria-live="polite"></div><button type="button" class="link" data-a="hint">רמז</button></div>'; } });
  ui.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (Date.now() - shownAt < 350 && ['next', 'cnext', 'free', 'home', 'cans', 'opt'].includes(a)) return;   // the second half of a double tap
    if (a === 'unpop') { if (b.classList.contains('mask') && e.target !== b) return; $('.mask').remove(); }
    else if (a === 'daily') startRound('daily'); else if (a === 'free') startRound('free', b.dataset.t);
    else if (a === 'home') home(); else if (a === 'quit') quit(); else if (a === 'stay') { $('.mask').remove(); if (R && R.state === 'ask') { R.t = Date.now(); if (st.clock) tick = setInterval(beat, 200); $('#inp') && $('#inp').focus({ preventScroll: true }); } }
    else if (a === 'hint') askHint(); else if (a === 'pick') take(b.dataset.id);
    else if (a === 'opt') { if (R.state !== 'ask') return; if (b.dataset.id === R.hint.ok) reveal(R.hint.ok); else { R.hint.miss = true; reveal(null); } }
    else if (a === 'next') { if (R.i >= Q) closingStart(); else ask(); }
    else if (a === 'cans') closingAnswer(b.dataset.id); else if (a === 'cnext') { R.qi++; if (R.qi < R.q.length) closingAsk(); else end(); }
    else if (a === 'album') album(); else if (a === 'tab') { tab = b.dataset.t; album(); } else if (a === 'card') pop(b.dataset.id);
    else if (a === 'show') onMap(b.dataset.id); else if (a === 'regmap') onMap(null);
    else if (a === 'reg') { reg = b.dataset.id; find = ''; $('#find').value = ''; $('#regs').querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', c === b)); places(); }
    else if (a === 'how') how(); else if (a === 'set') { st[b.dataset.k] = st[b.dataset.k] ? 0 : 1; save(); const y = $('.scroll').scrollTop; how(); $('.scroll').scrollTop = y; }
    else if (a === 'atlas') location.href = 'atlas.html';
  });
  function quit() {
    stopClock(); const d = document.createElement('div'); d.className = 'mask';
    d.innerHTML = `<div class="sheet in" role="dialog"><div class="sec">לצאת מהסיבוב?</div><p>${R.mode === 'daily' ? 'האתגר היומי יישמר, ותוכל להמשיך מהשאלה הזאת.' : 'הנקודות של הסיבוב לא יישמרו. מה שטעית בו יחזור בסיבובים הבאים.'}</p><div class="two"><button class="btn p" data-a="stay">להישאר</button><button class="btn" data-a="home">לצאת</button></div></div>`; ui.appendChild(d);
  }
  window.ILAPP = { get st() { return st; }, get R() { return R; }, go: startRound, home };   // for checks from the console
  fit(); home(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => refit && refit());
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const had = !!navigator.serviceWorker.controller; let once = false;   // a new version arrived: show it now if nobody is mid-round
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once && !R) { once = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
