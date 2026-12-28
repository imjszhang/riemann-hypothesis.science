/* 跟着黎曼，走进他写下的那一页纸：序幕加七幕。
 * This file holds the script, the subtitles, the beats and who stands where. Every picture is a pure function of the scene
 * clock, so pause, previous, next, direct links and still frames all show the same thing. Mathematics, camera rig, road,
 * waves, lamps and the displaced zero belong to the world (critical-line.js, world-places.js, world-cast.js). */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  function waveCount(value) {
    const n = Math.round(value ?? 0);
    return n === 1 ? uiText('story.oneWave') : uiText('story.waveCount', n);
  }
  const edge = () => uiText('story.dramatization'), after = () => uiText('story.knownZeros');
  /* Scalar track through [time, value] pairs, eased between neighbours. */
  const key = (t, ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) return mix(ks[i - 1][1], ks[i][1], sm(ks[i - 1][0], ks[i][0], t)); return ks[ks.length - 1][1]; };
  const line = (t, ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) return mix(ks[i - 1][1], ks[i][1], (t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])); return ks[ks.length - 1][1]; };
  /* Camera track: Hermite through [time, position, aim, vertical field of view]; equal neighbours are a rest. */
  function track(t, ks, out) {
    let i = 0; while (i < ks.length - 2 && t >= ks[i + 1][0]) i++; const a = ks[i], b = ks[i + 1] || a, d = Math.max(1e-3, b[0] - a[0]), u = clamp((t - a[0]) / d), u2 = u * u, u3 = u2 * u;
    const same = (p, q) => !p || !q || Math.hypot(p[1][0] - q[1][0], p[1][1] - q[1][1], p[1][2] - q[1][2]) < 1e-3, tan = (j, c, n) => { const p = ks[j - 1], q = ks[j + 1], k = ks[j]; if (!p || !q || same(p, k) || same(k, q)) return 0; return (q[c][n] - p[c][n]) / (q[0] - p[0]); };
    for (const [c, v] of [[1, out.pos], [2, out.look]]) { const r = [0, 1, 2].map(n => (2 * u3 - 3 * u2 + 1) * a[c][n] + (u3 - 2 * u2 + u) * d * tan(i, c, n) + (3 * u2 - 2 * u3) * b[c][n] + (u3 - u2) * d * tan(i + 1, c, n)); v.set(...r); }
    out.fov = mix(a[3], b[3], sm(0, 1, u)); out.focus = out.ap = 0;
  }

  // ───────────────────────────── 1. The script ─────────────────────────────
  /* say: [second, sentence, strong?]. stop: the clock waits there for the viewer, eight seconds at most before the lamp shows how.
   * `chapter` is the sentence with which a chapter of the open world introduces itself afterwards. */
  const SCENES = window.ClassroomI18n.table(() => [
    { title: uiText('story.prologue'), dur: 17.8, say: [[0, uiText('story.prologueGuess')], [5.4, uiText('story.prologueWait')], [9.6, uiText('story.prologueName')]] },
    { title: uiText('story.act1'), dur: 24, say: [[2.4, uiText('story.act1Primes')], [8.0, uiText('story.act1Products')], [11.8, uiText('story.act1Steps')], [16.4, uiText('story.act1Next')], [18.8, uiText('story.act1Puzzle')]], stop: { t: 18.6, id: 'guess' } },
    { title: uiText('story.act2'), dur: 19.2, say: [[1.0, uiText('story.act2Gauss')], [5.2, uiText('story.act2Slope')], [9.4, uiText('story.act2Difference')], [13.6, uiText('story.act2Berlin')], [17.2, uiText('story.act2Choice')]] },
    { title: uiText('story.act3'), dur: 20.6, say: [[0.6, uiText('story.act3Sea')], [4.8, uiText('story.act3Lamps')], [9.2, uiText('story.act3Wave')], [12.2, uiText('story.act3Steps')], [17.0, uiText('story.act3Together')]], stop: { t: 16.4, id: 'waves' } },
    { title: uiText('story.act4'), dur: 37.4, say: [[0.6, uiText('story.act4Manuscript')], [4.8, uiText('story.act4Line')], [9.0, uiText('story.act4Guess'), 1], [13.6, uiText('story.act4Name'), 1], [17.8, ''], [27.4, uiText('story.act4Proof')], [33.0, uiText('story.act4Zeros')]] },
    { title: uiText('story.act5'), dur: 11.6, say: [[1.0, uiText('story.act5WhatIf')], [5.4, uiText('story.act5Effect')], [7.2, uiText('story.act5Reality')]], stop: { t: 5.3, id: 'push' } },
    { title: uiText('story.act6'), dur: 30.4, say: [[0.8, uiText('story.act6Death')], [6.0, uiText('story.act6Question')], [14.0, uiText('story.act6Theorem')], [19.2, uiText('story.act6Siegel')], [24.2, uiText('story.act6Machines')]] },
    { title: uiText('story.act7'), dur: 42, say: [[0.8, uiText('story.act7September')], [6.0, uiText('story.act7November')], [11.4, uiText('story.act7Statement')], [16.8, uiText('story.act7December')], [21.6, uiText('story.act7Evidence')], [26.2, ''], [35.6, uiText('story.act7Quote'), 1]] }
  ]);
  /* „再深入一点“ for each scene: symbols, sources and every liberty taken with the picture. */
  const DEEPER = window.ClassroomI18n.table(() => [
    uiText('story.detailPrologue'),
    uiText('story.detail1'),
    uiText('story.detail2'),
    uiText('story.detail3'),
    uiText('story.detail4'),
    uiText('story.detail5'),
    uiText('story.detail6'),
    uiText('story.detail7')
  ]);
  const CHAPTERS = window.ClassroomI18n.table(() => ({ waves: uiText('story.waves'), sea: uiText('story.sea'), lamps: uiText('story.lamps'), isles: uiText('story.isles'), room: uiText('story.room') }));
  /* „这是什么“: one plain answer for every main thing in the world, then one step deeper. */
  const WHAT = window.ClassroomI18n.table(() => ({
    lamp: [uiText('story.lampTitle'), uiText('story.lampStory'), uiText('story.lampDetail')],
    sea: [uiText('story.seaTitle'), uiText('story.seaStory'), uiText('story.seaDetail')],
    bridge: [uiText('story.bridgeTitle'), uiText('story.bridgeStory'), uiText('story.bridgeDetail')],
    isle: [uiText('story.stepsTitle'), uiText('story.stepsStory'), uiText('story.stepsDetail')],
    line: [uiText('story.lineTitle'), uiText('story.lineStory'), uiText('story.lineDetail')],
    veil: [uiText('story.curtainTitle'), uiText('story.curtainStory'), uiText('story.curtainDetail')],
    eclipse: [uiText('story.eclipseTitle'), uiText('story.eclipseStory'), uiText('story.eclipseDetail')],
    guardian: [uiText('story.primeTitle'), uiText('story.primeStory'), uiText('story.primeDetail')]
  }));

  // ───────────────────────────── 2. Pictures ─────────────────────────────
  /* x = { cast, world, P (portrait), q (what the viewer has done), asp }. S = what is on stage; pose = the camera. */
  const front = (x, pose, back = 0) => { const L = x.world.layout, a = L.starElev, n = Math.hypot(1, a); pose.pos.set(0, L.C0[1] - (back * a) / n, back / n); pose.look.set(0, L.C0[1] + Math.sin(Math.atan(L.lookElev)) * 2000, -Math.cos(Math.atan(L.lookElev)) * 2000); pose.fov = 2 * Math.atan(Math.min(L.tanHalfW / x.asp, 0.95)); pose.focus = pose.ap = 0; };
  const frontKey = (x, t) => { const L = x.world.layout, e = Math.atan(L.lookElev); return [t, [0, L.C0[1], 0], [0, L.C0[1] + Math.sin(e) * 600, -Math.cos(e) * 600], 2 * Math.atan(Math.min(L.tanHalfW / x.asp, 0.95))]; };
  const walkPhase = (d, k = 3.6) => (d / (k * 0.72)) * Math.PI;
  const VIEW = [
    // 序幕: sheet → room → sheet → stone
    (T, S, pose, x) => {
      const { cast, P } = x, room = P ? { p: [0.40, 1.60, 2.20], l: [0.06, 0.95, -0.1], up: 1, f: () => 0.96 } : { p: [0.62, 1.44, 1.78], l: [0.03, 0.96, -0.14], up: 1, f: () => 0.72 }; front(x, pose);
      const drift = T < 9.6 ? sm(1.4, 6.4, T) : 1 - sm(9.6, 13.0, T), k = drift * (1 - 0.05 * Math.sin((T - 6) * 0.35) * sm(6, 8, T)); S.set = 'study'; S.alpha = 1; S.melt = clamp((T - 13.4) / 4.0); if (S.melt >= 1) S.set = null;
      cast.studyPose({ ...cast.PAGE, mid: P ? [0.50, 1.55, 0.5] : [0.66, 1.40, 0.42] }, room, k, 1 - sm(0.02, 0.22, k), { man: sm(0.30, 0.52, k) }); S.night = 1; S.rise = 1; S.star = 0; S.lan = 0; S.outline = 0.5 * (1 - sm(15.6, 17.4, T));
    },
    // 第一幕: an empty road; numbers fall, steps rise
    (T, S, pose, x) => {
      const { cast, P, q } = x, at = [[2.6, 0.9], [3.9, 2], [5.3, 3], [7.6, 5], [9.9, 7], [13.4, 11], [16.2, 11.7]], done = q.guess ? T : Math.min(T, 18.6);
      let X = line(done, [...at, [18.6, 11.9], [19.8, 13], [20.4, 13.7], [23.0, 60.5]]); S.cause = sm(0.2, 3.2, T); S.rise = 1 - sm(0.1, 3.0, T); S.night = 1; S.lan = 2.3; S.star = 0; cast.setRoad(X < 2 ? 0 : X); S.near = 0.8;
      // he stops a moment before every new step
      const xs = line(done, [[1.2, 0.2], [3.4, 1.55], [4.3, 1.55], [4.9, 2.62], [5.7, 2.62], [7.2, 4.6], [8.0, 4.6], [9.4, 6.6], [10.4, 6.6], [12.9, 10.55], [13.9, 10.55], [15.0, 11.75], [20.4, 11.75], [22.4, 13.8]]), xb = line(done - 0.05, [[1.2, 0.2], [3.4, 1.55], [4.3, 1.55], [4.9, 2.62], [5.7, 2.62], [7.2, 4.6], [8.0, 4.6], [9.4, 6.6], [10.4, 6.6], [12.9, 10.55], [13.9, 10.55], [15.0, 11.75], [20.4, 11.75], [22.4, 13.8]]);
      const go = clamp((xs - xb) / 0.05 / 0.6), wx = cast.wx(xs), gy = cast.wy(cast.psiTo(xs + 0.12, X)), sy = cast.wy(ladder(cast, xs, X)); S.landing = 1;
      cast.riemann.set({ x: wx, y: Math.max(sy, Math.min(gy, sy + 1)), z: -cast.RM, yaw: -Math.PI / 2 + 0.12, walk: walkPhase(wx), stride: go, fade: sm(1.0, 2.0, T), raise: 0.14 * (1 - go) });
      cast.PRIMES.forEach((n, i) => { const t0 = [3.6, 5.0, 7.3, 9.6, 13.1, 19.4][i], u = clamp((done - t0) / 0.75); if (u <= 0) return; const top = cast.wy(cast.psiTo(n + 0.5, X)), land = 1 - Math.pow(1 - u, 3), k = (P ? 4.6 : 5.0) * (1 + 0.5 * Math.exp(-Math.pow((u - 0.95) * 6, 2)) * (done - t0 < 1.4 ? 1 : 0)); cast.plates[i].set(cast.wx(n + 0.5, cast.RF), mix(top + 34, top - (P ? 3.8 : 3.0), land), -cast.RF + 1, k, sm(0, 0.25, u) * (1 - sm(21.5, 23.5, done))); });
      const fy = gyCam(cast, xs, X), f = P ? 0.98 : 0.74, near = t => [t, [wx + (P ? -10 : -16), fy + (P ? 13 : 11), -cast.RF + (P ? 47 : 44)], [wx + (P ? 3.5 : 8), fy + (P ? -5 : -0.6), -cast.RM], f], wide = P ? [23.8, [-150, 190, 60], [-14, 128, -265], 1.12] : [23.8, [-120, 170, -52], [-6, 128, -265], 0.92];
      const fk = frontKey(x, 0); if (T < 3.4) track(T, [fk, near(3.4)], pose); else if (done > 20.2) track(done, [near(20.2), wide], pose); else track(3.4, [near(3.4), near(3.5)], pose);
    },
    // 第二幕: the teacher, and a slope that almost fits
    (T, S, pose, x) => {
      const { cast, P } = x, G = cast.GAUSS; S.night = 1; S.star = 0; S.cause = 1; cast.setRoad(60.5); S.teacher = 1; { const n = (T - 1.8) / 0.36, a = P ? 1 - sm(6.6, 7.4, T) : 1 - sm(7.0, 8.0, T); if (a > 0) cast.tally.forEach((c, i) => { const rows = Math.round(c / 10); for (let k = 0; k < rows; k++) if (n > i) cast.halo({ x: G.x + (P ? 4 + i * 0.95 : 5.5 + i * 1.9), y: G.y + 1.6 + k * (P ? 0.62 : 0.72), z: G.z - 1.5 }, 0.95, a * sm(i + k * 0.05, i + k * 0.05 + 0.5, n) * 0.8); }); } S.rampX = line(T, [[6.6, 2], [9.4, 60]]); S.ramp = sm(6.4, 6.9, T); S.lan = 2; S.near = 0.8;
      cast.gauss.set({ x: G.x, y: G.y, z: G.z, yaw: 0.35 - 0.5 * Math.sin(T * 0.4) * sm(1, 3, T), raise: 0.45 + 0.08 * Math.sin(T * 2.2), fade: 1, scale: 4.1, lamp: 1.1 });
      const rx = line(T, [[6.4, 13.8], [13.2, 23.6], [20, 24.4]]), go = T > 6.4 && T < 13.2 ? 1 : 0; cast.riemann.set({ x: cast.wx(rx), y: cast.wy(ladder(cast, rx, 61)), z: -cast.RM, yaw: -Math.PI / 2 + 0.2, walk: walkPhase(cast.wx(rx)), stride: go, raise: T > 13.4 ? 0.1 : 0, fade: 1, glow: mix(0.2, 0.55, sm(6, 9, T)) });
      const g = [G.x, G.y, G.z], A = [cast.wx(24), cast.wy(cast.psiTo(23.9, 61))]; track(T, P ? [[0, [-150, 190, 60], [-14, 128, -265], 1.12], [2.4, [g[0] - 9, g[1] + 11, g[2] + 66], [g[0] + 2.5, g[1] - 1, g[2]], 0.86], [6.4, [g[0] - 6, g[1] + 12, g[2] + 70], [g[0] + 3, g[1], g[2]], 0.86], [9.6, [-96, 196, 44], [0, 132, -262], 1.12], [12.6, [A[0] - 22, A[1] + 12, -cast.RF + 54], [A[0] + 3, A[1] - 5, -cast.RM], 0.98], [19.2, [A[0] - 19, A[1] + 12, -cast.RF + 50], [A[0] + 3, A[1] - 4, -cast.RM], 0.96]]
        : [[0, [-120, 170, -52], [-6, 128, -265], 0.92], [2.4, [g[0] - 14, g[1] + 6, g[2] + 66], [g[0] + 3, g[1] + 4, g[2]], 0.70], [6.4, [g[0] - 9, g[1] + 7, g[2] + 70], [g[0] + 5, g[1] + 4.4, g[2]], 0.70], [9.6, [-96, 172, -70], [2, 132, -262], 0.92], [12.6, [-70, 138, -212], [-28, 126.5, -262], 0.74], [19.2, [-64, 137, -215], [-25, 127.5, -262], 0.72]], pose);
    },
    // 第三幕: the sea, its lamps, their waves
    (T, S, pose, x) => {
      const { cast, P, q } = x, k = q.waves ?? 0; S.night = 1; S.cause = 1; S.lan = 2; S.near = 0.8; const flat = sm(0.4, 3.0, T); if (T < 9.3) cast.setRoad(60.5, flat); else cast.setRoadWaves(k); S.ramp = 1 - sm(0.6, 2.4, T);
      S.reveal = sm(0.6, 4.0, T); S.lit = T < 5.2 ? 0 : key(T, [[5.2, 0], [8.8, 100]]); S.uK = -1; S.send = T > 9.2 ? (T < 12.2 ? clamp((T - 9.4) / 2.9) * 0.93 : q.done ? (T < 17.9 ? 101 + (T - 16.5) * 9 : -1) : k > 0 ? Math.min(101, k + 1.05) : 0) : -1; S.star = 0; S.mer = 0;
      const rx = 24.4, ry = cast.roadY(rx), A = [cast.wx(24), cast.wy(cast.psiTo(23.9, 61))]; cast.riemann.set({ x: cast.wx(rx), y: ry, z: -cast.RM, yaw: T < 9 ? Math.PI * 0.06 - Math.PI / 5 : -0.9, stride: 0, raise: key(T, [[0.4, 0.1], [2.2, -0.55], [8.6, -0.45], [9.6, 0.4]]), bow: 0.12 * sm(0.6, 2.2, T) * (1 - sm(8, 9.4, T)), fade: 1 });
      track(T, P ? [[0, [A[0] - 19, A[1] + 12, -cast.RF + 50], [A[0] + 3, A[1] - 4, -cast.RM], 0.96], [3.4, [A[0] - 21, A[1] + 26, -cast.RF + 44], [2, 74, -345], 1.16], [8.4, [-52, 222, -168], [0, 104, -370], 1.18], [11.4, [-150, 205, 40], [-10, 140, -290], 1.14], [16.4, [-146, 205, 42], [-8, 140, -290], 1.12], [21.2, [-140, 200, 44], [-6, 138, -290], 1.1]]
        : [[0, [-64, 137, -215], [-25, 127.5, -262], 0.72], [3.4, [-66, 156, -226], [0, 66, -345], 0.98], [8.4, [-96, 218, -196], [0, 108, -380], 1.0], [11.4, [-128, 178, -58], [0, 142, -290], 0.90], [16.4, [-124, 178, -56], [2, 142, -290], 0.90], [21.2, [-112, 174, -52], [4, 140, -290], 0.88]], pose);
    },
    // 第四幕: from the side they are scattered in depth; from one place they are one
    (T, S, pose, x) => {
      const { cast, P, world } = x, F = cast.LEDGE; S.near = 0.8; S.lit = key(T, [[0.2, 100], [2.4, 3]]); S.ghost = sm(0.4, 2.0, T) * (1 - sm(10.6, 11.6, T) * 0.8); S.reveal = key(T, [[0, 1], [2.6, 0.55], [9.2, 0.55], [11.2, 0]]); S.mer = sm(6.0, 8.6, T); S.cause = 1 - sm(0, 1.6, T); cast.setRoadWaves(100); S.star = sm(10.2, 11.6, T); S.lan = 1.8;
      const walk = line(T, [[3.0, 30], [10.4, 0]]), dawn = sm(13.0, 16.5, T); S.ledge = sm(1.5, 3.4, T); S.ecl = sm(12.6, 14.8, T); S.night = T > 12.9 ? 0 : 1; S.rise = sm(19.4, 22.4, T); S.flash = 0.55 * Math.exp(-Math.pow(T - 13.9, 2) * 1.6); void dawn;
      cast.riemann.set({ x: F.x + walk * 0.02, y: F.y - (walk > 5 ? 0.3 : 0), z: F.z + walk, yaw: -0.14 * sm(10, 11.4, T), walk: walkPhase(walk), stride: T > 3 && T < 10.4 ? 1 : 0, raise: 0.12, fade: sm(2.4, 3.4, T), scale: 3.6 * F.s });
      // Keep the three illuminated lamps above the caption and inside a split window.
      const tight = 1 - sm(0.55, 1.35, x.asp), lift = Math.max(285 * tight, 385 * (1 - sm(360, 650, x.height)));
      const aim = [30 + 320 * tight, 388 - lift, -1000];
      const fk = frontKey(x, 10.8), side = P ? [
        [0, [-140, 200, 44], [-6, 138, -290], 1.1],
        [3.2, [-500, 490, 325], [10, 140, -900], 1.12],
        [4.6, [-480, 470, 320], [10, 130, -900], 1.12],
        [7.6, [-120, 190, 190], [0, 190, -500], 1.1]
      ] : [
        [0, [-112, 174, -52], [4, 140, -290], 0.88],
        [3.2, [-560, 400, 156], aim, 0.92],
        [4.6, [-540, 380, 160], [aim[0], aim[1] - 8, aim[2]], 0.92],
        [7.6, [-130, 160, 110], [0, 170, -500], 0.86]
      ];
      track(T, [...side, fk, [40, fk[1], fk[2], fk[3]]], pose); if (T > 10.8) front(x, pose);
      if (T > 20.2) { S.set = 'study'; S.alpha = 1; S.melt = 1 - sm(20.2, 23.0, T); if (S.melt >= 1) S.set = null; const k = sm(23.2, 25.4, T), ink = sm(25.0, 28.6, T); cast.studyPose(cast.PAGE, cast.LINE, k, 1 - sm(0.05, 0.6, k), { ink, note: sm(29.0, 30.2, T), pen: k > 0.02 ? { dx: 0.03 * (1 - sm(23.6, 25.0, T)), dy: 0.02 * (1 - sm(23.6, 25.0, T)) + 0.0012 * Math.abs(Math.sin(T * 9)) * (ink < 1 ? 1 : 0), dz: -0.002 * Math.sin(T * 13) * (ink < 1 ? 1 : 0) } : null, man: 0 }); } void world;
    },
    // 第五幕: the viewer moves one lamp
    (T, S, pose, x) => {
      const { cast, P, q } = x, F = cast.LEDGE, d = q.push ?? 0; front(x, pose); S.lit = 3; S.ghost = 0.2; S.ecl = 1; S.rise = 1; S.star = 1; S.mer = 0; S.ledge = 1; S.lan = 1.6; S.night = 0; S.near = 0.8; S.det = d; S.reveal = 0.9 * sm(0, 0.5, d); S.grow = sm(0, 0.4, d); S.waveN = d > 0.01 ? 1 : 0;
      const u = line(T, [[1.6, 0], [3.8, 1]]), to = P ? -2.2 : -7.5, xx = F.x + 1.2 + to * u * 0.55; cast.riemann.set({ x: xx, y: F.y, z: F.z + 0.5, yaw: mix(-0.14, 1.2, sm(1.4, 1.9, T)) * (1 - sm(3.7, 4.3, T)) - 0.35 * sm(3.7, 4.3, T), walk: walkPhase(to * u * 0.55), stride: T > 1.7 && T < 3.8 ? 1 : 0, raise: 0.12 + 0.5 * (q.demo ?? 0), fade: 1, scale: 3.6 * F.s });
      if (T < 1.3) { S.set = 'study'; S.alpha = 1 - sm(0.1, 1.3, T); cast.studyPose(cast.LINE, cast.LINE, 0, 0, { ink: 1, note: 1, pen: { dx: 0, dy: 0, dz: 0 }, man: 0 }); }
    },
    // 第六幕: the lamp is set down, and picked up
    (T, S, pose, x) => {
      const { cast, P, q } = x; void q; S.near = 0.8; if (T < 1) { VIEW[5](11.6, S, pose, { ...x, q: {} }); cast.riemann.hide(); } S.night = T < 1 ? 0 : 1;
      if (T < 14.4) { const c = P ? [[0, [1.5, 1.05, 4.3], [0.0, 0.92, -0.6], 0.92], [5.6, [1.35, 1.0, 3.9], [0.02, 0.86, -0.6], 0.9], [10.2, [1.15, 0.44, 1.75], [0.6, 0.32, 0.3], 0.72], [13.0, [1.12, 0.50, 1.7], [0.62, 0.52, 0.3], 0.72]] : [[0, [1.35, 0.98, 3.7], [0.42, 0.86, -0.6], 0.74], [5.6, [1.25, 0.92, 3.35], [0.40, 0.80, -0.6], 0.72], [10.2, [1.12, 0.40, 1.65], [0.72, 0.30, 0.3], 0.60], [13.0, [1.1, 0.48, 1.6], [0.74, 0.50, 0.3], 0.60]], o = { pos: new cast.V3(), look: new cast.V3(), fov: 1 }; track(T, c, o); S.set = 'lake'; S.alpha = sm(0, 1, T) * (1 - sm(12.9, 14.4, T)); cast.lakePose({ p: o.pos.toArray(), l: o.look.toArray(), f: o.fov }, { t: sm(4.4, 9.4, T), fly: clamp((T - 4.6) / 4.6), there: 1 - sm(6.0, 8.2, T), hand: sm(9.6, 11.0, T), lift: sm(11.3, 13.6, T) }); }
      if (T < 1) return; S.ledge = S.ecl = S.rise = 0;
      S.reveal = 0.35; S.mer = 0.5; S.star = 0; S.lit = key(T, [[14.2, 3], [18.8, 12], [23.6, 36], [29.0, 100]]); S.ghost = 1; S.lan = 1.4;
      cast.BEARERS.forEach(([, bx, by, bz, k, yaw], i) => { const t0 = [12.6, 13.6, 18.6, 23.4, 24.4, 25.4, 26.4][i], u = sm(t0, t0 + 1.3, T); cast.bearerRocks[i].set(u, 90); cast.bearers[i].set({ x: bx + (1 - u) * -2, y: by - (1 - u) * 90, z: bz, yaw, scale: k, raise: 0.1 + 0.4 * sm(t0 + 0.8, t0 + 2, T), fade: u, lamp: 1.1, stride: 0 }); });
      track(T, P ? [[12.6, [-16, 102, -196], [2, 128, -520], 1.16], [19, [-18, 104, -186], [2, 134, -560], 1.16], [30.4, [-22, 110, -160], [0, 150, -640], 1.16]] : [[12.6, [-50, 102, -186], [-6, 126, -520], 0.92], [19, [-56, 104, -174], [-4, 132, -580], 0.92], [30.4, [-70, 112, -140], [0, 150, -700], 0.94]], pose);
    },
    // 第七幕: two lamps from two directions; then the page again
    (T, S, pose, x) => {
      const { cast, P } = x, F = cast.LEDGE; S.near = 0.8; S.lit = 100; S.mer = 1; S.star = 0; S.lan = 1.2;
      if (T < 24.6) {
        S.night = 1; S.veil = sm(24.0, 24.55, T); S.reveal = key(T, [[0, 0.35], [2.6, 1]]); S.lan = 1.6; S.era = 1.9 * sm(3.4, 5.6, T); const vx = 90, yA = P ? 66 : 64;
        cast.pilgrim(0, u => [mix(P ? 250 : 380, vx - (P ? 12 : 17), u) + 30 * Math.sin(u * 3) * (1 - u), yA, mix(-720, P ? -400 : -362, u)], clamp((T - 0.4) / 4.8), { yaw: T > 5.2 ? -0.5 : null, fade: sm(0.2, 1.4, T), dist: 470 });
        cast.pilgrim(1, u => [mix(P ? -230 : -400, P ? -11 : -13, u) - 26 * Math.sin(u * 3) * (1 - u), yA, mix(-700, P ? -350 : -322, u)], clamp((T - 6.4) / 5.4), { yaw: T > 11.8 ? -0.25 : null, fade: sm(6.2, 7.4, T), dist: 540 });
        track(T, P ? [[0, [-22, 110, -160], [0, 150, -640], 1.16], [3.6, [18, 116, -208], [40, 72, -480], 1.26], [12, [16, 112, -214], [36, 72, -480], 1.26], [24.6, [10, 108, -222], [30, 76, -480], 1.24]] : [[0, [-70, 112, -140], [0, 150, -700], 0.94], [3.6, [-34, 108, -196], [30, 74, -440], 0.92], [12, [-32, 104, -200], [26, 76, -440], 0.90], [24.6, [-30, 101, -204], [22, 78, -440], 0.88]], pose);
      } else {
        S.night = T < 27.4 ? 1 : 0; S.veil = 1 - sm(24.6, 25.3, T); S.ledge = 1; S.star = sm(24.6, 26, T); S.ecl = sm(26.4, 28.6, T); S.rise = sm(25.4, 30.0, T); S.mer = 0; S.reveal = 0; const k = 1 - sm(24.6, 29.6, T); front(x, pose, 30 * k); pose.pos.x = (P ? -2 : -5) * k; if (P) pose.pos.y += 9 * k; S.lan = 1.6;
        if (T < 37.0) {
          cast.riemann.set({ x: F.x, y: F.y, z: F.z, yaw: -0.14, stride: 0, raise: 0.1, scale: 3.6 * F.s });
          if (T > 31) { S.set = 'study'; S.alpha = 1; S.melt = 1 - sm(31, 33.6, T); if (S.melt >= 1) S.set = null; const m = sm(33.6, 35.8, T); cast.studyPose(cast.PAGE, cast.LINE, m, 1 - sm(0.05, 0.6, m), { ink: 1, note: 1, pen: m > 0.02 ? { dx: 0, dy: 0, dz: 0 } : null, man: 0 }); }
        } else {
          // Dissolve the 1859 study page straight into Island 43's sunlit, warm-lit classroom window
          S.ledge = 0; S.rise = 1; S.ecl = 1; S.star = 1; S.night = 0; S.mer = 0; S.reveal = 0; S.lan = 1.6;
          cast.riemann.hide();
          const rz = sm(37.6, 42.0, T) * 0.35;
          x.world.places.poseOf('room', pose, { yaw: 0, pitch: 0, zoom: rz }, x.asp);
          if (T < 39.8) {
            S.set = 'study'; S.alpha = 1; S.melt = sm(37.4, 39.8, T);
            cast.studyPose(cast.PAGE, cast.LINE, 1, 0, { ink: 1, note: 1, pen: { dx: 0, dy: 0, dz: 0 }, man: 0 });
          } else {
            S.set = null; S.melt = 1;
          }
        }
      }
    }
  ];
  /* Ground under a walker's feet: each step taken in half a pace. */
  const ladder = (cast, x, X) => { let v = 0; for (let i = 0; i <= 4; i++) v += cast.psiTo(x - 0.28 + i * 0.11, X); return v / 5; };
  const gyCam = (cast, x, X) => { let v = 0; for (let i = 0; i < 9; i++) v += cast.psiTo(x - 1.6 + i * 0.4, X); return cast.wy(v / 9) + 1.2; };
  /* Small words that stand beside a thing for a few seconds. */
  const above = (f, h) => [f.lamp.x, f.lamp.y + h, f.lamp.z];
  const TAGS = window.ClassroomI18n.table(() => [
    [],
    [{ t: [2.2, 5.0], at: x => above(x.cast.riemann, 4), big: uiText('story.riemann'), small: uiText('story.follow') }],
    [{ t: [1.5, 4.0], at: x => above(x.cast.gauss, 5), big: uiText('story.gauss'), small: uiText('story.teacher') }, { t: [4.2, 7.0], at: x => [x.cast.GAUSS.x + (x.P ? 4 : 16), x.cast.GAUSS.y + (x.P ? 14 : 13), x.cast.GAUSS.z], big: uiText('story.countSequence'), small: uiText('story.count') }],
    [{ t: [9.5, 12.4], at: x => x.world.layout.lampPos(x.gammas[0]), big: uiText('story.firstLamp'), small: uiText('story.firstWave') }],
    [{ t: [1.4, 5.2], keepLampsClear: true, at: x => x.world.layout.lampPos(x.gammas[0]), big: uiText('story.approximate'), small: uiText('story.firstEstimate') }, { t: [6.2, 9.4], at: x => [0, 10, x.P ? -470 : -430], big: uiText('story.straightLine'), small: uiText('story.directlyAbove') }],
    [{ t: [4, 8], on: x => (x.q.push ?? 0) > 0.25, at: x => x.world.layout.lampPos(x.gammas[0], 0.5 + 0.28 * x.q.push), big: uiText('story.whatIf'), small: uiText('story.firstStays') }], [],
    [{ t: [4.4, 11.0], at: x => [90, 112, x.P ? -330 : -318], big: '7/8', small: uiText('story.partial') }, { t: [4.4, 11.0], at: x => [0, 50, x.P ? -470 : -430], big: uiText('story.lineTitle'), small: uiText('story.conjecturedLine') }]
  ]);

  // ───────────────────────────── 3. Eight drawings for machines without WebGL2 ─────────────────────────────
  function board(g, W, H, n, T, q, gammas) {
    const compact = H <= 480 && (n === 3 || n === 4 && T <= 20);
    const s = Math.min(W, H * (compact ? 1.08 : 1.6)), cx = W / 2, cy = H * (compact ? 0.32 : 0.44), gold = '#ffcf86', ink = '#2b1d10', R = v => { const q = Math.sin(v * 127.1) * 43758.5453; return q - Math.floor(q); };
    const sky = (a, b) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, W, H); }, glow = (x, y, r, a = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,232,190,${a})`); q.addColorStop(0.12, `rgba(255,196,112,${0.55 * a})`); q.addColorStop(1, 'rgba(255,160,70,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    const man = (x, y, h, { lamp = true, cap = false, hat = false, face = 1 } = {}) => { if (lamp) { glow(x, y - h * 0.55, h * 0.95, 0.34); glow(x + face * h * 0.24, y - h * 0.5, h * 0.75); } g.fillStyle = '#05070b'; g.beginPath(); g.moveTo(x - h * 0.13, y - h * 0.22); g.quadraticCurveTo(x - h * 0.1, y - h * 0.6, x - h * 0.1, y - h * 0.78); g.quadraticCurveTo(x, y - h * 0.88, x + h * 0.1, y - h * 0.78); g.quadraticCurveTo(x + h * 0.1, y - h * 0.6, x + h * 0.13, y - h * 0.22); g.closePath(); g.fill(); g.fillRect(x - h * 0.07, y - h * 0.24, h * 0.05, h * 0.24); g.fillRect(x + h * 0.02, y - h * 0.24, h * 0.05, h * 0.24); g.beginPath(); g.ellipse(x, y - h * 0.92, h * 0.05, h * 0.065, 0, 0, 7); g.fill(); if (cap) g.fillRect(x - h * 0.06, y - h * 1.01, h * 0.12, h * 0.06); if (hat) { g.fillRect(x - h * 0.085, y - h * 0.97, h * 0.17, h * 0.015); g.fillRect(x - h * 0.05, y - h * 1.08, h * 0.1, h * 0.12); } if (lamp) { const lx = x + face * h * 0.24, ly = y - h * 0.5; g.strokeStyle = '#07090d'; g.lineWidth = h * 0.045; g.beginPath(); g.moveTo(x + face * h * 0.07, y - h * 0.76); g.lineTo(x + face * h * 0.14, y - h * 0.6); g.lineTo(lx, y - h * 0.62); g.stroke(); glow(lx, ly, h * 0.2, 0.8); g.fillStyle = '#fff0cf'; g.beginPath(); g.arc(lx, ly, h * 0.028, 0, 7); g.fill(); } };
    const psi = m => { let v = 0; for (let k = 2; k <= m; k++) { let q = k, f = 2; while (q % f) f++; while (q % f === 0) q /= f; if (q === 1) v += Math.log(f); } return v; };
    const X = v => cx + ((v - 31) / 58) * s * 0.86, Y = p => cy + s * 0.17 - (p / 60) * s * 0.34, stairs = (fill, stroke, to = 60, w = 2) => { g.beginPath(); g.moveTo(X(2), H); let p = 0; g.lineTo(X(2), Y(0)); for (let k = 2; k <= to; k++) { g.lineTo(X(k), Y(p)); p = psi(k); g.lineTo(X(k), Y(p)); } g.lineTo(X(to + (to < 60 ? 1 : 0)), Y(p)); g.lineTo(X(to + (to < 60 ? 1 : 0)), H); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); } };
    const slope = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let v = 2; v <= 60; v += 0.5) g[v === 2 ? 'moveTo' : 'lineTo'](X(v), Y(v - Math.log(2 * Math.PI))); g.stroke(); }, mist = (y, a = 0.8) => { const q = g.createLinearGradient(0, y - H * 0.08, 0, H); q.addColorStop(0, 'rgba(60,78,104,0)'); q.addColorStop(0.3, `rgba(60,78,104,${a})`); q.addColorStop(1, `rgba(24,34,50,${a})`); g.fillStyle = q; g.fillRect(0, y - H * 0.08, W, H); };
    const page = (words) => { window.RiemannPage?.draw(g, W, H, W / 2 / window.RiemannPage.lens(W / H < 0.8).tanHalfW, cx, cy, W / H < 0.8); const q = g.createRadialGradient(W * 0.66, H * 0.3, 0, W * 0.66, H * 0.3, Math.hypot(W, H) * 0.8); q.addColorStop(0, 'rgba(60,30,8,0)'); q.addColorStop(1, 'rgba(30,14,4,.82)'); g.fillStyle = q; g.fillRect(0, 0, W, H); if (words) { g.save(); g.translate(0, -H * 0.15 * (1 - sm(320, 480, H))); g.fillStyle = 'rgba(238,224,192,.92)'; g.fillRect(cx - s * 0.36, cy - s * 0.09, s * 0.72, s * 0.19); g.textAlign = 'center'; g.fillStyle = ink; g.font = `italic ${s * 0.052}px "Snell Roundhand","Apple Chancery",Georgia,serif`; g.fillText('es ist sehr wahrscheinlich', cx, cy); g.fillStyle = '#7c2a18'; g.font = `${s * 0.036}px "Kaiti SC","Songti SC",serif`; g.fillText(uiText('story.likely'), cx, cy + s * 0.062); g.restore(); } };
    g.save(); g.clearRect(0, 0, W, H);
    if (n === 0) { if (T < 5.4 || T > 13) page(false); else { sky('#0b0d14', '#1c130c'); glow(cx + s * 0.13, cy - s * 0.02, s * 0.42, 0.9); g.fillStyle = '#2a1a0e'; g.fillRect(cx - s * 0.34, cy + s * 0.1, s * 0.68, s * 0.03); g.fillStyle = '#e8d8b4'; g.fillRect(cx - s * 0.07, cy + s * 0.092, s * 0.16, s * 0.008); g.fillStyle = '#efe4c8'; g.fillRect(cx + s * 0.125, cy + s * 0.02, s * 0.012, s * 0.08); g.fillStyle = '#07080b'; g.beginPath(); g.moveTo(cx - s * 0.13, H); g.quadraticCurveTo(cx - s * 0.12, cy + s * 0.03, cx - s * 0.02, cy - s * 0.0); g.quadraticCurveTo(cx + s * 0.07, cy + s * 0.03, cx + s * 0.08, H); g.fill(); g.beginPath(); g.ellipse(cx - s * 0.012, cy - s * 0.035, s * 0.032, s * 0.042, 0, 0, 7); g.fill(); } }
    else if (n === 1) { sky('#060b16', '#1d2b42'); const z = 3.4; g.save(); g.translate(cx - X(8) * z, cy + s * 0.12 - Y(5) * z); g.scale(z, z); stairs('#39332c', '#c9a468', T < 18.8 ? 12 : 16, 0.6); g.restore(); const px = v => X(v) * z + cx - X(8) * z, py = p => Y(p) * z + cy + s * 0.12 - Y(5) * z; g.textAlign = 'center'; g.fillStyle = gold; for (const v of T < 18.8 ? [2, 3, 5, 7, 11] : [2, 3, 5, 7, 11, 13]) { g.font = `600 ${s * 0.036}px Georgia,serif`; g.fillText(v, px(v + 0.5), py(psi(v)) + s * 0.045); } man(px(11.55), py(psi(11)), s * 0.12); mist(H * 0.86); }
    else if (n === 2) { sky('#060b16', '#1d2b42'); stairs('#39332c', '#a88a5c', 60, 1.5); if (T > 5) slope('#ffe2ae', 3); man(X(16), Y(psi(16)) - s * 0.07, s * 0.09, { cap: true, face: -1 }); man(X(24.5), Y(psi(24)), s * 0.07); mist(H * 0.86); }
    else if (n === 3) { sky('#060b16', '#12283a'); if (T < 9) { for (let i = 0; i < 7; i++) { const y = cy + s * 0.22 - i * s * 0.045, r = s * 0.09 * Math.pow(0.78, i); g.strokeStyle = `rgba(150,196,200,${0.7 - i * 0.07})`; g.lineWidth = 1.6; for (let k = 1; k < 5; k++) { g.beginPath(); g.ellipse(cx, y + k * r * 0.03, r * k * 0.42, r * k * 0.12, 0, 0, 7); g.stroke(); } g.fillStyle = '#02060a'; g.beginPath(); g.ellipse(cx, y, r * 0.36, r * 0.11, 0, 0, 7); g.fill(); if (T > 4.6) glow(cx, y - r * 1.5, r * 0.9); } } else {
      // The same finite sum as the 3D road. The slider can move while T is stopped.
      const k = Math.round(q.waves ?? 0);
      g.strokeStyle = '#ffd89a'; g.lineWidth = 3; g.beginPath();
      for (let i = 0; i <= 580; i++) {
        const v = 2 + i / 10;
        g[i ? 'lineTo' : 'moveTo'](X(v), Y(window.CriticalLine.math.approximatePsi(v, gammas, k)));
      }
      g.stroke();
      const shownWaves = T < 12.2 ? 1 : Math.min(4, k);
      for (let i = 0; i < shownWaves; i++) { g.strokeStyle = `rgba(255,206,132,${0.8 - i * 0.17})`; g.lineWidth = 2; g.beginPath(); for (let v = 2; v <= 60; v += 0.2) { const y = Y(v) - s * (0.07 + i * 0.04) + Math.cos(gammas[i] * Math.log(v)) * Math.sqrt(v) * s * 0.0026; g[v === 2 ? 'moveTo' : 'lineTo'](X(v), y); } g.stroke(); glow(cx, cy - s * (0.17 + i * 0.03), s * 0.05); } man(X(12), Y(12), s * 0.08); } }
    else if (n === 4) { if (T > 20) page(true); else if (T < 9) { sky('#050914', '#1a2740'); g.strokeStyle = 'rgba(230,84,50,.75)'; g.lineWidth = 2; if (T >= 4.8) { g.beginPath(); g.moveTo(cx - s * 0.4, cy + s * 0.1); g.lineTo(cx + s * 0.42, cy - s * 0.17); g.stroke(); } for (let i = 0; i < 22; i++) { const u = 1 - Math.pow(0.86, i), x = mix(cx - s * 0.4, cx + s * 0.42, u), y = mix(cy + s * 0.1, cy - s * 0.17, u), r = s * 0.03 * (1 - u * 0.8); if (i < 3) glow(x, y, r * 3); else { g.strokeStyle = 'rgba(160,190,230,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r * 0.35, 0, 7); g.stroke(); } } mist(H * 0.82); man(cx - s * 0.3, H * 0.86, s * 0.12); } else hero(T > 13); }
    else if (n === 5) { hero(true, q.push > 0.25); }
    else if (n === 6) { if (T < 13) { sky('#2a2440', '#b0623a'); g.fillStyle = '#38283a'; g.beginPath(); g.moveTo(0, cy); for (let i = 0; i <= 24; i++) g.lineTo((i / 24) * W, cy - s * (0.03 + 0.06 * R(i + 3))); g.lineTo(W, cy + s * 0.06); g.lineTo(0, cy + s * 0.06); g.fill(); g.fillStyle = 'rgba(200,120,80,.35)'; g.fillRect(0, cy + s * 0.03, W, H); g.fillStyle = '#0c0b0c'; g.beginPath(); g.ellipse(cx - s * 0.1, H, s * 0.6, H - cy - s * 0.16, 0, 0, 7); g.fill(); g.lineWidth = s * 0.03; g.strokeStyle = '#0c0b0c'; g.beginPath(); g.moveTo(cx - s * 0.2, cy + s * 0.2); g.quadraticCurveTo(cx - s * 0.17, cy, cx - s * 0.12, cy - s * 0.14); g.stroke(); for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(cx - s * 0.12 + (R(i) - 0.5) * s * 0.44, cy - s * 0.17 + (R(i + 90) - 0.5) * s * 0.17, s * 0.026, 0, 7); g.fill(); } if (T < 6) { g.beginPath(); g.ellipse(cx - s * 0.13, cy + s * 0.15, s * 0.035, s * 0.06, 0.2, 0, 7); g.fill(); g.beginPath(); g.arc(cx - s * 0.115, cy + s * 0.075, s * 0.02, 0, 7); g.fill(); g.lineWidth = s * 0.02; g.beginPath(); g.moveTo(cx - s * 0.13, cy + s * 0.2); g.lineTo(cx - s * 0.07, cy + s * 0.14); g.lineTo(cx - s * 0.04, cy + s * 0.2); g.stroke(); } g.save(); g.translate(T < 6 ? cx - s * 0.06 : cx + s * 0.2, T < 6 ? cy + s * 0.13 : cy - s * 0.08); g.rotate(-0.3); g.fillStyle = '#f0e4c8'; g.fillRect(-s * 0.022, -s * 0.004, s * 0.05, s * (T < 6 ? 0.006 : 0.03)); g.restore(); glow(cx + s * 0.03, cy + s * 0.18, s * 0.16); } else { sky('#050914', '#1a2740'); const lit = T < 19 ? 12 : T < 24 ? 36 : 100; for (let i = 0; i < 100; i++) { const u = 1 - 14.13 / (14.13 + i * 2.2) , x = cx - s * 0.06 + u * s * 0.3, y = cy + s * 0.1 - u * s * 0.32; if (i < lit) glow(x, y, s * 0.05 * (1.1 - u)); } mist(H * 0.78); const c = T < 19 ? 2 : T < 24 ? 3 : 6; [[-0.3, 0.13], [0.2, 0.11], [-0.12, 0.08], [0.34, 0.07], [0.06, 0.05], [-0.4, 0.05]].slice(0, c).forEach(([x, h], i) => man(cx + x * s, H * 0.8 - i * s * 0.012, h * s, { hat: i !== 2 })); } }
    else { if (T > 38.5) { sky('#1a2b34', '#c9884f'); g.fillStyle = '#2d241c'; g.fillRect(cx - s * 0.24, cy - s * 0.22, s * 0.48, H); const wg = g.createLinearGradient(0, cy - s * 0.16, 0, cy + s * 0.2); wg.addColorStop(0, '#fff3d4'); wg.addColorStop(1, '#e8a85c'); g.fillStyle = wg; g.beginPath(); g.arc(cx, cy - s * 0.06, s * 0.1, Math.PI, 0); g.lineTo(cx + s * 0.1, cy + s * 0.2); g.lineTo(cx - s * 0.1, cy + s * 0.2); g.closePath(); g.fill(); glow(cx, cy + s * 0.02, s * 0.34, 0.65); } else if (T > 31) page(true); else if (T > 24) hero(true); else { sky('#050914', '#173047'); g.strokeStyle = 'rgba(240,84,46,.95)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - s * 0.06, H); g.lineTo(cx - s * 0.02, cy); g.stroke(); const v = g.createLinearGradient(0, cy - s * 0.16, 0, H); v.addColorStop(0, 'rgba(255,206,120,.65)'); v.addColorStop(1, 'rgba(255,190,90,.12)'); g.fillStyle = v; g.beginPath(); g.moveTo(cx + s * 0.05, cy); g.lineTo(cx + s * 0.05, cy - s * 0.1); g.lineTo(cx + s * 0.3, cy - s * 0.2); g.lineTo(cx + s * 0.3, H); g.fill(); g.textAlign = 'center'; g.fillStyle = gold; g.font = `${s * 0.034}px Georgia,serif`; g.fillText('7/8', cx + s * 0.27, cy - s * 0.22); man(cx + s * 0.38, H * 0.7, s * 0.12, { face: -1 }); if (T >= 6) man(cx - s * 0.12, H * 0.72, s * 0.12, { hat: true }); } }
    function hero(day, broken) { if (day) sky('#152022', '#a8683a'); else sky('#050914', '#22334e'); if (day) { const ex = cx - s * 0.055, ey = cy - s * 0.17, r = s * 0.062; glow(ex, ey, r * 4, 0.85); g.fillStyle = '#050607'; g.beginPath(); g.arc(ex, ey, r, 0, 7); g.fill(); stairs('#30241a', broken ? '#e0603c' : '#d0a45e', 60, 2); if (broken) { g.strokeStyle = '#ff7a4a'; g.lineWidth = 3; g.beginPath(); for (let v = 2; v <= 60; v += 0.2) g[v === 2 ? 'moveTo' : 'lineTo'](X(v), Y(v - 2) + Math.cos(14.13 * Math.log(v)) * Math.pow(v, 0.78) * s * 0.003); g.stroke(); } } mist(H * 0.8, 0.6); if (broken) { glow(cx - s * 0.13, cy - s * 0.12, s * 0.1); glow(cx + s * 0.13, cy - s * 0.12, s * 0.1); } else { glow(cx, cy - s * 0.12, s * 0.2); g.strokeStyle = 'rgba(255,240,210,.8)'; g.lineWidth = 1.2; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; g.beginPath(); g.moveTo(cx, cy - s * 0.12); g.lineTo(cx + Math.cos(a) * s * 0.1, cy - s * 0.12 + Math.sin(a) * s * 0.1); g.stroke(); } } const fy = H * (W < H ? 0.7 : 0.76), fh = s * (W < H ? 0.24 : 0.19), fx = cx - s * 0.2; g.fillStyle = '#0b0a0c'; g.beginPath(); g.moveTo(fx - fh * 0.7, H); g.lineTo(fx - fh * 0.5, fy); g.lineTo(fx + fh * 0.5, fy); g.lineTo(fx + fh * 0.75, H); g.fill(); man(fx, fy, fh); }
    g.restore();
  }

  // ───────────────────────────── 4. The player ─────────────────────────────
  /* stage: { world } or { canvas } (drawings). services: { onScene(n), onEnd(how), still(), dissolve(), tone } */
  function mount({ root, store, gammas = [], services = {} }) {
    const el = (t, cls, parent, text) => { const n = document.createElement(t); if (cls) n.className = cls; if (text) n.textContent = text; parent?.append(n); return n; }, btn = (cls, parent, text, label, fn) => { const b = el('button', cls, parent, text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.addEventListener('click', e => { e.stopPropagation(); fn(e); }); return b; };
    const ui = el('div', 'cs', root); ui.hidden = true; const draw = el('canvas', 'cs-board', ui); draw.hidden = true; const act = el('p', 'cs-act', ui), tags = el('div', 'cs-tags', ui); tags.setAttribute('aria-hidden', 'true'); const foot = el('div', 'cs-foot', ui), ask = el('div', 'cs-ask', foot), cap = el('p', 'cs-cap', foot); cap.setAttribute('role', 'status'); cap.setAttribute('aria-live', 'polite');
    const bar = el('div', 'cs-bar', foot); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', uiText('story.controls')); const prevB = btn('cs-b', bar, '‹', uiText('story.previous'), () => jump(-1)), playB = btn('cs-b cs-play', bar, '', uiText('story.pause'), () => toggle()), nextB = btn('cs-b', bar, '›', uiText('story.next'), () => jump(1)), dots = el('div', 'cs-dots', bar), dotB = SCENES.map((s, i) => btn('', dots, '', s.title, () => play(i))), sndB = btn('cs-b cs-snd', bar, '♪', uiText('story.soundOff'), () => store.set({ sound: !store.get('sound') })), more = btn('cs-t', bar, uiText('story.more'), '', () => deep()), skip = btn('cs-t', bar, uiText('story.skip'), uiText('story.skipHint'), () => finish(n === 7 && T >= 37.0 ? 'room' : 'skip'));
    const syncSkip = () => { const atWin = n === 7 && T >= 37.0; skip.textContent = atWin ? uiText('story.classroom') : uiText('story.skip'); skip.setAttribute('aria-label', atWin ? uiText('story.throughWindow') : uiText('story.skipHint')); skip.classList.toggle('is-room-cta', atWin); };
    const syncSnd = on => { const active = Boolean(on); sndB.classList.toggle('is-on', active); sndB.setAttribute('aria-pressed', String(active)); sndB.title = active ? uiText('story.mute') : uiText('story.unmute'); sndB.setAttribute('aria-label', active ? uiText('story.soundOn') : uiText('story.soundOff')); };
    syncSnd(store?.get?.('sound'));
    store?.subscribe?.((st, c) => { if ('sound' in c) syncSnd(st.sound); });
    const paper = el('div', 'cs-deep', ui); paper.hidden = true; const end = el('div', 'cs-end', ui); end.hidden = true; el('p', 'cs-end-sub', end, uiText('story.epilogue')); const endActs = el('div', 'cs-end-acts', end); const enterRoomBtn = btn('cs-main', endActs, uiText('story.enter'), '', () => finish('room')); btn('cs-quiet', endActs, uiText('story.overview'), '', () => finish('end')); btn('cs-t cs-end-replay', end, uiText('story.replay'), '', () => play(0)); const dip = el('div', 'cs-dip', ui);
    let world = null, n = -1, T = 0, on = false, paused = false, said = null, raf = 0, last = 0, wait = 0, x = null, q = {}, shown = null, turning = false, drag = null, starAt = null, ended = false, ghostT = 0; const still = () => Boolean(services.still?.());

    const beatOf = t => { const s = SCENES[n].say; let i = -1; while (i + 1 < s.length && t >= s[i + 1][0]) i++; return i; };
    function subtitle(text, strong) { if (text === said) return; said = text; cap.classList.toggle('is-strong', Boolean(strong)); /* break a line at its punctuation, not inside a word */ if (window.ClassroomI18n.locale === 'en') cap.textContent = text || ''; else cap.replaceChildren(...((text || '').match(/[^，。：；？！]+[，。：；？！”]*/g) || []).flatMap(t => t.split(/(?<=[a-zA-Zö] )/)).map(t => { const s = document.createElement('span'); s.textContent = t; return s; })); cap.classList.toggle('is-on', Boolean(text)); cap.classList.remove('is-new'); void cap.offsetWidth; cap.classList.add('is-new'); }
    const blackout = () => { if (still()) return; dip.classList.remove('is-on'); void dip.offsetWidth; dip.classList.add('is-on'); };
    function fresh(i, t = 0) {
      const S = SCENES[i];
      q = {};
      if (S.stop && t > S.stop.t + 0.01) {
        q.done = true;
        if (S.stop.id === 'guess') q.guess = 13;
        // Jumping straight to the consequence should show the displaced lamp.
        if (S.stop.id === 'push' && t < S.say[2][0]) q.replayPush = true;
      }
      if (S.stop?.id === 'waves') q.waves = q.done ? 100 : 0;
      wait = 0; ghostT = 0; drag = null; clearAsk();
    }
    /* Start (or jump to) a scene. `soft` keeps the picture running into the next scene without a cut. */
    function play(i, { t = 0, soft = false, hold = false } = {}) {
      n = clamp(Math.round(i), 0, 7); T = t; ended = false; end.hidden = true; paper.hidden = true; more.setAttribute('aria-expanded', 'false'); fresh(n, t); if (!on) { on = true; ui.hidden = false; shown = null; document.body.classList.add('world-story'); } else if (!soft) blackout(); if (!soft) paused = hold; said = null;
      act.textContent = SCENES[n].title; act.classList.remove('is-new'); void act.offsetWidth; act.classList.add('is-new'); dotB.forEach((b, k) => { b.classList.toggle('is-past', k < n); b.setAttribute('aria-current', String(k === n)); }); note(edge()); showPlay(); syncSkip(); if (store.get('story') !== n) store.set({ story: n }); services.score?.accent?.('scene', { scene: n, time: T }); services.onScene?.(n, soft); if (!raf && !world) { last = 0; raf = requestAnimationFrame(loop); } sync(0); return true;
    }
    const note = t => { const p = root.querySelector('.cl-note'); if (p) p.textContent = t; };
    const showPlay = () => { const s = paused || ended; playB.textContent = s ? '▶' : '❚❚'; playB.setAttribute('aria-label', s ? uiText('story.resume') : uiText('story.pause')); };
    function toggle(v = !paused) { if (ended) return play(0); paused = v; showPlay(); services.score?.sync?.({ scene: n, time: T, paused, ended, q }); }
    function jump(d) {
      if (ended && d > 0) return; const S = SCENES[n], b = beatOf(T), s = S.say.filter(k => k[1]); let i = -1; while (i + 1 < s.length && T >= s[i + 1][0] - 1e-6) i++; void b; const go = (k, t) => { const was = paused; play(k, { t }); paused = was; showPlay(); };
      if (d > 0) { if (i + 1 < s.length) go(n, s[i + 1][0]); else if (n < 7) go(n + 1, SCENES[n + 1].say[0][0]); else go(7, S.dur - 0.05); }
      else { const into = i >= 0 ? T - s[i][0] : 0; if (i >= 0 && into > 1.6) go(n, s[i][0]); else if (i > 0) go(n, s[i - 1][0]); else if (n > 0) { const p = SCENES[n - 1].say.filter(k => k[1]); go(n - 1, p[p.length - 1][0]); } else go(0, 0); }
    }
    function deep() {
      const open = paper.hidden;
      paper.hidden = !open;
      more.setAttribute('aria-expanded', String(open));
      if (open) {
        paper.replaceChildren();
        el('h2', '', paper, SCENES[n].title.split(' · ')[1]);
        const close = btn('cs-t', paper, uiText('story.collapse'), '', deep);
        el('p', '', paper, window.ClassroomI18n.mathText(DEEPER[n])).tabIndex = 0;
        close.focus?.({ preventScroll: true });
        // At the end, toggle() replays the prologue. Reading should leave the ending in place.
        q.wasPaused = paused || ended;
        if (!ended) toggle(true);
      } else {
        more.focus?.({ preventScroll: true });
        if (!q.wasPaused && !ended) toggle(false);
      }
    }
    /* how: 'room' (fly through window into classroom) | 'end' | 'skip' | 'leave' (somebody walked off to another place). */
    function finish(how) {
      if (!on) return;
      const toRoom = how === 'room';
      if (world && how !== 'leave' && !toRoom) services.dissolve?.();
      if (!toRoom) services.score?.stop?.();
      on = false; n = -1; ui.hidden = true; ended = false; clearAsk(); tags.replaceChildren(); document.body.classList.remove('world-story'); note(after()); if (raf) cancelAnimationFrame(raf); raf = 0;
      if (world) {
        world.cast.drive = null; const st = world.debug.st; st.detTo = 0; st.det = 0; st.veil = 0;
        if (st.mode === 'story') {
          if (toRoom) { st.mode = 'place'; Object.assign(world.places.rig, { id: 'room', yaw: 0, pitch: 0, zoom: 0.35, zoomTo: 0.35, vy: 0, vp: 0 }); }
          else { st.mode = 'free'; st.yaw = st.pitch = st.zoom = st.zoomTo = 0; st.yawTo = null; }
        }
        world.setNight(store.get('night'), true);
      }
      if (store.get('story') !== -1) store.set({ story: -1 });
      if (toRoom) services.score?.enterRoomAmbient?.();
      services.onEnd?.(how);
    }

    // ── three moments that belong to the viewer ──
    function clearAsk() { ask.replaceChildren(); ask.hidden = true; ask.dataset.kind = ''; ui.classList.remove('is-asking'); }
    function openAsk(id) {
      if (ask.dataset.kind === id) return; ask.replaceChildren(); ask.dataset.kind = id; ask.hidden = false; ui.classList.add('is-asking');
      if (id === 'guess') for (const v of [12, 13, 15]) { const b = btn('cs-pick', ask, String(v), uiText('story.choose', v), () => answer(v)); b.dataset.v = v; }
      if (id === 'waves') { const r = el('input', 'cs-range', ask); r.type = 'range'; r.min = 0; r.max = 100; r.step = 1; r.value = 0; r.setAttribute('aria-label', uiText('story.addedWaves')); r.addEventListener('input', () => { wait = 0; ghostT = 0; q.touched = true; q.waves = Number(r.value); services.score?.accent?.('waves', { waves: q.waves }); }); const o = el('output', 'cs-count', ask, uiText('story.noWaves')); el('span', 'cs-tip', ask, uiText('story.drag')); q.range = r; q.out = o; }
      if (id === 'push') { const b = btn('cs-pick cs-push', ask, uiText('story.hold'), uiText('story.holdFirst'), () => {}); const down = e => { e.stopPropagation(); if (e.type === 'keydown' && ![' ', 'Enter'].includes(e.key)) return; e.preventDefault(); wait = 0; ghostT = 0; q.held = true; }, up = () => { q.held = false; }; b.addEventListener('pointerdown', down); b.addEventListener('keydown', down); for (const k of ['pointerup', 'pointercancel', 'pointerleave', 'keyup', 'blur']) b.addEventListener(k, up); }
    }
    function answer(v) { if (q.guess) return; q.guess = v; q.done = true; services.score?.accent?.('guess', { value: v, correct: v === 13 }); for (const b of ask.querySelectorAll('.cs-pick')) { b.disabled = true; b.classList.toggle('is-true', b.dataset.v === '13'); b.classList.toggle('is-mine', Number(b.dataset.v) === v); } setTimeout(() => { if (ask.dataset.kind === 'guess') clearAsk(); }, 2600); }
    /* Dragging in the picture itself: waves are added, the star is pushed; otherwise the head turns a little. Returns true when used. */
    function pointer(type, dx = 0, dy = 0, w = 1000) {
      void dy; if (!on) return false; const id = ask.dataset.kind; if (type === 'down') { drag = { d: 0 }; return false; } if (type === 'up') { drag = null; if (id === 'push') q.held = false; return false; } if (!drag || paused) return false; drag.d += dx;
      if (id === 'waves' && !q.done) { wait = 0; ghostT = 0; q.touched = true; q.waves = clamp((q.waves ?? 0) + (dx / w) * 150, 0, 100); services.score?.accent?.('waves', { waves: q.waves }); return true; } if (id === 'push' && !q.done) { wait = 0; ghostT = 0; q.held = true; q.aim = clamp(Math.abs(drag.d) / Math.min(260, w * 0.3)); return true; } return false;
    }
    function interact(dt, id) {
      const demo = wait >= 8; wait += dt; openAsk(id); if (still()) wait = Math.max(wait, demo ? wait : wait);
      if (id === 'guess') { if (demo && !q.guess) answer(13); return Boolean(q.done); }
      if (id === 'waves') { if (demo) { ghostT += dt; q.waves = Math.max(q.waves ?? 0, 100 * Math.pow(clamp(ghostT / 4.6), 1.9)); } const k = q.waves ?? 0; if (q.range) { q.range.value = k; q.out.textContent = waveCount(k); } if (k >= 99.6) { q.waves = 100; q.full = (q.full || 0) + dt; if (q.full > 0.7) { q.done = true; clearAsk(); return true; } } else q.full = 0; return false; }
      // push: the displaced lamp follows the hand and comes home when the hand lets go
      if (demo && !q.held) { ghostT += dt; q.demo = ghostT < 5.6 ? 1 : 0; q.aimTo = ghostT < 5.6 ? 1 : 0; } else { q.demo = 0; q.aimTo = q.held ? Math.max(q.aim ?? 0, drag ? 0 : 1) : 0; } const to = q.aimTo; q.push = clamp((q.push ?? 0) + Math.sign(to - (q.push ?? 0)) * Math.min(Math.abs(to - (q.push ?? 0)), dt / (to ? 1.1 : 0.9))); if (q.push > 0.6) q.seen = (q.seen || 0) + dt; else if (q.seen) q.seen += dt;
      if (q.seen > 4.2 && q.push <= 0.001) { q.push = 0; q.done = true; clearAsk(); return true; } return false;
    }

    // ── clock ──
    function sync(dt) {
      if (!on || n < 0) return; const S = SCENES[n], stop = S.stop;
      if (!paused && !ended && !document.hidden) { let t = T + dt; if (stop && !q.done && t >= stop.t) { t = stop.t; if (interact(dt, stop.id)) t = stop.t + 0.12; } T = t; if (T >= S.dur) { if (n < 7) { play(n + 1, { soft: true }); return; } T = S.dur; ended = true; end.hidden = false; showPlay(); services.onFinished?.(); enterRoomBtn.focus?.({ preventScroll: true }); } }
      if (q.replayPush) q.push = 1 - sm(S.say[2][0] - 0.9, S.say[2][0], T);
      if (stop?.id === 'guess' && !q.done && T >= 16.4) openAsk('guess');
      if (ended) {
        subtitle('');
      } else if (stop?.id === 'push' && !q.done && q.seen) {
        // The scene clock holds at 5.3 until the lamp comes home.
        subtitle(S.say[1][1]);
      } else if (stop?.id === 'guess' && (q.guess === 12 || q.guess === 15)) {
        // Explain this choice for the rest of the beat, also after a language switch.
        subtitle(q.guess === 12 ? uiText('story.answer12') : uiText('story.answer15'));
      } else {
        const b = beatOf(T);
        subtitle(b < 0 ? '' : S.say[b][1], b >= 0 && S.say[b][2]);
      }
      syncSkip();
      services.score?.sync?.({ scene: n, time: T, paused, ended, q });
    }
    /* Keep the two silent cuts to the manuscript even with a still camera. */
    function viewTime() {
      if (!still()) return T;
      const S = SCENES[n], b = Math.max(0, beatOf(T)), s = S.say, t1 = b + 1 < s.length ? s[b + 1][0] : S.dur;
      if (S.stop && !q.done && T >= S.stop.t - 1.5) return S.stop.t;
      if (n === 4 && b === 4) return T < 23 ? 18.6 : 27.2;
      if (n === 7 && T >= 31 && T < 37) return 35.8;
      const rest = { '0:0': 0, '0:1': 8, '0:2': 17.7, '3:1': 8.9, '3:2': 11.4, '4:0': 4.0, '4:1': 7.8, '6:0': 3.6, '6:1': 9.0, '7:4': 23.8, '7:5': 30 }[`${n}:${b}`];
      return rest ?? Math.min(S.dur, Math.max(s[b][0], t1 - 0.25));
    }
    function drive(dt, aspect, pose, S) {
      const st = world.debug.st; x = { cast: world.cast, world, P: world.layout.portrait, asp: aspect, height: root.clientHeight, q, gammas }; if (turning) { x.q = shown.q; VIEW[shown.n](shown.t, S, pose, x); return; } sync(dt); if (!on) { VIEW[0](0, S, pose, x); return; } let t = viewTime(), at = n;
      if (still()) { if (shown && (shown.n !== n || Math.abs(shown.t - t) > 0.01)) { const next = { n, t, q }; setTimeout(() => { if (!on || !world) return; turning = true; try { services.dissolve?.(); } finally { turning = false; shown = next; } }); at = shown.n; t = shown.t; x.q = shown.q; } else shown = { n, t, q }; }
      S.night = null; VIEW[at](t, S, pose, x); if (q.cam) { pose.pos.set(...q.cam[0]); pose.look.set(...q.cam[1]); pose.fov = q.cam[2]; } const night = S.night ?? 1, cut = still() || seenAt === null || at !== seenAt.n && t > 0.6 || Math.abs(t - seenAt.t) > 0.8 && at === seenAt.n; seenAt = { n: at, t }; if (st.nightTo !== night || cut) world.setNight(night, cut); st.det = S.det; st.detTo = 0; labels(t);
    }
    function labels(t) {
      const list = TAGS[n].filter(g => t >= g.t[0] && t <= g.t[1] && (!g.on || g.on(x)));
      const floor = list.length ? foot.offsetTop + (ask.childElementCount ? ask.offsetTop : cap.offsetTop) - 66 : 0;
      while (tags.childElementCount > list.length) tags.lastChild.remove();
      list.forEach((g, i) => {
        let d = tags.children[i];
        if (!d) { d = el('div', 'cs-tag', tags); el('b', '', d); el('span', '', d); }
        d.firstChild.textContent = g.big; d.lastChild.textContent = g.small;
        const [sx, sy, depth] = world.screenOf(new world.cast.V3(...g.at(x)));
        const right = root.clientWidth - d.offsetWidth - 10;
        let left = sx + 16, y = sy + (left > right ? 22 : -26);
        if (g.keepLampsClear && x.P) y = sy - x.height * 0.16 - d.offsetHeight - 12;
        else if (g.keepLampsClear && x.height <= 480) left = sx - d.offsetWidth - x.height * 0.29;
        d.style.opacity = depth < 1 ? Math.min(sm(g.t[0], g.t[0] + 0.6, t), 1 - sm(g.t[1] - 0.6, g.t[1], t)) : 0;
        d.style.transform = `translate(${Math.round(clamp(left, 8, Math.max(8, right)))}px,${Math.round(clamp(y, 64, Math.max(64, floor)))}px)`;
      });
    }
    function loop(now) {
      raf = 0;
      if (!on || world) return;
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (draw.hidden) return;
      sync(dt);
      if (n < 0) return;
      const w = root.clientWidth, h = root.clientHeight, r = Math.min(2, devicePixelRatio || 1);
      if (draw.width !== Math.round(w * r) || draw.height !== Math.round(h * r)) {
        draw.width = Math.round(w * r); draw.height = Math.round(h * r); drawnKey = '';
      }
      const key = [n, beatOf(T), q.done, Math.round(q.waves ?? 0), q.push > 0.25, T > 13, T > 20, T > 24, T > 31, T > 38.5].join(':');
      if (key === drawnKey) return;
      drawnKey = key;
      const g = draw.getContext('2d');
      g.setTransform(r, 0, 0, r, 0, 0);
      board(g, w, h, n, T, q, gammas);
    }
    let drawnKey = '', seenAt = null;
    // over the drawings there is no stage to read the keys
    window.addEventListener('keydown', e => { if (!on || world || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || draw.hidden) return; const k = e.key, held = /^(INPUT|BUTTON)$/.test(document.activeElement?.tagName || ''); if (k === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finish('skip'); } else if (!held && k === ' ') { e.preventDefault(); toggle(); } else if (!held && (k === 'ArrowLeft' || k === 'ArrowRight')) { e.preventDefault(); jump(k === 'ArrowLeft' ? -1 : 1); } }, true);
    draw.addEventListener('click', () => { if (!ask.dataset.kind && !ended) toggle(); });
    // Text changes in place. Keep the clock, active interaction and deep reading pause.
    function refreshLanguage() {
      bar.setAttribute('aria-label', uiText('story.controls'));
      prevB.setAttribute('aria-label', uiText('story.previous'));
      nextB.setAttribute('aria-label', uiText('story.next'));
      dotB.forEach((b, i) => b.setAttribute('aria-label', SCENES[i].title));
      more.textContent = uiText('story.more');
      syncSnd(store?.get?.('sound'));
      showPlay();
      syncSkip();
      end.querySelector('.cs-end-sub').textContent = uiText('story.epilogue');
      enterRoomBtn.textContent = uiText('story.enter');
      end.querySelector('.cs-quiet').textContent = uiText('story.overview');
      end.querySelector('.cs-end-replay').textContent = uiText('story.replay');
      note(on ? edge() : after());
      if (!on) return;
      act.textContent = SCENES[n].title;
      if (!paper.hidden) {
        paper.querySelector('h2').textContent = SCENES[n].title.split(' · ')[1];
        paper.querySelector('p').textContent = window.ClassroomI18n.mathText(DEEPER[n]);
        paper.querySelector('button').textContent = uiText('story.collapse');
      }
      if (ask.dataset.kind === 'waves') {
        q.range.setAttribute('aria-label', uiText('story.addedWaves'));
        q.out.textContent = waveCount(q.waves);
        ask.querySelector('.cs-tip').textContent = uiText('story.drag');
      } else if (ask.dataset.kind === 'push') {
        const button = ask.querySelector('.cs-push');
        button.setAttribute('aria-label', uiText('story.holdFirst'));
        button.textContent = uiText('story.hold');
      } else if (ask.dataset.kind === 'guess') {
        for (const b of ask.querySelectorAll('.cs-pick')) b.setAttribute('aria-label', uiText('story.choose', b.dataset.v));
      }
      drawnKey = '';
      said = null;
      sync(0);
    }
    return {
      SCENES, refreshLanguage, play, jump, toggle, finish, pointer, deep, get active() { return on; }, get scene() { return n; }, get time() { return T; }, get paused() { return paused; }, get ended() { return ended; }, get asking() { return on ? ask.dataset.kind || '' : ''; }, get said() { return said; }, get q() { return q; },
      /* The world takes over the clock: one picture, one time. */
      attach(w) { world = w; draw.hidden = true; if (raf) cancelAnimationFrame(raf); raf = 0; const st = w.debug.st; st.mode = 'story'; st.blend = null; st.fly = null; st.veil = 0; st.shift = [0, 0]; st.shiftTo = [0, 0]; w.places.rig.id = 'front'; if (st.seq !== 'stone') w.setWaves(100); w.cast.drive = drive; seenAt = null; shown = null; },
      detach() { world = null; }, drawings() { world = null; draw.hidden = false; drawnKey = ''; if (on && !raf) { last = 0; raf = requestAnimationFrame(loop); } },
      /* For acceptance runs: put the clock anywhere. */
      seek(i, t, patch = {}) { play(i, { t, hold: true }); dip.classList.remove('is-on'); Object.assign(q, patch); if (patch.push !== undefined) q.replayPush = false; if (patch.waves !== undefined || patch.guess || patch.push !== undefined) q.done = patch.done ?? q.done; }
    };
  }
  window.RiemannStory = { SCENES, DEEPER, CHAPTERS, WHAT, get EDGE() { return edge(); }, get AFTER() { return after(); }, mount, board };
})();
