/* ============================================================================
 * "Seminar Room 1859" — Studio-Grade Neoclassical Chamber Score Synthesizer
 * Pure JavaScript 48 kHz Stereo PCM · Zero External Samples · Zero Aliasing
 *
 * Acoustic Architecture (inspired by js-video's film-audio.js & 85_audio.js):
 *   1. Felt Concert Grand Piano  : Exact float64 trigonometric rotation partials
 *                                  (unison dual-string beating + realistic piano
 *                                  stiffness inharmonicity + wool felt thump)
 *   2. Chamber String Ensemble   : PolyBLEP anti-aliased detuned sawtooths with
 *                                  delayed vibrato through dynamic stereo SVFs
 *   3. Expressive Solo Cello     : Continuous legato bowed voice with portamento,
 *                                  delayed vibrato & 4 wooden body formants
 *   4. Warm Spiccato Cello       : Cached short-bowed rhythmic drive (never 8-bit)
 *   5. Concert Harp              : Bridge-combed Karplus-Strong physical waveguide
 *   6. Upright Contrabass & Glass: Pure float64 rotation harmonics (100% A=440)
 *   7. Space & Mastering         : 8-channel Householder FDN Concert Hall Reverb
 *                                  (28ms pre-delay, warm air damping, 160Hz HPF),
 *                                  32Hz sub-cut, 13.5kHz silk LPF, vocal-clarity
 *                                  EQ pocket, smooth sidechain & 4ms lookahead limiter
 * ========================================================================== */
(function () {
  "use strict";

  const TAU = Math.PI * 2;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function mtof(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smooth(x) {
    const t = clamp(x, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function sm(a, b, x) {
    return smooth((x - a) / (b - a));
  }

  function panLR(pan) {
    // pan in [-1, 1] -> equal-power stereo gains
    const ang = (clamp(pan, -1, 1) + 1) * 0.25 * Math.PI;
    return [Math.cos(ang), Math.sin(ang)];
  }

  // PolyBLEP anti-aliased sawtooth (zero high-frequency aliasing grit)
  function polySaw(ph, dt) {
    let v = 2 * ph - 1;
    if (ph < dt) {
      const t = ph / dt;
      v -= t + t - t * t - 1;
    } else if (ph > 1 - dt) {
      const t = (ph - 1) / dt;
      v -= t * t + t + t + 1;
    }
    return v;
  }

  // Biquad filters (LP, HP, BP, Peaking EQ, Low/High Shelf)
  function makeBiquad(type, freq, qOrGain, sr, qOpt) {
    const w0 = (TAU * clamp(freq, 15, sr * 0.45)) / sr;
    const c = Math.cos(w0);
    const s = Math.sin(w0);
    let b0, b1, b2, a0, a1, a2;

    if (type === "lp") {
      const al = s / (2 * qOrGain);
      b0 = (1 - c) * 0.5; b1 = 1 - c; b2 = b0;
      a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
    } else if (type === "hp") {
      const al = s / (2 * qOrGain);
      b0 = (1 + c) * 0.5; b1 = -(1 + c); b2 = b0;
      a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
    } else if (type === "bp") {
      const al = s / (2 * qOrGain);
      b0 = al; b1 = 0; b2 = -al;
      a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
    } else if (type === "peq") {
      const A = Math.pow(10, qOrGain / 40);
      const Q = qOpt || 1.0;
      const al = s / (2 * Q);
      b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A;
      a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A;
    } else if (type === "ls") {
      const A = Math.pow(10, qOrGain / 40);
      const sq = 2 * Math.sqrt(A) * (s * 0.5 * Math.sqrt(2));
      b0 = A * ((A + 1) - (A - 1) * c + sq);
      b1 = 2 * A * ((A - 1) - (A + 1) * c);
      b2 = A * ((A + 1) - (A - 1) * c - sq);
      a0 = (A + 1) + (A - 1) * c + sq;
      a1 = -2 * ((A - 1) + (A + 1) * c);
      a2 = (A + 1) + (A - 1) * c - sq;
    } else {
      b0 = 1; b1 = 0; b2 = 0; a0 = 1; a1 = 0; a2 = 0;
    }

    const nb0 = b0 / a0, nb1 = b1 / a0, nb2 = b2 / a0;
    const na1 = a1 / a0, na2 = a2 / a0;
    const st = { x1: 0, x2: 0, y1: 0, y2: 0 };
    return function (x) {
      const y = nb0 * x + nb1 * st.x1 + nb2 * st.x2 - na1 * st.y1 - na2 * st.y2;
      st.x2 = st.x1; st.x1 = x;
      st.y2 = st.y1; st.y1 = y;
      return y;
    };
  }

  // Cytomic State-Variable Filter (smooth time-varying modulation without clicks)
  function makeSvf(sr) {
    let ic1 = 0, ic2 = 0, lastF = -1, g = 0;
    return function (x, fc, q) {
      if (fc !== lastF) {
        g = Math.tan((Math.PI * clamp(fc, 30, sr * 0.44)) / sr);
        lastF = fc;
      }
      const k = 1 / q;
      const a1 = 1 / (1 + g * (g + k));
      const v3 = x - ic2;
      const v1 = a1 * ic1 + g * a1 * v3;
      const v2 = ic2 + g * v1;
      ic1 = 2 * v1 - ic1;
      ic2 = 2 * v2 - ic2;
      return v2;
    };
  }

  function synthesizePopularScienceScore(opts) {
    const t0Perf = performance.now();
    const sr = (opts && opts.sampleRate) || 48000;
    const introDuration = (opts && opts.introDuration) || 0.0;
    const duration = (opts && opts.duration) || (65.0 + introDuration);
    const N = Math.round(sr * duration);
    let timeOffset = 0.0;

    // Dry stereo bus + stereo reverb send bus (keeps bass tight & hall luminous)
    const L = new Float32Array(N);
    const R = new Float32Array(N);
    const SL = new Float32Array(N);
    const SR_BUS = new Float32Array(N);

    const rnd = mulberry32(0x52483138);
    let nSeed = 13579;
    function fastNoise() {
      nSeed = (Math.imul(nSeed, 1664525) + 1013904223) | 0;
      return nSeed * 4.656612873077393e-10;
    }

    const memo = new Map();
    function cached(key, factory) {
      let b = memo.get(key);
      if (b === undefined) {
        b = factory();
        memo.set(key, b);
      }
      return b;
    }

    function mixMonoBuf(buf, atS, gain, pan, revSend) {
      const i0 = Math.round(atS * sr);
      if (i0 >= N) return;
      const [gL, gR] = panLR(pan);
      const gl = gain * gL;
      const gr = gain * gR;
      const sl = gl * revSend;
      const srG = gr * revSend;
      let len = buf.length;
      if (i0 + len > N) len = N - i0;
      const start = i0 < 0 ? -i0 : 0;
      for (let i = start; i < len; i++) {
        const v = buf[i];
        const j = i0 + i;
        L[j] += v * gl;
        R[j] += v * gr;
        SL[j] += v * sl;
        SR_BUS[j] += v * srG;
      }
    }

    // =========================================================================
    // INSTRUMENT 1: CONCERT FELT GRAND PIANO (Zero-Aliasing Float64 Partials)
    // Unison dual-string shimmer + stiff-string inharmonicity + warm wool felt
    // =========================================================================
    function feltGrand(at, midi, holdS, vel, pan, send) {
      const iStart = Math.max(0, Math.round((at + timeOffset) * sr));
      if (iStart >= N) return;
      const tail = clamp(holdS + 0.95, 0.45, 5.2);
      const len = Math.min(N - iStart, Math.round(tail * sr));
      const f0 = mtof(midi);
      const bright = clamp(0.45 + vel * 0.72, 0.35, 1.15);
      const regScale = Math.pow(clamp(280 / f0, 0.42, 1.85), 0.48);

      // 6 stiff-string piano partials + unison slightly detuned fundamental (warm chorus)
      const B = 0.00028;
      const ratios = [
        1.0,
        1.00048, // second unison string for warm acoustic bloom
        2.0 * Math.sqrt(1 + B * 4),
        3.0 * Math.sqrt(1 + B * 9),
        4.0 * Math.sqrt(1 + B * 16),
        5.0 * Math.sqrt(1 + B * 25),
        6.0 * Math.sqrt(1 + B * 36),
      ];
      const baseAmps = [
        0.72,
        0.38,
        0.24 * bright,
        0.105 * bright * bright,
        0.044 * bright * bright,
        0.017 * bright * bright,
        0.007 * bright * bright,
      ];
      const baseTaus = [2.35, 2.15, 1.42, 0.88, 0.56, 0.34, 0.21];

      const K = ratios.length;
      const s = new Float64Array(K);
      const c = new Float64Array(K);
      const ds = new Float64Array(K);
      const dc = new Float64Array(K);
      const amp = new Float64Array(K);
      const dec = new Float64Array(K);
      const relDec = Math.exp(-1 / (sr * 0.26));

      let activeK = 0;
      for (let k = 0; k < K; k++) {
        const fk = f0 * ratios[k];
        if (fk > sr * 0.40 || baseAmps[k] < 0.0008) continue;
        const w = (TAU * fk) / sr;
        ds[activeK] = Math.sin(w);
        dc[activeK] = Math.cos(w);
        // Subtle phase offset on unison string prevents synthetic clicky doubling
        const ph0 = k === 1 ? 0.85 : 0.0;
        s[activeK] = Math.sin(ph0);
        c[activeK] = Math.cos(ph0);
        amp[activeK] = baseAmps[k];
        dec[activeK] = Math.exp(-1 / (sr * baseTaus[k] * regScale));
        activeK++;
      }

      const [gL, gR] = panLR(pan || 0);
      const gScale = vel * 0.145;
      const gl = gScale * gL;
      const gr = gScale * gR;
      const rev = send === undefined ? 0.36 : send;
      const sl = gl * rev;
      const srG = gr * rev;

      const attN = Math.max(48, Math.round(sr * (0.014 - vel * 0.005)));
      const relAt = Math.round(holdS * sr);

      // Soft wooden felt-hammer body thump (band-limited 340 Hz, zero digital hiss)
      const hammerLP = makeBiquad("lp", 420 + vel * 260, 0.7, sr);
      const hammerLen = Math.min(len, Math.round(0.018 * sr));

      let damp = 1.0;
      for (let i = 0; i < len; i++) {
        let v = 0;
        for (let k = 0; k < activeK; k++) {
          const old = s[k];
          s[k] = old * dc[k] + c[k] * ds[k];
          c[k] = c[k] * dc[k] - old * ds[k];
          v += s[k] * amp[k];
          amp[k] *= dec[k];
        }
        if (i < hammerLen) {
          const hw = Math.sin((Math.PI * i) / hammerLen);
          v += hammerLP(fastNoise()) * hw * hw * 0.16;
        }
        const att = i < attN ? smooth(i / attN) : 1.0;
        if (i >= relAt) damp *= relDec;
        if (damp < 0.0004) break;
        const y = v * att * damp;
        const j = iStart + i;
        L[j] += y * gl;
        R[j] += y * gr;
        SL[j] += y * sl;
        SR_BUS[j] += y * srG;
      }
    }

    // =========================================================================
    // INSTRUMENT 2: WARM ACOUSTIC UPRIGHT CONTRABASS (Zero-Aliasing Float64)
    // =========================================================================
    function uprightBass(at, midi, holdS, vel, pan) {
      const iStart = Math.max(0, Math.round((at + timeOffset) * sr));
      if (iStart >= N) return;
      const len = Math.min(N - iStart, Math.round((holdS + 0.35) * sr));
      const f0 = mtof(midi);
      const w1 = (TAU * f0) / sr;
      const w2 = (TAU * f0 * 2.0008) / sr;
      const w3 = (TAU * f0 * 3.0018) / sr;
      const ds1 = Math.sin(w1), dc1 = Math.cos(w1);
      const ds2 = Math.sin(w2), dc2 = Math.cos(w2);
      const ds3 = Math.sin(w3), dc3 = Math.cos(w3);
      let s1 = 0, c1 = 1, s2 = 0, c2 = 1, s3 = 0, c3 = 1;
      let a1 = 0.85, a2 = 0.28, a3 = 0.085;
      const d1 = Math.exp(-1 / (sr * Math.max(0.55, holdS * 0.85)));
      const d2 = Math.exp(-1 / (sr * 0.38));
      const d3 = Math.exp(-1 / (sr * 0.16));
      const attN = Math.round(0.022 * sr);
      const relAt = Math.round(holdS * sr);
      const relN = Math.max(1, len - relAt);
      const [gL, gR] = panLR(pan || -0.06);
      const gain = vel * 0.165;

      for (let i = 0; i < len; i++) {
        let o = s1; s1 = o * dc1 + c1 * ds1; c1 = c1 * dc1 - o * ds1;
        o = s2; s2 = o * dc2 + c2 * ds2; c2 = c2 * dc2 - o * ds2;
        o = s3; s3 = o * dc3 + c3 * ds3; c3 = c3 * dc3 - o * ds3;
        const env = (i < attN ? smooth(i / attN) : 1) * (i >= relAt ? 1 - smooth((i - relAt) / relN) : 1);
        const y = (s1 * a1 + s2 * a2 + s3 * a3) * env * gain;
        a1 *= d1; a2 *= d2; a3 *= d3;
        const j = iStart + i;
        L[j] += y * gL;
        R[j] += y * gR;
        SL[j] += y * gL * 0.10;
        SR_BUS[j] += y * gR * 0.10;
      }
    }

    // =========================================================================
    // INSTRUMENT 3: LUSH CHAMBER STRING ENSEMBLE (PolyBLEP + Delayed Vibrato + SVF)
    // =========================================================================
    function chamberStrings(t0Raw, t1Raw, midis, vel, brightness, o) {
      const t0 = t0Raw + timeOffset;
      const t1 = t1Raw + timeOffset;
      const att = (o && o.att) || 0.85;
      const rel = (o && o.rel) || 1.15;
      const from = o && o.from !== undefined ? o.from : 1.0;
      const i0 = Math.max(0, Math.round((t0 - 0.05) * sr));
      const i1 = Math.min(N, Math.round((t1 + rel + 0.05) * sr));
      if (i1 <= i0 + 64) return;

      const nv = midis.length * 3;
      const F = new Float64Array(nv);
      const PH = new Float64Array(nv);
      const VP = new Float64Array(nv);
      const VR = new Float64Array(nv);
      const PL = new Float32Array(nv);
      const PR = new Float32Array(nv);

      for (let k = 0; k < nv; k++) {
        const d = k % 3;
        const detuneSemis = d === 0 ? -0.065 : d === 1 ? 0.0 : 0.072;
        F[k] = mtof(midis[(k / 3) | 0] + detuneSemis) / sr;
        PH[k] = rnd();
        VP[k] = rnd() * TAU;
        VR[k] = (TAU * (4.7 + rnd() * 0.85)) / sr;
        const pan = d === 0 ? -0.58 : d === 1 ? 0.0 : 0.58;
        const [gl, gr] = panLR(pan);
        PL[k] = gl;
        PR[k] = gr;
      }

      const fl = makeSvf(sr);
      const fr = makeSvf(sr);
      const silkL = makeBiquad("lp", 2600, 0.7, sr);
      const silkR = makeBiquad("lp", 2600, 0.7, sr);
      const hpL = makeBiquad("hp", 130, 0.7, sr);
      const hpR = makeBiquad("hp", 130, 0.7, sr);
      const normVoice = 1 / Math.sqrt(midis.length);

      let cut = 420, g = 0, vibDepth = 0;
      for (let i = i0; i < i1; i++) {
        if ((i & 15) === 0) {
          const t = i / sr;
          const swell = from + (1 - from) * clamp((t - t0) / Math.max(0.2, t1 - t0), 0, 1);
          const env = sm(t0 - 0.04, t0 + att, t) * (1 - sm(t1 - 0.25, t1 + rel, t)) * swell;
          cut = (320 + 580 * env * brightness) * (1 + 0.07 * Math.sin(t * 0.65));
          g = env * vel * 0.060 * normVoice;
          vibDepth = 0.0022 * sm(t0 + 0.35, t0 + 1.25, t);
        }
        let l = 0, r = 0;
        for (let k = 0; k < nv; k++) {
          VP[k] += VR[k];
          const dt = F[k] * (1 + vibDepth * Math.sin(VP[k]));
          let p = PH[k] + dt;
          if (p >= 1) p -= 1;
          PH[k] = p;
          const s = polySaw(p, dt);
          l += s * PL[k];
          r += s * PR[k];
        }
        l = silkL(hpL(fl(l, cut, 0.68))) * g;
        r = silkR(hpR(fr(r, cut, 0.68))) * g;
        L[i] += l;
        R[i] += r;
        SL[i] += l * 0.44;
        SR_BUS[i] += r * 0.44;
      }
    }

    // =========================================================================
    // INSTRUMENT 4: EXPRESSIVE SOLO CELLO (Legato + Portamento + Wood Formants)
    // Inspired directly by 85_audio.js's bowed resonant lead voice
    // =========================================================================
    function soloCello(rawNotes, o) {
      if (!rawNotes || !rawNotes.length) return;
      const notes = timeOffset ? rawNotes.map((n) => [n[0] + timeOffset, n[1], n[2], n[3]]) : rawNotes;
      const gain = (o && o.gain) || 0.22;
      const pan = o && o.pan !== undefined ? o.pan : -0.18;
      const send = (o && o.send) || 0.46;
      const [gL, gR] = panLR(pan);

      const last = notes[notes.length - 1];
      const i0 = Math.max(0, Math.round((notes[0][0] - 0.04) * sr));
      const i1 = Math.min(N, Math.round((last[0] + last[1] + 0.65) * sr));

      // Warm wooden cello acoustic formants + cascaded 24dB/oct silk roll-off (zero synth buzz!)
      const fAir = makeBiquad("bp", 220, 1.9, sr);
      const fWood = makeBiquad("bp", 470, 2.3, sr);
      const fBridge = makeBiquad("bp", 1080, 2.5, sr);
      const fSilk = makeBiquad("bp", 1950, 2.6, sr);
      const lp1 = makeBiquad("lp", 1850, 0.72, sr);
      const lp2 = makeBiquad("lp", 2650, 0.70, sr);
      const hp = makeBiquad("hp", 115, 0.7, sr);
      const rosinBP = makeBiquad("bp", 1750, 1.6, sr);

      const kg = 0.00032; // expressive portamento glide rate
      const kat = 0.00024; // warm bow bite attack
      const krl = 0.00014; // organic string decay release
      let k = 0;
      let curMidi = notes[0][2] - 0.32;
      let a = 0, ph = 0, vph = rnd() * TAU, tin = 0, drift = 0;

      for (let i = i0; i < i1; i++) {
        const t = i / sr;
        while (k < notes.length - 1 && t >= notes[k + 1][0]) {
          const gap = notes[k + 1][0] - (notes[k][0] + notes[k][1]);
          k++;
          tin = 0;
          if (gap > 0.16) curMidi = notes[k][2] - 0.25;
        }
        const nt = notes[k];
        const gate = t >= nt[0] && t < nt[0] + nt[1];
        tin += 1 / sr;
        curMidi += (nt[2] - curMidi) * kg;
        // Natural bow phrase contour (gently swells into middle of long notes and breathes out)
        const noteFrac = clamp(tin / Math.max(0.25, nt[1]), 0, 1);
        const bowArc = 0.84 + 0.22 * Math.sin(Math.PI * noteFrac);
        a += ((gate ? nt[3] * bowArc : 0) - a) * (gate ? kat : krl);
        drift += (fastNoise() * 0.35 - drift) * 0.00035;

        // Delayed natural expressive vibrato (5.1 Hz)
        const vDep = 0.0062 * sm(0.24, 0.72, tin) * (0.55 + 0.45 * nt[3]);
        vph += (TAU * (5.1 + 0.28 * Math.sin(t * 0.85))) / sr;
        const sv = Math.sin(vph);
        const f = mtof(curMidi) * (1 + vDep * sv + drift * 0.0014);
        const dt = f / sr;
        ph += dt;
        if (ph >= 1) ph -= 1;

        const ros = rosinBP(fastNoise()) * 0.016 * (0.35 + a);
        const src = polySaw(ph, dt) * 0.78 + polySaw((ph * 2) % 1, dt * 2) * 0.12 + ros;

        const body =
          fAir(src) * 0.90 +
          fWood(src) * 0.82 +
          fBridge(src) * 0.28 * (1 + 0.07 * sv) +
          fSilk(src) * 0.08 +
          lp1(src) * 0.42;
        const y = lp2(hp(body)) * a * gain;

        L[i] += y * gL;
        R[i] += y * gR;
        SL[i] += y * gL * send;
        SR_BUS[i] += y * gR * send;
      }
    }

    // =========================================================================
    // INSTRUMENT 5: WARM SPICCATO CELLO / VIOLA OSTINATO (Cached, Prestige Cinema)
    // Replaces cheap electronic arpeggiator with warm wooden short-bowed strings
    // =========================================================================
    function spiccatoString(at, midi, dur, vel, pan) {
      const key = "sp_" + midi + "_" + Math.round(dur * 100);
      const buf = cached(key, () => {
        const f = mtof(midi);
        const dt = f / sr;
        const len = Math.floor((dur + 0.18) * sr);
        const o = new Float32Array(len);
        const fl = makeSvf(sr);
        const lpSilk = makeBiquad("lp", 2200, 0.7, sr);
        const hp = makeBiquad("hp", 115, 0.7, sr);
        let ph = rnd(), ph2 = rnd(), cut = 1120;
        for (let i = 0; i < len; i++) {
          const ti = i / sr;
          if ((i & 15) === 0) cut = 230 + 880 * Math.exp(-ti / 0.068);
          ph += dt; if (ph >= 1) ph -= 1;
          ph2 += dt * 2.002; if (ph2 >= 1) ph2 -= 1;
          const ros = fastNoise() * 0.055 * Math.exp(-ti / 0.010);
          const raw = polySaw(ph, dt) * 0.78 + polySaw(ph2, dt * 2.002) * 0.22 + ros;
          const env = Math.min(1, ti / 0.011) * Math.exp(-ti / Math.max(0.08, dur * 0.65)) * (1 - sm(dur, dur + 0.18, ti));
          o[i] = lpSilk(hp(fl(raw, cut, 0.85))) * env;
        }
        return o;
      });
      mixMonoBuf(buf, at + timeOffset, vel * 0.14, pan || 0, 0.28);
    }

    // =========================================================================
    // INSTRUMENT 6: BRIDGE-COMBED CONCERT HARP (from 85_audio.js, Cached)
    // =========================================================================
    function concertHarp(at, midi, vel, pan, bright) {
      const br = bright === undefined ? 0.42 : bright;
      const key = "hp_" + midi + "_" + Math.round(br * 20);
      const buf = cached(key, () => {
        const f = mtof(midi);
        const wb = 0.44 - 0.18 * br;
        const D = sr / f - wb;
        const dLen = Math.max(4, Math.floor(D - 0.1));
        const fd = D - dLen;
        const C = (1 - fd) / (1 + fd);
        const ring = new Float32Array(dLen);
        let lpv = 0;
        for (let i = 0; i < dLen; i++) {
          lpv += (fastNoise() - lpv) * (0.18 + br * 0.40);
          ring[i] = lpv;
        }
        // Authentic harp pluck-position comb filter (removes nasal harshness)
        const pk = Math.max(2, Math.floor(dLen * 0.22));
        for (let i = dLen - 1; i >= pk; i--) ring[i] -= ring[i - pk] * 0.62;

        const decaySec = clamp(2.1 + 190 / f, 1.2, 3.2);
        const damp = Math.pow(0.001, 1 / (f * decaySec));
        const len = Math.floor(sr * Math.min(2.8, decaySec * 0.85));
        const o = new Float32Array(len);
        const warmLP = makeBiquad("lp", 3800, 0.7, sr);
        let c = 0, z = 0, ax = 0, ay = 0;
        for (let i = 0; i < len; i++) {
          const y = ring[c];
          const w = y * (1 - wb) + z * wb;
          const ap = C * w + ax - C * ay;
          z = y; ax = w; ay = ap;
          ring[c] = ap * damp;
          if (++c === dLen) c = 0;
          const fade = Math.min(1, i / 72) * (i > len - 4000 ? (len - i) / 4000 : 1);
          o[i] = warmLP(y) * fade;
        }
        return o;
      });
      mixMonoBuf(buf, at + timeOffset, vel * 0.20, pan || 0, 0.42);
    }

    // =========================================================================
    // INSTRUMENT 7: IN-TUNE BOWED GLASS HARMONICA (Zero Out-Of-Tune Cents!)
    // =========================================================================
    function bowedGlass(at, dur, midi, vel, pan) {
      const f = mtof(midi);
      const i0 = Math.max(0, Math.round((at + timeOffset) * sr));
      if (i0 >= N) return;
      const len = Math.min(N - i0, Math.floor((dur + 1.5) * sr));
      const nG = Math.floor(dur * sr);
      const fr = makeBiquad("bp", Math.min(2600, f * 2.2), 3.4, sr);
      const pt = [
        [1.0, 1.0],
        [1.0011, 0.72],
        [2.0, 0.08],
      ].map((p) => {
        const w = (TAU * f * p[0]) / sr;
        const a0 = rnd() * TAU;
        return [Math.cos(w), Math.sin(w), Math.cos(a0), Math.sin(a0), p[1]];
      });

      const [gL, gR] = panLR(pan || 0.25);
      const gain = vel * 0.068;
      let a = 0;
      for (let i = 0; i < len; i++) {
        a += ((i < nG ? 1 : 0) - a) * (i < nG ? 0.00016 : 0.00007);
        let y = 0;
        for (let k = 0; k < pt.length; k++) {
          const p = pt[k];
          const nx = p[2] * p[0] - p[3] * p[1];
          p[3] = p[2] * p[1] + p[3] * p[0];
          p[2] = nx;
          y += p[3] * p[4];
        }
        y = (y + fr(fastNoise()) * 0.018) * a * gain;
        const j = i0 + i;
        L[j] += y * gL;
        R[j] += y * gR;
        SL[j] += y * gL * 0.56;
        SR_BUS[j] += y * gR * 0.56;
      }
    }

    // =========================================================================
    // INSTRUMENT 8: SOFT CONCERT TIMPANI & VELVET BRUSH PULSE (Zero Harsh Beeps)
    // =========================================================================
    function softTimpani(at, midi, vel) {
      const key = "tp_" + midi;
      const buf = cached(key, () => {
        const f0 = mtof(midi);
        const len = Math.floor(sr * 1.4);
        const o = new Float32Array(len);
        const lp = makeBiquad("lp", 360, 0.7, sr);
        let ph1 = 0, ph2 = 0, ph3 = 0;
        for (let i = 0; i < len; i++) {
          const ti = i / sr;
          const f = f0 * (1 + 0.12 * Math.exp(-ti * 24));
          ph1 += f / sr;
          ph2 += (f * 1.50) / sr;
          ph3 += (f * 1.98) / sr;
          const skin =
            Math.sin(TAU * ph1) * Math.exp(-ti * 3.1) * 0.85 +
            Math.sin(TAU * ph2) * Math.exp(-ti * 5.8) * 0.28 +
            Math.sin(TAU * ph3) * Math.exp(-ti * 9.5) * 0.10;
          const mallet = lp(fastNoise()) * Math.exp(-ti * 36) * 0.45;
          o[i] = (skin + mallet) * Math.min(1, ti / 0.008) * (1 - sm(1.1, 1.4, ti));
        }
        return o;
      });
      mixMonoBuf(buf, at + timeOffset, vel * 0.26, 0.0, 0.24);
    }

    function velvetBrush(at, dur, vel, pan) {
      const i0 = Math.max(0, Math.round((at + timeOffset) * sr));
      if (i0 >= N) return;
      const len = Math.min(N - i0, Math.round(dur * sr));
      const [gL, gR] = panLR(pan || 0.14);
      let low = 0, dark = 0;
      const gain = vel * 0.022;
      for (let i = 0; i < len; i++) {
        const n = fastNoise();
        low += 0.07 * (n - low);
        dark += 0.30 * (low - dark);
        const x = i / len;
        const env = Math.sin(Math.PI * x) * Math.exp(-x * 2.4);
        const y = (low - dark * 0.48) * env * gain;
        const j = i0 + i;
        L[j] += y * gL;
        R[j] += y * gR;
        SL[j] += y * gL * 0.18;
        SR_BUS[j] += y * gR * 0.18;
      }
    }

    // Helper: Expressive human-rolled Felt Grand Piano Chord
    function rolledChord(at, midis, holdS, vel, spreadS, panBase) {
      const sp = spreadS === undefined ? 0.026 : spreadS;
      const pb = panBase === undefined ? -0.20 : panBase;
      for (let i = 0; i < midis.length; i++) {
        const jitter = (rnd() - 0.5) * 0.006;
        const vNote = vel * (0.94 + i * 0.03) * (0.96 + rnd() * 0.08);
        feltGrand(at + i * sp + jitter, midis[i], holdS, vNote, pb + i * 0.11);
      }
    }

    // =========================================================================
    // FULL 65.0s NEOCLASSICAL CHAMBER COMPOSITION (80 BPM · 1 Beat = 0.75s)
    // =========================================================================
    //   ACT 1 ( 0.0s - 12.0s): Intimate Felt Piano + Solo Cello (Dm9 -> Bbmaj9 -> Fmaj9 -> Asus4)
    //   ACT 2 (12.0s - 24.0s): Bowed Glass & Harp Harmonics -> Urgent Spiccato Cello (10^13 Wall)
    //   ACT 3 (24.0s - 36.0s): 2026 Breakthrough Radiant Lift (Bbmaj9 -> Fmaj9 -> C6/9 -> Dmaj9!)
    //   ACT 4 (36.0s - 48.0s): Lean 4 Precision Chimes -> 42.1s Solo Piano Rigor Reflection!
    //   ACT 5 (48.0s - 60.0s): Grand Horizon Finale (D -> Bm7 -> Gmaj9 -> A6 -> Dadd9)
    //   ACT 6 (60.0s - 65.0s): Official Open-Science Particle Harp & Warm Concert Dadd9 Coda

    const B = 0.75; // 80 BPM quarter beat

    // ---- ACT 0 (0.0s - 4.5s): 2026.12.12 BREAKING-NEWS CHAMBER PRELUDE ----
    const introStyle = (opts && opts.introStyle) || "chamber";
    const FXL = introStyle === "trailer" ? new Float32Array(N) : null;
    const FXR = introStyle === "trailer" ? new Float32Array(N) : null;

    // ---- Trailer sound-design voices (post-normalization FX bus, Variant B intro only) ----
    function fxWrite(i0, len, gen, gain, pan, send) {
      const [gL, gR] = panLR(pan || 0);
      for (let i = 0; i < len; i++) {
        const j = i0 + i;
        if (j < 0) continue;
        if (j >= N) break;
        const v = gen(i) * gain;
        FXL[j] += v * gL;
        FXR[j] += v * gR;
        if (send) {
          SL[j] += v * gL * send;
          SR_BUS[j] += v * gR * send;
        }
      }
    }
    // Deep cinematic impact: pitch-dropping sub + felt mallet transient + low body
    function fxImpact(at, gain, f0) {
      const len = Math.round(1.9 * sr);
      const bodyLp = makeBiquad("lp", 210, 0.8, sr);
      const clickHp = makeBiquad("hp", 900, 0.7, sr);
      const clickLp = makeBiquad("lp", 5200, 0.7, sr);
      let ph = 0;
      fxWrite(Math.round(at * sr), len, (i) => {
        const t = i / sr;
        const f = f0 * (1 + 1.35 * Math.exp(-t * 26));
        ph += f / sr;
        const sub = Math.sin(TAU * ph) * Math.exp(-t * 2.6) * Math.min(1, t / 0.0025);
        const n = fastNoise();
        const body = bodyLp(n) * Math.exp(-t * 11) * 2.2;
        const click = clickLp(clickHp(n)) * Math.exp(-t * 85) * 0.55;
        return (sub * 0.92 + body + click) * (1 - sm(1.55, 1.9, t));
      }, gain, 0, 0.30);
    }
    // Soft heartbeat thud between slams (no high-pitched beeps)
    function fxThud(at, gain) {
      const len = Math.round(0.42 * sr);
      let ph = 0;
      fxWrite(Math.round(at * sr), len, (i) => {
        const t = i / sr;
        ph += (52 * (1 + 0.6 * Math.exp(-t * 40))) / sr;
        return Math.sin(TAU * ph) * Math.exp(-t * 13) * Math.min(1, t / 0.003);
      }, gain, 0, 0.08);
    }
    // Rising filtered-noise whoosh + glissando tone, hard-stopped for a breath of silence before the reveal
    function fxRiser(t0, t1, gain) {
      const len = Math.round((t1 - t0) * sr);
      const svfL = makeSvf(sr);
      const svfR = makeSvf(sr);
      let ph = 0;
      const i0 = Math.round(t0 * sr);
      for (let i = 0; i < len; i++) {
        const j = i0 + i;
        if (j >= N) break;
        const x = i / len;
        const fc = 260 * Math.pow(7200 / 260, x * x);
        const amp = Math.pow(x, 2.2) * (1 - sm(0.985, 1.0, x));
        const nl = svfL(fastNoise(), fc, 1.6);
        const nr = svfR(fastNoise(), fc * 1.04, 1.6);
        ph += (110 * Math.pow(4, x * x)) / sr;
        const tone = Math.sin(TAU * ph) * 0.22;
        const l = (nl * 0.85 + tone) * amp * gain;
        const r = (nr * 0.85 + tone) * amp * gain;
        FXL[j] += l;
        FXR[j] += r;
        SL[j] += l * 0.20;
        SR_BUS[j] += r * 0.20;
      }
    }
    // Warm sub bloom landing exactly on the classroom reveal
    function fxBloom(at, gain) {
      const len = Math.round(2.6 * sr);
      const lp = makeBiquad("lp", 140, 0.7, sr);
      let ph = 0;
      fxWrite(Math.round(at * sr), len, (i) => {
        const t = i / sr;
        ph += 36.7 / sr;
        const env = Math.min(1, t / 0.012) * Math.exp(-t * 1.5);
        return (Math.sin(TAU * ph) * 0.9 + lp(fastNoise()) * 1.4) * env;
      }, gain, 0, 0.35);
    }

    if (introDuration >= 3.0 && introStyle === "trailer") {
      timeOffset = 0.0;
      // 0.00s: Cover-frame low drone + soft sub boom (Dm pedal)
      fxBloom(0.0, 0.34);
      uprightBass(0.02, 38, 0.95, 0.62);
      chamberStrings(0.0, 0.98, [38, 45, 50, 57], 0.50, 0.42, { att: 0.25, rel: 0.30, from: 0.45 });
      fxThud(0.30, 0.34);
      fxThud(0.60, 0.40);

      // 0.90 / 1.55 / 2.20 / 2.85: four kinetic "fact slams" (Dm -> F -> A -> Bb, rising tension)
      const slams = [
        { t: 0.90, root: 38, chord: [50, 57, 62], f0: 44, g: 0.62 },
        { t: 1.55, root: 41, chord: [53, 57, 60], f0: 47, g: 0.64 },
        { t: 2.20, root: 45, chord: [52, 57, 61], f0: 50, g: 0.66 },
        { t: 2.85, root: 46, chord: [53, 58, 62], f0: 53, g: 0.74 },
      ];
      slams.forEach((s, k) => {
        fxImpact(s.t, s.g, s.f0);
        softTimpani(s.t, s.root, 0.86);
        feltGrand(s.t + 0.004, s.root, 0.62, 0.70, -0.10);
        feltGrand(s.t + 0.010, s.root + 12, 0.62, 0.62, 0.10);
        uprightBass(s.t + 0.01, s.root - 12 < 28 ? s.root : s.root - 12, 0.62, 0.66);
        chamberStrings(s.t, s.t + (k === 3 ? 0.75 : 0.66), s.chord, 0.58 + k * 0.03, 0.55 + k * 0.06, { att: 0.04, rel: 0.18, from: 0.62 });
        if (k < 3) fxThud(s.t + 0.325, 0.30);
      });

      // 3.10s -> 4.36s: A-major dominant crescendo + riser, then 0.14s breath of silence
      chamberStrings(3.10, 4.34, [45, 52, 57, 61, 64], 0.66, 0.82, { att: 0.95, rel: 0.05, from: 0.30 });
      uprightBass(3.12, 33, 1.18, 0.58);
      fxRiser(3.05, 4.36, 0.30);
      bowedGlass(3.30, 1.05, 81, 0.40, 0.22);

      // 4.50s: Reveal bloom into the sunlit classroom (Dm add9 Act 1 continues the harmony)
      fxBloom(4.49, 0.42);
      bowedGlass(4.48, 1.80, 86, 0.40, -0.20);
    } else if (introDuration >= 3.0) {
      timeOffset = 0.0;
      // 0.04s: Authoritative concert timpani + deep open Dm concert grand opening on "2026.12.12"
      softTimpani(0.05, 38, 0.82);
      uprightBass(0.06, 38, 2.50, 0.68);
      rolledChord(0.06, [38, 45, 50, 57, 62, 65], 2.55, 0.64, 0.022, -0.24);
      chamberStrings(0.08, 2.65, [50, 57, 62], 0.56, 0.66, { att: 0.55, rel: 0.75, from: 0.50 });

      // 0.62s & 1.05s: Crisp crystalline verification accents matching the two breaking evidence pills
      feltGrand(0.62, 74, 1.25, 0.48, -0.18); // D5
      feltGrand(1.05, 76, 1.35, 0.50,  0.18); // E5
      bowedGlass(0.66, 2.25, 81, 0.46, 0.26); // Pure A5 halo

      // 1.65s -> 3.65s: Rising concert harp + Asus4 warm string swell beneath "1 分钟看懂：什么是黎曼猜想？"
      [62, 65, 69, 72, 74, 76].forEach((m, i) =>
        concertHarp(1.68 + i * 0.22, m, 0.54 + i * 0.04, -0.28 + i * 0.11, 0.48)
      );
      uprightBass(2.60, 33, 1.85, 0.60);
      rolledChord(2.62, [45, 52, 57, 62], 1.85, 0.58, 0.026, -0.20);
      chamberStrings(2.55, introDuration + 0.35, [45, 52, 57, 62], 0.62, 0.78, { att: 0.75, rel: 0.75, from: 0.55 });

      // 3.68s: Luminous curtain-wipe release note flowing directly into sunlit 1859 Act 1
      feltGrand(3.68, 69, 1.40, 0.52, 0.0); // A4 -> resolves into Dm(add9) at 4.5s!
      bowedGlass(3.66, 1.50, 86, 0.44, -0.22); // D6 light-slit shimmer
    }

    // Shift all 60s classroom + 5s Open-Science coda events cleanly by +introDuration
    timeOffset = introDuration;

    // ---- ACT 1 (0.0s - 12.0s relative): Prime Atoms & 1859 Göttingen Manuscript ----
    // Bar 0 (0.0 - 3.0s): Dm(add9) — pure open voicing (zero E4/F4 semitone rub)
    rolledChord(0.18, [50, 57, 62, 65], 2.75, 0.54, 0.032, -0.22);
    feltGrand(0.95, 69, 1.15, 0.44, 0.12); // A4
    feltGrand(1.70, 67, 1.05, 0.38, 0.16); // G4
    feltGrand(2.42, 65, 0.90, 0.36, 0.10); // F4
    chamberStrings(0.4, 3.1, [50, 57, 62], 0.44, 0.50, { att: 1.4, rel: 0.9, from: 0.35 });

    // Bar 1 (3.0 - 6.0s): Bbmaj9 — "1859 年，黎曼在手稿里猜想" enters @ 3.84s
    uprightBass(3.02, 34, 2.55, 0.58);
    rolledChord(3.04, [46, 53, 57, 62], 2.75, 0.56, 0.028, -0.20);
    feltGrand(3.84, 69, 1.25, 0.46, 0.14); // A4 right on "1859"
    feltGrand(4.95, 65, 1.15, 0.40, 0.18); // F4
    chamberStrings(3.0, 6.05, [46, 53, 57, 62], 0.50, 0.56, { att: 0.85, rel: 0.85 });

    // Bar 2 (6.0 - 9.0s): Fmaj9 -> Asus4 — clean split string harmony (zero cross-bar clashes)
    uprightBass(6.02, 41, 1.40, 0.56);
    uprightBass(7.52, 33, 1.45, 0.58);
    rolledChord(6.04, [53, 57, 60, 64], 1.45, 0.54, 0.026, -0.18);
    feltGrand(6.80, 67, 1.10, 0.42, 0.15); // G4
    rolledChord(7.54, [45, 52, 57, 62], 1.55, 0.58, 0.026, -0.18);
    feltGrand(8.30, 69, 1.10, 0.46, 0.16); // A4 leading into Re(s)=1/2
    chamberStrings(6.0, 7.55, [53, 57, 60, 64], 0.54, 0.62, { att: 0.55, rel: 0.55 });
    chamberStrings(7.5, 9.05, [45, 52, 57, 62], 0.58, 0.68, { att: 0.55, rel: 0.65 });

    // Bar 3 (9.0 - 12.0s): Dm(add9) bloom as "全落在实部等于二分之一的中线上" locks in (8.84s-10.95s)
    uprightBass(9.02, 38, 2.65, 0.64);
    rolledChord(9.04, [50, 57, 62, 65, 69, 76], 2.65, 0.62, 0.028, -0.22); // E5 octave above F4 = crystalline maj7!
    feltGrand(9.80, 74, 1.65, 0.52, 0.18); // D5 luminous octave peak!
    chamberStrings(9.0, 12.05, [50, 57, 62, 65], 0.66, 0.78, { att: 0.65, rel: 0.95 });
    bowedGlass(9.10, 2.35, 81, 0.56, 0.30); // Pure in-tune A5 shimmer on Re(s) = 1/2!
    // Delicate harp flourish bridging the 10.95s -> 12.20s voice pause
    [62, 65, 69, 72, 74, 76].forEach((m, i) => concertHarp(11.02 + i * 0.145, m, 0.58 + i * 0.04, -0.25 + i * 0.10, 0.45));

    // Expressive Solo Cello Motif #1 ("1859 Riemann Theme", warm baritone-tenor register)
    soloCello([
      [3.88, 1.45, 57, 0.62], // A3
      [5.35, 0.72, 53, 0.56], // F3
      [6.10, 1.38, 55, 0.60], // G3
      [7.52, 1.42, 57, 0.66], // A3
      [9.02, 2.45, 62, 0.74], // D4 (blooms into inter-beat gap!)
    ], { gain: 0.24, pan: -0.20, send: 0.46 });

    // ---- ACT 2 (12.0s - 24.0s): Zero Harmonics -> 167 Years -> 10^13 Finite Wall ----
    // Bar 4 (12.0 - 15.0s): "这些零点像隐藏的音符，谱写出素数跳跃的节拍" (Dm7 -> C6/9, clean split strings!)
    uprightBass(12.02, 38, 1.42, 0.60);
    uprightBass(13.52, 36, 1.42, 0.60);
    rolledChord(12.04, [50, 57, 62, 65], 1.42, 0.56, 0.022, -0.20);
    rolledChord(13.54, [48, 55, 60, 64], 1.42, 0.56, 0.022, -0.18);
    chamberStrings(12.0, 13.55, [50, 57, 62, 65], 0.56, 0.70, { att: 0.50, rel: 0.55 });
    chamberStrings(13.5, 15.05, [48, 55, 60, 64], 0.58, 0.72, { att: 0.50, rel: 0.65 });
    // Pure in-tune harmonic notes ("隐藏的音符")
    bowedGlass(12.24, 1.8, 86, 0.52, -0.28); // D6
    bowedGlass(13.38, 1.8, 88, 0.54, 0.28);  // E6
    bowedGlass(14.52, 1.6, 81, 0.50, 0.0);   // A5
    [74, 72, 69, 65, 69, 72, 74, 76].forEach((m, i) => concertHarp(12.32 + i * 0.34, m, 0.52, (i & 1 ? 0.28 : -0.28), 0.48));

    // Bar 5 (15.0 - 18.0s): "167 年来，它稳居千禧难题之首" (Bbmaj7 — pure Bb2/F3/A3/D4, zero A3/Bb3 clash!)
    uprightBass(15.02, 34, 1.42, 0.64);
    uprightBass(16.52, 34, 1.42, 0.62);
    rolledChord(15.04, [46, 53, 57, 62], 1.85, 0.58, 0.024, -0.22);
    rolledChord(16.88, [53, 57, 62, 65], 1.15, 0.50, 0.020, -0.10);
    chamberStrings(15.0, 18.05, [46, 53, 57, 62], 0.64, 0.78, { att: 0.55, rel: 0.80 });

    // Bar 6 (18.0 - 21.0s): Gm9 — warm spiccato cello enters gently ("算了上万亿个零点")
    uprightBass(18.02, 31, 1.42, 0.66);
    uprightBass(19.52, 31, 1.42, 0.68);
    rolledChord(18.04, [43, 50, 55, 58, 62], 2.40, 0.60, 0.024, -0.20);
    chamberStrings(18.0, 21.05, [43, 50, 55, 58, 62], 0.68, 0.86, { att: 0.55, rel: 0.75 });
    const spicAct2A = [55, 58, 62, 58, 55, 62, 65, 62]; // Gm7 warm undulating 8ths
    for (let s = 0; s < 8; s++) {
      spiccatoString(18.0 + s * (B * 0.5), spicAct2A[s], 0.30, 0.44 + (s / 8) * 0.24 + (s % 2 === 0 ? 0.08 : 0), s & 1 ? 0.28 : -0.28);
      if (s % 2 === 1) velvetBrush(18.0 + s * (B * 0.5), 0.24, 0.48, 0.16);
    }

    // Bar 7 (21.0 - 24.0s): Asus4 -> A — clean harmonic resolution (zero C#4/D4 rub!)
    uprightBass(21.02, 33, 1.45, 0.70);
    uprightBass(22.52, 33, 1.45, 0.72);
    rolledChord(21.04, [45, 52, 57, 62], 1.45, 0.62, 0.022, -0.20);
    rolledChord(22.54, [45, 52, 57, 61, 64], 1.42, 0.66, 0.022, -0.18);
    chamberStrings(21.0, 22.55, [45, 52, 57, 62], 0.72, 0.94, { att: 0.45, rel: 0.45 });
    chamberStrings(22.5, 24.05, [45, 52, 57, 61, 64], 0.78, 1.08, { att: 0.40, rel: 0.55 });
    const spicAct2B = [57, 62, 64, 62, 57, 61, 64, 69];
    for (let s = 0; s < 8; s++) {
      spiccatoString(21.0 + s * (B * 0.5), spicAct2B[s], 0.30, 0.54 + (s / 8) * 0.28, s & 1 ? 0.30 : -0.30);
      if (s % 2 === 1) velvetBrush(21.0 + s * (B * 0.5), 0.22, 0.56, 0.16);
    }
    // Sweeping harp glissando lifting into Act 3 ("转折就在 2026 年" @ 24.20s)
    [57, 61, 64, 69, 73, 76].forEach((m, i) => concertHarp(23.52 + i * 0.105, m, 0.55 + i * 0.06, -0.32 + i * 0.13, 0.54));

    // Solo Cello Motif #2 (Yearning arc across 167 years & infinity wall)
    soloCello([
      [16.12, 1.75, 57, 0.66], // A3 (over Bbmaj7)
      [18.02, 1.42, 55, 0.68], // G3
      [19.50, 1.45, 58, 0.72], // Bb3
      [21.02, 1.45, 62, 0.76], // D4 (over Asus4)
      [22.52, 1.48, 61, 0.80], // C#4 (over A -> resolves upward to D4!)
    ], { gain: 0.25, pan: -0.18, send: 0.46 });

    // ---- ACT 3 (24.0s - 36.0s): 2026 Breakthrough (>7/8 -> Dec. 12 Extended RH!) ----
    // Bar 8 (24.0 - 27.0s): Radiant Bbmaj7 lift right on "转折就在 2026 年" (A4 an octave above Bb3!)
    softTimpani(24.14, 38, 0.78); // Warm resonant D2 timpani bloom!
    uprightBass(24.14, 34, 1.42, 0.72);
    uprightBass(25.64, 34, 1.38, 0.68);
    rolledChord(24.16, [46, 53, 58, 62, 69], 2.55, 0.66, 0.022, -0.22);
    chamberStrings(24.0, 27.05, [46, 53, 58, 62, 69], 0.78, 1.02, { att: 0.45, rel: 0.80 });
    const spicAct3A = [58, 62, 65, 62, 58, 65, 69, 65];
    for (let s = 0; s < 8; s++) {
      spiccatoString(24.15 + s * (B * 0.5), spicAct3A[s], 0.30, 0.56 + (s % 4 === 0 ? 0.14 : 0), s & 1 ? 0.32 : -0.32);
      if (s % 2 === 1) velvetBrush(24.15 + s * (B * 0.5), 0.24, 0.54, 0.18);
    }

    // Bar 9 (27.0 - 30.0s): Fadd9 — "OpenAI 九月底先攻克..." (clean Fadd9 without E4/F4 rub!)
    uprightBass(27.02, 41, 1.42, 0.72);
    uprightBass(28.52, 41, 1.42, 0.70);
    rolledChord(27.04, [48, 53, 57, 60, 67], 2.55, 0.66, 0.022, -0.20);
    chamberStrings(27.0, 30.05, [48, 53, 57, 60, 67], 0.80, 1.08, { att: 0.45, rel: 0.80 });
    const spicAct3B = [60, 65, 69, 65, 60, 65, 67, 69];
    for (let s = 0; s < 8; s++) {
      spiccatoString(27.0 + s * (B * 0.5), spicAct3B[s], 0.30, 0.58 + (s % 4 === 0 ? 0.14 : 0), s & 1 ? 0.32 : -0.32);
      if (s % 2 === 1) velvetBrush(27.0 + s * (B * 0.5), 0.24, 0.56, 0.18);
    }

    // Bar 10 (30.0 - 33.0s): Cadd9 -> A/C# — clean split strings (zero C4/C#4 semitone clash!)
    softTimpani(30.02, 36, 0.62);
    uprightBass(30.02, 36, 1.45, 0.74);
    uprightBass(31.52, 37, 1.45, 0.74); // Rising bass C#2 -> D2!
    rolledChord(30.04, [48, 55, 60, 62, 64], 1.45, 0.66, 0.020, -0.20);
    rolledChord(31.54, [49, 57, 61, 64, 69], 1.45, 0.68, 0.020, -0.18);
    chamberStrings(30.0, 31.55, [48, 55, 60, 64, 67], 0.82, 1.12, { att: 0.40, rel: 0.45 });
    chamberStrings(31.5, 33.05, [49, 57, 61, 64, 69], 0.85, 1.18, { att: 0.40, rel: 0.55 });
    const spicAct3C = [60, 64, 67, 64, 61, 64, 69, 73];
    for (let s = 0; s < 8; s++) {
      spiccatoString(30.0 + s * (B * 0.5), spicAct3C[s], 0.30, 0.60 + (s / 8) * 0.16, s & 1 ? 0.34 : -0.34);
      if (s % 2 === 1) velvetBrush(30.0 + s * (B * 0.5), 0.24, 0.58, 0.18);
    }

    // Bar 11 (33.0 - 36.0s): Dmaj9 PICARDY TRIUMPH! ("更强的扩展黎曼猜想证明")
    softTimpani(33.02, 38, 0.78);
    uprightBass(33.02, 38, 2.70, 0.76);
    rolledChord(33.04, [50, 57, 62, 66, 69, 76], 2.85, 0.72, 0.024, -0.24);
    chamberStrings(33.0, 36.05, [50, 57, 62, 66, 74], 0.88, 1.24, { att: 0.45, rel: 0.85 });
    bowedGlass(33.10, 2.6, 86, 0.60, 0.26); // Radiant D6 glass halo!
    const spicAct3D = [62, 66, 69, 66, 62, 69, 74, 69];
    for (let s = 0; s < 8; s++) {
      spiccatoString(33.0 + s * (B * 0.5), spicAct3D[s], 0.32, 0.64 * (1 - s * 0.04), s & 1 ? 0.30 : -0.30);
    }

    // Solo Cello Motif #3 (Radiant rising breakthrough melody in Bb -> F -> C -> D Major!)
    soloCello([
      [24.22, 1.42, 62, 0.76], // D4
      [25.68, 1.28, 65, 0.74], // F4
      [27.02, 1.44, 65, 0.76], // F4 (over Fadd9)
      [28.52, 1.44, 67, 0.78], // G4 (9th over Fadd9)
      [30.02, 1.44, 67, 0.82], // G4 (over C)
      [31.52, 1.44, 69, 0.86], // A4 (over A/C#)
      [33.02, 2.75, 66, 0.88], // F#4 — luminous major-third arrival!
    ], { gain: 0.25, pan: -0.16, send: 0.48 });

    // ---- ACT 4 (36.0s - 48.0s): 200k Lines Lean 4 + MIT -> 42.1s Solo Piano Rigor Breath! ----
    // Bar 12 (36.0 - 39.0s): Bm7 -> Gmaj7 (clean split chamber strings!)
    uprightBass(36.02, 35, 1.42, 0.60);
    uprightBass(37.52, 31, 1.42, 0.60);
    rolledChord(36.04, [47, 54, 57, 62, 66], 1.45, 0.56, 0.022, -0.20);
    rolledChord(37.54, [43, 50, 54, 59, 62], 1.45, 0.56, 0.022, -0.18);
    chamberStrings(36.0, 37.55, [47, 54, 57, 62], 0.55, 0.72, { att: 0.48, rel: 0.50 });
    chamberStrings(37.5, 39.05, [43, 50, 54, 59], 0.56, 0.74, { att: 0.48, rel: 0.55 });
    [66, 69, 74, 71, 67, 71, 74, 78].forEach((m, i) => concertHarp(36.12 + i * 0.36, m, 0.48, (i & 1 ? 0.26 : -0.26), 0.48));

    // Bar 13 (39.0 - 42.0s): Em9 -> A6/9 (MIT multi-kernel verification chimes @ 40.28, 40.78, 41.28s)
    uprightBass(39.02, 40, 1.42, 0.58);
    uprightBass(40.52, 33, 1.38, 0.56);
    rolledChord(39.04, [52, 55, 59, 62, 66], 1.45, 0.56, 0.022, -0.20);
    rolledChord(40.54, [45, 52, 57, 61, 64], 1.42, 0.54, 0.022, -0.16);
    chamberStrings(39.0, 40.55, [52, 55, 59, 66], 0.54, 0.72, { att: 0.45, rel: 0.48 });
    chamberStrings(40.5, 41.95, [45, 52, 57, 61], 0.52, 0.70, { att: 0.40, rel: 0.55 });
    // Three delicate high piano + harp harmonics synced to the 3 MIT kernel badges!
    feltGrand(40.28, 76, 1.15, 0.56, -0.22); concertHarp(40.28, 76, 0.52, -0.26, 0.55); // E5
    feltGrand(40.78, 78, 1.15, 0.58,  0.00); concertHarp(40.78, 78, 0.54,  0.00, 0.55); // F#5
    feltGrand(41.28, 81, 1.35, 0.62,  0.22); concertHarp(41.28, 81, 0.58,  0.26, 0.55); // A5

    // Bar 14-15 (42.06s - 48.0s): INTENTIONAL RIGOR BREATH ("当然，学界仍需审定代码与纸面定理是否完全等价")
    // Everything strips back to intimate solo Felt Concert Grand + quiet glass halo -> rebuilds @ 45.5s!
    rolledChord(42.16, [46, 53, 57, 62, 64], 3.10, 0.58, 0.042, -0.24); // Warm reflective Bbmaj7#11
    feltGrand(43.85, 69, 1.85, 0.44, 0.16);
    feltGrand(44.82, 67, 1.65, 0.42, 0.10);
    bowedGlass(42.30, 3.2, 81, 0.36, 0.20); // Quiet distant A5 reflection

    // 45.5s -> 48.0s: Thoughtful Asus4 -> A bridge swelling gracefully into the Grand Finale!
    uprightBass(45.50, 33, 2.35, 0.60);
    rolledChord(45.52, [45, 52, 57, 62], 1.25, 0.56, 0.032, -0.20);
    rolledChord(46.78, [45, 52, 57, 61, 64], 1.35, 0.62, 0.026, -0.18);
    chamberStrings(45.55, 46.80, [45, 52, 57, 62], 0.60, 0.82, { att: 0.85, rel: 0.45, from: 0.35 });
    chamberStrings(46.75, 48.10, [45, 52, 57, 61, 64], 0.74, 1.02, { att: 0.45, rel: 0.55, from: 0.65 });
    [61, 64, 69, 73, 76, 81].forEach((m, i) => concertHarp(47.22 + i * 0.135, m, 0.52 + i * 0.05, -0.28 + i * 0.11, 0.50));

    // ---- ACT 5 (48.0s - 60.0s): Grand Horizon — Foundations Settled & New Era ----
    const act5Chords = [
      { t: 48.0, bass: 38, piano: [50, 57, 62, 66, 69], str: [50, 57, 62, 66, 74], spic: [62, 66, 69, 66, 62, 69, 74, 69], timp: 38 }, // Dmaj9
      { t: 51.0, bass: 35, piano: [47, 54, 59, 62, 66], str: [47, 54, 59, 66, 71], spic: [59, 62, 66, 62, 59, 66, 71, 66], timp: 35 }, // Bm7
      { t: 54.0, bass: 31, piano: [43, 50, 55, 59, 62], str: [43, 50, 55, 59, 62], spic: [55, 59, 62, 59, 55, 62, 67, 62], timp: 31 }, // Pure Gadd9 (zero F#4/G4 rub!)
      { t: 57.0, bass: 33, piano: [45, 52, 57, 61, 64], str: [45, 52, 57, 64, 69], spic: [61, 64, 69, 64, 61, 64, 69, 73], timp: 33 }, // A6/9 -> resolves to D @ 60s!
    ];

    for (let idx = 0; idx < act5Chords.length; idx++) {
      const ch = act5Chords[idx];
      const swellBoost = 1 + idx * 0.06;
      softTimpani(ch.t + 0.02, ch.timp, 0.74 * swellBoost);
      uprightBass(ch.t + 0.02, ch.bass, 1.45, 0.72 * swellBoost);
      uprightBass(ch.t + 1.52, ch.bass, 1.45, 0.68 * swellBoost);
      rolledChord(ch.t + 0.03, ch.piano, 2.75, 0.66 * swellBoost, 0.022, -0.22);
      chamberStrings(ch.t, ch.t + 3.15, ch.str, 0.82 * swellBoost, 1.15 + idx * 0.08, { att: 0.45, rel: 0.95 });
      for (let s = 0; s < 8; s++) {
        spiccatoString(ch.t + s * (B * 0.5), ch.spic[s], 0.30, (0.56 + (s % 4 === 0 ? 0.14 : 0)) * swellBoost, s & 1 ? 0.34 : -0.34);
        if (s % 2 === 1) velvetBrush(ch.t + s * (B * 0.5), 0.24, 0.52, 0.18);
      }
      // Subtle high piano octave echo on beat 3
      feltGrand(ch.t + 1.54, ch.piano[ch.piano.length - 1] + 12, 1.35, 0.48 * swellBoost, 0.22);
    }

    // Soaring Solo Cello Finale Theme (48.2s - 59.8s)
    soloCello([
      [48.20, 1.45, 62, 0.78], // D4
      [49.68, 1.30, 66, 0.80], // F#4
      [51.02, 1.45, 69, 0.84], // A4
      [52.52, 1.45, 66, 0.80], // F#4
      [54.02, 1.45, 67, 0.84], // G4
      [55.52, 1.45, 66, 0.82], // F#4
      [57.02, 1.45, 64, 0.84], // E4
      [58.52, 1.42, 69, 0.88], // A4 (resolving upward into 60.0s Dadd9!)
    ], { gain: 0.26, pan: -0.14, send: 0.50 });

    // ---- ACT 6 (60.0s - 65.0s): Official Open-Science Brand Coda & Sting ----
    // 60.02s - 61.55s: Soft luminous Dadd9 string halo + ascending concert harp cascade (1,512 ink particles converging!)
    chamberStrings(60.0, 63.6, [50, 57, 62, 66, 69], 0.72, 0.96, { att: 0.55, rel: 1.25 });
    const codaHarp = [62, 66, 69, 74, 76, 78, 81, 86];
    for (let i = 0; i < codaHarp.length; i++) {
      concertHarp(60.16 + i * 0.175, codaHarp[i], 0.54 + i * 0.04, -0.32 + (i / 7) * 0.64, 0.52);
    }

    // 61.58s: Official Open-Science Lockup Convergence — Warm authoritative Concert Grand Dadd9 + Timpani + Glass Halo
    softTimpani(61.58, 38, 0.82);
    uprightBass(61.58, 38, 2.75, 0.74);
    rolledChord(61.58, [50, 57, 62, 66, 69, 76], 2.85, 0.74, 0.026, -0.24);
    bowedGlass(61.62, 2.45, 86, 0.58, 0.24); // Pure D6 glass harmonic glow
    bowedGlass(61.66, 2.40, 81, 0.50, -0.24); // Pure A5 glass harmonic glow

    // 62.35s - 63.55s: Refined 3-note felt-piano brand signature ("Made with Open-Science" / "Science, Open to All")
    feltGrand(62.38, 78, 1.90, 0.64, -0.16); // F#5
    feltGrand(62.82, 76, 1.70, 0.60,  0.14); // E5
    feltGrand(63.28, 74, 1.55, 0.66,  0.00); // D5 (resolves home on tonic and rings smoothly into hall tail!)

    memo.clear();

    // =========================================================================
    // 8-CHANNEL HOUSEHOLDER FDN CONCERT HALL REVERB (Direct from 85_audio.js)
    // Prime delays + 28ms pre-delay + warm air absorption + 160Hz mud filter
    // =========================================================================
    const D = [1499, 1889, 2311, 2749, 3203, 3671, 4127, 4603];
    const nFdn = 8;
    const fdnBufs = D.map((d) => new Float32Array(d));
    const fdnIdx = new Int32Array(nFdn);
    const fdnLP = new Float32Array(nFdn);
    const fdnV = new Float32Array(nFdn);
    const preDelay = Math.floor(0.028 * sr);
    const rt60 = 2.45; // warm scoring-stage chamber hall
    const fdnG = D.map((d) => Math.pow(10, (-3 * d) / (sr * rt60)));
    const revHpL = makeBiquad("hp", 160, 0.7, sr);
    const revHpR = makeBiquad("hp", 160, 0.7, sr);
    const revLpL = makeBiquad("lp", 6200, 0.7, sr);
    const revLpR = makeBiquad("lp", 6200, 0.7, sr);

    for (let i = 0; i < N; i++) {
      const inL = i >= preDelay ? SL[i - preDelay] * 0.25 : 0;
      const inR = i >= preDelay ? SR_BUS[i - preDelay] * 0.25 : 0;
      let sum = 0;
      for (let k = 0; k < nFdn; k++) {
        const y = fdnBufs[k][fdnIdx[k]];
        // Warm acoustic air damping inside hall reflections
        fdnLP[k] += (y - fdnLP[k]) * 0.42;
        fdnV[k] = fdnLP[k];
        sum += fdnV[k];
      }
      sum *= 2 / nFdn;
      let rl = 0, rr = 0;
      for (let k = 0; k < nFdn; k++) {
        fdnBufs[k][fdnIdx[k]] = (fdnV[k] - sum) * fdnG[k] + (k & 1 ? inR : inL);
        if (++fdnIdx[k] >= D[k]) fdnIdx[k] = 0;
        if (k & 1) rr += fdnV[k];
        else rl += fdnV[k];
      }
      L[i] += revLpL(revHpL(rl)) * 0.56;
      R[i] += revLpR(revHpR(rr)) * 0.56;
    }

    // =========================================================================
    // MASTERING EQ, VOCAL-CLARITY POCKET, SIDECHAIN DUCKING & LOOKAHEAD LIMITER
    // =========================================================================
    // 1. Studio Tone Sculpting: 32 Hz subsonic cut + warm 160 Hz body + -2.4 dB vocal pocket @ 1.85 kHz + 13.5 kHz silk LPF
    const hpSubL = makeBiquad("hp", 32, 0.7, sr);
    const hpSubR = makeBiquad("hp", 32, 0.7, sr);
    const lowWarmL = makeBiquad("ls", 165, 1.3, sr);
    const lowWarmR = makeBiquad("ls", 165, 1.3, sr);
    const voxDipL = makeBiquad("peq", 1850, -2.4, sr, 0.95);
    const voxDipR = makeBiquad("peq", 1850, -2.4, sr, 0.95);
    const lpSilkL = makeBiquad("lp", 13500, 0.7, sr);
    const lpSilkR = makeBiquad("lp", 13500, 0.7, sr);

    let preSumSq = 0;
    for (let i = 0; i < N; i++) {
      const l = lpSilkL(voxDipL(lowWarmL(hpSubL(L[i]))));
      const r = lpSilkR(voxDipR(lowWarmR(hpSubR(R[i]))));
      L[i] = l;
      R[i] = r;
      preSumSq += l * l + r * r;
    }
    const preRms = Math.sqrt(preSumSq / (2 * N) + 1e-12);
    // Calibrate average RMS cleanly so music breathes naturally beneath -16.6 LUFS JS voiceover
    const targetRms = 0.132;
    const normGain = clamp(targetRms / preRms, 0.4, 3.2);

    // 2. Smooth Narrative Sidechain Ducking (-4.0 dB during speech beats, swelling 0 dB in gaps & 60-65s coda)
    const beats = (opts && opts.beats) || [
      { start_s: 0.40, end_s: 10.95 },
      { start_s: 12.20, end_s: 23.52 },
      { start_s: 24.20, end_s: 35.51 },
      { start_s: 36.20, end_s: 46.18 },
      { start_s: 48.20, end_s: 59.60 },
    ];
    const ctrlRate = 200;
    const ctrlN = Math.ceil(duration * ctrlRate) + 2;
    const duckRaw = new Float32Array(ctrlN);
    for (let k = 0; k < ctrlN; k++) {
      const t = k / ctrlRate;
      let speaking = false;
      for (let b = 0; b < beats.length; b++) {
        if (t >= beats[b].start_s - 0.14 && t <= beats[b].end_s + 0.10) {
          speaking = true;
          break;
        }
      }
      // Subtle dynamic lift on intro, gaps, and coda without jarring jumps
      duckRaw[k] = speaking ? 0.66 : t >= introDuration + 59.8 ? 1.06 : t < introDuration - 0.1 ? 0.94 : 0.96;
    }
    const sWin = Math.round(0.22 * ctrlRate);
    const duckEnv = new Float32Array(ctrlN);
    for (let k = 0; k < ctrlN; k++) {
      let acc = 0, cnt = 0;
      for (let j = -sWin; j <= sWin; j++) {
        acc += duckRaw[clamp(k + j, 0, ctrlN - 1)];
        cnt++;
      }
      duckEnv[k] = acc / cnt;
    }

    const fadeInN = Math.round(0.22 * sr);
    const fadeOutStart = Math.round((duration - 1.15) * sr);
    const fadeOutLen = Math.max(1, N - fadeOutStart);

    // Reuse SL as peak-detector scratch buffer for 4ms look-ahead limiter
    for (let i = 0; i < N; i++) {
      const cf = (i / sr) * ctrlRate;
      const c0 = Math.min(ctrlN - 2, cf | 0);
      let env = duckEnv[c0] + (duckEnv[c0 + 1] - duckEnv[c0]) * (cf - c0);
      if (i < fadeInN) env *= smooth(i / fadeInN);
      else if (i >= fadeOutStart) env *= 1 - smooth((i - fadeOutStart) / fadeOutLen);

      let l = L[i] * normGain * env;
      let r = R[i] * normGain * env;
      if (FXL) {
        // Variant B trailer FX bus: independent of narrative ducking & whole-score RMS normalization
        l += FXL[i];
        r += FXR[i];
      }
      // Gentle analog knee only above 0.65
      const al = Math.abs(l), ar = Math.abs(r);
      if (al > 0.65) l = Math.sign(l) * (0.65 + 0.30 * Math.tanh((al - 0.65) / 0.30));
      if (ar > 0.65) r = Math.sign(r) * (0.65 + 0.30 * Math.tanh((ar - 0.65) / 0.30));
      L[i] = l;
      R[i] = r;
      SL[i] = Math.max(Math.abs(l), Math.abs(r));
    }

    // 3. True 4ms Look-Ahead Box-Smoothed Broadcast Limiter (zero distortion, ceiling -1.4 dBFS)
    const look = Math.floor(0.004 * sr);
    const limTh = 0.84;
    const box = new Float32Array(look);
    box.fill(1);
    let mGain = 1, bSum = look, bIdx = 0;
    let peak = 0, sumSq = 0;

    for (let i = 0; i < N; i++) {
      const pk = SL[i + look < N ? i + look : N - 1];
      const want = pk > limTh ? limTh / pk : 1;
      mGain = want < mGain ? want : mGain + (1 - mGain) * 0.00022;
      bSum += mGain - box[bIdx];
      box[bIdx] = mGain;
      if (++bIdx >= look) bIdx = 0;
      let g = bSum / look;
      const pNow = SL[i] * g;
      if (pNow > 0.86) g *= 0.86 / pNow;

      const sL = L[i] * g;
      const sR = R[i] * g;
      L[i] = sL;
      R[i] = sR;
      const aL = Math.abs(sL), aR = Math.abs(sR);
      if (aL > peak) peak = aL;
      if (aR > peak) peak = aR;
      sumSq += (sL * sL + sR * sR) * 0.5;
    }

    // 4. 20 fps Smooth RMS Envelope for Subtle HUD Pulse Reactivity
    const analysisFps = 20;
    const frames = Math.ceil(duration * analysisFps);
    const block = Math.floor(sr / analysisFps);
    const rmsCurve = new Float32Array(frames);
    let maxRms = 0.001;
    for (let f = 0; f < frames; f++) {
      const st = f * block;
      const en = Math.min(N, st + block);
      let acc = 0;
      for (let i = st; i < en; i++) {
        const m = (L[i] + R[i]) * 0.5;
        acc += m * m;
      }
      const r = Math.sqrt(acc / Math.max(1, en - st));
      rmsCurve[f] = r;
      if (r > maxRms) maxRms = r;
    }
    for (let f = 0; f < frames; f++) rmsCurve[f] = clamp(rmsCurve[f] / maxRms, 0, 1);

    const rmsGlobal = Math.sqrt(sumSq / N);
    const approxLufs = 20 * Math.log10(Math.max(1e-6, rmsGlobal)) - 0.691;
    const synthMs = Math.round(performance.now() - t0Perf);

    return {
      sampleRate: sr,
      duration: duration,
      length: N,
      left: L,
      right: R,
      rms20fps: rmsCurve,
      stats: {
        engine: introStyle === "trailer" ? "chamber-neoclassical-v2+trailer-intro" : "chamber-neoclassical-v2",
        synthMs: synthMs,
        peakLinear: Number(peak.toFixed(4)),
        peakDbfs: Number((20 * Math.log10(Math.max(1e-6, peak))).toFixed(2)),
        approxLufs: Number(approxLufs.toFixed(2)),
      },
    };
  }

  function encodeStereoWavBlob(left, right, sampleRate) {
    const numSamples = left.length;
    const dataBytes = numSamples * 4;
    const buf = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buf);

    function writeAscii(off, str) {
      for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
    }

    writeAscii(0, "RIFF");
    view.setUint32(4, 36 + dataBytes, true);
    writeAscii(8, "WAVE");
    writeAscii(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 2, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 4, true);
    view.setUint16(32, 4, true);
    view.setUint16(34, 16, true);
    writeAscii(36, "data");
    view.setUint32(40, dataBytes, true);

    const pcm = new Int16Array(buf, 44, numSamples * 2);
    for (let i = 0, j = 0; i < numSamples; i++, j += 2) {
      let l = left[i] * 32767;
      let r = right[i] * 32767;
      pcm[j] = l > 32767 ? 32767 : l < -32768 ? -32768 : l | 0;
      pcm[j + 1] = r > 32767 ? 32767 : r < -32768 ? -32768 : r | 0;
    }
    return new Blob([buf], { type: "audio/wav" });
  }

  window.__RIEMANN_SCORE_ENGINE = {
    synthesizePopularScienceScore: synthesizePopularScienceScore,
    encodeStereoWavBlob: encodeStereoWavBlob,
  };
})();
