// Game rules without any screen code, so test.js can run them in Node.
// Matching what was typed, points by rarity, the daily round, what to teach next, and the spaced repeats.
(function (root) {
  'use strict';
  const D = root.ILDATA, I = D.items, CATS = D.cats, CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));
  const Q = 7, TIERS = [10, 30, 60, 85, 100], HINT_MAX = 20;
  const TNAME = { 10: 'מוכר מאוד', 20: 'עם רמז', 30: 'מוכר', 60: 'נדיר', 85: 'נדיר במיוחד', 100: 'הנדיר מכולם' };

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
      const c = [i];
      for (let j = 1; j <= b.length; j++) {
        const k = a[i - 1] === b[j - 1] ? 0 : 1;
        c[j] = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + k);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
      }
      p2 = p1; p1 = c;
    }
    return p1[b.length];
  }
  const IDX = new Map(), IDX2 = new Map(), KEYS = [];
  const put = (m, k, id) => { if (!k) return; if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(id)) m.get(k).push(id); };
  Object.entries(I).forEach(([id, x]) => x.alt.forEach((a) => { const k = norm(a); put(IDX, k, id); put(IDX2, noHe(a), id); KEYS.push([k, id]); }));
  const FIRST = new Set(Object.values(I).filter((x) => x.k === 'p').map((x) => norm(x.first)));

  // Two entries of one person (Rabin as chief of staff and as prime minister) count as the same answer.
  const inCat = (cat, id) => {
    if (cat.m.includes(id)) return id;
    const w = I[id].k === 'p' && I[id].who;
    return (w && cat.m.find((x) => I[x].who === w)) || null;
  };
  const uniq = (a) => [...new Set(a)];
  /* -> {s:'ok',id} {s:'choose',ids} {s:'wrong',id} {s:'maybe',id} {s:'first'} {s:'short'} {s:'none'}; fix = the spelling was corrected */
  function match(cat, text) {
    const k = norm(text); if (k.length < 2) return { s: 'short' };
    const judge = (ids, fix) => {
      const hit = uniq(ids.map((id) => inCat(cat, id)).filter(Boolean));
      if (hit.length === 1) return { s: 'ok', id: hit[0], fix };
      if (hit.length > 1) return { s: 'choose', ids: hit, fix };
      const mb = ids.find((id) => cat.maybe.includes(id)); if (mb) return { s: 'maybe', id: mb, fix };
      return null;
    };
    const ex = IDX.get(k) || IDX2.get(noHe(text));
    // "יאיר" is a first name, not a slip of "מאיר"; "אריאל" here is not the city
    if (I[cat.m[0]].k === 'p' && FIRST.has(k) && !(ex && ex.some((id) => I[id].k === 'p'))) return { s: 'first' };
    if (ex) {
      const r = judge(ex, false); if (r && r.s !== 'maybe') return r;
      const r2 = judge(IDX2.get(noHe(text)) || [], false); if (r2 && r2.s !== 'maybe') return r2;   // "הגליל" where the answers are the upper, lower and western Galilee
      return r || r2 || { s: 'wrong', id: pickFor(cat, ex) };
    }
    const max = k.length >= 8 ? 2 : k.length >= 4 ? 1 : 0;
    if (max) {
      const near = (ok) => { let best = max + 1, ids = []; KEYS.forEach(([a, id]) => { if (a.length < 4 || !ok(id)) return; const d = dist(k, a, max); if (d < best) { best = d; ids = [id]; } else if (d === best && d <= max) ids.push(id); }); return uniq(ids); };
      const a = near((id) => inCat(cat, id)); if (a.length) return judge(a, true);
      const b = near(() => true); if (b.length) return judge(b, true) || { s: 'wrong', id: pickFor(cat, b), fix: true };
    }
    return FIRST.has(k) ? { s: 'first' } : { s: 'none' };
  }
  const pickFor = (cat, ids) => { const k = I[cat.m[0]].k; return ids.find((id) => I[id].k === k) || ids[0]; };

  /* ---------- points ---------- */
  const RANK = {};
  function points(cat, id) {
    if (!RANK[cat.id]) {
      const s = cat.m.slice().sort((a, b) => I[b].v - I[a].v || (a < b ? -1 : 1)), o = {};
      s.forEach((x, i) => { const f = s.length > 1 ? i / (s.length - 1) : 0; o[x] = f >= 1 ? 100 : f >= 0.7 ? 85 : f >= 0.45 ? 60 : f >= 0.2 ? 30 : 10; });
      RANK[cat.id] = o;
    }
    return RANK[cat.id][id];
  }
  // used = how many times this answer was already given in the past
  function score(cat, id, used, hint) {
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
  const byTopic = (t) => CATS.filter((c) => c.topic === t);
  // "year" and "letter" families are big; thin them so a round is not all of one kind
  const SLOTS = ['pm', 'map', 'cos', 'event', 'pres', 'map', 'mix'];
  const EPOCH = dayNo('2026-12-01');

  function daily(date) {
    const day = dayNo(date) - EPOCH, used = {}, out = [];
    SLOTS.forEach((t) => {
      const per = SLOTS.filter((x) => x === t).length, k = used[t] = (used[t] || 0) + 1, L = byTopic(t), n = L.length;
      const pos = day * per + k - 1, lap = Math.floor(pos / n), order = shuffle(L, rng(hash(t + ':' + lap)));
      let i = ((pos % n) + n) % n, c = order[i];
      for (let j = 1; j < n && out.some((o) => o.id === c.id || (o.topic === c.topic && o.fam === c.fam)); j++) c = order[(i + j) % n];
      out.push(c);
    });
    return shuffle(out, rng(hash('order:' + date))).map((c) => c.id);
  }
  // topic: 'all' or one of pm pres cos map event; recent = category ids asked lately (newest last)
  function free(topic, recent, r) {
    const late = (c) => recent.lastIndexOf(c.id), out = [];
    const take = (L) => {
      const fresh = shuffle(L.filter((c) => !out.includes(c)), r).sort((a, b) => late(a) - late(b));
      const c = fresh.find((x) => !out.some((o) => o.fam === x.fam && o.topic === x.topic)) || fresh[0]; if (c) out.push(c);
    };
    if (topic === 'all') SLOTS.forEach((t) => take(byTopic(t)));
    else {
      const L = byTopic(topic), withRole = byTopic('mix').filter((c) => c.m.some((id) => I[id].r === topic));
      const need = Math.min(Q, L.length >= Q ? Q : Math.max(4, L.length - 1));
      for (let i = 0; i < need; i++) take(L);
      while (out.length < Q && withRole.length) take(withRole);
    }
    return shuffle(out, r).map((c) => c.id);
  }

  /* ---------- teaching ---------- */
  // Something from this category the player has not used yet: least seen first, and among those the better known ones first.
  function suggest(cat, st, skip, r) {
    const w = new Set(skip.map((id) => I[id].who || id));
    const L = cat.m.filter((id) => !w.has(I[id].who || id)); if (!L.length) return null;
    const seen = (id) => (st.got[id] || 0) * 3 + (st.seen[id] || 0);
    const lo = Math.min(...L.map(seen)), P = L.filter((id) => seen(id) === lo).sort((a, b) => I[b].v - I[a].v);
    return P[Math.floor(r() * Math.min(3, P.length))];
  }
  function hint(cat, st, skip, r) {
    const ok = suggest(cat, st, skip, r) || cat.m[0], x = I[ok];
    if (cat.decoys) return { ok, opts: shuffle([ok, ...shuffle(cat.decoys, r).slice(0, 3).map((t) => 'x:' + t)], r) };
    const bad = Object.keys(I).filter((id) => I[id].k === x.k && !I[id].cap === !x.cap && !inCat(cat, id) && !cat.maybe.includes(id) && id !== ok);
    const seen = new Set([I[ok].who || ok]), out = [];
    let pool = shuffle(bad, r); if (x.k === 'p') pool = pool.sort((a, b) => (I[b].r === x.r) - (I[a].r === x.r));
    if (pool.length < 3) pool = pool.concat(shuffle(Object.keys(I).filter((id) => ['c', 'r', 'a', 'e'].includes(x.k) && ['c', 'r', 'e'].includes(I[id].k) && !inCat(cat, id) && !cat.maybe.includes(id)), r));
    pool.forEach((id) => { const w = I[id].who || I[id].n; if (out.length < 3 && !seen.has(w)) { seen.add(w); out.push(id); } });
    return { ok, opts: shuffle([ok, ...out], r) };
  }

  /* ---------- spaced repeats ---------- */
  const INT = [0, 1, 3, 7, 14, 30];
  function grade(st, id, good, today) {
    const b = st.box[id] || { b: 0, d: today }; b.b = good ? Math.min(INT.length - 1, b.b + 1) : 0; b.d = addDays(today, INT[b.b]); st.box[id] = b; return b;
  }
  // Three closing questions: first what is due from earlier rounds (one, two when a lot is waiting), then what this round showed.
  function closing(st, shown, today, r) {
    const now = uniq(shown).filter((id) => canAsk(id));
    const due = shuffle(Object.keys(st.box).filter((id) => I[id] && st.box[id].d <= today && !now.includes(id) && canAsk(id)), r).sort((a, b) => st.box[a].b - st.box[b].b);
    const nd = Math.min(due.length, due.length > 6 ? 2 : 1), out = due.slice(0, nd);
    out.push(...now.slice(0, 3 - out.length)); due.slice(nd).forEach((id) => { if (out.length < 3) out.push(id); });
    return out;
  }
  const canAsk = (id) => { const x = I[id]; return (x.k !== 'a' || x.key !== 'gaza') && x.cap !== x.n; };
  const yr = (s) => +s.slice(0, 4);
  const ROLE = { pm: 'ראש הממשלה', pres: 'הנשיא', cos: 'הרמטכ״ל' };
  const RQ = { pm: 'איזה ראש ממשלה', pres: 'איזה נשיא', cos: 'איזה רמטכ״ל' };
  /* a question about one answer -> {id, ask, big, img, map:'pin'|'hl'|null, opts:[{id,t}], ans} */
  const YRS = (x) => new Set(x.t.flatMap((t) => { const o = []; for (let y = yr(t[0]); y <= (t[1] ? yr(t[1]) : 2100); y++) o.push(y); return o; }));
  const days = (x) => x.t.reduce((s, t) => s + (Date.parse(t[1] || new Date().toISOString().slice(0, 10)) - Date.parse(t[0])) / 864e5, 0);
  // prefer = the kind of question that was missed last time about this answer
  function question(id, r, prefer) {
    const x = I[id], pick = (a) => a[Math.floor(r() * a.length)];
    const mk = (ask, big, ans, label, wrong, more) => ({ id, ask, big, img: '', map: null, ans, kind: '', opts: shuffle([[ans, label], ...wrong].map(([i, t]) => ({ id: i, t })), r), ...more });
    if (x.k === 'p') {
      const same = Object.keys(I).filter((q) => I[q].k === 'p' && I[q].r === x.r && I[q].who !== x.who).sort((a, b) => Math.abs(I[a].num - x.num) - Math.abs(I[b].num - x.num));
      const three = (L) => shuffle(L.slice(0, 6), r).slice(0, 3).map((q) => [q, I[q].n]), wr = three(same), mine = YRS(x);
      const apart = same.filter((q) => ![...YRS(I[q])].some((y) => mine.has(y)));   // nobody who also held the office in one of those years
      const kinds = ['face', 'num']; if (x.ask.length) kinds.push('fact', 'fact'); if (days(x) > 548 && apart.length >= 3) kinds.push('years');
      const t = kinds.includes(prefer) ? prefer : pick(kinds);
      if (t === 'face') return mk('מי בתמונה?', '', id, x.n, wr, { img: x.img, kind: t });
      if (t === 'fact') {
        const f = pick(x.ask), ys = (f.match(/\d{4}/g) || []).map(Number);   // not someone named in the line, nor someone in office that same year
        return mk(`${RQ[x.r]} מזוהה עם זה?`, f, id, x.n, three(same.filter((q) => !f.includes(I[q].last) && !ys.some((y) => YRS(I[q]).has(y)))), { kind: t });
      }
      if (t === 'num') return mk('מי היה', `${ROLE[x.r]} ה־${x.num}?`, id, x.n, wr, { kind: t });
      return mk(`מי היה ${ROLE[x.r]} בשנים האלה?`, x.sp, id, x.n, three(apart), { kind: t });
    }
    if (x.k === 'c') {
      if (x.cap) { const o = shuffle(Object.keys(I).filter((q) => I[q].cap && q !== id), r).slice(0, 3); return mk('איזו עיר היא הבירה של', x.cap + '?', id, x.n, o.map((q) => [q, I[q].n])); }
      const lab = I['r:' + x.rg], tell = [lab.n, lab.sh].some((t) => t.includes(x.n) || x.n.includes(t));   // "Eilat is in: Eilat" teaches nothing
      if (tell || (prefer ? prefer === 'pin' : r() < 0.5)) return { id, kind: 'pin', ask: 'איפה במפה?', big: x.n, img: '', map: 'pin', opts: [], ans: id };
      const bad = Object.keys(I).filter((q) => I[q].k === 'r' && q !== 'r:' + x.rg && !['r:kinneret', 'r:deadsea'].includes(q) && !I[q].ar.some((a) => x.ar.includes(a) || x.am.includes(a)))
        .sort((a, b) => Math.hypot(I[a].xy[0] - x.xy[0], I[a].xy[1] - x.xy[1]) - Math.hypot(I[b].xy[0] - x.xy[0], I[b].xy[1] - x.xy[1]));
      return mk('באיזה אזור נמצאת', x.n + '?', 'r:' + x.rg, I['r:' + x.rg].sh, shuffle(bad.slice(0, 5), r).slice(0, 3).map((q) => [q, I[q].sh]), { kind: 'region' });
    }
    if (x.k === 'e') {
      const long = x.when.includes('–');
      if (x.q && x.h.pm && x.h.pm.length === 1 && !x.n.includes(I[x.h.pm[0]].last) && (prefer ? prefer === 'pm' : r() < 0.5)) {
        const p = x.h.pm[0], same = Object.keys(I).filter((q) => I[q].k === 'p' && I[q].r === 'pm' && q !== p).sort((a, b) => Math.abs(I[a].num - I[p].num) - Math.abs(I[b].num - I[p].num));
        return mk('מי היה ראש הממשלה באותו זמן?', x.n, p, I[p].n, shuffle(same.slice(0, 5), r).slice(0, 3).map((q) => [q, I[q].n]), { kind: 'pm' });
      }
      const y = yr(x.endq ? x.e : x.s), now = new Date().getFullYear(), ys = shuffle([-9, -6, -4, -3, 3, 4, 6, 9], r).map((d) => y + d).filter((v) => v >= 1947 && v <= now).slice(0, 3);
      return mk(x.endq ? 'באיזו שנה זה הסתיים?' : long ? 'באיזו שנה זה התחיל?' : 'באיזו שנה זה היה?', x.n, String(y), String(y), ys.map((v) => [String(v), String(v)]), { kind: 'year' });
    }
    const pool = Object.keys(I).filter((q) => I[q].k === x.k && q !== id && I[q].key !== 'gaza').sort((a, b) => Math.hypot(I[a].xy[0] - x.xy[0], I[a].xy[1] - x.xy[1]) - Math.hypot(I[b].xy[0] - x.xy[0], I[b].xy[1] - x.xy[1]));
    return mk('איך נקרא האזור המסומן?', '', id, x.sh, shuffle(pool.slice(0, 6), r).slice(0, 3).map((q) => [q, I[q].sh]), { map: 'hl' });
  }
  const kmXY = (a, b) => Math.hypot((a[0] - b[0]) / 250 * 111.32, (a[1] - b[1]) / 250 * 111.32);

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

  root.IL = { D, I, CATS, CAT, Q, TNAME, ROLE, norm, match, inCat, points, score, hash, rng, shuffle, daily, free, suggest, hint, grade, closing, question, kmXY, along, stopAt, blank, streak, addDays };
  if (typeof module !== 'undefined') module.exports = root.IL;
})(typeof globalThis !== 'undefined' ? globalThis : self);
