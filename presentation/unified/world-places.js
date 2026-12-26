/* 世界的五个地点：落点构图、连续飞行、可点击的东西，以及只在走近时才出现的细节。
 * Loaded after critical-line.js. `installPlaces(ctx)` receives the world's own internals once, at build time; nothing here
 * creates a second renderer, a second state or a second copy of the mathematics.
 *
 * Mathematical content added here, and only here:
 *  - 声柱长堤: hexagonal columns whose tops are the live partial sum S_K(x); a homothety of the island staircase.
 *  - 对数之钟: a crest that runs at constant speed in ln x. Every wave is a pure tone in ln x, so equal steps of ln x are
 *    equal steps of time: 2, 4, 8, 16, 32 ring at perfectly even intervals, and so do 3, 9, 27. A bell's strength is Λ(n)/√n.
 *  - 间距珠: the 99 normalised gaps between neighbouring lamps, restacked as a histogram.
 *  - 乌兰星河: the first 2,500 integers on Ulam's square spiral, primes lit. */
(() => {
  'use strict';
  const CL = window.CriticalLine; if (!CL) return;
  const { M, makeBuilder } = CL.kit, { clamp, waveTerm, smoothBase, rng } = CL.math, TAU = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t, sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };

  // ───────────────────────────── 1. The observatory on island 43 (shared by the world and the classroom) ─────────────────────────────
  /* The classroom is authored in metres with its window wall at x = −7.71. This frame puts that same room on the island. */
  const WINDOW = { x: -7.71, y0: 1.52, y1: 4.44, z0: -0.4, z1: 12.4, gate: [-7.71, 2.62, 5.37] };
  function observatoryFrame(L) {
    const P = L.portrait, k = P ? 0.95 : 1.55, yaw = -40 * Math.PI / 180, floor = P ? 407 : 301, c = P ? [115, -831] : [250, -858], cs = Math.cos(yaw), sn = Math.sin(yaw);
    const rot = ([x, y, z]) => [x * cs + z * sn, y, z * cs - x * sn], inv = ([x, y, z]) => [x * cs - z * sn, y, z * cs + x * sn], mid = rot([0, 0, 5.8]);
    const O = [c[0] - mid[0] * k, floor, c[1] - mid[2] * k];
    return { k, yaw, floor, O, plateau: P ? { x0: 98, x1: 145, z0: -850, z1: -805 } : { x0: 211, x1: 298, z0: -882, z1: -817 }, base: P ? 320 : 220, toWorld: p => { const q = rot(p); return [O[0] + q[0] * k, O[1] + q[1] * k, O[2] + q[2] * k]; }, toRoom: p => inv([(p[0] - O[0]) / k, (p[1] - O[1]) / k, (p[2] - O[2]) / k]), dirToWorld: rot, dirToRoom: inv };
  }
  /* The observatory tower stands on its own rock platform, nearer the 03 viewing deck than island 43.
   * Sites were chosen against the 03 default views (landscape and portrait) and the front ψ(x) silhouette. */
  const OBS_SITE = L => (L.portrait ? [100, 315, -600] : [195, 140, -480]);
  const OBS_RADIUS = 8.5, OBS_HEIGHT = 22, OBS_DOOR_Z = 8.5;
  function observatoryBuilding(L) {
    const OB = observatoryFrame(L), yaw = OB.yaw, k = OB.k, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const S = OBS_SITE(L), O = [S[0], S[1], S[2]];
    const rot = ([x, y, z]) => [x * cs + z * sn, y, z * cs - x * sn], inv = ([x, y, z]) => [x * cs - z * sn, y, z * cs + x * sn];
    return { k, yaw, floor: O[1], O, radius: OBS_RADIUS, height: OBS_HEIGHT, doorZ: OBS_DOOR_Z,
      toWorld: p => { const q = rot(p); return [O[0] + q[0] * k, O[1] + q[1] * k, O[2] + q[2] * k]; },
      toRoom: p => inv([(p[0] - O[0]) / k, (p[1] - O[1]) / k, (p[2] - O[2]) / k]), dirToWorld: rot, dirToRoom: inv };
  }
  /* Appends the acropolis, the hall and its instruments to island 43. `B` is that island's writer, already warped. */
  function buildObservatory(B, L, s) {
    const F = observatoryFrame(L), R = rng(4343), pl = F.plateau, st = (r, fn, m = M.STONE) => B.part(m, r, fn), u = F.k / 1.55;
    B.at(-L.C0[0] * (1 - s) / s, -L.C0[1] * (1 - s) / s, -L.C0[2] * (1 - s) / s, 0, 1 / s, () => {
      // three terraces, each a wall of arches
      const tiers = 3, h = (F.floor - F.base) / tiers;
      for (let t = 0; t < tiers; t++) {
        const i = (tiers - 1 - t) * 2.2 * u, x0 = pl.x0 - i, x1 = pl.x1 + i, z0 = pl.z0 - i * 0.6, z1 = pl.z1 + i * 0.2, y0 = F.base + t * h, y1 = y0 + h;
        st(R(), () => B.box(x0 + 1.4 * u, y0, z0 + 1.4 * u, x1 - 1.4 * u, y1, z1 - 0.4 * u, 0.5, 1));
        const wall = (len, x, z, yaw) => { const n = Math.max(2, Math.round(len / (6.4 * u))), w = len / n; B.at(x, y0, z, yaw, 1, () => { for (let a = 0; a < n; a++) B.at((a + 0.5 - n / 2) * w, 0, 0, 0, 1, () => { st(R(), () => B.arch(w, h - 1.2 * u, 1.6 * u, w * 0.62, h * 0.74, 9, false)); B.part(R() < 0.34 ? M.LIGHT : M.DARK, R(), () => B.quad([-w * 0.2, h * 0.08, -1.5 * u], [w * 0.2, h * 0.08, -1.5 * u], [w * 0.2, h * 0.5, -1.5 * u], [-w * 0.2, h * 0.5, -1.5 * u], 0, 0, 1)); st(R(), () => B.box(-w / 2 - 0.35 * u, 0, -0.4 * u, -w / 2 + 0.35 * u, h - 1.2 * u, 0.5 * u)); }); st(R(), () => B.box(-len / 2 - 0.4 * u, h - 1.2 * u, -1.8 * u, len / 2 + 0.4 * u, h, 0.8 * u, 0.7, 1, true)); }); };
        wall(z1 - z0, x0, (z0 + z1) / 2, -Math.PI / 2); wall(z1 - z0, x1, (z0 + z1) / 2, Math.PI / 2); wall(x1 - x0, (x0 + x1) / 2, z0, Math.PI);
      }
      B.part(M.PAVE, 0.4, () => B.box(pl.x0 + 0.6 * u, F.floor - 0.9 * u, pl.z0 + 0.6 * u, pl.x1 - 0.6 * u, F.floor - 0.04, pl.z1 - 0.6 * u, 0.9, 1));
      // parapet with a gap where the grand stair arrives
      for (let i = 0, n = Math.round((pl.z1 - pl.z0) / (2.2 * u)); i < n; i++) { const z = mix(pl.z0, pl.z1, (i + 0.5) / n); if (Math.abs(i - n * 0.42) > 2.5) st(R(), () => B.box(pl.x0 + 0.5 * u, F.floor, z - 0.9 * u, pl.x0 + 1.1 * u, F.floor + 0.8 * u, z + 0.9 * u)); st(R(), () => B.box(pl.x1 - 1.1 * u, F.floor, z - 0.9 * u, pl.x1 - 0.5 * u, F.floor + 0.8 * u, z + 0.9 * u)); }
      for (let i = 0, n = Math.round((pl.x1 - pl.x0) / (2.2 * u)); i < n; i++) { const x = mix(pl.x0, pl.x1, (i + 0.5) / n); st(R(), () => B.box(x - 0.9 * u, F.floor, pl.z0 + 0.5 * u, x + 0.9 * u, F.floor + 0.8 * u, pl.z0 + 1.1 * u)); }
      { const z = mix(pl.z0, pl.z1, 0.42), n = 26; for (let i = 0; i < n; i++) st(0.4 + 0.2 * R(), () => B.box(pl.x0 - (i + 1) * 0.62 * u, F.floor - (i + 1) * 0.55 * u - 1.6 * u, z - 4.6 * u, pl.x0 - i * 0.62 * u + 0.2, F.floor - i * 0.55 * u, z + 4.6 * u, 0.5, 1)); }
      // plaza instruments: a floor dial cut in tenths, a mural quadrant, and three great rings
      const px = mix(pl.x0, pl.x1, 0.13), pz = mix(pl.z0, pl.z1, 0.085);
      B.at(px, F.floor, pz, 0.4, u * 0.84, () => {
        st(0.5, () => B.lathe(0, 0, 0, [[4.6, 0], [4.6, 0.4], [4.1, 0.4], [4.1, 0.8], [3.2, 0.8], [0, 0.82]], 24));
        B.part(M.BRASS, 0.7, () => { B.torus(0, 5.6, 0, 4.4, 0.09, 72, 6); B.torus(0, 5.6, 0, 4.1, 0.07, 72, 6, 'x'); B.torus(0, 5.6, 0, 3.8, 0.07, 72, 6, 'y'); B.lathe(0, 0.8, 0, [[0.5, 0], [0.16, 0.3], [0.12, 1]], 10); });
        B.part(M.BRASS, 0.9, () => { for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU, l = i % 5 ? 0.12 : 0.3; B.at(Math.cos(a) * 4.25, 5.6 + Math.sin(a) * 4.25, 0, 0, 1, () => B.box(-0.03 - Math.abs(Math.cos(a)) * l, -0.03 - Math.abs(Math.sin(a)) * l, -0.05, 0.03 + Math.abs(Math.cos(a)) * l, 0.03 + Math.abs(Math.sin(a)) * l, 0.05, 1, 1, true)); } });
        B.part(M.SUN, 0.4, () => B.lathe(0, 5.6, 0, [[0, -0.34], [0.3, -0.16], [0.34, 0.05], [0.2, 0.28], [0, 0.34]], 14));
      });
      for (const [t, v] of [[0.08, 0.72], [0.08, 0.9], [0.36, 0.08], [0.52, 0.06]]) { const x = mix(pl.x0, pl.x1, t), z = mix(pl.z0, pl.z1, v); B.part(M.BRASS, 0.5, () => B.lathe(x, F.floor, z, [[0.34 * u, 0], [0.1 * u, 0.3 * u], [0.08 * u, 2.6 * u], [0.3 * u, 2.8 * u]], 8)); B.part(M.LIGHT, 1, () => B.lathe(x, F.floor + 3.15 * u, z, [[0.05 * u, -0.35 * u], [0.28 * u, -0.15 * u], [0.28 * u, 0.15 * u], [0.03 * u, 0.36 * u]], 8)); }
      for (let i = 0; i < 9; i++) { const x = mix(pl.x0, pl.x1, 0.06 + 0.24 * R()), z = mix(pl.z0, pl.z1, 0.3 + 0.55 * R()); B.part(M.DARK, 0.5, () => { B.lathe(x, F.floor, z, [[0.2 * u, 0, 0.5], [0.13 * u, 0.5 * u], [0.18 * u, 0.95 * u], [0.06 * u, 1.08 * u]], 7); B.lathe(x, F.floor + 1.2 * u, z, [[0.02 * u, -0.12 * u], [0.1 * u, 0], [0.02 * u, 0.13 * u]], 6); }); }
      // the hall itself, written in the classroom's own metres
      B.at(F.O[0], F.O[1], F.O[2], F.yaw, F.k, () => {
        const X0 = -8.35, X1 = 8.3, Z0 = -1.6, Z1 = 13.2, Y = 6.0, xf = WINDOW.x - 0.03;
        st(0.3, () => B.box(X0 - 0.8, -0.65, Z0 - 0.8, X1 + 0.6, -0.02, Z1 + 0.8, 0.6, 1, true)); st(0.6, () => B.box(X0 - 1.5, -0.65, Z0 - 1.4, X1 + 1.1, -0.34, Z1 + 1.4, 0.6, 1, true));
        st(0.42, () => { B.box(X0, 0, Z0, xf, WINDOW.y0, Z1); }); st(0.47, () => B.box(X0, WINDOW.y1, Z0, xf, Y, Z1, 0.8, 1, true));
        st(0.51, () => B.box(X0, WINDOW.y0, Z0, xf, WINDOW.y1, WINDOW.z0)); st(0.55, () => B.box(X0, WINDOW.y0, WINDOW.z1, xf, WINDOW.y1, Z1));
        st(0.35, () => { B.box(xf, 0, Z0, X1, Y, Z0 + 0.4); B.box(xf, 0, Z1 - 0.4, X1, Y, Z1); B.box(X1 - 0.4, 0, Z0 + 0.4, X1, Y, Z1 - 0.4); });
        B.part(M.LIGHT, 0.62, () => B.quad([xf - 0.02, WINDOW.y0, WINDOW.z0], [xf - 0.02, WINDOW.y0, WINDOW.z1], [xf - 0.02, WINDOW.y1, WINDOW.z1], [xf - 0.02, WINDOW.y1, WINDOW.z0], -1, 0, 0));
        B.part(M.BRONZE, 0.4, () => { for (let i = 0; i <= 10; i++) { const z = mix(WINDOW.z0, WINDOW.z1, i / 10); B.box(xf - 0.1, WINDOW.y0, z - (i % 2 ? 0.035 : 0.06), xf - 0.02, WINDOW.y1, z + (i % 2 ? 0.035 : 0.06), 1, 1, true); } B.box(xf - 0.1, 3.69, WINDOW.z0, xf - 0.02, 3.75, WINDOW.z1, 1, 1, true); });
        // giant order at both ends, architrave, attic
        for (const [x, z] of [[X0 - 0.35, Z0 + 0.35], [X0 - 0.35, Z1 - 0.35], [X0 - 0.35, Z0 + 1.0], [X0 - 0.35, Z1 - 1.0]]) st(R(), () => B.lathe(x, -0.02, z, [[0.36, 0, 0.6], [0.36, 0.14], [0.26, 0.24], [0.27, 2.4], [0.23, 5.3], [0.36, 5.55], [0.36, 5.75]], 14));
        for (let i = 0; i < 6; i++) for (const sd of [-1, 1]) B.at(mix(X0 + 1.6, X1 - 1.4, i / 5), 0, sd < 0 ? Z0 : Z1, sd < 0 ? Math.PI : 0, 1, () => { st(R(), () => B.arch(2.5, 5.4, 0.35, 1.5, 4.4, 9, false)); B.part(M.DARK, 0.3, () => B.quad([-0.75, 0, -0.3], [0.75, 0, -0.3], [0.75, 4.4, -0.3], [-0.75, 4.4, -0.3], 0, 0, 1)); });
        st(0.62, () => B.box(X0 - 0.75, Y - 0.24, Z0 - 0.75, X1 + 0.5, Y + 0.22, Z1 + 0.75, 0.7, 1, true)); B.part(M.BRASS, 0.5, () => B.box(X0 - 0.8, Y + 0.22, Z0 - 0.8, X1 + 0.55, Y + 0.32, Z1 + 0.8, 1, 1, true));
        // the hall gets its own roof back: a low pitched roof over the old attic
        st(0.52, () => B.box(X0 - 0.85, Y + 0.25, Z0 - 0.85, X1 + 0.65, Y + 0.62, Z1 + 0.85, 0.7, 1, true));
        B.at((X0 + X1) / 2, Y + 0.62, (Z0 + Z1) / 2, 0, 1, () => B.gable(X1 - X0 + 1.5, 2.15, -(Z1 - Z0) / 2 - 0.9, (Z1 - Z0) / 2 + 0.9, 0));
        // the same desk as in the prologue, set out in front of the great window: this is where others went on with the page
        if (CL.cast) B.at(-14.2, 0.765 * 1.5, 7.2, -Math.PI / 2 + 0.25, 1.5, () => CL.cast.buildDesk(B, { sheet: true }));
      });
      // the observatory tower now stands on its own rock platform nearer the 03 viewing deck
      {
        const S = OBS_SITE(L), cx = 0, cz = 0, rr = OBS_RADIUS, hh = OBS_HEIGHT, k = F.k;
        B.at(S[0], S[1], S[2], F.yaw, k, () => {
          // independent rock platform: a paved cap, a floating underside, and a short approach to the door
          st(0.42, () => B.lathe(cx, 0, cz, [[rr + 4.2, -0.55], [rr + 4.0, 0], [0, 0.02]], 48));
          st(0.5, () => B.lathe(cx, -0.5, cz, [[rr + 4.0, 0], [rr + 3.4, -2.4], [rr + 1.2, -5.2], [rr - 2.5, -10.5], [rr - 6.5, -18], [3, -27], [0, -30]], 40));
          st(0.55, () => B.box(cx - 2.4, 0, cz + rr + 0.2, cx + 2.4, 0.16, cz + rr + 4.2, 0.7, 1));
          const gap = Math.asin((2.2 * 0.5) / rr) + 0.02, a0 = Math.PI / 2 + gap, a1 = Math.PI / 2 + TAU - gap;
          st(0.42, () => B.lathe(cx, 0, cz, [[rr + 0.65, 0], [rr + 0.65, 0.45], [rr, 0.45]], 48));
          st(0.47, () => B.lathe(cx, 0.45, cz, [[rr, 0], [rr, 4.65]], 56, a0, a1));
          st(0.52, () => B.lathe(cx, 5.1, cz, [[rr, 0], [rr, hh - 5.4], [rr + 0.28, hh - 5.1]], 56));
          st(0.58, () => B.lathe(cx, hh, cz, [[rr + 0.4, 0], [rr + 0.4, 0.3], [rr + 0.12, 0.42]], 56));
          // arched doorway frame
          B.at(cx, 0.45, cz + rr - 0.06, 0, 1, () => { st(0.5, () => B.arch(3.7, 4.65, 0.45, 2.2, 4.5, 12, true)); B.part(M.LIGHT, 0.8, () => B.quad([-1.05, 0.02, -0.35], [1.05, 0.02, -0.35], [1.05, 4.35, -0.35], [-1.05, 4.35, -0.35], 0, 0, 1)); });
          // warm windows around the tall drum
          for (const [wy, wr] of [[5.2, 1.5], [10.2, 1.35], [14.2, 1.2]]) {
            for (let i = 0; i < 12; i++) {
              const a = 0.42 + (i / 12) * (TAU - 0.84), r2 = rr + 0.035;
              B.at(cx + Math.sin(a) * r2, wy, cz + Math.cos(a) * r2, a, 1, () => B.part(M.LIGHT, 0.55 + 0.35 * ((i * 7) % 5) / 5, () => B.quad([-0.46, 0, 0], [0.46, 0, 0], [0.46, wr, 0], [-0.46, wr, 0], 0, 0, 1)));
            }
          }
          // slit dome; the gap is toward -z, the same side as the interior slit
          const prof = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI / 2; prof.push([rr * Math.cos(a) + 0.02, rr * 0.86 * Math.sin(a)]); }
          const slit = -Math.PI / 2, sh = 0.105;
          B.part(M.BRONZE, 0.5, () => B.lathe(cx, hh + 0.36, cz, prof, 48, slit + sh, slit + TAU - sh));
          B.part(M.BRASS, 0.6, () => { B.torus(cx, hh + 0.5, cz, rr + 0.1, 0.11, 64, 6, 'y'); for (let i = 0; i < 10; i++) { const a = slit + sh + 0.2 + ((TAU - 2 * sh - 0.4) * i) / 9; const c = Math.cos(a), n = Math.sin(a); for (let q = 0; q < 12; q++) { const [r0, y0] = prof[q], [r1, y1] = prof[q + 1], e = 0.06; B.quad([cx + c * (r0 + e) - n * e, hh + 0.36 + y0, cz + n * (r0 + e) + c * e], [cx + c * (r0 + e) + n * e, hh + 0.36 + y0, cz + n * (r0 + e) - c * e], [cx + c * (r1 + e) + n * e, hh + 0.36 + y1, cz + n * (r1 + e) - c * e], [cx + c * (r1 + e) - n * e, hh + 0.36 + y1, cz + n * (r1 + e) + c * e], c, 0.4, n); } } });
          // warm glow inside the dome, visible through the slit from any side
          B.part(M.LIGHT, 0.95, () => B.lathe(cx, hh + 6.2, cz, [[0.55, -1.2], [0.8, 0.2], [0.5, 1.6], [0, 2.0]], 12));
          B.part(M.LIGHT, 0.8, () => B.quad([cx - 0.42, hh + 1.0, cz - rr + 0.35], [cx + 0.42, hh + 1.0, cz - rr + 0.35], [cx + 0.42, hh + 6.4, cz - rr + 0.35], [cx - 0.42, hh + 6.4, cz - rr + 0.35], 0, 0, 1));
          // a thin warm edge around the doorway
          B.part(M.LIGHT, 0.65, () => { B.box(cx - 1.17, 0.5, cz + rr + 0.12, cx - 1.09, 4.95, cz + rr + 0.18, 1, 1, true); B.box(cx + 1.09, 0.5, cz + rr + 0.12, cx + 1.17, 4.95, cz + rr + 0.18, 1, 1, true); B.box(cx - 1.17, 4.95, cz + rr + 0.12, cx + 1.17, 5.03, cz + rr + 0.18, 1, 1, true); });
        });
      }
    });
    return F;
  }

  // ───────────────────────────── 2. Landing compositions ─────────────────────────────
  /* p camera, l aim, f vertical field of view (radians), pivot orbit centre, yaw/pitch limits, near = the closest approach. */
  function placePoses(L) {
    const P = L.portrait, lamp = (g, s = 0.5) => L.lampPos(g, s);
    return {
      waves: P ? { p: [-128, 238, -96], l: [6, 128, -400], f: 1.12, pivot: [0, 130, -330], yaw: [-0.75, 1.25], pitch: [-0.4, 0.55], near: { p: [-62, 118, -300], l: [40, 112, -372] } }
        : { p: [-214, 178, -98], l: [18, 118, -372], f: 0.86, pivot: [0, 125, -320], yaw: [-0.7, 1.35], pitch: [-0.35, 0.6], near: { p: [-118, 112, -300], l: [40, 108, -372] } },
      sea: P ? { p: [-7, 69, -246], l: [10, 104, -520], f: 1.18, pivot: [0, 66, -300], yaw: [-0.9, 0.9], pitch: [-0.35, 0.3] }
        : { p: [-15, 66, -246], l: [18, 84, -520], f: 0.94, pivot: [0, 62, -300], yaw: [-1.0, 1.0], pitch: [-0.35, 0.3] },
      lamps: P ? { home: [-30, 16, 76], homeAim: [135, -22, -205], off: [-21, 24, 74], aim: [22, 118, -420], f: 1.12, yaw: [-1.4, 1.4], pitch: [-0.5, 0.6] } : { home: [-28, 4, 36], homeAim: [15, 17, -96], off: [-52, 20, 62], aim: [70, 96, -420], f: 0.92, yaw: [-1.6, 1.6], pitch: [-0.5, 0.7] },
      room: { f: P ? 1.02 : 0.92 }, lamp
    };
  }
  CL.places = { WINDOW, observatoryFrame, observatoryBuilding, buildObservatory, placePoses };

  // ───────────────────────────── 3. Install into a world ─────────────────────────────
  CL.installPlaces = async function installPlaces(c) {
    const { THREE, L, U, lib, glsl, material, uber, glow, scene, fxScene, keep, tex2, gammas, NZ, isles, st, pose, camera, C0, dirMain, mainFov, flat, val, addFx, decalGeo, decalOpts, screenOf, breathe, onEvent, reducedMotion, sunDir, quatOf } = c;
    const V3 = THREE.Vector3, portrait = L.portrait, POSES = placePoses(L), OB = observatoryFrame(L), OB_B = observatoryBuilding(L), v3 = a => new V3(a[0], a[1], a[2]), isleByX = x => isles.find(j => j.x === x);
    const DOORS = {
      room: { frame: OB, corners: [[WINDOW.x, WINDOW.y0, WINDOW.z0], [WINDOW.x, WINDOW.y0, WINDOW.z1], [WINDOW.x, WINDOW.y1, WINDOW.z1], [WINDOW.x, WINDOW.y1, WINDOW.z0]], gate: WINDOW.gate,
        past: p => p[0] > WINDOW.x, near: p => Math.hypot(p[0] - WINDOW.gate[0], p[1] - WINDOW.gate[1], p[2] - WINDOW.gate[2]) < 16, inside: p => p[0] > WINDOW.x && Math.hypot(p[0] - WINDOW.gate[0], p[1] - WINDOW.gate[1], p[2] - WINDOW.gate[2]) < 16, dist: p => WINDOW.x - p[0] },
      observatory: { frame: OB_B, pin: [0, OB_B.height + 6, 0], corners: [[-1.1, 0, OB_B.doorZ], [1.1, 0, OB_B.doorZ], [1.1, 4.5, OB_B.doorZ], [-1.1, 4.5, OB_B.doorZ]], gate: [0, 1.3, OB_B.doorZ],
        past: p => p[2] < OB_B.doorZ, near: p => Math.hypot(p[0], p[1] - 1.3, p[2] - OB_B.doorZ) < 12, inside: p => p[2] < OB_B.doorZ && Math.hypot(p[0], p[1] - 1.3, p[2] - OB_B.doorZ) < 12, dist: p => p[2] - OB_B.doorZ }
    };
    const w = { waves: 0, sea: 0, lamps: 0, isles: 0, room: 0 }; // presence of each place's own scenery, 0…1
    const rig = { id: 'front', isle: 19, zero: 1, zeroF: 1, yaw: 0, pitch: 0, zoom: 0, zoomTo: 0, vy: 0, vp: 0, dragging: false, sail: 0 };
    const add = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.matrixAutoUpdate = false; scene.add(m); return m; };
    const inst = (src, attrs, count) => { const g = keep(new THREE.InstancedBufferGeometry()); if (src.index) g.index = src.index; for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, a); for (const [k, a, n] of attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, n)); g.instanceCount = count; return g; };
    const { HEAD, HASH, WAVE, SKY, PBR } = glsl, VP = 'uniform mat4 viewMatrix,projectionMatrix;';

    // ── 3a. 声柱长堤 · the staircase as walkable basalt, one homothety nearer than every island
    const CW = { d: portrait ? 250 : 262, per: 6, rows: portrait ? 7 : 9 }, NCW = 58 * CW.per, cwX = new Float64Array(NCW).map((_, i) => 2 + (i + 0.5) / CW.per), cwBase = cwX.map(x => smoothBase(x)), cwPart = Float64Array.from(cwBase), cwProf = new Float32Array(NCW);
    let cwK = 0, shownK = -1; const cwTex = tex2(cwProf, NCW, 1, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter), cwExact = c.computeExactPsi(cwX, 60).psi;
    function setCauseway(k) {
      if (k === shownK) return; shownK = k; const n = Math.floor(k), fr = k - n; if (n < cwK) { cwPart.set(cwBase); cwK = 0; }
      while (cwK < n) { const g = gammas[cwK++]; for (let i = 0; i < NCW; i++) cwPart[i] -= waveTerm(cwX[i], g); }
      for (let i = 0; i < NCW; i++) cwProf[i] = cwPart[i] - (fr > 0 && n < NZ ? fr * waveTerm(cwX[i], gammas[n]) : 0); cwTex.needsUpdate = true;
    }
    U.uCause = val(0); U.uSweep = val(-1); U.uKhot = val(0); U.tCw = val(cwTex); U.tCwE = val(tex2(Float32Array.from(cwExact), NCW, 1, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter)); setCauseway(NZ);
    { const P = [], N = [], I = [], hex = i => [Math.cos((i + 0.5) * TAU / 6), Math.sin((i + 0.5) * TAU / 6)]; let n = 0; const v = (x, t, z, o, nx, ny, nz) => { P.push(x, t, z, o); N.push(nx, ny, nz); return n++; };
      for (let i = 0; i < 6; i++) { const a = hex(i), b = hex(i + 1), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(...m), nx = m[0] / l, nz = m[1] / l; const q = [v(a[0], 0, a[1], 0, nx, 0, nz), v(b[0], 0, b[1], 0, nx, 0, nz), v(b[0], 1, b[1], 0.16, nx, 0, nz), v(a[0], 1, a[1], 0.16, nx, 0, nz)]; I.push(q[0], q[1], q[2], q[0], q[2], q[3]); const e = [v(a[0], 1, a[1], 0.16, nx * 0.7, 0.7, nz * 0.7), v(b[0], 1, b[1], 0.16, nx * 0.7, 0.7, nz * 0.7), v(b[0] * 0.84, 1, b[1] * 0.84, 0, nx * 0.4, 0.9, nz * 0.4), v(a[0] * 0.84, 1, a[1] * 0.84, 0, nx * 0.4, 0.9, nz * 0.4)]; I.push(e[0], e[1], e[2], e[0], e[2], e[3]); const t = [v(a[0] * 0.84, 1, a[1] * 0.84, 0, 0, 1, 0), v(b[0] * 0.84, 1, b[1] * 0.84, 0, 0, 1, 0), v(0, 1, 0, 0.02, 0, 1, 0)]; I.push(...t); }
      const src = new THREE.BufferGeometry(); src.setAttribute('position', new THREE.Float32BufferAttribute(P, 4)); src.setAttribute('aNn', new THREE.Float32BufferAttribute(N, 3)); src.setIndex(I);
      const n2 = NCW * CW.rows, A = new Float32Array(n2 * 4), B = new Float32Array(n2 * 2), R = rng(262), dx = (L.a * CW.d) / 1000 / CW.per; for (let r = 0; r < CW.rows; r++) for (let i = 0; i < NCW; i++) { const o = r * NCW + i; A.set([cwX[i] + (r % 2 ? 0.5 / CW.per : 0) - 0.25 / CW.per, r * dx * 0.87, R(), i], o * 4); B.set([r / (CW.rows - 1), isles.some(j => j.x === Math.round(cwX[i] - 0.5 / CW.per) && cwX[i] - j.x < 0.6 / CW.per + 0.02) ? 1 : 0], o * 2); }
      const vs = `${HEAD}${HASH}${WAVE} in vec4 position; in vec3 aNn; in vec4 iA; in vec2 iB; ${VP} uniform sampler2D tCw; uniform float uCause; out vec3 vW,vN; out vec4 vQ; flat out vec4 vI;
void main(){ float d=${CW.d.toFixed(1)}+iA.y,s=d/D0,P=texelFetch(tCw,ivec2(int(iA.w+.5),0),0).r+detune(iA.x); float g=clamp(uCause*1.7-(iA.x-2.)/58.*.55-iA.z*.15,0.,1.); g=g*g*(3.-2.*g); float yt=C0Y+(RISE+P*BY)*s-(1.-g)*150.+(iA.z-.5)*.22,yb=min(38.,yt-8.); float r=AX*s/${CW.per.toFixed(1)}*.565; vec3 p=vec3((iA.x-XC)*AX*s+position.x*r,mix(yb,yt-position.w,position.y),-d+position.z*r); vW=p; vN=aNn; vQ=vec4(yt-p.y,iA.x,position.y,P); vI=vec4(iA.z,iB,g); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(uCause<.002) gl_Position=vec4(2.,2.,2.,1.); }`;
      const fs = `${HEAD}${HASH}${SKY}${PBR} in vec3 vW,vN; in vec4 vQ; flat in vec4 vI; out vec4 o; uniform vec3 cameraPosition; uniform sampler2D tNoise,tCwE; uniform float uDet,uSweep,uKhot;
void main(){ vec3 N=normalize(vN),V=cameraPosition-vW; float d=length(V); V/=d; float slim=N.y>.5?0.:smoothstep(.12,.55,d*.0013/(AX*.262/${CW.per.toFixed(1)}*max(abs(V.z),.06))); N=normalize(mix(N,vec3(-.12,0.,1.),slim)); float n=texture(tNoise,vec2(vW.x*.021+vI.x*3.*(1.-slim),vW.y*.012)).r,n2=texture(tNoise,vec2(vW.x*.11+vI.x,vW.y*.09+vW.z*.07)).r,n3=texture(tNoise,vW.xz*.23).b;
  float cr=h11(floor(vQ.y*12.+.5)*3.17+vI.y*51.),jt=vQ.x*.15+cr*9.,fw=max(.15*fwidth(vW.y),slim),jo=(1.-smoothstep(.02,.02+fw*1.3,abs(fract(jt)-.5)*.9))*step(.5,vQ.x)*(1.-smoothstep(.2,.7,fw)); float top=smoothstep(.6,.9,N.y);
  vec3 alb=mix(vec3(.185,.175,.165),vec3(.36,.335,.295),n*.7+n2*.45)*mix(.78+.42*vI.x,1.,slim); alb=mix(alb,vec3(.66,.60,.50)*(.82+.34*n3)*(.9+.2*vI.x),top); alb*=1.-.45*jo; alb*=1.+slim*(.55+.35*sin(vW.x*2.1)*smoothstep(.9,.3,d*.004)); alb=mix(alb,vec3(.12,.17,.10),smoothstep(.55,.8,n2+vQ.x*.002)*smoothstep(8.,40.,vQ.x)*.55);
  float me=0.,ro=mix(.72,.6,top); if(vI.z>.5&&(top>.5||vQ.x<.9||(vI.y<.01&&fract(vQ.x*.22)<.72&&vQ.x<34.))){ alb=vec3(.84,.60,.27); me=1.; ro=.3; }
  float lv=(vW.y-C0Y)/((D0-1000.+${CW.d.toFixed(1)})/D0)-RISE,ps=lv/BY,lf=fwidth(ps),ln1=1.-smoothstep(lf*.6,lf*1.6+.02,abs(fract(ps*.1+.5)-.5)*10.); if(top<.5&&ps>-1.) alb=mix(alb,vec3(.10,.085,.07),ln1*.75);
  float ao=mix(.42,1.,smoothstep(34.,2.,vQ.x))*mix(.72,1.,vI.y>.01?1.:.9); vec3 emi=alb*vec3(.10,.055,.026);
  float ds=abs(log(max(vQ.y,1.))-log(max(uSweep,1.))); emi+=vec3(1.,.62,.26)*exp(-ds*ds*900.)*step(1.5,uSweep)*(.35+top)*exp(-vQ.x*.10)*1.1;
  float dv=vQ.w-texelFetch(tCwE,ivec2(clamp(int((vQ.y-2.)*${CW.per.toFixed(1)}+.5),0,${NCW - 1}),0),0).r; emi+=mix(vec3(1.,.50,.18),vec3(.25,.62,.72),step(0.,dv))*min(abs(dv)*.10,.42)*exp(-vQ.x*.35)*uKhot; emi+=vec3(1.1,.20,.06)*uDet*.10*exp(-vQ.x*.05);
  vec3 c=shade(alb,ro,me,N,V,1.,ao,emi)+lan(vW,N,alb); o=vec4(applyFog(c,vW,cameraPosition,1.),1.); }`;
      c.causeway = add(inst(src, [['iA', A, 4], ['iB', B, 2]], n2), material(vs, fs)); c.report.triangles += (I.length / 3) * n2; }
    // numerals set into the front of the causeway, one per step
    { const s = CW.d / 1000, dl = isles.map((j, k) => { const width = clamp((j.x1 - j.x) * L.a * s * 0.8, 3.2, 8.5), x = ((j.x + j.x1) / 2 - L.xc) * L.a * s, y = 90 + (8 + j.psi * L.b) * s - width * 0.95; const zb = -CW.d - (CW.rows - 1) * L.a * s / CW.per * 0.87 - L.a * s / CW.per * 0.62 - 0.3; return [{ idx: k, w: width, n: [0, 0, 1], pt: (a, b) => [x + a, y + b, -CW.d + 0.62] }, { idx: k, w: width * 1.15, n: [0, 0, -1], pt: (a, b) => [x - a, y + b - 1, zb] }]; }).flat(); c.cwDecal = new THREE.Mesh(decalGeo(dl), material(lib.decalVS, lib.decalFS, { uFogS: flat.uFogS, uDissolve: (U.uCwNum = val(1)), uDet: val(0) }, decalOpts)); c.cwDecal.frustumCulled = false; c.cwDecal.renderOrder = 6; scene.add(c.cwDecal); }
    await breathe();

    // 桥头台 · where the first wave comes ashore: a round quay, a tuning fork as tall as a house, and the people who listen
    { const b = makeBuilder(), d1 = gammas[0] * L.G1, u = d1 / 339, R = rng(77), x2 = ((2.55 - L.xc) * L.a * d1) / 1000, top = c.bridgeY(2.7, gammas[0], d1) - 0.6; c.pierAt = [x2 - 9.5 * u, top, -d1];
      b.at(x2 - 9.5 * u, top, -d1, 0, u, () => {
        b.part(M.PAVE, 0.4, () => b.lathe(0, 0, 0, [[14.6, -0.01, 0.8], [14.6, 0], [0, 0.02]], 48)); b.part(M.STONE, 0.45, () => b.lathe(0, 0, 0, [[12, -96, 0.3], [11, -40, 0.4], [11.4, -12, 0.55], [13, -6, 0.6], [15.4, -2.2, 0.8], [15.4, -0.5], [14.6, 0]], 48));
        for (const r of [5, 9.2, 12.6]) b.part(M.BRASS, 0.6, () => b.torus(0, 0.05, 0, r, 0.09, 64, 4, 'y')); b.part(M.BRASS, 0.9, () => { for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU, l = i % 5 ? 0.7 : 1.7, C = Math.cos(a), S = Math.sin(a), e = 0.05; b.quad([C * 12.6 - S * e, 0.07, S * 12.6 + C * e], [C * 12.6 + S * e, 0.07, S * 12.6 - C * e], [C * (12.6 - l) + S * e, 0.07, S * (12.6 - l) - C * e], [C * (12.6 - l) - S * e, 0.07, S * (12.6 - l) + C * e], 0, 1, 0); } });
        for (let i = 0; i < 40; i++) { const a = ((i + 0.5) / 40) * TAU; if (Math.cos(a) > 0.9) continue; b.part(M.STONE, R(), () => b.lathe(Math.cos(a) * 14.1, 0, Math.sin(a) * 14.1, [[0.3, 0, 0.6], [0.3, 0.2], [0.14, 0.3], [0.25, 0.8], [0.14, 1.2], [0.27, 1.3], [0.27, 1.4]], 8)); } b.part(M.STONE, 0.6, () => b.lathe(0, 1.4, 0, [[13.75, 0], [13.75, 0.3], [14.45, 0.3], [14.45, 0]], 56, 0.47, TAU - 0.47));
        for (const z of [-6.2, 6.2]) { b.part(M.STONE, 0.4, () => { b.box(11.4, 0, z - 0.9, 13.2, 3.6, z + 0.9); b.box(11.2, 3.6, z - 1.1, 13.4, 4.1, z + 1.1, 0.8, 1, true); }); b.part(M.LIGHT, 1, () => b.lathe(12.3, 5.0, z, [[0.1, -0.7], [0.55, -0.35], [0.55, 0.35], [0.05, 0.8]], 9)); b.part(M.BRASS, 0.5, () => { b.lathe(12.3, 4.1, z, [[0.6, 0], [0.25, 0.25]], 9); b.lathe(12.3, 5.75, z, [[0.62, 0], [0.1, 0.42], [0, 0.8]], 9); }); }
        // the fork: two tines, a yoke and a sounding box
        b.at(-1.5, 0, -8.4, 0.5, 1, () => { b.part(M.WALNUT, 0.5, () => b.box(-1.9, 0, -1.1, 1.9, 1.3, 1.1, 0.7, 1)); b.part(M.BRASS, 0.75, () => { b.lathe(0, 1.3, 0, [[0.5, 0], [0.26, 0.3], [0.24, 2.4]], 12); const n = 14, r0 = 0.72, r1 = 1.24; let q = -1; for (const [z, nz] of [[0.3, 1], [-0.3, -1]]) { q = -1; for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n) * Math.PI, C = Math.cos(a), S = Math.sin(a), v = b.vert(C * r0, 4.9 + S * r0, z, 0, 0, nz); b.vert(C * r1, 4.9 + S * r1, z, 0, 0, nz); if (i) { b.tri(q, q + 1, v); b.tri(v, q + 1, v + 1); } q = v; } } for (const r of [r0, r1]) { q = -1; for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n) * Math.PI, C = Math.cos(a), S = Math.sin(a), g = r > 1 ? 1 : -1, v = b.vert(C * r, 4.9 + S * r, 0.3, C * g, S * g, 0); b.vert(C * r, 4.9 + S * r, -0.3, C * g, S * g, 0); if (i) { b.tri(q, q + 1, v); b.tri(v, q + 1, v + 1); } q = v; } } b.box(-1.24, 4.9, -0.3, -0.72, 13.2, 0.3, 1, 1); b.box(0.72, 4.9, -0.3, 1.24, 13.2, 0.3, 1, 1); }); });
        // a listener's desk with a long string on it, and four people
        b.part(M.WALNUT, 0.6, () => { b.box(-4.4, 1.15, 6.6, 3.2, 1.4, 7.9, 0.8, 1, true); for (const X of [-4, 2.8]) b.box(X - 0.12, 0, 6.8, X + 0.12, 1.2, 7.7); }); b.part(M.BRASS, 0.9, () => { b.box(-4.1, 1.62, 7.2, 2.9, 1.66, 7.26, 1, 1, true); for (const X of [-4.1, -0.6, 2.85]) b.box(X - 0.06, 1.4, 6.9, X + 0.06, 1.64, 7.6); });
        for (const [X, Z, h] of [[2.6, -5.6, 1], [5.4, 3.4, 1.02], [6.6, 4.3, 0.94], [-0.4, 9.2, 0.97]]) b.part(M.DARK, 0.5, () => { b.lathe(X, 0, Z, [[0.42, 0, 0.5], [0.28, 0.85 * h], [0.36, 1.6 * h], [0.12, 1.8 * h]], 9); b.lathe(X, 2.05 * h, Z, [[0.04, -0.23], [0.19, -0.04], [0.17, 0.12], [0, 0.23]], 9); });
      }); c.pier = add(keep(b.finish(THREE)), uber(false, flat)); c.pier.visible = false; }
    { const [X, Y, Z] = c.pierAt, at = (x, y, z) => [X + x, Y + y, Z + z]; Object.assign(POSES.waves, portrait ? { p: at(-58, 25, -6), l: at(200, 54, 36), f: 1.24, pivot: at(0, 8, 0), yaw: [-0.7, 1.1], pitch: [-0.3, 0.5], near: { p: at(4, 7, 1), l: at(200, 60, -4) } } : { p: at(-45, 24, 10), l: at(200, 27, -15), f: 1.0, pivot: at(0, 8, 0), yaw: [-0.7, 1.2], pitch: [-0.3, 0.55], near: { p: at(6, 8, 2), l: at(200, 56, -6) } }); }
    // ── 3b. 灯列 · graduated rings on lamps 1–40 (this project's own runs); 41–100 stay bare
    U.uDig = val(1); U.uSel = val(-1); U.uRing = val(0); U.uSpread = val(0);
    const ringGeo = (() => { const b = makeBuilder(); b.part(M.BRASS, 0.5, () => { b.torus(0, 0, 0, 1, 0.022, 72, 5); b.torus(0, 0, 0, 0.8, 0.010, 60, 4); }); const bar = (a, r0, r1, w, t) => { const C = Math.cos(a), S = Math.sin(a), p = (r, e, z) => [C * r - S * e, S * r + C * e, z]; for (const z of [t, -t]) b.quad(p(r0, -w, z), p(r1, -w, z), p(r1, w, z), p(r0, w, z), 0, 0, Math.sign(z)); for (const e of [w, -w]) b.quad(p(r0, e, -t), p(r1, e, -t), p(r1, e, t), p(r0, e, t), -S * Math.sign(e), C * Math.sign(e), 0); };
      b.part(M.BRASS, 0.9, () => { for (let i = 0; i < 30; i++) bar((i / 30) * TAU, 0.985, i % 5 ? 1.07 : 1.13, 0.006, 0.012); }); b.part(M.BRONZE, 0.9, () => { for (let i = 0; i < 30; i++) bar(((i + 0.5) / 30) * TAU, 0.985, 1.045, 0.004, 0.009); }); return keep(b.finish(THREE)); })();
    { const n = 40, A = new Float32Array(n * 4), lp = i => L.lampPos(gammas[i]); for (let i = 0; i < n; i++) A.set([...lp(i), i], i * 4);
      const vs = `${HEAD} in vec3 position; in vec4 aN,aM; in vec4 iR; ${VP} uniform float uTime,uDig,uRing,uSel; out vec3 vW,vN; flat out vec2 vI; void main(){ float d=-iR.z,k=pow(d/339.,.42)*mix(9.,7.4,step(.5,iR.w)),sel=step(abs(iR.w-uSel),.5); k*=uRing*(1.+.28*sel); vec3 p=position; int id=int(aM.x*255.+.5); if(id==2) { float r=length(p.xy); p*=mix(.0,1.,step(.001,uDig))*1.; p.xy*=mix(.97/max(r,.01),1.,uDig); } float a=iR.w*.7+uTime*.05*(mod(iR.w,2.)>.5?1.:-1.)*(1.+2.*sel),t=.42*sin(iR.w*2.4),ca=cos(a),sa=sin(a),ct=cos(t),s=sin(t); mat3 m=mat3(ca,sa,0.,-sa,ca,0.,0.,0.,1.)*1.; vec3 q=m*p,nn=m*aN.xyz; q=vec3(q.x*ct+q.z*s,q.y,q.z*ct-q.x*s); nn=vec3(nn.x*ct+nn.z*s,nn.y,nn.z*ct-nn.x*s); vec3 w=iR.xyz+q*k; vW=w; vN=nn; vI=vec2(float(id),sel); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
      const fs = `${HEAD}${HASH}${SKY}${PBR} in vec3 vW,vN; flat in vec2 vI; out vec4 o; uniform vec3 cameraPosition; uniform float uDig; void main(){ vec3 N=normalize(vN),V=cameraPosition-vW; float d=length(V); V/=d; if(!gl_FrontFacing) N=-N; vec3 alb=vI.x<2.5?vec3(.52,.62,.60):vec3(.82,.60,.28); vec3 emi=alb*vec3(1.,.62,.28)*(.10+.75*vI.y); vec3 c=shade(alb,.3,1.,N,V,1.,1.,emi); o=vec4(applyFog(c,vW,cameraPosition,1.),1.); }`;
      c.rings = add(inst(ringGeo, [['iR', A, 4]], n), material(vs, fs, {}, { side: THREE.DoubleSide })); }
    // evaluation error as a soft shell round each of the forty: radius follows log10 of the stored residual (an exaggerated, monotone scale)
    { const g = new THREE.BufferGeometry(); g.setAttribute('aQ', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = new Float32Array(NZ * 4), E = new Float32Array(NZ * 2); gammas.forEach((q, i) => { const e = c.residuals?.[i]; A.set([...L.lampPos(q), i], i * 4); E.set(e ? [clamp(1 + Math.log10(e[0]) / 62, 0.05, 1), clamp(1 + Math.log10(e[1]) / 62, 0.02, 1)] : [-1, -1], i * 2); });
      const vs = `${HEAD} in vec2 aQ; in vec4 iR; in vec2 iE; ${VP} uniform vec3 uRt,uUp; uniform float uDig,uRing,uSel; out vec2 vQ; flat out vec3 vI; void main(){ float e=mix(iE.x,iE.y,uDig),k=pow(-iR.z/339.,.42),sel=step(abs(iR.w-uSel),.5),own=step(0.,iE.x); float r=k*mix(6.2,3.6+e*13.,own)*(1.+.2*sel); vQ=aQ; vI=vec3(own,sel,iR.w); gl_Position=projectionMatrix*viewMatrix*vec4(iR.xyz+(normalize(uRt)*aQ.x+normalize(uUp)*aQ.y)*r,1.); }`;
      const fs = `${HEAD} in vec2 vQ; flat in vec3 vI; out vec4 o; uniform float uRing,uTime; void main(){ float r=length(vQ),an=atan(vQ.y,vQ.x); if(r>1.) discard; float ring,a; vec3 c; if(vI.x>.5){ ring=smoothstep(.62,.95,r)*(1.-smoothstep(.95,1.,r)); a=ring*(.22+.5*vI.y); c=vec3(1.,.66,.32); } else { float da=smoothstep(.0,.06,abs(fract(an/6.2831853*24.+uTime*.02)-.5)-.2),fr=fwidth(r)*1.3; ring=(1.-smoothstep(.007,.007+fr,abs(r-.94)))*da; a=ring*(.30+.55*vI.y); c=vec3(.62,.80,.92); } o=vec4(c*a*uRing,a*.12*uRing); }`;
      c.shells = addFx(inst(g, [['iR', A, 4], ['iE', E, 2]], NZ), material(vs, fs, {}, glow), 6); }
    // platform of the first zero: a round terrace with railing, sextant and a stair that ends in the clouds
    { const b = makeBuilder(), [x, y, z] = L.lampPos(gammas[0]), R = rng(14), q = portrait ? 0.8 : 1; b.at(x, y - 17 * q, z, 0, q, () => {
        b.part(M.PAVE, 0.4, () => b.lathe(0, 0, 0, [[29, 0, 0.8], [29, 0.01], [0, 0.02]], 64)); b.part(M.STONE, 0.5, () => b.lathe(0, 0, 0, [[4, -150, 0.3], [7, -60, 0.4], [9, -26, 0.5], [16, -13, 0.55], [27, -4.5, 0.6], [30.4, -3.2, 0.8], [30.4, -0.4], [29, 0]], 48));
        for (let i = 0; i < 4; i++) b.part(M.BRASS, 0.5 + i * 0.1, () => b.torus(0, 0.06, 0, 8 + i * 5.4, 0.13, 72, 4, 'y')); b.part(M.BRASS, 0.9, () => { for (let i = 0; i < 100; i++) { const a = (i / 100) * TAU, l = i % 10 ? 1 : 2.4, c0 = Math.cos(a), s0 = Math.sin(a), e = 0.07; b.quad([c0 * 26.6 - s0 * e, 0.09, s0 * 26.6 + c0 * e], [c0 * 26.6 + s0 * e, 0.09, s0 * 26.6 - c0 * e], [c0 * (26.6 - l) + s0 * e, 0.09, s0 * (26.6 - l) - c0 * e], [c0 * (26.6 - l) - s0 * e, 0.09, s0 * (26.6 - l) + c0 * e], 0, 1, 0); } });
        for (let i = 0; i < 56; i++) { const a = (i / 56) * TAU; if (Math.abs(a - Math.PI * 1.5) < 0.24) continue; b.part(M.STONE, R(), () => b.lathe(Math.cos(a) * 28.6, 0, Math.sin(a) * 28.6, [[0.42, 0, 0.6], [0.42, 0.25], [0.2, 0.4], [0.34, 1.1], [0.2, 1.7], [0.36, 1.85], [0.36, 2.0]], 8)); } b.part(M.STONE, 0.6, () => b.lathe(0, 2.0, 0, [[28.1, 0], [28.1, 0.4], [29.1, 0.4], [29.1, 0]], 64, -Math.PI / 2 + 0.26, Math.PI * 1.5 - 0.26));
        for (const a of [0.5, 2.6, 3.7, 5.8]) { const X = Math.cos(a) * 23.6, Z = Math.sin(a) * 23.6; b.part(M.BRASS, 0.5, () => b.lathe(X, 0, Z, [[0.6, 0], [0.2, 0.4], [0.14, 4.8], [0.55, 5.1]], 8)); b.part(M.LIGHT, 1, () => b.lathe(X, 5.8, Z, [[0.1, -0.7], [0.5, -0.3], [0.5, 0.3], [0.06, 0.7]], 8)); }
        // the sextant: sixty degrees of arc on a pier, sighting along the row
        b.at(-14, 0, 9, 0.3, 1, () => { b.part(M.STONE, 0.4, () => b.box(-1.1, 0, -1.1, 1.1, 2.2, 1.1)); b.part(M.BRASS, 0.7, () => { const r0 = 4.2; let base = -1; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 - Math.PI / 6 + (i / 24) * Math.PI / 3, C = Math.cos(a), S = Math.sin(a), v = b.vert(C * r0, 6.6 + S * r0, 0.1, 0, 0, 1); b.vert(C * (r0 + 0.4), 6.6 + S * (r0 + 0.4), 0.1, 0, 0, 1); if (i) { b.tri(base, base + 1, v); b.tri(v, base + 1, v + 1); } base = v; } b.box(-0.09, 2.2, -0.09, 0.09, 6.7, 0.09); b.at(0, 6.6, 0, 0.0, 1, () => { b.box(-2.3, -0.16, -0.16, 2.3, 0.16, 0.16, 1, 1, true); }); }); });
        b.part(M.WALNUT, 0.5, () => { b.box(12.4, 1.6, 6.4, 16.8, 1.85, 9.2, 0.8, 1, true); for (const [X, Z] of [[12.6, 6.6], [16.6, 6.6], [12.6, 9], [16.6, 9]]) b.box(X - 0.12, 0, Z - 0.12, X + 0.12, 1.6, Z + 0.12); }); b.part(M.STONE, 0.95, () => { b.box(13, 1.86, 6.9, 15, 1.9, 8.6); b.box(15.2, 1.86, 7.2, 16.4, 1.95, 8.2); });
        for (const [X, Z] of [[11, 10.6], [17.4, 5.2], [-9.6, 11.4]]) b.part(M.DARK, 0.5, () => { b.lathe(X, 0, Z, [[0.5, 0, 0.5], [0.33, 1], [0.43, 1.9], [0.15, 2.15]], 8); b.lathe(X, 2.45, Z, [[0.05, -0.28], [0.23, -0.05], [0.2, 0.14], [0, 0.28]], 8); });
      }); c.deck = add(keep(b.finish(THREE)), uber(false, flat)); }
    await breathe();
    // 间距珠: 99 normalised gaps leave the row and restack as a histogram, with the two reference laws as dotted lines
    const spacings = c.spacings || [], SP = { bins: 12, max: 2.8 }; SP.step = SP.max / SP.bins;
    { const n = spacings.length, dots = 57, total = n + dots * 2, A = new Float32Array(total * 4), B = new Float32Array(total * 4), fill = new Array(SP.bins).fill(0), k = portrait ? 0.62 : 1, o = portrait ? [-46, 262, -430] : [-216, 196, -470], ux = portrait ? [0.97, 0, -0.2] : [0.94, 0, -0.34], cw = 15 * k, ch = 7.2 * k, at = (s, h) => [o[0] + ux[0] * (s / SP.step) * cw, o[1] + h * ch, o[2] + ux[2] * (s / SP.step) * cw];
      spacings.forEach((s, i) => { const b = Math.min(SP.bins - 1, Math.floor(s / SP.step)), m = L.lampPos((gammas[i] + gammas[i + 1]) / 2), q = at((b + 0.5) * SP.step, fill[b]++ + 0.5); A.set([...m, i / n], i * 4); B.set([...q, 0], i * 4); });
      for (let t = 0; t < 2; t++) for (let i = 0; i < dots; i++) { const s = (i / (dots - 1)) * SP.max, d = t ? (32 / (Math.PI * Math.PI)) * s * s * Math.exp(-(4 / Math.PI) * s * s) : Math.exp(-s), q = at(s, d * n * SP.step), a = n + t * dots + i; A.set([q[0], q[1] - 60, q[2], i / dots], a * 4); B.set([...q, 1 + t], a * 4); }
      c.histAt = at; c.histFill = fill; const sp = new THREE.IcosahedronGeometry(1, 2), g = new THREE.BufferGeometry(); g.setAttribute('position', sp.getAttribute('position'));
      const vs = `${HEAD} in vec3 position; in vec4 iA,iB; ${VP} uniform float uSpread; out vec3 vN,vW; flat out float vT; void main(){ float e=clamp(uSpread*1.8-iA.w*.8,0.,1.); e=e*e*(3.-2.*e); vec3 c=mix(iA.xyz,iB.xyz,e); c.y+=sin(e*3.14159)*60.*step(iB.w,.5); float r=(iB.w<.5?mix(${(portrait ? 1.5 : 2.4).toFixed(1)}*pow(-iA.z/339.,.4),${(3.0 * k).toFixed(2)},e):iB.w<1.5?${(0.62 * k).toFixed(2)}*step(.5,mod(floor(iA.w*57.+.5),2.)):${(1.0 * k).toFixed(2)})*smoothstep(0.,.06,uSpread); vT=iB.w; vN=position; vW=c+position*r; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
      const fs = `${HEAD}${SKY} in vec3 vN,vW; flat in float vT; out vec4 o; uniform vec3 cameraPosition; void main(){ vec3 V=normalize(cameraPosition-vW); float f=max(dot(normalize(vN),V),0.); vec3 c=vT<.5?mix(vec3(1.5,.62,.20),vec3(3.0,1.85,.86),f*f):vT<1.5?vec3(.42,.66,.86):vec3(1.9,1.45,.85); o=vec4(applyFog(c,vW,cameraPosition,.6),1.); }`;
      c.beads = add(inst(g, [['iA', A, 4], ['iB', B, 4]], total), material(vs, fs)); }

    // ── 3c. 岛城 · Ulam's spiral overhead, factor beacons, and the far lighthouse for numbers beyond the frame
    const GAL = { n: 2500, side: 50, c: portrait ? v3([-20, 2100, -2700]) : v3([-160, 1620, -2700]), step: portrait ? 27 : 46 }; U.uGal = val(0); U.uGalLock = val(-1);
    const galBasis = (() => { const f = GAL.c.clone().sub(new V3(portrait ? -60 : -124, 130, -650)).normalize(), r = new V3().crossVectors(f, new V3(0, 1, 0)).normalize(), u = new V3().crossVectors(r, f).normalize(); return { r, u }; })();
    const ulam = n => { if (n === 1) return [0, 0]; const k = Math.ceil((Math.sqrt(n) - 1) / 2), t = 2 * k, m = (2 * k + 1) ** 2, d = m - n; if (d < t) return [k - d, -k]; if (d < 2 * t) return [-k, -k + (d - t)]; if (d < 3 * t) return [-k + (d - 2 * t), k]; return [k, k - (d - 3 * t)]; };
    const galAt = n => { const [a, b] = ulam(n); return GAL.c.clone().addScaledVector(galBasis.r, a * GAL.step).addScaledVector(galBasis.u, b * GAL.step); };
    { const A = new Float32Array(GAL.n * 4), sieve = new Uint8Array(GAL.n + 1).fill(1); sieve[0] = sieve[1] = 0; for (let p = 2; p * p <= GAL.n; p++) if (sieve[p]) for (let q = p * p; q <= GAL.n; q += p) sieve[q] = 0; for (let n = 1; n <= GAL.n; n++) { const q = galAt(n); A.set([q.x, q.y, q.z, sieve[n] ? n : -n], (n - 1) * 4); } GAL.sieve = sieve;
      const g = new THREE.BufferGeometry(); g.setAttribute('aQ', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const vs = `${HEAD}${HASH} in vec2 aQ; in vec4 iP; ${VP} uniform vec3 uRt,uUp; uniform vec3 uCam,uSunDir; uniform float uTime,uGal,uGalLock,uEcl; out vec2 vQ; flat out vec2 vI; void main(){ float pr=step(0.,iP.w),id=abs(iP.w),lk=step(abs(id-uGalLock),.5); float tw=.72+.28*sin(uTime*(.6+h11(id)*1.4)+id); float r=${(portrait ? 0.62 : 1).toFixed(2)}*(mix(6.5,21.,pr)+lk*46.); vQ=aQ; float on=smoothstep(0.,1.,clamp(uGal*2.2-id/2500.*1.2,0.,1.)); vec3 rd=normalize(iP.xyz-uCam); float mz=dot(rd,uSunDir); on*=mix(1.,smoothstep(1.,1.12,length(rd-uSunDir*mz)/max(mz,.001)/uEcl),step(0.,mz)); vI=vec2(mix(pr,2.,lk),on*tw*mix(1.,1.6,lk)); gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+(normalize(uRt)*aQ.x+normalize(uUp)*aQ.y)*r,1.); }`;
      const fs = `${HEAD} in vec2 vQ; flat in vec2 vI; out vec4 o; uniform float uNight; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float k=exp(-r*9.)+.12*exp(-r*2.2)*(1.-r); vec3 c=vI.x<.5?vec3(.42,.58,.80)*.34:vI.x<1.5?vec3(1.,.72,.34)*1.55:vec3(1.5,1.05,.55)*2.6; if(vI.x>1.5) k+=exp(-abs(vQ.x)*28.)*exp(-abs(vQ.y)*3.)*.6+exp(-abs(vQ.y)*28.)*exp(-abs(vQ.x)*3.)*.6; float a=k*vI.y*mix(.62,1.25,uNight); o=vec4(c*a,0.); }`;
      c.galaxy = addFx(inst(g, [['iP', A, 4]], GAL.n), material(vs, fs, {}, glow), 0); }
    const NB = 8, beamA = new Float32Array(NB * 4), beamGeo = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('aQ', new THREE.Float32BufferAttribute([-1, 0, 1, 0, 1, 1, -1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return inst(g, [['iB', beamA, 4]], NB); })(), beamOn = new Float32Array(NB), beamTo = new Float32Array(NB);
    c.beams = addFx(beamGeo, material(`${HEAD} in vec2 aQ; in vec4 iB; ${VP} uniform vec3 uCam; out vec2 vQ; out vec3 vW; flat out float vA; void main(){ vec3 d=normalize(cross(vec3(0.,1.,0.),uCam-iB.xyz)); float r=3.+length(uCam-iB.xyz)*.006; vec3 p=iB.xyz+d*aQ.x*r+vec3(0.,aQ.y*(260.+length(uCam-iB.xyz)*.34),0.); vQ=aQ; vW=p; vA=iB.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, `${HEAD}${SKY} in vec2 vQ; in vec3 vW; flat in float vA; out vec4 o; void main(){ float a=exp(-vQ.x*vQ.x*7.)*pow(1.-vQ.y,1.6)*smoothstep(0.,.02,vQ.y)*vA; o=vec4(vec3(1.,.70,.32)*a*1.35,a*.08); }`, {}, glow), 5);
    const plate = (tex, uA, w0, h0) => { const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w0, h0)), material(`${HEAD} in vec3 position; in vec2 uv; uniform mat4 modelMatrix; ${VP} out vec2 vQ; void main(){ vQ=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`, `${HEAD} in vec2 vQ; out vec4 o; uniform sampler2D tN; uniform float uA; void main(){ float a=texture(tN,vQ).a*uA; o=vec4(vec3(2.1,1.45,.70)*a,a*.5); }`, { tN: val(tex), uA }, glow)); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; m.matrixAutoUpdate = false; fxScene.add(m); return m; };
    const LH = { on: 0, to: 0, n: 0, pos: new V3() }, lhCanvas = document.createElement('canvas'); lhCanvas.width = 1024; lhCanvas.height = 256; const lhTex = keep(new THREE.CanvasTexture(lhCanvas)); lhTex.anisotropy = 4;
    /* Beyond x = 60 the road is artistic: distance grows with ln n so any birthday still has a place to stand. */
    const farPos = n => { const u = clamp(Math.log(n / 60) / Math.log(1e12 / 60), 0, 1); return portrait ? new V3(760 + 700 * u, 700 + 300 * u, -1500 - 1800 * u) : new V3(1560 + 900 * u, 560 + 330 * u, -1250 - 1700 * u); };
    { const b = makeBuilder(), R = rng(61); b.part(M.ROCK, 0.4, () => b.lathe(0, -220, 0, [[4, -60, 0.3], [18, 0, 0.4], [44, 120, 0.6], [62, 190, 0.8], [70, 214, 1], [66, 222, 1], [0, 224, 1]], 22)); b.part(M.STONE, 0.5, () => b.lathe(0, 0, 0, [[34, 0, 0.5], [34, 5], [27, 5, 0.7], [27, 9]], 8));
      for (let t = 0; t < 7; t++) { const y0 = 9 + t * 17, r0 = 17 - t * 1.5; b.part(M.STONE, R(), () => b.lathe(0, y0, 0, [[r0, 0, 0.7], [r0 - 1.3, 15.6], [r0 + 0.4, 16], [r0 + 0.4, 17]], 16)); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + t * 0.4; b.part(M.LIGHT, R(), () => b.at(Math.cos(a) * (r0 - 0.4), y0 + 5, Math.sin(a) * (r0 - 0.4), Math.PI / 2 - a, 1, () => b.quad([-0.8, 0, 0], [0.8, 0, 0], [0.8, 4, 0], [-0.8, 4, 0], 0, 0, 1))); } }
      b.part(M.STONE, 0.6, () => b.lathe(0, 128, 0, [[7, 0], [12, 2], [12, 4], [0, 4.1]], 20)); b.part(M.BRASS, 0.6, () => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.lathe(Math.cos(a) * 6.6, 132, Math.sin(a) * 6.6, [[0.4, 0], [0.4, 13]], 6); } b.lathe(0, 145, 0, [[8.4, 0], [7.6, 2], [4, 6], [0.6, 8.4], [0.3, 15], [0, 15]], 20); }); b.part(M.SUN, 1, () => b.lathe(0, 138.5, 0, [[0, -4], [3, -2.4], [3.6, 0], [3, 2.4], [0, 4]], 16));
      c.tower = add(keep(b.finish(THREE)), uber(false, flat)); c.tower.visible = false;
      c.towerNum = plate(lhTex, (LH.a = val(0)), 96, 24); }
    // the lamp being read carries its own number and height, written in light just above its ring
    const LN = { n: 0, a: val(0), cv: document.createElement('canvas') }; LN.cv.width = 1024; LN.cv.height = 384; LN.tex = keep(new THREE.CanvasTexture(LN.cv)); LN.tex.anisotropy = 4; c.lampNum = plate(LN.tex, LN.a, 1, 0.375);
    function writeLamp(n) { LN.n = n; const g = LN.cv.getContext('2d'); g.clearRect(0, 0, 1024, 384); g.fillStyle = g.shadowColor = '#fff'; g.shadowBlur = 6; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 168px Didot,"Bodoni 72",Georgia,"Songti SC",serif'; g.fillText(`第 ${n} 盏`, 512, 118); g.font = '500 92px Didot,"Bodoni 72",Georgia,"Songti SC",serif'; g.fillText(`高度 ${gammas[n - 1].toFixed(4)}`, 512, 282); LN.tex.needsUpdate = true; }
    await breathe();

    // ── 3d. 临界海 · the viewer's own lantern boat
    { const b = makeBuilder(); b.part(M.WALNUT, 0.55, () => { const pr = [[-5.2, 1.9, 0], [-3.6, 0.75, 1.15], [-1, 0.2, 1.55], [2, 0.25, 1.4], [4.2, 1.0, 0.8], [6.2, 3.0, 0.0]]; for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) { const [x0, y0, w0] = pr[i], [x1, y1, w1] = pr[i + 1]; for (let q = 0; q < 4; q++) { const a = q / 4, e = (q + 1) / 4, f = (x, y, ww, t) => [x, y - 0.75 * (1 - t) + 0.1 * t * 4, sd * ww * Math.sqrt(t)]; b.quad(f(x0, y0, w0, a), f(x1, y1, w1, a), f(x1, y1, w1, e - 0.02), f(x0, y0, w0, e - 0.02), 0, -0.35, sd, 0.5 + a * 0.4, 0.6 + a * 0.4); } } for (const x of [-2.4, 0.4]) b.box(x - 0.3, 0.75, -1.25, x + 0.3, 0.9, 1.25, 0.8, 1, true); b.box(-3.6, 0.25, -0.9, 3.6, 0.3, 0.9, 0.5, 0.6); });
      b.part(M.BRASS, 0.6, () => { b.lathe(6.1, 3.0, 0, [[0.10, 0], [0.05, 0.3], [0.05, 1.7], [0.24, 1.8]], 8); b.torus(0.9, 1.65, 0, 0.62, 0.035, 36, 5, 'x'); b.torus(0.9, 1.65, 0, 0.56, 0.03, 36, 5, 'z'); b.lathe(0.9, 0.9, 0, [[0.2, 0], [0.05, 0.1], [0.05, 0.16]], 8); }); b.part(M.LIGHT, 1, () => b.lathe(6.1, 5.15, 0, [[0.05, -0.36], [0.27, -0.15], [0.27, 0.15], [0.05, 0.36]], 9)); b.part(M.BRASS, 0.5, () => b.lathe(6.1, 5.5, 0, [[0.3, 0], [0.04, 0.24], [0, 0.4]], 8)); b.part(M.RED, 0.5, () => b.box(-3.3, 0.92, -0.05, 5.2, 0.96, 0.05, 1, 1, true));
      c.boat = add(keep(b.finish(THREE)), uber(false, flat)); c.boat.visible = false; }
    /* Height of the water along the red line, straight from ζ(1/2+it); the boat rides its upper envelope. */
    const seaH = (() => { const n = 900, z0 = -200, z1 = -3200, h = new Float32Array(n), row = CL.math.makeZetaRow([0.5], 150); for (let i = 0; i < n; i++) { const t = Math.max(8.4, -(z0 + ((z1 - z0) * i) / (n - 1)) / L.G1), r = row(t); h[i] = Math.log1p(Math.hypot(r.re[0], r.im[0])) * L.VS; } const e = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0, q = 0; for (let k = -46; k <= 46; k++) { const j = clamp(i + k, 0, n - 1), g = Math.exp(-(k * k) / 420); m += h[j] * g; q += g; } e[i] = m / q; } return z => { const u = clamp((z - z0) / (z1 - z0), 0, 1) * (n - 1), i = Math.min(n - 2, u | 0); return mix(e[i], e[i + 1], u - i); }; })();

    // ───────────────────────────── 4. Poses ─────────────────────────────
    const rotY = (v, a) => { const s = Math.sin(a), q = Math.cos(a), x = v.x * q + v.z * s; v.z = v.z * q - v.x * s; v.x = x; return v; }, T1 = new V3(), T2 = new V3(), T3 = new V3(), UP = new V3(0, 1, 0);
    const lampPos = i => v3(L.lampPos(gammas[clamp(Math.round(i), 1, NZ) - 1])), lampF = f => { const i = clamp(Math.floor(f), 1, NZ - 1); return v3(L.lampPos(mix(gammas[i - 1], gammas[Math.min(NZ, i + 1) - 1], clamp(f - i, 0, 1)))); };
    function orbitAbout(p, l, piv, yaw, pitch) { const o = T1.copy(p).sub(piv), a = T2.copy(l).sub(piv); rotY(o, -yaw); rotY(a, -yaw); const flatLen = Math.hypot(o.x, o.z) || 1, e = Math.atan2(o.y, flatLen) + pitch, len = Math.hypot(flatLen, o.y), ne = clamp(e, -0.12, 1.35); o.x *= (Math.cos(ne) * len) / flatLen; o.z *= (Math.cos(ne) * len) / flatLen; o.y = Math.sin(ne) * len; p.copy(o).add(piv); l.copy(a).add(piv); }
    /* Every place's pose for the current yaw / pitch / zoom; yaw=pitch=zoom=0 is the poster. */
    function poseOf(id, out, r = rig, aspect = 1.6) {
      const wide = clamp(1.6 / aspect, 0.82, 1.22), z = r.zoom; out.focus = 0; out.ap = 0;
      if (id === 'waves') { const q = POSES.waves; out.pos.fromArray(q.p); out.look.fromArray(q.l); if (z > 0) { const k = sstep(0, 1, z); out.pos.lerp(v3(q.near.p), k); out.look.lerp(v3(q.near.l), k); } orbitAbout(out.pos, out.look, v3(q.pivot).lerp(out.pos, sstep(0.3, 1, z) * 0.75), r.yaw, r.pitch); if (z < 0) out.pos.addScaledVector(T3.subVectors(out.pos, out.look).normalize(), -z * 150); out.fov = q.f * (portrait ? 1 : wide); }
      else if (id === 'sea') { const q = POSES.sea, s = clamp(z, 0, 1) * 2300, zz = q.p[2] - s, y = Math.max(seaH(zz - 24), seaH(zz + 30), seaH(zz - 90)) + 25 + 9 * sstep(0, 0.12, z) + 1.2 * Math.sin(st.time * 0.6); out.pos.set(q.p[0], Math.max(y, 60), zz); const d = T1.set(q.l[0] - q.p[0], q.l[1] - q.p[1], q.l[2] - q.p[2]).normalize(); rotY(d, -r.yaw); d.y += r.pitch * 0.9; out.look.copy(out.pos).addScaledVector(d.normalize(), 300); out.fov = q.f * (portrait ? 1 : wide); r.boatYaw = r.yaw; }
      else if (id === 'lamps') { const q = POSES.lamps, f = r.zeroF, L0 = lampF(f), k = Math.pow(-L0.z / 339, 0.55); const cl = 1 - 0.62 * sstep(0, 1, z), sp = ease(U.uSpread.value), home = 1 - sstep(1, 2, f); out.pos.set(q.off[0] * k * cl, q.off[1] * k * cl, q.off[2] * k * cl).add(L0); out.look.set(q.aim[0], q.aim[1], q.aim[2]).multiplyScalar(mix(1, 0.3, sstep(0, 1, z))).add(L0); if (home > 0) { out.pos.lerp(T1.set(...q.home).multiplyScalar(mix(1, 0.72, sstep(0, 1, z))).add(L0), home); out.look.lerp(T1.set(...q.homeAim).add(L0), home); }
        if (sp > 0) { const h = v3(c.histAt(SP.max / 2, portrait ? 7.2 : 8.4)), n = T1.set(portrait ? 0.2 : 0.34, 0.05, 0.95).normalize(); out.look.lerp(h, sp); out.pos.lerp(h.clone().addScaledVector(n, portrait ? 215 : 205), sp); L0.lerp(h, sp); }
        orbitAbout(out.pos, out.look, L0, r.yaw, r.pitch); if (z < 0) out.pos.addScaledVector(T3.subVectors(out.pos, out.look).normalize(), -z * 120); out.fov = q.f * (portrait ? 1 : wide); }
      else if (id === 'isles') {
        if (r.isle === 'far') { const q = farPos(LH.n || 2026); out.pos.copy(q).add(T1.set(portrait ? -260 : -330, 66, portrait ? 330 : 250)); out.look.copy(q).add(T1.set(portrait ? 0 : 40, 84, 0)); orbitAbout(out.pos, out.look, q.clone().add(new V3(0, 80, 0)), r.yaw, r.pitch); if (z) out.pos.lerp(T2.copy(q).add(new V3(0, 100, 0)), clamp(z, -0.4, 1) * 0.55); out.fov = portrait ? 1.1 : 0.8 * wide; }
        else { const j = isleByX(r.isle) || isleByX(19), i = j.info, u = i.m * j.s, sp = j.street || (j.street = streetOf(j)); out.pos.copy(sp.p); out.look.copy(sp.l); if (z > 0) { const k = sstep(0, 1, z); out.pos.lerp(sp.np, k); out.look.lerp(sp.nl, k); } const piv = z > 0.4 ? out.pos.clone().lerp(sp.piv, 1 - sstep(0.4, 1, z)) : sp.piv; orbitAbout(out.pos, out.look, piv, r.yaw, r.pitch); if (z < 0) out.pos.addScaledVector(T3.subVectors(out.pos, out.look).normalize(), -z * sp.d * 0.9); out.pos.y = Math.max(out.pos.y, sp.floor + 1.8 * u); out.fov = sp.f * (portrait ? 1 : wide); out.focus = 0; out.ap = 0; }
      } else if (id === 'room') { const W = v3(OB.toWorld(WINDOW.gate)), n = v3(OB.dirToWorld([-1, 0, 0])), sd = v3(OB.dirToWorld([0, 0, 1])), k = OB.k / 1.55; out.pos.copy(W).addScaledVector(n, 32 * k).addScaledVector(sd, portrait ? 6 : 19 * k); out.pos.y = OB.floor + 9.5 * k; out.look.copy(W).addScaledVector(n, -8 * k).addScaledVector(sd, portrait ? 1 : 0.5 * k); out.look.y = OB.floor + (portrait ? 9 : 7.4) * k; if (portrait) { out.pos.set(77, 421.5, -861); out.look.set(113, 419.5, -833.5); } orbitAbout(out.pos, out.look, v3(OB.toWorld([0, 3, 5.8])), clamp(r.yaw, -0.6, 0.6), clamp(r.pitch, -0.12, 0.5)); if (z > 0) out.pos.lerp(T3.copy(W).addScaledVector(n, 14 * k), z * 0.8); out.fov = POSES.room.f * (portrait ? 1 : wide); }
      else { out.pos.copy(C0); out.look.copy(C0).addScaledVector(dirMain, 2000); out.fov = mainFov(aspect); }
      return out;
    }
    /* Street-level composition for any island: stand by the edge, look across the square with the sky above it. */
    function streetOf(j) {
      const i = j.info, u = i.m * j.s, floor = j.plazaW.y, gate = Boolean(j.gate), d = j.standP.distanceTo(j.standL);
      if (gate) {
        const g = j.gateW, outDir = g.front.clone().sub(g.mid).setY(0).normalize(), sideDir = new V3(-outDir.z, 0, outDir.x);
        // Step outside, slightly lower and wider so island 19 frames the sunlit rising staircase (23, 25, 27, 29...) and the eclipse above.
        const distOut = (portrait ? 2.55 : 2.35) * d, leftOff = (portrait ? -0.52 : -0.82) * d, liftY = (portrait ? 0.56 : 0.42) * d;
        const p = g.front.clone().addScaledVector(outDir, distOut).addScaledVector(sideDir, leftOff).setY(floor + liftY);
        const l = g.mid.clone().addScaledVector(sideDir, (portrait ? 0.34 : 0.52) * d).setY(floor + (portrait ? 16 : 15) * u);
        const piv = j.plazaW.clone().setY(floor + 6 * u);
        return { p, l, piv, np: g.avenue.clone().setY(floor + 2.6 * u), nl: g.exit.clone().setY(floor + 12 * u), d, f: portrait ? 1.18 : 0.98, floor };
      }
      if (j.x === 43) { const k = OB.k / 1.55, W = v3(OB.toWorld([0, 6, 5.8])), n = v3(OB.dirToWorld([-1, 0, 0])), sd = v3(OB.dirToWorld([0, 0, 1])), p = W.clone().addScaledVector(n, 92 * k).addScaledVector(sd, (portrait ? 30 : 62) * k).add(new V3(0, 17 * k, 0)), l = W.clone().addScaledVector(sd, (portrait ? 0 : -9) * k).add(new V3(0, (portrait ? 0 : -7) * k, 0)); return { p, l, piv: W, np: W.clone().addScaledVector(n, 34 * k).addScaledVector(sd, 20 * k).setY(OB.floor + 7 * k), nl: W, d: 90 * k, f: portrait ? 1.1 : 0.86, floor: OB.floor - 30 }; }
      let back = Math.max(0.42, Math.min(1.5, (0.95 * i.H * j.s) / d - 0.55)); const out = j.standP.clone().sub(j.world).setY(0).normalize(), stand = () => j.standP.clone().addScaledVector(out, d * back).setY(floor + d * (0.16 + 0.34 * back) + 3 * u);
      const crowded = q => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (c.heightAt(q.x + a * d * 0.12, q.z + b * d * 0.12) > q.y - 3) return true; return false; }; let p = stand(); while (back > 0.42 && crowded(p)) { back -= 0.08; p = stand(); } // never stand inside a neighbouring island
      const l = j.standL.clone().setY(floor + d * (0.16 + 0.2 * back));
      return { p, l, piv: j.plazaW.clone().setY(floor + 6 * u), np: j.standP.clone(), nl: j.standL.clone(), d, f: portrait ? 1.12 : 0.92, floor };
    }

    // ───────────────────────────── 5. Flights ─────────────────────────────
    const bez = (a, b, d, e, t, out) => { const q = 1 - t; return out.copy(a).multiplyScalar(q * q * q).addScaledVector(b, 3 * q * q * t).addScaledVector(d, 3 * q * t * t).addScaledVector(e, t * t * t); };
    /* Picks the cheapest arc that clears the real masonry. Both ends may stand in a street, so each end chooses on its own whether to climb
     * straight, along the street, or toward the other end; the test is against the baked height maps, not against rough boxes. */
    function route(p0, p3, a0 = null, a3 = null) {
      const d = p0.distanceTo(p3), way = new V3().subVectors(p3, p0).setY(0), side = new V3().subVectors(p3, p0).cross(UP).normalize(), q = new V3(), N = Math.round(clamp(d / 1.6, 200, 1600)), B = [];
      for (let o = 1; o <= 16; o++) for (let i = o; i < N; i += 16) { const t = i / N, u = t * t * (3 - 2 * t), v = 1 - u; B.push([v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u, t]); }
      const covered = p => c.heightAt(p.x, p.z) > p.y - 1, k0 = covered(p0), k3 = covered(p3);
      const ends = (p, sgn, ax) => { const o = []; for (const up of [0.08, 0.22, 0.42, 0.7]) { for (const sd of [0, 0.22, -0.22, 0.5, -0.5]) o.push([p.clone().addScaledVector(way, sgn * 0.27).addScaledVector(UP, up * d + (sgn < 0 ? 14 : 0)).addScaledVector(side, sd * d), up * 2.5 + Math.abs(sd) * 2]); o.push([p.clone().addScaledVector(UP, up * d + 10), up * 2.5 + 0.5]); if (ax) for (const r of [0.14, 0.32, -0.14, -0.32]) o.push([p.clone().addScaledVector(ax, r * d).addScaledVector(UP, up * d * (up < 0.1 ? 0.5 : 1)), up * 2.5 + 0.4 + (r < 0 ? 0.3 : 0)]); } return o; };
      const E0 = ends(p0, 1, a0), E3 = ends(p3, -1, a3); let best = null;
      const clash = (c1, c2, cap) => { let n = 0; for (let i = 0; i < B.length; i++) { const b = B[i]; q.set(b[0] * p0.x + b[1] * c1.x + b[2] * c2.x + b[3] * p3.x, b[0] * p0.y + b[1] * c1.y + b[2] * c2.y + b[3] * p3.y, b[0] * p0.z + b[1] * c1.z + b[2] * c2.z + b[3] * p3.z); if (q.y < 74) n += 26 / N; const t = b[4]; if ((k0 && t < 0.2) || (k3 && t > 0.8)) { const p = t < 0.5 ? p0 : p3, ax = t < 0.5 ? a0 : a3; if (ax) { const x = q.x - p.x, z = q.z - p.z, off = Math.abs(x * ax.z - z * ax.x); if (off < 5 && Math.abs(q.y - p.y) < 6) continue; } } const near = c.heightAt(q.x, q.z, 'wide'); if (q.y < near + 2 && q.y < c.heightAt(q.x, q.z) + 2) n += Math.max(1, 180 / N); else if (q.y < near + 16 && t > 0.1 && t < 0.9) n += 14 / N; if (n > cap) return n; } return n; };
      // cheapest first: the first arc that touches nothing is the answer, so the fine sampling costs almost nothing
      const pairs = []; for (const [c1, w1] of E0) for (const [c2, w2] of E3) pairs.push([w1 + w2, c1, c2]); pairs.sort((x, y) => x[0] - y[0]);
      for (const [cost0, c1, c2] of pairs) { if (best && cost0 >= best.cost) break; const cost = cost0 + clash(c1, c2, best ? best.cost - cost0 : 1e9); if (!best || cost < best.cost) best = { c1, c2, cost }; }
      return best;
    }
    const dirOf = q => new V3(0, 0, -1).applyQuaternion(q), slerpDir = (a, b, t, out) => { const o = clamp(a.dot(b), -1, 1), th = Math.acos(o); if (th < 1e-3) return out.copy(a).lerp(b, t).normalize(); if (th > 3.1) { // nearly opposite: turn on the level, never over the pole
        const az = Math.atan2(a.x, -a.z) + Math.PI * t; return out.set(Math.sin(az), mix(a.y, b.y, t), -Math.cos(az)).normalize(); } const s = Math.sin(th); return out.copy(a).multiplyScalar(Math.sin((1 - t) * th) / s).addScaledVector(b, Math.sin(t * th) / s).normalize(); };
    const goalPose = { pos: new V3(), look: new V3(), fov: 0.8, focus: 0, ap: 0 };
    function go(id, { isle = null, zero = null, quick = false } = {}) {
      if (isle != null) rig.isle = isle; if (zero != null) { rig.zero = zero; }
      if (st.fly) { const r = st.fly.resolve; st.fly = null; r(false); }
      return new Promise(resolve => {
        const from = { pos: camera.position.clone(), dir: dirOf(camera.quaternion), fov: (camera.fov * Math.PI) / 180 }; Object.assign(rig, { id, yaw: 0, pitch: 0, zoom: 0, zoomTo: 0, vy: 0, vp: 0, dragging: false }); if (id === 'lamps') rig.zeroF = rig.zero;
        poseOf(id, goalPose, rig, c.aspect()); const d = from.pos.distanceTo(goalPose.pos), street = (l, p) => { const v = new V3().subVectors(l, p).setY(0); return v.lengthSq() > 1e-6 ? v.normalize() : null; }, arc = route(from.pos, goalPose.pos, street(from.pos.clone().add(from.dir), from.pos), street(goalPose.look, goalPose.pos)), turn = Math.acos(clamp(from.dir.dot(T1.subVectors(goalPose.look, goalPose.pos).normalize()), -1, 1));
        st.blend = null; st.mode = 'fly'; st.yawTo = null; st.yaw = st.pitch = 0; st.zoom = st.zoomTo = 0; st.dragging = false; st.assist = false;
        st.fly = { id, t: 0, dur: reducedMotion || quick ? 0.001 : clamp(1.05 + d / 2100 + turn * 0.22, 1.5, 2.5), from, arc, d, resolve }; onEvent('depart', id);
      });
    }
    function flyStep(dt) {
      const f = st.fly; f.t = Math.min(1, f.t + dt / f.dur); if (f.id === 'front' && f.t > 0.5 && !f.rested) { f.rested = true; c.restStone(); } const e = ease(f.t) * 0.72 + (f.t * f.t * (3 - 2 * f.t)) * 0.28; poseOf(f.id, goalPose, rig, c.aspect()); bez(f.from.pos, f.arc.c1, f.arc.c2, goalPose.pos, e, pose.pos);
      const d1 = T1.subVectors(goalPose.look, goalPose.pos).normalize().clone(), mid = T2.set(0, 260, -1700).sub(pose.pos).normalize(), far = clamp(f.d / 1200, 0, 1), dm = T3.copy(f.from.dir).add(d1).normalize().lerp(mid, 0.45 * far).normalize().clone(), a = new V3(), b = new V3(), o = new V3(), r = ease(f.t); slerpDir(f.from.dir, dm, r, a); slerpDir(dm, d1, r, b); slerpDir(a, b, r, o); pose.look.copy(pose.pos).addScaledVector(o, 100);
      pose.fov = mix(f.from.fov, goalPose.fov, e) + 0.10 * far * Math.sin(Math.PI * f.t); pose.focus = 0; pose.ap = 0;
      if (f.t >= 1) { st.fly = null; st.mode = f.id === 'front' ? 'free' : 'place'; if (f.id === 'front') { st.yaw = st.pitch = st.zoom = st.zoomTo = 0; st.target = null; } onEvent('arrive', f.id); f.resolve(true); }
    }
    function placeStep(dt) {
      const r = rig, lim = r.id === 'waves' ? POSES.waves : r.id === 'sea' ? POSES.sea : r.id === 'lamps' ? POSES.lamps : { yaw: [-1.5, 1.5], pitch: [-0.3, 0.75] };
      if (!r.dragging) { r.yaw += r.vy * dt; r.pitch += r.vp * dt; const f = Math.exp(-dt * 3.6); r.vy *= f; r.vp *= f; }
      for (const [k, v] of [['yaw', 'vy'], ['pitch', 'vp']]) { const [a, b] = lim[k]; if (r[k] < a || r[k] > b) { const to = clamp(r[k], a, b); r[k] += (to - r[k]) * (r.dragging ? 0.5 : 1 - Math.exp(-dt * 9)); r[v] *= 0.6; } }
      r.zoom += (r.zoomTo - r.zoom) * (reducedMotion ? 1 : 1 - Math.exp(-dt * (r.id === 'sea' ? 1.6 : 4))); r.zeroF += (r.zero - r.zeroF) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 2.6)); if (Math.abs(r.zero - r.zeroF) < 1e-3) r.zeroF = r.zero;
      poseOf(r.id, pose, r, c.aspect());
    }

    // ───────────────────────────── 6. Per-frame scenery ─────────────────────────────
    const ERA = { 1859: [0.5, 0, 0.55, 1], 1896: [1, 0, 0.75, 0], 1958: [1, 0.115, 0.95, 0], 2026: [0.875, 0, 1, 0] }, era = { v: ERA[2026].slice(), to: ERA[2026] }; const bells = new Float32Array(isles.length), bell = { x: 0, t: 0, period: 24, rest: 5, on: true };
    const wt = {}; let detunedBridge = 0, digTo = 1, spreadTo = 0, galTo = 0, khot = 0, lastShown = -1;
    function tick(dt) {
      const here = st.mode === 'place' || st.mode === 'fly' || st.mode === 'track' ? rig.id : 'front', own = st.mode === 'story', still = reducedMotion ? 1 : 0, toward = (v, to, rate) => (still ? to : v + clamp(to - v, -dt * rate, dt * rate));
      for (const k of Object.keys(w)) w[k] = toward(w[k], here === k ? 1 : 0, 0.75);
      // 百桥: only as many bridges as belong to the current scene; elsewhere the old reveal rules decide
      U.uCause.value = ease(w.waves); c.causeway.visible = w.waves > 0.002; c.cwDecal.visible = w.waves > 0.9; const k = c.waveCount(); if (w.waves > 0 && !own) setCauseway(k); U.uCwNum.value = 1 - sstep(0.92, 1, w.waves) * sstep(55, 95, k); khot = toward(khot, k !== lastShown ? 1 : 0.35, 1.4); lastShown = k; U.uKhot.value = khot * w.waves;
      c.pier.visible = w.waves > 0.002; c.pier.matrix.makeTranslation(0, -120 * (1 - ease(w.waves)), 0); c.pier.matrixWorld.copy(c.pier.matrix);
      wt.reveal = here === 'waves' ? 1 : here === 'sea' ? 1 : here === 'lamps' ? 0.55 : here === 'isles' ? 0.55 : here === 'room' ? 1 : null; wt.grow = here === 'waves' ? 1 : here === 'room' ? 1 : here === 'isles' ? 0 : 0;
      U.uPluckT.value = Math.max(0, U.uPluckT.value - dt * 0.42);
      // 灯列
      U.uRing.value = ease(w.lamps); c.rings.visible = c.shells.visible = w.lamps > 0.002; U.uSel.value = w.lamps > 0.01 ? rig.zero - 1 : -1; U.uDig.value = toward(U.uDig.value, digTo, 1.8); U.uSpread.value = toward(U.uSpread.value, here === 'lamps' ? spreadTo : 0, 0.42); c.beads.visible = U.uSpread.value > 0.001;
      LN.a.value = toward(LN.a.value, here === 'lamps' && !spreadTo && Math.abs(rig.zeroF - rig.zero) < 0.35 ? 1 : 0, 2.2); c.lampNum.visible = LN.a.value > 0.004;
      if (c.lampNum.visible) { if (LN.n !== rig.zero && Math.abs(rig.zeroF - rig.zero) < 0.35) writeLamp(rig.zero); const q = lampPos(LN.n), d = q.distanceTo(camera.position), r = Math.pow(-q.z / 339, 0.42) * (LN.n <= 40 ? 13 : 8), h = d * (portrait ? 0.3 : 0.2); c.lampNum.matrix.copy(camera.matrixWorld); c.lampNum.matrix.setPosition(q.addScaledVector(T1.setFromMatrixColumn(camera.matrixWorld, 1), r + h * 0.16)); c.lampNum.matrix.scale(T2.set(h, h, 1)); c.lampNum.matrixWorld.copy(c.lampNum.matrix); }
      c.deck.visible = w.lamps > 0.002; c.deck.matrix.makeTranslation(0, -190 * (1 - ease(w.lamps)), 0); c.deck.matrixWorld.copy(c.deck.matrix);
      // 临界海
      for (let i = 0; i < 4; i++) era.v[i] = still ? era.to[i] : mix(era.v[i], era.to[i], 1 - Math.exp(-dt * 2.4)); U.uEra.value.set(...era.v); c.boat.visible = w.sea > 0.02;
      if (c.boat.visible) { const p = c.boatAt, e = ease(w.sea); poseOf('sea', goalPose, { ...rig, yaw: 0, pitch: 0, zoom: rig.id === 'sea' ? rig.zoom : 0 }, c.aspect()); p.set(goalPose.pos.x + (portrait ? 7 : 10.5), goalPose.pos.y - (portrait ? 13.5 : 10.5) - (1 - e) * 40 + 0.35 * Math.sin(st.time * 0.9), goalPose.pos.z - (portrait ? 31 : 30)); c.boat.matrix.makeRotationFromEuler(new THREE.Euler(0.03 * Math.sin(st.time * 0.8), Math.PI / 2 - 0.12, 0.045 * Math.sin(st.time * 0.63))).setPosition(p); c.boat.matrixWorld.copy(c.boat.matrix); }
      // 岛城
      galTo = here === 'isles' ? 1 : here === 'front' ? 0 : 0.22 * st.night; U.uGal.value = toward(U.uGal.value, galTo, 0.55); c.galaxy.visible = U.uGal.value > 0.004; let anyBeam = false; for (let i = 0; i < NB; i++) { beamOn[i] = toward(beamOn[i], here === 'isles' ? beamTo[i] : 0, 1.2); beamA[i * 4 + 3] = beamOn[i]; anyBeam ||= beamOn[i] > 0.003; } c.beams.visible = anyBeam; if (anyBeam) beamGeo.getAttribute('iB').needsUpdate = true;
      LH.on = toward(LH.on, here === 'isles' ? LH.to : 0, 0.8); c.tower.visible = LH.on > 0.003; c.towerNum.visible = LH.on > 0.4; if (c.tower.visible) { const e = ease(LH.on); c.tower.matrix.makeTranslation(LH.pos.x, LH.pos.y - (1 - e) * 260, LH.pos.z); c.tower.matrixWorld.copy(c.tower.matrix); LH.a.value = sstep(0.5, 1, LH.on); const q = LH.pos.clone().add(new V3(0, 176, 0)); c.towerNum.matrix.lookAt(camera.position, q, UP).setPosition(q); c.towerNum.matrix.scale(new V3(portrait ? 1.5 : 1.25, portrait ? 1.5 : 1.25, 1)); c.towerNum.matrixWorld.copy(c.towerNum.matrix); }
      // 对数之钟
      if (bell.on && !reducedMotion) { bell.t += dt; const span = Math.log(30), T = bell.period; if (bell.t > T + bell.rest) bell.t = 0; const x0 = bell.x; bell.x = bell.t < T ? 2 * Math.exp((span * bell.t) / T) * 0.985 : 0; if (bell.x > 0) isles.forEach((j, i) => { if (x0 < j.x && bell.x >= j.x) { bells[i] = 1; onEvent('bell', { x: j.x, prime: j.prime, power: j.power, strength: Math.log(j.prime) / Math.sqrt(j.x) }); } }); }
      doorSign.visible = (w.lamps > 0.04 || w.isles > 0.04) && !st.quiet; domeGlow.visible = doorGlowW.visible = doorSign.visible;
      if (doorSign.visible) doorSign.quaternion.copy(camera.quaternion);
      const quiet = here === 'front' ? 0.35 : 1; U.uSweep.value = bell.x * (here === 'front' ? 0 : 1); isles.forEach((j, i) => { bells[i] *= Math.exp(-dt * 1.5); j.uni.uBell.value = bells[i] * quiet * clamp(0.5 + 2 * Math.log(j.prime) / Math.sqrt(j.x), 0.6, 1.8); });
    }

    // ───────────────────────────── 7. Things that can be touched ─────────────────────────────
    const hits = { x: 0, y: 0 }, fmt = g => g.toFixed(3);
    const name = j => (j.x === 43 ? '43 · 天文台' : j.power > 1 ? `${j.x} = ${j.prime}${'⁰¹²³⁴⁵⁶'[j.power]} · 遗迹` : j.x === 19 ? '19 · 门岛' : `${j.x} · 素数岛`);
    function pick(x, y) {
      const here = st.mode === 'place' ? rig.id : st.mode === 'free' ? 'front' : null; if (!here) return null; const [cw, chh] = c.css(), near = (p, r) => { const s = screenOf(p); return s[2] < 1 && s[2] > -1 && Math.hypot(s[0] - x, s[1] - y) < r; };
      const front = here === 'front' && camera.position.distanceTo(C0) < 60;
      if (front && near(lampPos(1), 34)) return { kind: 'place', place: 'lamps', label: '一颗星，一百盏灯' };
      { const p = T1.copy(camera.position).addScaledVector(sunDir, 5000), s = screenOf(p.clone()); if (s[2] < 1 && Math.hypot(s[0] - x, s[1] - y) < (L.eclR / Math.tan((camera.fov * Math.PI) / 360)) * chh * 0.5) return { kind: 'eclipse', label: '日食 · 日冕的 100 道光，按零点间距排开' }; }
      if (here === 'lamps') { const F = OB_B, doorP = v3(F.toWorld([0, 1.35, F.doorZ])), domeP = v3(F.toWorld([0, F.height + F.radius * 0.55, 0])); if (near(doorP, 52) || near(domeP, 78)) return { kind: 'door', door: 'observatory', label: '进去找一盏灯' }; }
      if (!front && here !== 'isles') for (let i = 0; i < NZ; i++) { const p = lampPos(i + 1), d = p.distanceTo(camera.position); if (near(p, clamp(5200 / d, 7, 46))) return { kind: 'lamp', zero: i + 1, label: `第 ${i + 1} 零点 · ${fmt(gammas[i])}` }; }
      if (here === 'sea') { for (let i = 0; i < 30; i++) { const p = new V3(0, 6, -gammas[i] * L.G1), d = p.distanceTo(camera.position); if (near(p, clamp(9000 / d, 8, 60))) return { kind: 'well', zero: i + 1, label: `第 ${i + 1} 零点的深井` }; }
        const dir = T1.set((x / cw) * 2 - 1, 1 - (y / chh) * 2, 0.5).unproject(camera).sub(camera.position).normalize(), vx = (era.v[0] - 0.5) * L.WS, t = (vx - camera.position.x) / dir.x; if (t > 0) { const q = T2.copy(camera.position).addScaledVector(dir, t); if (q.z < -262 && q.z > -2600 && q.y > 10 && q.y < 86 - 0.115 * q.z) return { kind: 'veil', label: ({ 1859: '1859 · 目标：1/2 线', 1896: '1896 · σ = 1', 1958: '1958 · 越高越窄', 2026: '2026 · σ = 7/8（外部声明）' })[c.eraId] }; } }
      if (here === 'waves' || (here === 'front' && st.grow > 0.6)) { let best = null, bd = 13; const lim = Math.min(24, Math.ceil(c.waveCount())); for (let i = 0; i < lim; i++) { const g = gammas[i], d = g * L.G1; for (let u = 0; u <= 60; u++) { const xv = 2 * Math.pow(30, u / 60), s = screenOf(new V3((xv - L.xc) * L.a * d / 1000, c.bridgeY(xv, g, d, i === 0), -d)); if (s[2] > 1) continue; const e = Math.hypot(s[0] - x, s[1] - y); if (e < bd) { bd = e; best = i; } } } if (best !== null) return { kind: 'bridge', zero: best + 1, label: `第 ${best + 1} 道波 · γ = ${fmt(gammas[best])}` }; }
      { let best = null, bd = 1e9; for (const j of isles) { const s = screenOf(j.world), d = j.world.distanceTo(camera.position); if (s[2] > 1 || (here === 'isles' && j.x === rig.isle)) continue; const r = clamp((j.radius / d) * chh * 0.5 / Math.tan((camera.fov * Math.PI) / 360) * 0.72, 10, 170), e = Math.hypot(s[0] - x, s[1] - y); if (front) { // the exact step under the pointer, read off the staircase itself
            const a = screenOf(v3(L.stepRef(j.x, j.psi))), b = screenOf(v3(L.stepRef(j.x1, j.psi))); if (x >= a[0] && x < b[0] && y > a[1] - 4 && y < chh * 0.62 + 40) return { kind: 'isle', isle: j.x, label: name(j) }; continue; } if (e < r && d + e * 4 < bd) { bd = d + e * 4; best = j; } } if (best) return { kind: 'isle', isle: best.x, label: name(best) }; }
      if (here === 'isles') { const n = GAL.n; let best = 0, bd = 9; if (U.uGal.value > 0.6) for (let i = 2; i <= n; i++) if (GAL.sieve[i]) { const s = screenOf(galAt(i)); if (s[2] > 1) continue; const e = Math.hypot(s[0] - x, s[1] - y); if (e < bd) { bd = e; best = i; } } if (best) return { kind: 'star', number: best, label: `${best} · 素数星` }; }
      if (here === 'isles' && LH.on > 0.5) { const q = LH.pos, a = screenOf(new V3(q.x, q.y, q.z)), b = screenOf(new V3(q.x, q.y + 190, q.z)); if (a[2] < 1 && y > b[1] - 12 && y < a[1] + 12 && Math.abs(x - a[0]) < Math.max(26, (a[1] - b[1]) * 0.22)) return { kind: 'star', number: LH.n, label: `${LH.n} · 灯塔` }; }
      if (front && y > chh * 0.66) return { kind: 'place', place: 'sea', label: '海' };
      if (here === 'sea' || here === 'waves' || here === 'lamps') { // the water itself, and the red line drawn along its middle
        const dir = T1.set((x / cw) * 2 - 1, 1 - (y / chh) * 2, 0.5).unproject(camera).sub(camera.position).normalize(); if (dir.y < -0.004) { const t = -camera.position.y / dir.y, wx = camera.position.x + dir.x * t, wz = camera.position.z + dir.z * t; if (wz < -240 && wz > -2900 && Math.abs(wx) < L.WS * 0.75) return Math.abs(wx) < Math.max(4, t * 0.024) ? { kind: 'line', label: '红线' } : { kind: 'sea', label: '海' }; } }
      return null;
    }

    // ───────────────────────────── 8. Room portal ─────────────────────────────
    /* The hall window as a screen polygon. The page clips the classroom canvas to it, so the room is seen exactly through
     * the opening it occupies in the world; once the camera is through, the polygon covers the whole view. */
    const roomCam = { pos: new V3(), quat: new THREE.Quaternion(), fov: 50, inside: false, cover: false, poly: null }, qYaw = new THREE.Quaternion().setFromAxisAngle(UP, -OB.yaw);
    function portalFrame(doorId = 'room') {
      const D = DOORS[doorId] || DOORS.room, F = D.frame, q = F.yaw === OB.yaw ? qYaw : new THREE.Quaternion().setFromAxisAngle(UP, -F.yaw);
      const p = F.toRoom(camera.position.toArray()); roomCam.pos.fromArray(p); roomCam.quat.copy(q).multiply(camera.quaternion); roomCam.fov = camera.fov;
      const past = D.past(p), near = D.near(p); roomCam.inside = D.inside(p); const [cw, chh] = c.css();
      const m = camera.matrixWorldInverse, pr = camera.projectionMatrix.elements, nz = -0.05;
      let poly = D.corners.map(pt => v3(F.toWorld(pt)).applyMatrix4(m)); const out = [];
      for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ia = a.z < nz, ib = b.z < nz; if (ia) out.push(a); if (ia !== ib) out.push(a.clone().lerp(b, (nz - a.z) / (b.z - a.z))); }
      if (past && !near) out.length = 0;
      const pts = out.map(q => [((q.x * pr[0] + q.z * pr[8]) / -q.z * 0.5 + 0.5) * cw, (0.5 - ((q.y * pr[5] + q.z * pr[9]) / -q.z) * 0.5) * chh]); roomCam.poly = pts; const X = pts.map(q => q[0]), Y = pts.map(q => q[1]);
      const has = (px, py) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], k = (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]); if (k) { if (s && Math.sign(k) !== s) return false; s = Math.sign(k); } } return true; };
      roomCam.cover = roomCam.inside || (pts.length > 2 && has(-2, -2) && has(cw + 2, -2) && has(-2, chh + 2) && has(cw + 2, chh + 2)); roomCam.dist = D.dist(p); roomCam.visible = pts.length > 2 && Math.max(...X) > 0 && Math.min(...X) < cw && Math.max(...Y) > 0 && Math.min(...Y) < chh; return roomCam;
    }
    /* One continuous track in world space that threads the window. `end` / `start` are classroom poses in metres. */
    function track(keys, dur, onStep, resolve) { const P = keys.map(k => k.p), n = P.length, len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + P[i].distanceTo(P[i - 1]) * (keys[i].slow || 1)); const tot = len[n - 1], cum = len.map(v => v / tot); /* keys flagged `stop` ease to rest, so a door approach never overshoots the floor or the doorway */ const tans = keys.some(k => k.stop) ? P.map((p, i) => keys[i].stop ? new V3() : P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).multiplyScalar(0.5)) : null; st.track = { keys, cum, tans, t: 0, dur, onStep, resolve }; st.mode = 'track'; st.blend = null; st.fly = null; }
    const cat = (a, b, d, e, u, o) => { const u2 = u * u, u3 = u2 * u; return o.set(0, 0, 0).addScaledVector(a, -0.5 * u3 + u2 - 0.5 * u).addScaledVector(b, 1.5 * u3 - 2.5 * u2 + 1).addScaledVector(d, -1.5 * u3 + 2 * u2 + 0.5 * u).addScaledVector(e, 0.5 * u3 - 0.5 * u2); };
    const herm = (a, b, m0, m1, u, o) => { const u2 = u * u, u3 = u2 * u; return o.set(0, 0, 0).addScaledVector(a, 2 * u3 - 3 * u2 + 1).addScaledVector(m0, u3 - 2 * u2 + u).addScaledVector(b, -2 * u3 + 3 * u2).addScaledVector(m1, u3 - u2); };
    function trackStep(dt) {
      const q = st.track; q.t = Math.min(1, q.t + dt / q.dur); const e = q.t * q.t * (3 - 2 * q.t), n = q.keys.length; let i = 0; while (i < n - 2 && e > q.cum[i + 1]) i++; const u = clamp((e - q.cum[i]) / Math.max(1e-6, q.cum[i + 1] - q.cum[i]), 0, 1), K = k => q.keys[clamp(k, 0, n - 1)]; if (q.tans) herm(K(i).p, K(i + 1).p, q.tans[clamp(i, 0, n - 1)], q.tans[clamp(i + 1, 0, n - 1)], u, pose.pos); else cat(K(i - 1).p, K(i).p, K(i + 1).p, K(i + 2).p, u, pose.pos); slerpDir(K(i).d, K(i + 1).d, K(i + 1).flow ? u : u * u * (3 - 2 * u), T1); pose.look.copy(pose.pos).addScaledVector(T1, 100); pose.fov = mix(K(i).f, K(i + 1).f, u); pose.focus = pose.ap = 0; q.done = q.t >= 1;
    }
    // door sign for the observatory tower: one sentence, no panel
    const doorSignCanvas = document.createElement('canvas'); doorSignCanvas.width = 1024; doorSignCanvas.height = 256;
    { const g = doorSignCanvas.getContext('2d'); g.clearRect(0, 0, 1024, 256); g.fillStyle = 'rgba(16,12,8,.78)'; g.strokeStyle = 'rgba(228,184,106,.9)'; g.lineWidth = 8; g.beginPath(); g.roundRect(16, 32, 992, 192, 40); g.fill(); g.stroke(); g.fillStyle = '#f7e8c6'; g.font = '600 104px "Songti SC","Noto Serif SC",Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('进去找一盏灯', 512, 132); }
    const doorSignTex = keep(new THREE.CanvasTexture(doorSignCanvas)); doorSignTex.colorSpace = THREE.SRGBColorSpace; doorSignTex.anisotropy = 4;
    const doorSign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.6), new THREE.MeshBasicMaterial({ map: doorSignTex, transparent: true, depthWrite: false, toneMapped: false }));
    doorSign.position.fromArray(OB_B.toWorld([0, 5.7, OB_B.doorZ + 0.46])); doorSign.renderOrder = 6; doorSign.visible = false; scene.add(doorSign);
    // warm light spilling up out of the slit dome and out of the open doorway: a glow, not a second geometry
    const glowCv = document.createElement('canvas'); glowCv.width = glowCv.height = 128;
    { const g = glowCv.getContext('2d'), rg = g.createRadialGradient(64, 64, 1, 64, 64, 62); rg.addColorStop(0, 'rgba(255,222,164,0.95)'); rg.addColorStop(0.32, 'rgba(255,176,86,0.48)'); rg.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); }
    const glowTex = keep(new THREE.CanvasTexture(glowCv)); glowTex.colorSpace = THREE.SRGBColorSpace;
    const glowSprite = (opacity, sw, sh) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc078, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); sp.scale.set(sw, sh, 1); sp.renderOrder = 5; sp.visible = false; scene.add(sp); return sp; };
    const domeGlow = glowSprite(0.46, 15 * OB_B.k, 25 * OB_B.k); domeGlow.position.fromArray(OB_B.toWorld([0, OB_B.height + 9.8, 0]));
    const doorGlowW = glowSprite(0.72, 11 * OB_B.k, 14 * OB_B.k); doorGlowW.position.fromArray(OB_B.toWorld([0, 2.5, OB_B.doorZ + 0.6]));
    const gateAxis = v3(OB.dirToWorld([-1, 0, 0])), gateW = v3(OB.toWorld(WINDOW.gate));
    const roomKey = r => ({ p: v3(OB.toWorld(r.pos)), d: v3(OB.dirToWorld(r.dir)).normalize(), f: r.fov });
    function enterRoom(end, onStep) { return new Promise(resolve => { const from = { p: camera.position.clone(), d: dirOf(camera.quaternion), f: (camera.fov * Math.PI) / 180 }, k = OB.k, into = gateAxis.clone().multiplyScalar(-1); Object.assign(rig, { id: 'room', yaw: 0, pitch: 0, zoom: 0, zoomTo: 0 }); const lead = gateW.clone().addScaledVector(gateAxis, 9 * k).addScaledVector(v3(OB.dirToWorld([0, 0, 1])), 3 * k), /* swings wide of the great rings, so nothing passes in front of the glass */ d = new V3().subVectors(gateW, from.p).normalize(), far = from.p.distanceTo(lead) > 120 * k, keys = [from]; if (far) { poseOf('room', goalPose, rig, c.aspect()); const axis = from.d.clone().setY(0).normalize(), arc = route(from.p, goalPose.pos, axis), L = [from.p.clone()], S = [0], dirs = new V3(), N = 120, M = 12; for (let i = 1; i <= N; i++) { L.push(bez(from.p, arc.c1, arc.c2, goalPose.pos, i / N, new V3())); S.push(S[i - 1] + L[i].distanceTo(L[i - 1])); }
      from.slow = 0.42; for (let m = 1, i = 0; m < M; m++) { while (S[i] < (S[N] * m) / M) i++; const to = gateW.clone().sub(L[i]).normalize(); slerpDir(from.d, to, sstep(0, 0.5, m / M), dirs); keys.push({ p: L[i].clone(), d: dirs.clone(), f: mix(from.f, 0.95, sstep(0, 0.4, m / M)), slow: 0.42, flow: true }); } // the camera follows the very arc that was checked against the stone
      keys.push({ p: goalPose.pos.clone(), d: goalPose.look.clone().sub(goalPose.pos).normalize(), f: goalPose.fov, slow: 0.5 }); if (!portrait) keys.push({ p: v3(OB.toWorld([-21.8, 4.7, 14.4])), d: goalPose.look.clone().sub(goalPose.pos).normalize().lerp(into, 0.4).normalize(), f: 0.95 }); /* round the great rings, not over their plinth */ } else keys.push({ p: from.p.clone().lerp(lead, 0.62).add(new V3(0, 1.2 * k, 0)), d, f: 0.95 }); track([...keys, { p: lead, d: into, f: 1.0 }, { p: gateW.clone().addScaledVector(gateAxis, 0.2), d: into, f: 1.02 }, { p: gateW.clone().addScaledVector(gateAxis, -2.4 * k), d: into, f: 1.02 }, roomKey(end)], reducedMotion ? 0.001 : far ? 4.4 : 2.7, onStep, resolve); }); }
    function leaveRoom(start, onStep) { return new Promise(resolve => { const k = OB.k, s = roomKey(start), out = gateAxis.clone(), w0 = gateW.clone(); st.reveal = st.grow = 1; for (const q of Object.keys(w)) w[q] = q === 'room' ? 1 : 0; /* exactly the world the pane was showing */ Object.assign(rig, { id: 'room', yaw: 0, pitch: 0, zoom: 0, zoomTo: 0 }); poseOf('room', goalPose, rig, c.aspect()); const back = { p: goalPose.pos.clone(), d: goalPose.look.clone().sub(goalPose.pos).normalize(), f: goalPose.fov }; track([s, { p: w0.clone().addScaledVector(out, -2.6 * k), d: out, f: 1.0 }, { p: w0.clone().addScaledVector(out, -0.02), d: out, f: 1.0 }, { p: w0.clone().addScaledVector(out, 9 * k).addScaledVector(UP, 1.4 * k), d: out, f: 1.0 }, { p: w0.clone().addScaledVector(out, 24 * k).addScaledVector(UP, 5 * k), d: out.clone().lerp(back.d, 0.42).add(v3(OB.dirToWorld([0, 0, 1])).multiplyScalar(-0.5)).normalize(), f: 0.98 }, back], reducedMotion ? 0.001 : 3.0, onStep, resolve); }); }
    /* Generic door tracks for interiors other than the classroom.
     * The camera keeps the tower in frame on the way in, pauses facing the doorway so the interior (telescope and tall
     * window) is seen through it, then steps in. Leaving walks the same path back to the exact pose it was entered from. */
    function doorPath(doorId, fromP, fromD, fromF, endP, endD, endF, back) {
      const D = DOORS[doorId], F = D.frame, k = F.k, gateW = v3(F.toWorld(D.gate)), out = v3(F.dirToWorld([0, 0, 1])).normalize(), into = out.clone().multiplyScalar(-1);
      const up = new V3(0, 1, 0), lookAt = (p, target) => target.clone().sub(p).normalize();
      const focus = gateW.clone().addScaledVector(up, 4.6 * k); // the tower body above the door
      const right = v3(F.dirToWorld([1, 0, 0])).normalize(), aim = gateW.clone().addScaledVector(up, 1.3 * k);
      /* y is measured from the gate centre (1.3 above the floor): low enough that the doorway frames the tall window and the telescope */
      const eye = (d, y, sx = 0) => gateW.clone().addScaledVector(out, d * k).addScaledVector(up, y * k).addScaledVector(right, sx * k);
      const frontP = eye(4.6, 0.1, 0.45), frontD = lookAt(frontP, aim);
      /* pause just off the door axis: through the doorway the telescope stands to one side and the tall window with its moon to the other */
      const holdP = eye(3.4, -0.15, 0.55), holdD = lookAt(holdP, aim);
      const inP = eye(-0.4, 0.1, 0.35), inD = lookAt(inP, gateW.clone().addScaledVector(into, 2.6 * k).addScaledVector(up, 0.9 * k));
      const deepP = eye(-2.3, 0.5), deepD = endD.clone();
      const arc = (a, b, d) => { const m = a.clone().lerp(b, 0.5), lift = clamp(0.16 * a.distanceTo(b), 3 * k, 45); m.addScaledVector(up, lift); return { p: m, d: lookAt(m, d || focus), f: 0.96, slow: 0.55 }; };
      const enter = [
        { p: fromP, d: fromD, f: fromF },
        arc(fromP, frontP),
        { p: frontP, d: frontD, f: 1.0, slow: 0.55, stop: true },
        { p: holdP, d: holdD, f: 1.0, slow: 55, stop: true }, // dwell facing the doorway: the interior shows through it
        { p: inP, d: inD, f: 1.02, slow: 0.7 },
        { p: deepP, d: deepD, f: 1.02, slow: 0.7 },
        { p: endP, d: endD, f: endF, stop: true }
      ];
      const leave = back ? [
        { p: endP, d: endD, f: endF, stop: true },
        { p: deepP, d: deepD, f: 1.02, slow: 0.7 },
        { p: inP, d: inD, f: 1.02, slow: 0.7 },
        { p: holdP, d: holdD, f: 1.0, slow: 0.7, stop: true },
        { p: frontP, d: frontD, f: 1.0, slow: 0.7, stop: true },
        arc(frontP, back.p),
        { p: back.p, d: back.d, f: back.f, stop: true }
      ] : null;
      return { enter, leave, far: fromP.distanceTo(frontP) > 120 * k };
    }
    function enterDoor(doorId, end, onStep) {
      if (doorId === 'room') return enterRoom(end, onStep);
      return new Promise(resolve => {
        const F = DOORS[doorId].frame;
        st.doorReturn ||= {};
        if (!st.doorReturn[doorId]) st.doorReturn[doorId] = { p: camera.position.clone(), d: dirOf(camera.quaternion).clone(), f: (camera.fov * Math.PI) / 180, rig: { id: rig.id, yaw: rig.yaw, pitch: rig.pitch, zoom: rig.zoom, zoomTo: rig.zoomTo, zero: rig.zero, zeroF: rig.zeroF } };
        const fromP = camera.position.clone(), fromD = dirOf(camera.quaternion).clone(), fromF = (camera.fov * Math.PI) / 180;
        const endP = v3(F.toWorld(end.pos)), endD = v3(F.dirToWorld(end.dir)).normalize();
        const { enter, far } = doorPath(doorId, fromP, fromD, fromF, endP, endD, end.fov, null);
        track(enter, reducedMotion ? 0.001 : far ? 4.4 : 2.9, onStep, resolve);
      });
    }
    function leaveDoor(doorId, start, onStep) {
      if (doorId === 'room') return leaveRoom(start, onStep);
      return new Promise(resolve => {
        const F = DOORS[doorId].frame;
        const saved = st.doorReturn?.[doorId];
        if (saved?.rig) Object.assign(rig, saved.rig);
        const fromP = v3(F.toWorld(start.pos)), fromD = v3(F.dirToWorld(start.dir)).normalize();
        const back = saved ? { p: saved.p.clone(), d: saved.d.clone(), f: saved.f } : (() => { poseOf('lamps', goalPose, rig, c.aspect()); return { p: goalPose.pos.clone(), d: goalPose.look.clone().sub(goalPose.pos).normalize(), f: goalPose.fov }; })();
        const { leave } = doorPath(doorId, back.p, back.d, back.f, fromP, fromD, start.fov, back);
        track(leave, reducedMotion ? 0.001 : 3.0, onStep, resolve);
        if (st.doorReturn) delete st.doorReturn[doorId];
      });
    }

    c.boatAt = new V3(); c.eraId = '2026';
    return {
      w, wt, rig, tick, flyStep, placeStep, trackStep, portalFrame, poseOf, go, pick, enterRoom, leaveRoom, enterDoor, leaveDoor, observatory: OB, observatoryBuilding: OB_B, doors: DOORS, galaxy: GAL, lighthouse: LH, bells, bell, setCauseway, cwX, cwProf, cwPart, cwBase, cwTex, cwSpan: [CW.d, CW.d + ((CW.rows - 1) * L.a * CW.d / 1000 / CW.per * 0.87) / 2], cwAgain() { shownK = -1; }, scenery: c, histAt: c.histAt,
      seaHeight: seaH, route,
      drag(dx, dy, dt) { const k = 2.6 / Math.max(520, Math.min(c.css()[0], 1500)), a = -dx * k, b = (rig.id === 'sea' ? dy : -dy) * k * 0.7; rig.yaw += a; rig.pitch += b; const h = Math.max(dt, 0.008); rig.vy = mix(rig.vy, a / h, 0.35); rig.vp = mix(rig.vp, b / h, 0.35); rig.dragging = true; },
      zoomBy(d) { rig.zoomTo = clamp(rig.zoomTo + d * (rig.id === 'sea' ? 0.22 : 0.45), rig.id === 'sea' ? 0 : -0.6, 1); },
      /* Which bridge the viewer is standing by, and how close (0…1): the ear follows the eye. */
      nearestBridge() { const n = Math.min(24, Math.ceil(c.waveCount())); let best = null, bd = 1e9; for (let i = 0; i < n; i++) { const d = gammas[i] * L.G1; if (Math.abs(camera.position.z + d) > bd) continue; for (let u = 0; u <= 60; u++) { const xv = 2 * Math.pow(30, u / 60), e = Math.hypot((xv - L.xc) * L.a * d / 1000 - camera.position.x, c.bridgeY(xv, gammas[i], d) - camera.position.y, -d - camera.position.z); if (e < bd) { bd = e; best = i + 1; } } } return best ? { zero: best, near: clamp(1.25 - bd / 90, 0, 1) } : null; },
      pluck(i) { U.uPluck.value = i - 1; U.uPluckT.value = 1; },
      setZero(i) { rig.zero = clamp(Math.round(i), 1, NZ); if (rig.id === 'waves') this.pluck(rig.zero); }, setDigits(d) { digTo = d === 30 ? 0 : 1; }, setSpread(v) { spreadTo = v ? 1 : 0; }, setEra(id) { if (ERA[id]) { era.to = ERA[id]; c.eraId = String(id); } }, setGalaxyLock(n) { U.uGalLock.value = n; },
      /* Beacons stand on the islands of n's prime factors; a factor or guardian past 59 lights the far tower instead. */
      setGuardian(r) { beamTo.fill(0); const set = [...new Set([...r.factors, r.nearestPrime])].filter(p => p <= 59 && isleByX(p)).slice(0, NB); set.forEach((p, i) => { const j = isleByX(p); beamA.set([j.world.x, j.boxTop, j.world.z, beamOn[i]], i * 4); beamTo[i] = p === r.nearestPrime ? 1 : 0.7; }); const far = r.nearestPrime > 59; LH.to = far ? 1 : 0; if (far) { LH.n = r.nearestPrime; LH.pos.copy(farPos(LH.n)); const g = lhCanvas.getContext('2d'); g.clearRect(0, 0, 1024, 256); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const t = String(LH.n); g.font = `600 ${Math.min(210, 1500 / t.length)}px Didot,"Bodoni 72",Georgia,serif`; g.shadowColor = '#fff'; g.shadowBlur = 8; g.fillText(t, 512, 132); lhTex.needsUpdate = true; } U.uGalLock.value = r.nearestPrime <= GAL.n ? r.nearestPrime : -1; return far ? 'far' : r.nearestPrime; }
    };
  };
})();
