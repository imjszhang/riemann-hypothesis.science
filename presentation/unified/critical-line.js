/* 《临界线 · The Critical Line》 — realtime WebGL2 opening world (zero deps; embedded THREE r160).
 *
 * One idea drives every coordinate: a single eye point C0. The 100 zero-lamps sit on a straight line through C0
 * (depth is linear in the ordinate γ), and each of the 25 staircase islands is a homothety about C0. Seen from C0 the
 * lamps are one star and the islands are the exact Chebyshev staircase ψ(x); from anywhere else they are not.
 * The alignment displays the statement. It is not a verification and not a proof. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;

  // ───────────────────────────── 1. Pure mathematics (portable, unit-tested in node) ─────────────────────────────
  const TAU = Math.PI * 2;
  const LOG_TAU = Math.log(TAU);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // B_2k / (2k)!
  const BERN = [1 / 12, -1 / 720, 1 / 30240, -1 / 1209600, 1 / 47900160, -691 / 1307674368000, 1 / 74724249600, -3617 / 10670622842880000];

  /* ζ(σ+it) by Euler–Maclaurin for a fixed ordinate t and many abscissae at once. */
  function makeZetaRow(sigmas, tMax) {
    const nMax = Math.ceil(tMax * 0.5) + 16, m = sigmas.length;
    const ln = new Float64Array(nMax + 1), pow = new Float64Array((nMax + 1) * m);
    for (let n = 1; n <= nMax; n++) {
      ln[n] = Math.log(n);
      for (let j = 0; j < m; j++) pow[n * m + j] = Math.exp(-sigmas[j] * ln[n]);
    }
    const re = new Float64Array(m), im = new Float64Array(m);
    return t => {
      const N = Math.min(nMax, Math.ceil(Math.abs(t) * 0.5) + 14);
      re.fill(0); im.fill(0);
      for (let n = 1; n < N; n++) {
        const c = Math.cos(t * ln[n]), s = -Math.sin(t * ln[n]), o = n * m;
        for (let j = 0; j < m; j++) { const p = pow[o + j]; re[j] += p * c; im[j] += p * s; }
      }
      const cN = Math.cos(t * ln[N]), sN = -Math.sin(t * ln[N]), oN = N * m, N2 = N * N;
      for (let j = 0; j < m; j++) {
        const sg = sigmas[j], p = pow[oN + j], a = p * cN, b = p * sN;
        const dr = sg - 1, d2 = dr * dr + t * t;
        re[j] += N * (a * dr + b * t) / d2 + a / 2;
        im[j] += N * (b * dr - a * t) / d2 + b / 2;
        let tr = (a * sg - b * t) / N, ti = (a * t + b * sg) / N;
        for (let k = 0; k < BERN.length; k++) {
          re[j] += BERN[k] * tr; im[j] += BERN[k] * ti;
          const u = sg + 2 * k + 1, v = sg + 2 * k + 2, qr = (u * v - t * t) / N2, qi = t * (u + v) / N2;
          const nr = tr * qr - ti * qi; ti = tr * qi + ti * qr; tr = nr;
        }
      }
      return { re, im };
    };
  }
  function zeta(sigma, t) {
    const r = makeZetaRow([sigma], Math.abs(t))(t);
    return [r.re[0], r.im[0]];
  }

  /* Explicit-formula pieces: ψ(x) = base(x) − Σ waveTerm(x, γ). waveTerm sums ρ and its conjugate. */
  const smoothBase = x => x - LOG_TAU - 0.5 * Math.log(1 - 1 / (x * x));
  function waveTerm(x, g, sigma = 0.5) {
    const th = g * Math.log(x);
    return (2 * Math.pow(x, sigma) * (sigma * Math.cos(th) + g * Math.sin(th))) / (sigma * sigma + g * g);
  }
  /* A single sample of the same finite sum for the canvas story. */
  function approximatePsi(x, gammas, count) {
    let y = smoothBase(x);
    for (let i = 0; i < Math.min(count, gammas.length); i++) y -= waveTerm(x, gammas[i]);
    return y;
  }
  /* Moving zero #1 off the line forces a symmetric partner at 1−σ: replace one term by two. */
  const detuneDelta = (x, g, sigma) => -(waveTerm(x, g, sigma) + waveTerm(x, g, 1 - sigma) - waveTerm(x, g, 0.5));

  /* The 25 jumps of ψ on [2, xMax], read off the page's own exact computation. */
  function jumpsFromPsi(computeExactPsi, xMax = 60) {
    const xs = [];
    for (let n = 2; n <= xMax; n++) xs.push(n);
    const { psi, primes } = computeExactPsi(xs, xMax), set = new Set(primes), out = [];
    let prev = 0;
    xs.forEach((n, i) => {
      if (psi[i] - prev > 1e-9) {
        let p = n, e = 1;
        if (!set.has(n)) { p = primes.find(q => n % q === 0); e = Math.round(Math.log(n) / Math.log(p)); }
        out.push({ x: n, psi: psi[i], prev, prime: p, power: e });
      }
      prev = psi[i];
    });
    out.forEach((j, i) => { j.x1 = i + 1 < out.length ? out[i + 1].x : xMax; });
    return out;
  }

  /* Depth multiplier of each island (artistic). Islands crossing the meridian plane sit beyond the last lamp. */
  const DEPTH = {
    2: 0.95, 3: 2.5, 4: 1.45, 5: 3.4, 7: 0.78, 8: 2.0, 9: 4.4, 11: 1.12, 13: 2.75, 16: 1.7, 17: 4.7, 19: 0.62, 23: 2.2,
    25: 3.7, 27: 5.1, 29: 6.0, 31: 6.5, 32: 5.85, 37: 1.12, 41: 2.6, 43: 0.8, 47: 3.5, 49: 1.6, 53: 4.6, 59: 2.05
  };

  /* All scene constants. `a`,`b` = world units per unit of x and of ψ on the reference plane D0. */
  function makeLayout(portrait = false) {
    const base = portrait
      ? { portrait: true, a: 9.7, b: 9.4, tanHalfW: 0.292, lookElev: 0.262, lookAz: 0.0, starElev: 0.452, eclR: 0.088, eclDX: -0.052, eclDY: 0.071 }
      : { portrait: false, a: 20, b: 6.4, tanHalfW: 0.588, lookElev: 0.158, lookAz: 0.0, starElev: 0.292, eclR: 0.083, eclDX: -0.0664, eclDY: 0.0498 };
    const L = {
      ...base, D0: 1000, C0: [0, 90, 0], xc: 31, x0: 2, x1: 60, rise: 8,
      G1: 24, WS: 240, VS: 42, waveGain: 72, kappa: 0.62,
      sigmaMin: -0.25, sigmaMax: 1.5, tMin: 8, tMax: 244, detuneSigma: 0.78
    };
    L.lampPos = (g, sigma = 0.5) => { const d = L.G1 * g; return [(sigma - 0.5) * L.WS, L.C0[1] + L.starElev * d, -d]; };
    L.stepRef = (x, psi) => [(x - L.xc) * L.a, L.C0[1] + L.rise + psi * L.b, -L.D0];
    L.homothety = (p, s) => [L.C0[0] + (p[0] - L.C0[0]) * s, L.C0[1] + (p[1] - L.C0[1]) * s, L.C0[2] + (p[2] - L.C0[2]) * s];
    L.depthOf = x => DEPTH[x] || 1;
    return L;
  }

  /* Landau: −Σ cos(γ ln x) piles up exactly on prime powers. Hann-tapered partial sums for the aurora. */
  function primeSpectrum(xs, gammas, K, cosTable = null) {
    const out = new Float32Array(xs.length), n = Math.min(K, gammas.length);
    for (let i = 0; i < n; i++) {
      const w = 0.5 + 0.5 * Math.cos((Math.PI * i) / Math.max(1, n));
      for (let j = 0; j < xs.length; j++) out[j] -= w * (cosTable ? cosTable[i * xs.length + j] : Math.cos(gammas[i] * Math.log(xs[j])));
    }
    return out;
  }

  // ───────────────────────────── 2. Geometry kit ─────────────────────────────
  const M = { STONE: 0, ROCK: 1, BRONZE: 2, BRASS: 3, WALNUT: 4, LIGHT: 5, LEAF: 6, RED: 7, PAVE: 8, SUN: 9, CRYSTAL: 10, DARK: 11 };

  /* Merged-mesh writer. Every logical part shares one centre so the shader can move masonry as rigid pieces. */
  function makeBuilder() {
    let cap = 8192, icap = 16384, n = 0, ni = 0;
    let P = new Float32Array(cap * 3), C = new Float32Array(cap * 3), N = new Int8Array(cap * 4), A = new Uint8Array(cap * 4), X = new Uint32Array(icap);
    let T = { x: 0, y: 0, z: 0, c: 1, s: 0, k: 1 }, mat = 0, rnd = 0, start = 0;
    const grow = () => {
      cap *= 2;
      const p = new Float32Array(cap * 3), c = new Float32Array(cap * 3), q = new Int8Array(cap * 4), a = new Uint8Array(cap * 4);
      p.set(P); c.set(C); q.set(N); a.set(A); P = p; C = c; N = q; A = a;
    };
    const b = {
      get count() { return n; },
      vert(x, y, z, nx, ny, nz, ao = 1) {
        if (n >= cap) grow();
        const i3 = n * 3, i4 = n * 4, k = T.k;
        P[i3] = T.x + (x * T.c + z * T.s) * k; P[i3 + 1] = T.y + y * k; P[i3 + 2] = T.z + (z * T.c - x * T.s) * k;
        N[i4] = clamp(nx * T.c + nz * T.s, -1, 1) * 127; N[i4 + 1] = clamp(ny, -1, 1) * 127; N[i4 + 2] = clamp(nz * T.c - nx * T.s, -1, 1) * 127;
        A[i4] = mat; A[i4 + 1] = rnd * 255; A[i4 + 2] = clamp(ao, 0, 1) * 255; A[i4 + 3] = 0;
        return n++;
      },
      tri(i, j, k) { if (ni + 3 > icap) { icap *= 2; const x = new Uint32Array(icap); x.set(X); X = x; } X[ni++] = i; X[ni++] = j; X[ni++] = k; },
      at(x, y, z, yaw, k, fn) {
        const o = T, c = Math.cos(yaw), s = Math.sin(yaw);
        T = { x: o.x + (x * o.c + z * o.s) * o.k, y: o.y + y * o.k, z: o.z + (z * o.c - x * o.s) * o.k, c: o.c * c - o.s * s, s: o.s * c + o.c * s, k: o.k * k };
        fn(); T = o;
      },
      map(x, y, z) { return [T.x + (x * T.c + z * T.s) * T.k, T.y + y * T.k, T.z + (z * T.c - x * T.s) * T.k]; },
      get yaw() { return Math.atan2(T.s, T.c); },
      get scale() { return T.k; },
      part(m, r, fn) {
        mat = m; rnd = r; start = n; fn();
        let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
        for (let i = start; i < n; i++) {
          const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
        }
        for (let i = start; i < n; i++) { C[i * 3] = (x0 + x1) / 2; C[i * 3 + 1] = y0; C[i * 3 + 2] = (z0 + z1) / 2; }
      },
      quad(p0, p1, p2, p3, nx, ny, nz, a0 = 1, a1 = a0) {
        const i = b.vert(...p0, nx, ny, nz, a0); b.vert(...p1, nx, ny, nz, a0); b.vert(...p2, nx, ny, nz, a1); b.vert(...p3, nx, ny, nz, a1);
        b.tri(i, i + 1, i + 2); b.tri(i, i + 2, i + 3);
      },
      box(x0, y0, z0, x1, y1, z1, lo = 0.62, hi = 1, bottom = false) {
        b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, lo, hi);
        b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, lo, hi);
        b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, lo, hi);
        b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, lo, hi);
        b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, hi, hi);
        if (bottom) b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, lo, lo);
      },
      /* profile = [[r, y, ao?], …] bottom → top, revolved about local y */
      lathe(cx, cy, cz, prof, seg = 16, a0 = 0, a1 = TAU) {
        for (let i = 0; i < prof.length - 1; i++) {
          const [r0, y0, o0 = 1] = prof[i], [r1, y1, o1 = 1] = prof[i + 1];
          const dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l;
          let base = -1;
          for (let j = 0; j <= seg; j++) {
            const a = a0 + ((a1 - a0) * j) / seg, c = Math.cos(a), s = Math.sin(a);
            const v = b.vert(cx + c * r0, cy + y0, cz + s * r0, c * nr, ny, s * nr, o0);
            b.vert(cx + c * r1, cy + y1, cz + s * r1, c * nr, ny, s * nr, o1);
            if (j > 0) { b.tri(base, base + 1, v); b.tri(v, base + 1, v + 1); }
            base = v;
          }
        }
      },
      /* wall panel with a round-headed opening; origin bottom-centre, front face z=0, body to z=−d */
      arch(w, h, d, ow, oh, seg = 8, twoSided = true, lo = 0.6) {
        const r = ow / 2, sp = Math.max(0, oh - r), hw = w / 2, pts = [];
        for (let i = 0; i <= seg; i++) { const a = Math.PI - (Math.PI * i) / seg; pts.push([Math.cos(a) * r, sp + Math.sin(a) * r]); }
        for (const [z, nz] of twoSided ? [[0, 1], [-d, -1]] : [[0, 1]]) {
          const q = (x0, y0, x1, y1, x2, y2, x3, y3) => nz > 0
            ? b.quad([x0, y0, z], [x1, y1, z], [x2, y2, z], [x3, y3, z], 0, 0, 1, y0 < 0.01 ? lo : 0.9, 1)
            : b.quad([x1, y1, z], [x0, y0, z], [x3, y3, z], [x2, y2, z], 0, 0, -1, y0 < 0.01 ? lo : 0.9, 1);
          q(-hw, 0, -r, 0, -r, sp, -hw, sp); q(r, 0, hw, 0, hw, sp, r, sp);
          q(-hw, sp, -r, sp, -r, h, -hw, h); q(r, sp, hw, sp, hw, h, r, h);
          for (let i = 0; i < seg; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; q(x0, y0, x1, y1, x1, h, x0, h); }
        }
        b.quad([-r, 0, 0], [-r, 0, -d], [-r, sp, -d], [-r, sp, 0], 1, 0, 0, 0.45, 0.7);
        b.quad([r, 0, -d], [r, 0, 0], [r, sp, 0], [r, sp, -d], -1, 0, 0, 0.45, 0.7);
        for (let i = 0; i < seg; i++) {
          const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], mx = -(x0 + x1) / 2, my = -((y0 + y1) / 2 - sp), l = Math.hypot(mx, my) || 1;
          b.quad([x0, y0, 0], [x0, y0, -d], [x1, y1, -d], [x1, y1, 0], mx / l, my / l, 0, 0.55, 0.55);
        }
      },
      gable(w, h, z0, z1, over = 0) {
        const hw = w / 2 + over, l = Math.hypot(h, hw), nx = h / l, ny = hw / l;
        b.quad([-hw, 0, z0], [-hw, 0, z1], [0, h, z1], [0, h, z0], -nx, ny, 0, 0.9, 1);
        b.quad([hw, 0, z1], [hw, 0, z0], [0, h, z0], [0, h, z1], nx, ny, 0, 0.9, 1);
        for (const [z, nz] of [[z1, 1], [z0, -1]]) {
          const i = b.vert(-hw, 0, z, 0, 0, nz, 0.8), j = b.vert(hw, 0, z, 0, 0, nz, 0.8), k = b.vert(0, h, z, 0, 0, nz, 0.9);
          if (nz > 0) b.tri(i, j, k); else b.tri(j, i, k);
        }
      },
      torus(cx, cy, cz, R, r, sr = 48, st = 6, axis = 'z') {
        const base = n;
        for (let i = 0; i <= sr; i++) for (let j = 0; j <= st; j++) {
          const u = (i / sr) * TAU, v = (j / st) * TAU, cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v);
          const p = [(R + r * cv) * cu, (R + r * cv) * su, r * sv], q = [cv * cu, cv * su, sv];
          const m = axis === 'z' ? [0, 1, 2] : axis === 'x' ? [2, 1, 0] : [0, 2, 1];
          b.vert(cx + p[m[0]], cy + p[m[1]], cz + p[m[2]], q[m[0]], q[m[1]], q[m[2]], 1);
        }
        for (let i = 0; i < sr; i++) for (let j = 0; j < st; j++) {
          const a = base + i * (st + 1) + j, c = a + st + 1;
          b.tri(a, c, a + 1); b.tri(c, c + 1, a + 1);
        }
      },
      warp(fn) { for (let i = 0; i < n; i++) { fn(P, i * 3); fn(C, i * 3); } },
      finish(THREE) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(P.slice(0, n * 3), 3));
        g.setAttribute('aC', new THREE.BufferAttribute(C.slice(0, n * 3), 3));
        g.setAttribute('aN', new THREE.BufferAttribute(N.slice(0, n * 4), 4, true));
        g.setAttribute('aM', new THREE.BufferAttribute(A.slice(0, n * 4), 4, true));
        g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(X.subarray(0, ni)) : X.slice(0, ni), 1));
        g.computeBoundingSphere();
        return g;
      }
    };
    return b;
  }

  /* Reusable instanced parts, unit height unless noted. */
  function makeTemplates(THREE) {
    const make = fn => { const b = makeBuilder(); fn(b); return b.finish(THREE); };
    const column = seg => make(b => b.part(M.STONE, 0.5, () => b.lathe(0, 0, 0, [[1.42, 0, 0.5], [1.42, 0.03, 0.6], [1.16, 0.045, 0.6], [1.02, 0.07, 0.7], [1, 0.12, 0.85], [0.97, 0.5], [0.84, 0.9], [0.9, 0.915], [1.3, 0.955, 0.8], [1.42, 0.96], [1.42, 1], [0, 1.002]], seg)));
    const cypress = seg => make(b => {
      b.part(M.LEAF, 0.4, () => b.lathe(0, 0, 0, [[0.03, 0, 0.3], [0.13, 0.08, 0.4], [0.19, 0.24, 0.6], [0.185, 0.45, 0.8], [0.13, 0.7, 0.95], [0.055, 0.9], [0, 1]], seg));
    });
    const tree = seg => make(b => {
      b.part(M.WALNUT, 0.5, () => b.lathe(0, 0, 0, [[0.05, 0, 0.4], [0.032, 0.25, 0.5], [0.028, 0.5, 0.5]], 5));
      const blob = (x, y, z, r) => b.part(M.LEAF, r, () => b.lathe(x, y, z, [[0, -r * 0.62, 0.35], [r * 0.72, -r * 0.42, 0.5], [r, 0.02, 0.8], [r * 0.74, r * 0.52], [0, r * 0.76]], seg));
      blob(0, 0.68, 0, 0.36); blob(0.2, 0.52, 0.1, 0.25); blob(-0.18, 0.55, -0.12, 0.27); blob(0.02, 0.5, 0.22, 0.22);
    });
    const house = make(b => {
      b.part(M.STONE, 0.4, () => b.box(-0.5, -0.6, -0.4, 0.5, 0.72, 0.4));
      b.part(M.BRONZE, 0.5, () => b.at(0, 0.72, 0, 0, 1, () => b.gable(1, 0.34, -0.44, 0.44, 0.06)));
      b.part(M.LIGHT, 0.6, () => { for (const x of [-0.27, 0.07]) { b.quad([x, 0.26, 0.405], [x + 0.17, 0.26, 0.405], [x + 0.17, 0.54, 0.405], [x, 0.54, 0.405], 0, 0, 1); b.quad([x + 0.17, 0.26, -0.405], [x, 0.26, -0.405], [x, 0.54, -0.405], [x + 0.17, 0.54, -0.405], 0, 0, -1); } });
      b.part(M.WALNUT, 0.5, () => b.quad([0.3, 0, 0.405], [0.43, 0, 0.405], [0.43, 0.34, 0.405], [0.3, 0.34, 0.405], 0, 0, 1));
    });
    const lantern = make(b => {
      b.part(M.BRASS, 0.5, () => { b.lathe(0, 0, 0, [[0.13, 0, 0.6], [0.13, 0.05], [0.045, 0.1], [0.035, 0.72], [0.1, 0.78], [0.1, 0.8]], 7); b.lathe(0, 0, 0, [[0.13, 0.97], [0, 1.08]], 6); });
      b.part(M.LIGHT, 1, () => b.lathe(0, 0.88, 0, [[0.02, -0.09], [0.1, -0.05], [0.1, 0.05], [0.02, 0.09]], 6));
    });
    const figure = make(b => b.part(M.DARK, 0.5, () => { b.lathe(0, 0, 0, [[0.2, 0, 0.5], [0.13, 0.4], [0.17, 0.72], [0.06, 0.82]], 7); b.lathe(0, 0.9, 0, [[0.02, -0.1], [0.085, -0.03], [0.08, 0.05], [0, 0.1]], 6); }));
    const ring = make(b => {
      b.part(M.BRASS, 0.5, () => { b.torus(0, 0, 0, 1, 0.018, 72, 5); b.torus(0, 0, 0, 0.86, 0.01, 60, 4); });
      b.part(M.BRASS, 0.8, () => { for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, l = i % 4 ? 0.035 : 0.09; b.at(Math.cos(a) * 0.93, Math.sin(a) * 0.93, 0, 0, 1, () => b.box(-0.006 - Math.abs(Math.cos(a)) * l * 0.5, -0.006 - Math.abs(Math.sin(a)) * l * 0.5, -0.006, 0.006 + Math.abs(Math.cos(a)) * l * 0.5, 0.006 + Math.abs(Math.sin(a)) * l * 0.5, 0.006, 1, 1, true)); } });
    });
    return { column: [column(14), column(6)], cypress: [cypress(9), cypress(5)], tree: [tree(8), tree(5)], house: [house, house], lantern: [lantern, lantern], figure: [figure, figure], ring: [ring, ring] };
  }

  // Tileable value noise used by geometry and textures.
  function makeNoise2(size, cell, seed) {
    const r = rng(seed), n = Math.round(size / cell), g = new Float32Array(n * n);
    for (let i = 0; i < g.length; i++) g[i] = r();
    return (x, y) => {
      const u = x / cell, v = y / cell, i = Math.floor(u), j = Math.floor(v), f = u - i, h = v - j, s = f * f * (3 - 2 * f), t = h * h * (3 - 2 * h);
      const q = (a, b) => g[(((b % n) + n) % n) * n + (((a % n) + n) % n)];
      return mix(mix(q(i, j), q(i + 1, j), s), mix(q(i, j + 1), q(i + 1, j + 1), s), t);
    };
  }

  /* One island city, authored in a box [X0,X1]×(−∞,T]×[−L,0] on the reference plane and then warped into the
   * sight cone of C0, so nothing built here can ever cross the staircase silhouette. */
  function buildIsle(k, isle, L, cloudY) {
    const { x: xv, x1: xe, power, s } = isle, R = rng(9176 + k * 7919), B = makeBuilder();
    const inst = { column: [], cypress: [], tree: [], house: [], lantern: [], figure: [], ring: [] }, decals = [], falls = [];
    const X0 = (xv - L.xc) * L.a, X1 = (xe - L.xc) * L.a, W = X1 - X0, cx = (X0 + X1) / 2;
    const T = L.C0[1] + L.rise + isle.psi * L.b, Yp = T - 2.4 * L.b;
    const toRef = y => L.C0[1] + (y - L.C0[1]) / s;
    const Ycl = toRef(cloudY), Yb = toRef(-30);
    const m = clamp(Math.pow(s, -0.62), 0.32, 1.35) * (L.portrait ? 0.72 : 1);
    const H = Math.max(6, Math.min(clamp(0.5 * (Yp - Ycl), 16, 104), Yp - Ycl - 2)), Yd = Yp - H;
    const Lc = clamp(W * 0.3, 9, 22), Ld = Lc + clamp(W * 1.05, 54, 124), ins = Math.min(2.2 * m, W * 0.07);
    const isPrime = power === 1, gate = Boolean(isle.gate), gw = gate ? 38 : 0, gh = gate ? Math.min(58, H - 6) : 0;
    const add = (type, x, y, z, sx, sy, sz, yaw = 0) => { const p = B.map(x, y, z), q = B.scale; inst[type].push([p[0], p[1], p[2], yaw + B.yaw, sx * q, sy * q, sz * q, R()]); };

    // ── wall of arches: origin bottom-left, faces +z
    const arcade = (w, h, d, bay, rows, { lit = 0.35, skip = null, open = 0.62 } = {}) => {
      const nb = Math.max(1, Math.round(w / bay)), bw = w / nb, rh = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let i = 0; i < nb; i++) {
          const x = (i + 0.5) * bw, y = r * rh;
          if (skip && skip(x, y + rh * 0.5)) continue;
          const oh = rh * 0.76, ow = Math.min(bw * open, oh * 1.2);
          B.at(x, y, 0, 0, 1, () => {
            B.part(M.STONE, R(), () => B.arch(bw, rh - 0.5 * m, d, ow, oh, 7, false));
            B.part(R() < lit ? M.LIGHT : M.DARK, 0.2 + R() * 0.8, () => {
              const q = ow * 0.31, y0 = oh * 0.2, y1 = oh * 0.74;
              B.quad([-q, y0, -d + 0.06 * m], [q, y0, -d + 0.06 * m], [q, y1, -d + 0.06 * m], [-q, y1, -d + 0.06 * m], 0, 0, 1);
            });
          });
        }
        B.part(M.STONE, R(), () => B.box(0, (r + 1) * rh - 0.5 * m, -d, w, (r + 1) * rh, 0.7 * m, 0.8, 1, true));
        for (let i = 0; i <= nb; i++) {
          const x = clamp(i * bw, 0.6 * m, w - 0.6 * m), y = r * rh;
          if (skip && skip(x, y + rh * 0.5)) continue;
          B.part(M.STONE, R(), () => B.box(x - 0.5 * m, y, -d, x + 0.5 * m, y + rh - 0.5 * m, 0.45 * m));
        }
      }
    };

    // ── A. gallery (the visible riser): front plate keeps full width, crown blocks are laid on top of it elsewhere
    const relief = 3.0 * m, plate = 4.6 * m;
    const block = (x0, y0, z0, x1, y1, z1, mt = M.STONE) => B.part(mt, R(), () => B.box(x0, y0, z0, x1, y1, z1, 0.75, 1, true));
    const splitWall = (y0, y1, z0, z1, i) => {
      const nx = Math.max(1, Math.round((W - 2 * i) / (16 * m))), ny = Math.max(1, Math.round((y1 - y0) / (16 * m)));
      for (let a = 0; a < nx; a++) for (let c = 0; c < ny; c++) {
        let x0 = X0 + i + ((W - 2 * i) * a) / nx, x1 = X0 + i + ((W - 2 * i) * (a + 1)) / nx;
        const ya = y0 + ((y1 - y0) * c) / ny, yb = y0 + ((y1 - y0) * (c + 1)) / ny;
        if (gate && yb > Yd + 0.01 && ya < Yd + gh) {
          if (x0 >= cx - gw / 2 && x1 <= cx + gw / 2) { if (yb <= Yd + gh) continue; }
          else if (x1 > cx - gw / 2 && x0 < cx - gw / 2) x1 = cx - gw / 2;
          else if (x0 < cx + gw / 2 && x1 > cx + gw / 2) x0 = cx + gw / 2;
          if (x0 >= cx - gw / 2 && x1 <= cx + gw / 2) { block(x0, Math.max(ya, Yd + gh), z0, x1, yb, z1); continue; }
        }
        block(x0, ya, z0, x1, yb, z1);
      }
    };
    splitWall(Yd, Yp, -plate, -relief, 0);
    splitWall(Yd, Yp, -Lc + relief, -plate, relief + 0.2);
    /* Giant order: tall recessed bays between full-height columns, a small attic arcade above for scale. */
    const gallery = (w, h, d, { lit = 0.2, hole = null, bay = 15, ruin = 0 } = {}) => {
      if (h < 13 * m || w < 9 * m) { arcade(w, h, d, 6.5 * m, Math.max(1, Math.round(h / (11 * m))), { lit }); return; }
      const at = clamp(h * 0.17, 4.5 * m, 9 * m), hm = h - at - 1.6 * m, n = Math.max(1, Math.round(w / (bay * m))), bw = w / n, cr = Math.min(1.25 * m, bw * 0.09);
      const band = (y, hh, out) => { for (const [a, b] of hole && y < hole[2] ? [[0, hole[0]], [hole[1], w]] : [[0, w]]) if (b - a > 0.5) for (let i = 0, q = Math.max(1, Math.round((b - a) / (18 * m))); i < q; i++) B.part(M.STONE, R(), () => B.box(mix(a, b, i / q), y, -d, mix(a, b, (i + 1) / q), y + hh, out, 0.75, 1, true)); };
      band(0, 1.5 * m, 0.9 * m); band(hm, 0.9 * m, 0.8 * m); band(hm + 0.9 * m, 0.7 * m, 1.5 * m); band(h - 0.9 * m, 0.9 * m, 1.2 * m);
      B.at(0, hm + 1.6 * m, 0, 0, 1, () => arcade(w, at - 0.9 * m, d * 0.7, 4.6 * m, 1, { lit: lit * 0.9, skip: hole && hm < hole[2] ? x => x > hole[0] - m && x < hole[1] + m : null }));
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * bw; if (hole && x + bw * 0.42 > hole[0] && x - bw * 0.42 < hole[1]) continue;
        const gone = R() < ruin, ow = bw * 0.6, oh = hm * 0.9;
        B.at(x, 1.5 * m, 0, 0, 1, () => {
          B.part(M.STONE, R(), () => B.arch(bw, hm - 1.5 * m, d, ow, oh - 1.5 * m, 12, false));
          if (gone) { B.part(M.ROCK, R(), () => B.box(-ow / 2, 0, -d, ow / 2, oh * (0.3 + 0.5 * R()), -d * 0.25)); return; }
          B.part(M.DARK, 0.3, () => B.quad([-ow / 2, 0, -d + 0.1], [ow / 2, 0, -d + 0.1], [ow / 2, oh, -d + 0.1], [-ow / 2, oh, -d + 0.1], 0, 0, 1, 0.3, 0.7));
          for (const y of [0.36, 0.64]) if (hm > 24 * m) B.part(M.STONE, R(), () => B.box(-ow / 2, oh * y, -d, ow / 2, oh * y + 0.7 * m, -d * 0.45, 0.7, 1, true));
          for (const q of [-0.18, 0.18]) B.part(M.BRONZE, R(), () => B.box(q * bw - 0.22 * m, 0, -d, q * bw + 0.22 * m, oh * 0.94 - Math.abs(q) * bw * 0.4, -d * 0.5));
          if (R() < 0.75) B.part(M.LIGHT, 0.35 + 0.65 * R(), () => B.quad([-0.8 * m, 0.1, -d + 0.2], [0.8 * m, 0.1, -d + 0.2], [0.8 * m, 3.1 * m, -d + 0.2], [-0.8 * m, 3.1 * m, -d + 0.2], 0, 0, 1));
          for (const y of [0.42, 0.7]) if (hm > 24 * m && R() < lit) B.part(M.LIGHT, 0.2 + 0.7 * R(), () => B.quad([-0.62 * m, oh * y, -d + 0.2], [0.62 * m, oh * y, -d + 0.2], [0.62 * m, oh * y + 2.7 * m, -d + 0.2], [-0.62 * m, oh * y + 2.7 * m, -d + 0.2], 0, 0, 1));
        });
      }
      for (let i = 0; i <= n; i++) { const x = clamp(i * bw, cr * 1.5, w - cr * 1.5); if (hole && x > hole[0] - 2 * m && x < hole[1] + 2 * m) continue; const cut_ = R() < ruin ? 0.3 + 0.5 * R() : 1; add('column', x, 1.5 * m, 0.55 * m, cr, (hm - 1.5 * m) * cut_, cr); }
    };
    const ruin = isPrime ? 0 : 0.45, holeF = gate ? [cx - gw / 2 - 2.5 * m - X0, cx + gw / 2 + 2.5 * m - X0, gh + 5 * m] : null, holeB = gate ? [X1 - relief - cx - gw / 2 - 2.5 * m, X1 - relief - cx + gw / 2 + 2.5 * m, gh + 5 * m] : null;
    B.at(X0, Yd, 0, 0, 1, () => gallery(W, H, relief, { lit: 0.16, hole: holeF, ruin }));
    B.at(X1 - relief, Yd, -Lc, Math.PI, 1, () => gallery(W - 2 * relief, H, relief, { lit: 0.5, hole: holeB, bay: 12, ruin: ruin * 0.6 }));
    for (const side of [-1, 1]) B.at(side < 0 ? X0 + 0.05 : X1 - 0.05, Yd, side < 0 ? -Lc + relief : -plate, side * Math.PI / 2, 1, () => gallery(Lc - plate - relief, H, relief, { lit: 0.45, bay: 10, ruin }));
    if (gate) {
      B.at(cx, Yd, 0.6 * m, 0, 1, () => {
        B.part(M.STONE, 0.3, () => B.arch(gw + 9 * m, gh + 5 * m, Lc + 1.2 * m, gw * 0.84, gh, 28));
        for (const q of [0.4, -Lc - 0.8 * m]) B.at(0, 0, q, 0, 1, () => B.part(M.BRASS, 0.7, () => {
          const r = gw * 0.42, sp = gh - r; let base = -1;
          for (let i = 0; i <= 40; i++) {
            const a = Math.PI - (Math.PI * i) / 40, c = Math.cos(a), t = Math.sin(a), v = B.vert(c * r, sp + t * r, 0.3, 0, 0, 1); B.vert(c * (r + 1.5 * m), sp + t * (r + 1.5 * m), 0.3, 0, 0, 1);
            if (i) { B.tri(base, v, base + 1); B.tri(v, v + 1, base + 1); } base = v;
          }
        }));
        for (const sd of [-1, 1]) for (const z of [2.4 * m, -Lc - 3 * m]) { add('column', sd * (gw * 0.5 + 1.8 * m), 0, z, 1.5 * m, gh - gw * 0.36, 1.5 * m); add('lantern', sd * (gw * 0.5 + 5 * m), 0, z + 1.5 * m, 5 * m, 5 * m, 5 * m); }
      });
      // sill bridging the opening so the road is continuous
      B.part(M.PAVE, 0.5, () => B.box(cx - gw / 2 - 2 * m, Yd - 1.2 * m, -Lc - 1, cx + gw / 2 + 2 * m, Yd + 0.05, 5 * m, 0.8, 1, true));
    }

    // ── B. substructure: a weathered cliff that keeps the full sight-cone width in front, thinning to a keel behind
    const nq = 34, ny = 30, keel = [], nA = makeNoise2(64, 4, 31 + k), nB = makeNoise2(64, 2, 77 + k), nC = makeNoise2(64, 8, 131 + k), nW = makeNoise2(64, 16, 211 + k);
    const base = H > 26 * m ? 11 * m : 5 * m, Yr = Yd - base, kz = -Math.max(plate, Math.min(Lc * 0.75, 14 * m)), Ltot = Lc * 0.96;
    splitWall(Yr, Yd, -plate - m, -relief * 0.8, 0); splitWall(Yr, Yd, -Lc + 0.3, -plate, relief * 0.6);
    B.at(X0, Yr, 0, 0, 1, () => arcade(W, base, relief * 0.8, 7 * m, 1, { lit: 0.22, open: 0.66 }));
    const cliff = (x, y) => { const p = (x - X0) / (2.6 * m) + 7, q = (Yd - y) / (2.6 * m) + 5, edge = Math.min(1, Math.min(x - X0, X1 - x) / (3 * m)), dn = clamp((Yr - y) / (16 * m), 0, 1);
      const rid = Math.pow(Math.abs(nW(p * 1.15 + 3, q * 0.16) - 0.5) * 2, 0.7), col = Math.abs(nC(p * 1.5, q * 0.22 + 9) - 0.5) * 2, ter = nA(p * 0.22, q * 0.8), led = Math.pow(Math.abs(((q * 0.16 + ter * 0.9) % 1) - 0.5) * 2, 3);
      return -(1 - 0.75 * dn) * 1.5 * m - edge * m * (6.8 * (1 - rid) * (0.35 + 0.65 * dn) + 3.6 * (1 - col) + 1.5 * nB(p * 1.7, q * 1.3) + 2.2 * led); };
    { const cell = Math.max(1.6 * m, W / 90), gx = Math.max(6, Math.round(W / cell)), gy = Math.min(64, Math.max(6, Math.round((Yr - Yb) / (cell * 1.35)))), sd = 5, tot = gx + 2 * sd;
      const pt = (i, j) => { const v = j / gy, y = Yb + (Yr - Yb) * v; if (i < sd || i > gx + sd) { const L_ = i < sd, t = L_ ? 1 - i / sd : (i - gx - sd) / sd, inn = Math.sin(t * Math.PI * 0.5) * (1.5 + 5 * nA(j * 1.7, i * 2.3 + (L_ ? 0 : 20))) * m * 0.8; const z0 = cliff(L_ ? X0 : X1, y); return [L_ ? X0 + inn : X1 - inn, y, mix(z0, -Ltot, t)]; } const x = X0 + (W * (i - sd)) / gx; return [x, y, cliff(x, y)]; };
      for (let a = 0; a < tot; a += 7) for (let c = 0; c < gy; c += 7) B.part(M.ROCK, R(), () => { const ia = Math.min(tot, a + 7), jc = Math.min(gy, c + 7), st = B.count, w = ia - a + 1; for (let j = c; j <= jc; j++) for (let i = a; i <= ia; i++) { const p = pt(i, j), dpt = clamp(-p[2] / (11 * m), 0, 1); B.vert(p[0], p[1], p[2], 0, 0, 1, 1 - 0.55 * dpt); } for (let j = 0; j < jc - c; j++) for (let i = 0; i < ia - a; i++) { const q = st + j * w + i; B.tri(q, q + 1, q + w); B.tri(q + 1, q + w + 1, q + w); } }); }
    // hanging gardens, dwellings and one long pilgrim stair on the cliff face
    { const Yv = Math.max(Yb, Ycl - 4), span = Yr - Yv, nf = Math.round(clamp(W * span / (150 * m * m), 6, 70));
      for (let i = 0; i < nf; i++) { const u = (2.6 + R() * 2.6) * m, x = mix(X0 + u * 1.2, X1 - u * 1.2, R()), y = Yr - span * Math.pow(R(), 1.3) * 0.9 - u; const z = cliff(x, y); if (y < Yv || x < X0 + u || x > X1 - u) continue; if (R() < 0.42) { inst.house.push([x, y, z - u * 0.05, 0, u, u * (0.9 + R()), u, R()]); if (R() < 0.4 && x + u * 1.8 < X1) inst.house.push([x + u * 0.86, y - u * 0.4, z, 0, u * 0.8, u * 0.9, u * 0.9, R()]); } else for (let q = 0; q < 3; q++) { const h = (3.5 + R() * 5.5) * m, xx = clamp(x + (R() - 0.5) * 9 * m, X0 + h * 0.3, X1 - h * 0.3); inst[R() < 0.62 ? 'cypress' : 'tree'].push([xx, y - 0.5 * m, cliff(xx, y) + 0.8 * m, 0, h, h, h, R()]); } }
      if (W > 24) { let x = mix(X0, X1, 0.3 + 0.4 * R()), y = Yr, dir = R() < 0.5 ? 1 : -1; const ru = 1.5 * m, lo = X0 + W * 0.12, hi = X1 - W * 0.12; for (let i = 0; i < 170 && y > Yv; i++) { const z = Math.max(cliff(x, y), cliff(x + ru * dir, y - 0.6 * m)); B.part(M.STONE, R(), () => { B.box(Math.min(x, x + dir * ru), y - 1.6 * m, z - 3 * m, Math.max(x, x + dir * ru), y, z + 1.3 * m, 0.6, 1, true); if (i % 3 === 0) B.box(x - 0.2 * m, y, z + 0.95 * m, x + 0.2 * m, y + 1.1 * m, z + 1.3 * m); }); if (i % 12 === 6) inst.lantern.push([x, y, z + 0.9 * m, 0, 1.8 * m, 2.4 * m, 1.8 * m, R()]); x += dir * ru; y -= 0.72 * m; if (x > hi || x < lo) dir = x > hi ? -1 : 1; } } }
    const depthAt = v => Lc + (Ld - Lc) * (0.05 + 0.95 * Math.pow(v, 0.62));
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nq; i++) {
      const v = j / ny, y = mix(Yb, Yd - 1.5 * m, v), ph = Math.PI * (1 - i / nq), c = Math.cos(ph), t = Math.sin(ph), top = sstep(0.93, 1, v);
      const no = 0.5 * nA(i * 1.9, j * 1.3) + 0.3 * nB(i * 1.9, j * 1.7) + 0.4 * nC(i * 1.2, j * 0.7), ridge = Math.abs(nB(i * 1.1 + 9, j * 0.35) - 0.5) * 2;
      const inw = 1 - (1 - top) * (0.05 + 0.3 * no + 0.16 * ridge) * (0.55 + 0.45 * (1 - v));
      keel.push([cx + (W / 2 - 0.3) * Math.sign(c) * Math.pow(Math.abs(c), 0.42) * inw, y + (1 - top) * (nB(i * 2.3, j * 2.1) - 0.5) * 6 * m, kz - (Math.max(depthAt(v), -kz + 1) + kz) * Math.pow(t, 0.5) * inw]);
    }
    B.part(M.ROCK, 0.5, () => {
      const b0 = B.count;
      keel.forEach((p, i) => B.vert(p[0], p[1], p[2], 0, 0, -1, 0.45 + 0.55 * nA((i % (nq + 1)) * 2.7, Math.floor(i / (nq + 1)) * 2.2)));
      for (let j = 0; j < ny; j++) for (let i = 0; i < nq; i++) { const a = b0 + j * (nq + 1) + i, c = a + nq + 1; B.tri(a, a + 1, c); B.tri(a + 1, c + 1, c); }
    });
    // cliff dwellings and trees clinging to the keel
    const nh = Math.round(clamp(W * 1.1, 26, 110));
    for (let i = 0; i < nh; i++) {
      const j = Math.floor(ny * (1 - Math.pow(R(), 1.7) * 0.72)) - 1, q = 1 + Math.floor(R() * (nq - 2)), p = keel[clamp(j, 1, ny - 1) * (nq + 1) + q], c2 = keel[clamp(j, 1, ny - 1) * (nq + 1) + q + 1];
      if (p[1] < Ycl) continue;
      const yaw = Math.atan2(-(c2[2] - p[2]), c2[0] - p[0]) + Math.PI, u = (3.2 + R() * 3.4) * m;
      const lim = v => clamp(v, X0 + u * 0.8, X1 - u * 0.8);
      if (R() < 0.62) { inst.house.push([lim(p[0]), p[1], Math.min(p[2], -plate - u), yaw, u, u * (0.8 + R() * 0.9), u, R()]); if (R() < 0.35) inst.house.push([lim(p[0] + (R() - 0.5) * u), p[1] + u * 0.9, Math.min(p[2], -plate - u), yaw, u * 0.8, u, u * 0.8, R()]); }
      else { const h = (5 + R() * 5) * m; inst[R() < 0.6 ? 'cypress' : 'tree'].push([lim(p[0]), p[1] - 0.6 * m, Math.min(p[2], -plate - 2), 0, h, h, h, R()]); }
    }

    // ── C. the sunken city on deck
    const D = -Lc, E = -Ld, dw = W - 2 * ins, deckMid = (D + E) / 2;
    { const nz = Math.max(1, Math.round((D - E) / (26 * m))), nx = Math.max(1, Math.round(dw / (26 * m)));
      for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) B.part(M.PAVE, 0.3 + 0.4 * R(), () => B.box(X0 + ins + (dw * a) / nx, Yd - 4 * m, mix(E, D, c / nz), X0 + ins + (dw * (a + 1)) / nx, Yd, mix(E, D, (c + 1) / nz), 0.7, 1, true)); }
    const rail = (x0, z0, x1, z1) => {
      const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / (9 * m)));
      for (let i = 0; i < n; i++) { const xa = mix(x0, x1, i / n), za = mix(z0, z1, i / n), xb = mix(x0, x1, (i + 1) / n), zb = mix(z0, z1, (i + 1) / n), o = 0.22 * m;
        B.part(M.STONE, R(), () => { B.box(Math.min(xa, xb) - o, Yd, Math.min(za, zb) - o, Math.max(xa, xb) + o, Yd + 1.05 * m, Math.max(za, zb) + o); B.box(xa - 0.45 * m, Yd, za - 0.45 * m, xa + 0.45 * m, Yd + 1.7 * m, za + 0.45 * m); });
        if (i % 2 === 0) add('lantern', xa, Yd + 1.7 * m, za, 1.5 * m, 1.9 * m, 1.5 * m); }
    };
    rail(X0 + ins + 0.5 * m, D, X0 + ins + 0.5 * m, E); rail(X1 - ins - 0.5 * m, D, X1 - ins - 0.5 * m, E);
    if (!gate) rail(X0 + ins, E + 0.5 * m, X1 - ins, E + 0.5 * m);
    else { rail(X0 + ins, E + 0.5 * m, cx - gw * 0.42, E + 0.5 * m); rail(cx + gw * 0.42, E + 0.5 * m, X1 - ins, E + 0.5 * m); }

    const steps = (w, n, rise, run, mt = M.STONE) => { for (let i = 0; i < n; i++) B.part(mt, 0.4 + 0.2 * R(), () => B.box(-w / 2, i * rise, -n * run - run, w / 2, (i + 1) * rise, -i * run, 0.85, 1)); };
    const temple = (w, d, h, { roof = M.BRONZE, broken = 0 } = {}) => {
      const st = 0.09 * h, r = 0.052 * h, ch = h * 0.62, nx = Math.max(2, Math.round(w / (h * 0.24))), nz = Math.max(2, Math.round(d / (h * 0.24)));
      for (let i = 0; i < 4; i++) B.part(M.STONE, R(), () => B.box(-w / 2 - (4 - i) * st * 0.7, (i * st) / 4, -d / 2 - (4 - i) * st * 0.7, w / 2 + (4 - i) * st * 0.7, ((i + 1) * st) / 4, d / 2 + (4 - i) * st * 0.7, 0.8));
      const put = (x, z) => add('column', x, st, z, r, broken && R() < broken ? ch * (0.2 + 0.7 * R()) : ch, r);
      for (let i = 0; i <= nx; i++) { const x = mix(-w / 2 + r * 1.6, w / 2 - r * 1.6, i / nx); put(x, d / 2 - r * 1.6); put(x, -d / 2 + r * 1.6); }
      for (let i = 1; i < nz; i++) { const z = mix(-d / 2 + r * 1.6, d / 2 - r * 1.6, i / nz); put(-w / 2 + r * 1.6, z); put(w / 2 - r * 1.6, z); }
      if (broken) return;
      B.part(M.STONE, 0.45, () => B.box(-w * 0.3, st, -d * 0.36, w * 0.3, st + ch, d * 0.36, 0.5, 0.75));
      B.part(M.LIGHT, 0.9, () => { const q = w * 0.09, y = st + ch * 0.72; B.quad([-q, st, d * 0.362], [q, st, d * 0.362], [q, y, d * 0.362], [-q, y, d * 0.362], 0, 0, 1); B.quad([q, st, -d * 0.362], [-q, st, -d * 0.362], [-q, y, -d * 0.362], [q, y, -d * 0.362], 0, 0, -1); });
      B.part(M.STONE, 0.6, () => B.box(-w / 2, st + ch, -d / 2, w / 2, st + ch + h * 0.1, d / 2, 0.8, 1, true));
      B.part(M.BRASS, 0.5, () => B.box(-w / 2 - 0.02 * h, st + ch + h * 0.1, -d / 2 - 0.02 * h, w / 2 + 0.02 * h, st + ch + h * 0.115, d / 2 + 0.02 * h, 0.8, 1, true));
      B.at(0, st + ch + h * 0.115, 0, 0, 1, () => B.part(roof, 0.5, () => B.gable(w, h * 0.2, -d / 2, d / 2, 0.03 * h)));
    };
    const tholos = (r, h, { dome = M.BRONZE } = {}) => {
      const st = h * 0.08, ch = h * 0.42, nc = 12;
      B.part(M.STONE, R(), () => B.lathe(0, 0, 0, [[r * 1.32, 0, 0.7], [r * 1.32, st / 2], [r * 1.2, st / 2, 0.8], [r * 1.2, st], [0, st]], 28));
      B.part(M.STONE, R(), () => B.lathe(0, st, 0, [[r * 0.66, 0, 0.45], [r * 0.66, ch, 0.7]], 22));
      for (let i = 0; i < nc; i++) { const a = (i / nc) * TAU; add('column', Math.cos(a) * r, st, Math.sin(a) * r, r * 0.078, ch, r * 0.078); }
      B.part(M.LIGHT, 0.8, () => { for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; B.lathe(0, st + ch * 0.18, 0, [[r * 0.67, 0], [r * 0.67, ch * 0.6]], 2, a - 0.16, a + 0.16); } });
      B.part(M.STONE, R(), () => B.lathe(0, st + ch, 0, [[r * 0.6, 0, 0.6], [r * 1.14, 0, 0.6], [r * 1.14, h * 0.07], [r * 0.9, h * 0.07], [r * 0.9, h * 0.13, 0.8]], 28));
      const pr = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI * 0.47; pr.push([r * 0.88 * Math.cos(a), h * 0.13 + r * 0.92 * Math.sin(a)]); }
      B.part(dome, R(), () => B.lathe(0, st + ch, 0, pr, 28));
      B.part(M.BRASS, 0.7, () => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; B.lathe(0, st + ch, 0, pr.map(([q, y]) => [q * 1.012 + 0.02 * r, y + 0.015 * r]), 1, a - 0.03, a + 0.03); } const q = h * 0.13 + r * 0.9; B.lathe(0, st + ch + q, 0, [[r * 0.2, 0], [r * 0.2, r * 0.05], [r * 0.12, r * 0.08], [r * 0.12, r * 0.34], [r * 0.2, r * 0.36], [r * 0.02, r * 0.62], [0, r * 0.95]], 10); });
    };
    const tower = (w, h, cap = 0) => {
      const nl = Math.max(2, Math.round(h / (w * 1.35))), lh = (h * 0.86) / nl; let y = 0, q = w;
      for (let i = 0; i < nl; i++) {
        const t = 0.1 * q, lit = R() < 0.6;
        for (let f = 0; f < 4; f++) B.at(0, y, 0, (f * Math.PI) / 2, 1, () => B.at(0, 0, q / 2, 0, 1, () => B.part(M.STONE, 0.3 + R() * 0.4, () => B.arch(q, lh, t, q * (i === nl - 1 ? 0.56 : 0.3), lh * (i === nl - 1 ? 0.82 : 0.62), 7, i === nl - 1))));
        if (i < nl - 1) { B.part(lit ? M.LIGHT : M.DARK, 0.4 + R() * 0.5, () => B.box(-q / 2 + t, y, -q / 2 + t, q / 2 - t, y + lh, q / 2 - t)); B.part(M.STONE, R(), () => B.box(-q / 2 + t * 0.4, y + lh * 0.72, -q / 2 + t * 0.4, q / 2 - t * 0.4, y + lh, q / 2 - t * 0.4)); }
        B.part(M.STONE, R(), () => B.box(-q * 0.55, y + lh - 0.05 * q, -q * 0.55, q * 0.55, y + lh + 0.03 * q, q * 0.55, 0.8, 1, true));
        y += lh; q *= 0.93;
      }
      if (cap === 0) B.part(M.BRONZE, R(), () => B.lathe(0, y, 0, [[q * 0.72, 0], [q * 0.4, h * 0.05], [q * 0.06, h * 0.125], [0, h * 0.14]], 4, Math.PI / 4, Math.PI / 4 + TAU));
      else if (cap === 1) { const pr = []; for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pr.push([q * 0.52 * Math.cos(a), q * 0.56 * Math.sin(a)]); } B.part(M.BRASS, R(), () => B.lathe(0, y, 0, pr, 16)); }
      else { B.part(M.BRASS, 0.6, () => B.lathe(0, y, 0, [[q * 0.3, 0], [q * 0.08, h * 0.03], [q * 0.06, h * 0.06]], 8)); add('ring', 0, y + h * 0.06 + q * 0.55, 0, q * 0.6, q * 0.6, q * 0.6, R() * 3); }
    };
    /* Flat-sided prism: a p-gon for the prime p, so the plan of the tower *is* the number. */
    const prism = (mt, n, r0, r1, y0, y1, turn = 0) => B.part(mt, R(), () => { for (let i = 0; i < n; i++) { const a = turn + (i / n) * TAU, b = turn + ((i + 1) / n) * TAU, c = (a + b) / 2, A = Math.cos(a), S = Math.sin(a), C = Math.cos(b), T2 = Math.sin(b); B.quad([C * r0, y0, T2 * r0], [A * r0, y0, S * r0], [A * r1, y1, S * r1], [C * r1, y1, T2 * r1], Math.cos(c), 0.05, Math.sin(c), 0.6, 1); B.quad([0, y1, 0], [0, y1, 0], [C * r1, y1, T2 * r1], [A * r1, y1, S * r1], 0, 1, 0); } });
    const nTower = (n, rad, h, tiers) => { let y = 0, q = rad; for (let t = 0; t < tiers; t++) { const lh = (h * 0.84) / tiers; prism(M.STONE, n, q, q * 0.93, y, y + lh * 0.93, t * 0.0); prism(M.STONE, n, q * 1.05, q * 1.05, y + lh * 0.93, y + lh); for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, e = q * Math.cos(Math.PI / n) * 0.985, w = Math.min(q * Math.sin(Math.PI / n) * 0.42, 2.2 * m); B.at(Math.cos(a) * e, y, Math.sin(a) * e, Math.PI / 2 - a, 1, () => B.part(R() < 0.6 ? M.LIGHT : M.DARK, R(), () => B.quad([-w, lh * 0.2, 0.06], [w, lh * 0.2, 0.06], [w, lh * 0.72, 0.02], [-w, lh * 0.72, 0.02], 0, 0, 1))); } y += lh; q *= 0.82; } prism(M.BRONZE, n, q * 1.1, 0.02, y, y + h * 0.16); };
    const monument = (p, w, h) => {
      if (p === 13 || p === 53) { const q = Math.min(h * 0.46, w * 0.46); B.part(M.STONE, 0.5, () => { B.box(-q * 0.62, 0, -q * 0.3, q * 0.62, h * 0.07, q * 0.3); B.torus(0, h * 0.07 + q * 0.97, 0, q * 0.88, q * 0.11, 56, 8); }); B.part(M.BRASS, 0.7, () => { B.torus(0, h * 0.07 + q * 0.97, 0, q * 0.76, q * 0.022, 56, 5); for (let i = 0; i < p; i++) { const a = (i / p) * TAU + Math.PI / 2; B.at(Math.cos(a) * q * 0.88, h * 0.07 + q * 0.97 + Math.sin(a) * q * 0.88, 0, 0, 1, () => B.box(-q * 0.035, -q * 0.035, -q * 0.15, q * 0.035, q * 0.035, q * 0.15)); } }); return true; }
      if (p === 17) { const q = Math.min(w * 0.44, h * 0.6); prism(M.STONE, 17, q * 1.12, q * 1.12, 0, h * 0.06); nTower(17, q, h * 0.94, 3); return true; } // the constructible 17-gon
      if (p === 31 || p === 3) { const n = p === 31 ? 5 : 2; let y = 0; for (let i = 0; i < n; i++) { const c = 2 ** (n - 1 - i), b = Math.min(w, h * 0.9) * (0.96 - (0.72 * i) / n), lh = (h * 0.9) / n, u = b / c; for (let a = 0; a < c; a++) B.part(M.STONE, R(), () => B.box(-b / 2 + a * u + u * 0.05, y, -b / 2, -b / 2 + (a + 1) * u - u * 0.05, y + lh * 0.9, b / 2)); B.part(M.STONE, R(), () => B.box(-b / 2 - 0.4 * m, y + lh * 0.9, -b / 2 - 0.4 * m, b / 2 + 0.4 * m, y + lh, b / 2 + 0.4 * m, 0.8, 1, true)); if (i % 2 === 0) B.part(M.LIGHT, 0.6, () => B.quad([-b * 0.06, y + lh * 0.1, b / 2 + 0.1], [b * 0.06, y + lh * 0.1, b / 2 + 0.1], [b * 0.06, y + lh * 0.6, b / 2 + 0.1], [-b * 0.06, y + lh * 0.6, b / 2 + 0.1], 0, 0, 1)); y += lh; } prism(M.BRASS, 4, w * 0.05, 0.02, y, y + h * 0.1, Math.PI / 4); return true; } // 31 = 1 + 2 + 4 + 8 + 16
      if (p === 23) { const q = Math.min(w * 0.3, h * 0.24); for (let i = 0; i < 23; i++) { const y0 = (h * 0.86 * i) / 23, rr = q * (1.1 - (0.75 * i) / 23), a = i * 0.42; prism(M.STONE, 8, rr, rr, y0, y0 + (h * 0.86) / 23 + 0.02, a); B.at(0, y0, 0, -a, 1, () => B.part(M.STONE, R(), () => B.box(rr * 0.7, 0, -rr * 0.28, rr * 1.32, h * 0.012, rr * 0.28))); } prism(M.BRASS, 8, q * 0.34, 0.02, h * 0.86, h); return true; } // twenty-three turns of one stair
      if (p === 29) { const aw = Math.min(w * 0.86, h * 0.9); B.part(M.STONE, 0.4, () => B.arch(aw, h * 0.86, aw * 0.22, aw * 0.56, h * 0.7, 18)); B.part(M.STONE, 0.6, () => B.box(-aw * 0.54, h * 0.86, -aw * 0.25, aw * 0.54, h * 0.93, aw * 0.03, 0.8, 1, true)); for (const x of [-0.42, 0, 0.42]) B.at(aw * x, h * 0.93, -aw * 0.11, 0, 1, () => prism(M.BRASS, 6, aw * 0.05, 0.02, 0, h * 0.07)); return true; }
      if (p === 41) { for (const sd of [-1, 1]) B.at(sd * w * 0.23, 0, 0, 0, 1, () => tower(w * 0.22, h * (sd < 0 ? 0.98 : 0.86), sd < 0 ? 0 : 1)); B.part(M.STONE, 0.5, () => B.box(-w * 0.16, h * 0.5, -w * 0.05, w * 0.16, h * 0.55, w * 0.05, 0.8, 1, true)); return true; } // twin primes 41 and 43
      if (p === 59) { const q = Math.min(w * 0.36, h * 0.13); nTower(9, q, h * 0.72, 5); B.part(M.STONE, 0.5, () => B.lathe(0, h * 0.62, 0, [[q * 0.5, 0], [q * 0.9, h * 0.03], [q * 0.9, h * 0.045], [0, h * 0.046]], 18)); B.part(M.SUN, 1, () => B.lathe(0, h * 0.73, 0, [[0, -q * 0.4], [q * 0.32, -q * 0.2], [q * 0.36, 0], [q * 0.3, q * 0.24], [0, q * 0.4]], 14)); B.part(M.BRASS, 0.6, () => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; B.lathe(Math.cos(a) * q * 0.62, h * 0.665, Math.sin(a) * q * 0.62, [[0.05 * q, 0], [0.05 * q, h * 0.12]], 5); } B.lathe(0, h * 0.785, 0, [[q * 0.8, 0], [q * 0.5, h * 0.04], [0.02, h * 0.11]], 16); }); return true; }
      if (p === 5 || p === 7 || p === 11 || p === 47) { nTower(p === 47 ? 6 : p, Math.min(w * 0.42, h * (p === 47 ? 0.24 : 0.36)), h * 0.98, p === 47 ? 6 : 3); return true; }
      return false;
    };
    const freeArches = (len, n, h) => { for (let i = 0; i < n; i++) if (R() < 0.86) B.at((i + 0.5 - n / 2) * (len / n), 0, 0, 0, 1, () => { const hh = h * (0.72 + 0.28 * R()); B.part(M.STONE, R(), () => { B.arch(len / n, hh, 2.2 * m, (len / n) * 0.66, h * 0.62, 9); B.quad([-len / n / 2, hh, 0], [len / n / 2, hh, 0], [len / n / 2, hh, -2.2 * m], [-len / n / 2, hh, -2.2 * m], 0, 1, 0); }); }); };
    const grove = (x0, z0, x1, z1, n) => { for (let i = 0; i < n; i++) { const x = mix(x0, x1, R()), z = mix(z0, z1, R()), h = (6 + R() * 7) * m; add(R() < 0.55 ? 'cypress' : 'tree', x, Yd - 0.2, z, h, h, h); } };
    const people = (x, z, n, r) => { for (let i = 0; i < n; i++) add('figure', x + (R() - 0.5) * r, Yd, z + (R() - 0.5) * r, 0.78 * m, 0.72 * m, 0.78 * m, R() * 6); };

    // colossal stair from the plaza up to the tread
    const stairW = Math.min(W * 0.26, 16 * m), ns = Math.min(46, Math.round(H / (1.1 * m)));
    if (W > 26) B.at(gate ? X1 - ins - stairW * 0.6 : X0 + ins + stairW * 0.7, Yd, D - ns * 0.55 * m - 1.2 * m, 0, 1, () => { for (let i = 0; i < ns; i++) B.part(M.STONE, 0.4 + 0.25 * R(), () => B.box(-stairW / 2, i % 6 ? 0 : 0, i * 0.55 * m, stairW / 2, ((i + 1) * H) / ns, (i + 1) * 0.55 * m, 0.45, 1)); });

    const hall = clamp(Math.min(dw * 0.52, H * 0.9), 8, 46), usable = D - E;
    let plaza = [cx, Yd, D - usable * 0.2];
    if (gate) {
      // processional avenue: the film flies straight through, so the axis stays clear
      const lane = gw * 0.42;
      for (let i = 0; i < 9; i++) for (const sd of [-1, 1]) { const z = D - 9 - ((usable - 16) * i) / 8; add('column', cx + sd * (lane + 1.4 * m), Yd, z, 1.15 * m, 24 * m, 1.15 * m); add('lantern', cx + sd * (lane + 1.4 * m), Yd + 22.9 * m, z, 3 * m, 4.6 * m, 3 * m); if (i < 8) add('cypress', cx + sd * (lane + 1.4 * m), Yd, z - usable / 18, 13 * m, 13 * m, 13 * m); }
      for (const sd of [-1, 1]) {
        const w = (dw - 2 * lane) / 2 - 6 * m, x = cx + sd * (lane + 4 * m + w / 2);
        B.at(x, Yd, D - usable * 0.34, 0, 1, () => temple(w * 0.86, w * 1.5, Math.min(H * 0.5, 30)));
        B.at(x + sd * w * 0.12, Yd, D - usable * 0.78, 0, 1, () => (sd < 0 ? tower(Math.min(w * 0.6, 13), H * 0.96, 2) : tholos(w * 0.33, Math.min(H * 0.62, w * 1.9))));
        grove(x - w / 2, D - usable * 0.58, x + w / 2, D - usable * 0.66, 9);
      }
      people(cx, D - 14, 9, lane * 1.4); people(cx, D - usable * 0.7, 8, lane * 1.4);
      plaza = [cx, Yd, D - usable * 0.1];
    } else if (isPrime) {
      if (W > 34) {
        B.part(M.STONE, 0.5, () => B.lathe(cx, Yd, D - usable * 0.17, [[5.2 * m, 0], [5.2 * m, 0.9 * m], [4.5 * m, 0.9 * m], [4.5 * m, 0.5 * m, 0.5]], 30));
        B.part(M.CRYSTAL, 0.5, () => B.lathe(cx, Yd + 0.55 * m, D - usable * 0.17, [[4.5 * m, 0], [0, 0.02]], 30));
        const pick = k % 3, zMain = D - usable * 0.5, tall = Math.min(H * 0.8, hall * 1.15);
        if (isle.x === 43) { /* the observatory stands on its own acropolis behind the square; see world-places.js */ }
        else if (MONUMENT.has(isle.x)) B.at(cx, Yd, zMain, 0, 1, () => monument(isle.x, Math.min(dw * 0.8, usable * 0.7), H * 0.93));
        else if (pick === 0) B.at(cx, Yd, zMain, 0, 1, () => { for (let i = 0; i < 3; i++) B.part(M.STONE, R(), () => B.box(-hall * (0.66 - i * 0.05), i * 1.6 * m, -hall * (0.8 - i * 0.05), hall * (0.66 - i * 0.05), (i + 1) * 1.6 * m, hall * (0.8 - i * 0.05))); B.at(0, 4.8 * m, 0, 0, 1, () => temple(hall, hall * 1.32, Math.min(tall, hall * 0.8))); });
        else if (pick === 1) B.at(cx, Yd, zMain, 0, 1, () => tholos(hall * 0.52, Math.min(tall, hall * 1.2), { dome: M.BRONZE }));
        else B.at(cx, Yd, zMain, 0, 1, () => { let y = 0; for (let i = 0; i < 4; i++) { const w = hall * (1.3 - i * 0.27), hh = tall * 0.17; for (let f = 0; f < 4; f++) B.at(0, y, 0, (f * Math.PI) / 2, 1, () => B.at(-w / 2, 0, w / 2, 0, 1, () => arcade(w, hh, 1 * m, Math.max(5 * m, w / 7), 1, { lit: 0.5 }))); B.part(M.STONE, R(), () => B.box(-w / 2 + m, y, -w / 2 + m, w / 2 - m, y + hh, w / 2 - m)); y += hh; } B.at(0, y, 0, 0, 1, () => tholos(hall * 0.17, tall * 0.32, { dome: M.BRASS })); });
        if (H > 30 && (isle.x === 37 || isle.x === 23)) inst.ring.push([cx, Yd + H * 0.62, D - usable * 0.86, Math.PI / 2 + 0.25, H * 0.27, H * 0.27, H * 0.27, R()]);
        if (isle.x === 37 || isle.x === 23) { const q = H * 0.052, zz = D - usable * 0.86, hp = H * 0.36; B.part(M.STONE, 0.5, () => B.lathe(cx, Yd, zz, [[q * 1.5, 0, 0.5], [q * 1.5, hp * 0.03], [q * 1.25, hp * 0.03, 0.7], [q * 1.25, hp * 0.07], [q * 0.86, hp * 0.10, 0.7], [q * 0.56, hp * 0.80], [q * 0.8, hp * 0.84, 0.8], [q * 0.8, hp * 0.88], [q * 0.45, hp * 0.9]], 8, Math.PI / 8, Math.PI / 8 + TAU)); B.part(M.BRASS, 0.6, () => { for (const y of [0.2, 0.42, 0.64]) B.lathe(cx, Yd + hp * y, zz, [[q * 0.82, 0], [q * 0.86, hp * 0.008], [q * 0.8, hp * 0.018]], 8, Math.PI / 8, Math.PI / 8 + TAU); B.lathe(cx, Yd + hp * 0.9, zz, [[q * 0.4, 0], [q * 0.2, hp * 0.04], [q * 0.24, hp * 0.07], [0, hp * 0.1]], 12); }); }
        const tw = clamp(W * 0.13, 5, 12);
        if (isle.x !== 43) { B.at(X0 + ins + tw, Yd, E + tw * 1.3, 0, 1, () => tower(tw, H * (MONUMENT.has(isle.x) ? 0.42 : 0.86), k % 3)); if (!MONUMENT.has(isle.x)) B.at(X1 - ins - tw, Yd, E + tw * 1.3, 0, 1, () => tower(tw * 0.86, H * (0.55 + 0.3 * R()), (k + 1) % 3)); }
        B.at(X1 - ins - tw, Yd, D - usable * 0.3, 0, 1, () => tower(tw * 0.7, H * 0.44, (k + 2) % 3));
        for (const sd of [-1, 1]) grove(cx + sd * dw * 0.33, D - 5, cx + sd * dw * 0.47, D - usable * 0.75, Math.round(11 + W * 0.12));
        people(cx, D - usable * 0.13, 16, dw * 0.4);
        plaza = [cx, Yd, D - usable * 0.17 + 0.01];
      } else {
        const w = Math.min(dw * 0.5, 15); B.at(cx, Yd, D - usable * 0.62, 0, 1, () => { if (!monument(isle.x, Math.max(w, Math.min(dw * 0.86, usable * 0.6)), H * 0.96)) tower(w, H * 0.97, (k % 2) + 1); }); B.at(cx, Yd, D - usable * 0.26, 0, 1, () => tholos(w * 0.42, Math.min(H * 0.5, w * 1.3)));
        for (const sd of [-1, 1]) grove(cx + sd * dw * 0.34, D - 4, cx + sd * dw * 0.44, E + 4, 9); people(cx, D - 9, 5, dw * 0.5);
      }
    } else {
      const w = Math.min(dw * 0.62, 34);
      B.at(cx, Yd, D - usable * 0.3, 0, 1, () => temple(w * 0.8, w * 1.05, Math.min(H * 0.6, w * 0.62), { broken: 0.72 }));
      B.at(cx, Yd, D - usable * 0.66, k % 2 ? 0.5 : 0, 1, () => freeArches(Math.min(dw * 0.8, 40), Math.max(2, Math.round(dw / (9 * m))), Math.min(H * 0.7, 20 * m)));
      B.at(cx + dw * 0.2, Yd, D - usable * 0.86, 0, 1, () => tholos(Math.min(dw * 0.16, 6), Math.min(H * 0.55, 15)));
      // p^k leaves k standing steles, each a prism on the base p (two sides become a slab)
      { const n = isle.power, p = isle.prime, sp = Math.min(dw * 0.8, usable) / (n + 1); for (let i = 0; i < n; i++) B.at(cx + (i - (n - 1) / 2) * sp, Yd, D - usable * (0.5 + 0.06 * (i % 2)), 0.2 * i, 1, () => { const hh = H * (0.5 + (0.42 * (i + 1)) / n), rr = Math.min(sp * 0.36, H * 0.12); if (p === 2) { B.part(M.STONE, R(), () => B.box(-rr, 0, -rr * 0.36, rr, hh, rr * 0.36)); B.part(M.BRASS, 0.6, () => B.box(-rr * 1.02, hh * 0.86, -rr * 0.38, rr * 1.02, hh * 0.88, rr * 0.38)); } else { prism(M.STONE, p, rr, rr * 0.82, 0, hh); prism(M.BRASS, p, rr * 0.86, rr * 0.86, hh * 0.86, hh * 0.88); } }); }
      for (let i = 0; i < 26; i++) B.at(cx + (R() - 0.5) * dw * 0.8, Yd, mix(D - 4, E + 4, R()), R() * 6, 1, () => { const q = (0.6 + R() * 1.6) * m; B.part(M.STONE, R(), () => B.box(-q, -0.2, -q * 0.6, q, q * 0.9, q * 0.6)); });
      grove(X0 + ins + 3, D - 5, X1 - ins - 3, E + 4, Math.round(16 + W * 0.3));
    }

    // ── D. carved names, cloud-falls
    const side = clamp(Math.min(W * 0.62, H * 0.5), 4, 26), up = [0, 1, 0];
    if (!gate) decals.push({ p: [cx, Yp - side * 0.7, 1.1 * m], u: [1, 0, 0], v: up, n: [0, 0, 1], w: side, idx: k });
    decals.push({ p: [cx, Yp - side * 0.72, -Lc - 1.1 * m], u: [-1, 0, 0], v: up, n: [0, 0, -1], w: side, idx: k });
    const sw = clamp(Math.min(Lc * 0.86, H * 0.4), 3, 17);
    for (const sd of [-1, 1]) decals.push({ p: [sd < 0 ? X0 - 0.35 * m : X1 + 0.35 * m, Yp - sw * 0.75, -Lc * 0.56], u: [0, 0, sd < 0 ? 1 : -1], v: up, n: [sd, 0, 0], w: sw, idx: k, slab: true });
    for (const d of decals) if (d.slab) B.part(M.BRONZE, 0.3, () => { const q = d.w * 0.56, x = d.p[0] - d.n[0] * 0.3 * m; B.box(Math.min(x, x - d.n[0]) , d.p[1] - q, d.p[2] - q, Math.max(x, x - d.n[0]), d.p[1] + q, d.p[2] + q, 0.9, 1, true); });
    if (gate) for (const sd of [-1, 1]) { const pw = (W - gw) / 2 - 7 * m; decals.push({ p: [cx + sd * (gw / 2 + (W - gw) / 4 + 1.2 * m), Yd + gh * 0.50, 1.7 * m], u: [1, 0, 0], v: up, n: [0, 0, 1], w: Math.max(10, pw * 1.35), idx: k }); }
    if (gate) decals.push({ p: [cx, Yd + 0.12, D - 12], u: [1, 0, 0], v: [0, 0, -1], n: [0, 1, 0], w: gw * 0.6, idx: k });
    else decals.push({ p: [cx, Yd + 0.12, D - 3 - Math.min(7, dw * 0.2)], u: [1, 0, 0], v: [0, 0, -1], n: [0, 1, 0], w: Math.min(12, dw * 0.4), idx: k });
    const nf = isPrime ? 3 : 1;
    for (let i = 0; i < nf; i++) { const sd = i % 2 ? 1 : -1, w = (4 + R() * 6) * m; if (i < 2) falls.push({ x: sd < 0 ? X0 + ins : X1 - ins, z: mix(D - 12, E + 12, R()), y0: Yd - 0.6 * m, y1: Ycl - 12, dir: [sd, 0], w }); else falls.push({ x: mix(X0 + 8, X1 - 8, R()), z: E, y0: Yd - 0.6 * m, y1: Ycl - 12, dir: [0, -1], w: w * 1.3 }); }

    // warp into the cone of C0 and express in reference-plane coordinates
    const C0y = L.C0[1], D0 = L.D0;
    const warp = (A, i) => { const f = 1 - A[i + 2] / D0; A[i] *= f; A[i + 1] = C0y + (A[i + 1] - C0y) * f; A[i + 2] -= D0; };
    B.warp(warp);
    for (const list of Object.values(inst)) for (const q of list) warp(q, 0);
    const wp = p => { const q = [...p]; warp(q, 0); return q; };
    const stand = gate ? { p: wp([cx + 1.2 * m, Yd + 2.6 * m, D - 3 * m]), l: wp([cx, Yd + 9 * m, E]) } : { p: wp([cx + dw * 0.27, Yd + 3.0 * m, E + 2.2 * m]), l: wp([cx - dw * 0.16, Yd + Math.min(H * 0.34, usable * 0.3), D - usable * 0.42]) };
    return { Lc, stand, builder: B, inst, wp, decals, falls, plaza: wp(plaza), gate: gate ? { mid: wp([cx, Yd + gh * 0.4, -Lc / 2]), front: wp([cx, Yd + gh * 0.4, 60]), exit: wp([cx, Yd + gh * 0.44, E - 10]), avenue: wp([cx, Yd + gh * 0.3, D - usable * 0.4]) } : null, m, Yd, H, W, T, Ld, center: wp([cx, Yd + H * 0.4, -Ld * 0.5]), cx, X0, X1 };
  }

  const MONUMENT = new Set([5, 11, 13, 17, 23, 29, 41, 47, 53]);
  const CriticalLine = { math: { clamp, zeta, makeZetaRow, smoothBase, waveTerm, approximatePsi, detuneDelta, jumpsFromPsi, makeLayout, primeSpectrum, rng }, kit: { M, makeBuilder, makeTemplates, buildIsle, makeNoise2 } };
  window.CriticalLine = CriticalLine;

  // ───────────────────────────── 3. Shaders ─────────────────────────────
  const f1 = v => { const s = String(Number(v)); return /[.e]/.test(s) ? s : s + '.0'; };
  function makeShaderLib(L) {
    const HEAD = `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
#define PI 3.14159265359
#define C0Y ${f1(L.C0[1])}
#define D0 ${f1(L.D0)}
#define XC ${f1(L.xc)}
#define AX ${f1(L.a)}
#define BY ${f1(L.b)}
#define RISE ${f1(L.rise)}
#define G1 ${f1(L.G1)}
#define WS ${f1(L.WS)}
#define VS ${f1(L.VS)}
#define GAIN ${f1(L.waveGain)}
#define KAPPA ${f1(L.kappa)}
/* uEra: x boundary σ, y how much it opens towards σ=1 with height, z strength, w open/dashed. */
#define ERA_AT(t) (uEra.x-uEra.y*pow(max(log(max(t,3.)/3.),.12),-.66))
`;
    const HASH = `
vec2 hash22(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;
    // Explicit-formula terms, evaluated on the GPU from the embedded ordinates.
    const WAVE = `
uniform float uSig,uDet,uG0;
float term(float x,float g,float s){ float th=g*log(x); return 2.*pow(x,s)*(s*cos(th)+g*sin(th))/(s*s+g*g); }
float detune(float x){ return uDet<=0. ? 0. : -(term(x,uG0,uSig)-term(x,uG0,.5)+uDet*term(x,uG0,1.-uSig)); }
float bridgeY(float x,float g,float d,float first){
  float w=term(x,g,.5); if(first>.5&&uDet>0.) w=term(x,g,uSig)+uDet*term(x,g,1.-uSig);
  return C0Y+d/D0*(KAPPA*BY*(x-2.)+RISE*.4)-GAIN*2.*sqrt(x)/sqrt(.25+g*g)+GAIN*w; }
`;
    const SKY = `
uniform vec3 uSunDir,uKey; uniform float uNight,uTime,uFogD,uAlign,uFlash,uEclA;
vec3 skyBase(vec3 rd){
  float h=max(rd.y,0.),s=max(dot(rd,uSunDir),0.),az=.5+.5*dot(normalize(rd.xz+1e-5),normalize(uSunDir.xz));
  float e1=exp(-h*2.7),e2=exp(-h*9.5);
  vec3 d=mix(vec3(.0035,.0135,.0215),vec3(.030,.075,.082),e1);
  d=mix(d,mix(vec3(.082,.080,.108),vec3(.92,.335,.080),az*az*az),e2*.92);
  d+=vec3(.95,.50,.18)*(.024*pow(s,7.)+.10*pow(s,46.))*uEclA;
  vec3 n=mix(vec3(.0022,.0052,.0145),vec3(.011,.028,.055),e1);
  n=mix(n,mix(vec3(.022,.045,.078),vec3(.085,.135,.185),az*az),e2*.85);
  n+=vec3(.34,.50,.72)*(.055*pow(s,7.)+.12*pow(s,46.))*uEclA;
  return mix(d,n,uNight)*(1.+uFlash*.35);
}
vec3 irr(vec3 n){
  vec3 up=skyBase(normalize(vec3(n.x*.4,1.,n.z*.4))),ho=skyBase(normalize(vec3(n.x+1e-4,.09,n.z)));
  vec3 gr=mix(vec3(.105,.075,.062),vec3(.012,.022,.036),uNight);
  float u=n.y*.5+.5; return mix(gr*.62,up*2.1,u*u)+ho*.33*(1.-abs(n.y)*.75);
}
vec3 fogOf(vec3 rd){ return skyBase(normalize(vec3(rd.x,max(rd.y,0.)*.55+.035,rd.z)))*.80; }
vec3 applyFog(vec3 c,vec3 P,vec3 cam,float ds){
  vec3 v=P-cam; float l=length(v); vec3 rd=v/l; float hf=exp(-max(.5*(P.y+cam.y)-60.,0.)/900.);
  float f=1.-exp(-l*ds*uFogD*mix(.35,1.,hf)); return mix(c,fogOf(rd),f);
}
`;
    const PBR = `
uniform vec4 uLan;
vec3 lan(vec3 P,vec3 N,vec3 alb){ if(uLan.w<=0.) return vec3(0.); vec3 q=uLan.xyz-P; float r2=dot(q,q); return alb*vec3(1.,.56,.22)*uLan.w*(.22+.78*max(dot(N,q)/sqrt(r2+.01),0.))/(1.+r2*.022); }
float ggx(float nh,float a){ float d=nh*nh*(a*a-1.)+1.; return a*a/(PI*d*d); }
vec3 shade(vec3 alb,float ro,float me,vec3 N,vec3 V,float sh,float ao,vec3 emi){
  vec3 H=normalize(V+uSunDir); float nl=max(dot(N,uSunDir),0.),nv=max(dot(N,V),.02),nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),a=max(ro*ro,.012);
  vec3 F0=mix(vec3(.04),alb,me),F=F0+(1.-F0)*pow(1.-vh,5.);
  float k=a*.5+.02,vis=1./(4.*mix(nl,1.,k)*mix(nv,1.,k)+.02);
  vec3 dif=alb*(1.-me)*(nl*uKey*sh*.74+irr(N)*ao);
  vec3 spc=F*min(ggx(nh,a)*vis,22.)*nl*uKey*sh;
  vec3 R=reflect(-V,N); vec3 env=mix(skyBase(R),irr(R)*.8,clamp(ro*1.35,0.,1.));
  vec3 Fe=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);
  return dif+spc+env*Fe*mix(ao,1.,.25)+emi;
}
`;
    const uberVS = (defs, depth) => `${defs}${HEAD}${HASH}${WAVE}
in vec3 position; in vec4 aN,aM;
#ifdef INST
in vec4 iP,iS;
#else
in vec3 aC;
#endif
uniform mat4 modelMatrix,viewMatrix,projectionMatrix,uShVP; uniform float uDissolve,uIsleS,uTime,uSpin;
out vec3 vW,vN,vL; flat out vec4 vM; out float vCr;
void main(){
  vec3 p,n=aN.xyz,c;
#ifdef INST
  vec3 q=position; float yc=cos(iP.w),ys=sin(iP.w);
  if(uSpin!=0.){ float a=uTime*uSpin*(iS.w>.5?1.:-.6)+iS.w*6.; float sc=cos(a),ss=sin(a); q.xy=mat2(sc,ss,-ss,sc)*q.xy; n.xy=mat2(sc,ss,-ss,sc)*n.xy; }
  q*=iS.xyz; n=normalize(n/iS.xyz); vL=q*uIsleS+iS.w*37.;
  c=iP.xyz; p=c+vec3(q.x*yc+q.z*ys,q.y,q.z*yc-q.x*ys); n=vec3(n.x*yc+n.z*ys,n.y,n.z*yc-n.x*ys);
  vM=vec4(aM.x*255.,fract(aM.y+iS.w),aM.z,0.);
#else
  p=position; c=aC; vL=p*uIsleS; vM=vec4(aM.x*255.,aM.y,aM.z,0.);
#endif
  vCr=0.;
  if(uIsleS>0.){
    vec3 hh=h33(floor(c*6.)+.5); float f=-c.z/D0,xv=(c.x/f)/AX+XC;
    if(uDissolve>0.){ float e=clamp(uDissolve*1.7-hh.x*.7,0.,1.); e=e*e*(3.-2.*e); p=mix(p,c,e); p+=vec3(hh.y-.5,.35+hh.z,(hh.x-.5))*70.*e*(1.-e); if(e>.999) p=c; }
    if(uDet>0.){ float d=detune(clamp(xv,2.,60.)),hf=smoothstep(-20.,150.,c.y-C0Y)*.8+.2*step(0.,c.y-C0Y); p.y+=d*BY*hf; p.x+=(hh.y-.5)*1.5*abs(d)*hf; p.z+=(hh.z-.3)*2.2*abs(d)*hf; vCr=abs(d)*hf*uDet; }
  }
  vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*n;
  gl_Position=${depth ? 'uShVP*w' : 'projectionMatrix*viewMatrix*w'};
}`;
    const uberFS = `${HEAD}${HASH}${SKY}${PBR}
in vec3 vW,vN,vL; flat in vec4 vM; in float vCr; out vec4 o;
uniform vec3 cameraPosition; uniform sampler2D tNoise,tShadow; uniform mat4 uShM; uniform vec4 uTile; uniform float uHasSh,uIsleS,uFogS,uLit,uGlow,uBell;
vec4 tri(vec3 p,vec3 n){ vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; return texture(tNoise,p.zy)*w.x+texture(tNoise,p.xz)*w.y+texture(tNoise,p.xy)*w.z; }
float hgt(vec3 p,vec3 n,float d,float rk){ if(rk<.5) return tri(p*.13,n).r*1.5+tri(p*.61,n).b*.24*d;
  float w=tri(p*.017,n).g*9.,st=p.y*.115+w*.55; st=floor(st)+smoothstep(.30,.92,fract(st)); return st*3.4+tri(p*.041,n).r*6.5+tri(p*.19,n).b*1.5*d; }
float shadow(vec3 P,vec3 N){
  if(uHasSh<.5) return 1.;
  vec4 s=uShM*vec4(P+N*.12*uIsleS,1.); vec3 q=s.xyz*.5+.5; if(q.x<.003||q.x>.997||q.y<.003||q.y>.997||q.z>1.) return 1.;
  float a=ign(gl_FragCoord.xy)*6.283,r=0.; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vec2 px=vec2(1.7/${f1(1024)});
  for(int i=0;i<6;i++){ float t=(float(i)+.5)/6.,b=float(i)*2.399; vec2 u=q.xy+R*vec2(cos(b),sin(b))*sqrt(t)*px*1.5; r+=step(q.z-.0016,texture(tShadow,uTile.xy+clamp(u,.002,.998)*uTile.zw).r); }
  return r/6.;
}
void main(){
  int id=int(vM.x+.5); vec3 N=normalize(vN),V=cameraPosition-vW; float dist=length(V); V/=dist;
  if(id==1||id==6) { vec3 g=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(g,V)<0.) g=-g; N=id==1?g:normalize(mix(N,g,.35)); }
  if(!gl_FrontFacing&&id!=1) N=-N;
  float ao=vM.z; ao=mix(.32,1.,ao*ao);
  vec4 n1=tri(vL*.031,N),n2=tri(vL*.23,N),n3=dist<900.?tri(vL*1.35,N):vec4(.5);
  vec3 alb=vec3(.5),emi=vec3(0.); float ro=.85,me=0.,bump=0.,bs=.0,tb=0.;
  float up=N.y,det=1.-smoothstep(200.,900.,dist);
  if(id==0||id==8){
    // ashlar: courses of two heights, bevelled blocks with analytic normals, worn arrises, the odd replaced stone
    bool fl=abs(up)>.6; bool sx=abs(N.x)>abs(N.z); vec2 j=fl?vL.xz:(sx?vL.zy:vL.xy); float ch=id==8?1.5:.86; float cy=j.y/ch*.5,c2=fract(cy); float half2=step(.58,c2),row=floor(cy)*2.+half2; vec2 cell=vec2(ch*2.2*(.86+.4*h11(row+3.)),mix(.58,.42,half2)); if(fl){ cell.y=.5; row=floor(j.y/ch); c2=fract(j.y/ch); half2=0.; }
    vec2 bf=vec2(fract(j.x/cell.x+.5*mod(row,2.)+h11(row+vM.y*91.)*.37),fl?c2:(half2>.5?(c2-.58)/.42:c2/.58)),bi=vec2(floor(j.x/cell.x+.5*mod(row,2.)+h11(row+vM.y*91.)*.37),row);
    vec2 sz=vec2(cell.x,fl?ch:ch*2.*cell.y),ed=min(bf,1.-bf)*sz,pxs=vec2(fwidth(j.x),fwidth(j.y)); float fade=1.-smoothstep(.10,.42,max(pxs.x,pxs.y)); float bt=h21(bi+vM.y*17.),chip=n2.r*.055,jw=.018+chip*.35;
    float ln=max(1.-smoothstep(jw,jw+pxs.x*1.3+.012,ed.x),1.-smoothstep(jw,jw+pxs.y*1.3+.012,ed.y))*fade;
    vec2 bv=vec2(1.-smoothstep(.02,.10+chip,ed.x),1.-smoothstep(.02,.10+chip,ed.y))*vec2(bf.x<.5?-1.:1.,bf.y<.5?-1.:1.)*fade*(1.-smoothstep(60.,260.,dist/max(uIsleS,.3))); vec3 ax=fl?vec3(1.,0.,0.):(sx?vec3(0.,0.,1.):vec3(1.,0.,0.)),ay=fl?vec3(0.,0.,1.):vec3(0.,1.,0.); N=normalize(N+(ax*bv.x+ay*bv.y)*.42);
    alb=mix(vec3(.60,.545,.455),vec3(.735,.69,.60),n1.r)*(.84+.24*mix(.5,bt,fade))*(.86+.26*n2.r); alb=mix(alb,alb*vec3(.80,.86,.90),step(.88,bt)*fade); alb*=1.+.22*max(bv.x*bv.x,bv.y*bv.y)*(1.-ln);
    float st=texture(tNoise,vec2((abs(N.x)>abs(N.z)?vL.z:vL.x)*.07,vL.y*.006+vM.y)).r; alb*=mix(1.,.55+.6*st,(1.-abs(up))*.72);
    alb=mix(alb,vec3(.235,.262,.17),smoothstep(.56,.80,n1.g+up*.12)*smoothstep(.25,.8,up)*.62);
    alb=mix(alb,vec3(.19,.33,.285),smoothstep(.63,.86,n1.b*.8+n2.g*.3)*(1.-abs(up))*.18);
    alb*=1.-.52*ln; ro=.80-.14*n2.b; tb=.20; float ptina=smoothstep(.52,.80,n1.r*.7+n2.g*.4); alb*=mix(1.,.80,ptina*(1.-abs(up))); if(id==8){ alb*=.92; ro-=.18*n1.r; }
  } else if(id==1){
    alb=mix(vec3(.27,.235,.195),vec3(.50,.45,.375),n1.r*n2.r*1.7); float wa=tri(vL*.017,N).g*9.,ly=vL.y*.115+wa*.55,lf=fract(ly),lb=h11(floor(ly)); alb*=(.72+.42*lb)*(1.-.34*smoothstep(.16,.02,lf)*(1.-smoothstep(.02,.4,fwidth(ly))))*(.8+.4*n2.b); alb=mix(alb,vec3(.40,.31,.20),step(.8,lb)*.35);
    alb=mix(alb,vec3(.115,.165,.082),smoothstep(.12,.62,up+n1.g*.55-.3)*.85); tb=1.05; ro=.93;
  } else if(id==2){
    float pt=smoothstep(.38,.62,n2.r*.6+n1.g*.45); alb=mix(vec3(.42,.27,.115),vec3(.105,.315,.265)*(.75+.5*n2.g),pt); me=mix(.85,.18,pt); ro=mix(.36,.62,pt); tb=.3;
  } else if(id==3){ alb=vec3(.80,.575,.265)*(.84+.24*n2.r); me=1.; ro=.25+.17*texture(tNoise,vec2(vL.x*.05,vL.y*3.)).r; bump=n2.r*.2; bs=.05; emi+=alb*uGlow; }
  else if(id==4){ float g=texture(tNoise,vec2(vL.x*.9+vL.z*.7,vL.y*.06)).r; alb=mix(vec3(.040,.026,.018),vec3(.135,.082,.05),g); ro=.42+.2*g; }
  else if(id==5){ float fl=.86+.14*sin(uTime*(1.2+vM.y*2.)+vM.y*40.); alb=vec3(.3,.2,.1); emi=vec3(1.,.56,.215)*mix(1.5,3.1,uNight)*(.42+.75*vM.y)*fl*uLit*(1.+2.6*uBell); }
  else if(id==6){ alb=mix(vec3(.014,.027,.017),vec3(.062,.075,.030),n2.r*.8+vM.y*.25)*(.7+.6*vM.y)*(.55+.9*n1.g); tb=2.2; ro=.92; float bl=pow(max(dot(-V,uSunDir),0.),3.); emi=alb*uKey*bl*.22*ao; }
  else if(id==7){ alb=vec3(.60,.165,.085); ro=.45; emi=vec3(.95,.17,.055)*.9; }
  else if(id==9){ emi=mix(vec3(5.2,3.15,1.30),vec3(5.,3.3,1.7),uNight)*(1.+.12*n2.r); alb=vec3(0.); }
  else if(id==10){ float w=texture(tNoise,vL.xz*.09+uTime*.01).r-.5; N=normalize(N+vec3(w,0.,-w)*.12); alb=vec3(.03,.10,.092); ro=.06; }
  else { alb=vec3(.045,.042,.040); ro=.8; }
  if(bs>0.){ vec3 sx=dFdx(vW),sy=dFdy(vW),r1=cross(sy,N),r2=cross(N,sx); float dt=dot(sx,r1); vec3 gr=sign(dt)*(dFdx(bump)*r1+dFdy(bump)*r2); float amp=bs*min(1.,120./dist+.15)*uIsleS; N=normalize(abs(dt)*N-gr*amp*.6+1e-9*N); }
  if(tb>0.&&dist<1600.){ vec3 T=normalize(abs(N.y)>.7?cross(N,vec3(1.,0.,0.)):cross(vec3(0.,1.,0.),N)),B=cross(N,T); float e=.16+dist*.0015/max(uIsleS,.3),rk=id==1?1.:0.,h0=hgt(vL,N,det,rk); vec2 g=vec2(hgt(vL+T*e,N,det,rk)-h0,hgt(vL+B*e,N,det,rk)-h0)/e; N=normalize(N-(T*g.x+B*g.y)*tb*mix(.55,.24,rk)*(1.-smoothstep(700.,1600.,dist))); }
  float sh=shadow(vW,normalize(vN));
  if(vCr>.02&&(id<2||id==8)){ // angular fractures: borders of a jittered cell pattern, opened only where the strain is large
    vec2 cu=(abs(N.x)>abs(N.z)?vL.zy:vL.xy)*vec2(.034,.021); cu+=(texture(tNoise,cu*.23).rg-.5)*.55; vec2 ci=floor(cu),cf=cu-ci; float f1=9.,f2=9.; for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++){ vec2 g=vec2(float(a),float(b)),q=g+hash22(ci+g)*.9-cf; float d=dot(q,q); if(d<f1){ f2=f1; f1=d; } else if(d<f2) f2=d; }
    float ed=sqrt(f2)-sqrt(f1),op=smoothstep(.46,.74,texture(tNoise,cu*.11+.37).g+.22*min(vCr,1.6)-.12),wd=(.012+.03*min(vCr,1.6))*op,aa=fwidth(cu.y)+.004,ck=(1.-smoothstep(wd,wd+aa*1.5,ed))*op,core=(1.-smoothstep(wd*.25,wd*.6+aa,ed))*op;
    alb*=1.-.88*ck; emi+=vec3(1.5,.24,.06)*core*min(vCr*.55,.9)*(.75+.25*sin(uTime*2.+n1.r*20.)); }
  emi+=alb*vec3(.155,.080,.034)*(1.-smoothstep(300.,1500.,dist))*ao*(1.-me)*mix(1.,1.3,uNight);
  if(uBell>.002){ float rise=exp(-max(vL.y-90.,0.)*.0)*uBell; if(id==3||id==2) emi+=alb*vec3(1.,.66,.30)*rise*1.1; else if(id==0||id==8) emi+=alb*vec3(1.,.58,.25)*rise*.20*(.4+.6*max(up,0.)+.3*n1.r); }
  vec3 c=shade(alb,ro,me,N,V,sh,ao,emi);
  if(id==9) c=emi*(1.+uBell); c+=lan(vW,N,alb);
  o=vec4(applyFog(c,vW,cameraPosition,uFogS),1.);
}`;
    const depthFS = `${HEAD} in vec3 vW,vN,vL; flat in vec4 vM; in float vCr; out vec4 o; void main(){ float h=clamp((vW.y+500.)/6500.,0.,1.)*255.; o=vec4(1.,floor(h)/255.,fract(h),1.); }`; // depth passes only ask "is there stone?"; the height maps also read how high

    // 6,3xx crown prisms: pave the true tread, or ride the 100 wave bridges.
    const blockVS = depth => `${HEAD}${HASH}${WAVE}
in vec3 position; in vec3 aNn; in vec4 iA,iB,iC;
uniform mat4 viewMatrix,projectionMatrix,uShVP; uniform sampler2D tProf; uniform float uFly,uFlyDir,uTime,uK,uRise;
out vec3 vW,vN,vL; flat out vec4 vM; out float vHot,vTick,vFog;
void main(){
  // iA: column, row 0-1, island scale, x centre | iB: bridge γ, d, x on bridge, first? | iC: dx, row depth, w, rnd
  float up=clamp(uRise*1.6-(iA.w-2.)/58.*.6,0.,1.); up=up*up*(3.-2.*up); float s=iA.z; float P=texelFetch(tProf,ivec2(int(iA.x+.5),0),0).r;
  float f=1.+iC.z/D0; vec3 home=vec3((iA.w-XC)*AX*f,(RISE+(P+detune(iA.w))*BY)*f,-(D0+iC.z)); home=vec3(home.x*s,C0Y+home.y*s,home.z*s);
  vec3 sh=vec3(iC.x*AX*f*.485,3.2*BY*.5,iC.y*.485)*s;
  float hh=iC.w,h2=fract(hh*57.31);
  float e=clamp(uFly*1.9-(.55*hh+.35*(uFlyDir>0.?iB.y/5700.:1.-iB.y/5700.)),0.,1.); float es=e*e*e*(e*(e*6.-15.)+10.);
  float bx=iB.z; vec3 br=vec3((bx-XC)*AX*iB.y/D0,bridgeY(bx,iB.x,iB.y,iB.w),-iB.y);
  float wS=pow(iB.y/1000.,.45); br.y+=1.1*wS; br.z+=(h2-.5)*7.*wS;
  vec3 sb=vec3(bx*.0265*AX*iB.y/D0*.46,.42*wS,2.6*wS);
  float dl=distance(home,br); vec3 md=mix(home,br,.5)+vec3((h2-.5)*.25*dl,.16*dl+60.,(hh-.5)*.2*dl);
  vec3 c=mix(mix(home,md,es),mix(md,br,es),es); vec3 sz=mix(sh,sb,smoothstep(.15,.95,es));
  sz*=mix(1.,.55,4.*es*(1.-es));
  c.y-=mix(sz.y,0.,es);
  float slope=0.; if(es>.4) slope=(bridgeY(bx*1.004,iB.x,iB.y,iB.w)-bridgeY(bx*.996,iB.x,iB.y,iB.w))/(bx*.008*AX*iB.y/D0);
  float az=atan(slope)*smoothstep(.6,1.,es)+sin(es*PI)*(hh-.5)*9.,ax=sin(es*PI)*(h2-.5)*9.;
  vec3 q=position*sz,n=aNn; mat2 ra=mat2(cos(az),sin(az),-sin(az),cos(az)),rb=mat2(cos(ax),sin(ax),-sin(ax),cos(ax)); q.xy=ra*q.xy; n.xy=ra*n.xy; q.yz=rb*q.yz; n.yz=rb*n.yz;
  vec3 w=c+q; w.y-=(1.-up)*${f1(L.rise + 60 * L.b + 80)}*s; vW=w; vN=n; vL=position*sz+vec3(iA.w*3.,0.,iA.y*50.); float ao=position.y>0.?1.:.35; vM=vec4(0.,hh,ao,es); vHot=4.*es*(1.-es); vFog=mix(s,iB.y/1000.,es);
  float ip=abs(iA.w-floor(iA.w+.5)); vTick=(iA.y<.02&&ip<iC.x*.51)?1.:0.;
  gl_Position=${depth ? 'uShVP*vec4(w,1.)' : 'projectionMatrix*viewMatrix*vec4(w,1.)'}; if(up<.002) gl_Position=vec4(2.,2.,2.,1.);
}`;
    const blockFS = `${HEAD}${HASH}${SKY}${PBR}
in vec3 vW,vN,vL; flat in vec4 vM; in float vHot,vTick,vFog; out vec4 o;
uniform vec3 cameraPosition; uniform sampler2D tNoise; uniform float uRamp,uPulse,uDet;
void main(){
  vec3 N=normalize(vN),V=cameraPosition-vW; float d=length(V); V/=d; float n=texture(tNoise,vL.xy*.05+vL.z*.03).r,n2=texture(tNoise,vL.zy*.31+vL.x*.1).r;
  vec3 alb=mix(vec3(.62,.565,.475),vec3(.76,.71,.62),n)*(.82+.3*n2)*(.88+.2*vM.y); float me=0.,ro=.72;
  if(vTick>.5&&N.z>.5){ alb=vec3(.80,.575,.265); me=1.; ro=.3; }
  if(abs(N.y)<.5){ // coursed ashlar, rain-streaked; on the back, tally marks in fives: somebody has been counting
    vec2 q=abs(N.z)>.5?vL.xy:vL.zy,b=vec2(q.x/3.1,q.y/1.45); b.x+=.5*mod(floor(b.y),2.); vec2 w=fwidth(b),e=abs(fract(b)-.5); float k=1.-smoothstep(.22,.6,max(w.x,w.y)),j=max(smoothstep(.475-w.x,.485,e.x),smoothstep(.455-w.y,.475,e.y)); float t=h21(floor(b)); alb*=mix(1.,(.80+.32*t)*(1.-.5*j),k); alb*=.80+.34*texture(tNoise,vec2(q.x*.11,q.y*.012)).r;
    if(N.z<-.5){ vec2 g=vec2(q.x/.62,q.y/4.6),gi=floor(g),gf=fract(g); float c5=mod(gi.x,7.),gw=fwidth(g.x),on=step(c5,3.5)*step(.18,gf.y)*step(gf.y,.62)*step(h21(vec2(floor(gi.x/7.),gi.y)),.62); float m=on*(1.-smoothstep(.10,.10+gw,abs(gf.x-.5))); vec2 sl=vec2(mod(g.x,7.),gf.y); float dg=abs(sl.y-.24-(sl.x)*.085); m=max(m,step(sl.x,4.1)*step(h21(vec2(floor(gi.x/7.),gi.y)),.62)*(1.-smoothstep(.014,.014+fwidth(g.y),dg))); alb*=1.-.62*m*(1.-smoothstep(.3,.8,gw)); }
  }
  vec3 emi=vec3(1.,.60,.24)*(vHot*.75+uRamp*(.30+.25*n)+uPulse*.35*n2*n2)+vec3(1.1,.20,.06)*uDet*.10;
  vec3 c=shade(alb,ro,me,N,V,1.,mix(.4,1.,vM.z),emi);
  o=vec4(applyFog(c,vW,cameraPosition,mix(1.,1.35/max(vFog,.2),uAlign)),1.);
}`;
    const blockDepthFS = `${HEAD} in vec3 vW,vN,vL; flat in vec4 vM; in float vHot,vTick,vFog; out vec4 o; void main(){ o=vec4(1.); }`;

    const bridgeVS = `${HEAD}${HASH}${WAVE}
in vec4 aB; in vec2 aO; in vec3 iG; // aB: u, type, ny, nz | aO: z,y | iG: γ, d, index/99
uniform mat4 viewMatrix,projectionMatrix; uniform float uGrow,uK,uWaveN;
out vec3 vW,vN; out vec4 vB; flat out vec3 vI;
void main(){
  float u0=log(XC/2.)/log(30.),g=clamp(uGrow*2.4-iG.z*1.4,0.,1.); float id=iG.z*99.; g*=clamp(uWaveN-id,0.,1.); g=g*g*(3.-2.*g); if(iG.z<.001) g=max(g,smoothstep(0.,.5,uDet));
  float t1=smoothstep(5.,16.,id),t2=smoothstep(16.,42.,id); float u=mix(u0,aB.x,g),x=2.*pow(30.,u),f=iG.y/D0,first=iG.z<.001?1.:0.,wS=pow(f,.45),xs=AX*f;
  float y=bridgeY(x,iG.x,iG.y,first),e=x*.0015+.0008,sl=(bridgeY(x+e,iG.x,iG.y,first)-bridgeY(x-e,iG.x,iG.y,first))/(2.*e*xs);
  float hy=aO.y>0.?aO.y*3.2:aO.y*mix(mix(13.+5.*first,5.,t1),.9,t2); hy*=aO.y>0.?mix(1.,.55,t2):1.;
  vec3 p=vec3((x-XC)*xs,y+hy*wS*mix(.2,1.,g),-iG.y+aO.x*mix(mix(2.9+5.6*first+1.6*step(id,2.5)*(1.-first),1.9,t1),.55,t2)*wS);
  vW=p; vN=abs(aB.z)>.5?normalize(vec3(-sl,1.,0.))*aB.z:vec3(0.,0.,aB.w);
  vB=vec4(p.x/(10.5*wS),aO.y,aB.y,aO.x); vI=vec3(iG.z,wS,g); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(g<.004) gl_Position=vec4(2.,2.,2.,1.);
}`;
    const bridgeFS = `${HEAD}${HASH}${SKY}${PBR}
in vec3 vW,vN; in vec4 vB; flat in vec3 vI; out vec4 o; uniform vec3 cameraPosition; uniform sampler2D tNoise; uniform float uK,uDet,uShow,uPluck,uPluckT;
void main(){
  float X=vB.x,fx=fwidth(X),px=fract(X)-.5,ty=vB.z; vec3 N=normalize(vN),V=cameraPosition-vW; float d=length(V); V/=d; if(!gl_FrontFacing) N=-N;
  float far=max(smoothstep(.30,.8,fx),smoothstep(12.,20.,vI.x*99.)),slim=smoothstep(14.,42.,vI.x*99.),dk=1.;
  if(ty>.5&&ty<1.5&&vB.y<-.16){ float h=(vB.y+1.)/.84; float op=length(vec2(px/.39,max(0.,h-.30)/.56)); if(op<1.&&far<.5) discard; dk=mix(1.,.42+.5*h,far); }
  float n=texture(tNoise,vec2(vW.x*.016,vW.y*.02+vW.z*.013)).r,n2=texture(tNoise,vec2(vW.x*.13,vW.y*.12+vW.z*.1)).r;
  vec3 alb=mix(vec3(.55,.50,.42),vec3(.74,.69,.59),n)*(.8+.35*n2); float me=0.,ro=.7;
  if(ty>3.5){ alb=vec3(.82,.60,.28); me=1.; ro=.28; } else if(ty<.5){ alb*=.92; float md=abs(vB.w),near=1.-smoothstep(12.,16.,vI.x*99.); float st=vW.y/.62,sf=fwidth(st),fl=smoothstep(.985,.93,N.y),tr=fract(st); float lip=(1.-smoothstep(.10,.10+sf*1.5,min(tr,1.-tr)))*(1.-smoothstep(.25,.6,sf))*fl; vec2 sq=vec2(vW.x*.55,vB.w*4.); sq.x+=.5*mod(floor(sq.y),2.); vec2 sw=fwidth(sq),se=abs(fract(sq)-.5); float jn=max(smoothstep(.5-.03-sw.x*1.4,.5-.02,se.x),smoothstep(.5-.03-sw.y*1.4,.5-.02,se.y))*(1.-smoothstep(.2,.6,max(sw.x,sw.y)))*(1.-fl);
    float tone=h21(vec2(floor(st),floor(sq.y)))*fl+h21(floor(sq))*(1.-fl); alb*=mix(1.,(.80+.34*tone)*(1.-.62*lip)*(1.-.5*jn)*(1.+.16*exp(-md*md*9.)),near); if(md<mix(.1,.035,near)){ alb=vec3(.78,.55,.24); me=.9; ro=.3; } }
  if(ty>.5&&ty<1.5) alb=mix(alb,vec3(.12,.31,.265),smoothstep(.45,.75,n2*.6+n*.4)*.55);
  vec3 emi=vec3(0.); float idx=vI.x*99.+1.;
  if(vB.y>-.05&&(ty>.5)){ float bead=1.-smoothstep(.05,.05+max(fx,.07),abs(abs(px)-.5)); emi+=vec3(1.,.60,.235)*mix(bead,.24,far)*mix(.9,2.5,uNight)*step(.12,vB.y); }
  alb*=dk; alb=mix(alb,alb*vec3(.50,.46,.42),slim); emi+=vec3(1.,.60,.26)*slim*(ty<.5||ty>2.5?.34:.10)*mix(1.,1.7,uNight); if(uK>=0.){ float on=smoothstep(idx-1.,idx,uK),hot=exp(-abs(uK-idx+.5)*1.4); emi+=vec3(1.,.62,.26)*(hot*2.2+on*.05); alb*=mix(.55,1.,on); }
  if(vI.x<.001&&uDet>0.) emi+=vec3(1.25,.21,.06)*uDet*(.35+.35*sin(vW.x*.06-uTime*4.));
  if(uPluckT>0.&&abs(idx-1.-uPluck)<.5) emi+=vec3(1.,.66,.30)*uPluckT*(.30+.70*pow(.5+.5*sin(vW.x*.16-uTime*9.),3.))*(ty<.5?.55:1.1);
  float rimE=1.-smoothstep(0.,.35,1.-vI.z); vec3 c=shade(alb,ro,me,N,V,1.,ty>1.5&&ty<2.5?.35:.85,emi);
  c+=vec3(1.,.62,.26)*(1.-vI.z)*vI.z*3.+lan(vW,N,alb);
  o=vec4(applyFog(c,vW,cameraPosition,mix(1.,1.9/(vI.y*vI.y+.2),uAlign)),1.);
}`;

    const seaVS = `${HEAD} in vec3 position; in vec3 aS; uniform mat4 viewMatrix,projectionMatrix; uniform float uTime; out vec3 vW,vS; // aS: σ, t, log(1+|ζ|)
void main(){ vec3 p=position; p.y+=.5*sin(p.x*.05+uTime*.6)*sin(p.z*.04-uTime*.5)*smoothstep(.02,.3,aS.z); vW=p; vS=aS; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
    const seaFS = `${HEAD}${HASH}${SKY}${PBR} in vec3 vW,vS; out vec4 o; uniform vec3 cameraPosition; uniform sampler2D tNoise; uniform float uReveal,uMerA; uniform vec4 uEra;
float ln(float v,float w){ float a=abs(v),f=fwidth(v); return (1.-smoothstep(w*.5,w*.5+f*1.3,a))*min(1.,w/f+.35); }
void main(){
  vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec3 N=normalize(cross(dFdx(vW),dFdy(vW))); if(N.y<0.) N=-N;
  float eb=ERA_AT(vS.y),calm=smoothstep(eb-.055,eb+.03,vS.x)*uEra.z,am=mix(.16,.018,calm)/(1.+d*.0014);
  vec2 q=vW.xz*.017; float a=texture(tNoise,q+uTime*vec2(.006,.004)).r-texture(tNoise,q*1.7-uTime*vec2(.005,.007)).r,b=texture(tNoise,q.yx*1.3+uTime*.005).r-.5; N=normalize(N+vec3(a,0.,b)*am*3.);
  float well=1.-smoothstep(.02,.45,vS.z);
  vec3 alb=mix(vec3(.018,.075,.072),vec3(.045,.145,.13),smoothstep(.2,1.4,vS.z)); alb=mix(alb,vec3(.004,.012,.014),well);
  vec3 emi=vec3(1.,.62,.24)*exp(-vS.z*vS.z*46.)*1.6*uReveal;
  float ct=vS.z*8.,cl=ln(fract(ct+.5)-.5,.05)*smoothstep(4000.,600.,d)*(1.-well);
  float inz=step(-.2,vS.x)*step(vS.x,1.4)*step(9.,vS.y);
  vec3 c=shade(alb,.10+.12*(1.-calm),0.,N,V,1.,1.,emi)+vec3(.75,.52,.22)*cl*.055*inz;
  float gx=1.+cl; float s1=ln(vS.x-.5,.012)*inz,s0=(ln(vS.x,.006)+ln(vS.x-1.,.006))*inz,s7=ln(vS.x-eb,.007)*inz*step(.35,fract(vS.y*.5))*uEra.z*(1.-.7*uEra.w);
  c+=lan(vW,N,vec3(.10,.16,.15)); c=mix(c,vec3(1.35,.24,.09)*(1.+uNight*.5),s1*.92*uMerA); c+=(vec3(.9,.8,.6)*s0*.5+vec3(1.,.70,.28)*s7*.9)*uMerA;
  // the surface never ends in a hard edge: it lifts into the cloud's own light before the sampled strip stops
  float rim=max(smoothstep(.55,.0,min(vS.x-(${f1(L.sigmaMin)}),${f1(L.sigmaMax)}-vS.x)),smoothstep(12.,9.,vS.y)); vec3 mist=irr(vec3(0.,1.,0.))*.34+uKey*.055; c=mix(c,mist,step(-8.,vS.x)*rim*.92); if(vS.x<-8.) c=mist;
  o=vec4(applyFog(c,vW,cameraPosition,1.),1.);
}`;

    const fsVS = `${HEAD} in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }`;
    const RAY = `uniform vec3 uCam,uFw,uRt,uUp; vec3 rayDir(vec2 uv){ vec2 q=uv*2.-1.; return normalize(uFw+uRt*q.x+uUp*q.y); }\n`;
    /* Eclipse = the pole at s=1. Its corona carries 100 streamers whose bearings are the 100 ordinates, so the visible
     * gaps between rays are the real zero spacings (level repulsion: no two rays ever merge). */
    const skyFS = `${HEAD}${HASH}${SKY}${RAY} in vec2 vUv; out vec4 o; uniform sampler2D tNoise,tRays; uniform float uEcl; uniform vec3 uSR,uSU;
float stars(vec3 rd,float sc){ vec3 a=abs(rd); vec2 q; float fc; if(a.x>a.y&&a.x>a.z){q=rd.yz/a.x;fc=1.;} else if(a.y>a.z){q=rd.xz/a.y;fc=2.;} else {q=rd.xy/a.z;fc=3.;} q*=sc; vec2 i=floor(q),f=fract(q)-.5; float h=h21(i+fc*71.); vec2 p=vec2(h21(i+3.7),h21(i+9.1))-.5; float m=pow(h,34.)*3.4; return m*exp(-dot(f-p*.7,f-p*.7)*820.)*(.75+.25*sin(uTime*(1.+h*3.)+h*50.)); }
void main(){
  vec3 rd=rayDir(vUv),c=skyBase(rd);
  float z=dot(rd,uSunDir); vec2 p=vec2(dot(rd,uSR),dot(rd,uSU))/max(z,1e-3)/uEcl; float r=length(p),an=atan(p.y,p.x);
  float vis=step(0.,z);
  float st=(stars(rd,95.)*.8+stars(rd.yzx,46.)*1.6)*smoothstep(-.02,.22,rd.y); float mw=texture(tNoise,rd.xy*.55+rd.z*.31).r*texture(tNoise,rd.zy*1.7+.3).r,bd=exp(-pow(dot(rd,normalize(vec3(.62,.35,.70)))*3.2,2.));
  c+=vec3(.80,.90,1.)*st*mix(.30*smoothstep(.1,.6,rd.y),2.2,uNight)+vec3(.055,.072,.115)*bd*mw*2.4*uNight*smoothstep(0.,.3,rd.y);
  if(rd.y>.004){ vec2 cp=rd.xz/(rd.y+.10); float ci=texture(tNoise,cp*vec2(.055,.16)+uTime*.0006).r*texture(tNoise,cp*vec2(.13,.42)+.37).r; ci=smoothstep(.22,.62,ci)*exp(-rd.y*3.4)*smoothstep(.02,.12,rd.y); c+=skyBase(normalize(vec3(rd.x,.05,rd.z)))*ci*.62; }
  vec3 dark=c;
  if(vis>.5&&r<14.&&uEclA>0.){
    float w=texture(tNoise,vec2(an*.95,r*.045-uTime*.0010)).r,w2=texture(tNoise,vec2(an*2.86+.5,r*.11)).r;
    float ray=texture(tRays,vec2(an/6.2831853+.5,.5)).r;
    float q=max(r-1.,0.),in_=exp(-q*5.2)*2.6+exp(-q*1.55)*.46;
    float lo=.62+.38*cos(2.*an-.5); float str=pow(max(r,1.),-3.3)*(.20+1.25*ray*(.45+.9*w))*(.55+.75*lo)*(.7+.6*w2);
    float halo=.085/(1.+q*q*1.1);
    vec3 cc=mix(vec3(1.,.80,.54),vec3(.80,.90,1.),uNight*.8);
    vec3 cor=cc*(in_*(.8+.5*w2)+str*.92)+mix(vec3(1.,.47,.15),vec3(.34,.52,.92),uNight)*halo; cor*=1.+uFlash*.45;
    float edge=smoothstep(1.-.012,1.+.012,r);
    c=c*mix(.05,1.,edge)+cor*edge+(1.-edge)*vec3(.0025,.0035,.0045)*(1.+2.*texture(tNoise,p*.33+.2).r);
    c+=cc*exp(-pow((r-1.004)*60.,2.))*2.0; c=mix(dark,c,uEclA);
  }
  o=vec4(c,1.);
}`;

    const terr = `uniform sampler2D tTer;
float terr(vec2 xz){ vec2 u=vec2((.5+xz.x/WS-(${f1(L.sigmaMin)}))/${f1(L.sigmaMax - L.sigmaMin)},(-xz.y/G1-${f1(L.tMin)})/${f1(L.tMax - L.tMin)}); vec2 e=smoothstep(vec2(0.),vec2(.12,.004),u)*smoothstep(vec2(0.),vec2(.12,.004),1.-u); return mix(.69,texture(tTer,clamp(u,0.,1.)).r,e.x*e.y); }\n`;
    const cloudFS = `${HEAD}${HASH}${SKY}${RAY}${terr} in vec2 vUv; out vec4 o; uniform sampler2D tDepth,tCS; uniform sampler3D tVol; uniform float uRise; float cloudShade(vec3 p){ p-=uSunDir*((p.y-60.)/max(uSunDir.y,.05)); vec2 u=vec2(p.x/11000.+.5,(p.z+8200.)/10000.); return mix(1.,texture(tCS,clamp(u,0.,1.)).r,uRise*step(abs(u.x-.5),.5)*step(abs(u.y-.5),.5)); } uniform vec2 uNF; uniform vec3 uFwN; uniform float uSwellR,uSwellA,uCover,uReveal,uFrame,uSteps,uLift;
const mat2 RA=mat2(.80,.60,-.60,.80),RB=mat2(-.28,.96,-.96,-.28);
float strip(vec2 q){ return exp(-pow(q.x/165.,4.))*step(q.y,-190.)*step(-5900.,q.y); }
float top_(vec2 q,out float tr){
  tr=terr(q); vec2 a=RA*q,b=RB*q; float mc=texture(tVol,vec3(a*.000083+.21,.77)).g,gv=abs(texture(tVol,vec3(b*.000118+a.yx*.00003,.37)).g-.5)*2.,big=texture(tVol,vec3(a*.000145+uTime*.0003,.13)).g,mid=texture(tVol,vec3(b*.00061-uTime*.0006,.61)).g,sm=texture(tVol,vec3(a*.0021+uTime*.001,.3)).g;
  float far=length(q-vec2(0.,-2200.)); float rg=smoothstep(.0,.42,gv),mm=mix(.30,1.55,smoothstep(.32,.68,mc)); float h=50.+175.*(big-.46)+(104.*(mid-.46)+20.*(sm-.5))*mm-46.*(1.-rg)+44.*(mc-.5); float cap=mix(84.,185.,smoothstep(3800.,8000.,far)); h=cap-9.*log(1.+exp(min((cap-h)/9.,40.))); float cov=VS*tr*.95+mix(30.,-5.,uReveal)+20.*(mid-.42)+14.*(sm-.5);
  float st=strip(q); h=mix(h,mix(max(h,min(cov,83.)),cov,uReveal),st);
  h=mix(h,min(h,64.),smoothstep(900.,120.,length(q-vec2(0.,-60.)))*(1.-smoothstep(.0,1.,uLift/50.)));
  float dr=length(q)-uSwellR; h+=uSwellA*exp(-dr*dr/(260.*260.))*(1.+.5*sin(dr*.018)); return h+uLift; }
float dens(vec3 p,float hq){
  float tr,t=top_(p.xz,tr),d=(t-p.y)/40.; if(d<-1.15) return 0.;
  vec3 q=vec3(RA*p.xz*.00118,p.y*.0026).xzy+vec3(uTime*.0016,0.,-uTime*.0008),q2=vec3(RB*p.xz*.0053,p.y*.0082).xzy+vec3(-uTime*.003,-uTime*.002,uTime*.002);
  float n=texture(tVol,q).r*.70+texture(tVol,q2).r*.30; float e=hq>.5?texture(tVol,vec3(RA*p.xz*.0172,p.y*.019).xzy+vec3(0.,-uTime*.006,uTime*.004)).b:.5;
  float s=d+(n-.50)*3.1+(e-.5)*.62; s-=strip(p.xz)*(1.05-smoothstep(.05,.62,tr))*mix(1.7,2.6,uReveal);
  return clamp(s,0.,1.)*uCover; }
void main(){
  vec3 rd=rayDir(vUv); float dz=texture(tDepth,vUv).r; float ze=2.*uNF.x*uNF.y/(uNF.y+uNF.x-(dz*2.-1.)*(uNF.y-uNF.x)),tm=dz>=.99999?1e6:ze/max(dot(rd,uFwN),.05);
  float yt=190.+uSwellA*1.4+uLift,yb=-30.,t0,t1; if(abs(rd.y)<1e-4) rd.y=1e-4*(rd.y<0.?-1.:1.);
  float a=(yt-uCam.y)/rd.y,b=(yb-uCam.y)/rd.y; t0=max(min(a,b),0.); t1=min(max(a,b),min(tm,16000.));
  if(t1<=t0){ o=vec4(0.,0.,0.,1.); return; }
  float jit=fract(ign(gl_FragCoord.xy)+uFrame*.618034),T=1.; vec3 C=vec3(0.); float mu=dot(rd,uSunDir),ph=.55+.75*pow(max(mu,0.),5.)+1.1*pow(max(mu,0.),48.);
  vec3 az=normalize(vec3(uSunDir.x,0.,uSunDir.z)); vec3 amT=mix(vec3(.048,.098,.132),vec3(.030,.056,.098),uNight),amB=mix(vec3(.022,.034,.048),vec3(.010,.019,.036),uNight); vec3 lit=uKey*vec3(1.,.86,.70)*.37*ph+skyBase(normalize(az+vec3(0.,.12,0.)))*.22;
  float t=t0,tE=0.; int NS=int(uSteps);
  for(int i=0;i<NS;i++){
    float dt=max(4.,t*.056)*(${f1(112)}/uSteps); if(t<60.) dt=max(2.2,dt*.5); float tt=t+dt*jit; if(tt>t1||T<.015) break;
    vec3 p=uCam+rd*tt; float d=dens(p,tt<2600.?1.:0.);
    if(d>.004){
      float dn=dens(p+uSunDir*30.,0.),dm=dens(p+uSunDir*85.+vec3(0.,14.,0.),0.); float sh=exp(-(dn*2.7+dm*2.9)); float tr; float hh=clamp(1.-(top_(p.xz,tr)-p.y)/70.,0.,1.);
      float ex=1.-exp(-d*dt*.036); float pw=1.-.55*exp(-d*3.);
      float cs=cloudShade(p); vec3 c=lit*sh*pw*cs+mix(amB,amT,hh*hh)*mix(.46,.70,cs);
      float mer=exp(-pow(p.x/46.,2.))*step(p.z,-300.); c+=vec3(1.,.58,.22)*mer*uReveal*.42*(1.-smoothstep(.0,.5,tr)*.7);
      float fg=1.-exp(-tt*uFogD*.95); c=mix(c,fogOf(rd),fg); C+=T*ex*c; T*=1.-ex; tE=tt;
    }
    t+=dt;
  }
  if(tm>15000.&&rd.y<0.){ float k=smoothstep(9000.,15000.,t); }
  o=vec4(C,T);
}`;

    const aoFS = `${HEAD}${HASH} in vec2 vUv; out vec4 o; uniform sampler2D tDepth; uniform vec2 uNF,uTan,uRes,uShift; 
float lz(vec2 u){ float d=textureLod(tDepth,u,0.).r; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(d*2.-1.)*(uNF.y-uNF.x)); }
vec3 vp(vec2 u,float z){ return vec3((u*2.-1.+uShift)*uTan*z,-z); }
void main(){ float z=lz(vUv); if(z>uNF.y*.95){ o=vec4(1.); return; } vec2 px=1./uRes; vec3 P=vp(vUv,z);
  float zr=lz(vUv+vec2(px.x,0.)),zl=lz(vUv-vec2(px.x,0.)),zu=lz(vUv+vec2(0.,px.y)),zd=lz(vUv-vec2(0.,px.y));
  vec3 dx=abs(zr-z)<abs(zl-z)?vp(vUv+vec2(px.x,0.),zr)-P:P-vp(vUv-vec2(px.x,0.),zl),dy=abs(zu-z)<abs(zd-z)?vp(vUv+vec2(0.,px.y),zu)-P:P-vp(vUv-vec2(0.,px.y),zd); vec3 N=normalize(cross(dx,dy));
  float R=clamp(z*.022,.35,26.),a=ign(gl_FragCoord.xy)*6.283,oc=0.; vec2 rs=R/(z*uTan)*.5;
  for(int i=0;i<10;i++){ float t=(float(i)+.5)/10.,b=a+float(i)*2.399; vec2 u=vUv+vec2(cos(b),sin(b))*rs*sqrt(t); vec3 q=vp(u,lz(u))-P; float l=length(q); oc+=max(dot(q/l,N)-.08,0.)*smoothstep(R*1.6,R*.2,l); }
  o=vec4(clamp(1.-oc*.24,.0,1.),z,0.,1.); }`;

    const compFS = `${HEAD}${HASH} in vec2 vUv; out vec4 o; uniform sampler2D tCol,tCloud,tAO,tDepth; uniform vec2 uPx,uNF;
float lz(vec2 u){ float d=textureLod(tDepth,u,0.).r; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(d*2.-1.)*(uNF.y-uNF.x)); }
void main(){ vec3 c=texture(tCol,vUv).rgb; float z=lz(vUv),w=0.,a=0.; vec4 k=vec4(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 u=vUv+vec2(x,y)*uPx; vec2 s=texture(tAO,u).rg; float q=exp(-abs(s.g-z)/(z*.03+.2))+1e-3; a+=s.r*q; float zz=lz(u); float g=(x==0&&y==0?1.3:.8)*(exp(-abs(zz-z)/(z*.12+4.))+1e-3); k+=texture(tCloud,u)*g; w+=g; o.a+=q; }
  if(z<uNF.y*.9){ float ao=a/o.a; c*=mix(vec3(1.),vec3(ao,ao*.98,ao*.96),.85); }
  k/=w; o=vec4(c*k.a+k.rgb,1.); }`;

    const HUD = `uniform mat4 viewMatrix,projectionMatrix; uniform vec3 cameraPosition; uniform float uPxA;\n`;
    const lampPos = `vec3 lampAt(vec3 g){ float d=g.y; float s=.5; if(g.z<.001) s=uSig; else if(g.z>1.5) s=1.-uSig; return vec3((s-.5)*WS,C0Y+${f1(L.starElev)}*d,-d); }\nuniform float uLitN,uGhost; float litOf(float z){ return z>1.5?1.:clamp(uLitN-z*99.,0.,1.); }\n`;
    const glowVS = `${HEAD}${WAVE}${HUD}${lampPos} in vec2 aQ; in vec3 iG; out vec2 vQ; out float vA; flat out float vR,vG; uniform float uIgnite;
void main(){ vG=litOf(iG.z); vec3 c=lampAt(iG); vec4 v=viewMatrix*vec4(c,1.); float first=(iG.z<.001||iG.z>1.5)?1.:0.; float z=max(-v.z,.1),wr=mix(19.,46.*mix(.55,1.,uIgnite),first),mn=mix(7.5,15.,first)*z/uPxA,r=max(wr,mn); vA=(wr>=mn?1.:mix(.55,1.,wr/mn)); vA*=mix(.13,1.,smoothstep(18.,190.,z)); if(iG.z>1.5) vA*=uDet; v.xy+=aQ*r; v.z+=mix(2.6,6.,first); vQ=aQ; vR=first*uDet; gl_Position=projectionMatrix*v; if((iG.z>1.5&&uDet<=0.)||(vG<=0.&&uGhost<=0.)) gl_Position=vec4(2.,2.,2.,1.); }`;
    const glowFS = `${HEAD} in vec2 vQ; in float vA; flat in float vR,vG; out vec4 o; uniform float uNight,uLampA,uGhost; void main(){ float r=length(vQ); if(r>1.) discard; float g=(pow(1.-r,3.2)*.85+exp(-r*r*70.)*2.8)*vG; float hol=(exp(-pow((r-.34)*15.,2.))*.17+exp(-r*r*9.)*.035)*uGhost*(1.-vG); o=vec4(vec3(.50,.66,.90)*hol*vA+mix(mix(vec3(1.,.64,.27),vec3(1.,.72,.40),uNight),vec3(1.4,.30,.10),vR*.75)*g*vA*uLampA,0.); }`;
    const pillarVS = `${HEAD}${WAVE}${HUD}${lampPos} in vec2 aQ; in vec3 iG; out vec2 vQ; out float vA; out float vY;
void main(){ vec3 c=lampAt(iG); float y=mix(2.,c.y,aQ.y*.5+.5); vec3 p=vec3(c.x,y,c.z); vec3 f=normalize(vec3(p.x-cameraPosition.x,0.,p.z-cameraPosition.z)); vec3 r=vec3(-f.z,0.,f.x); float z=distance(p,cameraPosition),w=1.5*pow(iG.y/1000.,.35)+1.,m=1.25*z/uPxA; vA=min(1.,w/m); p+=r*aQ.x*max(w,m)*1.6; vQ=aQ; vY=y; vA*=litOf(iG.z); if(iG.z>1.5) vA*=uDet; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(iG.z>1.5&&uDet<=0.) gl_Position=vec4(2.,2.,2.,1.); }`;
    const pillarFS = `${HEAD} in vec2 vQ; in float vA,vY; out vec4 o; uniform float uReveal,uTime,uNight; void main(){ float e=exp(-vQ.x*vQ.x*5.)*(.30+.7*pow(abs(vQ.y),3.)); e*=smoothstep(10.,95.,vY)*.85+.15; o=vec4(vec3(1.,.64,.28)*e*vA*uReveal*mix(.42,.60,uNight),0.); }`;
    const lineVS = `${HEAD}${WAVE}${HUD}${lampPos} in vec3 iG; in vec2 aT; out float vT; uniform float uGrow; out float vL;
void main(){ vL=litOf(iG.z); float g=clamp(uGrow*2.4-iG.z*1.4,0.,1.),f=iG.y/D0,first=iG.z<.001?1.:0.; vec3 l=lampAt(iG); float x=clamp(XC+aT.y*g/(AX*f),2.,60.); vec3 b=vec3((x-XC)*AX*f,bridgeY(x,iG.x,iG.y,first)+2.,-iG.y); vT=aT.x; vec3 p=mix(l,b,aT.x); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
    const lineFS = `${HEAD} in float vT,vL; out vec4 o; uniform float uReveal,uGrow; void main(){ o=vec4(vL*vec3(1.,.70,.36)*(.10+.30*(1.-vT)*(1.-vT))*uReveal*smoothstep(0.,.3,uGrow),0.); }`;
    /* The meridian itself: a straight ribbon along the lamp axis. Seen from C0 it is edge-on and vanishes into the star. */
    const merVS = `${HEAD}${HUD} in vec2 aQ; uniform vec3 uA,uB; out float vX,vE; void main(){ vec3 p=mix(uA,uB,aQ.y),t=normalize(uB-uA),v=p-cameraPosition; float z=length(v); v/=z; vec3 c=cross(t,v); float l=length(c); vE=smoothstep(.002,.02,l); c/=max(l,1e-4); float w=max(.8,1.15*z/uPxA); p+=c*aQ.x*w; vX=aQ.x; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
    const merFS = `${HEAD} in float vX,vE; out vec4 o; uniform float uReveal,uMerA; void main(){ float a=exp(-vX*vX*2.6)*vE*uReveal*uMerA; o=vec4(vec3(1.45,.235,.085)*a,a*.55); }`;
    const auroraVS = `${HEAD}${HUD} in vec4 aA; out vec3 vA_; // x, height 0-1, ψ, scale
void main(){ float s=aA.w; vec3 p=vec3((aA.x-XC)*AX*s,C0Y+(RISE+(aA.z+aA.y*${L.portrait ? '15.' : '23.'})*BY)*s,-(D0+7.)*s); vA_=vec3(aA.x,aA.y,s); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
    /* Prime aurora (Landau): 100 lamps interfering as −Σcos(γ ln x) leave light only above prime powers. */
    const auroraFS = `${HEAD} in vec3 vA_; out vec4 o; uniform sampler2D tSpec,tNoise; uniform float uNight,uTime,uAur; void main(){ float u=(vA_.x-1.5)/58.8,s=texture(tSpec,vec2(u,.5)).r; float y=vA_.y,n=texture(tNoise,vec2(vA_.x*.09,y*.10-uTime*.010)).r,m=texture(tNoise,vec2(vA_.x*.31+uTime*.004,.3)).r; float v=pow(max(s,0.),1.5)*(.35+1.1*n)*exp(-y*3.1)*smoothstep(0.,.03,y)*(.6+.7*m)*(1.-smoothstep(.7,1.,y)); vec3 c=mix(vec3(1.,.70,.33),vec3(.20,.82,.62),smoothstep(.0,.34,y)*mix(.55,1.,uNight)); o=vec4(c*v*uAur,0.); }`;
    /* Glass veil at σ=7/8. The boundary line itself is not part of the outside claim, hence its open, dashed foot. */
    const veilVS = `${HEAD}${HUD} in vec2 aQ; out vec3 vW; out vec2 vQ; uniform vec4 uEra; void main(){ float d=mix(262.,5736.,aQ.x*aQ.x); vec3 p=vec3((ERA_AT(d/G1)-.5)*WS,mix(8.,86.+.115*d,aQ.y),-d); vW=p; vQ=vec2(d,aQ.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
    const veilFS = `${HEAD}${SKY} in vec3 vW; in vec2 vQ; out vec4 o; uniform vec3 cameraPosition; uniform sampler2D tNoise; uniform float uReveal; uniform vec4 uEra;
void main(){ vec3 V=normalize(vW-cameraPosition); float nv=abs(V.x),F=.05+.95*pow(1.-nv,4.); float m=vQ.x/96.,fw=fwidth(m),mu=(1.-smoothstep(.010,.010+fw*1.4,abs(fract(m)-.5)))*min(1.,.02/fw+.3); float hy=vQ.y,ed=1.-smoothstep(.0,.012+fwidth(hy)*1.5,1.-hy); float n=texture(tNoise,vec2(vQ.x*.004,vW.y*.011)).r;
  vec3 R=skyBase(normalize(vec3(-V.x,abs(V.y)+.02,V.z))); vec3 c=vec3(1.,.70,.30)*(.045+.10*n*F+mu*.40+ed*.75)+R*vec3(1.,.80,.5)*F*.38; float lo=smoothstep(0.,.22,hy); float a=(.035+.15*F)*lo+mu*.22+ed*.5; float dash=mix(1.,step(.5,fract(vQ.x/22.))*(mu*2.5+ed+.10),uEra.w); if(uEra.w>.01){ c=mix(c,vec3(1.35,.30,.12)*(.05+mu*.35+ed*.7),uEra.w); } float k=dash*uEra.z*uReveal*exp(-length(vW-cameraPosition)*uFogD*.7); o=vec4(c*k*(.35+.65*lo),a*k); }`;
    const fallVS = `${HEAD}${HUD} in vec3 position; in vec2 aQ; uniform mat4 modelMatrix; uniform float uDissolve; out vec2 vQ; out vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vQ=aQ; gl_Position=projectionMatrix*viewMatrix*w; }`;
    const fallFS = `${HEAD}${SKY} in vec2 vQ; in vec3 vW; out vec4 o; uniform vec3 cameraPosition; uniform sampler2D tNoise; uniform float uDissolve,uFogS; void main(){ float x=abs(vQ.x)*2.-0.; float n=texture(tNoise,vec2(vQ.x*.35+.2,vQ.y*.5-uTime*.055)).r,n2=texture(tNoise,vec2(vQ.x*.9,vQ.y*1.3-uTime*.12)).r; float a=smoothstep(1.,.25,x+(.5-n)*.8)*smoothstep(.30,.72,n*.65+n2*.5)*smoothstep(0.,.03,vQ.y)*(1.-smoothstep(.6,1.,vQ.y)*.8)*(1.-uDissolve); vec3 rd=normalize(vW-cameraPosition); vec3 c=irr(vec3(0.,.8,.2))*.9+uKey*(.05+.22*pow(max(dot(rd,uSunDir),0.),6.)); a*=mix(.8,.42,uAlign); o=vec4(applyFog(c,vW,cameraPosition,uFogS)*a,a); }`;
    const funnelVS = `${HEAD}${WAVE}${HUD}${lampPos} in vec2 aQ; in vec3 iG; out vec2 vQ; out vec3 vW; out float vL; void main(){ vL=litOf(iG.z); float a=aQ.x*6.2831853,v=aQ.y,r=mix(1.,.16,pow(v,.55)); vec3 p=vec3(cos(a)*r*92.,mix(40.,1.,v*v*.5+v*.5),-iG.y+sin(a)*r*11.5); vW=p; vQ=aQ; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
    const funnelFS = `${HEAD}${SKY} in vec2 vQ; in vec3 vW; in float vL; out vec4 o; uniform vec3 cameraPosition; uniform sampler2D tNoise; uniform float uReveal; void main(){ float n=texture(tNoise,vec2(vQ.x*3.,vQ.y*.35-uTime*.07)).r,m=texture(tNoise,vec2(vQ.x*7.,vQ.y*.9-uTime*.13)).r; float a=smoothstep(.34,.72,n*.6+m*.5)*smoothstep(0.,.18,vQ.y)*(1.-vQ.y*.55)*.62*vL; vec3 c=irr(vec3(0.,1.,0.))*.9+uKey*.12+vec3(1.,.55,.2)*vQ.y*vQ.y*.9*uReveal; o=vec4(applyFog(c,vW,cameraPosition,1.)*a,a); }`;
    const birdVS = `${HEAD}${HASH}${HUD} in vec3 aW; in vec4 iF; uniform float uTime; out vec3 vW; void main(){ float t=uTime*.035*(1.+iF.w*.2)+iF.w*6.283; vec3 fl=vec3(cos(t*1.3+iF.x*9.)*420.+(iF.x-.5)*1500.,205.+iF.y*330.+40.*sin(t*2.),-620.-iF.z*2600.+sin(t)*360.); float t2=t+.01; vec3 f2=vec3(cos(t2*1.3+iF.x*9.)*420.+(iF.x-.5)*1500.,205.+iF.y*330.+40.*sin(t2*2.),-620.-iF.z*2600.+sin(t2)*360.); vec3 d=normalize(f2-fl),r=normalize(cross(d,vec3(0.,1.,0.))); float id=float(gl_InstanceID); fl+=r*(h11(id)-.5)*62.+d*(h11(id+.5)-.5)*70.+vec3(0.,(h11(id+.7)-.5)*18.,0.); float fp=sin(uTime*(5.+h11(id)*2.)+id)*.75; vec3 p=fl+(r*aW.x*cos(fp*abs(aW.x))+vec3(0.,1.,0.)*abs(aW.x)*fp*.8+d*aW.z)*2.5; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
    const birdFS = `${HEAD}${SKY} in vec3 vW; out vec4 o; uniform vec3 cameraPosition; void main(){ o=vec4(applyFog(mix(vec3(.11,.105,.095),vec3(.05,.06,.075),uNight),vW,cameraPosition,1.),1.); }`;
    const decalVS = `${HEAD}${WAVE}${HUD} in vec3 position; in vec3 aN3; in vec2 aQ; uniform mat4 modelMatrix; out vec2 vQ; out vec3 vN,vW; void main(){ vec3 p=position; if(uDet>0.){ float f=-p.z/D0,xv=(p.x/f)/AX+XC; p.y+=detune(clamp(xv,2.,60.))*BY; } vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=aN3; vQ=aQ; gl_Position=projectionMatrix*viewMatrix*w; }`;
    const decalFS = `${HEAD}${SKY}${PBR} in vec2 vQ; in vec3 vN,vW; out vec4 o; uniform vec3 cameraPosition; uniform sampler2D tText,tNoise; uniform float uDissolve,uFogS,uGild; void main(){ float e=.0016; float t=texture(tText,vQ).r; vec2 g=vec2(texture(tText,vQ+vec2(e,0.)).r-texture(tText,vQ-vec2(e,0.)).r,texture(tText,vQ+vec2(0.,e)).r-texture(tText,vQ-vec2(0.,e)).r); float a=smoothstep(.06,.55,t)*(1.-uDissolve); if(a<.01) discard; vec3 V=normalize(cameraPosition-vW),N=normalize(vN),T=abs(N.y)>.5?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),N)),B=cross(N,T); vec3 n2=normalize(N-(T*g.x+B*g.y)*1.3); float w=texture(tNoise,vQ*5.).r; vec3 al=mix(vec3(.80,.56,.24),vec3(.16,.30,.25),smoothstep(.5,.8,w)); vec3 c=shade(al,.30+.25*w,.92,n2,V,1.,.45+.55*(1.-length(g)),al*uGild); o=vec4(applyFog(c,vW,cameraPosition,uFogS),1.)*a; }`;
    const outlineVS = `${HEAD}${HUD}${WAVE} in vec3 aE; in vec4 aF; uniform mat4 modelMatrix; out float vS; // expanded in screen space so the comparison line stays hairline-thin at every depth
void main(){ vec4 a=projectionMatrix*viewMatrix*vec4(aE,1.),b=projectionMatrix*viewMatrix*vec4(aF.xyz,1.); vec2 s=normalize((b.xy/b.w-a.xy/a.w)*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.)+1e-6); vec2 n=vec2(-s.y,s.x)*(1.35/uPxA)*vec2(projectionMatrix[0][0],projectionMatrix[1][1]); a.xy+=n*sign(aF.w)*a.w*(abs(aF.w)); a.z-=.00002*a.w; vS=sign(aF.w); gl_Position=a; }`;
    const outlineFS = `${HEAD} in float vS; out vec4 o; uniform float uOutline; void main(){ float a=(1.-smoothstep(.35,1.,abs(vS)))*uOutline; o=vec4(vec3(1.5,1.02,.46)*a,a*.6); }`;

    const downFS = `${HEAD} in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform vec2 uPx; uniform float uFirst; vec3 s(vec2 d){ vec3 c=min(texture(tA,vUv+d*uPx).rgb,vec3(40.)); if(uFirst>.5){ float b=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,1.9,b); c/=1.+b*.035; } return c; }
void main(){ vec3 c=s(vec2(0.))*.125+(s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.0625+(s(vec2(-2.))+s(vec2(2.,-2.))+s(vec2(-2.,2.))+s(vec2(2.)))*.03125; o=vec4(c,1.); }`;
    const upFS = `${HEAD} in vec2 vUv; out vec4 o; uniform sampler2D tA,tB; uniform vec2 uPx; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=float((x==0?2:1)*(y==0?2:1))*texture(tA,vUv+vec2(x,y)*uPx).rgb; o=vec4(texture(tB,vUv).rgb+c/16.*.88,1.); }`;
    const rayFS = `${HEAD}${HASH} in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform vec2 uSun; uniform float uAsp; void main(){ if(uAsp>.5){ vec2 d=(uSun-vUv)/22./8.; vec3 c=vec3(0.); for(int i=0;i<9;i++) c+=texture(tA,vUv+d*(float(i)-.5)).rgb; o=vec4(c/9.,1.); return; } vec2 d=(uSun-vUv)/22.; vec2 u=vUv+d*h21(gl_FragCoord.xy)*.6; vec3 c=vec3(0.); float w=1.; for(int i=0;i<22;i++){ vec3 s=texture(tA,clamp(u,.002,.998)).rgb; c+=max(min(s,vec3(6.))-.32,0.)*w; w*=.948; u+=d; } o=vec4(c/22.,1.); }`;
    const dofFS = `${HEAD}${HASH} in vec2 vUv; out vec4 o; uniform sampler2D tA,tDepth; uniform vec2 uNF,uRes; uniform float uFocus,uAp;
float lz(vec2 u){ float d=textureLod(tDepth,u,0.).r; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(d*2.-1.)*(uNF.y-uNF.x)); } float coc(float z){ return clamp(uAp*(1./uFocus-1./z),-1.,1.); }
void main(){ float z=lz(vUv),c0=abs(coc(z)),mx=uRes.y*.012; vec3 c=texture(tA,vUv).rgb; float w=1.,a=ign(gl_FragCoord.xy)*6.283; for(int i=0;i<26;i++){ float t=sqrt((float(i)+.5)/26.),b=a+float(i)*2.399; vec2 u=vUv+vec2(cos(b),sin(b))*t*mx/uRes; float zz=lz(u),k=abs(coc(zz)); if(zz>z) k=min(k,c0*1.4); float q=smoothstep(t-.18,t+.05,k); c+=min(texture(tA,u).rgb,vec3(12.))*q; w+=q; } o=vec4(c/w,1.); }`;
    const finalFS = `${HEAD}${HASH} in vec2 vUv; out vec4 o; uniform sampler2D tCol,tBloom,tRay; uniform vec2 uRes,uStar; uniform vec4 uTone,uMoon; uniform float uStarA,uVeil,uNight,uTime,uGlare,uRayA; uniform vec3 uVeilC;
vec3 agx(vec3 v){ const mat3 A=mat3(.842479,.0423282,.0423756,.0784336,.878468,.0784336,.0792237,.0791661,.879142),B=mat3(1.19687,-.0528968,-.0529716,-.0980208,1.1519,-.0980434,-.0990297,-.0989611,1.15107); v=clamp((log2(max(A*max(v,0.),1e-10))+12.47393)/16.5,0.,1.); vec3 a=v*v,b=a*a; v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232; return pow(max(B*v,0.),vec3(2.2)); }
void main(){ vec2 q=(vUv-uStar)*vec2(uRes.x/uRes.y,1.); float r=length(q)+1e-5; vec2 mq=(vUv-uMoon.xy)*vec2(uRes.x/uRes.y,1.); float in01=uMoon.w*(1.-smoothstep(uMoon.z*.90,uMoon.z*1.0,length(mq))),mk=1.-.95*in01; vec3 c=texture(tCol,vUv).rgb+(texture(tBloom,vUv).rgb*uTone.x+texture(tRay,vUv).rgb*uRayA)*mk;
  if(uStarA>.001){ float an=atan(q.y,q.x),sp=0.; for(int i=0;i<3;i++){ float a=an-.5236-float(i)*1.0472; float k=abs(sin(a))*r; sp+=exp(-k*1150.)*(i==0?1.25:.7)*exp(-r*(i==0?7.5:12.)); } float g=.0020/(r*r+.00010)*.21*(1.-.6*in01*smoothstep(.01,.05,r))+exp(-r*15.)*.26*(1.-.7*in01)+sp*1.35*(1.-.45*in01); float ring=exp(-pow((r-.071)*150.,2.))*.05*uGlare; c+=mix(vec3(1.,.76,.44),vec3(1.,.86,.66),uNight)*(g+ring)*uStarA; }
  c*=uTone.y; c=agx(c); c=pow(c,vec3(uTone.z)); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,uTone.w),0.);
  c*=mix(vec3(.84,.99,1.10),vec3(1.035,1.,.95),smoothstep(.03,.52,l)); vec2 d=vUv-.5; c*=1.-.34*smoothstep(.32,.95,length(d*vec2(1.12,1.)));
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(vec3(.0031308),c)); float gr=h21(gl_FragCoord.xy+fract(uTime)*97.)+h21(gl_FragCoord.xy*1.3+fract(uTime*1.7)*53.)-1.; c+=gr*.011; c=mix(c,uVeilC,uVeil); o=vec4(clamp(c,0.,1.),1.); }`;
    return { uberVS, uberFS, depthFS, blockVS, blockFS, blockDepthFS, bridgeVS, bridgeFS, seaVS, seaFS, fsVS, skyFS, cloudFS, aoFS, compFS, glowVS, glowFS, pillarVS, pillarFS, lineVS, lineFS, merVS, merFS, auroraVS, auroraFS, veilVS, veilFS, fallVS, fallFS, funnelVS, funnelFS, birdVS, birdFS, decalVS, decalFS, outlineVS, outlineFS, downFS, upFS, rayFS, dofFS, finalFS, glsl: { HEAD, HASH, WAVE, SKY, PBR } };
  }

  // ───────────────────────────── 4. World ─────────────────────────────
  const nextFrame = () => new Promise(r => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });

  async function createWorld({ THREE, canvas, zeros, computeExactPsi, residuals = null, spacings = null, reducedMotion = false, portrait = false, quality = 1, onReady = () => {}, onEvent = () => {}, isCancelled = () => false }) {
    const L = makeLayout(portrait), V3 = THREE.Vector3, gammas = zeros.map(z => z.gamma), NZ = gammas.length;
    if (NZ < 2) throw new Error(uiText('world.line.noZeros'));
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    if (!renderer.capabilities.isWebGL2) { renderer.dispose(); throw new Error(uiText('world.line.webgl')); }
    const gl = renderer.getContext();
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) { renderer.dispose(); throw new Error(uiText('world.line.render')); }
    renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
    const lib = makeShaderLib(L), disposables = new Set(), keep = o => { disposables.add(o); return o; };
    let disposed = false, lastYield = performance.now();
    const breathe = async (budget = 11) => { if (performance.now() - lastYield > budget) { await nextFrame(); lastYield = performance.now(); } if (disposed || isCancelled()) throw new Error('cancelled'); };

    const starDir = new V3(0, L.starElev, -1).normalize();
    const sunDir = new V3(L.eclDX, L.starElev + L.eclDY, -1).normalize();
    const sunR = new V3().crossVectors(sunDir, new V3(0, 1, 0)).normalize(), sunU = new V3().crossVectors(sunR, sunDir).normalize();
    // The visible key arrives from the diamond (ring side), lifted a little so decks catch raking light.
    const val = v => ({ value: v });
    const U = {
      uTime: val(0), uNight: val(0), uSunDir: val(sunDir), uKey: val(new V3()), uFogD: val(0.00016), uAlign: val(1), uFlash: val(0), uSR: val(sunR), uSU: val(sunU), uEcl: val(L.eclR),
      uSig: val(0.5), uDet: val(0), uG0: val(gammas[0]), uDissolve: val(0), uFly: val(0), uFlyDir: val(1), uK: val(-1), uRamp: val(0), uPulse: val(0), uGrow: val(0), uShow: val(1),
      uReveal: val(0), uIgnite: val(1), uLampA: val(1), uAur: val(0), uOutline: val(0), uGild: val(0), uLit: val(1), uGlow: val(0), uSpin: val(0), uPxA: val(1000),
      uSwellR: val(0), uSwellA: val(0), uCover: val(1), uFrame: val(0), uSteps: val(112), uLift: val(0),
      /* What the story may hold back: lamps lit so far, faint outlines of the rest, the eclipse, the city, the red line, one warm lantern. Defaults show everything. */
      uLitN: val(200), uGhost: val(0), uEclA: val(1), uRise: val(1), uMerA: val(1), uLan: val(new THREE.Vector4(0, 0, 0, 0)),
      uWaveN: val(200), uPluck: val(-1), uPluckT: val(0), uEra: val(new THREE.Vector4(0.875, 0, 1, 0)), uBell: val(0), uShift: val(new THREE.Vector2()), uFwN: val(new V3(0, 0, -1)), tNoise: val(null), tVol: val(null), tTer: val(null), tProf: val(null), tSpec: val(null), tRays: val(null), tText: val(null), tShadow: val(null), tCS: val(null), uShVP: val(new THREE.Matrix4()),
      uCam: val(new V3()), uFw: val(new V3()), uRt: val(new V3()), uUp: val(new V3()), uNF: val(new THREE.Vector2(1, 1e4)), uTan: val(new THREE.Vector2(1, 1))
    };
    const material = (vs, fs, extra = {}, opts = {}) => {
      const src = vs + fs, uniforms = { ...extra };
      for (const k of Object.keys(U)) if (!(k in uniforms) && new RegExp(`\\b${k}\\b`).test(src)) uniforms[k] = U[k];
      return keep(new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms, ...opts }));
    };
    const glow = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide };

    const scene = new THREE.Scene(), fxScene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false; fxScene.matrixWorldAutoUpdate = false;
    const camera = new THREE.PerspectiveCamera(40, 1.6, 1, 30000); camera.position.fromArray(L.C0);

    // ── textures (all procedural) ──
    const tex2 = (data, w, h, fmt, type, filter, wrap = THREE.ClampToEdgeWrapping) => { const t = keep(new THREE.DataTexture(data, w, h, fmt, type)); t.minFilter = t.magFilter = filter; t.wrapS = t.wrapT = wrap; t.generateMipmaps = false; t.needsUpdate = true; return t; };
    { const S = 256, d = new Uint8Array(S * S * 4), oct = (seed, c0) => { const fs = [c0, c0 / 2, c0 / 4, c0 / 8, c0 / 16].filter(c => c >= 2).map((c, i) => [makeNoise2(S, c, seed + i), Math.pow(0.54, i)]), w = fs.reduce((a, f) => a + f[1], 0); return (x, y) => fs.reduce((a, f) => a + f[0](x, y) * f[1], 0) / w; };
      const a = oct(3, 64), b = oct(19, 32), c = oct(41, 64), e = oct(63, 16);
      for (let y = 0; y < S; y++) { for (let x = 0; x < S; x++) { const o = (y * S + x) * 4, k = v => clamp((v - 0.5) * 1.75 + 0.5, 0, 1) * 255; d[o] = k(a(x, y)); d[o + 1] = k(b(x, y)); d[o + 2] = k(c(x, y)); d[o + 3] = k(e(x, y)); } if (y % 32 === 0) await breathe(); }
      const t = tex2(d, S, S, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter, THREE.RepeatWrapping); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; U.tNoise.value = t; }
    { const S = 64, d = new Uint8Array(S * S * S * 4), R = rng(77);
      const vn = cells => { const g = new Float32Array(cells ** 3).map(() => R()), at = (i, j, k) => g[((k % cells) * cells + (j % cells)) * cells + (i % cells)]; return (x, y, z) => { const u = x * cells, v = y * cells, w = z * cells, i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, c = w - k, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), r = c * c * (3 - 2 * c); return mix(mix(mix(at(i, j, k), at(i + 1, j, k), p), mix(at(i, j + 1, k), at(i + 1, j + 1, k), p), q), mix(mix(at(i, j, k + 1), at(i + 1, j, k + 1), p), mix(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), p), q), r); }; };
      const wo = cells => { const g = new Float32Array(cells ** 3 * 3).map(() => R()); return (x, y, z) => { const u = x * cells, v = y * cells, w = z * cells, i = u | 0, j = v | 0, k = w | 0; let m = 9; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const o = ((((k + c + cells) % cells) * cells + ((j + b + cells) % cells)) * cells + ((i + a + cells) % cells)) * 3, dx = i + a + g[o] - u, dy = j + b + g[o + 1] - v, dz = k + c + g[o + 2] - w, q = dx * dx + dy * dy + dz * dz; if (q < m) m = q; } return 1 - Math.min(1, Math.sqrt(m)); }; };
      const n4 = vn(4), n8 = vn(8), n16 = vn(16), n32 = vn(32), w4 = wo(4), w8 = wo(8), w14 = wo(14), n3 = vn(3), n6 = vn(6);
      for (let z = 0; z < S; z++) { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = ((z * S + y) * S + x) * 4, a = x / S, b = y / S, c = z / S, pf = n4(a, b, c) * 0.5 + n8(a, b, c) * 0.27 + n16(a, b, c) * 0.15 + n32(a, b, c) * 0.08, wf = w4(a, b, c) * 0.62 + w8(a, b, c) * 0.38;
        d[o] = clamp((pf * 0.52 + wf * 0.62 - 0.5) * 1.5 + 0.5, 0, 1) * 255; d[o + 1] = clamp((n3(a, b, c) * 0.62 + n6(a, b, c) * 0.38 - 0.5) * 1.5 + 0.5, 0, 1) * 255; d[o + 2] = clamp((w14(a, b, c) * 0.7 + n32(a, b, c) * 0.4 - 0.5) * 1.5 + 0.5, 0, 1) * 255; d[o + 3] = 255; } await breathe(); }
      const t = keep(new THREE.Data3DTexture(d, S, S, S)); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; U.tVol.value = t; }
    { // corona bearings ← ordinates, mapped linearly onto the full circle
      const S = 2048, d = new Float32Array(S), span = gammas[NZ - 1] - gammas[0] + (gammas[NZ - 1] - gammas[0]) / (NZ - 1);
      gammas.forEach((g, i) => { const c = ((g - gammas[0]) / span) * S, w = 3.2, h = 0.55 + 0.45 * Math.sin(i * 2.4) ** 2; for (let k = -16; k <= 16; k++) { const j = ((Math.round(c) + k) % S + S) % S; d[j] = Math.max(d[j], h * Math.exp(-(((Math.round(c) + k - c) / w) ** 2))); } });
      const h = new Uint16Array(S); for (let i = 0; i < S; i++) h[i] = THREE.DataUtils.toHalfFloat(d[i]); U.tRays.value = tex2(h, S, 1, THREE.RedFormat, THREE.HalfFloatType, THREE.LinearFilter); U.tRays.value.wrapS = THREE.RepeatWrapping; }

    // ── terrain: log(1+|ζ(σ+it)|) evaluated here, zero rows and the σ=1/2 column hit exactly ──
    const report = { terrainMs: 0, zeroResidualMax: 0, blocks: 0, isles: 0, triangles: 0, buildMs: 0, initMs: performance.now() };
    { const nS = 113, nT = 2048, sg = Array.from({ length: nS }, (_, i) => L.sigmaMin + i / 64), row = makeZetaRow(sg, L.tMax), h = new Uint16Array(nS * nT); const t0 = performance.now();
      for (let j = 0; j < nT; j++) { const t = L.tMin + ((L.tMax - L.tMin) * (j + 0.5)) / nT, r = row(t); for (let i = 0; i < nS; i++) h[j * nS + i] = THREE.DataUtils.toHalfFloat(Math.log1p(Math.hypot(r.re[i], r.im[i]))); if (j % 24 === 0) await breathe(); }
      U.tTer.value = tex2(h, nS, nT, THREE.RedFormat, THREE.HalfFloatType, THREE.LinearFilter); await breathe();
      const cols = []; for (let i = 0; i <= 56; i++) cols.push(L.sigmaMin + i / 32); const rows = []; for (let t = 9; t <= 243; t += 0.6) rows.push(t); for (const g of gammas) for (const e of [-0.32, -0.12, 0, 0.12, 0.32]) rows.push(g + e); rows.sort((a, b) => a - b);
      const rr = makeZetaRow(cols, L.tMax), nC = cols.length, P = new Float32Array(rows.length * nC * 3), S = new Float32Array(rows.length * nC * 3), I = [];
      const gs = new Set(gammas);
      for (let j = 0; j < rows.length; j++) { const t = rows[j], r = rr(t); for (let i = 0; i < nC; i++) { const o = (j * nC + i) * 3, v = Math.log1p(Math.hypot(r.re[i], r.im[i])); if (gs.has(t) && cols[i] === 0.5) report.zeroResidualMax = Math.max(report.zeroResidualMax, v); P[o] = (cols[i] - 0.5) * L.WS; P[o + 1] = v * L.VS; P[o + 2] = -t * L.G1; S[o] = cols[i]; S[o + 1] = t; S[o + 2] = v; if (i && j) { const a = (j - 1) * nC + i - 1; I.push(a, a + 1, a + nC, a + 1, a + nC + 1, a + nC); } } if (j % 24 === 0) await breathe(); }
      const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 3)); g.setIndex(I);
      const sea = material(lib.seaVS, lib.seaFS, {}, { side: THREE.DoubleSide }), ms = new THREE.Mesh(g, sea); ms.frustumCulled = false; ms.name = 'zeta-terrain'; scene.add(ms);
      const w = 24000, y = Math.log(2) * L.VS * 0.72, q = keep(new THREE.BufferGeometry()); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-w, y - 22, w, w, y - 22, w, w, y - 22, -w, -w, y - 22, -w]), 3)); q.setAttribute('aS', new THREE.BufferAttribute(new Float32Array([-9, 0, 0.7, -9, 0, 0.7, -9, 0, 0.7, -9, 0, 0.7]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); const m2 = new THREE.Mesh(q, sea); m2.frustumCulled = false; scene.add(m2);
      report.terrainMs = Math.round(performance.now() - t0); }

    // ── staircase profile: columns aligned to the jumps ──
    const isles = jumpsFromPsi(computeExactPsi, L.x1); isles.forEach(j => { j.s = L.depthOf(j.x); j.gate = j.x === 19; });
    const colX = [], colW = [], colIsle = []; isles.forEach((j, k) => { const n = Math.max(9, Math.round((j.x1 - j.x) * 11)); for (let i = 0; i < n; i++) { colX.push(j.x + ((i + 0.5) * (j.x1 - j.x)) / n); colW.push((j.x1 - j.x) / n); colIsle.push(k); } });
    const NC = colX.length, exact = new Float64Array(NC).map((_, i) => isles[colIsle[i]].psi), baseP = new Float64Array(NC).map((_, i) => smoothBase(colX[i]));
    const partial = new Float64Array(NC), profile = new Float32Array(NC); let partialK = 0; partial.set(baseP);
    /* Live partial sums: every step adds (or removes) exactly one genuine explicit-formula term. */
    function setPartialSum(k) {
      const n = Math.min(NZ, Math.floor(k)), fr = k - n;
      if (n < partialK) { partial.set(baseP); partialK = 0; }
      while (partialK < n) { const g = gammas[partialK++]; for (let i = 0; i < NC; i++) partial[i] -= waveTerm(colX[i], g); }
      for (let i = 0; i < NC; i++) profile[i] = partial[i] - (fr > 0 && n < NZ ? fr * waveTerm(colX[i], gammas[n]) : 0);
    }
    const profTex = tex2(profile, NC, 1, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter); U.tProf.value = profTex;
    const setExact = () => { for (let i = 0; i < NC; i++) profile[i] = exact[i]; profTex.needsUpdate = true; }; setExact();

    // ── number plates ──
    { const S = 1536, N = 6, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), q = S / N; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const serif = 'Didot,"Bodoni 72","Times New Roman",Georgia,"Songti SC",serif';
      const cell = (i, fn) => { g.save(); g.beginPath(); g.rect((i % N) * q, Math.floor(i / N) * q, q, q); g.clip(); g.translate((i % N + 0.5) * q, (Math.floor(i / N) + 0.5) * q); fn(); g.restore(); };
      isles.forEach((j, i) => cell(i, () => { g.lineWidth = 3; g.beginPath(); g.arc(0, 0, q * 0.45, 0, TAU); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, q * 0.415, 0, TAU); g.stroke(); const pw = j.power > 1; g.font = `700 ${q * 0.44}px ${serif}`; g.fillText(String(j.x), 0, pw ? -q * 0.05 : q * 0.02); if (pw) { g.font = `600 ${q * 0.135}px ${serif}`; g.fillText(String(j.prime), -q * 0.03, q * 0.26); g.font = `600 ${q * 0.09}px ${serif}`; g.fillText(String(j.power), q * 0.045, q * 0.215); } }));
      ['σ=0', '½', '⅞', 'σ=1'].forEach((t, i) => cell(26 + i, () => { g.lineWidth = 3; g.strokeRect(-q * 0.42, -q * 0.3, q * 0.84, q * 0.6); g.font = `600 ${q * (t.length > 1 ? 0.27 : 0.42)}px ${serif}`; g.fillText(t, 0, q * 0.02); }));
      g.filter = 'blur(1.4px)'; const t = keep(new THREE.CanvasTexture(c)); t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.flipY = false; U.tText.value = t; U.textN = N; }
    const decalGeo = list => { const P = [], N = [], Q = [], I = []; for (const d of list) { const b = P.length / 3, h = d.w / 2, n = 6, cx = d.idx % n, cy = Math.floor(d.idx / n); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...d.pt(a * h, c * h)); N.push(...d.n); Q.push((cx + 0.5 + a * 0.485) / n, (cy + 0.5 - c * 0.485) / n); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aN3', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); return g; };
    const decalOpts = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

    // ── islands ──
    const templates = makeTemplates(THREE); for (const pair of Object.values(templates)) pair.forEach(keep);
    const instGeo = (tpl, list) => { const g = keep(new THREE.InstancedBufferGeometry()); g.index = tpl.index; for (const k of ['position', 'aN', 'aM']) g.setAttribute(k, tpl.getAttribute(k)); const p = new Float32Array(list.length * 4), s = new Float32Array(list.length * 4); list.forEach((q, i) => { p.set([q[0], q[1], q[2], q[3]], i * 4); s.set([q[4], q[5], q[6], q[7]], i * 4); }); g.setAttribute('iP', new THREE.InstancedBufferAttribute(p, 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = list.length; return g; };
    const shTile = 1024, shGrid = 5, shRT = keep(new THREE.WebGLRenderTarget(shTile * shGrid, shTile * shGrid, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: true, stencilBuffer: false }));
    shRT.depthTexture = keep(new THREE.DepthTexture(shTile * shGrid, shTile * shGrid, THREE.UnsignedIntType)); shRT.depthTexture.minFilter = shRT.depthTexture.magFilter = THREE.NearestFilter; U.tShadow.value = shRT.depthTexture;
    const uber = (inst, extra) => material(lib.uberVS(inst ? '#define INST\n' : '', false), lib.uberFS, extra, { side: THREE.DoubleSide }), uberDepth = (inst, extra) => material(lib.uberVS(inst ? '#define INST\n' : '', true), lib.depthFS, extra, { side: THREE.DoubleSide });
    const tBuild = performance.now();
    for (let k = 0; k < isles.length; k++) {
      const j = isles[k], b = buildIsle(k, j, L, 62), grp = new THREE.Group(), s = j.s; Object.assign(j, { info: b, group: grp });
      grp.name = `isle-${j.x}`; grp.scale.setScalar(s); grp.position.set(L.C0[0] * (1 - s), L.C0[1] * (1 - s), L.C0[2] * (1 - s)); grp.updateMatrixWorld(true);
      const toW = p => new V3(p[0], p[1], p[2]).applyMatrix4(grp.matrixWorld);
      j.uni = { uIsleS: val(s), uFogS: val(1), uShM: val(new THREE.Matrix4()), uTile: val(new THREE.Vector4((k % shGrid) / shGrid, Math.floor(k / shGrid) / shGrid, 1 / shGrid, 1 / shGrid)), uHasSh: val(0), uSpin: val(0), uBell: val(0) };
      j.mats = []; j.parts = [];
      const mesh = (geo, inst, extra = {}) => { const e = { ...j.uni, ...extra }, m = new THREE.Mesh(geo, uber(inst, e)); m.userData.depth = uberDepth(inst, e); m.userData.main = m.material; m.frustumCulled = !inst; grp.add(m); j.parts.push(m); return m; };
      if (j.x === 43) CriticalLine.places?.buildObservatory(b.builder, L, s);
      const geo = keep(b.builder.finish(THREE)); report.triangles += geo.index.count / 3; mesh(geo, false);
      j.lod = [];
      for (const [type, list] of Object.entries(b.inst)) { if (!list.length) continue; const [hi, lo] = templates[type], gh = instGeo(hi, list), m = mesh(gh, true, type === 'ring' ? { uSpin: val(0.10) } : {}); const gl_ = hi === lo ? gh : instGeo(lo, list); report.triangles += (hi.index.count / 3) * list.length; j.lod.push({ m, gh, gl: gl_, n: list.length, small: type === 'figure' || type === 'lantern' }); }
      const dl = b.decals.map(d => ({ ...d, pt: (a, c) => b.wp([d.p[0] + d.u[0] * a + d.v[0] * c, d.p[1] + d.u[1] * a + d.v[1] * c, d.p[2] + d.u[2] * a + d.v[2] * c]) }));
      const dm = new THREE.Mesh(decalGeo(dl), material(lib.decalVS, lib.decalFS, { uFogS: j.uni.uFogS }, { ...decalOpts, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); dm.renderOrder = 5; grp.add(dm); j.decal = dm;
      { const P = [], Q = [], I = []; for (const f of b.falls) { const n = 18, o = P.length / 3, h = f.y0 - f.y1; for (let i = 0; i <= n; i++) { const v = i / n, out = Math.sqrt(v) * Math.min(12, h * 0.12), w = f.w * (1 + v * 0.9); for (const e of [-1, 1]) { P.push(...b.wp([f.x + f.dir[0] * out + (f.dir[1] ? (e * w) / 2 : 0), f.y0 - h * v, f.z + f.dir[1] * out + (f.dir[0] ? (e * w) / 2 : 0)])); Q.push(e / 2, v); } if (i) { const a = o + i * 2; I.push(a - 2, a - 1, a, a - 1, a + 1, a); } } } const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); const fm = new THREE.Mesh(g, material(lib.fallVS, lib.fallFS, { uFogS: j.uni.uFogS }, glow)); fm.matrixAutoUpdate = false; fm.matrixWorld.copy(grp.matrixWorld); fm.matrixWorldAutoUpdate = false; fxScene.add(fm); j.fall = fm; }
      j.world = toW(b.center); j.plazaW = toW(b.plaza); j.standP = toW(b.stand.p); j.standL = toW(b.stand.l); j.hub = toW(b.gate ? b.gate.mid : b.wp([b.cx, b.Yd + b.H * 0.3, -b.Lc - (b.Ld - b.Lc) * 0.45])); j.orbitR = 1.15 * Math.max(b.W, b.Ld, b.H * 1.05) * j.s; j.radius = 0.62 * Math.hypot(b.W, b.Ld, b.H * 1.5) * s; j.boxTop = toW(b.wp([b.cx, b.T, -b.Ld / 2])).y;
      if (b.gate) j.gateW = Object.fromEntries(Object.entries(b.gate).map(([n, p]) => [n, toW(p)]));
      grp.traverse(o => { o.updateMatrix(); }); grp.updateMatrixWorld(true); scene.add(grp); await breathe();
    }
    report.buildMs = Math.round(performance.now() - tBuild); report.isles = isles.length;

    // long island shadows on the cloud deck, drawn once from the real footprints
    { const c = document.createElement('canvas'); c.width = 1100; c.height = 1000; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1100, 1000); const px = (x, z) => [(x / 11000 + 0.5) * 1100, ((z + 8200) / 10000) * 1000]; g.filter = 'blur(2.2px)'; g.fillStyle = 'rgba(8,8,8,.93)';
      for (const j of isles) { const s = j.s, b = j.info, x0 = b.X0 * s, x1 = b.X1 * s, z0 = -L.D0 * s, f = 1 + b.Ld * 0.3 / L.D0, len = Math.max(0, j.boxTop - 60) / Math.tan(Math.asin(sunDir.y)), ox = -sunDir.x / Math.hypot(sunDir.x, sunDir.z) * len, oz = -sunDir.z / Math.hypot(sunDir.x, sunDir.z) * len; g.beginPath(); [[x0 * f, z0 * f], [x0 * f + ox, z0 * f + oz], [x1 * f + ox, z0 * f + oz], [x1 * f, z0 * f]].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...px(...p))); g.fill(); }
      const t = keep(new THREE.CanvasTexture(c)); t.flipY = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; U.tCS.value = t; }

    /* The city can wait below the clouds and come up island by island, left to right (the same curve as in blockVS). */
    let riseNow = 1; const DROP = L.rise + 60 * L.b + 80;
    function setRise(v) { v = clamp(v, 0, 1); U.uRise.value = v; if (v === riseNow) return; riseNow = v; for (const j of isles) { const u = sstep(0, 1, clamp(v * 1.6 - ((j.x - 2) / 58) * 0.6, 0, 1)), on = u > 0.002; j.group.visible = j.fall.visible = on; if (!on) continue; j.group.position.y = L.C0[1] * (1 - j.s) - (1 - u) * DROP * j.s; j.group.updateMatrix(); j.group.updateMatrixWorld(true); j.fall.matrixWorld.copy(j.group.matrixWorld); } }

    // rolling shadow atlas: one tile per island, light direction shared by all (homotheties keep angles)
    const lightDir = new V3(), shCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); let shCursor = 0, shDirty = isles.length;
    /* What a flight has to clear: the real masonry of each island seen from straight above, once, as a small height map (grown by one cell). */
    const HM = 320;
    async function bakeHeights() {
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), rt = new THREE.WebGLRenderTarget(HM, HM, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), px = new Uint8Array(HM * HM * 4);
      for (const j of isles) {
        const i = j.info, s = j.s, f = 1 + i.Ld / L.D0, m = 6 + 3 * i.m * s, x0 = Math.min(i.X0, i.X0 * f) * s - m, x1 = Math.max(i.X1, i.X1 * f) * s + m, z0 = -(L.D0 + i.Ld) * s - m, z1 = -L.D0 * s + m, top = j.boxTop + 400 * s;
        cam.left = (x0 - x1) / 2; cam.right = (x1 - x0) / 2; cam.top = (z1 - z0) / 2; cam.bottom = (z0 - z1) / 2; cam.near = 0; cam.far = top + 800; cam.position.set((x0 + x1) / 2, top, (z0 + z1) / 2); cam.up.set(0, 0, -1); cam.lookAt((x0 + x1) / 2, 0, (z0 + z1) / 2); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); U.uShVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
        const vis = j.decal.visible; j.decal.visible = false; for (const l of j.lod) { l.m.visible = true; l.m.geometry.instanceCount = l.n; } for (const p of j.parts) p.material = p.userData.depth;
        renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(true, true, false); renderer.render(j.group, cam); for (const p of j.parts) p.material = p.userData.main; j.decal.visible = vis;
        renderer.readRenderTargetPixels(rt, 0, 0, HM, HM, px); const raw = new Float32Array(HM * HM), grown = new Float32Array(HM * HM); for (let k = 0; k < raw.length; k++) raw[k] = px[k * 4] > 100 ? ((px[k * 4 + 1] + px[k * 4 + 2] / 255) / 255) * 6500 - 500 : -1e4;
        for (let r = 0; r < HM; r++) for (let q = 0; q < HM; q++) { let v = -1e4; for (let a = Math.max(0, r - 1); a <= Math.min(HM - 1, r + 1); a++) for (let b = Math.max(0, q - 1); b <= Math.min(HM - 1, q + 1); b++) v = Math.max(v, raw[a * HM + b]); grown[r * HM + q] = v; }
        // the same map spread sideways by about eleven units: flying lower than this is allowed, but feels like scraping past a wall
        const rx = Math.ceil((11 / (x1 - x0)) * HM), rz = Math.ceil((11 / (z1 - z0)) * HM), half = new Float32Array(HM * HM), wide = new Float32Array(HM * HM);
        for (let r = 0; r < HM; r++) for (let q = 0; q < HM; q++) { let v = -1e4; for (let b = Math.max(0, q - rx), e = Math.min(HM - 1, q + rx); b <= e; b++) v = Math.max(v, grown[r * HM + b]); half[r * HM + q] = v; }
        for (let r = 0; r < HM; r++) for (let q = 0; q < HM; q++) { let v = -1e4; for (let a = Math.max(0, r - rz), e = Math.min(HM - 1, r + rz); a <= e; a++) v = Math.max(v, half[a * HM + q]); wide[r * HM + q] = v; }
        j.heights = { x0, x1, z0, z1, h: grown, wide }; renderer.setRenderTarget(null); if (isles.indexOf(j) % 4 === 3) await breathe();
      }
      renderer.setRenderTarget(null); rt.dispose();
    }
    const heightAt = (x, z, map = 'h') => { let v = -1e4; for (const j of isles) { const q = j.heights; if (!q || x <= q.x0 || x >= q.x1 || z <= q.z0 || z >= q.z1) continue; v = Math.max(v, q[map][Math.floor(((q.z1 - z) / (q.z1 - q.z0)) * HM) * HM + Math.floor(((x - q.x0) / (q.x1 - q.x0)) * HM)]); } return v; };
    function bakeShadow(k) {
      const j = isles[k], b = j.info, s = j.s, r = Math.max(b.W, b.H * 1.25, b.Ld) * 0.66 * s; shCam.left = shCam.bottom = -r; shCam.right = shCam.top = r; shCam.near = 0; shCam.far = r * 5;
      const c = j.world; shCam.position.copy(c).addScaledVector(lightDir, r * 2.4); shCam.up.set(0, 1, 0); shCam.lookAt(c); shCam.updateMatrixWorld(true); shCam.updateProjectionMatrix();
      const m = j.uni.uShM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse); U.uShVP.value.copy(m);
      const vis = j.decal.visible; j.decal.visible = false; for (const p of j.parts) p.material = p.userData.depth;
      shRT.viewport.set((k % shGrid) * shTile, Math.floor(k / shGrid) * shTile, shTile, shTile); shRT.scissor.copy(shRT.viewport); shRT.scissorTest = true;
      renderer.setRenderTarget(shRT); renderer.setClearColor(0xffffff, 1); renderer.clear(true, true, false); renderer.render(j.group, shCam);
      for (const p of j.parts) p.material = p.userData.main; j.decal.visible = vis; j.uni.uHasSh.value = 1;
    }

    // ── crown prisms ──
    const ROWS = 10; let blockMesh;
    { const n = NC * ROWS, A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4), R = rng(1859), per = Math.ceil(n / NZ);
      for (let c = 0; c < NC; c++) { const j = isles[colIsle[c]], Lc = clamp((j.x1 - j.x) * L.a * 0.3, 9, 22), rd = Lc / ROWS; for (let r = 0; r < ROWS; r++) { const i = c * ROWS + r, br = i % NZ, seg = Math.floor(i / NZ); A.set([c, r / ROWS, j.s, colX[c]], i * 4); B.set([gammas[br], gammas[br] * L.G1, 2 * Math.pow(30, clamp((seg + 0.5) / per, 0, 1)), br === 0 ? 1 : 0], i * 4); C.set([colW[c], rd, (r + 0.5) * rd, R()], i * 4); } }
      const box = new THREE.BoxGeometry(2, 2, 2), g = keep(new THREE.InstancedBufferGeometry()); g.index = box.index; g.setAttribute('position', box.getAttribute('position')); g.setAttribute('aNn', box.getAttribute('normal')); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4)); g.instanceCount = n;
      blockMesh = new THREE.Mesh(g, material(lib.blockVS(false), lib.blockFS)); blockMesh.userData = { main: blockMesh.material, depth: material(lib.blockVS(true), lib.blockDepthFS), A, B, C }; blockMesh.frustumCulled = false; scene.add(blockMesh); report.blocks = n; report.triangles += n * 12; }
    await breathe();

    // ── 100 wave bridges, sampled in ln x with resolution ∝ γ ──
    const ig = (list, extra = []) => new Float32Array([...list.flatMap(i => [gammas[i], gammas[i] * L.G1, i / (NZ - 1)]), ...extra]);
    const partner = [gammas[0], gammas[0] * L.G1, 2];
    { const secs = [[-1, 0, 1, 0, 0, 1, 0], [1, 0.34, 1, -1, 1, 0, 1], [-1, 0.34, -1, -1, 1, 0, -1], [-0.8, -0.16, 0.8, -0.16, 2, -1, 0], [0.86, 0.34, 0.86, 0, 3, 0, -1], [-0.86, 0.34, -0.86, 0, 3, 0, 1], [0.86, 0.34, 1, 0.34, 4, 1, 0], [-1, 0.34, -0.86, 0.34, 4, 1, 0]];
      const groups = [[0, 6, 420], [6, 24, 560], [24, 56, 760], [56, 100, 1024]]; const mat = material(lib.bridgeVS, lib.bridgeFS, {}, { side: THREE.DoubleSide });
      for (const [a, b, steps] of groups) { const n = secs.length * 2 * (steps + 1), Bq = new Float32Array(n * 4), O = new Float32Array(n * 2), I = []; let v = 0; for (const [z0, y0, z1, y1, ty, ny, nz] of secs) { const st = v; for (let i = 0; i <= steps; i++) for (const [z, y] of [[z0, y0], [z1, y1]]) { Bq.set([i / steps, ty, ny, nz], v * 4); O.set([z, y], v * 2); v++; } for (let i = 0; i < steps; i++) { const q = st + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
        const g = keep(new THREE.InstancedBufferGeometry()); g.setAttribute('aB', new THREE.BufferAttribute(Bq, 4)); g.setAttribute('aO', new THREE.BufferAttribute(O, 2)); g.setIndex(I); const ids = []; for (let i = a; i < Math.min(b, NZ); i++) ids.push(i); g.setAttribute('iG', new THREE.InstancedBufferAttribute(ig(ids), 3)); g.instanceCount = ids.length; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = 'bridges'; scene.add(m); report.triangles += (I.length / 3) * ids.length; await breathe(); } }

    // ── lamps, armillary sphere, light shafts, cables, meridian ──
    const all = [...Array(NZ).keys()];
    const lampG = keep(new THREE.InstancedBufferGeometry()); { const s = new THREE.IcosahedronGeometry(1, 3); lampG.setAttribute('position', s.getAttribute('position')); lampG.setAttribute('iG', new THREE.InstancedBufferAttribute(ig(all, partner), 3)); lampG.instanceCount = NZ + 1; }
    const lampVS = lib.glowVS.replace(/in vec2 aQ;[\s\S]*$/, '') + `in vec3 position; in vec3 iG; out vec3 vP,vN; flat out float vF,vG; void main(){ vG=litOf(iG.z); vec3 c=lampAt(iG); float first=(iG.z<.001||iG.z>1.5)?1.:0.; float r=mix(2.5,3.3,first); if(iG.z>1.5) r*=uDet; vP=c+position*r; vN=position; vF=first; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); if(vG<=0.&&uGhost<=0.) gl_Position=vec4(2.,2.,2.,1.); }`;
    const lampFS = `precision highp float; precision highp sampler2D; in vec3 vP,vN; flat in float vF,vG; out vec4 o; uniform vec3 cameraPosition; uniform float uDet,uTime,uIgnite,uGhost; uniform sampler2D tNoise; void main(){ vec3 V=normalize(cameraPosition-vP); float f=max(dot(normalize(vN),V),0.); float n=texture(tNoise,vN.xy*.6+vN.z*.4+uTime*.01).r*texture(tNoise,vN.zy*1.3-uTime*.013).r; vec3 c=mix(vec3(3.6,1.7,.52),vec3(7.4,5.1,2.5),pow(f,.7))*(.72+1.1*n); c=mix(c,c*vec3(1.05,.34,.18),uDet*vF*.8); c*=mix(.30,1.,smoothstep(20.,190.,length(cameraPosition-vP))); c*=mix(1.,.65+.7*uIgnite,vF); c=mix(vec3(.010,.016,.028)+vec3(.13,.18,.26)*pow(1.-f,2.)*uGhost,c,vG); o=vec4(c,1.); }`;
    const lamps = new THREE.Mesh(lampG, material(lampVS, lampFS)); lamps.frustumCulled = false; scene.add(lamps);
    const armGeo = keep((() => { const b = makeBuilder(); b.part(M.BRASS, 0.5, () => { b.torus(0, 0, 0, 1, 0.017, 84, 6); }); b.part(M.BRASS, 0.9, () => { for (let i = 0; i < 72; i++) b.at(0, 0, 0, 0, 1, () => { const a = (i / 72) * TAU, q = i % 6 ? 0.03 : 0.075, c = Math.cos(a), s = Math.sin(a); b.quad([c * (1 - q), s * (1 - q), 0.004], [c, s, 0.004], [c * 1 - s * 0.012, s * 1 + c * 0.012, 0.004], [c * (1 - q) - s * 0.012, s * (1 - q) + c * 0.012, 0.004], 0, 0, 1); }); }); b.part(M.BRONZE, 0.4, () => { for (const a of [0, Math.PI]) b.lathe(Math.cos(a) * 1.0, Math.sin(a), 0, [[0.03, -0.06], [0.045, 0], [0.03, 0.06]], 8); }); return b.finish(THREE); })());
    const arm = []; { const m = uber(false, { uIsleS: val(0), uFogS: val(1), uHasSh: val(0), uShM: val(new THREE.Matrix4()), uTile: val(new THREE.Vector4()), uGlow: val(0.12), uSpin: val(0) }); for (let q = 0; q < 2; q++) for (let i = 0; i < 5; i++) { const ms = new THREE.Mesh(armGeo, m); ms.userData = { q, i, r: 4.5 + i * 1.28 }; arm.push(ms); scene.add(ms); } }
    const quadStrip = (seg, attrs) => { const g = keep(new THREE.InstancedBufferGeometry()), Q = [], I = []; for (let i = 0; i <= seg; i++) { Q.push(-1, -1 + (2 * i) / seg, 1, -1 + (2 * i) / seg); if (i) { const a = i * 2; I.push(a - 2, a - 1, a, a - 1, a + 1, a); } } g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); for (const [k, a, n] of attrs) { g.setAttribute(k, new THREE.InstancedBufferAttribute(a, n)); g.instanceCount = a.length / n; } return g; };
    const addFx = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; fxScene.add(m); return m; };
    addFx(quadStrip(10, [['iG', ig(all), 3]]), material(lib.pillarVS, lib.pillarFS, {}, glow), 2);
    { const g = keep(new THREE.BufferGeometry()), G = [], T = []; const offs = [-250, -170, -105, -58, -26, 26, 58, 105, 170, 250]; for (const i of all) for (const o of offs) for (const t of [0, 1]) { G.push(gammas[i], gammas[i] * L.G1, i / (NZ - 1)); T.push(t, o * Math.pow(gammas[i] / 40, 0.4)); } g.setAttribute('iG', new THREE.Float32BufferAttribute(G, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); const m = new THREE.LineSegments(g, material(lib.lineVS, lib.lineFS, {}, glow)); m.frustumCulled = false; m.renderOrder = 2; fxScene.add(m); }
    { const g = keep(new THREE.BufferGeometry()), Q = [], I = []; for (let i = 0; i <= 64; i++) { Q.push(-1, i / 64, 1, i / 64); if (i) { const a = i * 2; I.push(a - 2, a - 1, a, a - 1, a + 1, a); } } g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); const A = new V3(...L.lampPos(gammas[0])), B = new V3(...L.lampPos(gammas[NZ - 1] + 8)); A.z -= 4; addFx(g, material(lib.merVS, lib.merFS, { uA: val(A), uB: val(B) }, glow), 3); }
    addFx(quadStrip(1, [['iG', ig(all, partner), 3]]), material(lib.glowVS, lib.glowFS, {}, glow), 6);
    { const g = keep(new THREE.InstancedBufferGeometry()), Q = [], I = [], nu = 22, nv = 7; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { Q.push(i / nu, j / nv); if (i && j) { const a = (j - 1) * (nu + 1) + i - 1; I.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } } g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); g.setAttribute('iG', new THREE.InstancedBufferAttribute(ig(all), 3)); g.instanceCount = NZ; addFx(g, material(lib.funnelVS, lib.funnelFS, {}, glow), 1); }
    { const g = keep(new THREE.BufferGeometry()), Q = [], I = []; for (let i = 0; i <= 160; i++) { Q.push(i / 160, 0, i / 160, 1); if (i) { const a = i * 2; I.push(a - 2, a - 1, a, a - 1, a + 1, a); } } g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); addFx(g, material(lib.veilVS, lib.veilFS, {}, glow), 4); }
    // prime aurora
    const specXs = new Float64Array(2048).map((_, i) => 1.5 + (58.8 * i) / 2047), cosT = new Float32Array(NZ * 2048), specH = new Uint16Array(2048), specTex = tex2(specH, 2048, 1, THREE.RedFormat, THREE.HalfFloatType, THREE.LinearFilter); let specK = -1; U.tSpec.value = specTex;
    for (let i = 0; i < NZ; i++) { for (let j = 0; j < 2048; j++) cosT[i * 2048 + j] = Math.cos(gammas[i] * Math.log(specXs[j])); if (i % 20 === 0) await breathe(); }
    function setSpectrum(K) { K = Math.round(clamp(K, 0, NZ)); if (K === specK) return; specK = K; const s = primeSpectrum(specXs, gammas, K, cosT), norm = 1 / Math.max(3, 0.155 * K); for (let j = 0; j < 2048; j++) specH[j] = THREE.DataUtils.toHalfFloat(Math.max(0, s[j] * norm)); specTex.needsUpdate = true; }
    setSpectrum(NZ);
    { const A = [], I = []; isles.forEach(j => { const x0 = j.x - 0.5, x1 = Math.max(j.x1 - 0.5, j.x + 0.5), b = A.length / 4; for (const [x, y] of [[x0, 0], [x1, 0], [x1, 1], [x0, 1]]) A.push(x, y, j.psi, j.s); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }); const g = keep(new THREE.BufferGeometry()); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); addFx(g, material(lib.auroraVS, lib.auroraFS, {}, glow), 5); }
    // true ψ(x), brass hairline at every island's own depth
    { const E = [], F = [], I = [], seg = (a, b) => { const o = E.length / 3; for (const [p, q, s] of [[a, b, 1], [a, b, -1], [b, a, -1], [b, a, 1]]) { E.push(...p); F.push(...q, s); } I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }; isles.forEach((j, k) => { const P = (x, y) => L.homothety(L.stepRef(x, y), j.s * 0.9995); seg(P(j.x, j.prev), P(j.x, j.psi)); const n = Math.ceil((j.x1 - j.x) * 2); for (let i = 0; i < n; i++) seg(P(mix(j.x, j.x1, i / n), j.psi), P(mix(j.x, j.x1, (i + 1) / n), j.psi)); }); const g = keep(new THREE.BufferGeometry()); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 4)); g.setIndex(I); addFx(g, material(lib.outlineVS, lib.outlineFS, {}, glow), 7); }
    await breathe();

    // ── sea-borne σ gauge, lantern boats, birds, the lit window ──
    const flat = { uIsleS: val(-1), uFogS: val(1), uHasSh: val(0), uShM: val(new THREE.Matrix4()), uTile: val(new THREE.Vector4()), uSpin: val(0) };
    const extras = []; // gauges, boats and birds: scenery a story may ask to leave the stage
    { const b = makeBuilder(), dl = []; for (const t of [16.6, 27.7, 45.6, 81, 141, 214]) { const d = t * L.G1, k = Math.pow(d / 400, 0.6), y = 62; b.part(M.BRASS, 0.5, () => b.box(-0.5 * L.WS, y - 0.5 * k, -d - 0.5 * k, 0.5 * L.WS, y + 0.5 * k, -d + 0.5 * k, 1, 1, true)); for (let i = 0; i <= 32; i++) b.part(M.BRASS, 0.6, () => { const x = (i / 32 - 0.5) * L.WS, h = (i % 4 ? 1.3 : 2.6) * k; b.box(x - 0.14 * k, y, -d - 0.2 * k, x + 0.14 * k, y + h, -d + 0.2 * k); });
      [[0, 26], [0.5, 27], [0.875, 28], [1, 29]].forEach(([sg, id]) => { const x = (sg - 0.5) * L.WS, w = 5.4 * k; b.part(sg === 0.5 ? M.RED : M.BRONZE, 0.5, () => b.box(x - w, y - w * 1.5, -d - 0.6 * k, x + w, y - w * 0.1, -d + 0.6 * k, 0.9, 1, true)); b.part(M.WALNUT, 0.5, () => b.lathe(x, y - w * 1.5, -d, [[0.8 * k, 0], [0.5 * k, -60]], 8)); for (const n of [1, -1]) dl.push({ idx: id, w: w * 1.9, n: [0, 0, n], pt: (a, c) => [x + a * n, y - w * 0.8 + c, -d + n * 0.72 * k] }); }); }
      const ms = new THREE.Mesh(keep(b.finish(THREE)), uber(false, flat)); ms.frustumCulled = false; scene.add(ms); extras.push(ms); const dm = new THREE.Mesh(decalGeo(dl), material(lib.decalVS, lib.decalFS, { uFogS: flat.uFogS, uDissolve: val(0), uDet: val(0) }, decalOpts)); dm.frustumCulled = false; dm.renderOrder = 6; scene.add(dm); extras.push(dm); }
    let boatP, boatGeo; const NB = 46, boatSeed = [];
    { const b = makeBuilder(); b.part(M.WALNUT, 0.5, () => { const pr = [[-1, 0.42, 0.0], [-0.7, 0.18, 0.3], [0, 0.05, 0.4], [0.7, 0.18, 0.3], [1, 0.5, 0.0]]; for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const [x0, y0, w0] = pr[i], [x1, y1, w1] = pr[i + 1]; b.quad([x0, y0 - 0.22, 0], [x1, y1 - 0.22, 0], [x1, y1 + 0.12, sd * w1], [x0, y0 + 0.12, sd * w0], 0, -0.3, sd, 0.6, 1); } }); b.part(M.WALNUT, 0.4, () => b.lathe(0, 0, 0, [[0.03, 0], [0.018, 2.1]], 5)); b.part(M.STONE, 0.95, () => { const q = [[0, 2.0, 0], [0.1, 0.55, 0.5], [0.1, 0.55, -0.5]]; const i = b.vert(...q[0], 1, 0, 0), k = b.vert(...q[1], 1, 0, 0), l = b.vert(...q[2], 1, 0, 0); b.tri(i, k, l); }); b.part(M.LIGHT, 1, () => b.lathe(0.86, 0.95, 0, [[0.02, -0.13], [0.11, -0.05], [0.11, 0.05], [0.02, 0.13]], 7));
      const R = rng(404), list = []; for (let i = 0; i < NB; i++) { boatSeed.push([R(), R(), R(), R()]); const k = 3.4 + 2.2 * R(); list.push([0, 0, 0, 0, k, k, k, R()]); } const tpl = keep(b.finish(THREE)); boatGeo = instGeo(tpl, list); boatP = boatGeo.getAttribute('iP'); boatP.setUsage(THREE.DynamicDrawUsage); const m = new THREE.Mesh(boatGeo, uber(true, flat)); m.frustumCulled = false; scene.add(m); extras.push(m); }
    function moveBoats(t) { for (let i = 0; i < NB; i++) { const [a, b, c, d] = boatSeed[i], w = t * (0.0035 + 0.003 * d) + a * TAU, sd = b < 0.5 ? -1 : 1, rx = 190 + 900 * b * (0.4 + c), z = -230 - 3300 * Math.pow(c, 1.4) + Math.sin(w) * 260, x = sd * rx * (0.55 + c * 0.9) + Math.cos(w * 1.3) * 150, y = 60 + 5 * Math.sin(t * 0.35 + a * 9) + 8 * c; boatP.setXYZW(i, x, y, z, Math.atan2(Math.cos(w) * 260, -Math.sin(w * 1.3) * 195)); } boatP.needsUpdate = true; }
    { const R = rng(52), n = 132, F = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const k = Math.floor(i / 12), r = rng(900 + k); F.set([r(), r(), r(), r()], i * 4); } const g = keep(new THREE.InstancedBufferGeometry()); g.setAttribute('aW', new THREE.Float32BufferAttribute([0, 0, 0.35, 1, 0, 0.02, 0, 0, -0.3, 0, 0, 0.35, 0, 0, -0.3, -1, 0, 0.02], 3)); g.setAttribute('iF', new THREE.InstancedBufferAttribute(F, 4)); g.instanceCount = n; const m = new THREE.Mesh(g, material(lib.birdVS, lib.birdFS, {}, { side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m); extras.push(m); }
    scene.updateMatrixWorld(true); fxScene.updateMatrixWorld(true);

    // ───────────────────────────── 5. Frame graph ─────────────────────────────
    const fsTri = keep(new THREE.BufferGeometry()); fsTri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const fsCam = new THREE.Camera(), fsScene = new THREE.Scene(), fsMesh = new THREE.Mesh(fsTri, null); fsMesh.frustumCulled = false; fsScene.add(fsMesh); fsScene.matrixWorldAutoUpdate = false;
    const pass = (fs, extra = {}) => material(lib.fsVS, fs, extra, { depthTest: false, depthWrite: false });
    const blit = (mat, out) => { fsMesh.material = mat; renderer.setRenderTarget(out); renderer.render(fsScene, fsCam); };
    const P = {
      sky: material(lib.fsVS, lib.skyFS, {}, { depthTest: true, depthWrite: false, depthFunc: THREE.LessEqualDepth }), cloud: pass(lib.cloudFS, { tDepth: val(null) }), ao: pass(lib.aoFS, { tDepth: val(null), uRes: val(new THREE.Vector2()) }),
      comp: pass(lib.compFS, { tCol: val(null), tCloud: val(null), tAO: val(null), tDepth: val(null), uPx: val(new THREE.Vector2()) }), dof: pass(lib.dofFS, { tA: val(null), tDepth: val(null), uRes: val(new THREE.Vector2()), uFocus: val(100), uAp: val(0) }),
      down: pass(lib.downFS, { tA: val(null), uPx: val(new THREE.Vector2()), uFirst: val(0) }), up: pass(lib.upFS, { tA: val(null), tB: val(null), uPx: val(new THREE.Vector2()) }), ray: pass(lib.rayFS, { tA: val(null), uSun: val(new THREE.Vector2()), uAsp: val(1) }),
      fin: pass(lib.finalFS, { tCol: val(null), tBloom: val(null), tRay: val(null), uRes: val(new THREE.Vector2()), uStar: val(new THREE.Vector2()), uMoon: val(new THREE.Vector4()), uTone: val(new THREE.Vector4(0.10, 1, 1, 1)), uStarA: val(0), uVeil: val(0), uVeilC: val(new V3(0, 0, 0)), uGlare: val(0), uRayA: val(0.5) })
    };
    const skyMesh = new THREE.Mesh(fsTri, P.sky); skyMesh.frustumCulled = false; skyMesh.renderOrder = 1; scene.add(skyMesh);
    let castRef = null, RT = null, W = 2, H = 2, cssW = 1, cssH = 1, dprCap = quality >= 1 ? 1.5 : 1.2, resScale = 1;
    /* Quality tiers. Clouds give way first, then antialiasing, and only then pixels: the star, the lamps and the stair keep their edges longest. Geometry and projection never change. */
    const TIERS = [{ scale: 1, cloud: 0.5, steps: 112, aa: 4 }, { scale: 1, cloud: 0.4, steps: 80, aa: 4 }, { scale: 0.86, cloud: 0.4, steps: 72, aa: 4 }, { scale: 0.72, cloud: 0.38, steps: 60, aa: 2 }, { scale: 0.58, cloud: 0.36, steps: 48, aa: 2 }];
    let tier = quality >= 1 ? 0 : quality >= 0.6 ? 1 : 3; resScale = TIERS[tier].scale; U.uSteps.value = TIERS[tier].steps;
    const freeTargets = () => { castRef?.free(); if (RT) { for (const t of RT.all) { t.depthTexture?.dispose?.(); t.dispose(); } RT = null; } };
    function makeTargets() {
      freeTargets(); const list = [], mk = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, ...o }); list.push(t); return t; };
      const depth = () => { const d = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; return d; };
      const main = mk(W, H, { depthBuffer: true, samples: Math.min(TIERS[tier].aa, renderer.capabilities.maxSamples || 4) }); main.depthTexture = depth();
      const comp = mk(W, H, { depthBuffer: true }); comp.depthTexture = main.depthTexture;
      const cs = TIERS[tier].cloud, r = { all: list, main, comp, cloud: mk(W * cs, H * cs), ao: mk(W / 2, H / 2), dof: mk(W, H), ray: mk(W / 4, H / 4), ray2: mk(W / 4, H / 4), down: [], up: [] };
      for (let i = 0; i < 6; i++) { r.down.push(mk(W / (2 << i), H / (2 << i))); if (i < 5) r.up.push(mk(W / (2 << i), H / (2 << i))); }
      RT = r;
    }
    function resize(w, h, { redraw = true } = {}) { const had = Boolean(RT) && running && st.mode !== 'fly' && st.mode !== 'track' && st.mode !== 'story', prevA = cssW / cssH; cssW = Math.max(1, w); cssH = Math.max(1, h); const d = Math.min(globalThis.devicePixelRatio || 1, dprCap) * resScale; W = Math.max(2, Math.round(cssW * d)); H = Math.max(2, Math.round(cssH * d)); renderer.setPixelRatio(1); renderer.setSize(W, H, false); camera.aspect = cssW / cssH; makeTargets(); if (had && Math.abs(prevA - cssW / cssH) > 1e-4) startBlend(0.32); if (had && redraw && !st.paused && !st.skipRender) { update(1e-6); render(); } }

    // ───────────────────────────── 6. State, camera, choreography ─────────────────────────────
    const C0 = new V3(...L.C0), dirMain = new V3(Math.sin(L.lookAz), 0, -Math.cos(L.lookAz)).setY(L.lookElev).normalize(), E0 = Math.asin(dirMain.y);
    const mainFov = a => 2 * Math.atan(Math.min(L.tanHalfW / a, 0.95));
    const st = { mode: 'free', time: 0, night: 0, nightTo: 0, det: 0, detTo: 0, quiet: false, idle: false, seq: 'stone', seqT: 0, grow: 0, reveal: 0, yaw: 0, pitch: 0, zoom: 0, yawV: 0, pitchV: 0, yawSel: 0, yawTo: null, zoomTo: 0, target: null, blend: null, focus: 0, ap: 0, veil: 1, veilTo: 0, veilC: [0, 0, 0], travel: null, assist: false, swell: null, paused: false, frames: 0, exactShown: true, k: NZ, kTo: NZ, kPlay: false, shift: [0, 0], shiftTo: [0, 0], fly: null, track: null };
    const pose = { pos: new V3(), look: new V3(), fov: 0.7, focus: 0, ap: 0 };
    const gateI = isles.find(j => j.gate), R0 = 2650, PIV = C0.clone().addScaledVector(dirMain, R0);
    const isleByX = x => isles.find(j => j.x === x);

    // Free camera: a single orbit whose rest state *is* C0, sinking logarithmically into a plaza as you zoom.
    const tmpL = new V3(), lift = y => 0.46 * (1 - Math.cos(y)) * 0.75;
    const zMax = () => Math.log(R0 / (st.target || gateI).orbitR) + 1.5;
    function freePose(aspect, out) {
      const z = st.zoom, zm = zMax(), J = st.target || gateI, z1 = zm - 1.5, k = sstep(0.06, Math.min(1.9, z1), z), near = sstep(z1 - 0.15, zm - 0.05, z), yaw = st.yaw, u = J.info.m * J.s;
      const pull = 1 + (portrait ? 1.95 : 0.80) * Math.pow(Math.sin(Math.abs(yaw) / 2), 2) * (1 - k), r = Math.max(J.orbitR, R0 * Math.exp(-z)) * pull;
      // the last stretch swings round to the sunlit terraces; the gate is entered straight along the axis
      const d = tmpL.subVectors(J.standL, J.standP), azE = Math.atan2(d.x, -d.z), elE = Math.asin(clamp(d.y / d.length(), -1, 1)); let turn = azE - L.lookAz - st.yawSel; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      const az = L.lookAz + yaw + turn * k, el = clamp(mix(mix(E0 - lift(yaw), J.gate ? 0.02 : -0.20, k), elE, near) - st.pitch, -1.45, mix(E0 + 0.03, 0.9, near)), ce = Math.cos(el);
      out.look.copy(PIV).lerp(J.hub, k); out.pos.set(out.look.x - Math.sin(az) * ce * r, out.look.y - Math.sin(el) * r, out.look.z + Math.cos(az) * ce * r); out.pos.y = Math.max(out.pos.y, 88 + 30 * k);
      if (near > 0) { out.pos.lerp(J.standP, near); tmpL.set(Math.sin(az) * ce, Math.sin(el), -Math.cos(az) * ce); const f = mix(out.look.distanceTo(out.pos), 60 * u, near); out.look.lerp(tmpL.multiplyScalar(f).add(out.pos), near); }
      out.fov = mix(mix(mainFov(aspect), portrait ? 1.12 : 0.84, sstep(0.05, 0.9, Math.abs(yaw)) * (1 - k)), portrait ? 1.2 : 1.0, k); out.focus = near > 0.05 ? 34 * u : 0; out.ap = near * 1.6; return out;
    }
    const M4 = new THREE.Matrix4(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), UP = new V3(0, 1, 0);
    const quatOf = (p, l, q) => q.setFromRotationMatrix(M4.lookAt(p, l, UP));
    const startBlend = (dur = 1.4) => { st.blend = { pos: camera.position.clone(), q: camera.quaternion.clone(), fov: (camera.fov * Math.PI) / 180, t: 0, dur: reducedMotion ? 0.01 : dur }; };
    const pivotSpread = () => { const d = camera.getWorldDirection(new V3()); let y = Math.atan2(d.x, -d.z) - L.lookAz; y = Math.atan2(Math.sin(y), Math.cos(y)); return y; };
    const isAligned = () => camera.position.distanceTo(C0) < 0.05;

    const D = { SPLIT: reducedMotion ? 0.6 : 5.4, RAMP: reducedMotion ? 0.6 : 3.4, SUM: reducedMotion ? 1.2 : 10.5 };
    const blend01 = (a, b, k) => a + (b - a) * k;
    function toggleWaves() {
      if (st.mode === 'fly' || st.mode === 'track' || st.mode === 'story') return st.seq;
      const near = Math.abs(st.yaw) < 0.2 && st.zoom < 0.3;
      if (st.seq === 'stone' || st.seq === 'stair' || st.seq === 'hold') { st.seq = 'toWaves'; st.seqT = 0; U.uFlyDir.value = 1; if (near) { st.assist = true; st.yawTo = portrait ? 1.02 : 0.98; st.zoomTo = 0; } }
      else if (st.seq === 'waves') { st.seq = 'toStair'; st.seqT = 0; U.uFlyDir.value = -1; if (st.assist) st.yawTo = 0.62; }
      onEvent('sequence', st.seq); return st.seq;
    }
    /* Any number of waves, held for as long as the viewer wants: the same partial sums, the same masonry rules as the automatic climb. */
    function setWaves(k, { play = false, immediate = false } = {}) {
      if (st.seq !== 'hold') { st.k = st.seq === 'waves' || st.seq === 'toWaves' ? 0 : st.seq === 'toStair' ? Math.max(0, U.uK.value) : NZ; if (k >= NZ && st.k >= NZ && st.seq === 'stone' && !play && !immediate) return; st.seq = 'hold'; st.assist = false; U.uFly.value = 0; U.uRamp.value = 0; }
      st.kTo = clamp(k, 0, NZ); st.kPlay = play;
      if (immediate) {
        st.k = st.kTo; st.kPlay = false; st.kNext = 0;
        const u = Math.pow(st.k / NZ, 1 / 2.1);
        setPartialSum(st.k); profTex.needsUpdate = true; setSpectrum(st.k);
        U.uK.value = st.kTo >= NZ ? -1 : st.k; U.uFly.value = 0; U.uPulse.value = 0;
        U.uDissolve.value = st.kTo >= NZ ? 0 : 1 - sstep(0.30, 0.97, u); U.uRamp.value = st.kTo >= NZ ? 0 : 0.5 * (1 - sstep(0, 0.6, u));
        if (st.kTo >= NZ) st.seq = 'stair';
        shDirty = isles.length;
      }
    }
    function playWaves() { if (st.seq === 'hold' && st.kPlay && st.kTo > st.k) { st.kTo = Math.round(st.k); st.kPlay = false; return; } const now = waveCount(); if (now >= NZ - 0.01) { setWaves(0); st.kNext = NZ; } else setWaves(NZ, { play: true }); }
    const waveCount = () => (st.seq === 'hold' ? st.k : st.seq === 'waves' || st.seq === 'toWaves' ? 0 : st.seq === 'toStair' ? Math.max(0, U.uK.value) : NZ);
    function resetStone() { st.seq = 'stone'; st.seqT = 0; st.assist = false; U.uFly.value = 0; U.uDissolve.value = 0; U.uK.value = -1; setExact(); setSpectrum(NZ); shDirty = isles.length; }
    function replay() { if (st.fly) { const r = st.fly.resolve; st.fly = null; r(false); } if (st.track) return; resetStone(); places.rig.id = 'front'; st.detTo = 0; st.mode = 'free'; st.yaw = st.pitch = st.zoom = st.zoomTo = st.yawV = st.pitchV = 0; st.yawTo = null; st.target = null; st.blend = null; onEvent('mode', st.mode); }
    const setDetune = v => { const x = clamp(Number(v) || 0, 0, 1), was = st.detTo > 0; st.detTo = x; if ((x > 1e-4) !== was) onEvent('detune', x > 1e-4); return x; };
    const toggleDetune = () => setDetune(st.detTo > 0 ? 0 : 1);

    function stepSequence(dt) {
      if (st.seq === 'stone') return;
      st.seqT += dt; const t = st.seqT;
      if (st.seq === 'hold') { const was = st.k, d = st.kTo - st.k; if (d) { const rate = reducedMotion ? 1e6 : st.kPlay ? 2.2 + 0.115 * st.k : d < 0 ? 150 : 120; st.k = Math.abs(d) <= rate * dt ? st.kTo : st.k + Math.sign(d) * rate * dt; } else if (st.kNext) { setWaves(st.kNext, { play: true }); st.kNext = 0; }
        if (st.k !== was || U.uK.value !== st.k) { const u = Math.pow(st.k / NZ, 1 / 2.1); setPartialSum(st.k); profTex.needsUpdate = true; setSpectrum(st.k); U.uK.value = st.k; U.uFly.value = 0; U.uDissolve.value = 1 - sstep(0.30, 0.97, u); U.uRamp.value = 0.5 * (1 - sstep(0, 0.6, u)); U.uPulse.value = 0.4 * (1 - u) * (d ? 1 : 0.4); shDirty = Math.max(shDirty, 4); }
        if (st.k >= NZ && st.kTo >= NZ) { st.seq = 'stair'; st.kPlay = false; U.uK.value = -1; U.uPulse.value = U.uRamp.value = U.uDissolve.value = 0; shDirty = isles.length; onEvent('sequence', 'stair'); } if (Math.round(was) !== Math.round(st.k)) onEvent('waves', Math.round(st.k)); return; }
      if (st.seq === 'toWaves') { const u = clamp(t / D.SPLIT, 0, 1); U.uFly.value = u; U.uDissolve.value = sstep(0, 0.72, u); st.grow = Math.max(st.grow, sstep(0, 0.6, u)); U.uK.value = -1; if (u >= 1) { st.seq = 'waves'; onEvent('sequence', 'waves'); } }
      else if (st.seq === 'waves') { U.uFly.value = 1; U.uDissolve.value = 1; }
      else if (st.seq === 'toStair') {
        if (t < D.RAMP) { setPartialSum(0); profTex.needsUpdate = true; setSpectrum(0); U.uFly.value = 1 - clamp(t / D.RAMP, 0, 1); U.uK.value = 0; U.uRamp.value = sstep(0.2, 0.8, t / D.RAMP); }
        else { const u = clamp((t - D.RAMP) / D.SUM, 0, 1), k = NZ * Math.pow(u, 2.1); U.uFly.value = 0; setPartialSum(k); profTex.needsUpdate = true; setSpectrum(k); U.uK.value = k; U.uRamp.value = 1 - sstep(0, 0.75, u); U.uPulse.value = (1 - u) * 0.8; U.uDissolve.value = 1 - sstep(0.30, 0.97, u); if (st.assist && u > 0.34 && st.yawTo !== 0) st.yawTo = 0; if (u >= 1) { st.seq = 'stair'; st.assist = false; U.uK.value = -1; U.uPulse.value = 0; shDirty = isles.length; onEvent('sequence', 'stair'); } }
      }
      if (st.seq !== 'stair' && st.seq !== 'waves') shDirty = Math.max(shDirty, 6);
    }

    const applyShift = () => { const e = camera.projectionMatrix.elements; e[8] = st.shift[0]; e[9] = st.shift[1]; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); U.uShift.value.set(st.shift[0], st.shift[1]); };
    const places = await CriticalLine.installPlaces({ THREE, L, U, lib, glsl: lib.glsl, material, uber, glow, scene, fxScene, keep, tex2, gammas, NZ, isles, st, pose, camera, C0, dirMain, mainFov, flat, val, addFx, decalGeo, decalOpts, screenOf: p => screenOf(p), breathe, onEvent, reducedMotion, sunDir, quatOf, report, computeExactPsi, residuals, spacings, waveCount, heightAt, /* the front view always rests on the exact staircase */ restStone: () => { if (st.seq === 'stair' || (st.seq === 'hold' && st.k >= NZ && st.kTo >= NZ)) resetStone(); }, aspect: () => cssW / cssH, css: () => [cssW, cssH], bridgeY: (x, g, d) => L.C0[1] + (d / L.D0) * (L.kappa * L.b * (x - 2) + L.rise * 0.4) - (L.waveGain * 2 * Math.sqrt(x)) / Math.sqrt(0.25 + g * g) + L.waveGain * waveTerm(x, g) });
    scene.updateMatrixWorld(true); fxScene.updateMatrixWorld(true);

    const cast = CriticalLine.installCast({ THREE, L, U, lib, glsl: lib.glsl, material, uber, glow, scene, fxScene, keep, tex2, gammas, NZ, isles, st, pose, camera, C0, dirMain, mainFov, flat, val, addFx, quadStrip, places, reducedMotion, quatOf, computeExactPsi, renderer, blit, pass, extras, arm, setRise, screenOf: p => screenOf(p), size: () => [W, H], samples: () => TIERS[tier].aa, aspect: () => cssW / cssH });
    scene.updateMatrixWorld(true); fxScene.updateMatrixWorld(true);

    castRef = cast;

    function update(dt) {
      const aspect = cssW / cssH; st.time += reducedMotion ? 0 : dt; st.frames++; const motion = reducedMotion ? 1 : 1 - Math.exp(-dt * 2.2);
      st.night = reducedMotion ? st.nightTo : blend01(st.night, st.nightTo, 1 - Math.exp(-dt * 1.5)); if (Math.abs(st.night - st.nightTo) < 0.001) st.night = st.nightTo;
      const det0 = st.det; st.det = reducedMotion ? st.detTo : clamp(st.det + clamp(st.detTo - st.det, -dt / 0.65, dt / 0.65), 0, 1); if ((st.detTo - det0) * (st.detTo - st.det) < 0) st.det = st.detTo; if (det0 !== st.det) shDirty = Math.max(shDirty, isles.length);
      const de = st.det <= 0 ? 0 : st.det >= 1 ? 1 : ease(st.det); U.uDet.value = de; U.uSig.value = 0.5 + (L.detuneSigma - 0.5) * de;
      stepSequence(dt);

      let revealTo = 0, growTo = 0, ignite = 1, flash = 0, swA = 0, swR = 0, dof = 0, focus = 0, liftY = 0;
      if (st.mode === 'story') { // the script owns the camera and says what may be seen; everything it does not mention keeps still
        const S = cast.step(dt, aspect, pose); st.reveal = S.reveal; st.grow = S.grow; dof = pose.ap; focus = pose.focus; liftY = S.lift; flash = S.flash; st.veil = S.veil;
      } else if (st.mode === 'free') {
        if (st.yawTo !== null) { const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 1.55); st.yaw += (st.yawTo - st.yaw) * k; st.pitch += -st.pitch * k; if (Math.abs(st.yawTo - st.yaw) < 4e-4 && Math.abs(st.pitch) < 4e-4) { st.yaw = st.yawTo; st.pitch = 0; st.yawTo = null; } }
        else if (!st.dragging) { st.yaw += st.yawV * dt; st.pitch += st.pitchV * dt; const f = Math.exp(-dt * 3.4); st.yawV *= f; st.pitchV *= f; st.pitch = clamp(st.pitch, -0.5, 1.0); if (st.zoom < 0.12 && st.zoomTo < 0.12 && Math.abs(st.yaw) < 0.16 && Math.abs(st.pitch) < 0.14 && Math.abs(st.yawV) < 0.12) st.yawTo = 0; }
        st.yaw = Math.atan2(Math.sin(st.yaw), Math.cos(st.yaw)); st.zoom += (st.zoomTo - st.zoom) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 4.2)); if (Math.abs(st.zoomTo - st.zoom) < 1e-4) st.zoom = st.zoomTo;
        freePose(aspect, pose); const off = Math.max(sstep(0.10, 0.42, Math.abs(st.yaw)), sstep(0.25, 0.9, st.pitch), sstep(0.3, 1.2, st.zoom)); revealTo = Math.max(off, st.seq === 'waves' || st.seq === 'toWaves' ? 1 : 0); growTo = revealTo > 0.25 || st.seq === 'toStair' ? 1 : 0;
        st.reveal = blend01(st.reveal, revealTo, motion); st.grow = reducedMotion ? growTo : clamp(st.grow + (growTo > st.grow ? dt / 4.2 : -dt / 1.5), 0, 1); dof = pose.ap / 5; focus = pose.focus; st.veil = reducedMotion ? st.veilTo : st.veil + clamp(st.veilTo - st.veil, -dt * 1.1, dt * 1.1);
        liftY = 0;
      } else {
        if (st.mode === 'fly') places.flyStep(dt); else if (st.mode === 'track') places.trackStep(dt); else places.placeStep(dt);
        const wt = places.wt; revealTo = wt.reveal ?? (st.seq === 'waves' ? 1 : 0); growTo = wt.grow; st.reveal = blend01(st.reveal, revealTo, motion); st.grow = reducedMotion ? growTo : clamp(st.grow + (growTo > st.grow ? dt / 1.6 : -dt / 1.4), 0, 1); st.veil = reducedMotion ? 0 : Math.max(0, st.veil - dt * 1.1); dof = pose.ap; focus = pose.focus;
      }
      {
        camera.position.copy(pose.pos); quatOf(pose.pos, pose.look, camera.quaternion);
        if (st.blend) { const b = st.blend; b.t += dt / b.dur; const e = ease(b.t); camera.position.lerpVectors(b.pos, pose.pos, e); qB.copy(camera.quaternion); camera.quaternion.slerpQuaternions(b.q, qB, e); pose.fov = mix(b.fov, pose.fov, e); if (b.t >= 1) { st.blend = null; camera.position.copy(pose.pos); camera.quaternion.copy(qB); } }
      }
      camera.fov = (pose.fov * 180) / Math.PI; camera.updateMatrixWorld(true);
      // near plane follows the closest masonry so 24-bit depth survives a 6 km scene
      let dn = 1e9; for (const j of isles) dn = Math.min(dn, j.world.distanceTo(camera.position) - j.radius * 1.25); camera.near = Math.min(clamp(dn * 0.12, 0.35, 5), cast.near()); camera.far = 26000; camera.updateProjectionMatrix();
      { const front = isAligned() && st.mode === 'free' ? 0 : 1, q = reducedMotion ? 1 : 1 - Math.exp(-dt * 3.4); for (let i = 0; i < 2; i++) { st.shift[i] += (st.shiftTo[i] - st.shift[i]) * q; if (Math.abs(st.shiftTo[i] - st.shift[i]) < 1e-4) st.shift[i] = st.shiftTo[i]; } applyShift(); void front; }

      const n = st.night, cd = camera.position.distanceTo(C0), al = 1 - sstep(40, 620, cd);
      places.tick(dt); { const id = places.rig.id, k = waveCount(), roam = st.mode === 'place' || st.mode === 'fly' || st.mode === 'track'; U.uWaveN.value = !roam || id === 'front' ? 200 : id === 'waves' ? (k >= NZ ? 200 : k) : id === 'room' ? 26 : 0; }
      U.uTime.value = st.time; U.uNight.value = n; U.uAlign.value = al; U.uReveal.value = st.reveal; U.uGrow.value = st.grow; U.uIgnite.value = ignite; U.uFlash.value = flash; U.uSwellA.value = swA; U.uSwellR.value = swR; U.uLift.value = liftY; U.uFrame.value = 0;
      U.uKey.value.set(mix(3.5, 0.62, n), mix(2.28, 0.86, n), mix(1.22, 1.30, n)).multiplyScalar(1 + flash * 0.35); U.uFogD.value = mix(0.000105, 0.000095, n); U.uLit.value = 1; U.uGild.value = mix(0.22, 0.34, n);
      U.uAur.value = mix(0.10, 1.25, n) * (st.seq === 'toStair' ? 1.5 : 1) * (st.seq === 'waves' || st.seq === 'toWaves' ? 1 - U.uDissolve.value : 1) + (st.seq === 'toStair' ? 0.35 * (1 - n) : 0);
      U.uOutline.value = st.seq === 'stair' ? 0.95 : st.seq === 'toStair' ? 0.75 * sstep(0.3, 0.8, (st.seqT - D.RAMP) / D.SUM) : st.seq === 'stone' ? mix(0.11, 0.17, n) * al : 0;
      U.uLampA.value = mix(1, 0.72, al);
      for (const j of isles) { j.uni.uFogS.value = mix(1, 1.35 / j.s, al); const px = (j.radius / Math.max(1, j.world.distanceTo(camera.position))) * H; const near = px > H * 0.42; for (const l of j.lod) { l.m.geometry = near ? l.gh : l.gl; l.m.visible = !(l.small && px < H * 0.035); l.m.geometry.instanceCount = px < H * 0.03 && l.n > 24 ? Math.ceil(l.n * 0.5) : l.n; } }
      // armillary rings: nested gimbals about the first zero (and about its hypothetical partner when detuned)
      for (const m of arm) { const { q, i, r } = m.userData, sg = q ? 1 - U.uSig.value : U.uSig.value, p = L.lampPos(gammas[0], sg), k = q ? de : 1; m.visible = k > 0.01; if (!m.visible) continue; m.position.set(p[0], p[1], p[2]); m.scale.setScalar(r * Math.max(k, 0.001)); const w = st.time * (0.22 - i * 0.055) * (i % 2 ? 1 : -1); m.rotation.set(i * 0.62 + w * 0.6, i * 1.05 + w, i * 0.4); m.updateMatrix(); m.updateMatrixWorld(true); }
      moveBoats(st.time);
      lightDir.set(sunDir.x - 0.32 + 0.05 * Math.sin(st.time * 0.05), sunDir.y + 0.16, sunDir.z).normalize();
      st.focus = focus; st.ap = dof; cast.tick(dt);
      return liftY;
    }

    // the disc mask only applies while no masonry stands in front of the eclipse
    const moonClear = () => (st.mode === 'place' && ['waves', 'sea'].includes(places.rig.id) && st.shift[0] === st.shiftTo[0] ? true : camera.position.distanceTo(C0) < 700) && U.uEclA.value > 0.5;
    const tmp = new V3(), project = p => { tmp.copy(p).project(camera); return tmp; };
    function render() {
      if (!RT) return; renderer.info.reset(); if (cast.solid()) { cast.overlay(); return; } const tanY = Math.tan((camera.fov * Math.PI) / 360), tanX = tanY * camera.aspect;
      const n = Math.min(shDirty, 2); for (let i = 0; i < n; i++) { bakeShadow(shCursor); shCursor = (shCursor + 1) % isles.length; shDirty--; } if (st.flush || n) { gl.flush(); st.flush = false; } if (shDirty <= 0 && st.frames % 9 === 0 && !reducedMotion) shDirty = 1;
      const e = camera.matrixWorld.elements; U.uCam.value.copy(camera.position); U.uRt.value.set(e[0], e[1], e[2]).multiplyScalar(tanX); U.uUp.value.set(e[4], e[5], e[6]).multiplyScalar(tanY); U.uFwN.value.set(-e[8], -e[9], -e[10]); U.uFw.value.copy(U.uFwN.value).addScaledVector(U.uRt.value, st.shift[0]).addScaledVector(U.uUp.value, st.shift[1]); U.uNF.value.set(camera.near, camera.far); U.uTan.value.set(tanX, tanY); U.uPxA.value = H / (2 * tanY);
      renderer.setRenderTarget(RT.main); renderer.setClearColor(0x000000, 1); renderer.clear(true, true, false); renderer.render(scene, camera);
      const dt = RT.main.depthTexture;
      P.ao.uniforms.tDepth.value = dt; P.ao.uniforms.uRes.value.set(RT.ao.width, RT.ao.height); blit(P.ao, RT.ao);
      P.cloud.uniforms.tDepth.value = dt; blit(P.cloud, RT.cloud);
      { const u = P.comp.uniforms; u.tCol.value = RT.main.texture; u.tCloud.value = RT.cloud.texture; u.tAO.value = RT.ao.texture; u.tDepth.value = dt; u.uPx.value.set(1 / RT.cloud.width, 1 / RT.cloud.height); }
      // comp owns the shared depth texture for the glow pass; while it is sampled we draw into dof first
      blit(P.comp, RT.dof); P.copy = P.copy || pass(`precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D tA; void main(){ o=texture(tA,vUv); }`, { tA: val(null) }); P.copy.uniforms.tA.value = RT.dof.texture; blit(P.copy, RT.comp);
      renderer.render(fxScene, camera);
      let src = RT.comp;
      if (st.ap > 0.02) { const u = P.dof.uniforms; u.tA.value = RT.comp.texture; u.tDepth.value = dt; u.uRes.value.set(W, H); u.uFocus.value = Math.max(2, st.focus); u.uAp.value = st.ap * Math.max(2, st.focus) * 0.42; blit(P.dof, RT.dof); src = RT.dof; }
      let t = src; for (let i = 0; i < 6; i++) { const u = P.down.uniforms; u.tA.value = t.texture; u.uPx.value.set(1 / t.width, 1 / t.height); u.uFirst.value = i ? 0 : 1; blit(P.down, RT.down[i]); t = RT.down[i]; }
      let up = RT.down[5]; for (let i = 4; i >= 0; i--) { const u = P.up.uniforms; u.tA.value = up.texture; u.tB.value = RT.down[i].texture; u.uPx.value.set(1 / up.width, 1 / up.height); blit(P.up, RT.up[i]); up = RT.up[i]; }
      const sp = project(tmp.copy(camera.position).addScaledVector(sunDir, 1000)), front = camera.getWorldDirection(new V3()).dot(sunDir); P.ray.uniforms.uSun.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5); P.ray.uniforms.tA.value = RT.down[1].texture; P.ray.uniforms.uAsp.value = 0; blit(P.ray, RT.ray2); P.ray.uniforms.tA.value = RT.ray2.texture; P.ray.uniforms.uAsp.value = 1; blit(P.ray, RT.ray);
      P.fin.uniforms.uMoon.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5, L.eclR / (2 * tanY), front > 0.3 && moonClear() ? 1 : 0); const u = P.fin.uniforms, lp = L.lampPos(gammas[0], U.uSig.value), star = project(new V3(...lp)), onS = star.z < 1 && Math.abs(star.x) < 1.2 && Math.abs(star.y) < 1.2;
      u.tCol.value = src.texture; u.tBloom.value = RT.up[0].texture; u.tRay.value = RT.ray.texture; u.uRes.value.set(W, H); u.uStar.value.set(star.x * 0.5 + 0.5, star.y * 0.5 + 0.5); const al = U.uAlign.value, sA = al * (1 - U.uDet.value * 0.8);
      u.uStarA.value = onS ? sA * (0.62 + 0.38 * U.uIgnite.value + U.uFlash.value * 1.5) * mix(1, 0.86, st.night) * clamp(1 - U.uLift.value / 90, 0, 1) * cast.starGain() * 2.1 : 0; u.uGlare.value = U.uFlash.value; u.uRayA.value = Math.max(0, front) ** 2 * mix(0.17, 0.20, st.night) * (1 + U.uFlash.value * 0.6);
      u.uTone.value.set(mix(0.078, 0.095, st.night), mix(1.55, 1.8, st.night), 1.30, 1.26); u.uVeil.value = clamp(st.veil, 0, 1); u.uVeilC.value.fromArray(st.veilC); u.uTime = U.uTime; u.uNight = U.uNight; blit(P.fin, null); cast.overlay();
    }

    // ───────────────────────────── 7. Lifecycle, input-facing API, measurements ─────────────────────────────
    let api = null, raf = 0, last = 0, running = false, gov = { n: 0, sum: 0, wait: 2, before: 0, prev: 0, tries: 0, capped: false }; const times = [];
    function setTier(k) { tier = clamp(k, 0, TIERS.length - 1); const q = TIERS[tier]; resScale = q.scale; U.uSteps.value = q.steps; if (RT) resize(cssW, cssH); onEvent('quality', tier); }
    let lastDraw = 0;
    function loop(now) {
      raf = 0; if (!running || disposed) return; raf = requestAnimationFrame(loop); const ms = last ? now - last : 16.7; last = now;
      // When the reader has gone back to chat, keep the world alive at a calm 12 fps instead of stopping it dead.
      if (st.idle && now - lastDraw < 1000 / 12) { gov.n = 0; gov.sum = 0; return; }
      lastDraw = now; times.push(ms); if (times.length > 240) times.shift();
      const dt = Math.min(0.05, ms / 1000); if (!st.paused) { update(dt); if (!st.skipRender) render(); api.onFrame?.(st); if (st.track?.done) { const q = st.track; st.track = null; st.mode = places.rig.id === 'front' ? 'free' : 'place'; q.resolve(true); } }
      // quality governor: step down while it buys time; if two steps in a row buy nothing (a 30 Hz display never will), go back and stay
      if (st.idle || st.lockRes || document.hidden || ms > 200) { gov.n = 0; gov.sum = 0; return; }
      gov.n++; gov.sum += ms; if (gov.n < 40) return; const avg = gov.sum / gov.n; gov.n = 0; gov.sum = 0;
      if (gov.wait > 0) { gov.wait--; return; }
      if (gov.before) { if (avg <= gov.before * 0.94) { gov.before = 0; gov.tries = 0; } else if (++gov.tries < 2 && tier < TIERS.length - 1) { gov.wait = 1; setTier(tier + 1); return; } else { setTier(gov.prev); gov.capped = true; gov.before = 0; return; } }
      if (avg > 18.4 && tier < TIERS.length - 1 && !gov.capped) { gov.before = avg; gov.prev = tier; gov.tries = 0; gov.wait = 1; setTier(tier + (avg > 34 ? 2 : 1)); }
    }
    function start() { if (disposed || running) return; st.skipRender = false; if (!RT) resize(cssW, cssH); running = true; last = 0; gov.n = gov.sum = 0; gov.wait = 2; gov.before = 0; raf = requestAnimationFrame(loop); }
    function stop(release = true) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; if (release) freeTargets(); }
    const screenOf = p => { const q = project(p.clone ? p : new V3(...p)); return [((q.x + 1) / 2) * cssW, ((1 - q.y) / 2) * cssH, q.z]; };
    function pickIsle(x, y) { let best = null, bd = 1e9; for (const j of isles) { if (j.power > 1 || j.info.W * j.s < 60) continue; const s = screenOf(j.world); if (s[2] > 1) continue; const d = Math.hypot(s[0] - x, s[1] - y) + j.world.distanceTo(camera.position) * 0.02; if (d < bd) { bd = d; best = j; } } return best || gateI; }
    api = {
      onFrame: null, screenOf, skipRender(v) { st.skipRender = Boolean(v); }, report, layout: L, isles, camera, renderer, canvas,
      get state() { return { mode: st.mode, seq: st.seq, place: places.rig.id, waves: waveCount(), detuned: st.detTo > 0, det: st.det, night: st.nightTo, yaw: st.yaw, pitch: st.pitch, zoom: st.zoom, aligned: isAligned(), running, resScale, targetIsle: st.target?.x ?? null, settled: !st.blend && st.yawTo === null }; },
      resize, start, stop, isRunning: () => running,
      drag(dx, dy, dt) { if (st.mode === 'fly' || st.mode === 'track') return; if (st.mode === 'story') { cast.turn(dx, dy); return; } if (st.mode === 'place') { places.drag(dx, dy, dt); return; } st.dragging = true; st.assist = false; st.yawTo = null; const k = 3.4 / Math.max(520, Math.min(cssW, 1500)), z = sstep(1.5, 4, st.zoom); const a = -dx * k * mix(1, 1.2, z), b = -dy * k * 0.62; st.yaw += a; st.pitch = clamp(st.pitch + b, -0.5, 1.0); const h = Math.max(dt, 0.008); st.yawV = mix(st.yawV, a / h, 0.35); st.pitchV = mix(st.pitchV, b / h, 0.35); },
      release() { cast.turn(null); st.dragging = false; places.rig.dragging = false; },
      zoomBy(d, x = cssW / 2, y = cssH / 2) { if (st.mode === 'fly' || st.mode === 'track' || st.mode === 'story') return; if (st.mode === 'place') { places.zoomBy(d); return; } if (st.zoomTo < 0.15 && d > 0) { st.target = pickIsle(x, y); st.yawSel = st.yaw; onEvent('target', st.target.x); } st.yawTo = null; st.zoomTo = clamp(st.zoomTo + d, -0.18, zMax()); },
      toggleWaves() { if (places.rig.id !== 'front' && st.mode !== 'free') { playWaves(); return st.seq; } return toggleWaves(); },
      toggleDetune, replay, setWaves, playWaves, waveCount, setDetune, setDetuned(v) { setDetune(v ? 1 : 0); }, setQuiet(v) { st.quiet = Boolean(v); }, setIdle(v) { st.idle = Boolean(v); last = 0; lastDraw = 0; }, places, cast,
      faceFront() { if (st.mode === 'free') { st.zoomTo = 0; st.yawTo = 0; return Promise.resolve(true); } return places.go('front'); },
      go(id, o) { return id === 'front' ? this.faceFront() : places.go(id, o); }, pick: (x, y) => places.pick(x, y),
      setShift(x, y, instant = false) { st.shiftTo = [x, y]; if (instant) st.shift = [x, y]; },
      stepOnce(dt = 1 / 60) { update(dt); render(); },
      /* Two views from the glass of the observatory, ±45° about its normal, side by side in one picture. The visible frame is restored in the same task. */
      captureFrom(w = 1536, h = 1024) {
        const OB = places.observatory, G = CriticalLine.places.WINDOW.gate, d = Math.min(globalThis.devicePixelRatio || 1, dprCap) * resScale, had = Boolean(RT), was = [cssW, cssH], keepMode = [st.mode, places.rig.id, st.track, st.fly, st.reveal, st.grow, st.shift, st.shiftTo, st.skipRender], tanX = 1.09, tanY = (tanX * h) / w;
        const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h; const g = cv.getContext('2d'), eye = new V3(...OB.toWorld([G[0] - 0.12, G[1], G[2]]));
        const keepW = { ...places.w }; for (const q of Object.keys(places.w)) places.w[q] = q === 'room' ? 1 : 0; st.mode = 'place'; st.track = st.fly = null; places.rig.id = 'room'; st.reveal = st.grow = 1; st.shift = [0, 0]; st.shiftTo = [0, 0]; resize(w / d, h / d, { redraw: false }); update(1e-6); st.reveal = st.grow = 1; U.uReveal.value = U.uGrow.value = 1;
        for (const s of [0, 1]) { const f = new V3(...OB.dirToWorld([-Math.SQRT1_2, 0, (s * 2 - 1) * Math.SQRT1_2])); camera.position.copy(eye); quatOf(eye, eye.clone().add(f), camera.quaternion); camera.fov = (Math.atan(tanY) * 360) / Math.PI; camera.near = 1.2; camera.updateMatrixWorld(true); camera.updateProjectionMatrix(); applyShift(); st.ap = 0; render(); g.drawImage(canvas, s * w, 0); }
        [st.mode, places.rig.id, st.track, st.fly, st.reveal, st.grow, st.shift, st.shiftTo, st.skipRender] = keepMode; Object.assign(places.w, keepW); resize(was[0], was[1], { redraw: false }); if (had && running) { update(1e-6); render(); } else freeTargets();
        return { canvas: cv, tan: [tanX, tanY] };
      },
      setNight(v, instant = false) { st.nightTo = v ? 1 : 0; if (instant) st.night = st.nightTo; },
      // deterministic hooks for acceptance runs
      debug: {
        st, U, P, rt: () => RT, 
        orbit(yaw, pitch = 0, zoom = 0, x = null) { st.mode = 'free'; st.blend = null; st.yawTo = null; st.yawV = st.pitchV = 0; st.yaw = yaw; st.pitch = pitch; if (x) st.target = isleByX(x); st.yawSel = yaw; st.zoom = st.zoomTo = zoom; st.veil = 0; st.dragging = true; const r = yaw || zoom ? 1 : 0; st.reveal = r; st.grow = r; update(1e-6); render(); }, unhold() { st.dragging = false; },
        frame(dt = 0.016) { update(dt); render(); }, pause(v) { st.paused = v; }, lockRes(v = true) { st.lockRes = v; }, setTier,
        eye(p, l, fov) { camera.position.set(...p); quatOf(camera.position, new V3(...l), camera.quaternion); camera.fov = fov; camera.updateMatrixWorld(true); camera.updateProjectionMatrix(); applyShift(); render(); },
        place(id, { yaw = 0, pitch = 0, zoom = 0, isle = null, zero = null, settle = 1 } = {}) { const r = places.rig; st.fly = st.track = null; st.blend = null; st.veil = 0; if (id === 'front') { st.mode = 'free'; r.id = 'front'; st.yaw = st.pitch = st.zoom = st.zoomTo = 0; st.yawTo = null; } else { st.mode = 'place'; Object.assign(r, { id, yaw, pitch, zoom, zoomTo: zoom, vy: 0, vp: 0 }); if (isle) r.isle = isle; if (zero) r.zero = r.zeroF = zero; } for (let i = 0; i < 60 * settle; i++) update(0.05); render(); }
      },
      frameStats() { const a = times.slice().sort((x, y) => x - y), n = a.length; if (!n) return null; const m = a.reduce((x, y) => x + y, 0) / n; return { frames: n, fps: +(1000 / m).toFixed(1), median: +a[n >> 1].toFixed(2), p95: +a[Math.floor(n * 0.95)].toFixed(2), worst: +a[n - 1].toFixed(2), width: W, height: H, tier, resScale, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; }, resetStats() { times.length = 0; },
      /* Projection test on the live camera, plus a pixel-level silhouette scan of the real geometry. */
      measure({ silhouette = true } = {}) {
        const lp = gammas.map((g, i) => screenOf(L.lampPos(g, i === 0 ? U.uSig.value : 0.5))), c = [lp.reduce((a, p) => a + p[0], 0) / NZ, lp.reduce((a, p) => a + p[1], 0) / NZ], dev = lp.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]));
        const near = lp.slice(1).map((p, i) => Math.hypot(p[0] - lp[i][0], p[1] - lp[i][1])), ic = isles.map(j => screenOf(j.world));
        let isleGap = 1e9; ic.forEach((p, i) => ic.forEach((q, k) => { if (k > i) isleGap = Math.min(isleGap, Math.hypot(p[0] - q[0], p[1] - q[1])); }));
        const out = { css: [cssW, cssH], aligned: isAligned(), lamps: { count: NZ, centre: c.map(v => +v.toFixed(3)), maxDeviationPx: Math.max(...dev), extentPx: Math.hypot(Math.max(...lp.map(p => p[0])) - Math.min(...lp.map(p => p[0])), Math.max(...lp.map(p => p[1])) - Math.min(...lp.map(p => p[1]))), minNeighbourPx: Math.min(...near), onScreen: lp.filter(p => p[2] < 1 && p[0] >= 0 && p[0] <= cssW && p[1] >= 0 && p[1] <= cssH).length }, isles: { count: isles.length, minCentreGapPx: isleGap, onScreen: ic.filter(p => p[2] < 1 && p[0] >= 0 && p[0] <= cssW && p[1] >= 0 && p[1] <= cssH).length, depthRange: [Math.min(...isles.map(j => -j.world.z)), Math.max(...isles.map(j => -j.world.z))] } };
        if (silhouette) {
          const w = Math.round(cssW), h = Math.round(cssH), rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), vis = new Map(); U.uShVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
          const parts = isles.flatMap(j => j.parts), set = new Set([...parts, blockMesh]); scene.traverse(o => { if (o.isMesh) { vis.set(o, o.visible); if (!set.has(o)) o.visible = false; else o.material = o.userData.depth; } });
          renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(true, true, false); renderer.render(scene, camera); for (const [o, v] of vis) { o.visible = v; if (set.has(o)) o.material = o.userData.main; }
          const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); rt.dispose(); const err = [], rows = [];
          // Expected outline: every step's true quad projected through the same camera (which looks slightly up, so risers converge).
          const quads = isles.map(q => [[q.x, q.psi], [q.x1, q.psi], [q.x1, -9], [q.x, -9]].map(([a, v]) => { const s = screenOf(L.stepRef(a, v)); return [s[0], h - s[1]]; }));
          const want = X => { let best = -1e9, by = 0; quads.forEach((q, n) => { for (let e = 0; e < 4; e++) { const [ax, ay] = q[e], [bx, by_] = q[(e + 1) % 4]; if ((X - ax) * (X - bx) > 0 || Math.abs(ax - bx) < 1e-9) continue; const y = ay + ((by_ - ay) * (X - ax)) / (bx - ax); if (y > best) { best = y; by = isles[n].x; } } }); return [best, by]; };
          for (let x = 2; x < w - 2; x++) { let y = h - 1; while (y >= 0 && px[(y * w + x) * 4] < 128) y--; const [sy, jx] = want(x + 0.5); if (sy < 0) continue; const lo = Math.min(sy, want(x - 0.5)[0], want(x + 1.5)[0]), hi = Math.max(sy, want(x - 0.5)[0], want(x + 1.5)[0]); /* a riser may land anywhere inside its pixel column */ const e = Math.max(lo - (y + 1), y + 1 - hi, 0); err.push(e); rows.push([x, y + 1, +sy.toFixed(2), jx]); }
          out.silhouette = { columns: err.length, maxErrorPx: Math.max(...err), meanErrorPx: err.reduce((a, b) => a + b, 0) / err.length, within1px: err.filter(e => e <= 1).length / err.length, outliers: rows.filter((r, i) => err[i] > 1).slice(0, 400) };
        }
        return out;
      },
      /* Largest distance between each prism's current profile height and the sum it is supposed to show. */
      checkBlocks() { const want = st.seq === 'stair' ? colX.map(x => { let v = smoothBase(x); for (const g of gammas) v -= waveTerm(x, g); return v; }) : Array.from(exact); let m = 0, r = 0, rm = 0; want.forEach((v, i) => { m = Math.max(m, Math.abs(v - profile[i])); r += (profile[i] - exact[i]) ** 2; rm = Math.max(rm, Math.abs(profile[i] - exact[i])); }); return { seq: st.seq, fly: U.uFly.value, dissolve: U.uDissolve.value, columns: NC, blocks: report.blocks, maxProfileError: m, rmsToExactPsi: Math.sqrt(r / NC), maxRippleVsPsi: rm, k: st.seq === 'stair' ? partialK : null }; },
      partialAt(k) { const s = [partial.slice(), partialK]; setPartialSum(k); const o = Array.from(profile); partial.set(s[0]); partialK = s[1]; if (st.seq === 'stone') setExact(); return { x: colX.slice(), y: o }; },
      dispose() { if (disposed) return; disposed = true; stop(true); disposables.forEach(o => o.dispose?.()); renderer.dispose(); renderer.forceContextLoss?.(); }
    };
    // compile everything before the first visible frame
    resize(Math.max(2, canvas.clientWidth || 1440), Math.max(2, canvas.clientHeight || 900)); lastYield = performance.now();
    update(1e-6); for (let k = 0; k < isles.length; k++) { bakeShadow(k); if (k % 6 === 5) await breathe(); } shDirty = 0; await breathe(); await bakeHeights(); await breathe();
    const ap = st.ap; st.ap = 1; st.focus = 100; render(); st.ap = ap; await nextFrame(); report.initMs = Math.round(performance.now() - report.initMs); onReady(api); return api;
  }
  CriticalLine.createWorld = createWorld;
})();
