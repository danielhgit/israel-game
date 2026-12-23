// Screens and clock. The rules are in engine.js, the land in world.js.
(function () {
  'use strict';
  const { D, I, CAT, Q, TNAME } = IL;
  const $ = (s, el = document) => el.querySelector(s), ui = $('#ui'), app = $('#app');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), READ = 3, CLOCK = 25;

  /* ---------- saved on this phone only ---------- */
  const KEY = 'ilgame-v1'; let st = IL.blank();
  try { st = Object.assign(IL.blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { /* private mode: play without saving */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) { /* same */ } };
  IL.migrate(st, today()); save();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  /* ---------- sound and touch ---------- */
  let ac = null;
  function audio() { if (!st.snd) return null; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch (_) { return null; } }
  function pluck(f, at = 0, len = 0.5, g = 0.12, type = 'triangle') {
    const a = audio(); if (!a) return; const t = a.currentTime + at, v = a.createGain(), lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 7, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + len);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, t + len); lp.connect(v).connect(a.destination);
    [[f, 1], [f * 2.004, 0.35]].forEach(([q, k]) => { const o = a.createOscillator(), m = a.createGain(); o.type = type; o.frequency.value = q; m.gain.value = k; o.connect(m).connect(lp); o.start(t); o.stop(t + len); });
  }
  function hiss(len = 0.5, f0 = 300, f1 = 1200, g = 0.05, at = 0) {
    const a = audio(); if (!a) return; const n = a.sampleRate * len, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), p = a.createBiquadFilter(), v = a.createGain(), t = a.currentTime + at; s.buffer = b; p.type = 'bandpass'; p.Q.value = 0.8;
    p.frequency.setValueAtTime(f0, t); p.frequency.exponentialRampToValueAtTime(f1, t + len); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + len * 0.3); v.gain.linearRampToValueAtTime(0.0001, t + len); s.connect(p).connect(v).connect(a.destination); s.start(t);
  }
  const SCALE = [293.7, 349.2, 392, 440, 523.3, 587.3, 698.5, 784];   // d f g a c d: the notes of the whole game
  const S = {
    tap: () => pluck(587.3, 0, 0.09, 0.04), good: (p) => { const n = p >= 100 ? 6 : p >= 80 ? 5 : p >= 60 ? 4 : 3; for (let i = 0; i < n; i++) pluck(SCALE[i + (p >= 80 ? 2 : 0)], i * 0.075, i === n - 1 ? 0.9 : 0.4, 0.12); hiss(0.9, 160, 420, 0.05, 0.25); },
    bad: () => { pluck(146.8, 0, 0.4, 0.16); pluck(138.6, 0.1, 0.5, 0.12); }, no: () => pluck(155.6, 0, 0.18, 0.1), tick: () => pluck(880, 0, 0.06, 0.035), pin: () => { pluck(392, 0, 0.12, 0.09); hiss(0.18, 900, 300, 0.03); }, fly: () => hiss(0.55, 250, 900, 0.035), card: () => { hiss(0.22, 1400, 500, 0.03); pluck(440, 0.05, 0.3, 0.06); },
    end: (f) => { const c = f >= 1 ? [0, 2, 3, 5, 7] : [0, 2, 3, 5]; c.forEach((i, k) => pluck(SCALE[i], k * 0.12, 1.4, 0.12)); if (f >= 1) c.forEach((i) => pluck(SCALE[i], 0.75, 2, 0.08)); }, go: () => { pluck(293.7, 0, 0.4, 0.12); pluck(440, 0.09, 0.4, 0.12); pluck(587.3, 0.18, 0.8, 0.12); hiss(1.1, 90, 260, 0.09, 0.1); },
  };
  const buzz = (p) => { if (st.snd && navigator.vibrate) navigator.vibrate(p); };

  /* ---------- the land ---------- */
  const M = D.map; let W = null;
  const size = () => [app.clientWidth || 375, app.clientHeight || 700];
  // where the picture is free of panels, in px from the top
  function free() { const [, h] = size(), a = $('[data-top]', ui), b = $('[data-bot]', ui), r0 = app.getBoundingClientRect().top, t = a ? a.getBoundingClientRect().bottom - r0 : 0, u = b ? h - b.offsetHeight : h; return u - t > 90 ? [t, u] : [0, h]; }
  const ISRAEL = [40, 0, 420, 1005], join = (a, b) => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  const regs = (id) => { const x = I[id]; return M.reg.filter((r) => (x.k === 'a' ? r.a === x.key : r.id === x.key)); };
  const light = (ids, color) => W.light(ids.flatMap(regs).map((r) => ({ d: r.d, clip: r.c === 'i' ? M.isr : r.c === 'w' ? M.wb : r.c === 'u' ? M.out : '' })), color || 0xffc02e);
  const boxOf = (id) => { const x = I[id]; if (x.k === 'a' || x.k === 'r') { const b = regs(id).map((r) => r.bb); return [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[2])), Math.max(...b.map((q) => q[3]))]; } return x.xy ? [x.xy[0] - 4, x.xy[1] - 4, x.xy[0] + 4, x.xy[1] + 4] : null; };
  const wide = (id, r = 60) => { const [x, y] = I[id].xy; return [x - r, y - r, x + r, y + r]; };
  const near = (id, n = 6) => { const p = I[id].xy; return IL.WHERE.filter((c) => c.lv < 2 && c.m[0] !== id).map((c) => c.m[0]).filter((q) => IL.kmXY(I[q].xy, p) < 75).sort((a, b) => IL.kmXY(I[a].xy, p) - IL.kmXY(I[b].xy, p)).slice(0, n); };   // something to hold on to around a place
  // a town stands wherever the player already knows the way
  const known = (id) => { const q = st.rep['w:' + id]; return !!(st.got[id] || (q && q.b > 0)); }, TOWNS = IL.WHERE.map((c) => ({ id: c.m[0], xy: I[c.m[0]].xy })), litN = () => TOWNS.filter((t) => known(t.id)).length;
  const topH = () => { const a = $('[data-top]', ui); return a ? a.getBoundingClientRect().bottom - app.getBoundingClientRect().top : 0; };   // how far down the words reach, even when the keyboard leaves no room
  let refit = null, view = null;
  // look at something now, and again whenever the panels or the keyboard change size
  function look(f, ms = 600, jTo) { view = f; app.style.setProperty('--top', topH() + 'px'); refit = () => { const t = topH(); app.style.setProperty('--top', t + 'px'); W.ceil = t; W.steer(view()); }; W.ceil = topH(); return W.go(f(), ms, jTo); }
  const show = (box, o, ms, jTo) => look(() => W.aim(box, o), ms, jTo);
  const drive = (f = W.jf) => () => { const p = IL.along(f), [t, b] = free(), [, h] = size(), d = 190, un = 2 * d * 0.3057 / h; return { x: p.x + Math.max(-9, Math.min(9, (200 - p.x) * 0.12)), y: p.y + ((h / 2 - (t + b) / 2) * un) / 0.5 + 4, d, tilt: 58 }; };   // behind the wheel: low over the road
  function clearMap() { W.clearTags(); W.light([]); W.arc(null); }
  const road = (on) => W.jeep(on, 1), hourOf = (s) => Math.min(1, 0.06 + 0.94 * Math.min(1, s / 700));

  /* ---------- keyboard: keep everything inside the part of the screen that is really visible ---------- */
  const vv = window.visualViewport; let fullH = 0;
  function fit() {
    if (vv) { const inField = document.activeElement && document.activeElement.tagName === 'INPUT'; if (!inField) fullH = Math.max(vv.height, window.innerHeight); app.style.height = vv.height + 'px'; app.style.transform = vv.offsetTop > 1 ? `translateY(${vv.offsetTop}px)` : ''; app.classList.toggle('kb', inField && fullH - vv.height > 120); }
    if (W) W.resize(); if (refit) refit();
  }
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); } window.addEventListener('resize', fit);

  /* ---------- pieces ---------- */
  const IC = { x: 'M6 6L18 18M18 6L6 18', list: 'M4 7H20M4 12H20M4 17H14', book: 'M12 6C9 4 6 4 3 5V19C6 18 9 18 12 20C15 18 18 18 21 19V5C18 4 15 4 12 6ZM12 6V20', dots: 'M5 12H5.01M12 12H12.01M19 12H19.01', map: 'M9 4L3 6V20L9 18L15 20L21 18V4L15 6L9 4ZM9 4V18M15 6V20', back: 'M9 5L16 12L9 19' };
  const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
  const KC = { l: () => 'geo', p: (x) => x.r, c: () => 'geo', a: () => 'geo', r: () => 'geo', e: () => 'ev' };
  const PK = { city: 'עיר או מועצה מקומית', kib: 'קיבוץ', mosh: 'מושב', vil: 'יישוב', water: 'נחל, נהר או מעיין', nat: 'טבע', old: 'אתר עתיק', hood: 'שכונה', site: 'אתר' };
  const tc = (p) => `var(--t${p >= 80 ? 3 : p >= 60 ? 2 : p > 0 ? 1 : 0})`, ROLES = ['pm', 'pres', 'def', 'cos'], RN = { pm: 'ראש ממשלה', pres: 'נשיא', def: 'שר ביטחון', cos: 'רמטכ״ל' };
  const kind = (x) => (x.k === 'p' ? IL.label(x) : x.k === 'l' ? `${PK[x.pk]} · ${I['r:' + x.rg].sh}` : x.k === 'c' ? (x.cap ? `בירת ${x.cap}` : I['r:' + x.rg].sh) : x.k === 'a' ? 'חבל ארץ' : x.k === 'r' ? 'אזור במפה' : 'ציר הזמן');
  const nb = (s) => String(s).replace(/–/g, '\u2060–\u2060');   // a range of years stays on one line
  const face = (x, cls = '') => `<span class="ph ${cls}" style="--kc:var(--${x.r})"><img src="${x.img}" alt=""></span>`;
  // the four people in office when it happened
  const cast = (x, now) => `<div class="cast">${ROLES.filter((q) => x.h[q]).map((q) => { const a = x.h[q].map((id) => I[id]); return `<div class="${q === now ? 'now' : ''}" style="--kc:var(--${q})">${face(a[0])}<b>${a.map((p) => p.sh).join(' ואז ')}</b><span>${RN[q]}</span></div>`; }).join('')}</div>`;
  // line = for a person: show this one fact, not two at random; for a place: where it is
  function card(id, r = Math.random, line = '', slim) {
    const x = I[id]; let body = '', y = '';
    if (x.k === 'p') {
      y = nb(x.sp) + (x.party.length ? ' · ' + [...new Set(x.party)].join(', ') : '');
      const two = line ? [line] : IL.shuffle(x.ev, r).slice(0, 2).sort((a, b) => x.ev.indexOf(a) - x.ev.indexOf(b)); body = `<ul>${two.map((e) => `<li>${e}</li>`).join('')}</ul>`;
      const also = Object.values(I).filter((q) => q.k === 'p' && q.who === x.who && q !== x); if (also.length) body += `<p>היה גם ${also.map((q) => IL.label(q)).join(', ')}.</p>`;
    } else if (x.k === 'c') body = x.cap ? '' : `${x.d ? `<p>${x.d}</p>` : ''}<ul>${x.facts.map((e) => `<li>${e}</li>`).join('')}</ul>`;
    else if (x.k === 'e') { y = nb(x.when); body = `<p>${x.d}</p>`; }
    else body = x.d ? `<p>${x.d}</p>` : ''; if (line && x.k !== 'p') y = line;
    return `<div class="card ${x.k === 'p' ? 'who' : ''}" style="--kc:var(--${KC[x.k](x)})">${x.img ? face(x, 'big') : ''}<div class="b"><div class="k">${kind(x)}</div><h3>${x.n}</h3>${y ? `<div class="y num">${y}</div>` : ''}${x.k === 'p' ? '' : body}</div>${x.k === 'p' && !slim ? `<div class="under">${body}</div>` : ''}</div>${x.k === 'e' ? cast(x) : ''}`;
  }
  // a number that lands in the middle of the picture
  function burst(text, sub, cls) { const e = document.createElement('div'); e.className = 'burst ' + cls; const [t, b] = free(); e.style.top = (t + b) / 2 + 'px'; e.innerHTML = `<i></i><b class="num">${text}</b><span>${sub}</span>`; app.appendChild(e); setTimeout(() => e.remove(), calm.matches ? 900 : 1500); }

  // which kind of screen this is: decides where the picture is darkened for words
  function screen(c) { ['at-home', 'in-round', 'at-end', 'on-page'].forEach((q) => app.classList.toggle(q, q === c)); app.classList.remove('words'); }
  const words = (on) => app.classList.toggle('words', on);   // big text over the sky

  function fireworks() { const [w, h] = size(); for (let k = 0; k < 11; k++) { const e = document.createElement('div'); e.className = 'fw'; e.innerHTML = '<i></i>'; e.style.cssText = `left:${w * (0.12 + Math.random() * 0.76)}px;top:${h * (0.1 + Math.random() * 0.3)}px;animation-delay:${1.1 + k * 0.42}s;scale:${0.6 + Math.random() * 0.8};color:var(--${['sun', 'red', 'bone', 'geo'][k % 4]})`; app.appendChild(e); if (!calm.matches) setTimeout(() => hiss(0.5, 900, 140, 0.05), 1100 + k * 420); setTimeout(() => e.remove(), 7500); } }

  /* ---------- home ---------- */
  let R = null;   // the round being played
  const TOPICS = [['all', 'הכול יחד'], ['where', 'איפה במפה?'], ['pm', 'ראשי ממשלה'], ['def', 'שרי ביטחון'], ['cos', 'רמטכ״לים'], ['pres', 'נשיאים'], ['event', 'מלחמות ואירועים'], ['map', 'מקומות בארץ']];
  const GROUPS = [['pm', 'ראשי ממשלה', (x) => x.k === 'p' && x.r === 'pm'], ['def', 'שרי ביטחון', (x) => x.k === 'p' && x.r === 'def'], ['cos', 'רמטכ״לים', (x) => x.k === 'p' && x.r === 'cos'], ['pres', 'נשיאים', (x) => x.k === 'p' && x.r === 'pres'],
    ['event', 'אירועים', (x) => x.k === 'e'], ['place', 'מקומות', (x) => x.k === 'l' || (x.k === 'c' && !x.cap)], ['reg', 'אזורים', (x) => x.k === 'a' || x.k === 'r'], ['cap', 'בירות', (x) => x.k === 'c' && x.cap]];
  function home(ms) {
    stopClock(); R = null; document.activeElement && document.activeElement.blur(); clearMap(); screen('at-home');
    const t = today(), done = st.days[t] != null, mid = !done && st.daily && st.daily.date === t && st.daily.ans.length, sk = IL.streak(st.days, t), due = IL.due(IL.POOL.all, st, t).length, n = litN();
    ui.innerHTML = `<h1 class="title"><span>מהחרמון</span><span>לאילת</span></h1><div class="grow"></div>
      <div class="deck" data-bot>
        <div class="lit"><span><b class="num">${n}</b> מתוך ${TOWNS.length} מקומות כבר על המפה שלך</span><i style="--p:${Math.max(0.012, n / TOWNS.length)}"></i></div>
        ${done ? `<button class="sign" data-a="free" data-t="all"><b>עוד סיבוב</b><span>7 שאלות חדשות</span></button><button class="text facts" data-a="daily">האתגר של היום: <b class="num">${st.days[t]}</b> נקודות</button>`
      : `<button class="sign" data-a="daily"><b>${mid ? 'ממשיכים בדרך' : 'יוצאים לדרך'}</b><span>${mid ? `להמשיך משאלה ${Math.min(Q, st.daily.ans.length + 1)}` : 'האתגר היומי · 7 שאלות'}</span></button>`}
        <div class="stats num facts"><span><b>${sk}</b> ${sk === 1 ? 'יום ברצף' : 'ימים ברצף'}</span><span><b>${due}</b> לחזרה היום</span><span><b>${st.best}</b> שיא</span></div>
        <nav><button data-a="topics">${icon('list')}לפי נושא</button><button data-a="album">${icon('book')}ללמוד</button><button data-a="more">${icon('dots')}עוד</button></nav>
      </div>`;
    W.jf = 0.016; W.hour(0.02, ms === 0); W.clouds(true); road(true); W.towns((c) => known(c.id));
    look(() => { const [w, h] = size(), [, b] = free(), d = 150 * Math.max(1, h / w / 2.1); return { x: 352, y: 47 + (h - b) / h * d * 0.42, d, tilt: 73 }; }, ms == null ? 1100 : ms);
  }
  const drawer = (html, cls = '') => { const d = document.createElement('div'); d.className = 'mask'; d.dataset.a = 'unpop'; d.innerHTML = `<div class="sheet in ${cls}" role="dialog">${html}</div>`; ui.appendChild(d); S.card(); return d; };
  const topics = () => drawer(`<h2>על מה הסיבוב?</h2><div class="pickt">${TOPICS.map(([k, s]) => `<button data-a="free" data-t="${k}" style="--kc:var(--${{ all: 'sun', where: 'geo', map: 'geo', event: 'ev' }[k] || k})">${s}</button>`).join('')}</div>`);
  const more = () => drawer(`<h2>עוד</h2><div class="rows"><button data-a="atlas">${icon('map')}<span><b>האטלס המלא</b><span class="small">כל האזורים, הערים וציר הזמן</span></span></button><button data-a="how">${icon('list')}<span><b>איך משחקים, והגדרות</b><span class="small">ניקוד, חזרות, שעון וצליל</span></span></button></div>`);

  /* ---------- a round ---------- */
  function startRound(mode, topic) {
    const t = today(); topic = topic || 'all'; screen('in-round'); W.clouds(false); clearMap();
    if (mode === 'daily') {
      if (st.days[t] != null && st.daily && st.daily.date === t) { R = { mode, topic, cats: st.daily.cats, ans: st.daily.ans, score: st.daily.score, shown: [], over: true }; return end(true); }
      const old = st.daily, fits = old && old.date === t && old.cats.every((c) => CAT[c]);
      if (fits && old.v !== 3) st.daily = { v: 3, date: t, cats: old.cats, cards: {}, ans: old.ans, score: old.score, shown: old.shown || [], missed: old.ans.filter((a) => !a.id && CAT[a.c].one).map((a) => a.c), cd: [] };   // started with an older version: carry on from the same question
      else if (!fits) st.daily = { v: 3, date: t, ...IL.plan('all', st, t, IL.rng(IL.hash(t))), ans: [], score: 0, shown: [], missed: [], cd: [] };
      R = { mode, topic, ...JSON.parse(JSON.stringify(st.daily)) }; R.i = R.ans.length;
    } else R = { mode, topic, date: t, ...IL.plan(topic, st, t, Math.random), ans: [], score: 0, shown: [], missed: [], cd: [], i: 0 };
    W.jf = Math.min(1, R.score / 700); W.hour(hourOf(R.score)); W.towns((c) => known(c.id)); S.go(); step();
  }
  const keep = () => { if (R.mode === 'daily') st.daily = { v: 3, date: R.date, cats: R.cats, cards: R.cards, ans: R.ans, score: R.score, shown: R.shown, missed: R.missed, cd: R.cd, cl: R.cl }; save(); };
  // what comes now: a card for something new, a question, or the closing questions
  function step() {
    const s = Object.keys(R.cards).filter((i) => +i <= R.i).flatMap((i) => R.cards[i]).find((x) => !R.cd.includes(x));
    if (s) return lesson(s); if (R.i >= Q) return closingStart(); ask();
  }
  const usedNow = () => R.ans.filter((a) => a.id && !CAT[a.c].where).map((a) => a.id);
  const bar = (now) => `<div class="top"><button class="x" data-a="quit" aria-label="יציאה">${icon('x')}</button><div class="prog" aria-hidden="true">${R.cats.map((_, i) => `<i class="${i < R.ans.length ? (R.ans[i].p ? 'd' : 'd z') : i === now ? 'n' : ''}"></i>`).join('')}</div><div class="pts num" aria-label="נקודות">${R.score}</div></div>`;
  let tick = 0, left = 0, pre = 0, shownAt = 0;
  const stopClock = () => { clearInterval(tick); tick = 0; };
  function startClock() { stopClock(); if (st.clock) { pre = READ; left = CLOCK; R.t = Date.now(); tick = setInterval(beat, 200); } }
  const clock = () => (st.clock ? `<div class="clock" id="clk"><div class="bar"><i></i></div><b class="num">${CLOCK}</b></div>` : '');

  /* ---------- a card for something new, before it is asked ---------- */
  function lesson(s) {
    const c = CAT[s], place = c && c.where ? c.m[0] : null, x = !place && !c && I[s]; words(false); R.state = 'card'; R.lesson = s; shownAt = Date.now(); stopClock(); document.activeElement && document.activeElement.blur(); clearMap(); road(!place); S.card();
    const body = place ? card(place, null, IL.rel(place)) : x ? card(s) : card(c.m[0], null, c.sub);
    ui.innerHTML = `<div data-top>${bar(R.i)}</div><div class="grow"></div><div class="sheet in" data-bot style="max-height:${place ? 52 : 74}%"><div class="newt"><b>חדש לך</b><span>תכף תהיה על זה שאלה</span></div><div class="scroll">${body}</div><button class="sign s" data-a="gotit"><b>הבנתי</b></button></div>`;
    if (!place) { W.towns((q) => known(q.id)); return look(drive(), 700); }
    W.towns((q) => q.id === place); light(['r:' + I[place].rg]); near(place).reverse().forEach((q) => W.tag(I[q].xy, I[q].n)); W.tag(I[place].xy, I[place].n, 'me'); S.fly(); show(wide(place), { pad: 14, tilt: 40 }, 900);
  }

  /* ---------- pointing at the map: the first tap comes closer, the next ones correct, a button decides ---------- */
  const pinning = () => R && !R.qa && ((R.state === 'ask' && R.c.where) || (R.state === 'closing' && R.q[R.qi] && R.q[R.qi].pin));
  const pinRow = () => `<div class="pinrow"><button type="button" class="btn" data-a="far">כל הארץ</button><button type="button" class="sign s" data-a="here" id="here" disabled><b>זה כאן</b></button></div>`;
  function pinStart() { R.pin = null; R.close = false; road(false); W.towns(() => false); show(ISRAEL, { pad: 10, tilt: 14 }, 800); }
  function pinPut(xy) {
    R.pin = xy; W.clearTags(); W.tag(xy, '', 'pin'); $('#here').disabled = false; S.pin(); buzz(12); const [w] = size(), [t, u] = free(), [x, y] = W.project(...xy);
    if (R.close && x > w * 0.2 && x < w * 0.8 && y > t + (u - t) * 0.2 && y < u - (u - t) * 0.2) return;   // well inside the view: stay still
    R.close = true; show([xy[0] - 58, xy[1] - 58, xy[0] + 58, xy[1] + 58], { pad: 6, tilt: 30 }, 520); const m = $('#msg'); if (m && R.state === 'ask' && !m.classList.contains('bad')) m.textContent = 'אפשר ללחוץ שוב כדי לדייק.';
  }
  function pinFar() { R.close = false; show(ISRAEL, { pad: 10, tilt: 14 }, 520); }
  // the answer on the map: a flight from the pin to the real place, the town that rises there, and what is around
  function pinShow(id, ok, xy) {
    clearMap(); road(false); light(['r:' + I[id].rg], ok ? 0x5fd08a : 0xffc02e); near(id).reverse().forEach((q) => W.tag(I[q].xy, I[q].n)); if (xy) { W.tag(xy, '', ok ? 'pin' : 'pin bad'); if (IL.kmXY(xy, I[id].xy) > 4) W.arc(xy, I[id].xy, ok ? 0x5fd08a : 0xff5b2e); } W.tag(I[id].xy, I[id].n, 'ok'); W.towns((q) => q.id === id);
    show(join(wide(id, 42), xy ? [xy[0] - 6, xy[1] - 6, xy[0] + 6, xy[1] + 6] : null), { pad: 24, tilt: 42 }, 900);
  }
  const kmText = (km) => (km < 1 ? 'בול במקום' : `${Math.round(km)} ק״מ מהמקום`);

  const askTop = (c, worth) => `<div class="askt" data-top>${bar(R.i)}<h2 class="${c.sub ? 'lead' : ''}">${c.t}</h2>${c.sub ? `<p class="sub">${c.sub}</p>` : ''}<span class="worth num">${worth}</span>${clock()}</div><div class="grow"></div>`;
  function askWhere(c) {
    document.activeElement && document.activeElement.blur();
    ui.innerHTML = `${askTop(c, 'עד 100 נקודות, לפי הקרבה')}<div class="dock" data-bot><div class="rowb"><div class="msg" id="msg" aria-live="polite">לחץ על המקום במפה.</div><button type="button" class="link" data-a="hint">רמז</button></div>${pinRow()}</div>`; pinStart(); startClock();
  }
  function hintWhere() { R.hint = true; light(['r:' + I[R.c.m[0]].rg]); const b = $('#ui [data-a=hint]'); b && b.remove(); $('#msg').textContent = 'המקום באזור המסומן. עכשיו עד 40 נקודות.'; $('#msg').className = 'msg'; S.card(); }
  function revealWhere() {
    if (R.state !== 'ask') return; stopClock(); words(false); R.state = 'reveal'; shownAt = Date.now(); const c = R.c, id = c.m[0], s = R.pin ? IL.pin(id, R.pin, R.hint) : { p: 0, ok: false, km: null };
    settle(c, s.ok ? id : null, s.p, !s.ok ? 'miss' : R.hint ? 'help' : 'good', s.km); const head = !R.pin ? 'נגמר הזמן' : s.ok ? (s.km <= 5 ? 'מדויק!' : 'נכון!') : s.p ? 'קרוב' : 'רחוק';
    ui.innerHTML = `<div data-top>${bar(-1)}</div><div class="grow"></div><div class="sheet in late" data-bot style="max-height:50%"><div class="res" style="--tc:${tc(s.p)}"><b class="num">${s.p ? s.p + '+' : 0}</b><span>${head}</span>${R.pin ? `<em class="num">${kmText(s.km)}</em>` : ''}</div><div class="scroll">${s.ok ? '' : `<p class="small">עד ${IL.PIN} ק״מ נחשב נכון. זה יחזור בסוף הסיבוב.</p>`}${card(id, null, IL.rel(id))}</div><button class="sign s" data-a="next"><b>${R.i >= Q ? 'לשאלות הסיום' : 'ממשיכים'}</b></button></div>`;
    pinShow(id, s.ok, R.pin); W.jf = Math.min(1, R.score / 700); if (s.p) burst('+' + s.p, head, s.ok ? 'ok' : ''); else W.shake();
  }
  const grim = (c) => /טבח|פיגוע|אסון|רצח|נרצח|מעלות|כביש החוף|נחטפו|סברה/.test(c.t + (c.sub || '') + (c.e ? I[c.e].n + I[c.e].d : ''));   // no fanfare over the dead
  // the books, the same for every kind of question
  function settle(c, id, p, how, km) {
    R.ans.push({ c: c.id, id: id || null, p, ...(km == null ? {} : { km: Math.round(km) }) }); R.score += p; if (id) st.got[id] = (st.got[id] || 0) + 1;
    if (how) { IL.learn(st, c, how, today(), R.cd.includes(IL.subj(c))); if (how === 'miss' && !R.missed.includes(c.id)) R.missed.push(c.id); }
    st.recent = st.recent.filter((x) => x !== c.id).concat(c.id).slice(-200); R.i++; keep(); W.hour(hourOf(R.score)); if (p) { if (grim(c)) pluck(293.7, 0, 0.7, 0.09); else S.good(p); buzz(p >= 60 ? [20, 40, 40] : 20); } else { S.bad(); buzz(60); }
  }

  function ask() {
    const c = CAT[R.cats[R.i]]; R.c = c; R.hint = null; R.pin = null; R.miss = 0; R.state = 'ask'; words(true); shownAt = Date.now(); clearMap(); S.fly(); if (c.where) return askWhere(c); road(true); W.towns((q) => known(q.id));
    ui.innerHTML = `${askTop(c, c.one ? `שווה ${c.pt} נקודות` : 'הרבה תשובות נכונות. נדירה שווה יותר')}
      <form class="dock" data-bot autocomplete="off"><div id="sub"><div class="rowb"><div class="msg" id="msg" aria-live="polite">${st.clock ? 'קוראים את השאלה…' : 'בלי שעון. קח את הזמן.'}</div><button type="button" class="link" data-a="hint">רמז</button></div></div>
      <div class="ask"><input id="inp" type="text" enterkeyhint="go" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="התשובה שלך" aria-label="התשובה שלך"><button class="sign s"><b>נוסעים</b></button></div></form>`;
    $('#inp').focus({ preventScroll: true }); look(drive(), 800); startClock();
  }
  function beat() {
    if (R.state !== 'ask') return stopClock(); const now = Date.now(); let dt = (now - R.t) / 1000; R.t = now; if (dt > 2) dt = 0.2;   // coming back from another app does not burn the clock
    if (pre > 0) { pre -= dt; if (pre <= 0 && $('#msg').textContent.startsWith('קוראים')) $('#msg').textContent = ''; return; }
    const b4 = Math.ceil(left); left -= dt; const n = Math.max(0, Math.ceil(left)), k = $('#clk'); $('b', k).textContent = n; $('i', k).style.transform = `scaleX(${Math.max(0, left / CLOCK)})`; k.classList.toggle('low', n <= 5);
    if (n < b4 && n <= 5 && n > 0) S.tick(); if (left <= 0) { if (R.c.where) revealWhere(); else reveal(null); }
  }
  const why = (id) => { const x = I[id]; return x.k === 'p' ? `${IL.label(x)}, ${x.sp}` : x.k === 'l' ? kind(x) : x.k === 'c' ? (x.cap ? `בירת ${x.cap}` : I['r:' + x.rg].sh) : x.k === 'e' ? x.when : kind(x); };
  function say(t, bad = true) { const m = $('#msg'); if (!m) return; m.textContent = t; m.className = 'msg' + (bad ? ' bad' : ''); if (bad) { S.no(); buzz(30); const d = $('.dock'); d.classList.remove('nope'); void d.offsetWidth; d.classList.add('nope'); } }
  function submit(text) {
    if (R.state !== 'ask') return; const c = R.c, m = IL.match(c, text), x = m.id && I[m.id], i = $('#inp');
    if (m.s === 'short') return; if (m.s === 'ok') return take(m.id, m.fix);
    if (m.s === 'choose') { $('#sub').innerHTML = `<div class="msg" id="msg">${m.fix ? 'התכוונת לזה?' : 'למי או למה התכוונת?'}</div><div class="chips">${m.ids.slice(0, 4).map((id) => `<button type="button" class="chip" data-a="pick" data-id="${esc(id)}">${I[id].n}</button>`).join('')}</div>`; return; }
    i.select();
    if (c.one && m.s === 'wrong') { R.miss++; const n = IL.score(c, c.m[0], 0, false, R.miss).p; say(`לא ${x.n.replace(/\s*\(.*?\)/g, '')}. נסה שוב, עכשיו זה שווה ${n}.`); }
    else if (m.s === 'wrong') say(x.k === 'e' || x.k === 'p' ? `${x.sh || x.n} לא מתאים כאן (${why(m.id)}). נסה אחר.` : `${x.sh || x.n} לא עונה על השאלה (${why(m.id)}). נסה אחר.`);
    else if (m.s === 'maybe') say(`${x.sh || x.n}: מקרה גבולי, לא נספר ולא נפסל. נסה אחר.`); else if (m.s === 'first') say('צריך גם שם משפחה.');
    else say(c.topic === 'map' ? 'לא מצאתי מקום כזה. בדוק את הכתיב או נסה אחר.' : c.topic === 'event' ? 'לא מצאתי אירוע כזה. נסה אחר.' : 'לא זיהיתי את השם. נסה שוב או אחר.');
  }
  function take(id, fix) {
    if (R.state !== 'ask') return; const w = I[id].who; if (!R.c.one && usedNow().some((u) => u === id || (w && I[u].who === w))) { $('#inp') && $('#inp').select(); return say('כבר ענית את זה בסיבוב הזה. נסה אחר.'); } reveal(id, fix);
  }
  const optText = (id) => (!I[id] ? id.slice(2) : I[id].k === 'p' ? I[id].n : I[id].sh || I[id].n);
  function askHint() {
    if (R.state !== 'ask' || R.hint) return; if (R.c.where) return hintWhere(); shownAt = Date.now(); R.hint = IL.hint(R.c, st, usedNow(), Math.random); $('#inp').blur(); $('.ask').remove(); S.card();
    $('#sub').innerHTML = `<div class="msg" id="msg">אחת מהארבע נכונה. ניסיון אחד, עד 20 נקודות.</div><div class="opts">${R.hint.opts.map((id) => `<button type="button" class="btn" data-a="opt" data-id="${esc(id)}">${optText(id)}</button>`).join('')}</div>`; look(drive(), 300);
  }
  function reveal(id, fix) {
    if (R.state !== 'ask') return; stopClock(); words(false); R.state = 'reveal'; shownAt = Date.now(); const c = R.c, hinted = !!R.hint; document.activeElement && document.activeElement.blur();
    const s = id ? IL.score(c, id, st.got[id] || 0, hinted, R.miss) : { p: 0 }, more = c.one ? c.e || null : IL.suggest(c, st, [...usedNow(), ...(id ? [id] : []), ...R.shown], Math.random) || IL.suggest(c, st, id ? [id] : [], Math.random);
    if (more) { st.seen[more] = (st.seen[more] || 0) + 1; R.shown.unshift(more); } if (!c.one && hinted && !id) R.shown.unshift(R.hint.ok);
    settle(c, id, s.p, c.one ? (!id ? 'miss' : hinted || R.miss ? 'help' : 'good') : null);   // a miss comes back at the end of this round, and tomorrow
    const label = (q) => (I[q].k === 'p' ? I[q].n : I[q].sh || I[q].n), geo = IL.group(I[c.m[0]]) === 'm', second = c.one ? c.e : !id && hinted ? R.hint.ok : more, main = c.one ? c.m[0] : id;
    const word = id ? s.name : c.one ? `התשובה: ${label(c.m[0])}` : hinted && R.hint.miss ? `לא, התשובה הייתה ${label(R.hint.ok)}` : 'נגמר הזמן', head = `<div class="res" style="--tc:${tc(s.p)}"><b class="num">${id ? s.p + '+' : 0}</b><span>${word}</span></div>`;
    const notes = `${s.worn ? '<p class="small">ענית את זה כבר לפחות שלוש פעמים, ולכן ירדה דרגה. תשובה חדשה שווה יותר.</p>' : ''}${fix ? `<p class="small">תיקנתי כתיב: ${label(id)}</p>` : ''}`; let list = '';
    if (!c.one) {   // a few of the best known and a few of the rare ones; all of them when there are not many
      const by = c.m.slice().sort((a, b) => I[b].v - I[a].v), rows = by.length <= 45 ? by : by.slice(0, 20).concat(by.slice(60).filter((q) => I[q].d).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 15)) === 0).slice(0, 15));
      list = `<details><summary>עוד תשובות נכונות (${c.m.length.toLocaleString('he')})</summary><div class="all">${rows.map((q) => `<div style="--tc:${tc(IL.points(c, q))}"><span>${label(q)}</span><span class="num">${IL.points(c, q)}</span></div>`).join('')}</div></details>`;
    }
    ui.innerHTML = `<div data-top>${bar(-1)}</div><div class="grow"></div><div class="sheet in late" data-bot style="max-height:${geo ? 54 : 68}%">${head}<div class="scroll">${notes}${c.one && c.e ? `${card(main, null, '-', true)}<div><div class="sec">${I[c.e].n}</div><p class="small">${nb(I[c.e].when)}. ${I[c.e].d}</p></div>${cast(I[c.e], c.topic)}<ul class="more" style="--kc:var(--${c.topic})">${IL.shuffle(I[main].ev, Math.random).slice(0, 2).map((e) => `<li>${nb(e)}</li>`).join('')}</ul>` : main ? card(main) : ''}${second && !c.one ? `<div class="sec">${id ? `תשובה שלא חשבת עליה (${IL.points(c, second)} נקודות)` : 'אחת התשובות הנכונות'}</div>${card(second)}` : ''}${list}</div><button class="sign s" data-a="next"><b>${R.i >= Q ? 'לשאלות הסיום' : 'ממשיכים'}</b></button></div>`;
    if (s.p) burst('+' + s.p, s.name, grim(c) ? 'plain' : 'ok'); else W.shake(); after(c, main, c.one ? null : second, s.p);
  }
  // first the jeep drives what was earned, then the camera goes to where the answer belongs
  async function after(c, id, more, p) {
    const f = Math.min(1, R.score / 700), me = R, first = I[c.m[0]], geo = IL.group(first) === 'm', flat = geo && first.k !== 'a' && first.k !== 'r', top = flat ? c.m.slice().sort((a, z) => I[z].v - I[a].v).slice(0, 28) : [];
    if (p && !(await look(drive(f), 1000 + p * 9, f))) return; if (R !== me || R.state !== 'reveal') return; let b = null;
    if (flat) top.filter((q) => q !== id && q !== more).reverse().forEach((q) => W.tag(I[q].xy, I[q].n)); else if (geo) light([more, id].filter(Boolean));
    [[more, 'new'], [id, 'me']].forEach(([q, k]) => { if (!q || !I[q].xy) return; const x = I[q], V = { buried: 'קבר', born: 'לידה', lives: 'מגורים', grew: 'ילדות' }; W.tag(x.xy, x.k === 'p' ? `${x.last} (${V[x.rel]})` : x.sh || x.n, k); b = join(b, boxOf(q)); });
    if (flat && !first.cap && !c.m.some((q) => I[q].cap)) top.forEach((q) => { b = join(b, boxOf(q)); }); if (!b) return look(drive(f), 700);
    const [bw, bh] = [b[2] - b[0], b[3] - b[1]]; if (Math.max(bw, bh) < 70) b = [(b[0] + b[2]) / 2 - 45, (b[1] + b[3]) / 2 - 45, (b[0] + b[2]) / 2 + 45, (b[1] + b[3]) / 2 + 45]; W.towns((q) => known(q.id)); show(b, { pad: 34, tilt: bh > 400 ? 22 : 40 }, 1000);
  }

  /* ---------- closing questions: first what was missed in this round, then what was waiting from other days, then what was just seen ---------- */
  function closingStart() {
    R.state = 'closing';
    if (!R.cl) {
      const L = IL.back(R.topic, st, R.missed, R.cats, today()), seen = [...new Set([...R.shown, ...usedNow()])].filter((id) => IL.canAsk(id) && !L.some((q) => q.c.m[0] === id || q.c.e === id));
      R.cl = { q: [...L.map(({ c, from }) => ({ c: c.id, from })), ...seen.slice(0, Math.max(0, 3 - L.length)).map((s) => ({ s, from: 'seen' }))], qi: 0, qok: 0 }; keep();
    }
    R.q = R.cl.q.map(closingOf); R.qi = R.cl.qi; R.qok = R.cl.qok; R.qi < R.q.length ? closingAsk() : end();
  }
  function closingOf({ c: cid, s, from, re }) {
    if (s) { const q = IL.question(s, Math.random, I[s].k === 'p' ? 'face' : ''); return { ...q, from, pin: q.map === 'pin' ? s : null }; }
    const c = CAT[cid]; if (c.where) return { c, from, re, pin: c.m[0], ask: 'איפה במפה?', big: I[c.m[0]].n };
    const h = IL.hint(c, st, [], Math.random); return { c, from, re, ask: c.sub ? c.t : '', big: c.sub || c.t, ans: h.ok, opts: h.opts.map((id) => ({ id, t: I[id].n })) };
  }
  const FROM = { again: 'טעית בזה קודם. עוד ניסיון', due: 'חזרה מסיבוב קודם', seen: 'זוכר מה ראית?' };
  function closingAsk() {
    const q = R.q[R.qi]; R.qa = null; R.pin = null; words(true); shownAt = Date.now(); clearMap(); road(!q.map && !q.pin); S.fly();
    ui.innerHTML = `<div class="askt" data-top>${bar(-1)}<div class="from"><b>${FROM[q.from]}</b><span class="num">${R.qi + 1} מתוך ${R.q.length}</span></div>${q.ask ? `<p class="lead">${q.ask}</p>` : ''}${q.big ? `<h2 class="${q.big.length > 60 ? 'long' : ''}">${q.big}</h2>` : ''}</div><div class="grow">${q.img ? `<span class="ph huge" style="--kc:var(--${I[q.id].r})"><img src="${q.img}" alt=""></span>` : ''}</div>
      <div class="dock" data-bot><div id="cq">${q.pin ? pinRow() : `<div class="opts">${q.opts.map((o) => `<button class="btn" data-a="cans" data-id="${esc(o.id)}">${o.t}</button>`).join('')}</div>`}</div><div id="cf"></div></div>`;
    if (q.pin) return pinStart(); W.towns((c) => known(c.id)); if (q.map === 'hl') { light([q.id]); return show(join(boxOf(q.id), [100, 120, 400, 520]), { pad: 12, tilt: 24 }, 800); } look(drive(), 700);
  }
  function closingAnswer(ans) {
    const q = R.q[R.qi]; if (R.qa) return; let ok, txt, next = '';
    if (q.pin) { if (!R.pin) return; const s = IL.pin(q.pin, R.pin); ok = s.ok; txt = (ok ? 'נכון! ' : 'לא מדויק: ') + kmText(s.km) + '.'; $('#cq').innerHTML = ''; }
    else { ok = ans === q.ans; txt = ok ? 'נכון!' : `התשובה: ${q.opts.find((o) => o.id === q.ans).t}.`; ui.querySelectorAll('[data-a=cans]').forEach((b) => { b.disabled = true; if (b.dataset.id === q.ans) b.classList.add('ok'); else if (b.dataset.id === ans) b.classList.add('no'); }); if (q.map === 'hl') { light([q.id], 0x5fd08a); W.tag(I[q.id].xy, I[q.id].sh, 'ok'); } }
    R.qa = { ok }; if (ok) R.qok++;
    if (q.c) {
      if (q.from === 'due') IL.learn(st, q.c, ok ? 'good' : 'miss', today());
      if (!ok && !q.re) { const a = { c: q.c.id, from: 'again', re: 1 }; R.cl.q.push(a); R.q.push(closingOf(a)); next = ' עוד מעט ננסה שוב.'; }   // one more try in this round
      else if (!ok) { st.rep[q.c.id] = { b: 0, d: today() }; next = ' זה יחזור בסיבוב הבא.'; }
    }
    R.cl.qi = R.qi + 1; R.cl.qok = R.qok; keep(); if (ok) S.good(30); else { S.bad(); W.shake(); } buzz(ok ? 20 : 60);
    $('#cf').innerHTML = `<div class="rowb"><div class="msg ${ok ? 'okc' : 'noc'}">${txt}${next}</div><button class="sign s" data-a="cnext"><b>${R.qi + 1 < R.q.length ? 'הבאה' : 'לסיכום'}</b></button></div>`; if (q.pin) pinShow(q.pin, ok, R.pin);
  }

  /* ---------- end of the round ---------- */
  function end(again) {
    R.state = 'end'; shownAt = Date.now(); clearMap(); road(true); screen('at-end'); const f = Math.min(1, R.score / 700), stop = IL.stopAt(f), nx = M.stops[M.stops.indexOf(stop) + 1], best = !again && R.score > st.best;
    if (!again) { st.rounds++; if (best) st.best = R.score; if (R.mode === 'daily') st.days[R.date] = R.score; save(); }
    const sk = IL.streak(st.days, today()), tm = IL.due(IL.POOL.all, st, IL.addDays(today(), 1)).length, name = f >= 1 ? 'אילת' : stop[0];
    ui.innerHTML = `<div class="arrive" data-top><span>${f >= 1 ? 'הגעת עד הסוף' : f === 0 ? 'עוד לא יצאת לדרך' : 'הגעת עד'}</span><h2 class="${name.length > 8 ? 'long' : ''}">${name}</h2><p class="num"><b>${R.score}</b> נקודות · ${Math.round(f * M.km)} ק״מ בדרך${best ? ' <em>שיא חדש</em>' : ''}</p></div><div class="grow"></div>
      <div class="sheet in late" data-bot style="max-height:56%"><div class="scroll">
        <ul class="sum">${nx ? `<li>עוד ${Math.max(1, Math.ceil(nx[1] * 700 - R.score))} נקודות והיית ב${nx[0].replace(/^ה(?=חרמון)/, '')}.</li>` : ''}${R.q && R.q.length ? `<li>שאלות הסיום: ${R.qok} נכונות מתוך ${R.q.length}.</li>` : ''}${tm ? `<li>${tm === 1 ? 'דבר אחד מחכה' : `${tm} דברים מחכים`} לחזרה עד מחר.</li>` : ''}${R.mode === 'daily' ? `<li>${sk === 1 ? 'יום אחד ברצף.' : sk + ' ימים ברצף.'} אתגר חדש נפתח בחצות.</li>` : ''}</ul>
        <div class="all">${R.ans.map((a) => `<div style="--tc:${tc(a.p)}"><span>${CAT[a.c] ? CAT[a.c].sub || CAT[a.c].t : ''}<br><b>${a.km != null ? kmText(a.km) : a.id && I[a.id] ? (I[a.id].sh && I[a.id].k !== 'p' ? I[a.id].sh : I[a.id].n) : 'בלי תשובה'}</b></span><span class="num">${a.p}</span></div>`).join('')}</div></div>
      <div class="pinrow"><button class="btn" data-a="home">הביתה</button><button class="sign s" data-a="free" data-t="${R.topic || 'all'}"><b>עוד סיבוב</b></button></div></div>`;
    W.hour(hourOf(R.score)); W.clouds(f < 0.8); W.towns((c) => known(c.id)); M.stops.forEach((s) => { if (s !== stop && s[1] <= f) W.tag([s[2], s[3]], s[0]); }); if (!again) S.end(f); if (!again && f >= 1) fireworks();
    if (again) W.jf = f; const p = IL.along(f); show([p.x - 17, p.y - 9, p.x + 17, p.y + 9], { tilt: 62, pad: 0, min: 120 }, 1500, f);
  }

  /* ---------- study, help ---------- */
  let tab = 'pm', reg = 'all', find = '';
  const isP = (x) => x.k === 'l' || (x.k === 'c' && !x.cap);
  const row = (id) => { const x = I[id]; if (x.k === 'e') return `<button class="line ev" data-a="card" data-id="${esc(id)}"><time>${x.s.slice(0, 4)}</time><span><b>${x.n}</b></span></button>`; return `<button class="line" data-a="card" data-id="${esc(id)}"><span><b>${x.k === 'e' ? x.n : x.sh || x.n}</b><span class="small">${x.k === 'e' ? x.when : x.k === 'l' ? kind(x) : x.k === 'c' && !x.cap ? `${PK[x.pk]} · ${I['r:' + x.rg].sh}` : kind(x)}</span></span>${st.got[id] ? '<i aria-label="ענית נכון">✓</i>' : ''}</button>`; };
  function places() {   // the list under the search box
    const L = find ? IL.search(find, (id) => isP(I[id]) || I[id].k === 'r' || I[id].k === 'a') : IL.TOP.filter((id) => reg === 'all' || I[id].rg === reg);
    $('#plist').innerHTML = L.length ? L.slice(0, 80).map(row).join('') + (L.length > 80 ? `<p class="small">מוצגים 80 הבולטים מתוך ${L.length.toLocaleString('he')}. אפשר לחפש כל מקום לפי שם.</p>` : '') : '<p class="small">לא נמצא מקום בשם הזה.</p>';
  }
  function album() {
    screen('on-page'); const G = GROUPS.find((g) => g[0] === tab), L = IL.IDS.filter((id) => G[2](I[id])), ppl = ROLES.includes(tab); refit = null; clearMap(); const keepX = $('.page .tabs') ? $('.page .tabs').scrollLeft : 0;
    const body = ppl ? `<p class="small">לפי סדר הכניסה לתפקיד. ✓ = כבר ענית נכון.</p><div class="grid">${L.map((id) => { const x = I[id]; return `<button class="tile" data-a="card" data-id="${id}">${face(x)}<b>${x.sh}${st.got[id] ? ' ✓' : ''}</b><span class="num">${nb(x.sp)}</span></button>`; }).join('')}</div>`
      : tab === 'place' ? `<input id="find" type="search" placeholder="חיפוש מקום: עיר, קיבוץ, נחל, הר…" aria-label="חיפוש מקום" autocomplete="off" autocorrect="off" spellcheck="false">
        <div class="chips" id="regs"><button class="chip" data-a="reg" data-id="all" aria-pressed="${reg === 'all'}">כל הארץ</button>${IL.IDS.filter((id) => I[id].k === 'r' && !['kinneret', 'deadsea'].includes(I[id].key)).map((id) => `<button class="chip" data-a="reg" data-id="${I[id].key}" aria-pressed="${reg === I[id].key}">${I[id].sh}</button>`).join('')}</div>
        <button class="sign s" data-a="regmap"><b>להראות על המפה</b></button><div id="plist"></div>`
      : `<div>${(tab === 'event' ? L.slice().sort((a, b) => (I[a].s < I[b].s ? -1 : 1)) : L).map(row).join('')}</div>`;
    ui.innerHTML = `<div class="page"><header><h2>ללמוד</h2><button class="x" data-a="home" aria-label="סגירה">${icon('x')}</button></header><div class="tabs">${GROUPS.map(([k, t]) => `<button data-a="tab" data-t="${k}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div><div class="scroll">${body}</div></div>`; $('.tabs').scrollLeft = keepX; $('.tabs [aria-pressed=true]').scrollIntoView({ inline: 'nearest', block: 'nearest' }); if (tab === 'place') { places(); $('#find').value = find; }
  }
  function pop(id) {
    const x = I[id], more2 = x.k === 'p' && x.ev.length > 2 ? `<div class="sec">מה עוד זוכרים</div><ul class="more">${x.ev.slice(2).map((e) => `<li>${e}</li>`).join('')}</ul>` : '';
    drawer(`<div class="scroll">${card(id, () => 0.99)}${more2}${x.k === 'p' ? `<p class="small">${x.bio}</p><p class="cred">תמונה: ${x.cr}</p>` : x.k === 'l' ? '<p class="cred">התיאור: ויקיפדיה העברית, CC BY-SA.</p>' : ''}</div><div class="pinrow"><button class="btn" data-a="unpop">סגירה</button>${x.xy ? `<button class="sign s" data-a="show" data-id="${esc(id)}"><b>על המפה</b></button>` : ''}</div>`);
  }
  // one thing, or the best known places of an area, on our map
  function onMap(id) {
    clearMap(); road(false); screen('in-round'); W.clouds(false); W.hour(0.3); W.towns((c) => known(c.id)); let b, sheet;
    if (id) {
      const x = I[id], big = x.k === 'a' || x.k === 'r', nr = IL.TOP.filter((q) => q !== id && IL.kmXY(I[q].xy, x.xy) < (big ? 90 : 45)).slice(0, big ? 24 : 12); nr.reverse().forEach((q) => W.tag(I[q].xy, I[q].n)); if (big) light([id]);
      W.tag(x.xy, x.k === 'p' ? `${x.last}: ${x.ln}` : x.sh || x.n, 'me'); b = big ? boxOf(id) : wide(id, 46); sheet = card(id, () => 0.99);
    } else {
      const L = IL.TOP.filter((q) => reg === 'all' || I[q].rg === reg).slice(0, 45); if (reg !== 'all') light(['r:' + reg]); L.slice().reverse().forEach((q) => W.tag(I[q].xy, I[q].n));
      b = reg === 'all' ? ISRAEL : boxOf('r:' + reg); sheet = `<h2>${reg === 'all' ? 'המקומות הבולטים בארץ' : I['r:' + reg].n}</h2>${reg === 'all' ? '<p class="small">לתקריב ולכל השכבות: האטלס המלא, תחת ״עוד״ במסך הבית.</p>' : `<p>${I['r:' + reg].d}</p>`}`;
    }
    ui.innerHTML = `<div class="top" data-top><button class="x" data-a="album" aria-label="חזרה">${icon('x')}</button></div><div class="grow"></div><div class="sheet in" data-bot style="max-height:45%"><div class="scroll">${sheet}</div><button class="sign s" data-a="album"><b>חזרה ללימוד</b></button></div>`; S.fly(); show(b, { pad: 26, tilt: b[3] - b[1] > 400 ? 16 : 38 }, 900);
  }
  function how() {
    screen('on-page'); refit = null; const sw = (k, t, d) => `<button class="sw" data-a="set" data-k="${k}" aria-pressed="${!!st[k]}"><span><b>${t}</b><span class="small">${d}</span></span><i></i></button>`, by = [...new Set(Object.values(I).filter((x) => x.k === 'p').map((x) => `${x.n}: ${x.cr}`))];
    ui.innerHTML = `<div class="page"><header><h2>איך משחקים</h2><button class="x" data-a="home" aria-label="סגירה">${icon('x')}</button></header><div class="scroll prose">${sw('clock', 'שעון', '25 שניות לכל שאלה')}${sw('snd', 'צליל ורטט', 'באייפון יש צליל בלבד')}
      <ol><li>כל נקודה מקדמת את הג׳יפ מהחרמון לכיוון אילת. יוצאים עם הזריחה, ו־700 נקודות מגיעות לאילת בלילה.</li><li>יש שאלות עם תשובה אחת, כמו ״מי היה שר הביטחון בזמן מלחמת ששת הימים?״. ככל שהשאלה קשה יותר, היא שווה יותר. כל ניסיון שגוי מוריד 10 נקודות.</li><li>יש שאלות פתוחות, כמו ״מקום בצפון הארץ״. כל תשובה נכונה מתקבלת, ותשובה פחות מוכרת שווה יותר. אפשר לענות על כל יישוב, נחל, הר ואתר בארץ: ${D.nPlaces.toLocaleString('he')} מקומות.</li>
      <li>בשאלות ״איפה זה?״ לוחצים על המפה. הלחיצה הראשונה מתקרבת, ועוד לחיצה מדייקת. עד 5 ק״מ מהמקום: 100 נקודות. עד ${IL.PIN} ק״מ נחשב נכון.</li><li>כל מקום שמצאת קם על המפה כעיירה קטנה, ונשאר שם. ${TOWNS.length} מקומות מחכים.</li><li>נושא חדש מוצג קודם בכרטיס, והשאלה עליו באה קצת אחר כך. מקומות שכולם מכירים, כמו חיפה, נשאלים ישר. כך גם בסיבוב בנושא אחד, כשנגמרו הכרטיסים של אותו סיבוב.</li>
      <li>מה שטעית בו חוזר בסוף אותו סיבוב ושוב באתגר של מחר, ואחר כך במרווחים שגדלים עד חודש. כשמצטברות יותר מ־10 חזרות, נכנס רק דבר חדש אחד בכל סיבוב.</li></ol>
      <p class="small">הקושי והנדירות נקבעים לפי כמה קוראים וכותבים על הנושא בוויקיפדיה, ובמקומות גם לפי גודל היישוב. זו הערכה, לא סקר. רשימות האישים נכונות ל־${D.asOf}. ההתקדמות נשמרת רק בטלפון הזה.</p>
      <details><summary>מקורות וקרדיטים</summary><p class="cred">התבליט: Terrain Tiles (Mapzen, ‏SRTM, ‏ETOPO1 ועוד). גבולות: Natural Earth. מיקומי ערים: GeoNames. צפיות: Wikimedia. רשימת המקומות: Wikidata. תיאורי המקומות: ויקיפדיה העברית, CC BY-SA 4.0. תלת־ממד: Three.js. התמונות מוויקישיתוף, הוקטנו, נחתכו ונצבעו.<br>${by.map(esc).join('<br>')}</p></details></div></div>`;
  }

  /* ---------- taps ---------- */
  ui.addEventListener('submit', (e) => { e.preventDefault(); const i = $('#inp'); if (i) submit(i.value); });
  ui.addEventListener('input', (e) => { if (e.target.id === 'find') { find = e.target.value.trim(); places(); return; } const c = $('#sub .chips'); if (c) $('#sub').innerHTML = '<div class="rowb"><div class="msg" id="msg" aria-live="polite"></div><button type="button" class="link" data-a="hint">רמז</button></div>'; });
  $('#map').addEventListener('click', (e) => { if (!pinning()) return; const p = W.pick(e.clientX, e.clientY); if (p) pinPut(p); });
  const leave = () => { screen(''); };
  ui.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b || !W) return; const a = b.dataset.a;
    if (Date.now() - shownAt < 350 && ['next', 'cnext', 'free', 'home', 'cans', 'opt', 'gotit', 'here'].includes(a)) return;   // the second half of a double tap
    if (['tab', 'reg', 'set', 'unpop', 'far', 'next', 'cnext', 'gotit'].includes(a)) S.tap();
    if (a === 'unpop') { if (b.classList.contains('mask') && e.target !== b) return; $('.mask').remove(); } else if (a === 'topics') topics(); else if (a === 'more') more();
    else if (a === 'daily') startRound('daily'); else if (a === 'free') startRound('free', b.dataset.t);
    else if (a === 'home') { leave(); home(); } else if (a === 'quit') quit(); else if (a === 'stay') { $('.mask').remove(); if (R && R.state === 'ask') { R.t = Date.now(); if (st.clock) tick = setInterval(beat, 200); $('#inp') && $('#inp').focus({ preventScroll: true }); } }
    else if (a === 'gotit') { R.cd.push(R.lesson); st.met[R.lesson] = 1; keep(); step(); } else if (a === 'far') pinFar(); else if (a === 'here') { if (R.pin) { if (R.state === 'ask') revealWhere(); else closingAnswer(); } } else if (a === 'hint') askHint(); else if (a === 'pick') take(b.dataset.id);
    else if (a === 'opt') { if (R.state !== 'ask') return; if (b.dataset.id === R.hint.ok) reveal(R.hint.ok); else { R.hint.miss = true; reveal(null); } }
    else if (a === 'next') step(); else if (a === 'cans') closingAnswer(b.dataset.id); else if (a === 'cnext') { R.qi++; if (R.qi < R.q.length) closingAsk(); else end(); }
    else if (a === 'album') { album(); } else if (a === 'tab') { tab = b.dataset.t; album(); } else if (a === 'card') pop(b.dataset.id); else if (a === 'show') onMap(b.dataset.id); else if (a === 'regmap') onMap(null);
    else if (a === 'reg') { reg = b.dataset.id; find = ''; $('#find').value = ''; $('#regs').querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', c === b)); places(); }
    else if (a === 'how') how(); else if (a === 'set') { st[b.dataset.k] = st[b.dataset.k] ? 0 : 1; save(); b.setAttribute('aria-pressed', !!st[b.dataset.k]); } else if (a === 'atlas') location.href = 'atlas.html';
  });
  function quit() {
    stopClock(); drawer(`<h2>לצאת מהסיבוב?</h2><p>${R.mode === 'daily' ? 'האתגר היומי יישמר, ותוכל להמשיך מהשאלה הזאת.' : 'הנקודות של הסיבוב לא יישמרו. מה שטעית בו יחזור בסיבובים הבאים.'}</p><div class="pinrow"><button class="btn" data-a="home">לצאת</button><button class="sign s" data-a="stay"><b>להישאר</b></button></div>`).dataset.a = '';
  }

  /* ---------- start ---------- */
  const oops = (e) => { console.error(e); app.className = 'broken'; ui.innerHTML = '<div class="boot"><h1 class="title"><span>מהחרמון</span><span>לאילת</span></h1><p>המפה לא נטענה. בדוק את החיבור ורענן את הדף.</p></div>'; };
  const V = (document.currentScript && new URL(document.currentScript.src).search) || '';
  createWorld($('#map'), $('#tags'), M, { land: 'land.bin' + V, free, still: () => calm.matches, towns: TOWNS }).then(async (w) => {
    W = w; window.ILAPP = { get st() { return st; }, get R() { return R; }, W, go: startRound, home };   // for checks from the console
    if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load('700 40px Karantina', 'א'), document.fonts.load('700 40px Numbers', '1'), document.fonts.load('700 16px Assistant', 'א1')]), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}); fit(); home(0); app.classList.add('ready');
  }).catch(oops);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const had = !!navigator.serviceWorker.controller; let once = false;   // a new version arrived: show it now if nobody is mid-round
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once && !R) { once = true; location.reload(); } }); navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
