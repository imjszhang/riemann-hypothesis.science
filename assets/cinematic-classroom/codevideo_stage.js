/* ============================================================================
 * Riemann Classroom Code-Video Stage Engine (Style A — Translucent Cinema HUD)
 *
 * Pure-code deterministic renderer driving:
 *   1. Muted 4K single-take classroom B-roll (`0.0s - 60.0s`)
 *   2. 5-act translucent scientific HUD overlays positioned strictly in
 *      verified negative space, synced to 275 Whisper word-level timestamps
 *   3. Word-illuminated bilingual cinema subtitles (`0.4s - 59.6s`)
 *   4. Official #F7F7F5 Open-Science 3D particle convergence end-card
 *      (`60.0s - 65.0s`), holding at 100% vector clarity at `65.0s`
 *   5. Sample-accurate master audio mixer (Dry JS Voice + Procedural 48kHz Score)
 *      with live Solo/Mix switching, BGM gain control, WAV export & `__frameAt(t)`
 * ========================================================================== */
(function () {
  "use strict";

  const DATA = window.__CODEVIDEO_DATA;
  if (!DATA) {
    console.error("Missing window.__CODEVIDEO_DATA");
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const IS_RENDER_MODE = params.has("render") && params.get("render") !== "0";
  const IS_OVERLAY_ONLY = IS_RENDER_MODE && params.get("overlay") === "1";
  if (IS_RENDER_MODE) {
    document.body.classList.add("render");
  }
  if (IS_OVERLAY_ONLY) {
    document.documentElement.classList.add("overlay-only");
    document.body.classList.add("overlay-only");
  }

  // ---------------------------------------------------------------------------
  // Math & Easing Helpers
  // ---------------------------------------------------------------------------
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function easeOutCubic(t) {
    const u = clamp(t, 0, 1);
    return 1 - Math.pow(1 - u, 3);
  }
  function easeInOutCubic(t) {
    const u = clamp(t, 0, 1);
    return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  }
  function easeOutBack(t, s) {
    const k = s === undefined ? 1.25 : s;
    const u = clamp(t, 0, 1) - 1;
    return 1 + u * u * ((k + 1) * u + k);
  }
  function seg(t, t0, t1, easeFn) {
    if (t1 <= t0) return t >= t1 ? 1 : 0;
    const raw = clamp((t - t0) / (t1 - t0), 0, 1);
    return easeFn ? easeFn(raw) : raw;
  }
  function windowAlpha(t, tIn0, tIn1, tOut0, tOut1) {
    if (t < tIn0 || t > tOut1) return 0;
    const aIn = seg(t, tIn0, tIn1, easeOutCubic);
    const aOut = 1 - seg(t, tOut0, tOut1, easeInOutCubic);
    return clamp(aIn * aOut, 0, 1);
  }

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

  // ---------------------------------------------------------------------------
  // DOM References & High-DPI Backing Canvases (3840x2160 crisp 2x logical 1080p)
  // ---------------------------------------------------------------------------
  const video = document.getElementById("broll-video");
  const hudCanvas = document.getElementById("hud-canvas");
  const hudCtx = hudCanvas.getContext("2d");
  const ecLayer = document.getElementById("endcard-layer");
  const ecPaper = document.getElementById("endcard-paper");
  const ecCanvas = document.getElementById("endcard-canvas");
  const ecCtx = ecCanvas.getContext("2d");

  const ecEyebrow = document.getElementById("ec-eyebrow");
  const ecLockup = document.getElementById("ec-lockup");
  const ecPositioning = document.getElementById("ec-positioning");
  const ecLeadin = document.getElementById("ec-leadin");
  const ecMade = document.getElementById("ec-made");
  const ecPill = document.getElementById("ec-pill");
  const ecUrlText = document.getElementById("ec-url-text");
  const ecStarsText = document.getElementById("ec-stars-text");
  const ecFooterRow = document.getElementById("ec-footer-row");
  const ecMotto = document.getElementById("ec-motto");
  const ecAipoch = document.getElementById("ec-aipoch");

  const subLayer = document.getElementById("subtitle-layer");
  const subBox = document.getElementById("sub-box");
  const subCn = document.getElementById("sub-cn");
  const subEn = document.getElementById("sub-en");

  const playOverlay = document.getElementById("play-overlay");
  const btnPlay = document.getElementById("btn-play");
  const btnRestart = document.getElementById("btn-restart");
  const scrubber = document.getElementById("scrubber");
  const timecodeEl = document.getElementById("timecode");
  const chapterSelect = document.getElementById("chapter-select");
  const chapterIndicator = document.getElementById("chapter-indicator");
  const synthStatus = document.getElementById("synth-status");
  const audioModeSel = document.getElementById("audio-mode");
  const bgmGainSlider = document.getElementById("bgm-gain");
  const btnHud = document.getElementById("btn-hud");
  const btnDlBgm = document.getElementById("btn-dl-bgm");
  const btnFs = document.getElementById("btn-fs");
  const stageEl = document.getElementById("stage");

  // Populate inline official brand vector data URIs & product positioning copy
  if (ecEyebrow) ecEyebrow.textContent = DATA.brand.eyebrow || "MADE WITH";
  ecLockup.src = DATA.brand.openScienceLockupDataUri;
  ecAipoch.src = DATA.brand.aipochLogoDataUri;
  if (ecLeadin) ecLeadin.textContent = DATA.brand.leadin || "Open-source, local-first";
  ecMade.textContent = DATA.brand.category || "AI Research Workbench";
  if (ecMotto) ecMotto.textContent = DATA.brand.motto || "Science, Open to All";
  if (ecUrlText) ecUrlText.textContent = DATA.brand.urlText || "github.com/aipoch/open-science";
  if (ecStarsText) ecStarsText.textContent = DATA.brand.starsText || "5k+";
  ecPill.href = DATA.brand.urlHref || "https://github.com/aipoch/open-science";

  // Populate chapters dropdown
  DATA.chapters.forEach((ch, idx) => {
    const opt = document.createElement("option");
    opt.value = String(ch.t);
    opt.textContent = ch.label;
    if (idx === 0) opt.selected = true;
    chapterSelect.appendChild(opt);
  });

  // Configure crisp 2x (3840x2160) canvas backing resolution over logical 1920x1080
  const LOGICAL_W = 1920;
  const LOGICAL_H = 1080;
  const SCALE = 2;
  hudCanvas.width = LOGICAL_W * SCALE;
  hudCanvas.height = LOGICAL_H * SCALE;
  ecCanvas.width = LOGICAL_W * SCALE;
  ecCanvas.height = LOGICAL_H * SCALE;

  // ---------------------------------------------------------------------------
  // Prebuild 1,512 Deterministic 3D Open-Science Logo Particles (84 dots x 18)
  // Matches render_brand_outro.py & riemann-research-film.html F.end_card
  // ---------------------------------------------------------------------------
  const LOGO_PARTICLES = (function buildParticles() {
    const dots = DATA.brand.logoDots;
    const rng = mulberry32(20261028);
    const out = [];
    // Lockup layout in 1920x1080 logical space (synced with .ec-lockup top:23.6%, height:11.2%):
    const lockH = Math.round(LOGICAL_H * 0.112);
    const lockW = (lockH * 1003) / 149;
    const lockX = (LOGICAL_W - lockW) * 0.5;
    const lockY = Math.round(LOGICAL_H * 0.236);
    const symCx = lockX + (75.5 / 149.0) * lockH;
    const symCy = lockY + (74.5 / 149.0) * lockH;
    const pcSize = 640;

    for (let i = 0; i < dots.length * 18; i++) {
      const dot = dots[i % dots.length];
      const ang = i * 2.399963 + (rng() * 0.36 - 0.18);
      const rad = Math.sqrt(rng()) * dot.radius;
      const tx = (dot.x + Math.cos(ang) * rad) * lockH;
      const ty = (dot.y + Math.sin(ang) * rad) * lockH;
      const sph = pcSize * (0.20 + rng() * 0.12);
      const lon = i * 2.399963 + (rng() * 0.36 - 0.18);
      const lat = Math.asin(rng() * 1.84 - 0.92);
      const vol = Math.pow(0.56 + rng() * 0.44, 0.38) * sph;
      const isAmber = i % 6 === 0;
      out.push({
        cx: symCx,
        cy: symCy,
        pcSize: pcSize,
        tx: tx,
        ty: ty,
        sx: Math.cos(lat) * Math.cos(lon) * vol,
        sy: Math.sin(lat) * vol * 0.92,
        sz: Math.cos(lat) * Math.sin(lon) * vol,
        r: 0.88 + rng() * 0.88,
        phase: rng() * Math.PI * 2,
        delay: -0.038 + rng() * 0.09,
        alpha: 0.55 + rng() * 0.45,
        cr: isAmber ? 222 : 17,
        cg: isAmber ? 132 : 17,
        cb: isAmber ? 0 : 17,
      });
    }
    return out;
  })();

  // ---------------------------------------------------------------------------
  // Precompute Cue Word Progress Anchors from 275 Whisper Word Timestamps
  // ---------------------------------------------------------------------------
  const CUES_ENRICHED = DATA.cues.map((c) => {
    const wordsInCue = DATA.words.filter(
      (w) => w.beat === c.beat && w.s >= c.start_s - 0.12 && w.s <= c.end_s + 0.15
    );
    return Object.assign({}, c, { words: wordsInCue });
  });

  // ---------------------------------------------------------------------------
  // Canvas Drawing Primitives (Style A — Translucent Cinema HUD)
  // ---------------------------------------------------------------------------
  const FONT_SANS = '"PingFang SC", "Hiragino Sans GB", -apple-system, "Helvetica Neue", sans-serif';
  const FONT_SERIF = 'Georgia, "Times New Roman", serif';
  const FONT_MONO = '"SF Mono", Menlo, Monaco, Consolas, monospace';

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawGlassCard(ctx, x, y, w, h, alpha, pulse, opts) {
    if (alpha <= 0.004) return;
    const o = opts || {};
    const slideY = (1 - alpha) * (o.slideY !== undefined ? o.slideY : -10);
    const yy = y + slideY;
    const r = o.radius || 14;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Soft drop shadow
    ctx.shadowColor = "rgba(0, 0, 0, 0.52)";
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 10;

    // Smoked glass gradient fill (high contrast for mobile & desktop legibility while keeping 3D room visible)
    const grad = ctx.createLinearGradient(x, yy, x, yy + h);
    grad.addColorStop(0, "rgba(8, 15, 14, 0.84)");
    grad.addColorStop(1, "rgba(5, 10, 10, 0.78)");
    roundRectPath(ctx, x, yy, w, h, r);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Subtle top specular sheen
    const sheen = ctx.createLinearGradient(x, yy, x, yy + 44);
    sheen.addColorStop(0, "rgba(255, 246, 224, 0.09)");
    sheen.addColorStop(1, "rgba(255, 246, 224, 0.0)");
    roundRectPath(ctx, x + 1, yy + 1, w - 2, 44, r - 1);
    ctx.fillStyle = sheen;
    ctx.fill();

    // Champagne-gold border modulated gently by score RMS (thicker for mobile clarity)
    const borderAlpha = clamp(0.36 + (pulse || 0) * 0.16, 0.28, 0.58);
    roundRectPath(ctx, x, yy, w, h, r);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = o.accentBorder || `rgba(230, 200, 136, ${borderAlpha.toFixed(3)})`;
    ctx.stroke();

    // Bold optical corner calibration brackets (4 L-brackets visible even on 390px phone)
    const tk = 16;
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = o.cornerColor || "rgba(94, 210, 178, 0.80)";
    ctx.beginPath();
    ctx.moveTo(x + 7, yy + 7 + tk); ctx.lineTo(x + 7, yy + 7); ctx.lineTo(x + 7 + tk, yy + 7);
    ctx.moveTo(x + w - 7 - tk, yy + 7); ctx.lineTo(x + w - 7, yy + 7); ctx.lineTo(x + w - 7, yy + 7 + tk);
    ctx.moveTo(x + 7, yy + h - 7 - tk); ctx.lineTo(x + 7, yy + h - 7); ctx.lineTo(x + 7 + tk, yy + h - 7);
    ctx.moveTo(x + w - 7 - tk, yy + h - 7); ctx.lineTo(x + w - 7, yy + h - 7); ctx.lineTo(x + w - 7, yy + h - 7 - tk);
    ctx.stroke();

    ctx.restore();
    return yy;
  }

  // ---------------------------------------------------------------------------
  // ACT 1 HUD (0.35s - 11.20s): Mobile-First Prime Atoms & 1859 Critical Line
  // Minimum font size: 28px on 1920x1080 -> crisp & readable on 390px phones!
  // ---------------------------------------------------------------------------
  const PRIMES_19 = [2, 3, 5, 7, 11, 13, 17, 19];
  const PRIME_SET_19 = new Set(PRIMES_19);

  function renderAct1Hud(ctx, t, pulse) {
    // Card 1A: Top-Left Prime Atoms & Irregular Jump Arcs (0.35s -> 11.15s)
    const a1 = windowAlpha(t, 0.35, 0.85, 10.65, 11.20);
    if (a1 > 0.005) {
      const x = 56, y = 40, w = 1088, h = 282;
      const yy = drawGlassCard(ctx, x, y, w, h, a1, pulse, { radius: 18 });

      ctx.save();
      ctx.globalAlpha = a1;

      // Bold headline + badge
      ctx.font = `700 42px ${FONT_SANS}`;
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("素数“原子”", x + 32, yy + 68);

      const bdgW = 240, bdgH = 48, bdgX = x + w - 32 - bdgW, bdgY = yy + 26;
      roundRectPath(ctx, bdgX, bdgY, bdgW, bdgH, 24);
      ctx.fillStyle = "rgba(94, 210, 178, 0.18)";
      ctx.fill();
      ctx.strokeStyle = "rgba(94, 210, 178, 0.65)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = `700 28px ${FONT_SANS}`;
      ctx.fillStyle = "#88f7d8";
      ctx.textAlign = "center";
      ctx.fillText("间隔毫无规律", bdgX + bdgW * 0.5, bdgY + 34);
      ctx.textAlign = "left";

      // Clean spacious number line 2..19 (58px per step)
      const lx0 = x + 52;
      const lx1 = x + w - 52;
      const ly = yy + 204;
      const scanP = seg(t, 0.42, 2.90, easeOutCubic);
      const minN = 2, maxN = 19;

      ctx.beginPath();
      ctx.moveTo(lx0, ly);
      ctx.lineTo(lerp(lx0, lx1, scanP), ly);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(230, 200, 136, 0.52)";
      ctx.stroke();

      // Thick high-contrast jump arcs ("出现位置却毫无规律" @ 1.90s)
      const gapP = seg(t, 1.85, 3.60, easeOutCubic);
      if (gapP > 0.01) {
        for (let i = 0; i < PRIMES_19.length - 1; i++) {
          const segLocal = clamp(gapP * (PRIMES_19.length - 1) - i, 0, 1);
          if (segLocal <= 0) continue;
          const pA = PRIMES_19[i];
          const pB = PRIMES_19[i + 1];
          const diff = pB - pA;
          const xA = lerp(lx0, lx1, (pA - minN) / (maxN - minN));
          const xB = lerp(lx0, lx1, (pB - minN) / (maxN - minN));
          const xm = (xA + xB) * 0.5;
          const arcH = 44 + diff * 12;

          ctx.save();
          ctx.globalAlpha = a1 * segLocal;
          ctx.beginPath();
          ctx.moveTo(xA, ly - 14);
          ctx.quadraticCurveTo(xm, ly - 14 - arcH, lerp(xA, xB, segLocal), ly - 14);
          ctx.lineWidth = 3.8;
          ctx.strokeStyle = diff >= 4 ? "#f5b04a" : "#62e2be";
          ctx.stroke();

          if (segLocal > 0.72) {
            ctx.font = `700 28px ${FONT_MONO}`;
            ctx.fillStyle = diff >= 4 ? "#ffd58e" : "#98fae0";
            ctx.textAlign = "center";
            ctx.fillText(`+${diff}`, xm, ly - 18 - arcH * 0.56);
          }
          ctx.restore();
        }
      }

      // Draw integer ticks & large glowing prime atoms
      for (let n = minN; n <= maxN; n++) {
        const u = (n - minN) / (maxN - minN);
        if (u > scanP + 0.01) continue;
        const nx = lerp(lx0, lx1, u);
        const isP = PRIME_SET_19.has(n);
        const pop = easeOutBack(clamp((scanP - u) * 7, 0, 1));

        if (isP) {
          const glowR = (22 + pulse * 5) * pop;
          const rg = ctx.createRadialGradient(nx, ly, 2, nx, ly, glowR);
          rg.addColorStop(0, "rgba(255, 228, 156, 0.98)");
          rg.addColorStop(0.45, "rgba(230, 200, 136, 0.45)");
          rg.addColorStop(1, "rgba(230, 200, 136, 0.0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(nx, ly, glowR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#fff6d8";
          ctx.beginPath();
          ctx.arc(nx, ly, 9.5 * pop, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = `700 34px ${FONT_MONO}`;
          ctx.fillStyle = "#ffe5a0";
          ctx.textAlign = "center";
          ctx.fillText(String(n), nx, ly + 48);
        } else {
          ctx.strokeStyle = "rgba(180, 198, 192, 0.42)";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(nx, ly - 7);
          ctx.lineTo(nx, ly + 7);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Card 1B: Right Vertical 1859 Complex Critical Strip (3.82s -> 11.22s)
    const a2 = windowAlpha(t, 3.82, 4.40, 10.68, 11.22);
    if (a2 > 0.005) {
      const x = 1236, y = 40, w = 628, h = 668;
      const yy = drawGlassCard(ctx, x, y, w, h, a2, pulse, { radius: 18, slideY: 14 });

      ctx.save();
      ctx.globalAlpha = a2;

      ctx.font = `700 42px ${FONT_SANS}`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText("1859 · 黎曼猜想", x + 32, yy + 68);

      ctx.font = `700 28px ${FONT_MONO}`;
      ctx.fillStyle = "#ffe29c";
      ctx.textAlign = "right";
      ctx.fillText("ζ(s) = 0", x + w - 32, yy + 65);
      ctx.textAlign = "left";

      // Complex plane box
      const px0 = x + 46;
      const px1 = x + w - 46;
      const py0 = yy + 104;
      const py1 = yy + h - 94;
      const pw = px1 - px0;
      const ph = py1 - py0;

      const mapRe = (re) => px0 + ((re + 0.12) / 1.24) * pw;
      const xZero = mapRe(0);
      const xHalf = mapRe(0.5);
      const xOne = mapRe(1.0);

      // Shaded critical strip [0, 1]
      const stripGrad = ctx.createLinearGradient(xZero, py0, xOne, py0);
      stripGrad.addColorStop(0, "rgba(94, 210, 178, 0.08)");
      stripGrad.addColorStop(0.5, "rgba(230, 200, 136, 0.16)");
      stripGrad.addColorStop(1, "rgba(94, 210, 178, 0.08)");
      ctx.fillStyle = stripGrad;
      ctx.fillRect(xZero, py0, xOne - xZero, ph);

      // Strip boundary dashed walls
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = "rgba(186, 212, 204, 0.44)";
      ctx.beginPath();
      ctx.moveTo(xZero, py0); ctx.lineTo(xZero, py1);
      ctx.moveTo(xOne, py0); ctx.lineTo(xOne, py1);
      ctx.stroke();
      ctx.setLineDash([]);

      // Bottom axis
      ctx.beginPath();
      ctx.moveTo(px0, py1);
      ctx.lineTo(px1, py1);
      ctx.strokeStyle = "rgba(230, 200, 136, 0.56)";
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Big mobile-crisp axis labels
      ctx.font = `700 32px ${FONT_MONO}`;
      ctx.fillStyle = "rgba(220, 232, 226, 0.88)";
      ctx.textAlign = "center";
      ctx.fillText("0", xZero, py1 + 48);
      ctx.fillText("1", xOne, py1 + 48);

      // Highlighted Re(s) = 1/2 pill badge
      const pillW = 248, pillH = 48;
      roundRectPath(ctx, xHalf - pillW * 0.5, py1 + 16, pillW, pillH, 24);
      ctx.fillStyle = "rgba(230, 200, 136, 0.22)";
      ctx.fill();
      ctx.strokeStyle = "#ffe09a";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.font = `700 30px ${FONT_MONO}`;
      ctx.fillStyle = "#ffebb4";
      ctx.fillText("Re(s) = 1/2", xHalf, py1 + 50);

      // Centerline guide + laser lock-in
      const preLineP = seg(t, 4.40, 6.20, easeOutCubic);
      const lineP = seg(t, 8.35, 10.20, easeInOutCubic);

      ctx.beginPath();
      ctx.moveTo(xHalf, py0);
      ctx.lineTo(xHalf, lerp(py0, py1, preLineP));
      ctx.strokeStyle = "rgba(230, 200, 136, 0.30)";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      if (lineP > 0.005) {
        const yLaser = lerp(py1, py0, lineP);
        ctx.save();
        ctx.shadowColor = "rgba(255, 214, 128, 0.92)";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(xHalf, py1);
        ctx.lineTo(xHalf, yLaser);
        ctx.strokeStyle = "#ffe39c";
        ctx.lineWidth = 5.2;
        ctx.stroke();
        ctx.restore();
      }

      // First 5 iconic Riemann zeros as bold glowing orbs snapping onto Re(s) = 1/2
      const zeros5 = DATA.math.zeros24.slice(0, 5);
      const appearP = seg(t, 6.55, 8.20, easeOutCubic);
      const snapP = seg(t, 8.70, 10.35, easeInOutCubic);

      if (appearP > 0.01) {
        zeros5.forEach((z, idx) => {
          const zAppear = clamp(appearP * 1.6 - idx * 0.14, 0, 1);
          if (zAppear <= 0) return;
          const yZ = py1 - ((z.gamma - 4) / 34.0) * ph;
          const wander = Math.sin(t * 2.4 + idx * 1.9) * 0.25 * (1 - snapP);
          const xZ = mapRe(0.5 + wander);

          const rHalo = 20 + snapP * 8;
          const rg = ctx.createRadialGradient(xZ, yZ, 2, xZ, yZ, rHalo);
          rg.addColorStop(0, snapP > 0.7 ? "rgba(255, 232, 166, 0.98)" : "rgba(94, 210, 178, 0.95)");
          rg.addColorStop(1, "rgba(94, 210, 178, 0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(xZ, yZ, rHalo * zAppear, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = snapP > 0.6 ? "#fff7de" : "#a6fae2";
          ctx.beginPath();
          ctx.arc(xZ, yZ, 9.5 * zAppear, 0, Math.PI * 2);
          ctx.fill();

          if (idx < 3 && snapP > 0.45) {
            ctx.save();
            ctx.globalAlpha = a2 * seg(snapP, 0.45, 0.95);
            ctx.font = `700 28px ${FONT_MONO}`;
            ctx.fillStyle = "#ffe8ae";
            ctx.textAlign = "left";
            ctx.fillText(`${z.gamma.toFixed(2)}i`, xHalf + 22, yZ + 10);
            ctx.restore();
          }
        });
      }

      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // ACT 2 HUD (12.08s - 23.78s): Mobile-First Zero Harmonics -> 10^13 != Infinity
  // Clean Upper-Right Space above the emerald 100-zero resonator
  // ---------------------------------------------------------------------------
  function renderAct2Hud(ctx, t, pulse) {
    const a = windowAlpha(t, 12.08, 12.60, 23.25, 23.78);
    if (a <= 0.005) return;

    const x = 908, y = 40, w = 956, h = 374;
    const phaseMix = seg(t, 15.88, 16.45, easeInOutCubic);
    const yy = drawGlassCard(ctx, x, y, w, h, a, pulse, { radius: 18 });

    // Phase 2A (12.1s -> 16.4s): Zero Musical Harmonics -> Real Prime Staircase π(x)
    if (phaseMix < 0.995) {
      ctx.save();
      ctx.globalAlpha = a * (1 - phaseMix);

      ctx.font = `700 38px ${FONT_SANS}`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText("零点谐波  ⟹  素数阶梯 π(x)", x + 32, yy + 64);

      const gx0 = x + 36, gx1 = x + w - 36;
      const gw = gx1 - gx0;
      const drawProg = seg(t, 12.20, 15.60, easeOutCubic);

      // Top harmonic waves
      const wyMid = yy + 132;
      const zeros3 = [14.1347, 21.0220, 25.0109];
      const waveCols = ["rgba(105, 236, 200, 0.92)", "rgba(240, 206, 132, 0.78)", "rgba(136, 204, 255, 0.68)"];
      zeros3.forEach((gam, k) => {
        ctx.beginPath();
        const steps = 130;
        const maxStep = Math.max(2, Math.round(steps * drawProg));
        for (let i = 0; i <= maxStep; i++) {
          const u = i / steps;
          const xv = 2 + u * 44;
          const px = gx0 + u * gw;
          const osc = Math.cos(gam * Math.log(xv) - t * 2.2) * (24 / (1 + k * 0.45));
          const py = wyMid + osc;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = waveCols[k];
        ctx.lineWidth = k === 0 ? 4.0 : 2.8;
        ctx.stroke();
      });

      // Bottom real prime staircase pi(x) vs smooth Li(x)
      const sy0 = yy + 188, sy1 = yy + 340;
      const sh = sy1 - sy0;
      const rows = DATA.math.primesUpTo60.filter((r) => r.x <= 48);
      const maxPi = 16;

      ctx.beginPath();
      ctx.moveTo(gx0, sy1);
      ctx.lineTo(gx1, sy1);
      ctx.strokeStyle = "rgba(230, 200, 136, 0.36)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      rows.forEach((r, idx) => {
        const u = (r.x - 2) / 46;
        if (u > drawProg) return;
        const px = gx0 + u * gw;
        const py = sy1 - (r.li / maxPi) * sh;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = "rgba(242, 210, 140, 0.78)";
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      let prevPy = sy1;
      rows.forEach((r, idx) => {
        const u = (r.x - 2) / 46;
        if (u > drawProg) return;
        const px = gx0 + u * gw;
        const py = sy1 - (r.pi / maxPi) * sh;
        if (idx === 0) ctx.moveTo(px, py);
        else { ctx.lineTo(px, prevPy); ctx.lineTo(px, py); }
        prevPy = py;
      });
      ctx.strokeStyle = "#72f5d0";
      ctx.lineWidth = 4.6;
      ctx.stroke();

      // Big mobile-crisp legend cleanly in empty upper-left
      ctx.font = `700 28px ${FONT_SANS}`;
      ctx.fillStyle = "#72f5d0";
      ctx.fillText("━ π(x) 素数阶梯", gx0 + 6, sy0 + 30);
      ctx.fillStyle = "#f2d28c";
      ctx.fillText("┅ Li(x) 平滑趋势", gx0 + 264, sy0 + 30);

      ctx.restore();
    }

    // Phase 2B (16.05s -> 23.78s): 167 Years + 10^13 Odometer vs Infinity Wall
    if (phaseMix > 0.005) {
      ctx.save();
      ctx.globalAlpha = a * phaseMix;

      const p167 = seg(t, 16.08, 17.55, easeOutCubic);
      const pMill = seg(t, 18.05, 19.05, easeOutBack);
      const yrs = Math.round(lerp(1, 167, p167));

      ctx.font = `700 44px ${FONT_SANS}`;
      ctx.fillStyle = "#ffe59e";
      ctx.fillText(`${yrs} 年悬案`, x + 32, yy + 68);

      if (pMill > 0.02) {
        const bw = 410, bh = 52, bx = x + w - 32 - bw, by = yy + 26;
        roundRectPath(ctx, bx, by, bw, bh, 26);
        ctx.fillStyle = "rgba(230, 200, 136, 0.20)";
        ctx.fill();
        ctx.strokeStyle = "rgba(240, 210, 146, 0.72)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = `700 28px ${FONT_SANS}`;
        ctx.fillStyle = "#ffebb6";
        ctx.textAlign = "center";
        ctx.fillText("千禧难题之首 · $100 万", bx + bw * 0.5, by + 36);
        ctx.textAlign = "left";
      }

      // Hero 10^13 Odometer
      const odoP = seg(t, 19.35, 21.25, easeOutCubic);
      const logExp = lerp(3.0, 13.0, odoP);
      const countVal = Math.round(Math.pow(10, logExp));
      const formattedCount = odoP > 0.01 ? countVal.toLocaleString("en-US") + (odoP >= 0.99 ? "+" : "") : "1,000";

      ctx.font = `700 50px ${FONT_MONO}`;
      ctx.fillStyle = "#76f7d2";
      ctx.fillText(formattedCount, x + 32, yy + 150);

      ctx.font = `700 32px ${FONT_SANS}`;
      ctx.fillStyle = "#e8f2ee";
      ctx.textAlign = "right";
      ctx.fillText("零点已验算", x + w - 32, yy + 146);
      ctx.textAlign = "left";

      // Thick finite progress rail hitting amber wall -> ∞
      const rx0 = x + 32, rx1 = x + w - 32, ry = yy + 186;
      const rw = rx1 - rx0;
      roundRectPath(ctx, rx0, ry, rw, 26, 13);
      ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
      ctx.fill();

      const finiteFillW = rw * 0.42 * odoP;
      if (finiteFillW > 4) {
        roundRectPath(ctx, rx0, ry, finiteFillW, 26, 13);
        const fg = ctx.createLinearGradient(rx0, ry, rx0 + finiteFillW, ry);
        fg.addColorStop(0, "#38b894");
        fg.addColorStop(1, "#8efad9");
        ctx.fillStyle = fg;
        ctx.fill();
      }

      const wallX = rx0 + rw * 0.44;
      ctx.beginPath();
      ctx.moveTo(wallX, ry - 10);
      ctx.lineTo(wallX, ry + 36);
      ctx.strokeStyle = "#f7ad42";
      ctx.lineWidth = 4.5;
      ctx.stroke();

      ctx.font = `700 30px ${FONT_SANS}`;
      ctx.fillStyle = "#ffd99a";
      ctx.fillText("──── 无穷远方 ────▶  ∞", wallX + 26, ry + 23);

      // Big High-Contrast Epistemic Seal ("却仍跨不过无穷的门槛" @ 21.55s)
      const stampP = seg(t, 21.55, 22.25, easeOutBack);
      if (stampP > 0.01) {
        ctx.save();
        const sy = yy + 258;
        ctx.globalAlpha = a * phaseMix * clamp(stampP, 0, 1);
        roundRectPath(ctx, rx0, sy, rw, 82, 14);
        ctx.fillStyle = "rgba(222, 132, 0, 0.24)";
        ctx.fill();
        ctx.strokeStyle = "#f7b34a";
        ctx.lineWidth = 2.8;
        ctx.stroke();

        ctx.font = `700 38px ${FONT_SANS}`;
        ctx.fillStyle = "#ffe09c";
        ctx.textAlign = "center";
        ctx.fillText("有限算力验算 (10¹³)  ≠  无穷严格证明 (∞)", rx0 + rw * 0.5, sy + 54);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // ACT 3 HUD (24.10s - 35.72s): Mobile-First 2026 Timeline & Strip Compression
  // Top horizontal bar cleanly above emerald |ζ(s)| sculpture
  // ---------------------------------------------------------------------------
  function renderAct3Hud(ctx, t, pulse) {
    const a = windowAlpha(t, 24.10, 24.65, 35.15, 35.72);
    if (a <= 0.005) return;

    const x = 56, y = 34, w = 1808, h = 296;
    const yy = drawGlassCard(ctx, x, y, w, h, a, pulse, { radius: 18 });

    ctx.save();
    ctx.globalAlpha = a;

    // Left 57%: 3 Big Crisp Milestone Cards (ZERO tiny text!)
    const nodes = [
      {
        tOn: 24.65,
        tag: "2026 · 学界",
        line1: "首个 AI 辅助",
        line2: "完整证明",
        color: "#76f2ce",
      },
      {
        tOn: 28.18,
        tag: "2026.09 · OpenAI",
        line1: "攻克 > 7/8",
        line2: "无零点区",
        color: "#f7b854",
      },
      {
        tOn: 31.88,
        tag: "12.12 · OpenAI",
        line1: "更强的扩展",
        line2: "黎曼猜想证明",
        color: "#ffe49a",
      },
    ];

    const colW = 326;
    const gap = 18;
    const baseX = x + 28;
    const cardY = yy + 28;
    const cardH = h - 56;

    nodes.forEach((nd, idx) => {
      const np = seg(t, nd.tOn, nd.tOn + 0.65, easeOutCubic);
      const nx = baseX + idx * (colW + gap);
      const active = np > 0.05;

      roundRectPath(ctx, nx, cardY, colW, cardH, 14);
      ctx.fillStyle = active ? "rgba(255, 255, 255, 0.085)" : "rgba(255, 255, 255, 0.025)";
      ctx.fill();
      ctx.strokeStyle = active ? nd.color : "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = np > 0.5 ? 3.0 : 1.6;
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = a * (0.35 + 0.65 * np);

      ctx.font = `700 26px ${FONT_MONO}`;
      ctx.fillStyle = nd.color;
      ctx.fillText(nd.tag, nx + 22, cardY + 50);

      ctx.font = `700 38px ${FONT_SANS}`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText(nd.line1, nx + 22, cardY + 116);
      ctx.fillText(nd.line2, nx + 22, cardY + 168);

      if (np > 0.15) {
        roundRectPath(ctx, nx + 22, cardY + cardH - 30, (colW - 44) * np, 8, 4);
        ctx.fillStyle = nd.color;
        ctx.fill();
      }
      ctx.restore();
    });

    // Right 40%: Big Bold [0, 1] Critical Strip Compression Meter on dark velvet matte
    const panelX = baseX + 3 * colW + 2 * gap + 22;
    const panelW = x + w - 28 - panelX;
    roundRectPath(ctx, panelX, cardY, panelW, cardH, 14);
    ctx.fillStyle = "rgba(4, 8, 8, 0.62)";
    ctx.fill();

    const sx0 = panelX + 28;
    const sx1 = panelX + panelW - 28;
    const sw = sx1 - sx0;
    const sy = cardY + 86;
    const sh = 78;

    const p78 = seg(t, 29.45, 31.35, easeInOutCubic);
    const pErh = seg(t, 32.75, 34.85, easeInOutCubic);

    ctx.font = `700 34px ${FONT_SANS}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(
      pErh > 0.15
        ? "临界带锁定 Re(s) = 1/2 (ERH)"
        : p78 > 0.05
        ? "九月突破：排除 Re(s) > 7/8"
        : "复平面临界带  0 ≤ Re(s) ≤ 1",
      sx0,
      cardY + 54
    );

    // Strip bar
    roundRectPath(ctx, sx0, sy, sw, sh, 12);
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fill();
    ctx.strokeStyle = "rgba(218, 232, 226, 0.36)";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Sept 2026: Amber Zero-Free Strip on (7/8, 1]
    if (p78 > 0.01) {
      const wEighth = sw * 0.125 * p78;
      ctx.fillStyle = "rgba(245, 174, 68, 0.50)";
      ctx.fillRect(sx1 - wEighth, sy + 2, wEighth, sh - 4);
      ctx.fillStyle = "rgba(245, 174, 68, 0.24)";
      ctx.fillRect(sx0, sy + 2, wEighth, sh - 4);
    }

    // Dec 12, 2026: Emerald Zero-Free Curtain sweeping inward to Re(s) = 1/2
    if (pErh > 0.01) {
      const rightStart = sx0 + sw * 0.875;
      const xHalf = sx0 + sw * 0.5;
      const curRight = lerp(rightStart, xHalf + 3, pErh);
      const curLeft = lerp(sx0 + sw * 0.125, xHalf - 3, pErh);

      const egR = ctx.createLinearGradient(xHalf, sy, sx1, sy);
      egR.addColorStop(0, "rgba(94, 210, 178, 0.54)");
      egR.addColorStop(1, "rgba(245, 174, 68, 0.42)");
      ctx.fillStyle = egR;
      ctx.fillRect(curRight, sy + 2, sx1 - curRight, sh - 4);

      const egL = ctx.createLinearGradient(sx0, sy, xHalf, sy);
      egL.addColorStop(0, "rgba(94, 210, 178, 0.32)");
      egL.addColorStop(1, "rgba(94, 210, 178, 0.54)");
      ctx.fillStyle = egL;
      ctx.fillRect(sx0, sy + 2, Math.max(0, curLeft - sx0), sh - 4);
    }

    // Center Re(s) = 1/2 thick gold meridian
    const xMid = sx0 + sw * 0.5;
    ctx.save();
    if (pErh > 0.5) {
      ctx.shadowColor = "rgba(255, 224, 134, 0.96)";
      ctx.shadowBlur = 18;
    }
    ctx.beginPath();
    ctx.moveTo(xMid, sy - 10);
    ctx.lineTo(xMid, sy + sh + 10);
    ctx.strokeStyle = pErh > 0.3 ? "#ffe7a0" : "rgba(230, 200, 136, 0.78)";
    ctx.lineWidth = pErh > 0.3 ? 6.0 : 3.2;
    ctx.stroke();
    ctx.restore();

    // 7/8 marker line
    const x78 = sx0 + sw * 0.875;
    ctx.beginPath();
    ctx.moveTo(x78, sy);
    ctx.lineTo(x78, sy + sh);
    ctx.strokeStyle = p78 > 0.1 ? "#f7bc5c" : "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Big bold bottom ticks (30px!)
    const ly = sy + sh + 42;
    ctx.font = `700 30px ${FONT_MONO}`;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(218, 232, 226, 0.88)";
    ctx.fillText("0", sx0 + 6, ly);
    ctx.fillText("1", sx1 - 6, ly);
    ctx.fillStyle = p78 > 0.1 ? "#ffd082" : "rgba(210, 224, 218, 0.65)";
    ctx.fillText("7/8", x78, ly);
    ctx.fillStyle = "#ffe8a4";
    ctx.fillText(pErh > 0.55 ? "1/2 ★ ERH" : "1/2", xMid, ly);

    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // ACT 4 HUD (36.10s - 46.60s): Mobile-First 199,784 Lines Lean 4 + MIT + Rigor
  // Clean Upper-Right Sunlit Wall Negative Space (frame_0980)
  // ---------------------------------------------------------------------------
  function renderAct4Hud(ctx, t, pulse) {
    const a = windowAlpha(t, 36.10, 36.62, 46.00, 46.60);
    if (a <= 0.005) return;

    const x = 956, y = 40, w = 908, h = 492;
    const yy = drawGlassCard(ctx, x, y, w, h, a, pulse, { radius: 18 });

    ctx.save();
    ctx.globalAlpha = a;

    // 1. Hero Counter: 199,784 行 Lean 4 代码
    const cntP = seg(t, 37.10, 39.35, easeOutCubic);
    const linesVal = Math.round(lerp(0, 199784, cntP));

    ctx.font = `700 72px ${FONT_MONO}`;
    ctx.fillStyle = "#ffe6a2";
    ctx.fillText(linesVal.toLocaleString("en-US"), x + 32, yy + 96);

    ctx.font = `700 38px ${FONT_SANS}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("行 Lean 4 证明代码", x + 368, yy + 88);

    // Thick glowing progress bar
    const bx = x + 32, bw = w - 64, by = yy + 122;
    roundRectPath(ctx, bx, by, bw, 16, 8);
    ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
    ctx.fill();
    if (cntP > 0.01) {
      roundRectPath(ctx, bx, by, bw * cntP, 16, 8);
      const pg = ctx.createLinearGradient(bx, by, bx + bw, by);
      pg.addColorStop(0, "#5ed2b2");
      pg.addColorStop(1, "#ffe09a");
      ctx.fillStyle = pg;
      ctx.fill();
    }

    // 2. Three Big Mobile-Crisp MIT Multi-Kernel Verification Pills (@ 40.10s - 41.6s)
    const kernels = [
      { tOn: 40.10, label: "✓ leanchecker", wChip: 274 },
      { tOn: 40.62, label: "✓ lean4lean", wChip: 248 },
      { tOn: 41.15, label: "✓ MIT 多内核", wChip: 286 },
    ];
    let cx = bx;
    const cy = yy + 164;
    kernels.forEach((k) => {
      const kp = seg(t, k.tOn, k.tOn + 0.45, easeOutBack);
      const lit = kp > 0.1;
      roundRectPath(ctx, cx, cy, k.wChip, 62, 12);
      ctx.fillStyle = lit ? "rgba(94, 210, 178, 0.22)" : "rgba(255, 255, 255, 0.04)";
      ctx.fill();
      ctx.strokeStyle = lit ? "#78f5d2" : "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = lit ? 2.6 : 1.4;
      ctx.stroke();

      ctx.font = `700 28px ${FONT_MONO}`;
      ctx.fillStyle = lit ? "#a6fce4" : "rgba(186, 200, 195, 0.45)";
      ctx.textAlign = "center";
      ctx.fillText(k.label, cx + k.wChip * 0.5, cy + 41);
      ctx.textAlign = "left";
      cx += k.wChip + 18;
    });

    // Clear subtitle confirmation line
    const mitLit = seg(t, 40.25, 41.50, easeOutCubic);
    ctx.font = `600 28px ${FONT_SANS}`;
    ctx.fillStyle = mitLit > 0.2 ? "#c2f7e8" : "rgba(200, 214, 208, 0.55)";
    ctx.fillText("独立多内核逐行校验通过 · 1,081 个形式化模块", bx + 4, yy + 272);

    // 3. Large Warm-Amber Epistemic Rigor Banner ("当然，学界仍需审定..." @ 42.06s!)
    const revP = seg(t, 42.06, 42.75, easeOutCubic);
    if (revP > 0.01) {
      const ry = yy + 306;
      const slide = (1 - revP) * 12;
      ctx.save();
      ctx.globalAlpha = a * revP;
      roundRectPath(ctx, bx, ry + slide, bw, 154, 14);
      ctx.fillStyle = "rgba(222, 132, 0, 0.24)";
      ctx.fill();
      ctx.strokeStyle = "#f7b54a";
      ctx.lineWidth = 3.0;
      ctx.stroke();

      ctx.font = `700 38px ${FONT_SANS}`;
      ctx.fillStyle = "#ffd682";
      ctx.fillText("⏳ 学界仍需人工审定", bx + 28, ry + slide + 60);

      ctx.font = `700 34px ${FONT_SANS}`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText("代码形式化定义  ↔  纸面定理是否等价", bx + 28, ry + slide + 118);
      ctx.restore();
    }

    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // ACT 5 HUD (48.12s - 59.75s): Mobile-First Symmetrical Upper Wing Cards
  // Keeps central Re(s) = 1/2 grand classroom vista wide open!
  // ---------------------------------------------------------------------------
  function renderAct5Hud(ctx, t, pulse) {
    // Left Wing (48.12s -> 59.75s): Number Theory & Cryptography Foundations
    const aL = windowAlpha(t, 48.12, 48.75, 59.20, 59.75);
    if (aL > 0.005) {
      const x = 56, y = 40, w = 808, h = 256;
      const yy = drawGlassCard(ctx, x, y, w, h, aL, pulse, { radius: 18 });

      ctx.save();
      ctx.globalAlpha = aL;

      ctx.font = `700 28px ${FONT_SANS}`;
      ctx.fillStyle = "#ffe09a";
      ctx.fillText("01 · 理论与密码学根基", x + 32, yy + 56);

      ctx.font = `700 44px ${FONT_SANS}`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText("数论与密码学根基尘埃落定", x + 32, yy + 124);

      const settleP = seg(t, 51.40, 54.00, easeOutCubic);
      const pillY = yy + 158;
      roundRectPath(ctx, x + 32, pillY, w - 64, 66, 12);
      ctx.fillStyle = settleP > 0.3 ? "rgba(230, 200, 136, 0.18)" : "rgba(94, 210, 178, 0.14)";
      ctx.fill();
      ctx.strokeStyle = settleP > 0.3 ? "#ffe09a" : "#6ce8c4";
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.font = `700 32px ${FONT_MONO}`;
      ctx.fillStyle = settleP > 0.3 ? "#ffebb4" : "#98fae0";
      ctx.textAlign = "center";
      ctx.fillText("|π(x) − Li(x)| = O(√x log x)", x + w * 0.5, pillY + 45);

      ctx.restore();
    }

    // Right Wing (54.55s -> 59.75s): AI Proposes Proofs x Machines Audit Line-by-Line
    const aR = windowAlpha(t, 54.55, 55.15, 59.20, 59.75);
    if (aR > 0.005) {
      const x = 1056, y = 40, w = 808, h = 256;
      const yy = drawGlassCard(ctx, x, y, w, h, aR, pulse, { radius: 18 });

      ctx.save();
      ctx.globalAlpha = aR;

      ctx.font = `700 28px ${FONT_SANS}`;
      ctx.fillStyle = "#7cf5d4";
      ctx.fillText("02 · 数学研究新范式", x + 32, yy + 56);

      ctx.font = `700 44px ${FONT_SANS}`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText("AI 提出证明 × 机器逐行核验", x + 32, yy + 124);

      // 3 Bold Mobile-Readable Flow Chips
      const stages = [
        { tOn: 55.90, label: "AI 提出证明", cw: 214 },
        { tOn: 57.10, label: "Lean 4 编码", cw: 214 },
        { tOn: 58.05, label: "多内核核验 ✓", cw: 236 },
      ];
      let sx = x + 32;
      const sy = yy + 158;

      stages.forEach((st, idx) => {
        const sp = seg(t, st.tOn, st.tOn + 0.60, easeOutBack);
        const lit = sp > 0.1;

        roundRectPath(ctx, sx, sy, st.cw, 66, 12);
        ctx.fillStyle = lit
          ? idx === 2
            ? "rgba(94, 210, 178, 0.24)"
            : "rgba(230, 200, 136, 0.20)"
          : "rgba(255, 255, 255, 0.05)";
        ctx.fill();
        ctx.strokeStyle = lit
          ? idx === 2
            ? "#7cf5d4"
            : "#ffe09a"
          : "rgba(255, 255, 255, 0.16)";
        ctx.lineWidth = lit ? 2.6 : 1.5;
        ctx.stroke();

        ctx.font = `700 28px ${FONT_SANS}`;
        ctx.fillStyle = lit ? "#ffffff" : "rgba(205, 216, 212, 0.60)";
        ctx.textAlign = "center";
        ctx.fillText(st.label, sx + st.cw * 0.5, sy + 44);
        ctx.textAlign = "left";

        sx += st.cw;
        if (idx < 2) {
          ctx.font = `700 32px ${FONT_MONO}`;
          ctx.fillStyle = sp > 0.5 ? "#ffe39c" : "rgba(200, 212, 208, 0.40)";
          ctx.textAlign = "center";
          ctx.fillText("→", sx + 20, sy + 44);
          ctx.textAlign = "left";
          sx += 40;
        }
      });

      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Word-Synced Bilingual Cinema Subtitles (0.40s - 59.65s)
  // ---------------------------------------------------------------------------
  let lastSubHtml = "";
  let lastSubEn = "";

  function escapeHtml(s) {
    return s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // Bind final characters/words together so even on ultra-narrow mobile screens a 1-char orphan never occurs
  function bindCnTail(str) {
    const arr = Array.from(str);
    if (arr.length <= 3) return str;
    const head = arr.slice(0, arr.length - 3).join("");
    const tail = arr.slice(arr.length - 3).join("\u2060");
    return head + tail;
  }

  function bindEnTail(str) {
    return str.replace(/\s+(\S+)\s+(\S+)$/, "\u00A0$1\u00A0$2");
  }

  const INTRO = Number(DATA.introDuration) || 0;
  const OUTRO_START = INTRO + Number(DATA.videoDuration || 60);

  // Deterministic subtle gold dust motes for the 4.5s dark-emerald cinema intro
  const INTRO_MOTES = (function buildIntroMotes() {
    const rng = mulberry32(20261212);
    const list = [];
    for (let i = 0; i < 42; i++) {
      list.push({
        x: rng() * LOGICAL_W,
        y: rng() * LOGICAL_H,
        r: 1.8 + rng() * 3.8,
        vx: (rng() - 0.5) * 16,
        vy: -8 - rng() * 16,
        ph: rng() * Math.PI * 2,
        amber: i % 3 === 0,
      });
    }
    return list;
  })();

  // ---------------------------------------------------------------------------
  // ACT 0 (0.00s - 4.50s): 2026.12.12 Breaking-News Hook + Re(s)=1/2 Curtain Wipe
  // Mobile-first broadcast scale (min 28px, hero 72-84px) -> crisp on 390px phone!
  // ---------------------------------------------------------------------------
  function renderIntroTitleAt(ctx, t, pulse) {
    if (INTRO <= 0 || t >= INTRO + 0.05) return;

    const wipeP = seg(t, INTRO - 0.82, INTRO, easeInOutCubic); // 3.68s -> 4.50s golden aperture wipe
    const gapHalf = wipeP * (LOGICAL_W * 0.5 + 36);
    const leftEdge = LOGICAL_W * 0.5 - gapHalf;
    const rightEdge = LOGICAL_W * 0.5 + gapHalf;

    ctx.save();

    // 1. Deep Botanical Midnight-Emerald Cinema Curtain (splits smoothly from x = 960 at 3.68s!)
    function drawDarkBackdrop(clipX, clipW) {
      if (clipW <= 1) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(clipX, 0, clipW, LOGICAL_H);
      ctx.clip();

      const bg = ctx.createRadialGradient(LOGICAL_W * 0.5, LOGICAL_H * 0.48, 80, LOGICAL_W * 0.5, LOGICAL_H * 0.5, 1180);
      bg.addColorStop(0, "#10211e");
      bg.addColorStop(0.55, "#091312");
      bg.addColorStop(1, "#040808");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Faint mathematical coordinate blueprint lines
      ctx.strokeStyle = "rgba(94, 210, 178, 0.055)";
      ctx.lineWidth = 1.5;
      for (let gx = 120; gx < LOGICAL_W; gx += 120) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, LOGICAL_H);
        ctx.stroke();
      }
      for (let gy = 120; gy < LOGICAL_H; gy += 120) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(LOGICAL_W, gy);
        ctx.stroke();
      }

      // Warm floating atmospheric dust motes
      for (let i = 0; i < INTRO_MOTES.length; i++) {
        const m = INTRO_MOTES[i];
        const mx = ((m.x + m.vx * t) % LOGICAL_W + LOGICAL_W) % LOGICAL_W;
        const my = ((m.y + m.vy * t) % LOGICAL_H + LOGICAL_H) % LOGICAL_H;
        const tw = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.2 + m.ph));
        ctx.fillStyle = m.amber
          ? `rgba(242, 198, 112, ${tw.toFixed(3)})`
          : `rgba(116, 232, 198, ${(tw * 0.7).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (wipeP < 0.002) {
      drawDarkBackdrop(0, LOGICAL_W);
    } else {
      drawDarkBackdrop(0, leftEdge);
      drawDarkBackdrop(rightEdge, LOGICAL_W - rightEdge);

      // Twin luminous champagne-gold light blades sweeping outward from Re(s) = 1/2
      const bladeAlpha = clamp((1 - wipeP * 0.85) * seg(wipeP, 0, 0.12), 0, 1);
      ctx.save();
      ctx.globalAlpha = bladeAlpha;
      ctx.shadowColor = "rgba(255, 222, 136, 0.95)";
      ctx.shadowBlur = 24;
      ctx.strokeStyle = "#ffe8a6";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(leftEdge, 0); ctx.lineTo(leftEdge, LOGICAL_H);
      ctx.moveTo(rightEdge, 0); ctx.lineTo(rightEdge, LOGICAL_H);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Hero Cover Composition Visible IMMEDIATELY at t = 0.00s (Frame 0 = crisp social-media cover!)
    //    with refined live cold-open motion (subtle push-in, gold sheen sweep, badge glints, breathing Re(s)=1/2 meridian)
    const contentFadeOut = 1 - seg(t, 3.48, 3.85, easeInOutCubic);
    if (contentFadeOut > 0.005) {
      ctx.save();
      ctx.globalAlpha = contentFadeOut;

      // Subtle cinema push-in from 1.000 at t=0.00s (exact cover framing) -> 1.032 at t=3.55s
      const coverScale = lerp(1.0, 1.032, seg(t, 0.0, 3.55, easeInOutCubic));
      ctx.translate(LOGICAL_W * 0.5, LOGICAL_H * 0.5);
      ctx.scale(coverScale, coverScale);
      ctx.translate(-LOGICAL_W * 0.5, -LOGICAL_H * 0.5);

      // Central Re(s) = 1/2 Golden Meridian Beam + Breathing Zero Orbs (live from Frame 0!)
      const beamBreath = 0.86 + 0.14 * Math.sin(t * 2.4);
      const beamGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      beamGrad.addColorStop(0, "rgba(255, 226, 148, 0.0)");
      beamGrad.addColorStop(0.25, `rgba(255, 226, 148, ${(0.28 * beamBreath).toFixed(3)})`);
      beamGrad.addColorStop(0.5, `rgba(255, 232, 162, ${(0.50 * beamBreath).toFixed(3)})`);
      beamGrad.addColorStop(0.75, `rgba(255, 226, 148, ${(0.28 * beamBreath).toFixed(3)})`);
      beamGrad.addColorStop(1, "rgba(255, 226, 148, 0.0)");

      ctx.save();
      ctx.strokeStyle = beamGrad;
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.moveTo(LOGICAL_W * 0.5, 0);
      ctx.lineTo(LOGICAL_W * 0.5, LOGICAL_H);
      ctx.stroke();

      [435, 650, 845].forEach((zy, idx) => {
        const orbPulse = 0.88 + 0.12 * Math.sin(t * 2.8 + idx * 1.15);
        const rRing = (16 + pulse * 6) * orbPulse;
        const rg = ctx.createRadialGradient(LOGICAL_W * 0.5, zy, 2, LOGICAL_W * 0.5, zy, rRing * 2.2);
        rg.addColorStop(0, "rgba(255, 234, 170, 0.45)");
        rg.addColorStop(1, "rgba(255, 234, 170, 0.0)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(LOGICAL_W * 0.5, zy, rRing * 2.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // 3. Top Masthead: 2026.12.12 Breaking News Headline & Evidence Badges (full contrast from t=0.00s!)
      const mastScale = 0.74;
      const mastCenterY = 198;

      ctx.save();
      ctx.translate(LOGICAL_W * 0.5, mastCenterY);
      ctx.scale(mastScale, mastScale);
      ctx.textAlign = "center";

      // Breaking Date Pill: "● 2026.12.12 · 数学界最新热点"
      {
        ctx.save();
        const pw = 560, ph = 62;
        roundRectPath(ctx, -pw * 0.5, -168, pw, ph, 31);
        ctx.fillStyle = "rgba(222, 132, 0, 0.24)";
        ctx.fill();
        ctx.strokeStyle = "#f7b64a";
        ctx.lineWidth = 2.8;
        ctx.stroke();

        // Live pulse dot (full crisp size at t=0.00s, smoothly breathes while playing)
        const dotR = 8.5 + 2.0 * Math.sin(t * 7.5);
        ctx.fillStyle = "#ffae3d";
        ctx.beginPath();
        ctx.arc(-pw * 0.5 + 42, -137, dotR, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = `700 34px ${FONT_SANS}`;
        ctx.fillStyle = "#ffdf96";
        ctx.fillText("2026.12.12 · 数学界最新热点", 16, -125);
        ctx.restore();
      }

      // Hero Breaking Headline: "OpenAI 发布扩展黎曼猜想证明"
      {
        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
        ctx.shadowBlur = 24;
        ctx.font = `800 84px ${FONT_SANS}`;
        ctx.fillStyle = "#ffffff";
        ctx.fillText("OpenAI 发布扩展黎曼猜想证明", 0, -2);
        ctx.restore();
      }

      // Two Bold Evidence Badges with subtle rhythmic highlight pulse (0.85s->1.65s & 1.65s->2.45s)
      {
        ctx.save();
        const p1W = 446, p2W = 446, pGap = 32, pH = 66;
        const totalW = p1W + p2W + pGap;
        const x1 = -totalW * 0.5;
        const x2 = x1 + p1W + pGap;
        const py = 46;

        const g1 = Math.sin(seg(t, 0.85, 1.65) * Math.PI);
        const g2 = Math.sin(seg(t, 1.65, 2.45) * Math.PI);

        roundRectPath(ctx, x1, py, p1W, pH, 14);
        ctx.fillStyle = `rgba(230, 200, 136, ${(0.14 + 0.14 * g1).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 224, 154, ${(0.62 + 0.36 * g1).toFixed(3)})`;
        ctx.lineWidth = 2.2 + 1.0 * g1;
        ctx.stroke();
        ctx.font = `700 34px ${FONT_SANS}`;
        ctx.fillStyle = "#ffe5a2";
        ctx.fillText("~20 万行 Lean 4 代码", x1 + p1W * 0.5, py + 45);

        roundRectPath(ctx, x2, py, p2W, pH, 14);
        ctx.fillStyle = `rgba(94, 210, 178, ${(0.16 + 0.15 * g2).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(130, 245, 214, ${(0.68 + 0.30 * g2).toFixed(3)})`;
        ctx.lineWidth = 2.2 + 1.0 * g2;
        ctx.stroke();
        ctx.fillStyle = "#92fae0";
        ctx.fillText("MIT 多内核独立验证 ✓", x2 + p2W * 0.5, py + 45);
        ctx.restore();
      }
      ctx.restore();

      // 4. Center Hero Cover Question Card (full contrast from Frame 0 + champagne-gold specular sheen 0.35s->1.85s)
      {
        ctx.save();
        ctx.textAlign = "center";

        const cardW = 1360, cardH = 396;
        const cardX = (LOGICAL_W - cardW) * 0.5;
        const cardY = 442;
        roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
        const cg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
        cg.addColorStop(0, "rgba(8, 17, 16, 0.86)");
        cg.addColorStop(1, "rgba(6, 12, 12, 0.80)");
        ctx.fillStyle = cg;
        ctx.fill();

        // Subtle sweeping champagne-gold specular sheen across card glass (0.30s -> 1.80s)
        const sheenP = seg(t, 0.30, 1.80, easeInOutCubic);
        if (sheenP > 0.01 && sheenP < 0.99) {
          ctx.save();
          roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
          ctx.clip();
          const sx = cardX - 240 + sheenP * (cardW + 480);
          const sg = ctx.createLinearGradient(sx - 180, cardY, sx + 180, cardY + cardH);
          sg.addColorStop(0, "rgba(255, 228, 158, 0)");
          sg.addColorStop(0.5, "rgba(255, 228, 158, 0.085)");
          sg.addColorStop(1, "rgba(255, 228, 158, 0)");
          ctx.fillStyle = sg;
          ctx.fillRect(cardX, cardY, cardW, cardH);
          ctx.restore();
        }

        roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
        ctx.strokeStyle = "rgba(230, 200, 136, 0.46)";
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Eyebrow badge: "1 分钟看懂"
        const ebW = 280, ebH = 54;
        roundRectPath(ctx, LOGICAL_W * 0.5 - ebW * 0.5, cardY + 34, ebW, ebH, 27);
        ctx.fillStyle = "rgba(230, 200, 136, 0.22)";
        ctx.fill();
        ctx.strokeStyle = "#ffe09a";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.font = `700 34px ${FONT_SANS}`;
        ctx.fillStyle = "#ffebb4";
        ctx.fillText("1 分钟看懂", LOGICAL_W * 0.5, cardY + 73);

        // Two-line giant bold cover question (mobile 390px crystal-clear!)
        ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
        ctx.shadowBlur = 20;
        ctx.font = `800 74px ${FONT_SANS}`;
        ctx.fillStyle = "#ffffff";
        ctx.fillText("什么是黎曼猜想？", LOGICAL_W * 0.5, cardY + 194);

        ctx.fillStyle = "#ffe49e";
        ctx.fillText("这次突破究竟有多重？", LOGICAL_W * 0.5, cardY + 298);

        // Film-studio opening billing: "─── [Open-Science dot-ring] AIPOCH · OPEN-SCIENCE  PRESENTS ───"
        ctx.shadowBlur = 0;
        const by = 958;
        const cx = LOGICAL_W * 0.5;

        ctx.textAlign = "left";
        ctx.font = `700 28px ${FONT_MONO}`;
        const brandStr = "AIPOCH · OPEN-SCIENCE";
        const brandW = ctx.measureText(brandStr).width;
        ctx.font = `italic 28px ${FONT_SERIF}`;
        const presStr = "PRESENTS";
        const presW = ctx.measureText(presStr).width;

        const symR = 16;
        const symGap = 16;
        const midGap = 20;
        const totalCreditW = symR * 2 + symGap + brandW + midGap + presW;
        const startX = cx - totalCreditW * 0.5;

        const ruleGap = 28;
        const ruleLen = 110;
        const lgL = ctx.createLinearGradient(startX - ruleGap - ruleLen, by, startX - ruleGap, by);
        lgL.addColorStop(0, "rgba(232, 208, 152, 0)");
        lgL.addColorStop(1, "rgba(232, 208, 152, 0.58)");
        ctx.strokeStyle = lgL;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(startX - ruleGap - ruleLen, by - 9);
        ctx.lineTo(startX - ruleGap, by - 9);
        ctx.stroke();

        const endX = startX + totalCreditW;
        const lgR = ctx.createLinearGradient(endX + ruleGap, by, endX + ruleGap + ruleLen, by);
        lgR.addColorStop(0, "rgba(232, 208, 152, 0.58)");
        lgR.addColorStop(1, "rgba(232, 208, 152, 0)");
        ctx.strokeStyle = lgR;
        ctx.beginPath();
        ctx.moveTo(endX + ruleGap, by - 9);
        ctx.lineTo(endX + ruleGap + ruleLen, by - 9);
        ctx.stroke();

        const symX = startX + symR;
        const symY = by - 10;
        const symScale = symR * 2.15;
        ctx.fillStyle = "#f2dc9f";
        for (let d = 0; d < DATA.brand.logoDots.length; d++) {
          const dot = DATA.brand.logoDots[d];
          ctx.beginPath();
          ctx.arc(symX + dot.x * symScale, symY + dot.y * symScale, Math.max(0.85, dot.radius * symScale * 0.95), 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.font = `700 28px ${FONT_MONO}`;
        ctx.fillStyle = "#f2dc9f";
        ctx.fillText(brandStr, startX + symR * 2 + symGap, by);

        ctx.font = `italic 28px ${FONT_SERIF}`;
        ctx.fillStyle = "rgba(235, 242, 238, 0.88)";
        ctx.fillText(presStr, startX + symR * 2 + symGap + brandW + midGap, by);
        ctx.textAlign = "center";

        ctx.restore();
      }

      ctx.restore();
    }

    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // ACT 0 · VARIANT B (0.00s - 4.50s): "ZERO IGNITION" Kinetic Trailer Intro
  //   Frame 0 = poster cover (critical-strip runway + giant 黎曼猜想 title)
  //   0.90 / 1.55 / 2.20 / 2.85s: four kinetic fact slams (shake + flash + RGB split)
  //   3.40s -> 3.95s: zeros ignite along Re(s)=1/2, camera rushes toward infinity
  //   3.92s -> 4.50s: white-hot critical line tears the frame open onto the classroom
  // ---------------------------------------------------------------------------
  const IS_TRAILER_INTRO = DATA.introVariant === "B";
  const TRAILER_VPY = 720; // horizon / vanishing point (y)
  const TRAILER_K = 380; // floor projection constant: y = VPY + K / z
  const TRAILER_S = 380; // lateral projection constant: x = 960 + X * S / z
  const TRAILER_ZEROS = (function buildTrailerZeros() {
    const out = [];
    const src = (DATA.math && DATA.math.zeros24) || [];
    for (let i = 0; i < src.length; i++) out.push(Number(src[i].gamma));
    // Decorative continuation beyond the 24 stored zeros using mean zero spacing 2π / ln(γ / 2π)
    let g = out.length ? out[out.length - 1] : 14.134725;
    while (out.length < 150) {
      g += (2 * Math.PI) / Math.log(g / (2 * Math.PI));
      out.push(g);
    }
    return out;
  })();
  const TRAILER_SLAMS = [0.90, 1.55, 2.20, 2.85];
  const TRAILER_CARDS = [
    { t: 0.90, kicker: "THE CONJECTURE", big: "1859", label: "黎曼写下这个猜想", c0: "#fffaf0", c1: "#f2c45e", glow: "rgba(242, 196, 94, 0.70)" },
    { t: 1.55, kicker: "COMPUTED ZEROS", big: "10", sup: "13", label: "个零点验算 · 全部落在临界线上", c0: "#f0fffa", c1: "#4fdcb6", glow: "rgba(79, 220, 182, 0.70)" },
    { t: 2.20, kicker: "MILLENNIUM PRIZE", big: "167 年", label: "千禧难题之首 · 悬赏 100 万美元", c0: "#ffffff", c1: "#ffcf73", glow: "rgba(255, 196, 92, 0.66)" },
    { t: 2.85, kicker: "BREAKING", big: "2026.12.12", label: "数学界重磅突破", labelSize: 72, chip: "OpenAI 扩展黎曼猜想证明 · 约 20 万行 Lean 4 · MIT 验证 ✓", c0: "#fff4e0", c1: "#ff9a3c", glow: "rgba(255, 140, 50, 0.78)" },
  ];

  function trailerCamZ(t) {
    return 0.33 * t + 3.2 * Math.pow(seg(t, 0.9, 3.55), 1.4) + 11 * Math.pow(seg(t, 3.55, 4.5), 2.2);
  }
  function trailerDepth(gamma) {
    return (gamma - 14.13) * 0.30 + 1.81;
  }

  function setLetterSpacing(ctx, px) {
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${px}px`;
  }

  function drawStudioBillingAt(ctx, by, alpha) {
    if (alpha <= 0.005) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.shadowBlur = 0;
    const cx = LOGICAL_W * 0.5;
    ctx.textAlign = "left";
    ctx.font = `700 28px ${FONT_MONO}`;
    const brandStr = "AIPOCH · OPEN-SCIENCE";
    const brandW = ctx.measureText(brandStr).width;
    ctx.font = `italic 28px ${FONT_SERIF}`;
    const presStr = "PRESENTS";
    const presW = ctx.measureText(presStr).width;
    const symR = 16, symGap = 16, midGap = 20;
    const totalW = symR * 2 + symGap + brandW + midGap + presW;
    const startX = cx - totalW * 0.5;
    const ruleGap = 28, ruleLen = 110;
    const lgL = ctx.createLinearGradient(startX - ruleGap - ruleLen, by, startX - ruleGap, by);
    lgL.addColorStop(0, "rgba(232, 208, 152, 0)");
    lgL.addColorStop(1, "rgba(232, 208, 152, 0.62)");
    ctx.strokeStyle = lgL;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(startX - ruleGap - ruleLen, by - 9);
    ctx.lineTo(startX - ruleGap, by - 9);
    ctx.stroke();
    const endX = startX + totalW;
    const lgR = ctx.createLinearGradient(endX + ruleGap, by, endX + ruleGap + ruleLen, by);
    lgR.addColorStop(0, "rgba(232, 208, 152, 0.62)");
    lgR.addColorStop(1, "rgba(232, 208, 152, 0)");
    ctx.strokeStyle = lgR;
    ctx.beginPath();
    ctx.moveTo(endX + ruleGap, by - 9);
    ctx.lineTo(endX + ruleGap + ruleLen, by - 9);
    ctx.stroke();
    const symX = startX + symR, symY = by - 10, symScale = symR * 2.15;
    ctx.fillStyle = "#f2dc9f";
    for (let d = 0; d < DATA.brand.logoDots.length; d++) {
      const dot = DATA.brand.logoDots[d];
      ctx.beginPath();
      ctx.arc(symX + dot.x * symScale, symY + dot.y * symScale, Math.max(0.85, dot.radius * symScale * 0.95), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = `700 28px ${FONT_MONO}`;
    ctx.fillStyle = "#f2dc9f";
    ctx.fillText(brandStr, startX + symR * 2 + symGap, by);
    ctx.font = `italic 28px ${FONT_SERIF}`;
    ctx.fillStyle = "rgba(235, 242, 238, 0.90)";
    ctx.fillText(presStr, startX + symR * 2 + symGap + brandW + midGap, by);
    ctx.restore();
  }

  // Chromatic-split hero text (RGB ghost copies converge onto the main glyphs)
  function drawSplitText(ctx, text, x, y, split, mainFill, glow, glowBlur) {
    if (split > 0.3) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "rgba(255, 52, 92, 0.55)";
      ctx.fillText(text, x - split, y);
      ctx.fillStyle = "rgba(40, 210, 255, 0.55)";
      ctx.fillText(text, x + split, y + split * 0.18);
      ctx.restore();
    }
    ctx.save();
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = glowBlur || 36;
    }
    ctx.fillStyle = mainFill;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function renderIntroTrailerAt(ctx, t, pulse) {
    if (INTRO <= 0 || t >= INTRO + 0.05) return;
    const W = LOGICAL_W, H = LOGICAL_H, CX = W * 0.5;

    // ---- Global slam dynamics: camera shake, zoom punch & exposure flash ----
    let shx = 0, shy = 0, punch = 0, flash = 0;
    for (let k = 0; k < TRAILER_SLAMS.length; k++) {
      const s = TRAILER_SLAMS[k];
      if (t < s) continue;
      const u = t - s;
      const a = Math.exp(-u * 15);
      const amp = k === 3 ? 17 : 12;
      shx += amp * a * Math.sin(u * 97 + k);
      shy += amp * 0.7 * a * Math.cos(u * 83 + k * 2);
      punch += (k === 3 ? 0.06 : 0.042) * Math.exp(-u * 9);
      flash += (k === 3 ? 0.52 : 0.40) * Math.exp(-u * 14);
    }
    const ignite = seg(t, 3.40, 3.95, easeInOutCubic);
    const wipeP = seg(t, 3.92, INTRO, easeInOutCubic);
    const camZ = trailerCamZ(t);

    ctx.save();

    // ---- 1. Deep-space backdrop (static, never shaken -> no exposed edges) ----
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#03070a");
    sky.addColorStop(0.55, "#071512");
    sky.addColorStop(0.67, "#0d241d");
    sky.addColorStop(1, "#040908");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // ---- Camera transform (shake + punch zoom around the vanishing point) ----
    const zoom = 1 + punch + 0.018 * seg(t, 0, 0.9, easeInOutCubic);
    ctx.translate(CX + shx, TRAILER_VPY * 0.62 + shy);
    ctx.scale(zoom, zoom);
    ctx.translate(-CX, -TRAILER_VPY * 0.62);

    // Drifting starfield / gold dust above the horizon
    for (let i = 0; i < INTRO_MOTES.length; i++) {
      const m = INTRO_MOTES[i];
      const mx = ((m.x + m.vx * t * 2.2) % W + W) % W;
      const my = (((m.y * 0.66) + m.vy * t * 1.4) % TRAILER_VPY + TRAILER_VPY) % TRAILER_VPY;
      const tw = 0.30 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3.1 + m.ph));
      ctx.fillStyle = m.amber ? `rgba(246, 204, 120, ${tw.toFixed(3)})` : `rgba(130, 236, 206, ${(tw * 0.7).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // ---- 2. Light pillar rising from the vanishing point (Re(s) = 1/2 -> ∞) ----
    const pillarA = 0.20 + 0.06 * Math.sin(t * 2.6) + 0.45 * ignite;
    const pillarW = 140 + 260 * ignite;
    const pg = ctx.createLinearGradient(CX - pillarW, 0, CX + pillarW, 0);
    pg.addColorStop(0, "rgba(255, 214, 130, 0)");
    pg.addColorStop(0.5, `rgba(255, 222, 150, ${pillarA.toFixed(3)})`);
    pg.addColorStop(1, "rgba(255, 214, 130, 0)");
    ctx.fillStyle = pg;
    ctx.fillRect(CX - pillarW, -60, pillarW * 2, TRAILER_VPY + 60);
    // Thin pillar core: hidden behind cover typography, rises to the sky only as the line ignites
    const coreTop = lerp(TRAILER_VPY - 30, -60, ignite);
    const coreGrad = ctx.createLinearGradient(0, coreTop, 0, TRAILER_VPY);
    coreGrad.addColorStop(0, "rgba(255, 236, 180, 0)");
    coreGrad.addColorStop(1, `rgba(255, 236, 180, ${(0.75 + 0.25 * ignite).toFixed(3)})`);
    ctx.strokeStyle = coreGrad;
    ctx.lineWidth = 2.5 + 6 * ignite;
    ctx.beginPath();
    ctx.moveTo(CX, coreTop);
    ctx.lineTo(CX, TRAILER_VPY);
    ctx.stroke();

    // Horizon glow band
    const hz = ctx.createRadialGradient(CX, TRAILER_VPY, 10, CX, TRAILER_VPY, 760);
    hz.addColorStop(0, `rgba(255, 226, 160, ${(0.50 + 0.4 * ignite).toFixed(3)})`);
    hz.addColorStop(0.25, "rgba(94, 210, 178, 0.16)");
    hz.addColorStop(1, "rgba(94, 210, 178, 0)");
    ctx.fillStyle = hz;
    ctx.fillRect(0, TRAILER_VPY - 260, W, 520);

    // ---- 3. Critical-strip runway floor (0 < Re(s) < 1) streaming toward infinity ----
    ctx.save();
    ctx.beginPath();
    ctx.rect(-200, TRAILER_VPY, W + 400, H - TRAILER_VPY + 200);
    ctx.clip();
    const zMin = 0.42;
    const yBottom = TRAILER_VPY + TRAILER_K / zMin;
    // Strip fill between Re(s)=0 and Re(s)=1
    ctx.beginPath();
    ctx.moveTo(CX, TRAILER_VPY);
    ctx.lineTo(CX - TRAILER_S / zMin, yBottom);
    ctx.lineTo(CX + TRAILER_S / zMin, yBottom);
    ctx.closePath();
    const sf = ctx.createLinearGradient(0, TRAILER_VPY, 0, H);
    sf.addColorStop(0, "rgba(94, 210, 178, 0.30)");
    sf.addColorStop(1, "rgba(94, 210, 178, 0.06)");
    ctx.fillStyle = sf;
    ctx.fill();
    // Longitudinal grid lines (X = const)
    for (let X = -7; X <= 7; X++) {
      if (X === 0) continue;
      const edge = Math.abs(X) === 1;
      ctx.strokeStyle = edge ? "rgba(110, 236, 204, 0.70)" : `rgba(94, 210, 178, ${(0.20 - Math.abs(X) * 0.018).toFixed(3)})`;
      ctx.lineWidth = edge ? 3.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(CX, TRAILER_VPY);
      ctx.lineTo(CX + (X * TRAILER_S) / zMin, yBottom);
      ctx.stroke();
    }
    // Transverse grid lines streaming toward the camera
    const frac = camZ - Math.floor(camZ);
    for (let k = 0; k < 46; k++) {
      const z = k + 1 - frac;
      if (z < zMin) continue;
      const y = TRAILER_VPY + TRAILER_K / z;
      const halfW = (7 * TRAILER_S) / z;
      const a = clamp(0.30 / Math.sqrt(z), 0.02, 0.26);
      ctx.strokeStyle = `rgba(94, 210, 178, ${a.toFixed(3)})`;
      ctx.lineWidth = clamp(2.6 / Math.sqrt(z), 0.8, 2.6);
      ctx.beginPath();
      ctx.moveTo(CX - halfW, y);
      ctx.lineTo(CX + halfW, y);
      ctx.stroke();
    }
    // Golden critical line Re(s) = 1/2 (heats to white-hot during ignition)
    const lineW = 4 + 12 * ignite;
    ctx.save();
    ctx.shadowColor = "rgba(255, 214, 120, 0.95)";
    ctx.shadowBlur = 22 + 30 * ignite;
    const lg = ctx.createLinearGradient(0, TRAILER_VPY, 0, H);
    lg.addColorStop(0, ignite > 0.5 ? "#ffffff" : "#fff1c4");
    lg.addColorStop(0.62, ignite > 0.5 ? "#fff6dc" : "#efc062");
    lg.addColorStop(1, ignite > 0.5 ? "rgba(255, 246, 220, 0.9)" : "rgba(232, 182, 78, 0.18)");
    ctx.strokeStyle = lg;
    ctx.lineWidth = lineW;
    ctx.beginPath();
    ctx.moveTo(CX, TRAILER_VPY);
    ctx.lineTo(CX, yBottom);
    ctx.stroke();
    ctx.restore();

    // Dense "10^13" zero dust lighting up the line during the second slam onward
    const dustOn = seg(t, 1.55, 2.05, easeOutCubic);
    if (dustOn > 0.01) {
      for (let k = 0; k < 140; k++) {
        const z = 0.9 + ((k * 0.37 + 7.3 - camZ * 1.0) % 52 + 52) % 52;
        const order = k / 140;
        const on = clamp((dustOn - order * 0.6) / 0.4, 0, 1);
        if (on <= 0.01) continue;
        const y = TRAILER_VPY + TRAILER_K / z;
        const r = clamp(9 / z, 1.4, 7);
        ctx.fillStyle = `rgba(170, 255, 228, ${(0.95 * on).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(CX, y, r * 2.2, 0, Math.PI * 2);
        ctx.globalAlpha = 0.25;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(CX, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Glowing zero orbs at real stored heights γ_n (continued with mean spacing beyond n = 24)
    for (let n = TRAILER_ZEROS.length - 1; n >= 0; n--) {
      const z = trailerDepth(TRAILER_ZEROS[n]) - camZ;
      if (z < 0.36 || z > 70) continue;
      const near = seg(z, 0.36, 0.95);
      const y = TRAILER_VPY + TRAILER_K / z;
      const flare = 1 + 1.6 * ignite * clamp(1 - Math.abs(seg(t, 3.40, 3.95) - (1 - clamp(z / 30, 0, 1))) * 2.5, 0, 1);
      const r = clamp(24 / z, 1.2, 34) * (0.92 + pulse * 0.16) * flare;
      const gr = ctx.createRadialGradient(CX, y, 0, CX, y, r * 3.4);
      gr.addColorStop(0, `rgba(255, 252, 236, ${(0.98 * near).toFixed(3)})`);
      gr.addColorStop(0.28, `rgba(255, 222, 140, ${(0.75 * near).toFixed(3)})`);
      gr.addColorStop(1, "rgba(255, 200, 100, 0)");
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(CX, y, r * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore(); // end floor clip

    // "临界线 Re(s) = ½" caption riding beside the line (cover + early slams)
    const capA = 1 - seg(t, 2.9, 3.3);
    if (capA > 0.01) {
      ctx.save();
      ctx.globalAlpha = capA * 0.92;
      ctx.textAlign = "right";
      ctx.font = `700 28px ${FONT_SANS}`;
      ctx.fillStyle = "#ffe4a0";
      ctx.fillText("临界线", CX - 34, 898);
      ctx.font = `700 28px ${FONT_MONO}`;
      ctx.fillText("Re(s) = ½", CX - 34, 934);
      ctx.restore();
    }

    // Legibility vignette (dark top/center plate behind typography, bottom plate behind credit)
    const vg = ctx.createRadialGradient(CX, 400, 120, CX, 400, 900);
    vg.addColorStop(0, "rgba(2, 6, 6, 0.50)");
    vg.addColorStop(1, "rgba(2, 6, 6, 0)");
    ctx.fillStyle = vg;
    ctx.fillRect(-100, -100, W + 200, 900);
    const bv = ctx.createLinearGradient(0, 930, 0, H);
    bv.addColorStop(0, "rgba(3, 7, 7, 0)");
    bv.addColorStop(1, "rgba(3, 7, 7, 0.78)");
    ctx.fillStyle = bv;
    ctx.fillRect(-100, 930, W + 200, H - 930 + 100);

    // ---- 4. POSTER COVER typography (fully composed at Frame 0, blasts away at 0.90s) ----
    const coverExit = seg(t, 0.90, 1.02, easeInOutCubic);
    if (coverExit < 0.999) {
      const ca = 1 - coverExit;
      const cs = 1 + 0.28 * coverExit;
      ctx.save();
      ctx.globalAlpha = ca;
      ctx.translate(CX, 430);
      ctx.scale(cs, cs);
      ctx.translate(-CX, -430);
      ctx.textAlign = "center";

      // Red broadcast tag: "● BREAKING · 突发"
      ctx.font = `800 30px ${FONT_SANS}`;
      setLetterSpacing(ctx, 6);
      const tagTxt = "BREAKING · 突发";
      const tagW = ctx.measureText(tagTxt).width;
      const pw = tagW + 100, ph = 56, py = 66;
      roundRectPath(ctx, CX - pw * 0.5, py, pw, ph, 28);
      ctx.fillStyle = "rgba(214, 40, 40, 0.94)";
      ctx.fill();
      const blink = 0.45 + 0.55 * (0.5 + 0.5 * Math.cos(t * 9));
      ctx.fillStyle = `rgba(255, 255, 255, ${blink.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(CX - pw * 0.5 + 36, py + ph * 0.5, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(tagTxt, CX + 18, py + 39);
      setLetterSpacing(ctx, 0);

      // HERO 1: the news date "2026.12.12"
      ctx.font = `800 196px ${FONT_SANS}`;
      const dg = ctx.createLinearGradient(0, 190, 0, 340);
      dg.addColorStop(0, "#fff6e6");
      dg.addColorStop(0.5, "#ffc46e");
      dg.addColorStop(1, "#ff8a2a");
      ctx.save();
      ctx.shadowColor = "rgba(255, 138, 48, 0.62)";
      ctx.shadowBlur = 52;
      ctx.fillStyle = dg;
      ctx.fillText("2026.12.12", CX, 338);
      ctx.restore();

      // HERO 2: "数学界重磅突破" with travelling sheen
      ctx.font = `800 156px ${FONT_SANS}`;
      const tg = ctx.createLinearGradient(0, 372, 0, 520);
      tg.addColorStop(0, "#ffffff");
      tg.addColorStop(0.48, "#fff0c4");
      tg.addColorStop(1, "#e2a93f");
      ctx.save();
      ctx.shadowColor = "rgba(255, 200, 96, 0.50)";
      ctx.shadowBlur = 40;
      ctx.fillStyle = tg;
      ctx.fillText("数学界重磅突破", CX, 514);
      ctx.restore();
      const sheenP = -0.25 + 1.5 * seg(t, 0.12, 0.86, easeInOutCubic);
      if (sheenP > -0.2 && sheenP < 1.2) {
        const sx0 = CX - 560;
        const sh = ctx.createLinearGradient(sx0, 200, sx0 + 1120, 520);
        const p = clamp(sheenP, 0, 1);
        sh.addColorStop(clamp(p - 0.10, 0, 1), "rgba(255, 255, 255, 0)");
        sh.addColorStop(p, "rgba(255, 255, 255, 0.80)");
        sh.addColorStop(clamp(p + 0.10, 0, 1), "rgba(255, 255, 255, 0)");
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = sh;
        ctx.font = `800 196px ${FONT_SANS}`;
        ctx.fillText("2026.12.12", CX, 338);
        ctx.font = `800 156px ${FONT_SANS}`;
        ctx.fillText("数学界重磅突破", CX, 514);
        ctx.restore();
      }

      // What happened: OpenAI extended-RH proof
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
      ctx.shadowBlur = 18;
      ctx.font = `800 56px ${FONT_SANS}`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText("OpenAI 发布扩展黎曼猜想证明", CX, 600);
      ctx.restore();

      // Evidence chips
      ctx.font = `700 31px ${FONT_SANS}`;
      const c1 = "约 20 万行 Lean 4 代码";
      const c2 = "MIT 多内核独立验证 ✓";
      const w1 = ctx.measureText(c1).width + 56;
      const w2 = ctx.measureText(c2).width + 56;
      const gap = 24;
      const x1 = CX - (w1 + w2 + gap) * 0.5;
      const x2 = x1 + w1 + gap;
      const cy = 626, chh = 56;
      roundRectPath(ctx, x1, cy, w1, chh, 14);
      ctx.fillStyle = "rgba(20, 14, 6, 0.80)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 196, 100, 0.85)";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = "#ffdc93";
      ctx.fillText(c1, x1 + w1 * 0.5, cy + 39);
      roundRectPath(ctx, x2, cy, w2, chh, 14);
      ctx.fillStyle = "rgba(4, 20, 16, 0.82)";
      ctx.fill();
      ctx.strokeStyle = "rgba(110, 236, 204, 0.85)";
      ctx.stroke();
      ctx.fillStyle = "#9cf8df";
      ctx.fillText(c2, x2 + w2 * 0.5, cy + 39);

      // Broadcast bug: "1 分钟看懂"
      ctx.font = `800 30px ${FONT_SANS}`;
      const bw = ctx.measureText("1 分钟看懂").width + 44;
      roundRectPath(ctx, W - 64 - bw, 52, bw, 54, 27);
      ctx.fillStyle = "rgba(242, 196, 94, 0.95)";
      ctx.fill();
      ctx.fillStyle = "#1a1206";
      ctx.fillText("1 分钟看懂", W - 64 - bw * 0.5, 90);
      ctx.restore();

      drawStudioBillingAt(ctx, 1012, ca);
    }

    // ---- 5. Kinetic fact slams ----
    // Shockwave rings expanding from the title zone on every slam
    for (let k = 0; k < TRAILER_SLAMS.length; k++) {
      const u = t - TRAILER_SLAMS[k];
      if (u < 0 || u > 0.34) continue;
      const p = easeOutCubic(u / 0.34);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = k === 3 ? `rgba(255, 170, 90, ${(0.42 * (1 - p)).toFixed(3)})` : `rgba(255, 226, 160, ${(0.34 * (1 - p)).toFixed(3)})`;
      ctx.lineWidth = 2 + 7 * (1 - p);
      ctx.beginPath();
      ctx.ellipse(CX, 450, 300 + 1100 * p, (300 + 1100 * p) * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (let k = 0; k < TRAILER_CARDS.length; k++) {
      const c = TRAILER_CARDS[k];
      if (t < c.t) continue;
      const next = TRAILER_CARDS[k + 1];
      const exitT0 = next ? next.t - 0.07 : 3.70;
      const exitT1 = next ? next.t + 0.03 : 3.92;
      if (t > exitT1) continue;
      const u = t - c.t;
      const enter = easeOutCubic(seg(u, 0, 0.14));
      const ex = seg(t, exitT0, exitT1, easeInOutCubic);
      const alpha = enter * (1 - ex);
      if (alpha <= 0.005) continue;
      const sc = lerp(1.55, 1.0, enter) * lerp(1, next ? 0.86 : 1.35, ex);
      const split = 22 * (1 - enter) + 5 * Math.exp(-u * 7) + 16 * ex;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(CX, 470);
      ctx.scale(sc, sc);
      ctx.translate(-CX, -470);
      ctx.textAlign = "center";

      // Kicker with flanking rules
      ctx.font = `700 32px ${FONT_MONO}`;
      setLetterSpacing(ctx, 9);
      const kw = ctx.measureText(c.kicker).width;
      ctx.fillStyle = c.c1;
      ctx.fillText(c.kicker, CX + 4, 268);
      setLetterSpacing(ctx, 0);
      ctx.strokeStyle = c.c1;
      ctx.globalAlpha = alpha * 0.7;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(CX - kw * 0.5 - 70, 257);
      ctx.lineTo(CX - kw * 0.5 - 18, 257);
      ctx.moveTo(CX + kw * 0.5 + 26, 257);
      ctx.lineTo(CX + kw * 0.5 + 78, 257);
      ctx.stroke();
      ctx.globalAlpha = alpha;

      // Giant number
      const isDate = k === 3;
      ctx.font = isDate ? `800 210px ${FONT_SANS}` : `800 268px ${FONT_SANS}`;
      const ng = ctx.createLinearGradient(0, 300, 0, 520);
      ng.addColorStop(0, c.c0);
      ng.addColorStop(1, c.c1);
      if (c.sup) {
        const bigW = ctx.measureText(c.big).width;
        ctx.font = `800 124px ${FONT_SANS}`;
        const supW = ctx.measureText(c.sup).width;
        const totalW = bigW + 10 + supW;
        const bx = CX - totalW * 0.5 + bigW * 0.5;
        ctx.font = `800 268px ${FONT_SANS}`;
        drawSplitText(ctx, c.big, bx, 520, split, ng, c.glow, 48);
        ctx.font = `800 124px ${FONT_SANS}`;
        drawSplitText(ctx, c.sup, bx + bigW * 0.5 + 10 + supW * 0.5, 392, split, ng, c.glow, 36);
      } else {
        drawSplitText(ctx, c.big, CX, isDate ? 500 : 520, split, ng, c.glow, 48);
      }

      // Label
      const la = seg(u, 0.06, 0.20, easeOutCubic);
      ctx.globalAlpha = alpha * la;
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
      ctx.shadowBlur = 16;
      ctx.font = `800 ${c.labelSize || 58}px ${FONT_SANS}`;
      ctx.fillStyle = c.labelSize ? "#fff0c4" : "#ffffff";
      ctx.fillText(c.label, CX, (c.labelSize ? 618 : 626) + (1 - la) * 14);
      ctx.restore();

      if (c.chip) {
        const ca2 = seg(u, 0.16, 0.32, easeOutCubic);
        ctx.globalAlpha = alpha * ca2;
        ctx.font = `700 32px ${FONT_SANS}`;
        const cw = ctx.measureText(c.chip).width + 60;
        roundRectPath(ctx, CX - cw * 0.5, 650, cw, 60, 30);
        ctx.fillStyle = "rgba(4, 22, 18, 0.86)";
        ctx.fill();
        ctx.strokeStyle = "rgba(110, 236, 204, 0.9)";
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = "#a6fbe3";
        ctx.fillText(c.chip, CX, 691);
      }
      ctx.restore();
    }

    ctx.restore(); // end camera transform

    // ---- 6. Exposure flash on each slam (always < 1 alpha) ----
    if (flash > 0.005) {
      ctx.fillStyle = `rgba(255, 246, 226, ${Math.min(0.6, flash).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    // Ignition white bloom from the critical line
    if (ignite > 0.01 && wipeP < 0.999) {
      const bloomA = 0.42 * ignite * (1 - wipeP);
      const bg = ctx.createLinearGradient(CX - 520, 0, CX + 520, 0);
      bg.addColorStop(0, "rgba(255, 240, 200, 0)");
      bg.addColorStop(0.5, `rgba(255, 248, 228, ${bloomA.toFixed(3)})`);
      bg.addColorStop(1, "rgba(255, 240, 200, 0)");
      ctx.fillStyle = bg;
      ctx.fillRect(CX - 520, 0, 1040, H);
    }

    // ---- 7. Tear-open reveal: the white-hot critical line splits the frame onto the classroom ----
    if (wipeP > 0.0005) {
      const gapHalf = wipeP * (W * 0.5 + 60);
      const leftEdge = CX - gapHalf;
      const rightEdge = CX + gapHalf;
      ctx.clearRect(leftEdge, 0, rightEdge - leftEdge, H);
      // Translucent heat haze inside the opening (keeps every reveal frame genuinely transparent)
      const haze = ctx.createLinearGradient(leftEdge, 0, rightEdge, 0);
      const hA = 0.34 * (1 - wipeP);
      haze.addColorStop(0, `rgba(255, 236, 190, ${hA.toFixed(3)})`);
      haze.addColorStop(0.5, "rgba(255, 236, 190, 0)");
      haze.addColorStop(1, `rgba(255, 236, 190, ${hA.toFixed(3)})`);
      ctx.fillStyle = haze;
      ctx.fillRect(leftEdge, 0, rightEdge - leftEdge, H);
      // Twin blazing blades
      const bladeA = clamp((1 - wipeP * 0.8) * 0.92, 0, 0.92);
      ctx.save();
      ctx.globalAlpha = bladeA;
      ctx.shadowColor = "rgba(255, 220, 140, 1)";
      ctx.shadowBlur = 34;
      ctx.strokeStyle = "#fff4d2";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(leftEdge, 0);
      ctx.lineTo(leftEdge, H);
      ctx.moveTo(rightEdge, 0);
      ctx.lineTo(rightEdge, H);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function renderSubtitlesAt(t) {
    if (t < INTRO || t >= OUTRO_START - 0.25) {
      subBox.style.display = "none";
      return;
    }

    let activeCue = null;
    let activeWinEnd = 0;
    for (let i = 0; i < CUES_ENRICHED.length; i++) {
      const c = CUES_ENRICHED[i];
      const next = CUES_ENRICHED[i + 1];
      const winStart = i > 0 && c.start_s - CUES_ENRICHED[i - 1].end_s < 0.25 ? c.start_s - 0.01 : c.start_s - 0.06;
      const winEnd = next && next.start_s - c.end_s < 0.25 ? next.start_s - 0.01 : c.end_s + 0.12;
      if (t >= winStart && t <= winEnd) {
        activeCue = c;
        activeWinEnd = winEnd;
        break;
      }
    }

    if (!activeCue) {
      subBox.style.display = "none";
      return;
    }

    subBox.style.display = "block";
    const fadeIn = seg(t, activeCue.start_s - 0.04, activeCue.start_s + 0.09);
    const fadeOut = 1 - seg(t, activeWinEnd - 0.08, activeWinEnd);
    subLayer.style.opacity = clamp(fadeIn * fadeOut, 0, 1).toFixed(3);

    // Compute spoken character fraction driven by Whisper word timestamps
    let frac = clamp((t - activeCue.start_s) / Math.max(0.2, activeCue.dur_s), 0, 1);
    const words = activeCue.words;
    if (words && words.length >= 2) {
      let spokenCount = 0;
      for (let i = 0; i < words.length; i++) {
        if (t >= words[i].e) {
          spokenCount += 1;
        } else if (t > words[i].s) {
          spokenCount += (t - words[i].s) / Math.max(0.04, words[i].e - words[i].s);
          break;
        } else {
          break;
        }
      }
      frac = clamp(spokenCount / words.length, 0, 1);
    }

    const cn = activeCue.text_cn;
    const chars = Array.from(cn);
    const splitIdx = Math.round(frac * chars.length);
    const activeStart = Math.max(0, splitIdx - 2);

    // Insert word-joiner (\u2060) inside the final 3 characters so 1-char orphan wraps can never happen
    const tailAnchor = Math.max(0, chars.length - 3);
    function sliceJoined(from, to) {
      let out = "";
      for (let idx = from; idx < to; idx++) {
        out += chars[idx];
        if (idx >= tailAnchor && idx < chars.length - 1) out += "\u2060";
      }
      return escapeHtml(out);
    }

    const pastStr = sliceJoined(0, activeStart);
    const curStr = sliceJoined(activeStart, splitIdx);
    const restStr = sliceJoined(splitIdx, chars.length);

    const html =
      (pastStr ? `<span class="spoken">${pastStr}</span>` : "") +
      (curStr ? `<span class="spoken active-word">${curStr}</span>` : "") +
      restStr;

    if (html !== lastSubHtml) {
      subCn.innerHTML = html;
      lastSubHtml = html;
    }
    const enSafe = bindEnTail(activeCue.text_en);
    if (enSafe !== lastSubEn) {
      subEn.textContent = enSafe;
      lastSubEn = enSafe;
    }
  }

  // ---------------------------------------------------------------------------
  // ACT 6 (OUTRO_START .. duration): Official #F7F7F5 Open-Science Brand End-Card
  // Holds at 100% crisp vector clarity on the final frame (never fades to black)
  // ---------------------------------------------------------------------------
  function renderBrandEndCardAt(t) {
    if (t < OUTRO_START - 0.02) {
      ecLayer.style.opacity = "0";
      video.style.transform = "scale(1)";
      video.style.filter = "none";
      return;
    }

    const tau = Math.max(0, t - OUTRO_START); // 0.00s .. 5.00s (NO fade-out at 5.00s!)
    const veilP = seg(tau, 0.0, 0.84, easeInOutCubic);
    const blurMix = seg(tau, 0.0, 0.72, easeOutCubic);

    if (veilP < 0.999) {
      const z = 1 + 0.025 * veilP;
      const bPx = (14 * blurMix).toFixed(2);
      video.style.transform = `scale(${z.toFixed(4)})`;
      video.style.filter = `blur(${bPx}px)`;
    } else {
      video.style.transform = "scale(1.025)";
      video.style.filter = "none";
    }

    ecLayer.style.opacity = "1";
    ecPaper.style.opacity = veilP.toFixed(4);

    // 3D Particle Convergence onto official LOGO_DOTS (tau: 0.08s -> 1.92s)
    ecCtx.save();
    ecCtx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ecCtx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    const gather = seg(tau, 0.10, 1.68, easeInOutCubic);
    const partFade = seg(tau, 1.54, 1.92, easeInOutCubic);
    const partEnter = seg(tau, 0.08, 0.42, easeOutCubic);

    if (partEnter > 0.01 && partFade < 0.999) {
      const ms = tau * 1000;
      const T = easeInOutCubic(gather);
      const fadeMul = partEnter * (1 - partFade);

      for (let i = 0; i < LOGO_PARTICLES.length; i++) {
        const q = LOGO_PARTICLES[i];
        const lt = clamp(T + q.delay, 0, 1);
        const settle = lt * lt * lt;
        const travel = Math.sin(lt * Math.PI);
        const yaw = ms * 0.00038 + q.phase * 0.035;
        const pitch = Math.sin(ms * 0.00024 + q.phase) * 0.16;

        const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
        const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

        const x1 = q.sx * cosY - q.sz * sinY;
        const z1 = q.sx * sinY + q.sz * cosY;
        const ry = q.sy * cosP - z1 * sinP;
        const rz = q.sy * sinP + z1 * cosP;

        const persp = 1 + rz / (q.pcSize * 1.55);
        const depth = clamp((rz / (q.pcSize * 0.36) + 1) * 0.5, 0, 1);

        const px =
          q.cx +
          x1 * persp +
          (q.tx - x1 * persp) * lt +
          Math.cos(q.phase + ms * 0.0012) * travel * (1 - settle) * 7.5;
        const py =
          q.cy +
          ry * persp +
          (q.ty - ry * persp) * lt +
          Math.sin(q.phase + ms * 0.0014) * travel * (1 - settle) * 5.25;

        const op = clamp((0.22 + depth * 0.58 + lt * 0.20) * q.alpha * fadeMul, 0, 1);
        if (op < 0.015) continue;

        const rPx = q.r * (0.70 + depth * 0.72) * (0.85 + lt * 0.12);
        const cr = Math.round(q.cr * (1 - settle) + 17 * settle);
        const cg = Math.round(q.cg * (1 - settle) + 17 * settle);
        const cb = Math.round(q.cb * (1 - settle) + 17 * settle);

        ecCtx.fillStyle = `rgba(${cr},${cg},${cb},${op.toFixed(3)})`;
        ecCtx.beginPath();
        ecCtx.arc(px, py, rPx, 0, Math.PI * 2);
        ecCtx.fill();
      }
    }
    ecCtx.restore();

    // Cascading Eyebrow, Vector Lockup, Product Positioning, GitHub 5k+ Pill & AIPOCH Footer (all HOLD through 69.5s!)
    const eyeP = seg(tau, 1.44, 1.92, easeOutCubic);
    if (ecEyebrow) {
      ecEyebrow.style.opacity = eyeP.toFixed(4);
      ecEyebrow.style.transform = `translateY(${((1 - eyeP) * 8).toFixed(2)}px)`;
    }

    const lockOp = seg(tau, 1.52, 1.94, easeInOutCubic);
    ecLockup.style.opacity = lockOp.toFixed(4);

    const posP = seg(tau, 1.82, 2.48, easeOutCubic);
    if (ecPositioning) {
      ecPositioning.style.opacity = posP.toFixed(4);
      ecPositioning.style.transform = `translateY(${((1 - posP) * 14).toFixed(2)}px)`;
    }

    const ctaOp = seg(tau, 2.20, 2.74, easeOutCubic);
    const ctaMove = seg(tau, 2.20, 2.86, easeOutBack);
    ecPill.style.opacity = ctaOp.toFixed(4);
    ecPill.style.transform = `translateY(${((1 - clamp(ctaMove, 0, 1.08)) * 12).toFixed(2)}px)`;

    const footP = seg(tau, 2.58, 3.22, easeOutCubic);
    if (ecFooterRow) {
      ecFooterRow.style.opacity = footP.toFixed(4);
      ecFooterRow.style.transform = `translateY(${((1 - footP) * 9).toFixed(2)}px)`;
    }
  }

  // ---------------------------------------------------------------------------
  // Master Deterministic Frame Renderer: renderVisualsAt(t)
  // ---------------------------------------------------------------------------
  let hudEnabled = true;
  let scoreData = null;

  function rmsAt(t) {
    if (!scoreData || !scoreData.rms20fps) return 0.35;
    const idx = clamp(Math.floor(t * 20), 0, scoreData.rms20fps.length - 1);
    return scoreData.rms20fps[idx];
  }

  function updateUiTimeIndicators(t) {
    timecodeEl.textContent = `${t.toFixed(1).padStart(4, "0")}s / ${DATA.duration.toFixed(1)}s`;
    if (document.activeElement !== scrubber) {
      scrubber.value = t.toFixed(2);
    }
    let activeChap = DATA.chapters[0];
    for (let i = 0; i < DATA.chapters.length; i++) {
      if (t >= DATA.chapters[i].t - 0.05) activeChap = DATA.chapters[i];
    }
    chapterIndicator.textContent = activeChap.label;
    if (document.activeElement !== chapterSelect) {
      chapterSelect.value = String(activeChap.t);
    }
  }

  function renderVisualsAt(t) {
    const tc = clamp(t, 0, DATA.duration);

    // Clear 2x Retina HUD canvas
    hudCtx.save();
    hudCtx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    hudCtx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    const pulse = rmsAt(tc);
    if (tc < INTRO + 0.05) {
      if (IS_TRAILER_INTRO) renderIntroTrailerAt(hudCtx, tc, pulse);
      else renderIntroTitleAt(hudCtx, tc, pulse);
    }
    if (hudEnabled && tc >= INTRO && tc < OUTRO_START - 0.05) {
      const tBody = tc - INTRO;
      renderAct1Hud(hudCtx, tBody, pulse);
      renderAct2Hud(hudCtx, tBody, pulse);
      renderAct3Hud(hudCtx, tBody, pulse);
      renderAct4Hud(hudCtx, tBody, pulse);
      renderAct5Hud(hudCtx, tBody, pulse);
    }
    hudCtx.restore();

    renderSubtitlesAt(tc);
    renderBrandEndCardAt(tc);
    updateUiTimeIndicators(tc);
  }

  // ---------------------------------------------------------------------------
  // Audio Pipeline: Decode Embedded Dry JS VO + Synthesize Procedural 48kHz Score
  // Mixes sample-accurately into a single master <audio> WAV Blob so VO & BGM
  // NEVER drift by even 1 sample across pauses, scrubbing, or Bluetooth output.
  // ---------------------------------------------------------------------------
  const masterAudio = new Audio();
  masterAudio.preload = "auto";
  let masterBlobUrl = null;
  let bgmOnlyBlobUrl = null;
  let voBufferMono = null;

  function base64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  async function decodeDryVoiceoverPcm() {
    const ab = base64ToArrayBuffer(DATA.voBase64);
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new OfflineCtx(1, DATA.sampleRate * DATA.duration, DATA.sampleRate);
    const audioBuf = await off.decodeAudioData(ab);
    // Resample via OfflineAudioContext if browser decoded at a different rate
    if (audioBuf.sampleRate === DATA.sampleRate) {
      const ch0 = audioBuf.getChannelData(0);
      const out = new Float32Array(Math.round(DATA.sampleRate * DATA.duration));
      out.set(ch0.subarray(0, Math.min(ch0.length, out.length)));
      return out;
    }
    const src = off.createBufferSource();
    src.buffer = audioBuf;
    src.connect(off.destination);
    src.start(0);
    const rendered = await off.startRendering();
    return new Float32Array(rendered.getChannelData(0));
  }

  function rebuildMasterAudioBlob(preservePlayState) {
    if (!scoreData) return;
    const wasPlaying = preservePlayState && !masterAudio.paused;
    const curT = clamp(currentTimeS, 0, DATA.duration);

    const mode = audioModeSel.value; // "mix" | "bgm" | "vo"
    const bgmGain = mode === "vo" ? 0.0 : parseFloat(bgmGainSlider.value || "1.05");
    const voGain = mode === "bgm" ? 0.0 : 1.0;

    const N = scoreData.length;
    const mixL = new Float32Array(N);
    const mixR = new Float32Array(N);
    const sL = scoreData.left;
    const sR = scoreData.right;
    const vo = voBufferMono;

    for (let i = 0; i < N; i++) {
      const v = vo && i < vo.length ? vo[i] * voGain : 0;
      let l = v + sL[i] * bgmGain;
      let r = v + sR[i] * bgmGain;
      // Clean true-peak ceiling at +/-0.96
      if (l > 0.96) l = 0.96 + Math.tanh(l - 0.96) * 0.03;
      else if (l < -0.96) l = -0.96 + Math.tanh(l + 0.96) * 0.03;
      if (r > 0.96) r = 0.96 + Math.tanh(r - 0.96) * 0.03;
      else if (r < -0.96) r = -0.96 + Math.tanh(r + 0.96) * 0.03;
      mixL[i] = l;
      mixR[i] = r;
    }

    const blob = window.__RIEMANN_SCORE_ENGINE.encodeStereoWavBlob(mixL, mixR, DATA.sampleRate);
    const nextUrl = URL.createObjectURL(blob);
    const prevUrl = masterBlobUrl;
    masterBlobUrl = nextUrl;

    masterAudio.src = nextUrl;
    masterAudio.currentTime = curT;
    if (prevUrl) {
      setTimeout(() => URL.revokeObjectURL(prevUrl), 1500);
    }
    if (wasPlaying) {
      masterAudio.play().catch(() => {});
    }
  }

  // ---------------------------------------------------------------------------
  // Synchronized Transport Clock & Deterministic window.__frameAt(t)
  // ---------------------------------------------------------------------------
  let currentTimeS = 0;
  let isPlaying = false;
  let rafId = 0;

  function syncVideoToTime(t) {
    if (t < INTRO) {
      if (!video.paused) video.pause();
      if (Math.abs(video.currentTime) > 0.04) {
        video.currentTime = 0;
      }
      return;
    }
    const vRel = t - INTRO;
    const targetV = clamp(vRel, 0, DATA.videoDuration - 0.042);
    if (vRel >= DATA.videoDuration - 0.042) {
      if (!video.paused) video.pause();
      if (Math.abs(video.currentTime - (DATA.videoDuration - 0.042)) > 0.08) {
        video.currentTime = DATA.videoDuration - 0.042;
      }
      return;
    }
    if (isPlaying) {
      if (video.paused) {
        video.currentTime = targetV;
        video.play().catch(() => {});
      } else if (Math.abs(video.currentTime - targetV) > 0.14) {
        video.currentTime = targetV;
      }
    } else if (Math.abs(video.currentTime - targetV) > 0.02) {
      video.currentTime = targetV;
    }
  }

  function tickLoop() {
    if (!isPlaying) return;
    currentTimeS = clamp(masterAudio.currentTime, 0, DATA.duration);
    syncVideoToTime(currentTimeS);
    renderVisualsAt(currentTimeS);

    if (masterAudio.ended || currentTimeS >= DATA.duration - 0.02) {
      // Park cleanly on the final 65.0s Open-Science brand frame!
      isPlaying = false;
      currentTimeS = DATA.duration;
      video.pause();
      renderVisualsAt(DATA.duration);
      btnPlay.textContent = "↺ 重播";
      return;
    }
    rafId = requestAnimationFrame(tickLoop);
  }

  async function startPlayback() {
    if (currentTimeS >= DATA.duration - 0.05) {
      currentTimeS = 0;
    }
    masterAudio.currentTime = currentTimeS;
    const vRel = Math.max(0, currentTimeS - INTRO);
    const targetV = clamp(vRel, 0, DATA.videoDuration - 0.042);
    video.currentTime = targetV;

    try {
      await masterAudio.play();
      if (currentTimeS >= INTRO && currentTimeS < OUTRO_START - 0.05) {
        await video.play().catch(() => {});
      } else {
        video.pause();
      }
      isPlaying = true;
      playOverlay.classList.add("hidden");
      btnPlay.textContent = "⏸ 暂停";
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(tickLoop);
    } catch (err) {
      console.warn("Playback requires user gesture:", err);
    }
  }

  function pausePlayback() {
    isPlaying = false;
    cancelAnimationFrame(rafId);
    masterAudio.pause();
    video.pause();
    btnPlay.textContent = "▶ 播放";
  }

  function seekTo(t) {
    currentTimeS = clamp(t, 0, DATA.duration);
    masterAudio.currentTime = currentTimeS;
    syncVideoToTime(currentTimeS);
    renderVisualsAt(currentTimeS);
  }

  // Deterministic async frame seek for Playwright / headless Chrome verification & 4K export
  window.__frameAt = async function (t) {
    if (!IS_OVERLAY_ONLY) pausePlayback();
    const tc = clamp(Number(t) || 0, 0, DATA.duration);
    currentTimeS = tc;

    if (!IS_OVERLAY_ONLY) {
      const targetV = clamp(tc - INTRO, 0, DATA.videoDuration - 0.042);

      if (video.readyState < 2) {
        await new Promise((resolve) => {
          const onReady = () => {
            video.removeEventListener("loadeddata", onReady);
            resolve();
          };
          video.addEventListener("loadeddata", onReady);
          setTimeout(resolve, 4000);
        });
      }

      if (Math.abs(video.currentTime - targetV) > 0.008) {
        await new Promise((resolve) => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            video.removeEventListener("seeked", finish);
            resolve();
          };
          video.addEventListener("seeked", finish);
          video.currentTime = targetV;
          setTimeout(finish, 1800);
        });
      }
    }

    renderVisualsAt(tc);
    await new Promise((r) => requestAnimationFrame(() => (IS_OVERLAY_ONLY ? r() : requestAnimationFrame(r))));
    return tc;
  };

  // ---------------------------------------------------------------------------
  // UI Event Wiring
  // ---------------------------------------------------------------------------
  playOverlay.addEventListener("click", () => startPlayback());
  stageEl.addEventListener("click", (e) => {
    if (ecPill && ecPill.contains(e.target)) return;
    if (!playOverlay.classList.contains("hidden")) return;
    if (isPlaying) pausePlayback();
    else startPlayback();
  });

  btnPlay.addEventListener("click", () => {
    if (isPlaying) pausePlayback();
    else startPlayback();
  });

  btnRestart.addEventListener("click", () => {
    seekTo(0);
    startPlayback();
  });

  scrubber.addEventListener("input", () => {
    seekTo(parseFloat(scrubber.value));
  });

  chapterSelect.addEventListener("change", () => {
    seekTo(parseFloat(chapterSelect.value));
  });

  audioModeSel.addEventListener("change", () => {
    rebuildMasterAudioBlob(true);
  });

  bgmGainSlider.addEventListener("change", () => {
    rebuildMasterAudioBlob(true);
  });

  btnHud.addEventListener("click", () => {
    hudEnabled = !hudEnabled;
    btnHud.textContent = hudEnabled ? "HUD: 开" : "HUD: 关";
    renderVisualsAt(currentTimeS);
  });

  btnDlBgm.addEventListener("click", () => {
    if (!bgmOnlyBlobUrl) return;
    const a = document.createElement("a");
    a.href = bgmOnlyBlobUrl;
    a.download = `riemann-chamber-score-48khz-${DATA.duration.toFixed(1).replace(".", "p")}s.wav`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  btnFs.addEventListener("click", () => {
    const el = document.documentElement;
    if (!document.fullscreenElement) {
      (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen || function () {}).call(document);
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      if (isPlaying) pausePlayback();
      else startPlayback();
    } else if (e.code === "ArrowRight") {
      seekTo(currentTimeS + 2.0);
    } else if (e.code === "ArrowLeft") {
      seekTo(currentTimeS - 2.0);
    }
  });

  // ---------------------------------------------------------------------------
  // Bootstrap Synthesis & Initial Frame
  // ---------------------------------------------------------------------------
  async function initStage() {
    // Frame 0 (t = 0.00s) IS the crisp hero cover (for both web poster & social-media video thumbnails)
    const COVER_POSTER_T = 0.0;
    const initialPreviewT = COVER_POSTER_T;
    renderVisualsAt(initialPreviewT);
    if (IS_OVERLAY_ONLY) {
      // Skip video/audio playback decoding in RGBA overlay capture mode; keep scoreData for exact RMS visual pulse
      video.removeAttribute("src");
      try {
        video.load();
      } catch (_) {}
      scoreData = window.__RIEMANN_SCORE_ENGINE.synthesizePopularScienceScore({
        sampleRate: DATA.sampleRate,
        duration: DATA.duration,
        introDuration: INTRO,
        beats: DATA.beats,
        introStyle: IS_TRAILER_INTRO ? "trailer" : "chamber",
      });
      window.__AUDIO_STATS = scoreData.stats;
      const initT = params.has("t") ? clamp(parseFloat(params.get("t")) || 0, 0, DATA.duration) : 0;
      await window.__frameAt(initT);
      window.__READY = true;
      return;
    }

    // Allow first UI paint before running procedural PCM synthesis
    await new Promise((r) => setTimeout(r, 20));

    scoreData = window.__RIEMANN_SCORE_ENGINE.synthesizePopularScienceScore({
      sampleRate: DATA.sampleRate,
      duration: DATA.duration,
      introDuration: INTRO,
      beats: DATA.beats,
      introStyle: IS_TRAILER_INTRO ? "trailer" : "chamber",
    });
    window.__AUDIO_STATS = scoreData.stats;

    const bgmBlob = window.__RIEMANN_SCORE_ENGINE.encodeStereoWavBlob(
      scoreData.left,
      scoreData.right,
      DATA.sampleRate
    );
    bgmOnlyBlobUrl = URL.createObjectURL(bgmBlob);

    try {
      voBufferMono = await decodeDryVoiceoverPcm();
    } catch (err) {
      console.error("Voiceover decode fallback:", err);
      voBufferMono = new Float32Array(scoreData.length);
    }

    rebuildMasterAudioBlob(false);
    synthStatus.textContent = `48kHz 室内乐程序化配乐已就绪 (${scoreData.stats.synthMs}ms · Peak ${scoreData.stats.peakDbfs} dBFS)`;

    if (video.readyState < 2) {
      await new Promise((resolve) => {
        const onLoaded = () => {
          video.removeEventListener("loadeddata", onLoaded);
          resolve();
        };
        video.addEventListener("loadeddata", onLoaded);
        setTimeout(resolve, 4000);
      });
    }

    if (params.has("t")) {
      const initT = clamp(parseFloat(params.get("t")) || 0, 0, DATA.duration);
      await window.__frameAt(initT);
    } else if (IS_RENDER_MODE) {
      renderVisualsAt(0);
    } else {
      // Keep crisp 2.65s cover poster behind the Play overlay while transport starts cleanly at 0.0s
      renderVisualsAt(initialPreviewT);
      currentTimeS = 0;
      updateUiTimeIndicators(0);
    }
    window.__READY = true;
  }

  initStage();
})();
