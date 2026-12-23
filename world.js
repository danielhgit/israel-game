// The land itself: relief from real heights (land.bin, made by world\terrain.py), sea, light by the hour, houses, trees, clouds and the jeep.
// Positions are the units of the atlas map: x to the east, y to the south, 1 unit = 445 m. north is always up.
(function (root) {
  'use strict';
  const T = root.THREE, N0 = [-40, -30, 480, 1090], F0 = [-560, -420, 1600, 1800], M = 1 / 445;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), hex = (h) => [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- the hours of the trip: dawn on the Hermon, night in Eilat ----------
     sun: direction (east, up, south). lit / shade multiply the colour of the land */
  const HOURS = [
    { t: 0, sun: [0.86, 0.42, 0.3], lit: 0xffe3bd, shade: 0x6a6fa6, sea: 0x1d6a86, shore: 0x7fc9c1, top: 0x4f86a8, low: 0xffd2a1, haze: 0xf3c9ab, night: 0 },
    { t: 0.22, sun: [0.55, 0.78, 0.2], lit: 0xfff7e4, shade: 0x6f86a8, sea: 0x0f6f8f, shore: 0x7bd3c6, top: 0x2f8fb8, low: 0xd9efe6, haze: 0xcfe3df, night: 0 },
    { t: 0.55, sun: [-0.5, 0.7, 0.35], lit: 0xffefcb, shade: 0x7a7f9e, sea: 0x12698a, shore: 0x83cdbd, top: 0x3a8ab0, low: 0xf6e6bf, haze: 0xe6dcc0, night: 0 },
    { t: 0.78, sun: [-0.88, 0.34, 0.25], lit: 0xffb877, shade: 0x5d4f86, sea: 0x24527c, shore: 0xf0a585, top: 0x54508c, low: 0xff9d5c, haze: 0xf09a6e, night: 0.25 },
    { t: 1, sun: [-0.45, 0.62, -0.2], lit: 0xa9bdf8, shade: 0x39407e, sea: 0x17286a, shore: 0x5f8fd0, top: 0x0c1238, low: 0x3b3f7d, haze: 0x2c3268, night: 1 },
  ].map((h) => ({ ...h, ...Object.fromEntries(['lit', 'shade', 'sea', 'shore', 'top', 'low', 'haze'].map((k) => [k, hex(h[k])])) }));
  function hour(t) {
    let i = 1; while (i < HOURS.length - 1 && HOURS[i].t < t) i++; const a = HOURS[i - 1], b = HOURS[i], k = clamp((t - a.t) / (b.t - a.t), 0, 1), o = {};
    for (const q in a) o[q] = Array.isArray(a[q]) ? a[q].map((v, j) => lerp(v, b[q][j], k)) : lerp(a[q], b[q], k); return o;
  }

  async function inflate(url) {
    const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
    return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  }
  // -> {w, h, H: metres, S: distance to the water line in pixels (minus = water)}
  function grids(buf) {
    const out = []; let p = 0;
    for (let g = 0; g < 2; g++) {
      const w = buf[p] | buf[p + 1] << 8, h = buf[p + 2] | buf[p + 3] << 8, n = w * h, H = new Float32Array(n), S = new Float32Array(n); p += 4;
      for (let y = 0, i = 0; y < h; y++) { let a = 0, s = 0; for (let x = 0; x < w; x++, i++) { a = (a + (buf[p + i] << 8 | buf[p + n + i])) & 65535; s = (s + buf[p + 2 * n + i]) & 255; S[i] = (s - 128) / 10; const m = a / 16 - 1000; H[i] = S[i] < 0 && Math.abs(m + 212) > 1 && Math.abs(m + 432) > 1 ? 0 : m; } }
      p += 3 * n; out.push({ w, h, H, S });
    }
    return out;
  }
  // slope east, slope south, hollows and ridges, water line: everything the light needs, in one smooth texture
  function shadeMap({ w, h, H, S }, step) {
    const o = new Uint8Array(w * h * 4), B = new Float32Array(w * h), R = 5, row = new Float32Array(w * h), at = (x, y) => H[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)];
    for (let y = 0; y < h; y++) { let s = 0; for (let x = -R; x <= R; x++) s += at(x, y); for (let x = 0; x < w; x++) { row[y * w + x] = s; s += at(x + R + 1, y) - at(x - R, y); } }
    for (let x = 0; x < w; x++) { const g = (y) => row[clamp(y, 0, h - 1) * w + x]; let s = 0; for (let y = -R; y <= R; y++) s += g(y); for (let y = 0; y < h; y++) { B[y * w + x] = s / ((2 * R + 1) ** 2); s += g(y + R + 1) - g(y - R); } }
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const k = M / (2 * step); o[i * 4] = clamp(128 + (at(x + 1, y) - at(x - 1, y)) * k * 160, 0, 255); o[i * 4 + 1] = clamp(128 + (at(x, y + 1) - at(x, y - 1)) * k * 160, 0, 255);
      o[i * 4 + 2] = clamp(128 + (H[i] - B[i]) * 0.45, 0, 255); o[i * 4 + 3] = clamp(128 + S[i] * 10, 0, 255);
    }
    return o;
  }
  const rnd = (seed) => { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // "M1 2L3 4Z" -> [[[1,2],[3,4]]]
  const rings = (d) => d.split('M').slice(1).map((s) => { const z = s.includes('Z'), p = s.replace('Z', '').split('L').map((q) => q.trim().split(' ').map(Number)); if (z) p.push(p[0]); return p; });

  const COMMON = `
    precision highp float; uniform sampler2D hN, hF, sN, sF; uniform float uEx, uTime, uDist, uNight; uniform vec3 uSun, uLit, uShade, uHaze;
    const vec4 NB = vec4(${N0.map((x) => x.toFixed(1))}), FB = vec4(${F0.map((x) => x.toFixed(1))});
    float inside(vec2 p) { vec2 a = p - NB.xy, b = NB.xy + NB.zw - p; return min(min(a.x, a.y), min(b.x, b.y)); }
    float high(vec2 p) { return mix(texture2D(hF, (p - FB.xy) / FB.zw).r, texture2D(hN, (p - NB.xy) / NB.zw).r, smoothstep(2., 26., inside(p))); }
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    vec3 lightUp(vec3 c, float l) { return c * mix(uShade, uLit, l); }
  `;

  root.createWorld = async function (canvas, over, map, opt) {
    const still = opt.still || (() => false), buf = await inflate(opt.land || 'land.bin'), [gn, gf] = grids(buf);
    const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.setClearColor(0x4f86a8);
    const scene = new T.Scene(), cam3 = new T.PerspectiveCamera(34, 1, 1, 6000);
    const tex = (g, d, type, fmt) => { const t = new T.DataTexture(d, g.w, g.h, fmt, type); t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
    const half = (g) => { const o = new Uint16Array(g.H.length); for (let i = 0; i < o.length; i++) o[i] = T.DataUtils.toHalfFloat(g.H[i]); return o; };
    const U = { hN: { value: tex(gn, half(gn), T.HalfFloatType, T.RedFormat) }, hF: { value: tex(gf, half(gf), T.HalfFloatType, T.RedFormat) }, sN: { value: tex(gn, shadeMap(gn, 1), T.UnsignedByteType, T.RGBAFormat) }, sF: { value: tex(gf, shadeMap(gf, 4), T.UnsignedByteType, T.RGBAFormat) },
      uEx: { value: 5 * M }, uTime: { value: 0 }, uDist: { value: 500 }, uNight: { value: 0 }, uSun: { value: new T.Vector3() }, uLit: { value: new T.Vector3() }, uShade: { value: new T.Vector3() }, uHaze: { value: new T.Vector3() }, uSea: { value: new T.Vector3() }, uShore: { value: new T.Vector3() },
      uMask: { value: null }, uHl: { value: new T.Vector3(1, 0.77, 0.24) }, uHlA: { value: 0 }, uRes: { value: new T.Vector2(1, 1) }, uCloud: { value: 1 }, uTop: { value: new T.Vector3() }, uLow: { value: new T.Vector3() } };
    const mat = (vs, fs, own = {}, more = {}) => new T.ShaderMaterial({ uniforms: { ...U, ...own }, vertexShader: COMMON + vs, fragmentShader: COMMON + fs, ...more });

    // heights for everything that is placed by hand
    const sample = (g, B, A, x, y) => { const u = clamp((x - B[0]) / B[2] * g.w - 0.5, 0, g.w - 1.001), v = clamp((y - B[1]) / B[3] * g.h - 0.5, 0, g.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * g.w + i; return lerp(lerp(A[k], A[k + 1], a), lerp(A[k + g.w], A[k + g.w + 1], a), b); };
    const isNear = (x, y) => x > N0[0] + 26 && y > N0[1] + 26 && x < N0[0] + N0[2] - 26 && y < N0[1] + N0[3] - 26;
    const metres = (x, y) => (isNear(x, y) ? sample(gn, N0, gn.H, x, y) : (() => { const e = Math.min(x - N0[0], y - N0[1], N0[0] + N0[2] - x, N0[1] + N0[3] - y), k = clamp((e - 2) / 24, 0, 1), s = k * k * (3 - 2 * k), f = sample(gf, F0, gf.H, x, y); return s ? lerp(f, sample(gn, N0, gn.H, x, y), s) : f; })());
    const shore = (x, y) => (isNear(x, y) ? sample(gn, N0, gn.S, x, y) : sample(gf, F0, gf.S, x, y) * 4);

    /* ---------- the ground and the sea ---------- */
    const mk = document.createElement('canvas'); mk.width = 960; mk.height = 2180; const mc = mk.getContext('2d'), mt = new T.CanvasTexture(mk); mt.flipY = false; mt.minFilter = mt.magFilter = T.LinearFilter; mt.generateMipmaps = false; U.uMask.value = mt;
    const P2 = (d) => new Path2D(d);
    function mask(ds) {   // red = lit region, green = the country
      mc.setTransform(1, 0, 0, 1, 0, 0); mc.globalCompositeOperation = 'source-over'; mc.fillStyle = '#000'; mc.fillRect(0, 0, 960, 2180); mc.setTransform(2, 0, 0, 2, -N0[0] * 2, -N0[1] * 2); mc.globalCompositeOperation = 'lighter';
      mc.fillStyle = '#0f0'; mc.fill(P2(map.out)); mc.fillStyle = '#f00'; ds.forEach(({ d, clip }) => { mc.save(); if (clip) mc.clip(P2(clip)); mc.fill(P2(d)); mc.restore(); }); mt.needsUpdate = true;
    }
    const plane = (B, nx, ny) => { const g = new T.PlaneGeometry(B[2], B[3], nx, ny); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, B[0] + B[2] / 2 + p.getX(i), 0, B[1] + B[3] / 2 - p.getY(i)); return g; };
    const GROUND_F = `varying vec2 vP; varying float vH; varying vec3 vW; uniform vec3 uSea, uShore, uHl; uniform sampler2D uMask; uniform float uHlA;
      vec3 land(vec2 p, float h, float slope, float n) {
        float rain = clamp((470. - p.y - max(0., p.x - 255.) * mix(.2, 1.7, smoothstep(170., 330., p.y + n * 40.))) / 260. + h / 2600., 0., 1.); if (h < -20.) rain *= smoothstep(330., 170., p.y);
        float dry = 1. - rain, wood = smoothstep(.5, .68, noise(p * .085) * .55 + noise(p * .3) * .25 + h / 2600. + .12) * smoothstep(.45, .8, rain);
        vec3 c = mix(vec3(.93,.72,.42), vec3(.86,.55,.36), smoothstep(560., 900., p.y + n * 90.));            // sand, then the red south
        c = mix(c, vec3(.72,.43,.33), smoothstep(.16, .5, slope) * dry);                                      // bare rock
        c = mix(c, vec3(.83,.72,.36), smoothstep(.12, .42, rain));                                            // wheat
        c = mix(c, vec3(.56,.64,.30), smoothstep(.42, .78, rain + (n - .5) * .3));                            // fields
        vec2 q = mat2(.88, -.47, .47, .88) * p; vec2 cell = floor(q * vec2(.9, 1.5)); float plot = hash(cell + 3.1), edge = min(fract(q.x * .9), fract(q.y * 1.5));   // ploughed plots, seen from close by
        c *= 1. + ((plot - .5) * .3 - smoothstep(.09, .03, edge) * .14) * smoothstep(.2, .5, rain) * smoothstep(.2, .08, slope) * smoothstep(420., 180., uDist);
        c *= 1. + (noise(p * vec2(.5, 2.6) + 9.) - .5) * .22 * dry * smoothstep(520., 200., uDist);                       // wind lines in the desert
        c = mix(c, vec3(.27,.46,.29), wood);
        c = mix(c, vec3(.47,.50,.33), smoothstep(336., 352., p.x) * smoothstep(290., 170., p.y + n * 30.) * .7);        // basalt of the Golan
        c = mix(c, vec3(.98,.98,1.), smoothstep(1500., 1850., h + (n - .5) * 420.) * step(p.y, 130.));         // snow
        return c;
      }
      void main() {
        float e = smoothstep(2., 26., inside(vP)); vec4 s = mix(texture2D(sF, (vP - FB.xy) / FB.zw), texture2D(sN, (vP - NB.xy) / NB.zw), e); vec2 g = (s.rg * 255. - 128.) / 160.; float w = (s.a * 255. - 128.) / 10. * mix(4., 1., e);
        float n = noise(vP * .22), slope = length(g); vec3 nn = normalize(vec3(-g.x * 3.6, 1., -g.y * 3.6)); float l = clamp(dot(nn, normalize(uSun)) * .72 + .28, 0., 1.);
        float st = l * 6., f = fract(st), band = (floor(st) + smoothstep(.42, .58, f)) / 6.; l = mix(l, band, .7);                // the light falls in flat steps, like ink on a poster
        vec4 m = texture2D(uMask, (vP - NB.xy) / NB.zw); float home = m.g * step(.0, inside(vP));
        vec3 c = land(vP, vH, slope, n); c *= .8 + (s.b - .5) * 1.1 + .2; c = mix(vec3(dot(c, vec3(.33))) * vec3(1.02, .97, .93), c, mix(.34, 1., home)); c = mix(c * .9 + .05, c, home);
        c = mix(c, vec3(.98,.88,.66), smoothstep(1.7, .3, w) * .7); c = lightUp(c, l);
        float lit = m.r * step(.0, inside(vP)); c = mix(c, uHl * (.55 + .6 * l), smoothstep(.2, .8, lit) * uHlA * .5); c = mix(c, uHl * 1.1, smoothstep(.1, .4, lit) * smoothstep(.95, .55, lit) * uHlA);
        if (w < .12) {                                                                                                  // water: bands of colour that follow the shore, and a line of foam that breathes
          float d = -w + (noise(vP * .16 + uTime * .05) - .5) * 1.6, k = smoothstep(.0, .5, d) * .34 + smoothstep(2.6, 3.1, d) * .3 + smoothstep(6., 7., d) * .36; vec3 q = mix(uShore, uSea, k);
          float foam = smoothstep(.34, .0, abs(d - 1.1 - .55 * sin(uTime * .7 + vP.y * .12))) * .5; q = mix(q, mix(vec3(1.), uShore, .25 + uNight * .5), foam);
          float glint = step(.965, noise(vec2(vP.x * .35, vP.y * 1.6) + uTime * .12)) * smoothstep(7., 12., -w); q += uLit * glint * .16; c = mix(c, q, smoothstep(.12, -.12, w));
        }
        float fog = smoothstep(uDist * 1.05, uDist * 3.1, length(vW - cameraPosition)); c = mix(c, uHaze, fog * .96);
        c += (hash(gl_FragCoord.xy * .37 + .1) - .5) * .035; gl_FragColor = vec4(c, 1.);
      }`;
    const ground = (B, nx, ny, far) => { const m = new T.Mesh(plane(B, nx, ny), mat(`varying vec2 vP; varying float vH; varying vec3 vW; void main() { vP = position.xz; vH = high(vP); float h = vH; ${far ? 'if (inside(vP) > 10.) h -= 4000.;' : ''} vW = vec3(vP.x, h * uEx, vP.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, GROUND_F)); m.frustumCulled = false; scene.add(m); return m; };
    mask([]); ground(N0, 240, 545); ground(F0, 200, 225, true);

    /* ---------- sky: a gradient, and the slow rays of an old poster around the sun ---------- */
    const sky = new T.Mesh(new T.PlaneGeometry(2, 2), mat(`varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, .9999, 1.); }`, `varying vec2 vU; uniform vec3 uTop, uLow; uniform vec2 uRes; uniform float uHor;
      void main() { float y = (vU.y - uHor) / max(.05, 1. - uHor); vec3 c = mix(uLow, uTop, smoothstep(.0, .95, y)); vec2 d = (vU - vec2(.5, uHor)) * vec2(uRes.x / uRes.y, 1.); float a = atan(d.x, d.y) / 3.14159 * 13. + uTime * .03;
        c = mix(c, uLow, smoothstep(.46, .54, abs(fract(a) - .5) * 2.) * .2 * (1. - uNight) * smoothstep(1.1, .1, y)); float s = step(.9965, hash(floor(vU * uRes / 3.))); c += s * uNight * smoothstep(.1, .5, y) * .8;
        c = mix(c, uHaze, smoothstep(.12, .0, y)); c += (hash(gl_FragCoord.xy * .37) - .5) * .03; gl_FragColor = vec4(c, 1.); }`, { uHor: { value: 0.7 } }, { depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

    /* ---------- lines that keep their width on the screen ---------- */
    function line(pts, o) {   // pts: [x, y, metres, share of the way]
      const n = pts.length, A = { position: 3, prv: 3, nxt: 3, sd: 1, t: 1, ds: 1 }, g = new T.BufferGeometry(), arr = {}; for (const k in A) arr[k] = new Float32Array(n * 2 * A[k]); let L = 0;
      pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; if (i) L += Math.hypot(p[0] - a[0], p[1] - a[1]); for (let s = 0; s < 2; s++) { const q = i * 2 + s; arr.position.set([p[0], p[2], p[1]], q * 3); arr.prv.set([a[0], a[2], a[1]], q * 3); arr.nxt.set([b[0], b[2], b[1]], q * 3); arr.sd[q] = s ? 1 : -1; arr.t[q] = p[3] == null ? i / (n - 1) : p[3]; arr.ds[q] = L; } });
      const ix = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } for (const k in A) g.setAttribute(k, new T.BufferAttribute(arr[k], A[k])); g.setIndex(ix);
      const own = { uW: { value: o.w }, uC: { value: new T.Vector3(...hex(o.c)) }, uC2: { value: new T.Vector3(...hex(o.c2 == null ? o.c : o.c2)) }, uCut: { value: o.cut == null ? 0 : o.cut }, uEnd: { value: 1 }, uDash: { value: o.dash || 0 }, uA: { value: o.a == null ? 1 : o.a }, uLift: { value: o.lift || 0.004 } };
      const m = new T.Mesh(g, mat(`attribute vec3 prv, nxt; attribute float sd, t, ds; uniform float uW, uLift; uniform vec2 uRes; varying float vT, vD, vS;
        vec4 at(vec3 p) { return projectionMatrix * viewMatrix * vec4(p.x, p.y * uEx + uLift * uDist, p.z, 1.); }
        void main() { vT = t; vD = ds; vS = sd; vec4 c = at(position), a = at(prv), b = at(nxt); vec2 d = (b.xy / b.w - a.xy / a.w) * uRes; d = length(d) > .001 ? normalize(d) : vec2(1., 0.); c.xy += vec2(-d.y, d.x) * sd * uW / uRes * c.w; c.z -= .0012 * c.w; gl_Position = c; }`,
      `uniform vec3 uC, uC2; uniform float uCut, uEnd, uDash, uA; varying float vT, vD, vS; void main() { if (vT > uEnd) discard; if (uDash > 0. && fract(vD / (uDash * uDist)) > .55 && vT > uCut) discard; vec3 c = vT < uCut ? uC2 : uC; float ed = smoothstep(1., .7, abs(vS)); gl_FragColor = vec4(mix(c, lightUp(c, 1.), .4 * (1. - uNight)), uA * ed); }`, own, { transparent: true, depthWrite: false, side: T.DoubleSide }));
      m.frustumCulled = false; m.renderOrder = o.z || 1; scene.add(m); return m;
    }
    const dense = (p, step = 2.5) => p.flatMap((a, i) => { if (!i) return [a]; const b = p[i - 1], k = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / step)); return Array.from({ length: k }, (_, j) => a.map((v, q) => lerp(b[q], v, (j + 1) / k))); });
    const drape = (p) => dense(p).map((q) => [q[0], q[1], metres(q[0], q[1]), q[2]]);
    // the border only where it runs on land: the shore is drawn by the sea
    rings(map.out).forEach((r) => { let run = []; const flush = () => { if (run.length > 6) line(run, { w: 2.2, c: 0xfffaf0, a: 0.85, z: 2 }); run = []; }; dense(r).forEach((q) => { if (shore(q[0], q[1]) > 5 || q[0] > 180) run.push([q[0], q[1], metres(q[0], q[1])]); else flush(); }); flush(); });
    rings(map.gl).forEach((r) => line(drape(r), { w: 1.7, c: 0xfffaf0, a: 0.7, dash: 0.011, z: 2 })); rings(map.gaza).forEach((r) => line(drape(r).filter((q) => shore(q[0], q[1]) > 1), { w: 1.8, c: 0xfffaf0, a: 0.75, z: 2 }));
    const route = map.route.map((p) => [p[0], p[1], p[2]]), way = drape(route), roadB = line(way, { w: 7, c: 0x2a2433, a: 0.5, z: 3 }), road = line(way, { w: 4.2, c: 0xfff3d6, c2: 0xff5b2e, z: 4, dash: 0.012, lift: 0.005 });

    /* ---------- houses: a small white town for every place the player knows ---------- */
    const boxes = (() => {
      const list = opt.towns || [], per = 7, g = new T.BoxGeometry(1, 1, 1), n = list.length * per, r = rnd(7), base = new Float32Array(n * 3), off = new Float32Array(n * 4), grow = new Float32Array(n), kindA = new Float32Array(n);
      list.forEach((c, i) => { const h = metres(c.xy[0], c.xy[1]); for (let j = 0; j < per; j++) { const q = i * per + j, a = j / per * 6.283 + r(), d = j ? 0.75 + r() * 0.75 : 0; base.set([c.xy[0], h, c.xy[1]], q * 3); off.set([Math.cos(a) * d, Math.sin(a) * d, 0.5 + r() * 0.35, j ? 0.45 + r() * 0.7 : 1.35], q * 4); kindA[q] = r(); } });
      g.setAttribute('base', new T.InstancedBufferAttribute(base, 3)); g.setAttribute('off', new T.InstancedBufferAttribute(off, 4)); g.setAttribute('kd', new T.InstancedBufferAttribute(kindA, 1)); const ga = new T.InstancedBufferAttribute(grow, 1); ga.setUsage(T.DynamicDrawUsage); g.setAttribute('grow', ga);
      const m = new T.InstancedMesh(g, mat(`attribute vec3 base; attribute vec4 off; attribute float grow, kd; varying vec3 vN; varying vec2 vU; varying float vK; void main() { float s = clamp(uDist * .0072, .55, 5.5); vN = normal; vU = uv; vK = kd; vec3 p = position; p.y += .5; p *= vec3(off.z, off.w * grow, off.z) * s; p.xz += off.xy * s; if (grow < .01) p *= 0.; gl_Position = projectionMatrix * viewMatrix * vec4(base.x + p.x, base.y * uEx + p.y, base.z + p.z, 1.); }`,
        `varying vec3 vN; varying vec2 vU; varying float vK; void main() { float l = clamp(dot(vN, normalize(uSun)) * .6 + .42, 0., 1.); vec3 c = mix(vec3(1., .97, .9), vec3(.93, .43, .24), step(.5, vN.y) * step(.45, vK)); c = lightUp(c, l); vec2 w = fract(vU * vec2(2., 3.)); float win = step(.28, w.x) * step(w.x, .72) * step(.3, w.y) * step(w.y, .75) * step(vN.y, .5); c = mix(c, mix(vec3(.22, .3, .42), vec3(1., .83, .42), smoothstep(.1, .5, uNight)), win * .85); gl_FragColor = vec4(c, 1.); }`), n); m.frustumCulled = false; scene.add(m);
      const tgt = new Float32Array(list.length), cur = new Float32Array(list.length);
      return { m, list, tick(dt) { let on = false; for (let i = 0; i < list.length; i++) { const d = tgt[i] - cur[i]; if (Math.abs(d) < 0.002) { if (cur[i] !== tgt[i]) { cur[i] = tgt[i]; } else continue; } else cur[i] += d * Math.min(1, dt * 7); on = true; const k = cur[i], b = tgt[i] ? k * (1 + 0.35 * Math.sin(Math.min(1, k) * 3.14)) : k; for (let j = 0; j < per; j++) grow[i * per + j] = b; } if (on) ga.needsUpdate = true; return on; },
        set(f, now) { list.forEach((c, i) => { tgt[i] = f(c) ? 1 : 0; if (now) { cur[i] = tgt[i]; for (let j = 0; j < per; j++) grow[i * per + j] = tgt[i]; } }); ga.needsUpdate = true; } };
    })();
    // a soft light over every known town at night
    const glow = (() => { const list = opt.towns || [], g = new T.BufferGeometry(), p = new Float32Array(list.length * 3), on = new Float32Array(list.length); list.forEach((c, i) => p.set([c.xy[0], metres(...c.xy), c.xy[1]], i * 3)); g.setAttribute('position', new T.BufferAttribute(p, 3)); const oa = new T.BufferAttribute(on, 1); g.setAttribute('on', oa);
      const m = new T.Points(g, mat(`attribute float on; uniform vec2 uRes; varying float vO; void main() { vO = on; gl_Position = projectionMatrix * viewMatrix * vec4(position.x, position.y * uEx + uDist * .006, position.z, 1.); gl_PointSize = uRes.y * .055 * on; }`, `varying float vO; void main() { float d = length(gl_PointCoord - .5) * 2., a = pow(max(0., 1. - d), 2.2) * vO * uNight; if (a < .003) discard; gl_FragColor = vec4(vec3(1., .74, .34) * a, a); }`, {}, { transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
      return { set(f) { list.forEach((c, i) => { on[i] = f(c) ? 1 : 0; }); oa.needsUpdate = true; } }; })();

    /* ---------- trees where it rains, clouds over the north ---------- */
    (() => { const r = rnd(3), pts = [], out = P2(map.out); for (let k = 0; k < 60000 && pts.length < 1500; k++) { const x = 90 + r() * 330, y = r() * 430; if (!mc.isPointInPath || shore(x, y) < 2.5) continue; const h = metres(x, y); if (h < 60 || h > 1500) continue; const s = Math.hypot(metres(x + 1, y) - metres(x - 1, y), metres(x, y + 1) - metres(x, y - 1)); const w = (0.18 + s / 330) * clamp((400 - y) / 230, 0, 1) * (x > 330 ? 0.35 : 1); if (r() > w) continue; mc.setTransform(1, 0, 0, 1, 0, 0); if (!mc.isPointInPath(out, x, y)) continue; pts.push([x, y, h, 0.7 + r() * 0.8]); }
      const g = new T.ConeGeometry(0.62, 1.7, 5); g.translate(0, 0.85, 0); const b = new Float32Array(pts.length * 4); pts.forEach((p, i) => b.set([p[0], p[2], p[1], p[3]], i * 4)); g.setAttribute('base', new T.InstancedBufferAttribute(b, 4));
      const m = new T.InstancedMesh(g, mat(`attribute vec4 base; varying vec3 vN; varying float vK; void main() { float s = base.w * clamp(uDist * .006, .5, 1.5) * smoothstep(560., 300., uDist); vN = normal; vK = fract(base.x * 7.3); float bush = step(.55, fract(base.z * 5.7)); vec3 q = position; q.y = mix(q.y, min(q.y, 1.05) * .8, bush); q.xz *= mix(1., 1.25, bush); gl_Position = projectionMatrix * viewMatrix * vec4(base.x + q.x * s, base.y * uEx + q.y * s, base.z + q.z * s, 1.); }`,
        `varying vec3 vN; varying float vK; void main() { float l = clamp(dot(normalize(vN), normalize(uSun)) * .6 + .4, 0., 1.); gl_FragColor = vec4(lightUp(mix(vec3(.2, .4, .27), vec3(.38, .5, .24), vK), l), 1.); }`), pts.length); m.frustumCulled = false; scene.add(m); })();
    (() => { const r = rnd(12), L = []; [[250, 40], [120, 130], [395, 150], [60, 330], [385, 330], [150, 560], [330, 700], [30, 760], [250, 900]].forEach(([x, y]) => { for (let k = 0; k < 5; k++) L.push([x + (k - 2) * 9 + r() * 5, y + r() * 8, 11 - Math.abs(k - 2) * 2.6 + r() * 2, r()]); });
      const g = new T.IcosahedronGeometry(1, 2), b = new Float32Array(L.length * 4); L.forEach((c, i) => b.set(c, i * 4)); g.setAttribute('base', new T.InstancedBufferAttribute(b, 4));
      const m = new T.InstancedMesh(g, mat(`attribute vec4 base; uniform float uCloud; varying vec3 vN; void main() { vN = normal; float s = base.z * uCloud; float x = mod(base.x + uTime * 1.1 + 200., 760.) - 200.; float e = smoothstep(-200., -120., x) * smoothstep(560., 470., x); vec3 p = position * vec3(1.25, .62, .9) * s * e; gl_Position = projectionMatrix * viewMatrix * vec4(x + p.x, 34. + base.w * 6. + p.y, base.y + p.z, 1.); if (uCloud < .02) gl_Position = vec4(2., 2., 2., 1.); }`,
        `varying vec3 vN; void main() { float l = clamp(dot(normalize(vN), normalize(uSun)) * .55 + .55, 0., 1.); l = mix(l, floor(l * 3. + .5) / 3., .7); gl_FragColor = vec4(mix(lightUp(vec3(1.), l), uHaze, .28), 1.); }`), L.length); m.frustumCulled = false; scene.add(m); })();

    /* ---------- the jeep ---------- */
    const lamp = new T.DirectionalLight(0xffffff, 2.6), dome = new T.HemisphereLight(0xffffff, 0x8877aa, 1.5); scene.add(lamp, lamp.target, dome);
    const jeep = new T.Group(), body = new T.Group(), wheels = []; jeep.add(body); scene.add(jeep);
    const put = (g, c, x, y, z, rx = 0) => { const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: c, flatShading: true })); m.position.set(x, y, z); m.rotation.x = rx; body.add(m); return m; }, B = (a, b, c) => new T.BoxGeometry(a, b, c);
    put(B(2.5, 0.55, 1.25), 0xf0461c, 0, 0.75, 0); put(B(0.95, 0.24, 1.15), 0xf0461c, 0.72, 1.12, 0); put(B(1.35, 0.66, 1.12), 0xf0461c, -0.42, 1.34, 0); put(B(1.2, 0.36, 1.16), 0x1c3140, -0.4, 1.4, 0); put(B(0.06, 0.42, 1.0), 0x1c3140, 0.28, 1.38, 0); put(B(1.42, 0.09, 1.2), 0xfff3d6, -0.42, 1.72, 0); put(B(0.62, 0.26, 0.8), 0xffc02e, -0.55, 1.88, 0); put(B(0.4, 0.2, 0.7), 0x2c7a78, 0.02, 1.85, 0.1);
    put(B(0.14, 0.2, 1.3), 0x2b2430, 1.3, 0.6, 0); put(B(0.14, 0.2, 1.3), 0x2b2430, -1.3, 0.6, 0); [-0.38, 0.38].forEach((z) => put(B(0.06, 0.2, 0.22), 0xfff3b8, 1.27, 0.86, z)); { const s = put(new T.CylinderGeometry(0.34, 0.34, 0.2, 12), 0x2b2430, -1.38, 0.95, 0); s.rotation.z = Math.PI / 2; }
    [[0.8, 0.62], [0.8, -0.62], [-0.8, 0.62], [-0.8, -0.62]].forEach(([x, z]) => { const w = put(new T.CylinderGeometry(0.4, 0.4, 0.28, 12), 0x2b2430, x, 0.4, z, Math.PI / 2), h = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.3, 8), new T.MeshLambertMaterial({ color: 0xfff3d6 })); w.add(h); wheels.push(w); });
    const beam = new T.Mesh(new T.ConeGeometry(1.5, 5.4, 18, 1, true), mat(`varying float vY; void main() { vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `varying float vY; void main() { gl_FragColor = vec4(vec3(1., .85, .5) * pow(vY, 1.6) * .5 * uNight, 1.); }`, {}, { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); beam.rotation.z = Math.PI / 2; beam.position.set(4, 0.8, 0); body.add(beam);
    const shade = new T.Mesh(new T.CircleGeometry(1.9, 20), new T.MeshBasicMaterial({ color: 0x1a1430, transparent: true, opacity: 0.34, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.scale.set(1, 0.6, 1); shade.position.y = 0.06; jeep.add(shade);

    /* ---------- state, camera ---------- */
    let W = 1, H = 1, cam = { x: 200, y: 500, d: 1500, tilt: 20 }, jf = 0, tod = 0, todTo = 0, jeepOn = 1, jeepS = 1, clouds = 1, cloudsTo = 1, shake = 0, moving = 0, spin = 0, head = 0, dirty = true, tags = [], flat = 0, flatTo = 0;
    const ex = (d) => lerp(4.6, 9, clamp((d - 200) / 900, 0, 1)) * M, V = new T.Vector3(), probe = new T.PerspectiveCamera(34, 1, 1, 6000);
    function place(c, k, sh = 0) { const a = k.tilt * Math.PI / 180, y0 = Math.max(0, metres(k.x, k.y)) * ex(k.d) * 0.5; c.position.set(k.x + sh, y0 + Math.cos(a) * k.d, k.y + Math.sin(a) * k.d); c.up.set(0, 0, -1); if (k.tilt > 1) c.up.set(0, 1, 0); c.lookAt(k.x + sh, y0, k.y); c.near = Math.max(0.5, k.d * 0.04); c.far = k.d * 6 + 2600; c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
    const px = (c, x, y, m, e) => { V.set(x, m * e, y).project(c); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H, V.z]; };
    const at = (f) => { const p = route; f = clamp(f, 0, 1); let i = 1; while (i < p.length - 1 && p[i][2] < f) i++; const a = p[i - 1], b = p[i], t = b[2] > a[2] ? (f - a[2]) / (b[2] - a[2]) : 0; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.atan2(b[1] - a[1], b[0] - a[0])]; };

    // the camera that shows a box of the map inside the free part of the screen
    function aim(box, o = {}) {
      const [t, b] = opt.free(), pad = o.pad == null ? 24 : o.pad, k = { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2, d: Math.max(box[2] - box[0], box[3] - box[1]) * 2, tilt: o.tilt == null ? 30 : o.tilt }; probe.aspect = W / H;
      const pts = [0, 0.5, 1].flatMap((u) => [0, 0.5, 1].map((v) => { const x = lerp(box[0], box[2], u), y = lerp(box[1], box[3], v); return [x, y, Math.max(0, metres(x, y))]; }));
      for (let i = 0; i < 14; i++) {
        place(probe, k); const q = pts.map((p) => px(probe, p[0], p[1], p[2], ex(k.d))), x0 = Math.min(...q.map((p) => p[0])), x1 = Math.max(...q.map((p) => p[0])), y0 = Math.min(...q.map((p) => p[1])), y1 = Math.max(...q.map((p) => p[1]));
        const s = Math.max((x1 - x0) / Math.max(60, W - 2 * pad), (y1 - y0) / Math.max(50, b - t - 2 * pad)), un = 2 * k.d * Math.tan(17 * Math.PI / 180) / H;
        k.x += ((x0 + x1) / 2 - W / 2) * un; k.y += ((y0 + y1) / 2 - (t + b) / 2) * un / Math.max(0.35, Math.cos(k.tilt * Math.PI / 180)); k.d = clamp(k.d * lerp(1, s, 0.9), o.min || 70, 3200);
      }
      return k;
    }
    let trip = 0, active = null, dest = null, ceil = 0;
    function go(to, ms = 600, jTo) {
      const id = ++trip, c0 = { ...cam }, j0 = jf, j1 = jTo == null ? jf : jTo; if (still() || document.hidden) ms = 0; if (active) { const a = active; active = null; a(false); }
      return new Promise((done) => {
        if (!ms) { cam = { ...to }; jf = j1; dirty = true; frame(performance.now(), true); done(true); return; }
        const far = Math.hypot(to.x - c0.x, to.y - c0.y), lift = Math.min(0.5, far / (Math.max(c0.d, to.d) * 2.2)) * (jTo == null ? 1 : 0.25), t0 = performance.now(); active = done; moving = 1; dest = { ...to };
        tripStep = (now) => { const t = clamp((now - t0) / ms, 0, 1), k = ease(t); cam = { x: lerp(c0.x, dest.x, k), y: lerp(c0.y, dest.y, k), d: Math.exp(lerp(Math.log(c0.d), Math.log(dest.d), k)) * (1 + lift * Math.sin(Math.PI * k)), tilt: lerp(c0.tilt, dest.tilt, k) }; const f = lerp(j0, j1, k); spin += Math.abs(f - jf) * 900; jf = f; dirty = true; if (t >= 1) { tripStep = null; active = null; moving = 0; if (id === trip) done(true); } };
      });
    }
    let tripStep = null, arc = null, arcT = 0;

    /* ---------- names on the map: real text, placed over the picture ---------- */
    function clearTags() { over.textContent = ''; tags = []; dirty = true; }
    function tag(xy, text, cls = '') { const e = document.createElement('div'); e.className = 'tag ' + cls; const i = document.createElement('i'); e.appendChild(i); if (text) { const b = document.createElement('b'); b.textContent = text; e.appendChild(b); } over.appendChild(e); const t = { e, x: xy[0], y: xy[1], m: metres(...xy), w: 0, cls }; tags.push(t); dirty = true; return t; }
    function layTags() {
      const kept = [], e = ex(cam.d); [...tags].reverse().forEach((t) => { const [x, y] = px(cam3, t.x, t.y, t.m, e); t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; const b = t.e.children[1]; if (!b) return; if (!t.w) { t.w = b.offsetWidth; t.h = b.offsetHeight; } const r = [x - t.w / 2 - 2, y - t.h - 9, x + t.w / 2 + 2, y + 5], hit = r[1] < ceil || kept.some((k) => r[0] < k[2] && r[2] > k[0] && r[1] < k[3] && r[3] > k[1]); b.style.opacity = hit ? 0 : 1; if (!hit) kept.push(r); });
    }

    /* ---------- from a tap to a place ---------- */
    function pick(cx, cy) {
      const r = canvas.getBoundingClientRect(), o = cam3.position.clone(), d = new T.Vector3((cx - r.left) / W * 2 - 1, 1 - (cy - r.top) / H * 2, 0.5).unproject(cam3).sub(o).normalize(), e = ex(cam.d); if (d.y > -0.02) return null;
      let a = Math.max(0, (30 - o.y) / d.y), b = (-6 - o.y) / d.y, n = 90, p = a; const under = (t) => o.y + d.y * t < Math.max(metres(o.x + d.x * t, o.z + d.z * t), -440) * e;
      for (let i = 1; i <= n; i++) { const t = lerp(a, b, i / n); if (under(t)) { b = t; break; } p = t; } for (let i = 0; i < 14; i++) { const t = (p + b) / 2; if (under(t)) b = t; else p = t; } return [o.x + d.x * b, o.z + d.z * b];
    }

    /* ---------- drawing ---------- */
    function light() { const h = hour(tod), v = (u, a) => U[u].value.set(...a); v('uSun', h.sun); v('uLit', h.lit); v('uShade', h.shade); v('uHaze', h.haze); v('uSea', h.sea); v('uShore', h.shore); v('uTop', h.top); v('uLow', h.low); U.uNight.value = h.night; lamp.position.set(...h.sun); lamp.color.setRGB(...h.lit); dome.color.setRGB(...h.lit); dome.groundColor.setRGB(...h.shade); lamp.intensity = lerp(2.6, 1.5, h.night); }
    let ratio = Math.min(2, root.devicePixelRatio || 1), slow = 0, last = 0, amb = 0;
    function resize() { W = canvas.clientWidth || 375; H = canvas.clientHeight || 700; gl.setPixelRatio(ratio); gl.setSize(W, H, false); cam3.aspect = W / H; U.uRes.value.set(W, H); dirty = true; }
    function frame(now, now1) {
      const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (tripStep) tripStep(now); const quiet = still();
      if (Math.abs(todTo - tod) > 0.0005) { tod += (todTo - tod) * (quiet || now1 ? 1 : Math.min(1, dt * 2.2)); dirty = true; } if (Math.abs(cloudsTo - clouds) > 0.003) { clouds += (cloudsTo - clouds) * (quiet || now1 ? 1 : Math.min(1, dt * 4)); dirty = true; }
      if (boxes.tick(quiet ? 1 : dt)) dirty = true; if (shake > 0) { shake = Math.max(0, shake - dt * 2.4); dirty = true; } if (arc && arcT < 1) { arcT = quiet ? 1 : Math.min(1, arcT + dt * 1.9); arc.material.uniforms.uEnd.value = ease(arcT); dirty = true; }
      if (!quiet && !dirty && now - amb < 45) return; if (quiet && !dirty) return; amb = now; dirty = false; if (!quiet) U.uTime.value = now / 1000 % 3600;
      place(cam3, cam, quiet ? 0 : Math.sin(now / 18) * shake * cam.d * 0.012); U.uEx.value = ex(cam.d); U.uDist.value = cam.d; U.uCloud.value = clouds; light();
      const hz = V.set(cam.x, 0, cam.y - cam.d * 5).project(cam3).y; sky.material.uniforms.uHor.value = clamp((hz + 1) / 2, -1, 1.4);
      const [x, y, a] = at(jf); let da = a - head; da = Math.atan2(Math.sin(da), Math.cos(da)); head += da * (moving && !quiet ? 0.18 : 1); const s = cam.d * 0.0135 * jeepS; jeep.visible = jeepOn > 0; roadB.visible = road.visible = jeepOn > 0; jeep.position.set(x, metres(x, y) * ex(cam.d) + s * 0.05, y); jeep.scale.setScalar(s); jeep.rotation.y = -head; body.position.y = moving && jeepOn ? Math.abs(Math.sin(spin * 0.5)) * 0.12 : 0; wheels.forEach((w) => { w.rotation.y = -spin; }); road.material.uniforms.uCut.value = jf; beam.visible = U.uNight.value > 0.05;
      const t0 = performance.now(); gl.render(scene, cam3); layTags();
      if (moving && dt < 0.09) { slow = dt > 0.03 ? slow + 1 : Math.max(0, slow - 1); if (slow > 14 && ratio > 1) { ratio = Math.max(1, ratio - 0.5); slow = 0; resize(); } }   // a weak phone draws fewer pixels rather than fewer frames
      return t0;
    }
    (function loop(now) { frame(now); requestAnimationFrame(loop); })(performance.now()); resize();

    return {
      aim, go, pick, tag, set ceil(v) { ceil = v; dirty = true; },
      steer(to) { if (tripStep) dest = { ...to }; else go(to, 0); },   // the screen changed size on the way: same trip, new end
      clearTags, resize, metres,
      get cam() { return { ...cam }; }, get jf() { return jf; }, set jf(v) { jf = v; dirty = true; },
      get size() { return [W, H]; }, project: (x, y) => px(cam3, x, y, metres(x, y), ex(cam.d)).slice(0, 2),
      jeep(on, size) { jeepOn = on ? 1 : 0; if (size) jeepS = size; dirty = true; }, hour(t, now) { todTo = t; if (now) tod = t; dirty = true; }, clouds(on) { cloudsTo = on ? 1 : 0; dirty = true; }, shake() { if (!still()) shake = 1; },
      light(list, color) { mask(list); U.uHlA.value = list.length ? 1 : 0; if (color) U.uHl.value.set(...hex(color)); dirty = true; },
      towns(f, now) { boxes.set(f, now || still()); glow.set(f); dirty = true; },
      arc(a, b, color) { if (arc) { scene.remove(arc); arc.geometry.dispose(); arc.material.dispose(); arc = null; } dirty = true; if (!a) return; const L = Math.hypot(a[0] - b[0], a[1] - b[1]), pts = Array.from({ length: 40 }, (_, i) => { const k = i / 39; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(metres(...a), metres(...b), k) + Math.sin(Math.PI * k) * (300 + L * 34)]; }); arc = line(pts, { w: 4, c: color || 0xfff3d6, z: 7, dash: 0.014 }); arc.material.depthTest = false; arcT = 0; arc.material.uniforms.uEnd.value = 0; },
      shot: () => { dirty = true; frame(performance.now(), true); }, stats: () => ({ ratio, calls: gl.info.render.calls, tris: gl.info.render.triangles, W, H }),
    };
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
