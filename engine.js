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
  const dayNo = (d) => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5);
  const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  // every round: one question on each of the four offices, two on the map, and one more about an event
  const SLOTS = ['pm', 'map', 'def', 'cos', 'map', 'pres', 'event'];
  const POOL = { event: CATS.filter((c) => c.id.startsWith('q:') || c.topic === 'event') };
  ['pm', 'pres', 'def', 'cos', 'map'].forEach((t) => { POOL[t] = CATS.filter((c) => c.topic === t); });
  const EPOCH = dayNo('2026-12-01'), clash = (out, c) => out.some((o) => o.id === c.id || o.fam === c.fam);

  function daily(date) {
    const day = dayNo(date) - EPOCH, used = {}, out = [];
    SLOTS.forEach((t) => {
      const per = SLOTS.filter((x) => x === t).length, k = used[t] = (used[t] || 0) + 1, L = POOL[t], n = L.length;
      const p = day * per + k - 1, lap = Math.floor(p / n), order = shuffle(L, rng(hash(t + ':' + lap)));
      const i = ((p % n) + n) % n; let c = order[i];
      for (let j = 1; j < n && clash(out, c); j++) c = order[(i + j) % n];
      out.push(c);
    });
    return shuffle(out, rng(hash('order:' + date))).map((c) => c.id);
  }
  // topic: 'all' or one of pm pres def cos map event; recent = question ids asked lately (newest last)
  function free(topic, recent, r) {
    const out = [], late = new Map(recent.map((id, i) => [id, i + 1]));
    const take = (L) => { const s = shuffle(L, r).sort((a, b) => (late.get(a.id) || 0) - (late.get(b.id) || 0)); out.push(s.find((c) => !clash(out, c)) || s.find((c) => !out.includes(c))); };
    if (topic === 'all') SLOTS.forEach((t) => take(POOL[t])); else while (out.length < Q) take(POOL[topic]);
    return shuffle(out, r).map((c) => c.id);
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

  /* ---------- spaced repeats ---------- */
  const INT = [0, 1, 3, 7, 14, 30];
  function grade(st, id, good, today) {
    const b = st.box[id] || { b: 0, d: today }; b.b = good ? Math.min(INT.length - 1, b.b + 1) : 0; b.d = addDays(today, INT[b.b]); st.box[id] = b; return b;
  }
  // Three closing questions: first what is due from earlier rounds (one, two when a lot is waiting), then what this round showed.
  function closing(st, shown, today, r) {
    const now = uniq(shown).filter(canAsk);
    const due = shuffle(Object.keys(st.box).filter((id) => I[id] && st.box[id].d <= today && !now.includes(id) && canAsk(id)), r).sort((a, b) => st.box[a].b - st.box[b].b);
    const nd = Math.min(due.length, due.length > 6 ? 2 : 1), out = due.slice(0, nd);
    out.push(...now.slice(0, 3 - out.length)); due.slice(nd).forEach((id) => { if (out.length < 3) out.push(id); });
    return out;
  }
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
    const x = I[id], pick = (a) => a[Math.floor(r() * a.length)], gap = (a, b) => Math.hypot(I[a].xy[0] - I[b].xy[0], I[a].xy[1] - I[b].xy[1]);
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
      const far = IDS.filter((q) => I[q].k === 'r' && q !== rg && !['r:kinneret', 'r:deadsea'].includes(q) && gap(q, id) > 95 && !I[q].ar.some((a) => (x.ar || lab.ar).concat(x.am || []).includes(a))).sort((a, b) => gap(a, id) - gap(b, id));
      return mk('region', 'באיזה אזור נמצא המקום', x.n + '?', rg, lab.sh, shuffle(far.slice(0, 5), r).slice(0, 3).map((q) => [q, I[q].sh]));
    }
    const pool = IDS.filter((q) => I[q].k === x.k && q !== id && I[q].key !== 'gaza').sort((a, b) => gap(a, id) - gap(b, id));
    return mk('hl', 'איך נקרא האזור המסומן?', '', id, x.sh, shuffle(pool.slice(0, 6), r).slice(0, 3).map((q) => [q, I[q].sh]), { map: 'hl' });
  }
  const kmXY = (a, b) => Math.hypot((a[0] - b[0]) / 250 * 111.32, (a[1] - b[1]) / 250 * 111.32);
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

  const blank = () => ({ v: 1, got: {}, seen: {}, box: {}, recent: [], best: 0, rounds: 0, days: {}, daily: null, snd: 1, clock: 1 });
  function streak(days, today) { let d = days[today] ? today : addDays(today, -1), n = 0; while (days[d]) { n++; d = addDays(d, -1); } return n; }

  root.IL = { D, I, IDS, CATS, CAT, Q, TNAME, ROLE, POOL, TOP, norm, match, inCat, points, score, hash, rng, shuffle, daily, free, suggest, hint, grade, closing, canAsk, question, label, noYear, search, kmXY, along, stopAt, blank, streak, addDays, group };
  if (typeof module !== 'undefined') module.exports = root.IL;
})(typeof globalThis !== 'undefined' ? globalThis : self);
