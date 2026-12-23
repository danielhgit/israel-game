// The course: small sets that belong together, and the order in which each thing in a set is shown and asked.
// Why it is built like this (sources in ..\research\learning-methods.md):
//   a few things from one place at a time, not everything mixed          - successive relearning (Dunlosky, Rawson)
//   first shown, then asked with a lot of help, then with less, then none - diminishing cues (Fiechter & Benjamin 2018)
//   each thing comes back after 1, 3 and 5 others, and leaves the lesson only when it was recalled with no help - expanding retrieval (Morris; Landauer & Bjork)
//   the same set again on three other days: bronze, silver, gold
(function (root) {
  'use strict';
  const IL = root.IL, { I, IDS, CAT, WHERE, shuffle, addDays } = IL;
  const byName = {}; WHERE.forEach((c) => { byName[I[c.m[0]].n] = c.m[0]; }); byName['הכנרת'] = 'r:kinneret'; byName['ים המלח'] = 'r:deadsea';
  ['golan', 'galil', 'emek', 'carmel', 'coast', 'shfela', 'jlm', 'ws', 'bika', 'negev'].forEach((k) => { byName['=' + k] = 'a:' + k; });

  /* ---------- the map: first the skeleton, then the regions, then one region at a time from north to south ---------- */
  const MAP = [
    ['שלד הארץ', 'שמונה עוגנים שהכול נתלה עליהם', 'החרמון, הכנרת, חיפה, תל אביב, ירושלים, ים המלח, באר שבע, אילת'],
    ['חבלי הצפון', 'ארבעה חבלי ארץ', '=golan, =galil, =emek, =carmel'], ['חבלי המרכז והדרום', 'שישה חבלי ארץ', '=coast, =shfela, =jlm, =ws, =bika, =negev'],
    ['הגליל המערבי והעליון', '', 'נהריה, עכו, ראש הנקרה, שלומי, מעלות־תרשיחא, כרמיאל, צפת, הר מירון'], ['אצבע הגליל והגולן', '', 'קריית שמונה, מטולה, ראש פינה, בניאס, מג׳דל שמס, קצרין, גמלא'],
    ['הכנרת והגליל התחתון', '', 'טבריה, כפר נחום, דגניה א׳, הר תבור, נצרת, סח׳נין, שפרעם'], ['העמקים', '', 'עפולה, מגדל העמק, נהלל, יקנעם, תל מגידו, אום אל־פחם, הר הגלבוע, בית שאן'],
    ['מחיפה עד חדרה', '', 'קריית אתא, עתלית, זכרון יעקב, קיסריה, פרדס חנה, חדרה'], ['השרון', '', 'נתניה, הרצליה, רעננה, כפר סבא, הוד השרון, ראש העין'],
    ['גוש דן', '', 'רמת גן, פתח תקווה, חולון, בת ים, ראשון לציון, נס ציונה, נמל התעופה בן־גוריון'], ['השפלה', '', 'רחובות, יבנה, גדרה, רמלה, לוד, מודיעין, לטרון, בית שמש'],
    ['מסביב לירושלים', '', 'שער הגיא, אבו גוש, מבשרת ציון, מעלה אדומים, בית לחם, רמאללה, יריחו'], ['השומרון וחברון', '', 'ג׳נין, שכם, טול כרם, קלקיליה, אריאל, חברון'],
    ['החוף הדרומי', '', 'אשדוד, אשקלון, זיקים, קריית מלאכי, קריית גת, שדרות'], ['עוטף עזה', '', 'נתיבות, כפר עזה, נחל עוז, בארי, רעים, ניר עוז, כרם שלום'],
    ['צפון הנגב', '', 'אופקים, רהט, עומר, ערד, דימונה, ירוחם'], ['מדבר יהודה וים המלח', '', 'קומראן, עין גדי, מצדה, עין בוקק'], ['הר הנגב והערבה', '', 'שדה בוקר, עבדת, מצפה רמון, יטבתה, בקעת תמנע'],
    ['הגליל, צעד נוסף', '', 'אכזיב, מונפור, כפר ורדים, אביבים, מנרה, תל חי, חצור הגלילית'], ['החולה והגולן, צעד נוסף', '', 'תל דן, מבצר נמרוד, כפר בלום, יסוד המעלה, תל חצור, מרום גולן, חיספין'],
    ['סביב הכנרת, צעד נוסף', '', 'גינוסר, הר ארבל, מגאר, נוף הגליל, כפר כמא, עין גב, חמת גדר'], ['מערב העמק, צעד נוסף', '', 'קריית טבעון, בית שערים, רמת ישי, משמר העמק'], ['מזרח העמק, צעד נוסף', '', 'עין חרוד, בית אלפא, כוכב הירדן, שדה אליהו, טירת צבי'],
    ['הכרמל, צעד נוסף', '', 'טירת כרמל, עספיא, דאלית אל־כרמל, עין הוד, פוריידיס, ג׳סר א־זרקא, בנימינה־גבעת עדה, חריש'], ['המרכז והשפלה, צעד נוסף', '', 'כפר יונה, אלעד, שוהם, מודיעין עילית, נגבה, יד מרדכי, תל לכיש, בית גוברין - מרשה'],
    ['יהודה ושומרון, צעד נוסף', '', 'קדומים, מעלה אפרים, עפרה, ביתר עילית, אפרת, כפר עציון, הרודיון, קריית ארבע'], ['צפון הנגב, צעד נוסף', '', 'להבים, מיתר, חורה, תל ערד, רביבים'], ['המכתשים והמדבר', '', 'המכתש הגדול, המכתש הקטן, מכתש רמון, ממשית, הר סדום'],
    ['הנגב הרחוק והערבה', '', 'שבטה, ניצנה, נאות הכיכר, חצבה, עין יהב, ספיר, פארן'], ['לקראת אילת', '', 'נאות סמדר, קטורה, בקעת עובדה, נמל התעופה רמון, באר אורה'],
  ];
  const RT = { pm: 'ראשי הממשלה', pres: 'הנשיאים', cos: 'הרמטכ״לים', def: 'שרי הביטחון' }, SPLIT = { pm: [5, 5, 5], pres: [6, 5], cos: [6, 6, 6, 6], def: [6, 6, 6, 5] };
  const STORY = [
    ['המדינה הצעירה', 'מלחמת העצמאות, השילומים, מבצע קדש'], ['שנות השישים', 'לכידת אייכמן, המוביל הארצי, ששת הימים'], ['שנות המבחן', 'טבח מינכן, יום הכיפורים, מבצע אנטבה'], ['השלום עם מצרים', 'ביקור סאדאת, שלום עם מצרים, הכור בעיראק'],
    ['לבנון והמשבר', 'לבנון הראשונה, תוכנית הייצוב, אינתיפאדה א׳'], ['סקאדים והסכמים', 'מלחמת המפרץ, הסכמי אוסלו, שלום עם ירדן'], ['היציאה מלבנון', 'אסון המסוקים, יציאה מלבנון, אינתיפאדה ב׳'], ['טרור, התנתקות ומלחמה', 'חומת מגן, ההתנתקות, לבנון השנייה'],
    ['הסבבים בעזה', 'הכור בסוריה, עופרת יצוקה, עמוד ענן'], ['גבולות וקשרים', 'צוק איתן, מגן צפוני, הסכמי אברהם'], ['השנים הסוערות', 'שומר החומות, הגבול הימי, 7 באוקטובר והמלחמה'], ['המלחמה מול איראן', 'חיסול נסראללה, עם כלביא, שאגת הארי'],
  ];
  const UNITS = {}, TRACKS = [{ id: 'map', name: 'המפה', units: [] }, { id: 'ppl', name: 'האישים', units: [] }, { id: 'ev', name: 'האירועים', units: [] }];
  const add = (t, u) => { u.track = TRACKS[t].id; u.no = TRACKS[t].units.push(u.id); UNITS[u.id] = u; };
  MAP.forEach(([name, sub, s], i) => add(0, { id: 'map' + (i + 1), name, sub, items: s.split(', ').map((n) => { if (!byName[n]) throw new Error('course: no place ' + n); return byName[n]; }) }));
  Object.keys(SPLIT).forEach((r) => { const L = IDS.filter((id) => I[id].k === 'p' && I[id].r === r); let at = 0; SPLIT[r].forEach((k, i) => { const it = L.slice(at, at + k); at += k; add(1, { id: r + '-' + (i + 1), name: RT[r], sub: `${I[it[0]].sh} עד ${I[it[k - 1]].sh}`, role: r, items: it }); }); });
  STORY.forEach(([name, s], i) => { const E = s.split(', '); add(2, { id: 'ev' + (i + 1), name, sub: E.map((e) => I['e:' + e].sh).join(', '), items: E.flatMap((e) => ['pm', 'def', 'cos'].map((r) => { if (!I['e:' + e].who4[r]) throw new Error('course: ' + e + ' ' + r); return `e:${e}|${r}`; })) }); });
  const track = (id) => TRACKS.find((t) => t.id === id), base = (it) => it.split('|')[0], answerOf = (it) => (it.includes('|') ? I[base(it)].who4[it.split('|')[1]] : it);

  /* ---------- one lesson ----------
     item: lv 0 = not shown yet, 1 = asked with much help, 2 = with less, 3 = with none, 4 = done for today. at = the step in which it is asked again */
  const GAP = [0, 1, 3, 5], ACTIVE = 4;
  function session(uid, check, r) { const u = UNITS[uid], L = check ? shuffle(u.items, r) : u.items; return { u: uid, check: !!check, n: 0, it: L.map((id) => ({ id, lv: check ? 3 : 0, at: 0, miss: 0, ok: 0 })), order: u.track === 'ppl' && u.items.length > 2 }; }
  function step(s) {
    const open = s.it.filter((x) => x.lv > 0 && x.lv < 4).sort((a, b) => a.at - b.at), fresh = s.it.find((x) => !x.lv), due = open.find((x) => x.at <= s.n && x.id !== s.last) ;
    if (due) return { t: 'ask', x: due }; if (fresh && open.length < ACTIVE + (fresh.id.includes('|') ? 2 : 0)) return { t: 'card', ids: s.it.filter((x) => base(x.id) === base(fresh.id)).map((x) => x.id) };
    const any = open.find((x) => x.id !== s.last) || open[0]; if (any) return { t: 'ask', x: any }; if (fresh) return { t: 'card', ids: s.it.filter((x) => base(x.id) === base(fresh.id)).map((x) => x.id) };
    return s.order ? { t: 'order' } : { t: 'end' };
  }
  function shown(s, ids) { s.n++; s.it.filter((x) => ids.includes(x.id)).forEach((x, i) => { x.lv = 1; x.at = s.n + GAP[1] + i; }); s.last = ids[ids.length - 1]; }
  function answer(s, id, ok) { const x = s.it.find((q) => q.id === id); s.n++; s.last = id; if (ok) { x.ok++; x.lv++; if (x.lv < 4) x.at = s.n + GAP[x.lv]; } else { x.miss++; x.lv = Math.max(1, x.lv - 1); x.at = s.n + 2; } return x; }
  const progress = (s) => { const f = (x) => (s.check ? (x.lv === 4 ? 3 : 0) : Math.max(0, x.lv - 1) + (x.lv ? 0.4 : 0)); return Math.min(1, s.it.reduce((a, x) => a + Math.min(3, f(x)), 0) / (3 * s.it.length)); };

  // the one fact that is taught about a person, and the only one that is asked: a line that fits nobody else in the same office
  const EV = IDS.filter((k) => I[k].k === 'e');
  function fact(id) { const x = I[id], own = (f) => !I[id].alt.some((n) => n.length > 2 && f.includes(n)), sole = (f) => EV.filter((e) => [I[e].sh, I[e].n.replace(/\s*\(.*\)/, ''), ...I[e].alt].some((w) => w.length > 5 && f.includes(w))).every((e) => !I[e].h[x.r] || I[e].h[x.r].length === 1), L = x.ask.filter(own); return L.find(sole) || ''; }

  /* ---------- what exactly is asked ---------- */
  function ask(id, lv, uid, r) {
    const u = UNITS[uid], a = answerOf(id), x = I[a];
    if (u.track === 'map') { const o = shuffle(u.items.filter((q) => q !== id), r); if (lv === 1) return { kind: 'find', id, among: shuffle([id, ...o.slice(0, 2)], r) }; if (lv === 2) return r() < 0.5 && u.items.length > 3 ? { kind: 'name', id, opts: shuffle([id, ...o.slice(0, 3)], r) } : { kind: 'find', id, among: u.items }; return { kind: 'blank', id }; }
    const same = (n) => { const seen = new Set([x.who]), pool = [...shuffle([...new Set(u.items.map(answerOf))].filter((q) => I[q].r === x.r), r), ...IDS.filter((q) => I[q].k === 'p' && I[q].r === x.r).sort((p, q) => Math.abs(I[p].num - x.num) - Math.abs(I[q].num - x.num))]; return shuffle([a, ...pool.filter((q) => !seen.has(I[q].who) && seen.add(I[q].who)).slice(0, n - 1)], r); };
    if (u.track === 'ev') { const [e, role] = id.split('|'), t = CAT[`q:${I[e].sh}:${role}`].t; return lv === 3 ? { kind: 'type', id, a, t } : { kind: 'role', id, a, t, opts: same(lv === 1 ? 3 : 4) }; }
    if (lv === 1) return { kind: 'who', id, a, opts: same(3) }; if (lv === 3) return { kind: 'type', id, a };
    const f = fact(a); return f && r() < 0.6 ? { kind: 'fact', id, a, t: IL.noYear(f), opts: same(4) } : { kind: 'face', id, a, opts: same(4) };
  }
  // a tap on the empty map: near enough, and not nearer to another place of the lesson. slack = the width of a finger tip, in km
  function tapped(id, xy, uid, slack) { const d = (q) => IL.kmXY(I[q].xy, xy), km = d(id), o = UNITS[uid].items.filter((q) => q !== id && q[0] !== 'a').sort((a, b) => d(a) - d(b))[0], s = o ? Math.min(slack, IL.kmXY(I[id].xy, I[o].xy) * 0.4) : 0; return { km, other: o && d(o) + s < km && d(o) <= reach(uid) ? o : null, ok: km <= reach(uid) && !(o && d(o) + s < km) }; }
  // where a place is, told from what is already known: the skeleton, and what came before it in the lesson
  function where(id, uid) { const u = UNITS[uid], i = u ? u.items.indexOf(id) : -1, base = ['החרמון', 'הכנרת', 'חיפה', 'תל אביב', 'ירושלים', 'באר שבע', 'אילת'].map((n) => byName[n]); return IL.rel(id, [...base, ...(i > 0 ? u.items.slice(0, i).filter((q) => q[0] === 'c' || q[0] === 'l') : [])]); }
  // how close a tap must be, in km: near for a small area, wider for the whole country
  function reach(uid) { const P = UNITS[uid].items.map((q) => I[q].xy), w = Math.max(...P.map((p) => p[0])) - Math.min(...P.map((p) => p[0])), h = Math.max(...P.map((p) => p[1])) - Math.min(...P.map((p) => p[1])); return Math.round(Math.max(5, Math.min(22, Math.hypot(w, h) * 0.445 * 0.13))); }

  /* ---------- over the days ---------- */
  const DAYS = [0, 1, 3, 7, 21, 60];   // after the first lesson: tomorrow. third day = gold
  const blank = () => ({ v: 1, units: {}, items: {}, days: {}, snd: 1, now: null, hold: {} });
  function finish(st, s, today) {
    const u = st.units[s.u] || { n: 0, last: '', next: '' }, more = u.last !== today; if (more) { u.n++; u.last = today; u.next = addDays(today, DAYS[Math.min(DAYS.length - 1, u.n)]); }
    st.units[s.u] = u; delete st.hold[s.u]; s.it.forEach((x) => { const q = st.items[x.id] || { n: 0, miss: 0 }; q.n++; q.miss += x.miss; st.items[x.id] = q; }); st.days[today] = (st.days[today] || 0) + 1; st.now = null; return { medal: Math.min(3, u.n), up: more, next: u.next };
  }
  const due = (st, today) => Object.keys(st.units).filter((id) => UNITS[id] && st.units[id].next <= today).sort((a, b) => (st.units[a].next < st.units[b].next ? -1 : 1));
  const medal = (st, uid) => Math.min(3, (st.units[uid] || { n: 0 }).n), next = (st, t) => track(t).units.find((u) => !st.units[u]);
  const learned = (st, it) => !!st.items[it];
  Object.assign(IL, { UNITS, TRACKS, track, session, step, shown, answer, progress, ask, reach, tapped, where, fact, finish, due, medal, nextUnit: next, learned, answerOf, blankCourse: blank, RT });
})(typeof globalThis !== 'undefined' ? globalThis : self);
