// The map: the country as one thick game piece, its regions as coloured tiles. North is up. Units are those of the atlas (1 unit = 445 m).
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg', el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const COLOR = { galil: '#2fd27a', golan: '#a6e34b', emek: '#ffd43b', carmel: '#2fc6ff', coast: '#5a8bff', shfela: '#ff9d3c', jlm: '#ff5c7a', ws: '#c07bff', bika: '#ff8fc4', negev: '#ff7b47', gaza: '#8b86b8' };
  root.createMap = function (svg, over, M, opt) {
    const defs = el('defs', {}, svg), g = el('g', {}, svg), clip = (id, d) => el('path', { d }, el('clipPath', { id }, defs)), still = opt.still || (() => false);
    clip('c-u', M.out); clip('c-i', M.isr); clip('c-w', M.wb);
    for (let x = -600; x <= 900; x += 106.6) el('path', { d: `M${x} -500V1500`, class: 'grat' }, g); for (let y = -500; y <= 1500; y += 125) el('path', { d: `M-700 ${y}H1100`, class: 'grat' }, g);
    M.land.forEach((d) => el('path', { d, class: 'land' }, g));
    [13, 10, 7, 4].forEach((k) => el('path', { d: M.out, class: 'side', transform: `translate(0 ${k})` }, g)); el('path', { d: M.out, class: 'top' }, g);   // the thickness of the piece
    const tiles = {}, tg = el('g', {}, g); M.reg.filter((r) => !r.w).forEach((r) => { const q = el('g', r.c ? { 'clip-path': `url(#c-${r.c})` } : { 'clip-path': 'url(#c-u)' }, tg); tiles[r.id] = el('path', { d: r.d, class: 'tile', style: `--c:${COLOR[r.a]}` }, q); });
    const hi = el('g', {}, g); [M.kin, M.dead].forEach((d) => el('path', { d, class: 'lake' }, g)); el('path', { d: M.jor, class: 'river' }, g); el('path', { d: M.gl, class: 'green' }, g); el('path', { d: M.gaza, class: 'edge thin' }, g); el('path', { d: M.out, class: 'edge' }, g); const top = el('g', {}, g);
    let cam = { x: 210, y: 500, s: 2 }, W = 1, H = 1, tags = [], run = null, id = 0, ceil = 0;
    const regOf = (item) => (item.startsWith('a:') ? M.reg.filter((r) => r.a === item.slice(2) && !r.w) : M.reg.filter((r) => r.id === item.slice(2))), ctx = document.createElement('canvas').getContext('2d');
    const inside = (item, xy) => regOf(item).some((r) => ctx.isPointInPath(new Path2D(r.d), ...xy) && (!r.c || r.c === 'u' || ctx.isPointInPath(new Path2D(r.c === 'i' ? M.isr : M.wb), ...xy)));
    const px = (x, y) => [W / 2 + (x - cam.x) / cam.s, H / 2 + (y - cam.y) / cam.s];
    function paint() {
      g.setAttribute('transform', `translate(${W / 2} ${H / 2}) scale(${1 / cam.s}) translate(${-cam.x} ${-cam.y})`); const kept = [];
      [...tags].reverse().forEach((t) => { const [x, y] = px(t.x, t.y); t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; const b = t.b; if (!b) return; if (!t.w) { t.w = b.offsetWidth; t.h = b.offsetHeight; } const r = [x - t.w / 2 - 3, y - t.h - 10, x + t.w / 2 + 3, y + 6], hit = !t.keep && (r[1] < ceil || kept.some((k) => r[0] < k[2] && r[2] > k[0] && r[1] < k[3] && r[3] > k[1])); b.style.opacity = hit ? 0 : 1; if (!hit) kept.push(r); });
    }
    // show a box inside the part of the screen that is free of panels
    function aim(b, pad = 26, min = 0.16) { const [t, u] = opt.free(), s = Math.max(min, (b[2] - b[0]) / Math.max(60, W - 2 * pad), (b[3] - b[1]) / Math.max(60, u - t - 2 * pad)); return { s, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 + (H / 2 - (t + u) / 2) * s }; }
    function go(f, ms = 550) {
      const me = ++id, c0 = { ...cam }; run = f; if (still() || document.hidden) ms = 0; ceil = opt.free()[0]; if (!ms) { cam = f(); paint(); return Promise.resolve(true); }
      return new Promise((done) => { const t0 = performance.now(); (function step(now) { if (me !== id) return done(false); const c1 = run(), t = clamp((now - t0) / ms, 0, 1), k = 1 - Math.pow(1 - t, 4); cam = { x: c0.x + (c1.x - c0.x) * k, y: c0.y + (c1.y - c0.y) * k, s: Math.exp(Math.log(c0.s) + (Math.log(c1.s) - Math.log(c0.s)) * k) }; paint(); if (t < 1) requestAnimationFrame(step); else done(true); })(t0); });
    }
    function tag(xy, text, cls = '', o = {}) { const e = document.createElement('div'); e.className = 'tag ' + cls; e.appendChild(document.createElement('i')); let b = null; if (text) { b = document.createElement('b'); b.textContent = text; e.appendChild(b); } over.appendChild(e); const t = { e, b, x: xy[0], y: xy[1], w: 0, keep: o.keep }; tags.push(t); return t; }
    return {
      go: (box, ms, pad, min) => go(() => aim(box, pad, min), ms), tag, paint, inside,
      clear() { over.textContent = ''; tags = []; hi.textContent = ''; top.textContent = ''; },
      resize() { const p = svg.parentElement; W = p.clientWidth || 375; H = p.clientHeight || 700; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); ceil = opt.free()[0]; if (run) cam = run(); paint(); },
      tiles(f) { M.reg.forEach((r) => { if (tiles[r.id]) tiles[r.id].style.setProperty('--on', f(r).toFixed(2)); }); },
      light(item, cls = '') { return regOf(item).map((r) => { const q = el('g', { 'clip-path': `url(#c-${r.c || 'u'})` }, hi); return el('path', { d: r.d, class: 'hi ' + cls }, q); }); },
      line(a, b, cls = '') { return el('path', { d: `M${a}L${b}`, class: 'way ' + cls }, top); },
      at(cx, cy) { const r = svg.getBoundingClientRect(); return [cam.x + (cx - r.left - W / 2) * cam.s, cam.y + (cy - r.top - H / 2) * cam.s]; }, project: px, regOf, COLOR,
      box(item) { const b = regOf(item).map((r) => r.bb); return [Math.min(...b.map((q) => q[0])), Math.min(...b.map((q) => q[1])), Math.max(...b.map((q) => q[2])), Math.max(...b.map((q) => q[3]))]; },
    };
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
