// Game rules without any screen code, so test.js can run them in Node.
// Matching what was typed, points, the daily round, what to teach next, and the spaced repeats.
(function (root) {
  'use strict';
  const D = root.ILDATA, I = D.items, IDS = Object.keys(I);
  IDS.forEach((id) => { const x = I[id]; if (x.img && x.img[0] === '@') x.img = I['p:' + x.img.slice(1)].img; });   // same person, same photo
  const CATS = D.cats.map((c) => (c.num ? { ...c, m: c.m.map((i) => IDS[i]), soft: c.soft.map((i) => IDS[i]), num: 0 } : c));
  CATS.forEach((c) => { c.has = new Set(c.m); c.near = new Set(c.soft || []); c.maybe = c.maybe || []; });
  const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));
  const Q = 7, TIERS = [10, 30, 60, 85, 100], HINT_MAX = 20;
  const TNAME = { 10: 'מוכר מאוד', 20: 'עם רמז', 30: 'מוכר', 60: 'נדיר', 85: 'נדיר במיוחד', 100: 'הנדיר מכולם' };
  const isPlace = (x) => x.k === 'l' || x.k === 'c' || x.k === 'r' || x.k === 'a', group = (x) => (isPlace(x) ? 'm' : x.k);

  /* ---------- text ---------- */
  const FIN = { 'ם': 'מ', 'ן': 'נ', 'ץ': 'צ', 'ף': 'פ', 'ך': 'כ' };
  const clean = (s) => String(s).replace(/[֑-ׇ]/g, (m) => (m === '־' ? ' ' : '')).replace(/[׳״'"`’‘“”.,!?()‎‏]/g, '').replace(/[-–—_/]/g, ' ').toLowerCase();
  const fold = (s) => s.replace(/[םןץףך]/g, (m) => FIN[m]).replace(/י+/g, 'י').replace(/ו+/g, 'ו');
  const norm = (s) => fold(clean(s)).replace(/[^א-תa-z0-9]/g, '');
  const noHe = (s) => fold(clean(s)).split(/\s+/).map((w) => (w.length > 3 ? w.replace(/^ה/, '') : w)).join('').replace(/[^א-תa-z0-9]/g, '');
  // Damerau-Levenshtein (a swap of neighbours is one typo)
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = [], p1 = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let lo = i;
      for (let j = 1; j <= b.length; j++) {
        const k = a[i - 1] === b[j - 1] ? 0 : 1;
        c[j] = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + k);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
        if (c[j] < lo) lo = c[j];
      }
      if (lo > max + 1) return max + 1;
      p2 = p1; p1 = c;
    }
    return p1[b.length];
  }
  const IDX = new Map(), IDX2 = new Map(), KEYS = [];
  const put = (m, k, id) => { if (!k) return; const a = m.get(k); if (!a) m.set(k, [id]); else if (!a.includes(id)) a.push(id); };
  IDS.forEach((id) => I[id].alt.forEach((a) => { const k = norm(a); put(IDX, k, id); put(IDX2, noHe(a), id); KEYS.push([k, id]); }));
  const FIRST = new Set(IDS.filter((id) => I[id].k === 'p').map((id) => norm(I[id].first)));

  // Two entries of one person (Rabin as chief of staff and as prime minister) count as the same answer.
  const inCat = (cat, id) => {
    if (cat.has.has(id) || cat.near.has(id)) return id;
    const w = I[id].k === 'p' && I[id].who;
    return (w && cat.m.find((x) => I[x].who === w)) || null;
  };
  const uniq = (a) => [...new Set(a)];
  // of several places: the one really called that, then the best known
  const best = (ids, k) => ids.reduce((a, b) => { const x = norm(I[a].n) === k, y = norm(I[b].n) === k; return x !== y ? (y ? b : a) : I[b].v > I[a].v ? b : a; });
  const PREFIX = /^\s*(קיבוץ|קבוצת|מושב|מושבת|מושבה|המושבה|העיר|עיר|היישוב|הישוב|יישוב|ישוב|שכונת|השכונה|הכפר|העיירה|עיירה)\s+(?=\S{2})/;
  /* -> {s:'ok',id} {s:'choose',ids} {s:'wrong',id} {s:'maybe',id} {s:'first'} {s:'short'} {s:'none'}; fix = the spelling was corrected */
  function match(cat, text) {
    const k = norm(text); if (k.length < 2) return { s: 'short' };
    const g = group(I[cat.m[0]]);
    const judge = (ids, fix) => {
      const hit = uniq(ids.map((id) => inCat(cat, id)).filter(Boolean));
      if (hit.length === 1) return { s: 'ok', id: hit[0], fix };
      if (hit.length > 1) return g === 'm' && cat.id !== 'areas' ? (fix ? { s: 'choose', ids: hit.sort((a, b) => I[b].v - I[a].v).slice(0, 3), fix } : { s: 'ok', id: best(hit, k), fix }) : { s: 'choose', ids: hit, fix };   // the spring, the kibbutz and the ruin of one name are one answer
      const mb = ids.find((id) => cat.maybe.includes(id)); return mb ? { s: 'maybe', id: mb, fix } : null;
    };
    const bad = (ids, fix) => { const s = ids.filter((id) => group(I[id]) === g); return s.length ? { s: 'wrong', id: best(s, k), fix } : null; };
    const a1 = IDX.get(k), a2 = IDX2.get(noHe(text)), ex = a1 || a2;
    // "יאיר" is a first name, not a slip of "מאיר"; "אריאל" here is not the city
    if (g === 'p' && FIRST.has(k) && !(ex && ex.some((id) => I[id].k === 'p'))) return { s: 'first' };
    if (ex) {
      const r = judge(ex, false); if (r && r.s !== 'maybe') return r;
      const r2 = judge(a2 || [], false); if (r2 && r2.s !== 'maybe') return r2;   // "הגליל" where the answers are the upper, lower and western Galilee
      const w = r || r2 || bad(ex, false); if (w) return w;
    }
    if (g === 'm' && PREFIX.test(text)) { const r = match(cat, text.replace(PREFIX, '')); if (r.s !== 'none') return r; }   // "מושב נהלל"
    const max = k.length >= (g === 'm' ? 10 : 8) ? 2 : k.length >= (g === 'm' ? 5 : 4) ? 1 : 0;
    if (max) {
      const near = (ok) => { let b = max + 1, ids = []; KEYS.forEach(([a, id]) => { if (a.length < 4 || Math.abs(a.length - k.length) > max || !ok(id)) return; const d = dist(k, a, max); if (d < b) { b = d; ids = [id]; } else if (d === b && d <= max) ids.push(id); }); near.d = b; return uniq(ids); };
      const a = near((id) => group(I[id]) === g && inCat(cat, id)); if (a.length) { const r = judge(a, true); return g === 'm' && r.s === 'ok' && (near.d > 1 || k.length < 7) ? { s: 'choose', ids: [r.id], fix: true } : r; }   // an unclear slip is offered, not taken
      const b = near((id) => group(I[id]) === g); if (b.length && g !== 'm') return judge(b, true) || bad(b, true);
    }
    return FIRST.has(k) && g === 'p' ? { s: 'first' } : { s: 'none' };
  }

  /* ---------- points ---------- */
  const RANK = {};
  function points(cat, id) {
    if (cat.one) return cat.pt;
    if (!RANK[cat.id]) {
      const s = cat.m.concat([...cat.near]).sort((a, b) => I[b].v - I[a].v || (a < b ? -1 : 1)), o = {}, n = s.length, z = Math.min(1, n / 220);
      s.forEach((x, i) => {
        const f = n > 1 ? i / (n - 1) : 0;
        o[x] = n > 45 ? (i < 8 * z ? 10 : i < 28 * z ? 30 : i < 75 * z ? 60 : i < 190 * z ? 85 : 100) : f >= 1 ? 100 : f >= 0.7 ? 85 : f >= 0.45 ? 60 : f >= 0.2 ? 30 : 10;
      });
      RANK[cat.id] = o;
    }
    return RANK[cat.id][id];
  }
  // used = how many times this answer was already given in the past; miss = wrong tries in this question
  function score(cat, id, used, hint, miss) {
    if (cat.one) { const p = hint ? HINT_MAX : Math.max(HINT_MAX, cat.pt - 10 * (miss || 0)); return { p, base: cat.pt, worn: false, name: hint ? TNAME[20] : miss ? 'נכון, אחרי ניסיון' : 'נכון!' }; }
    const base = points(cat, id); let p = base, worn = false;
    if (used >= 3 && p > 10) { p = TIERS[TIERS.indexOf(p) - 1]; worn = true; }
    if (hint) p = Math.min(p, HINT_MAX);
    return { p, base, worn, name: hint && p === HINT_MAX ? TNAME[20] : TNAME[p] };
  }

  /* ---------- randomness that repeats for the same date ---------- */
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  /* ---------- where is it on the map? ---------- */
  const kmXY = (a, b) => Math.hypot((a[0] - b[0]) / 250 * 111.32, (a[1] - b[1]) / 250 * 111.32);
  const PIN = 15;   // km: this close counts as knowing the place
  const WHERE = D.where.map(([id, lv, big]) => ({ id: 'w:' + id, topic: 'where', fam: 'w:' + id, where: 1, lv, big, t: `איפה ${I[id].n}?`, m: [id], has: new Set([id]), near: new Set(), maybe: [] }));
  WHERE.forEach((c) => { CAT[c.id] = c; });
  const gap = (id, xy) => Math.max(0, kmXY(I[id].xy, xy) - ((CAT['w:' + id] || {}).big || 0));
  function pin(id, xy, hint) { const km = gap(id, xy), p = km <= 5 ? 100 : km <= 10 ? 80 : km <= PIN ? 60 : km <= 25 ? 30 : 0; return { km, ok: km <= PIN, p: hint ? Math.min(p, 40) : p }; }
  // "about 12 km north-east of Afula": computed, so it is right for every place
  const ANCHOR = ['ירושלים', 'תל אביב', 'חיפה', 'באר שבע', 'אילת', 'טבריה', 'נתניה', 'אשדוד', 'אשקלון', 'עפולה', 'קריית שמונה', 'צפת', 'מצפה רמון', 'דימונה', 'נהריה'].map((n) => 'c:' + n);
  const DIR = ['ממזרח', 'מדרום־מזרח', 'מדרום', 'מדרום־מערב', 'ממערב', 'מצפון־מערב', 'מצפון', 'מצפון־מזרח'];
  function rel(id, from = ANCHOR) {
    const x = I[id].xy, a = from.filter((q) => q !== id && kmXY(I[q].xy, x) >= 4).sort((p, q) => kmXY(I[p].xy, x) - kmXY(I[q].xy, x))[0], y = I[a].xy, km = kmXY(y, x);
    return `כ־${km < 20 ? Math.round(km) : Math.round(km / 5) * 5} ק״מ ${DIR[(Math.round(Math.atan2(x[1] - y[1], x[0] - y[0]) / (Math.PI / 4)) + 8) % 8]} ל${/^ה(כנרת|חרמון|מכתש)/.test(I[a].n) ? I[a].n.slice(1) : I[a].n}, בקו ישר.`;
  }

  /* ---------- what the player remembers ----------
     st.rep[question] = {b: how many times in a row, d: the day to ask again}; st.met[subject] = its card was already shown */
  const INT = [1, 3, 8, 20, 30], HIST = CATS.filter((c) => c.one), OPEN = CATS.filter((c) => !c.one);
  const subj = (c) => c.e || c.id;   // the four offices of one event share a card
  const POOL = { where: WHERE, map: OPEN.filter((c) => c.topic === 'map'), all: [...HIST, ...WHERE], event: HIST.filter((c) => c.e) };
  ['pm', 'pres', 'def', 'cos'].forEach((t) => { POOL[t] = HIST.filter((c) => c.topic === t); });
  const due = (L, st, today) => L.filter((c) => st.rep[c.id] && st.rep[c.id].d <= today).sort((a, b) => { const x = st.rep[a.id], y = st.rep[b.id]; return !x.b !== !y.b ? (x.b ? 1 : -1) : x.d !== y.d ? (x.d < y.d ? -1 : 1) : x.b - y.b; });   // what was missed goes first
  /* how: 'good' | 'help' (a hint or a second try) | 'miss'. fresh = its card was shown in this very round.
     Known without ever seeing a card: ask again in eight days. A miss: again in this round (see back), and tomorrow. */
  function learn(st, c, how, today, fresh) {
    const q = st.rep[c.id], to = (b) => { st.rep[c.id] = { b, d: addDays(today, INT[b]) }; };
    if (how === 'miss') to(0); else if (how === 'help') to(0);
    else if (!q) to(fresh || st.met[subj(c)] ? 1 : 2); else if (q.d <= today) to(Math.min(INT.length - 1, q.b + 1));   // asked before its time: nothing changes
    st.met[subj(c)] = 1; return st.rep[c.id];
  }

  /* ---------- the plan of a round ----------
     Mostly what is waiting to be repeated, and a little that is new. New things get a short card, and the question comes a little later.
     -> {cats: seven question ids, cards: {place in the round: [subjects to show before it]}} */
  const HEAVY = 10;   // more than this waiting: only one new thing in the round
  function plan(topic, st, today, r) {
    const out = [], fresh = new Set(), clash = (c) => out.some((o) => o.id === c.id || o.fam === c.fam), rem = (c) => st.rep[c.id];
    const late = new Map(st.recent.map((id, i) => [id, i + 1])), stale = (L) => shuffle(L, r).sort((a, b) => (late.get(a.id) || 0) - (late.get(b.id) || 0));
    const open = (L, n) => { for (; n > 0; n--) { const s = stale(L); out.push(s.find((c) => !clash(c)) || s.find((c) => !out.includes(c))); } };
    const POOLT = topic === 'all' ? POOL.all : POOL[topic], heavy = topic !== 'map' && due(POOLT, st, today).length > HEAVY;
    function fill(L, n, cards) {
      const end = out.length + n, left = () => end - out.length, add = (S, k) => { for (const c of S) { if (k <= 0 || !left()) return; if (!clash(c)) { out.push(c); k--; } } };
      const few = (S) => { const cnt = (c) => out.filter((o) => o.topic === c.topic).length; return S.sort((a, b) => cnt(a) - cnt(b)); };   // keep the four offices mixed
      const known = () => few(shuffle(L.filter((c) => !rem(c) && st.met[subj(c)]), r));
      const fam = (S) => { const g = new Map(); S.forEach((c) => { const k = subj(c); if (!g.has(k)) g.set(k, []); g.get(k).push(c); }); return [...g.values()]; };
      const novel = () => {
        while (left() && cards > 0) {
          const S = L.filter((c) => !rem(c) && !st.met[subj(c)] && !clash(c)); if (!S.length) return;
          const W = S.filter((c) => c.where), E = fam(S.filter((c) => c.e)).sort((a, b) => I[b[0].e].v - I[a[0].e].v), F = fam(S.filter((c) => c.one && !c.e)).sort((a, b) => I[b[0].m[0]].v - I[a[0].m[0]].v);
          const easy = W.filter((c) => !c.lv), hard = W.filter((c) => c.lv), from = W.length ? (easy.length && (!hard.length || r() < 0.5) ? easy : hard).map((c) => [c]) : F.length && (!E.length || r() < 0.25) ? F : E, g = from[Math.floor(r() * Math.min(6, from.length))];
          if (g[0].where && !g[0].lv) { out.push(g[0]); continue; }   // Haifa needs no introduction
          few(shuffle(g, r)).slice(0, Math.min(2, left())).forEach((c) => out.push(c)); fresh.add(subj(g[0])); cards--;
        }
      };
      add(due(L, st, today), n - Math.max(1, Math.round(n / 4)));
      if (heavy) cards = Math.min(cards, fresh.size ? 0 : 1); { const k = left(); add(known(), k > 1 ? Math.ceil(k / 2) : heavy || r() < 0.33 ? 0 : 1); novel(); }
      add(due(L, st, today), n); add(known(), n);
      add(L.filter(rem).sort((a, b) => (rem(a).d < rem(b).d ? -1 : 1)), n); novel(); add(shuffle(L, r).sort((a, b) => (a.where ? a.lv - b.lv : a.pt - b.pt)), n);   // the easy ones first
    }
    if (topic === 'all') { open(OPEN, 1); fill(HIST, 4, 2); fill(WHERE, 2, 2); }
    else if (topic === 'map') open(POOL.map, Q);
    else fill(POOL[topic], Q, 3);
    // things with a card come later in the round, two questions of one event never side by side
    const first = shuffle(out.filter((c) => !fresh.has(subj(c))), r), g = shuffle([...fresh], r).map((s) => out.filter((c) => subj(c) === s)), later = [0, 1].flatMap((i) => g.map((x) => x[i]).filter(Boolean));
    const seq = first.splice(0, Math.max(1, first.length - later.length)); while (first.length || later.length) { if (later.length) seq.push(later.shift()); if (first.length) seq.push(first.shift()); }
    const cards = {}; fresh.forEach((s) => { const i = Math.max(0, seq.findIndex((c) => subj(c) === s) - 2); (cards[i] = cards[i] || []).push(s); });
    return { cats: seq.map((c) => c.id), cards };
  }
  /* the end of the round: everything missed in it, then a few that were waiting from other days -> [{c, from: 'again' | 'due'}] */
  function back(topic, st, missed, asked, today) {
    const L = topic === 'map' ? [] : due(POOL[topic], st, today).filter((c) => !asked.includes(c.id) && !missed.includes(c.id)), late = L.filter((c) => !st.rep[c.id].b).length, n = Math.min(9 - missed.length, Math.max(3 - missed.length, late, L.length > HEAVY ? 3 : 1));   // yesterday's misses are all asked today
    return [...missed.map((id) => ({ c: CAT[id], from: 'again' })), ...L.slice(0, Math.max(0, n)).map((c) => ({ c, from: 'due' }))];
  }
  // progress kept by the first two versions of the game
  function migrate(st, today) {
    if (st.m3) return st; st.m3 = 1;
    st.recent.forEach((id) => { const c = CAT[id]; if (c && c.one) st.met[subj(c)] = 1; });
    Object.entries(st.box || {}).forEach(([id, b]) => {
      const x = I[id]; if (!x || b.b > 0) return;
      const c = x.k === 'e' ? CAT[`q:${x.sh}:${b.k}`] : x.k === 'p' ? b.k === 'fact' && HIST.find((q) => q.id.startsWith(`f:${id.slice(2)}:`)) : CAT['w:' + id];
      if (c) { st.rep[c.id] = { b: 0, d: today }; st.met[subj(c)] = 1; }
    });
    return st;
  }

  /* ---------- teaching ---------- */
  // Something from this question the player has not used yet: least seen first, and among those the better known ones first.
  function suggest(cat, st, skip, r) {
    if (cat.one) return null;
    const w = new Set(skip.map((id) => I[id].who || I[id].n));
    const L = cat.m.filter((id) => !w.has(I[id].who || I[id].n) && (I[id].k !== 'l' || I[id].d)); if (!L.length) return null;
    const seen = (id) => (st.got[id] || 0) * 3 + (st.seen[id] || 0);
    const top = L.sort((a, b) => I[b].v - I[a].v).slice(0, 120), lo = Math.min(...top.map(seen)), P = top.filter((id) => seen(id) === lo);
    return P[Math.floor(r() * Math.min(4, P.length))];
  }
  const peers = (id) => IDS.filter((q) => I[q].k === 'p' && I[q].r === I[id].r && I[q].who !== I[id].who).sort((a, b) => Math.abs(I[a].num - I[id].num) - Math.abs(I[b].num - I[id].num));
  const TOP = IDS.filter((id) => (I[id].k === 'c' && !I[id].cap) || (I[id].k === 'l' && I[id].d)).sort((a, b) => I[b].v - I[a].v);
  const SETTLE = ['city', 'kib', 'mosh', 'vil'];
  function hint(cat, st, skip, r) {
    if (cat.one) { const ok = cat.m[0]; return { ok, opts: shuffle([ok, ...shuffle(peers(ok).slice(0, 6), r).slice(0, 3)], r) }; }
    const ok = suggest(cat, st, skip, r) || cat.m[0], x = I[ok];
    if (cat.decoys) return { ok, opts: shuffle([ok, ...shuffle(cat.decoys, r).slice(0, 3).map((t) => 'x:' + t)], r) };
    const free1 = (id) => !inCat(cat, id) && !cat.maybe.includes(id);
    let pool = group(x) === 'm' ? TOP.filter((id) => free1(id) && SETTLE.includes(I[id].pk) === SETTLE.includes(x.pk)).slice(0, 140) : IDS.filter((id) => I[id].k === x.k && free1(id));
    if (pool.length < 3) pool = TOP.filter(free1).slice(0, 140);
    const seen = new Set([x.n]), out = [];
    shuffle(pool, r).forEach((id) => { if (out.length < 3 && !seen.has(I[id].n)) { seen.add(I[id].n); out.push(id); } });
    return { ok, opts: shuffle([ok, ...out], r) };
  }

  /* ---------- small questions about what was just seen ---------- */
  const canAsk = (id) => { const x = I[id]; if (!x) return false; return x.k === 'e' ? Object.keys(x.who4).length > 0 : x.k === 'a' ? x.key !== 'gaza' : x.cap !== x.n || !x.cap; };
  const yr = (s) => +s.slice(0, 4);
  const ROLE = { pm: 'ראש הממשלה', pres: 'הנשיא', def: 'שר הביטחון', cos: 'הרמטכ״ל' };
  const RQ = { pm: 'איזה ראש ממשלה', pres: 'איזה נשיא', def: 'איזה שר ביטחון', cos: 'איזה רמטכ״ל' };
  const label = (x) => (x.k === 'p' && x.r !== 'def' ? `${ROLE[x.r]} ה־${x.num}` : x.k === 'p' ? ROLE.def : '');
  const YRS = (x) => new Set(x.t.flatMap((t) => { const o = []; for (let y = yr(t[0]); y <= (t[1] ? yr(t[1]) : 2100); y++) o.push(y); return o; }));
  const noYear = (x) => x.replace(/\s*\([^()]*\d{4}[^()]*\)$/, '').replace(/\s*\(סוף[^()]*\)$/, '');
  /* a question about one answer -> {id, kind, ask, big, img, map:'pin'|'hl'|null, opts:[{id,t}], ans}
     prefer = the kind of question that was missed last time about this answer. Never about years. */
  function question(id, r, prefer) {
    const x = I[id], pick = (a) => a[Math.floor(r() * a.length)], apart = (a, b) => Math.hypot(I[a].xy[0] - I[b].xy[0], I[a].xy[1] - I[b].xy[1]);
    const mk = (kind, ask, big, ans, lab, wrong, more) => ({ id, kind, ask, big, img: '', map: null, ans, opts: shuffle([[ans, lab], ...wrong].map(([i, t]) => ({ id: i, t })), r), ...more });
    const three = (L) => shuffle(L.slice(0, 6), r).slice(0, 3).map((q) => [q, I[q].n]);
    if (x.k === 'p') {
      const same = peers(id), kinds = x.ask.length ? ['face', 'fact', 'fact'] : ['face'], t = kinds.includes(prefer) ? prefer : pick(kinds);
      if (t === 'face') return mk(t, 'מי בתמונה?', '', id, x.n, three(same), { img: x.img });
      const f = pick(x.ask), ys = (f.match(/\d{4}/g) || []).map(Number);   // not someone named in the line, nor someone in office that same year
      return mk(t, `${RQ[x.r]} מזוהה עם זה?`, noYear(f), id, x.n, three(same.filter((q) => !f.includes(I[q].last) && !ys.some((y) => YRS(I[q]).has(y)))));
    }
    if (x.k === 'e') {
      const roles = Object.keys(x.who4), t = roles.includes(prefer) ? prefer : pick(roles), p = x.who4[t];
      return mk(t, CAT[`q:${x.sh}:${t}`].t, '', p, I[p].n, three(peers(p)));
    }
    if (x.cap) return mk('cap', 'איזו עיר היא הבירה של', x.cap + '?', id, x.n, shuffle(IDS.filter((q) => I[q].cap && q !== id), r).slice(0, 3).map((q) => [q, I[q].n]));
    if (x.k === 'c' || x.k === 'l') {
      const rg = 'r:' + x.rg, lab = I[rg], tell = [lab.n, lab.sh].some((t) => t.includes(x.n) || x.n.includes(t));   // "Eilat is in: Eilat" teaches nothing
      if (tell || (prefer ? prefer === 'pin' : r() < 0.5)) return { id, kind: 'pin', ask: 'איפה במפה?', big: x.n, img: '', map: 'pin', opts: [], ans: id };
      const far = IDS.filter((q) => I[q].k === 'r' && q !== rg && !['r:kinneret', 'r:deadsea'].includes(q) && apart(q, id) > 95 && !I[q].ar.some((a) => (x.ar || lab.ar).concat(x.am || []).includes(a))).sort((a, b) => apart(a, id) - apart(b, id));
      return mk('region', 'באיזה אזור נמצא המקום', x.n + '?', rg, lab.sh, shuffle(far.slice(0, 5), r).slice(0, 3).map((q) => [q, I[q].sh]));
    }
    const pool = IDS.filter((q) => I[q].k === x.k && q !== id && I[q].key !== 'gaza').sort((a, b) => apart(a, id) - apart(b, id));
    return mk('hl', 'איך נקרא האזור המסומן?', '', id, x.sh, shuffle(pool.slice(0, 6), r).slice(0, 3).map((q) => [q, I[q].sh]), { map: 'hl' });
  }
  // free search for the study screen: names that start with the text first, then names that contain it
  function search(text, ok) {
    const k = norm(text); if (k.length < 2) return [];
    const a = new Set(), b = new Set(); KEYS.forEach(([q, id]) => { if (!ok(id)) return; const i = q.indexOf(k); if (i === 0) a.add(id); else if (i > 0) b.add(id); });
    const s = (x) => [...x].sort((p, q) => I[q].v - I[p].v); return uniq([...(IDX.get(k) || []).filter(ok), ...s(a), ...s(b)]);
  }

  /* ---------- the drive ---------- */
  const R = D.map.route;
  function along(f) {
    f = Math.max(0, Math.min(1, f)); let i = 1; while (i < R.length - 1 && R[i][2] < f) i++;
    const a = R[i - 1], b = R[i], t = b[2] > a[2] ? (f - a[2]) / (b[2] - a[2]) : 0;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: b[0] - a[0] };
  }
  const stopAt = (f) => D.map.stops.filter((s) => s[1] <= f + 1e-6).pop();

  const blank = () => ({ v: 1, got: {}, seen: {}, box: {}, rep: {}, met: {}, recent: [], best: 0, rounds: 0, days: {}, daily: null, snd: 1, clock: 1 });
  function streak(days, today) { let d = days[today] ? today : addDays(today, -1), n = 0; while (days[d]) { n++; d = addDays(d, -1); } return n; }

  root.IL = { D, I, IDS, CATS, CAT, Q, TNAME, ROLE, POOL, HIST, OPEN, WHERE, ANCHOR, TOP, norm, match, inCat, points, score, hash, rng, shuffle, PIN, pin, rel, subj, due, learn, plan, back, migrate, suggest, hint, canAsk, question, label, noYear, search, kmXY, along, stopAt, blank, streak, addDays, group };
  if (typeof module !== 'undefined') module.exports = root.IL;
})(typeof globalThis !== 'undefined' ? globalThis : self);
