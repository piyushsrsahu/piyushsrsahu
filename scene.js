/* Pixel-art scene: a spinning prism that can dissolve into other shapes.
 *
 * Pure function of time and blend weights, drawn into a palette-index buffer.
 * The live page (index.html) and the README GIFs (art/make_gifs.py) both use
 * it, so they always match. Everything repeats within LOOP seconds.
 */
(function (root) {
  "use strict";
  const W = 280, LOOP = 9.6, CX = 126, CY = 46, TILT = 13 * Math.PI / 180;
  const APEX = -33, BASE = 30, HALF = 29, ENTRY_Y = 48, EXIT_Y = 45, N = 9000;
  const SHAPES = ["prism", "brain", "space", "physics", "music"];

  // ---- palette -------------------------------------------------------------
  const PAL = [], at = {};
  const add = (key, hex) => { at[key] = PAL.length; for (const h of hex.split(" ")) PAL.push(h); };
  add("sky", "05060d 0a0c1a 10142a");
  add("glass", "0b1022 131b38 1f2c56 33477f 5b78b4 9dbbe6 dcebff");
  add("white", "5f6478 a9aec0 ffffff");
  add("moon", "05060d 171922 262935 3c404f 5d6274 8b90a1");
  add("b0", "a8162a f0324a ff8f9c"); add("b1", "b8500f ff8a1f ffc27d");
  add("b2", "b89207 ffd926 fff3a0"); add("b3", "14803a 2fcf62 9df2b6");
  add("b4", "1553a8 2f8dff 9dcbff"); add("b5", "5a1f9c 9a4dff d3b0ff");
  add("pink", "2a0f1e 5a1f3a 94385a cf5f7f f29aac ffd3d6");
  add("amber", "2a1408 5e2f12 9c5a22 d18f45 efc27e fff0cc");
  add("ring", "141a24 2b3a4a 4b6478 7f9cab b8cfd4 eef8f5");
  add("mint", "07231b 0f4a38 1a7f5c 35b981 86e3b4 dcfbe9");
  const band = i => at.b0 + i * 3;

  // Which shape each colour of the light belongs to: red, orange, yellow, green, blue, violet.
  const RAY_SHAPE = [1, 2, 2, 4, 3, 3];

  // ---- small maths -----------------------------------------------------------
  const { sin, cos, PI, abs, hypot, min, max, floor, sqrt, round, exp } = Math;
  const TAU = 2 * PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 + 1 / 32);
  const dith = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  const step = (v, n, d) => { v = clamp(v, 0, n - 1.000001); const f = floor(v); return f + (v - f > d ? 1 : 0); };

  // ---- point clouds ------------------------------------------------------------
  // Each point: position, normal, colour ramp, shade bias, timing value, size.
  // Axes: x right, y down, z toward the viewer.
  const pt = (x, y, z, nx, ny, nz, key, bias, s = -1, size = 2, steps = 6) => {
    const l = hypot(nx, ny, nz) || 1;
    return { x, y, z, nx: nx / l, ny: ny / l, nz: nz / l, key, bias, s, size, steps };
  };
  function fib(n, fn) {
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + .5) / n, r = sqrt(1 - y * y), a = i * 2.399963;
      fn(r * cos(a), y, r * sin(a), i);
    }
  }

  function prismCloud(r) {
    const out = [], c = [];
    for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2; c.push([HALF * Math.SQRT2 * sin(a), HALF * Math.SQRT2 * cos(a)]); }
    for (let i = 0; i < N; i++) {
      const k = i % 5;
      if (k === 4) { out.push(pt((r() * 2 - 1) * HALF, BASE, (r() * 2 - 1) * HALF, 0, 1, 0, at.glass, .4)); continue; }
      const p = c[k], q = c[(k + 1) % 4], h = sqrt(r()), m = r(), a = PI / 2 + k * PI / 2;
      const x = h * (p[0] + (q[0] - p[0]) * m), z = h * (p[1] + (q[1] - p[1]) * m);
      out.push(pt(x, APEX + (BASE - APEX) * h, z, sin(a), -.45, cos(a), at.glass, m < .03 || m > .97 || h > .98 ? 3 : .3));
    }
    return out;
  }

  function brainCloud(r) {
    const out = [], foci = [];
    for (let i = 0; i < 18; i++) { const a = r() * TAU, y = r() * 1.5 - .9, q = sqrt(max(0, 1 - y * y)); foci.push([q * cos(a), y, q * sin(a)]); }
    fib(7300, (dx, dy, dz) => {
      const ax = abs(dx), up = dy < 0;
      let x = dx * 25 * (1 - .16 * max(dz, 0) + .07 * max(dy, 0)), y = dy * (up ? 25 : 15.5), z = dz * 34;
      // folded cortex: warped stripes, mirrored across the two hemispheres
      const u = ax * 25, w = sin(u * .21 + z * .13) * 1.9 + sin(y * .27 - z * .17 + 1.3) * 1.6;
      const fold = sin(z * .36 + w) * .6 + sin(y * .42 + u * .23 - w * .9) * .6;
      let bias = 1.05, depth = 0;
      const groove = exp(-((fold / .26) ** 2));
      depth += groove * .045; bias -= groove * 2.3;
      const mid = exp(-((x / 2.1) ** 2)) * (dy < .35 ? 1 : 0);       // gap between hemispheres
      depth += mid * .17; bias -= mid * 2.6;
      const syl = abs(y - (3.5 + z * .24)) < 1.3 && z > -12 && z < 22 && ax > .45; // side fissure
      if (syl) { bias -= 2.2; depth += .04; }
      let s = -1;
      foci.forEach((f, k) => { const d = hypot(dx - f[0], dy - f[1], dz - f[2]); if (d < .3 && groove < .5 && !syl) s = k + d; });
      const k = 1 - depth;
      out.push(pt(x * k, y * k - 5, z * k, dx / 25, dy / (up ? 25 : 18), dz / 34, at.pink, bias, s));
    });
    fib(1250, (dx, dy, dz) => {                                        // cerebellum
      const y = dy * 8.5;
      out.push(pt(dx * 16, y + 13, dz * 10 - 20, dx, dy, dz, at.pink, sin(y * 2.4) > .1 ? .5 : -1.1));
    });
    while (out.length < N) {                                           // brain stem
      const a = r() * TAU, h = r(), q = 4.6 - h * 1.4;
      out.push(pt(q * cos(a), 9 + h * 21, q * sin(a) - 8 - h * 3, cos(a), 0, sin(a), at.pink, .2));
    }
    return out;
  }

  function spaceCloud(r) {
    const out = [], t = 24 * PI / 180, ct = cos(t), st = sin(t);
    const lean = (x, y, z) => [x * ct - y * st, x * st + y * ct, z];
    const put = (x, y, z, nx, ny, nz, ...rest) => { const p = lean(x, y, z), n = lean(nx, ny, nz); out.push(pt(...p, ...n, ...rest)); };
    fib(4600, (dx, dy, dz) => {
      const lat = dy + .05 * sin(dx * 5 + dz * 4);
      let bias = .55 + .75 * sin(lat * 13) + .35 * sin(lat * 29);
      const sx = (Math.atan2(dx, dz) - .5) / .42, sy = (dy - .3) / .17, e = sx * sx + sy * sy;
      if (e < 1) bias = e < .45 ? 2.1 : -.9;                           // storm
      put(dx * 21, dy * 20, dz * 21, dx, dy, dz, at.amber, bias);
    });
    while (out.length < N - 420) {
      const q = sqrt(28 ** 2 + r() * (44 ** 2 - 28 ** 2)), a = r() * TAU;
      if (q > 36.2 && q < 38) continue;                                // ring gap
      put(q * cos(a), 0, q * sin(a), 0, -1, 0, at.ring, 1.2 + .9 * sin(q * 1.9) + (q > 38 ? -.5 : .4), -1, 1);
    }
    fib(420, (dx, dy, dz) => out.push(pt(dx * 4.2 + 38, dy * 4.2 - 25, dz * 4.2 - 16, dx, dy, dz, at.moon, 1.4)));
    return out;
  }

  function physicsCloud(r) {
    const out = [], tracks = 30;
    for (let k = 0; k < tracks; k++) {                                 // curling tracks from one collision
      const phi = k * 2.399963, bend = (r() < .5 ? -1 : 1) * (.25 + r() * 1.7), slope = (r() * 2 - 1) * .85, len = 20 + r() * 9;
      for (let i = 0; i < 190; i++) {
        const s = i / 189, q = s * len, a = phi + bend * s;
        out.push(pt(q * slope, q * cos(a), q * sin(a), 0, 0, 1, band(k % 6), 1.1, s, 1, 3));
      }
      for (let i = 0; i < 26; i++) {                                   // energy deposit where it stops
        const q = len + 1 + r() * 4, a = phi + bend + (r() - .5) * .1;
        out.push(pt(q * slope + r() * 2, q * cos(a), q * sin(a), 0, 0, 1, band(k % 6), 1.8, .99, 2, 3));
      }
    }
    fib(160, (dx, dy, dz) => out.push(pt(dx * 2.4, dy * 2.4, dz * 2.4, dx, dy, dz, at.white, 3, 0, 1, 3)));
    let i = 0; const left = N - out.length;                            // detector barrel
    while (out.length < N) {
      const u = i++ / left;
      if (u < .72) { const a = u / .72 * 4 * TAU, x = [-30, -10, 10, 30][floor(u / .72 * 4) % 4]; out.push(pt(x, 34 * cos(a), 34 * sin(a), 0, cos(a), sin(a), at.glass, 2.9, -1, 1, 7)); }
      else { const v = (u - .72) / .28 * 8, a = floor(v) * TAU / 8 + .2; out.push(pt(-30 + 60 * (v % 1), 34 * cos(a), 34 * sin(a), 0, cos(a), sin(a), at.glass, 2.3, -1, 1, 7)); }
    }
    return out;
  }

  function musicCloud(r) {
    const tilt = -.38, ca = cos(tilt), sa = sin(tilt);
    const head = (x, y, z, cx, cy) => { const a = x - cx, b = y - cy, u = a * ca + b * sa, v = -a * sa + b * ca; return (u / 11) ** 2 + (v / 7.6) ** 2 + (z / 7) ** 2 < 1; };
    const inside = (x, y, z) => {
      if (head(x, y, z, -18, 23) || head(x, y, z, 17, 17)) return true;
      if (abs(z) > 3.4) return false;
      const top = -27 - (x + 8) * .17;
      if (x >= -11.5 && x <= -7.5 && y >= top && y <= 22) return true;
      if (x >= 23.5 && x <= 27.5 && y >= top && y <= 16) return true;
      return x >= -11.5 && x <= 27.5 && y >= top && y <= top + 10;
    };
    const surf = [], g = .8;
    for (let x = -32; x <= 32; x += g) for (let y = -38; y <= 34; y += g) for (let z = -8; z <= 8; z += g) {
      if (!inside(x, y, z)) continue;
      let nx = 0, ny = 0, nz = 0;
      for (const d of [1.2, 2.4]) {
        nx += inside(x - d, y, z) - inside(x + d, y, z); ny += inside(x, y - d, z) - inside(x, y + d, z); nz += inside(x, y, z - d) - inside(x, y, z + d);
      }
      if (nx || ny || nz) surf.push(pt(x - 6, y, z, nx, ny, nz, at.mint, .7));
    }
    const out = []; for (let i = 0; i < N; i++) out.push(surf[floor(i * surf.length / N)] || surf[floor(r() * surf.length)]);
    return out;
  }

  // Pack a cloud, ordered by height so pixels mostly glide sideways in a morph.
  function pack(list, r) {
    const o = list.slice(0, N).map(p => [p.y + r() * 9, p]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
    const f = new Float32Array(N * 10);
    o.forEach((p, i) => f.set([p.x, p.y, p.z, p.nx, p.ny, p.nz, p.key, p.bias, p.s, p.size * 10 + p.steps], i * 10));
    return f;
  }

  const MX = 150, MR = 284, horizon = x => 372 - sqrt(MR * MR - (x - MX) ** 2);

  // ---- the scene ---------------------------------------------------------------
  let shared = null;                                                   // clouds never change, so build them once
  function build() {
    const r = rng(1973);
    const clouds = [prismCloud, brainCloud, spaceCloud, physicsCloud, musicCloud].map(f => pack(f(r), r));
    const pick = new Float32Array(N), jx = new Float32Array(N), jy = new Float32Array(N), jz = new Float32Array(N);
    for (let i = 0; i < N; i++) { pick[i] = r(); const a = r() * TAU, b = r() * 2 - 1, q = sqrt(1 - b * b); jx[i] = q * cos(a); jy[i] = b; jz[i] = q * sin(a); }
    const craters = [];
    for (let i = 0; i < 30; i++) { const x = r() * W, d = 3 + r() * 27; craters.push([x, horizon(x) + d, 2 + r() * 2 + d * .18]); }
    const stars = [];
    while (stars.length < 80) {
      const x = floor(r() * W), y = floor(r() * 112);
      if (y + 3 < horizon(x)) stars.push([x, y, [0, 0, 0, 1, 1, 2][floor(r() * 6)], r(), r() < .45]);
    }
    for (let y = -1; y > -400; y--) if (r() < .85) stars.push([floor(r() * W), y, [0, 0, 0, 1, 1, 2][floor(r() * 6)], r(), r() < .45]);
    return { clouds, pick, jx, jy, jz, craters, stars };
  }

  // H: rows to draw. top: extra rows of sky above the composition (may be negative).
  // quiet: optional [x0, y0, x1, y1] kept free of stars, for text on top.
  function create(H = 112, top = 0, quiet = null) {
    const { clouds, pick, jx, jy, jz, craters, stars: sky } = shared || (shared = build());
    const S = W * H, cy0 = CY + top, EN = ENTRY_Y + top, EX = EXIT_Y + top, MY = 372 + top;
    const stars = sky.map(([x, y, ...rest]) => [x, y + top, ...rest])
      .filter(([x, y]) => !quiet || x < quiet[0] || y < quiet[1] || x > quiet[2] || y > quiet[3]);

    // static backdrop: sky glow, lunar horizon, craters
    const back = new Uint8Array(S), lit = new Float32Array(S), deep = new Float32Array(S);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, dm = MR - hypot(x - MX, y - MY); deep[i] = dm;
      if (dm <= 0) { back[i] = at.sky + step(1.5 * exp(-(((x - CX) / 95) ** 2) - ((y - top - 50) / 42) ** 2), 3, dith(x, y)); continue; }
      let l = 3.7 - dm / 7 - abs(x - CX) / 120;
      for (const [cx, cy, cr] of craters) { const e = hypot((x - cx) / cr, (y - top - cy) / (cr * .38)); if (e < .8) l -= 1.1; else if (e < 1.15 && y - top > cy) l += 1; }
      if (dm < 1.2) l += 1;
      if (y - top > 110) l -= (y - top - 110) / 5;                                 // tall canvases fade to black
      lit[i] = l; back[i] = at.moon + step(l, 6, dith(x, y));
    }
    let fan = null;                                                    // where the rainbow was last drawn
    // Shape owned by the colour at a canvas pixel, or 0 when it is not in the rainbow.
    function rayAt(x, y) {
      if (!fan || x <= fan.ox) return 0;
      const run = (x - fan.ox) / fan.len, hi = fan.t0 + run * fan.dt, lo = fan.b0 + run * fan.db, pos = (y - hi) / (lo - hi) * 6;
      return pos >= 0 && pos < 6 ? RAY_SHAPE[floor(pos)] : 0;
    }
    const zb = new Float32Array(S), layer = new Uint8Array(S), body = new Uint8Array(S);

    // t: seconds. weights: one per SHAPES entry, adding up to 1.
    function render(img, t, weights) {
      const th = TAU * t / LOOP, u = (t / 2.4) % 1, flow = (t / 1.2) % 1, wp = weights[0];
      const px = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) img[y * W + x] = c; };
      const line = (a, b, c) => { const n = floor(max(abs(b[0] - a[0]), abs(b[1] - a[1]))) + 2; for (let i = 0; i <= n; i++) px(round(a[0] + (b[0] - a[0]) * i / n), round(a[1] + (b[1] - a[1]) * i / n), c); };
      img.set(back);
      for (const [x, y, b, ph, tw] of stars) {
        const s = tw ? sin(TAU * (u + ph)) : 0, l = b + (s > .55 ? 1 : 0) - (s < -.6 ? 1 : 0);
        if (l < 0) continue;
        px(x, y, at.white + min(l, 2));
        if (l > 2) { px(x + 1, y, at.white); px(x - 1, y, at.white); px(x, y + 1, at.white); px(x, y - 1, at.white); }
      }

      // --- solid prism geometry
      const apex = [CX, cy0 + APEX], base = [], zs = [];
      for (let k = 0; k < 4; k++) {
        const a = th + PI / 4 + k * PI / 2, R = HALF * Math.SQRT2, z = R * cos(a), p = 1 + z / 420;
        base.push([CX + R * sin(a) * p, cy0 + BASE + z * sin(TILT) * p]); zs.push(z);
      }
      const edgeAt = (y, sg) => { let best = null; for (const b of base) { const q = (y - apex[1]) / (b[1] - apex[1]); if (q < 0 || q > 1) continue; const x = apex[0] + (b[0] - apex[0]) * q; if (best === null || sg * x > sg * best) best = x; } return best; };
      const pe = edgeAt(EN, -1), po = edgeAt(EX, 1);
      let ex = pe, ox = po;

      // --- particle shapes, drawn to their own layer
      const solid = smooth((wp - .72) / .28), cloudOn = wp < .9999;
      if (cloudOn) {
        layer.fill(255); zb.fill(-1e9);
        let mix = 1; for (const w of weights) mix -= w * w;
        const ct = cos(th), st = sin(th), cx = cos(TILT), sx = sin(TILT), bob = weights[4] * 2.2 * sin(TAU * t / 1.2);
        const burst = mix * 15, flash = mix > .02;
        for (let i = 0; i < N; i++) {
          let x = jx[i] * burst, y = jy[i] * burst + bob, z = jz[i] * burst, nx = 0, ny = 0, nz = 0, own = 0, acc = 0, got = false;
          const o = i * 10;
          for (let s = 0; s < 5; s++) {
            const w = weights[s]; if (w <= 0) continue;
            const c = clouds[s]; x += w * c[o]; y += w * c[o + 1]; z += w * c[o + 2]; nx += w * c[o + 3]; ny += w * c[o + 4]; nz += w * c[o + 5];
            acc += w; if (!got && pick[i] <= acc + 1e-6) { own = s; got = true; }
          }
          const c = clouds[own], key = c[o + 6], tag = c[o + 8], size = floor(c[o + 9] / 10), steps = c[o + 9] % 10;
          const X = x * ct + z * st, Z0 = -x * st + z * ct, Z = Z0 * cx - y * sx, Y = y * cx + Z0 * sx;
          const p = 1 + Z / 420, sxp = round(CX + X * p), syp = round(cy0 + Y * p);
          let k = key, n = steps, v;
          if (own === 3) {                                             // physics: tracks grow outward
            v = c[o + 7] + (Z < 0 ? -.7 : .3);
            if (tag >= 0 && !flash) {
              const e = (u + .45) % 1, front = e * 2.1, fade = e > .84 ? (e - .84) / .16 : 0;
              if (tag > front || pick[i] < fade) continue;
              if (front - tag < .12 || (tag === 0 && e < .3)) v = 2;
            }
          } else {
            const NX = nx * ct + nz * st, NZ0 = -nx * st + nz * ct, NZ = NZ0 * cx - ny * sx, NY = ny * cx + NZ0 * sx;
            const d = -.52 * NX - .58 * NY + .62 * NZ;
            v = c[o + 7] + .9 + 2.6 * (own === 2 && size === 1 ? .55 : max(d, 0));
            if (own === 1 && tag >= 0) {                               // brain: patches fire in rainbow colours
              const f = floor(tag), q = (u + f * .381966) % 1;
              if (q < .3 && (tag - f) < .3 * sin(PI * q / .3)) { k = band(f % 6); n = 3; v = 1.5 + (tag - f < .1 ? 1 : 0); }
            }
          }
          for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) {
            const qx = sxp + a, qy = syp + b; if (qx < 0 || qx >= W || qy < 0 || qy >= H) continue;
            const q = qy * W + qx; if (Z < zb[q]) continue;
            zb[q] = Z; layer[q] = k + step(v, n, dith(qx, qy));
          }
        }
        // light meets whatever outline is there right now
        const reach = (y0, y1, from, dir) => { for (let x = from; x > 0 && x < W; x += dir) { let hit = 0; for (let y = y0; y <= y1; y++) if (layer[y * W + x] !== 255) hit++; if (hit >= 2) return x; } return CX; };
        let le = reach(EN - 2, EN + 2, 50, 1), lo = reach(EX - 4, EX + 4, 205, -1);
        le += (CX - 3 - le) * weights[3];                              // physics: beam runs to the collision
        le += (CX - 20 - le) * weights[2]; lo += (CX + 20 - lo) * weights[2]; // planet: light meets the globe, not the rings
        const k = 1 - smooth(wp); ex += (le - ex) * k; ox += (lo - ox) * k;
      }

      // --- light: white beam in, six colours out
      const spread = 4 * .07 * cos(4 * th) * 8, t0 = EX - 5, b0 = EX + 5, len = W - 1 - ox;
      fan = { ox, len, t0, b0, dt: 49.1 + top - t0 - spread, db: 45 + spread };
      // the colour that owns the current shape burns brighter, the rest step back
      const lift = RAY_SHAPE.map(k => .95 * weights[k] - .45 * (1 - wp));
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, d = dith(x, y);
        if (x > ox) {
          const run = (x - ox) / len, hi = t0 + run * (49.1 + top - t0 - spread), bot = b0 + run * (45 + spread), pos = (y - hi) / (bot - hi) * 6;
          if (pos >= 0 && pos < 6) {
            const w = cos(TAU * ((x - ox) / 46 - flow));
            const c = floor(pos); img[i] = band(c) + step(1 + lift[c] + .62 * max(w, 0) ** 3 - .25 * max(-w, 0), 3, d);
          } else if (deep[i] > 0 && x > ox + 10 && lit[i] > 1.2) {     // colour spilling on the moon
            const q = (x - ox - 10) / (len - 10);
            if (clamp(.5 - deep[i] / 26, 0, 1) * min((x - ox - 10) / 40, 1) > d) img[i] = band(5 - floor(min(q * 6, 5.99)));
          }
        }
        if (x <= ex + 1) {
          const off = abs(y - (66 + top + x * (EN - 66 - top) / max(ex, 1)));
          if (off <= 1) img[i] = at.white + 2;
          else if (off <= 3.2 && (.34 + .28 * cos(TAU * ((x - ex) / 46 - flow))) * (1.5 - off / 3.2) > d) img[i] = at.white;
        }
      }

      if (cloudOn) for (let i = 0; i < S; i++) if (layer[i] !== 255) img[i] = layer[i];
      if (solid > 0) drawPrism(img, solid, th, apex, base, zs, pe, po, line);

      // sparkle where the beam lands
      const g = cos(TAU * flow), arm = g > .5 ? 3 : g > -.4 ? 2 : 1, x0 = round(ex);
      for (let d = -arm; d <= arm; d++) { px(x0, EN + d, at.white + 2); px(x0 + d, EN, at.white + 2); }
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) px(x0 + a, EN + b, at.white + 2);
    }

    function drawPrism(img, solid, th, apex, base, zs, ex, ox, line) {
      const keep = solid < 1 ? img.slice() : null;
      const side = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
      const tri = (a, b, c, x, y) => { const s = side(a, b, x, y), q = side(b, c, x, y), w = side(c, a, x, y); return (s >= 0 && q >= 0 && w >= 0) || (s <= 0 && q <= 0 && w <= 0); };
      const faces = [0, 1, 2, 3].filter(k => zs[k] + zs[(k + 1) % 4] > 1e-6).map(k => {
        const a = th + PI / 2 + k * PI / 2;
        return [base[k], base[(k + 1) % 4], .15 + max(0, cos(a + .5)) + 1.9 * max(0, cos(a + .663)) ** 5];
      });
      body.fill(0);
      for (let y = max(apex[1], 0); y < cy0 + BASE + 14 && y < H; y++) for (let x = CX - 46; x <= CX + 46; x++) {
        const i = y * W + x, d = dith(x, y);
        let c = -1;
        if (tri(base[0], base[1], base[2], x, y) || tri(base[0], base[2], base[3], x, y)) c = at.glass;
        for (const [p, q, v] of faces) if (tri(apex, p, q, x, y)) c = at.glass + step(v + (y - apex[1]) / (BASE - APEX) * .9, 6, d);
        if (c < 0) continue;
        if (x >= ex && x <= ox) {                                      // the ray splitting inside the glass
          const q = clamp((x - ex) / max(ox - ex, 1), 0, 1), yc = EN + (EX - EN) * q, h = .9 + 4.1 * q, e = (y - yc + h) / (2 * h);
          if (e >= 0 && e < 1) c = q * 1.7 - .25 > d ? band(floor(e * 6)) + (q * 1.2 - .2 > d ? 1 : 2) : at.glass + (1 - q > d ? 6 : 5);
        }
        img[i] = c; body[i] = 1;
      }
      const near = zs.map(z => (z / (HALF * Math.SQRT2) + 1) / 2), lit = k => zs[k] + zs[(k + 1) % 4] > 1e-6;
      for (let k = 0; k < 4; k++) if (!lit(k)) line(base[k], base[(k + 1) % 4], at.glass + 2);
      for (let k = 0; k < 4; k++) if (near[k] < .42) line(apex, base[k], at.glass + 2);
      for (let k = 0; k < 4; k++) if (lit(k)) line(base[k], base[(k + 1) % 4], at.glass + 5);
      for (const sg of [-1, 1]) line(apex, base.reduce((a, b) => sg * b[0] > sg * a[0] ? b : a), at.glass + 5);
      for (let k = 0; k < 4; k++) if (near[k] >= .42) line(apex, base[k], at.glass + (near[k] > .6 ? 6 : 5));
      if (keep) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (((x * 7919 + y * 104729 + x * y * 31) % 97) / 97 > solid) img[i] = keep[i]; }
    }
    return { W, H, render, cy: cy0, rayAt };
  }

  const api = { create, PAL, SHAPES, LOOP, W, CX, CY };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PrismScene = api;
})(typeof self !== "undefined" ? self : this);
