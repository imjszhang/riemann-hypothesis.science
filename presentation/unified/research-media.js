/* 放映厅纯代码电影引擎（1920×1080 原生暗幕 · 10 种电影级数学镜头模板）。
 * 风格源自 assets/cinematic-classroom/codevideo_stage.js：深曜石松绿暗幕、暖金/翡翠发光曲线、
 * 激光锁定辉光、平滑缓动转场与高对比双语排版。100% 离线、零外部资源、支持 Agent 动态剧本热播。 */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;

  const VISUAL_TYPES = [
    'number-line-region',
    'zeros-on-line',
    'prime-staircase-waves',
    'claim-scope-compare',
    'proof-relations',
    'timeline',
    'title-card',
    'formula-spotlight',
    'spacing-gue',
    'takeaway-card'
  ];

  const STATUS_COLORS = {
    'author-declaration': '#f0c46c',
    'preprint': '#f0c46c',
    'formal-proof': '#63dfb4',
    'external-check': '#72c8f5',
    'missing': '#ef8466',
    'not-run': '#9aa8a1',
    'project-run': '#63dfb4'
  };
  const STATUS_LABELS = window.ClassroomI18n.table(() => ({
    'author-declaration': uiText('cinema.claim'),
    'preprint': uiText('cinema.preprint'),
    'formal-proof': uiText('cinema.formal'),
    'external-check': uiText('cinema.external'),
    'missing': uiText('cinema.missing'),
    'not-run': uiText('cinema.notRun'),
    'project-run': uiText('cinema.computed'),
    'project-not-run': uiText('archives.notRun'),
    'published': uiText('archives.published')
  }));

  // Only translate known status codes. Free-form notes belong to the film's author.
  function evidenceLabel(value) {
    return Object.hasOwn(STATUS_LABELS, value) ? STATUS_LABELS[value] : value;
  }

  const FONT_SANS = '"PingFang SC","Hiragino Sans GB",-apple-system,"Noto Sans SC",sans-serif';
  const FONT_SERIF = '"Songti SC","Noto Serif SC",Georgia,serif';
  const FONT_MONO = 'ui-monospace,SFMono-Regular,Menlo,Monaco,monospace';

  const LW = 1920;
  const LH = 1080;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { const u = clamp(t, 0, 1); return 1 - Math.pow(1 - u, 3); }
  function easeInOutCubic(t) { const u = clamp(t, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function easeOutBack(t, s = 1.2) { const u = clamp(t, 0, 1) - 1; return 1 + u * u * ((s + 1) * u + s); }
  function seg(t, a, b, fn) { if (b <= a) return t >= b ? 1 : 0; const r = clamp((t - a) / (b - a), 0, 1); return fn ? fn(r) : r; }
  function font(size, weight = 400, family = FONT_SANS) { return `${weight} ${size}px ${family}`; }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function roundRect(g, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function wrapLines(g, text, maxW, maxLines = 4) {
    // Keep Latin words intact. Han text may break at individual characters.
    const tokens = String(text || '').match(/[A-Za-zÀ-ž0-9⁄/._’'-]+|\n|./gu) || [];
    const lines = [];
    let line = '';
    for (const token of tokens) {
      if (lines.length < maxLines - 1 &&
          (token === '\n' || (line.trim() && g.measureText(line + token).width > maxW))) {
        lines.push(line.trimEnd());
        line = '';
      }
      if (token === '\n') continue;
      if (line || token.trim()) line += token;
    }
    if (line) lines.push(line.trimEnd());
    return lines;
  }

  function drawWrapped(g, text, x, y, maxW, lineH, maxLines = 3) {
    const lines = wrapLines(g, text, maxW, maxLines);
    lines.forEach((l, i) => g.fillText(l, x, y + i * lineH, maxW));
    return lines.length;
  }

  function drawGlassCard(g, x, y, w, h, r = 22, opts = {}) {
    roundRect(g, x, y, w, h, r);
    const fill = g.createLinearGradient(x, y, x, y + h);
    fill.addColorStop(0, opts.bgTop || 'rgba(18, 42, 34, 0.78)');
    fill.addColorStop(1, opts.bgBot || 'rgba(9, 24, 19, 0.86)');
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = opts.border || 'rgba(232, 194, 119, 0.30)';
    g.lineWidth = opts.lineWidth || 2;
    g.stroke();
  }

  function drawBadge(g, text, x, y, color = '#f0c46c', align = 'left') {
    g.save();
    g.font = font(22, 600, FONT_SANS);
    const available = align === 'right' ? x : align === 'left' ? LW - x : 2 * Math.min(x, LW - x);
    const tw = Math.min(g.measureText(text).width, Math.max(40, available - 172));
    const bw = tw + 36, bh = 42;
    const bx = align === 'right' ? x - bw : align === 'center' ? x - bw / 2 : x;
    roundRect(g, bx, y, bw, bh, 21);
    g.fillStyle = 'rgba(10, 26, 20, 0.86)';
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, bx + bw / 2, y + bh / 2 + 1, tw);
    g.restore();
  }

  function drawCinemaBackdrop(g, pAnim, shotIndex = 0) {
    // Deep obsidian-pine radial stage gradient
    const bg = g.createRadialGradient(LW * 0.52, LH * 0.44, 60, LW * 0.5, LH * 0.5, LW * 0.72);
    bg.addColorStop(0, '#123227');
    bg.addColorStop(0.52, '#091b14');
    bg.addColorStop(1, '#030a08');
    g.fillStyle = bg;
    g.fillRect(0, 0, LW, LH);

    // Subtle glowing emerald coordinate grid
    g.save();
    g.strokeStyle = 'rgba(112, 208, 174, 0.055)';
    g.lineWidth = 1.5;
    for (let x = 96; x < LW; x += 96) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, LH); g.stroke();
    }
    for (let y = 90; y < LH; y += 90) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(LW, y); g.stroke();
    }
    g.restore();

    // Deterministic drifting golden dust motes
    const rnd = mulberry32(1859 + shotIndex * 97);
    g.save();
    for (let i = 0; i < 42; i++) {
      const mx = rnd() * LW;
      const baseY = rnd() * LH;
      const drift = (pAnim * 48 + i * 19) % 120;
      const my = (baseY - drift + LH) % LH;
      const r = 1.4 + rnd() * 2.6;
      const alpha = (0.10 + rnd() * 0.28) * (0.65 + 0.35 * Math.sin(pAnim * Math.PI * 2 + i));
      g.fillStyle = i % 3 === 0 ? `rgba(110, 224, 184, ${alpha})` : `rgba(246, 210, 130, ${alpha})`;
      g.beginPath(); g.arc(mx, my, r, 0, Math.PI * 2); g.fill();
    }
    g.restore();

    // Soft spotlight vignette
    const vig = g.createRadialGradient(LW / 2, LH / 2, LH * 0.34, LW / 2, LH / 2, LW * 0.66);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.48)');
    g.fillStyle = vig;
    g.fillRect(0, 0, LW, LH);

    // Double brass hairline cinema frame + corner ticks
    g.strokeStyle = 'rgba(232, 194, 119, 0.24)';
    g.lineWidth = 2;
    g.strokeRect(36, 30, LW - 72, LH - 60);
    g.strokeStyle = 'rgba(232, 194, 119, 0.62)';
    g.lineWidth = 3.5;
    const t = 28;
    const corners = [[36, 30, 1, 1], [LW - 36, 30, -1, 1], [36, LH - 30, 1, -1], [LW - 36, LH - 30, -1, -1]];
    for (const [cx, cy, dx, dy] of corners) {
      g.beginPath(); g.moveTo(cx, cy + dy * t); g.lineTo(cx, cy); g.lineTo(cx + dx * t, cy); g.stroke();
    }
  }

  function autoTitleFor(shot) {
    const v = shot.visual || {};
    const p = v.params || {};
    if (shot.title) return shot.title;
    if (p.title) return p.title;
    if (p.label) return p.label;
    const map = {
      'number-line-region': uiText('cinema.strip'),
      'zeros-on-line': uiText('cinema.line'),
      'prime-staircase-waves': uiText('cinema.waves'),
      'claim-scope-compare': uiText('cinema.scope'),
      'proof-relations': uiText('cinema.relations'),
      'timeline': uiText('cinema.timeline'),
      'title-card': uiText('cinema.title'),
      'formula-spotlight': uiText('cinema.formula'),
      'spacing-gue': uiText('cinema.gaps'),
      'takeaway-card': uiText('cinema.takeaways')
    };
    return map[v.type] || uiText('cinema.short');
  }

  // The full title is already shown by the player and the export layout.
  // Keep repeated labels legible when a personal film has a very long title.
  function filmLabel(g, title, width, fallback) {
    return title && g.measureText(title).width <= width ? title : fallback;
  }

  function drawCinemaHeader(g, shot, ctx, alpha) {
    const shotNo = Number.isInteger(ctx.shotIndex) ? ctx.shotIndex + 1 : null;
    const totalShots = Number.isInteger(ctx.totalShots) ? ctx.totalShots : null;
    const tag = shotNo && totalShots
      ? uiText('cinema.shotLabel', String(shotNo).padStart(2, '0'), String(totalShots).padStart(2, '0'))
      : uiText('cinema.screenLabel');
    const title = autoTitleFor(shot);

    g.save();
    g.globalAlpha = alpha;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.font = font(22, 700, FONT_MONO);
    g.fillStyle = '#e8c277';
    g.fillText(tag, 86, 98);
    const tagW = g.measureText(tag).width;
    g.fillStyle = 'rgba(232, 194, 119, 0.45)';
    g.fillText(' · ', 86 + tagW, 98);
    const ev = evidenceLabel(shot.evidenceStatus || ctx.evidenceStatus);
    g.font = font(22, 600, FONT_SANS);
    const labelWidth = LW - tagW - 202 - (ev ? g.measureText(ev).width + 60 : 0);
    g.font = font(23, 500, FONT_SANS);
    g.fillStyle = '#9dd8c2';
    const kicker = shot.kicker || filmLabel(g, ctx.filmTitle, labelWidth, uiText('common.title'));
    if (labelWidth > 0) g.fillText(kicker, 86 + tagW + 30, 98, labelWidth);

    g.font = font(48, 700, FONT_SERIF);
    g.fillStyle = '#faf6e8';
    g.fillText(title, 86, 158, LW - 172);

    // Thin emerald-brass divider line under header
    const divGrad = g.createLinearGradient(86, 182, LW - 86, 182);
    divGrad.addColorStop(0, 'rgba(232, 194, 119, 0.65)');
    divGrad.addColorStop(0.55, 'rgba(99, 223, 180, 0.25)');
    divGrad.addColorStop(1, 'rgba(99, 223, 180, 0)');
    g.strokeStyle = divGrad;
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(86, 182); g.lineTo(LW - 86, 182); g.stroke();

    if (ev) drawBadge(g, ev, LW - 86, 72, '#e8c277', 'right');
    g.restore();
  }

  function drawCinemaFooter(g, shot, rawProgress, ctx) {
    // Bottom subtle source badge + luminous progress rail
    g.save();
    g.fillStyle = 'rgba(186, 214, 202, 0.68)';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const note = shot.footerNote || uiText('cinema.limit');
    g.font = font(20, 500, FONT_SANS);
    const noteWidth = Math.min(g.measureText(note).width, (LW - 200) * 0.55);
    g.font = font(20, 500, FONT_MONO);
    const srcWidth = LW - 200 - noteWidth;
    const srcText = shot.sourceRef ? uiText('cinema.refLabel', shot.sourceRef) : filmLabel(g, ctx.filmTitle, srcWidth, '');
    if (srcText) g.fillText(srcText, 86, LH - 64, srcWidth);

    g.font = font(20, 500, FONT_SANS);
    g.fillStyle = 'rgba(242, 178, 128, 0.72)';
    g.textAlign = 'right';
    g.fillText(note, LW - 86, LH - 64, noteWidth);

    // Progress bar rail
    g.fillStyle = 'rgba(255, 255, 255, 0.12)';
    g.fillRect(86, LH - 46, LW - 172, 6);
    const pw = (LW - 172) * clamp(rawProgress, 0, 1);
    const pg = g.createLinearGradient(86, 0, 86 + Math.max(10, pw), 0);
    pg.addColorStop(0, '#63dfb4');
    pg.addColorStop(1, '#ffe29c');
    g.fillStyle = pg;
    g.fillRect(86, LH - 46, pw, 6);
    g.restore();
  }

  // ── 10 Luminous Code-Video Scene Renderers (logical 1920 × 1080) ──

  function renderNumberLineRegion(g, p, t, title, cue) {
    const example = cue === 'hypothetical-zero';
    drawGlassCard(g, 86, 214, LW - 172, 740, 26);
    const smin = Number.isFinite(p.sigmaMin) ? p.sigmaMin : 0;
    const smax = Number.isFinite(p.sigmaMax) ? p.sigmaMax : 1;
    const x0 = 210, x1 = LW - 210, yTop = 300, yBot = 815;
    const xOf = s => x0 + ((s - smin) / (smax - smin)) * (x1 - x0);

    // Critical strip glow fill
    const sg = g.createLinearGradient(xOf(0), yTop, xOf(1), yTop);
    sg.addColorStop(0, 'rgba(99, 223, 180, 0.08)');
    sg.addColorStop(0.5, 'rgba(232, 194, 119, 0.16)');
    sg.addColorStop(1, 'rgba(99, 223, 180, 0.10)');
    g.fillStyle = sg;
    g.fillRect(xOf(0), yTop, xOf(1) - xOf(0), yBot - yTop);

    // Gold marks the region left open by the bound. Green marks the zero-free region.
    if (Array.isArray(p.highlightRegion)) {
      const [a, b] = p.highlightRegion;
      const pulse = 0.22 + 0.10 * Math.sin(t * Math.PI * 2);
      const grow = seg(t, 0.05, 0.45, easeOutCubic);
      const rx = xOf(a), rw = (xOf(b) - xOf(a)) * grow;
      g.fillStyle = example ? 'rgba(232, 194, 119, 0.10)' : `rgba(99, 223, 180, ${pulse})`;
      g.fillRect(rx, yTop, rw, yBot - yTop);
      g.strokeStyle = example ? '#e8c277' : '#63dfb4';
      g.lineWidth = 3.5;
      g.strokeRect(rx, yTop, rw, yBot - yTop);
    }

    // Outer boundary dashed walls
    g.setLineDash([12, 10]);
    g.strokeStyle = 'rgba(196, 220, 210, 0.42)';
    g.lineWidth = 3;
    for (const s of [0, 1]) {
      g.beginPath(); g.moveTo(xOf(s), yTop); g.lineTo(xOf(s), yBot); g.stroke();
    }
    g.setLineDash([]);

    // Re(s) = 1/2 laser line
    const laserGrow = seg(t, 0, 0.35, easeInOutCubic);
    const xHalf = xOf(0.5);
    g.save();
    g.shadowColor = 'rgba(242, 134, 102, 0.92)';
    g.shadowBlur = 24;
    g.strokeStyle = '#f28c6e';
    g.lineWidth = 6.5;
    g.beginPath();
    g.moveTo(xHalf, yBot);
    g.lineTo(xHalf, lerp(yBot, yTop, laserGrow));
    g.stroke();
    g.restore();

    // Example glowing zeros on 1/2
    const zPos = [0.16, 0.31, 0.47, 0.64, 0.80];
    zPos.forEach((f, idx) => {
      const a = seg(t, 0.2 + idx * 0.07, 0.45 + idx * 0.07, easeOutBack);
      if (a <= 0) return;
      const zy = lerp(yBot, yTop, f);
      g.save();
      g.shadowColor = '#ffe29c'; g.shadowBlur = 18;
      g.fillStyle = '#ffe29c';
      g.beginPath(); g.arc(xHalf, zy, 9.5 * clamp(a, 0, 1.15), 0, Math.PI * 2); g.fill();
      g.restore();
    });

    // Optional boundary (e.g. 7/8)
    if (Number.isFinite(p.boundary)) {
      const bx = xOf(p.boundary);
      g.save();
      g.setLineDash([14, 10]);
      g.strokeStyle = '#ffe29c';
      g.lineWidth = 4.5;
      g.beginPath(); g.moveTo(bx, yTop - 16); g.lineTo(bx, yBot + 10); g.stroke();
      g.setLineDash([]);
      g.restore();
      drawBadge(g, uiText('cinema.boundary', p.boundary === 0.875 ? '7/8' : p.boundary), bx - 16, yTop + 26, '#ffe29c', 'right');
    }

    drawBadge(g, uiText('cinema.critical'), xHalf - 20, yTop + 26, '#f28c6e', 'right');

    if (example) {
      // Keep the thought experiment distinct from the filled dots on the line.
      const x = xOf(0.75), y = (yTop + yBot) / 2 - 24;
      g.save();
      g.strokeStyle = '#ffe29c';
      g.lineWidth = 3;
      g.setLineDash([9, 7]);
      g.beginPath(); g.moveTo(x, y + 42); g.lineTo(x, yBot); g.stroke();
      g.beginPath(); g.arc(x, y, 40, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      g.textBaseline = 'middle'; g.textAlign = 'center';
      g.font = font(50, 700, FONT_SANS);
      g.fillStyle = '#ffe29c';
      g.fillText('?', x, y);
      drawBadge(g, uiText('cinema.hypothetical'), x, y + 62, '#ffe29c', 'center');
      g.restore();
    }

    // Bottom axis & ticks
    g.strokeStyle = 'rgba(232, 194, 119, 0.72)';
    g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(x0 - 40, yBot); g.lineTo(x1 + 40, yBot); g.stroke();
    g.textAlign = 'center';
    g.textBaseline = 'top';
    const ticks = [0, 0.5, 1];
    if (Number.isFinite(p.boundary) && !ticks.includes(p.boundary)) ticks.push(p.boundary);
    if (example) ticks.push(0.75);
    for (const v of ticks) {
      if (v < smin || v > smax) continue;
      const vx = xOf(v);
      g.strokeStyle = v === 0.5 ? '#f28c6e' : v === 0.875 ? '#ffe29c' : 'rgba(232,194,119,0.65)';
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(vx, yBot - 10); g.lineTo(vx, yBot + 12); g.stroke();
      g.font = font(34, 700, FONT_MONO);
      g.fillStyle = v === 0.5 ? '#ffb099' : v === 0.875 ? '#ffe29c' : '#faf6e8';
      g.fillText(v === 0.5 ? '1/2' : v === 0.875 ? '7/8' : v === 0.75 ? '3/4' : String(v), vx, yBot + 24);
    }

    // Sweeping vertical scanner beam
    const sx = lerp(x0, x1, (t * 0.7 + 0.15) % 1);
    const beam = g.createLinearGradient(sx - 30, 0, sx + 30, 0);
    beam.addColorStop(0, 'rgba(99,223,180,0)');
    beam.addColorStop(0.5, 'rgba(99,223,180,0.16)');
    beam.addColorStop(1, 'rgba(99,223,180,0)');
    g.fillStyle = beam;
    g.fillRect(sx - 30, yTop, 60, yBot - yTop);

    // The header already uses the region label when there is no separate title.
    if (p.label && p.label !== title) {
      g.font = font(28, 600, FONT_SANS);
      g.fillStyle = '#d8efe5';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(p.label, LW / 2, 261, LW - 232);
    }
  }

  function renderZerosOnLine(g, p, t, ctx) {
    const count = Math.max(1, Math.min(100, Number(p.count) || 20));
    const zeros = (ctx.zeros100 || []).map(z => z.gamma).slice(0, count);
    // Round the scale up to leave space above the highest marker.
    const maxH = Math.max(20, Math.ceil((zeros.at(-1) || 30) * 1.08 / 20) * 20);

    // Left main critical strip stage
    drawGlassCard(g, 86, 214, 1180, 740, 26);
    const cx = 676, yTop = 290, yBot = 890;
    const stripW = 680;
    const sg = g.createLinearGradient(cx - stripW / 2, 0, cx + stripW / 2, 0);
    sg.addColorStop(0, 'rgba(99,223,180,0.03)');
    sg.addColorStop(0.5, 'rgba(232,194,119,0.14)');
    sg.addColorStop(1, 'rgba(99,223,180,0.03)');
    g.fillStyle = sg;
    g.fillRect(cx - stripW / 2, yTop, stripW, yBot - yTop);

    // Horizontal height grid lines
    g.font = font(24, 500, FONT_MONO);
    for (let k = 0; k <= 4; k++) {
      const hVal = (maxH * k) / 4;
      const gy = lerp(yBot, yTop, k / 4);
      g.strokeStyle = 'rgba(186, 218, 206, 0.18)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx - stripW / 2 - 14, gy); g.lineTo(cx + stripW / 2 + 14, gy); g.stroke();
      g.fillStyle = 'rgba(196, 224, 212, 0.72)';
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      g.fillText(`t=${hVal.toFixed(0)}`, cx - stripW / 2 - 28, gy);
    }

    // Glowing Re(s) = 1/2 laser line
    g.save();
    g.shadowColor = 'rgba(242, 134, 102, 0.9)';
    g.shadowBlur = 22;
    g.strokeStyle = '#f28c6e';
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(cx, yBot); g.lineTo(cx, yTop - 16); g.stroke();
    g.restore();

    drawBadge(g, p.label || 'Re(s) = 1/2', cx, yTop - 52, '#ffe29c', 'center');

    // Illuminated glowing zero orbs
    const shown = Math.min(zeros.length, Math.max(1, Math.ceil(t * zeros.length)));
    const yOf = h => yBot - (h / maxH) * (yBot - yTop);
    const activeY = shown ? yOf(zeros[shown - 1]) : 0;
    let previousLabelY = Infinity;
    for (let i = 0; i < shown; i++) {
      const yy = yOf(zeros[i]);
      const isLast = i === shown - 1;
      g.save();
      g.shadowColor = isLast ? '#63dfb4' : '#ffe29c';
      g.shadowBlur = isLast ? 26 : 14;
      g.fillStyle = isLast ? '#9ef5d6' : '#ffe29c';
      g.beginPath(); g.arc(cx, yy, isLast ? 13 : 8.5, 0, Math.PI * 2); g.fill();
      g.restore();
      if (isLast) {
        g.strokeStyle = 'rgba(99, 223, 180, 0.52)';
        g.lineWidth = 3;
        g.beginPath(); g.arc(cx, yy, 24 + 8 * Math.sin(t * Math.PI * 4), 0, Math.PI * 2); g.stroke();
      }
      // Show every dot, reserving space for the active height as the chart fills.
      if (isLast || (previousLabelY - yy >= 52 && yy - activeY >= 46)) {
        previousLabelY = yy;
        g.font = font(24, isLast ? 700 : 500, FONT_MONO);
        g.fillStyle = isLast ? '#faf6e8' : 'rgba(220, 238, 230, 0.72)';
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText(`γ${i + 1} ≈ ${zeros[i].toFixed(2)}`, cx + 44, yy);
      }
    }

    // Right live telemetry card
    drawGlassCard(g, 1300, 214, 534, 740, 26, { border: 'rgba(99, 223, 180, 0.34)' });
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.font = font(22, 600, FONT_MONO);
    g.fillStyle = '#63dfb4';
    g.fillText(uiText('cinema.telemetry'), 1352, 290);

    g.font = font(96, 700, FONT_MONO);
    g.fillStyle = '#ffe29c';
    g.fillText(`${shown}`, 1352, 412);
    g.font = font(34, 500, FONT_SANS);
    g.fillStyle = '#b7d4c8';
    g.fillText(uiText('cinema.count', zeros.length), 1352, 466);

    const lastG = zeros[shown - 1] || 0;
    const prevG = shown > 1 ? zeros[shown - 2] : 0;
    const rows = [
      [uiText('cinema.height'), lastG.toFixed(6)],
      [uiText('cinema.gap'), shown > 1 ? (lastG - prevG).toFixed(4) : '—'],
      [uiText('cinema.real'), uiText('cinema.byDesign')]
    ];
    rows.forEach(([k, val], idx) => {
      const ry = 532 + idx * 108;
      drawGlassCard(g, 1344, ry, 446, 88, 16, { bgTop: 'rgba(10, 28, 22, 0.72)', border: 'rgba(232,194,119,0.22)' });
      g.font = font(21, 500, FONT_SANS);
      g.fillStyle = '#9ac0b0';
      g.fillText(k, 1372, ry + 34);
      g.font = font(30, 700, FONT_MONO);
      g.fillStyle = '#faf6e8';
      g.fillText(val, 1372, ry + 72);
    });

    g.font = font(21, 500, FONT_SANS);
    g.fillStyle = '#f2a486';
    drawWrapped(g, uiText('cinema.warning'), 1352, 886, 430, 32, 2);
  }

  function renderPrimeStaircaseWaves(g, p, t, ctx) {
    drawGlassCard(g, 86, 214, LW - 172, 740, 26);
    const maxX = Math.max(10, Number(p.maxX) || 60);
    const targetK = Math.max(1, Math.min(100, Number(p.zeroCount) || 50));
    const K = Math.max(0, Math.min(targetK, Math.round(targetK * t)));
    const math = ctx.math || (typeof window !== 'undefined' && window.ResearchTools && window.ResearchTools.math);
    const px0 = 190, px1 = LW - 160, py0 = 860, py1 = 310;

    if (math) {
      const xs = new Float64Array(320);
      for (let i = 0; i < xs.length; i++) xs[i] = 2.04 + ((maxX - 2.04) * i) / 319;
      const exact = math.computePsiExact(xs, maxX).psi;
      const approx = math.computePsiExplicit(xs, (ctx.zeros100 || []).map(z => z.gamma), K);
      const yMax = Math.max(...exact, ...approx, 5) * 1.08;
      const xOf = x => px0 + ((x - 2) / (maxX - 2)) * (px1 - px0);
      const yOf = y => py0 - (y / yMax) * (py0 - py1);

      // Axes & subtle grid
      g.strokeStyle = 'rgba(186,218,206,0.16)'; g.lineWidth = 2;
      for (let i = 0; i <= 4; i++) {
        const yv = (yMax * i) / 4;
        const yy = yOf(yv);
        g.beginPath(); g.moveTo(px0, yy); g.lineTo(px1, yy); g.stroke();
        g.font = font(22, 500, FONT_MONO); g.fillStyle = '#9ac0b0'; g.textAlign = 'right'; g.textBaseline = 'middle';
        g.fillText(yv.toFixed(0), px0 - 20, yy);
      }
      g.strokeStyle = 'rgba(232,194,119,0.55)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(px0, py0); g.lineTo(px1, py0); g.moveTo(px0, py1); g.lineTo(px0, py0); g.stroke();

      // Exact prime staircase ψ(x) in luminous ivory
      g.strokeStyle = '#faf6e8'; g.lineWidth = 4.2;
      g.beginPath();
      exact.forEach((v, i) => i ? g.lineTo(xOf(xs[i]), yOf(v)) : g.moveTo(xOf(xs[i]), yOf(v)));
      g.stroke();

      // Explicit formula wave sum in glowing golden amber
      g.save();
      g.shadowColor = 'rgba(255, 212, 118, 0.85)'; g.shadowBlur = 16;
      g.strokeStyle = '#ffd573'; g.lineWidth = 4.2;
      g.beginPath();
      approx.forEach((v, i) => i ? g.lineTo(xOf(xs[i]), yOf(v)) : g.moveTo(xOf(xs[i]), yOf(v)));
      g.stroke();
      g.restore();
    }

    drawBadge(g, uiText('cinema.k', K), 190, 240, '#ffe29c', 'left');
    drawBadge(g, uiText('cinema.exact'), LW - 500, 240, '#faf6e8', 'right');
    drawBadge(g, uiText('cinema.truncated'), LW - 160, 240, '#ffd573', 'right');
  }

  function renderClaimScopeCompare(g, p, t) {
    const items = Array.isArray(p.items) ? p.items.slice(0, 4) : [];
    const totalH = 720, gap = 24;
    const cardH = (totalH - gap * (Math.max(1, items.length) - 1)) / Math.max(1, items.length);
    const maxV = Math.max(1, ...items.filter(x => x.kind === 'bar').map(x => Number(x.value) || 1));

    items.forEach((it, idx) => {
      const a = seg(t, idx * 0.12, idx * 0.12 + 0.32, easeOutCubic);
      const cy = 224 + idx * (cardH + gap);
      g.save();
      g.globalAlpha = clamp(a, 0.15, 1);
      drawGlassCard(g, 86, cy, LW - 172, cardH, 22);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.font = font(30, 700, FONT_SERIF);
      g.fillStyle = '#faf6e8';
      g.fillText(String(it.label || ''), 132, cy + 50);

      if (it.kind === 'bar') {
        const bx = 132, bwMax = LW - 460;
        const w = Math.max(16, (Number(it.value) / maxV) * bwMax * a);
        const by = cy + cardH * 0.50;
        g.fillStyle = 'rgba(255,255,255,0.08)';
        roundRect(g, bx, by, bwMax, 28, 14); g.fill();
        g.fillStyle = idx === 0 ? '#f28c6e' : '#63dfb4';
        roundRect(g, bx, by, w, 28, 14); g.fill();
        g.font = font(28, 700, FONT_MONO);
        g.fillStyle = '#ffe29c';
        g.fillText(Number(it.value).toLocaleString(window.ClassroomI18n.locale), bx + w + 24, by + 23);
      } else {
        const x0 = 140, x1 = LW - 140, yLine = cy + cardH * 0.56;
        const xOf = s => x0 + s * (x1 - x0);
        g.strokeStyle = 'rgba(200,224,214,0.45)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x0, yLine); g.lineTo(x1, yLine); g.stroke();
        for (const tick of (items.some(item => item.kind === 'half-plane') ? [0, 0.5, 0.875, 1] : [0, 0.5, 1])) {
          g.strokeStyle = 'rgba(200,224,214,0.45)'; g.lineWidth = 2.5;
          g.beginPath(); g.moveTo(xOf(tick), yLine - 10); g.lineTo(xOf(tick), yLine + 10); g.stroke();
          g.font = font(20, 600, FONT_MONO); g.fillStyle = '#9ac0b0'; g.textAlign = 'center';
          g.fillText(tick === 0.5 ? '1/2' : tick === 0.875 ? '7/8' : String(tick), xOf(tick), yLine + Math.min(66, cardH * 0.24));
        }
        if (it.kind === 'half-plane') {
          const from = Number(it.from) || 0, to = Number(it.to) || 1;
          const rx = xOf(from), rw = (xOf(to) - xOf(from)) * a;
          g.fillStyle = 'rgba(240, 196, 108, 0.30)';
          g.fillRect(rx, yLine - 28, rw, 56);
          g.setLineDash([8, 6]); g.strokeStyle = '#ffe29c'; g.lineWidth = 4;
          g.beginPath(); g.moveTo(rx, yLine - 34); g.lineTo(rx, yLine + 34); g.stroke(); g.setLineDash([]);
        } else {
          const at = Number.isFinite(it.at) ? it.at : 0.5;
          g.save();
          g.shadowColor = '#f28c6e'; g.shadowBlur = 18;
          g.strokeStyle = '#f28c6e'; g.lineWidth = 9;
          g.beginPath(); g.moveTo(xOf(at), yLine - 36); g.lineTo(xOf(at), yLine + 36); g.stroke();
          g.restore();
        }
      }
      if (it.note) {
        g.textAlign = 'left'; g.font = font(22, 400, FONT_SANS); g.fillStyle = '#a8c8ba';
        g.fillText(String(it.note), 132, cy + cardH - 22, LW - 264);
      }
      g.restore();
    });
  }

  function renderProofRelations(g, p, t, cue) {
    drawGlassCard(g, 86, 214, LW - 172, 740, 26);
    const nodes = Array.isArray(p.nodes) ? p.nodes.slice(0, 6) : [];
    const edges = Array.isArray(p.edges) ? p.edges : [];
    const cols = Math.min(nodes.length || 1, 4);
    const rows = Math.ceil((nodes.length || 1) / cols);
    const pos = new Map();
    nodes.forEach((n, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      pos.set(n.id, {
        x: 190 + (c + 0.5) * ((LW - 380) / cols),
        y: 340 + (r + 0.5) * (460 / Math.max(1, rows))
      });
    });

    const shown = Math.max(1, Math.ceil(t * Math.max(1, nodes.length)));
    for (const e of edges) {
      const a = pos.get(e.from), b = pos.get(e.to);
      if (!a || !b) continue;
      g.save();
      g.strokeStyle = e.dashed ? '#ef8466' : 'rgba(114, 200, 245, 0.72)';
      g.lineWidth = 4;
      if (e.dashed) g.setLineDash([12, 9]);
      // A link spanning other cards needs its own row above their labels.
      const spansCards = rows === 1 && Math.abs(a.x - b.x) > 1.5 * (LW - 380) / cols;
      g.beginPath();
      if (spansCards) {
        g.moveTo(a.x, a.y - 69); g.lineTo(a.x, a.y - 240);
        g.lineTo(b.x, b.y - 240); g.lineTo(b.x, b.y - 69);
      } else {
        g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
      }
      g.stroke();
      g.setLineDash([]);
      if (e.label) {
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        g.font = font(23, 600, FONT_SANS);
        g.fillStyle = e.dashed ? '#ffb49e' : '#b7e0f5';
        g.textAlign = 'center';
        if (spansCards) {
          g.fillText(String(e.label), mx, my - 264, Math.abs(a.x - b.x) - 44);
        } else if (a.y === b.y) {
          // The gap between four cards is only 44 px. Keep labels above their connector.
          const width = Math.min(410, (LW - 380) / cols - 24);
          const lines = wrapLines(g, String(e.label), width, 2);
          g.lineWidth = 2;
          g.beginPath(); g.moveTo(mx, my - 90); g.lineTo(mx, my); g.stroke();
          g.beginPath(); g.arc(mx, my, 5, 0, Math.PI * 2); g.fill();
          lines.forEach((line, k) => g.fillText(line, mx, my - 109 - (lines.length - 1 - k) * 29, width));
        } else g.fillText(String(e.label), mx, my - 22, 320);
      }
      g.restore();
    }

    nodes.forEach((n, i) => {
      const pt = pos.get(n.id), active = i < shown;
      const bw = Math.min(340, (LW - 380) / cols - 44), bh = 138;
      const col = STATUS_COLORS[n.status] || '#e8c277';
      g.save();
      g.globalAlpha = active ? 1 : 0.28;
      if (i === shown - 1) { g.shadowColor = col; g.shadowBlur = 24; }
      drawGlassCard(g, pt.x - bw / 2, pt.y - bh / 2, bw, bh, 22, { border: col, lineWidth: 3.5 });
      g.shadowBlur = 0;
      g.font = font(28, 700, FONT_SANS);
      g.fillStyle = '#faf6e8';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const lines = wrapLines(g, String(n.label || ''), bw - 36, 2);
      const startY = pt.y - (n.status ? 18 : 0) - ((lines.length - 1) * 34) / 2;
      lines.forEach((ln, k) => g.fillText(ln, pt.x, startY + k * 34, bw - 36));
      if (n.status) {
        g.font = font(21, 600, FONT_MONO);
        g.fillStyle = col;
        const status = cue === 'formal-scope' && n.id === 'apps' ? uiText('cinema.outsideScope') : evidenceLabel(n.status);
        g.fillText(status, pt.x, pt.y + 38, bw - 36);
      }
      g.restore();
    });

    if (p.note) {
      drawGlassCard(g, 160, 848, LW - 320, 74, 18, { border: 'rgba(239, 132, 102, 0.55)', bgTop: 'rgba(48, 22, 16, 0.72)' });
      g.font = font(24, 600, FONT_SANS); g.fillStyle = '#ffc0ac'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(p.note), LW / 2, 886, LW - 370);
    }
  }

  function renderTimeline(g, p, t) {
    drawGlassCard(g, 86, 214, LW - 172, 740, 26);
    const events = Array.isArray(p.events) ? p.events.slice(0, 8) : [];
    const x0 = 210, x1 = LW - 210, yRail = 585;

    // Glowing rail beam
    const railEnd = lerp(x0, x1, seg(t, 0, 0.65, easeOutCubic));
    const rg = g.createLinearGradient(x0, 0, x1, 0);
    rg.addColorStop(0, '#63dfb4'); rg.addColorStop(1, '#ffe29c');
    g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(x0, yRail); g.lineTo(x1, yRail); g.stroke();
    g.strokeStyle = rg; g.lineWidth = 6;
    g.beginPath(); g.moveTo(x0, yRail); g.lineTo(railEnd, yRail); g.stroke();

    events.forEach((ev, i) => {
      const x = events.length === 1 ? LW / 2 : x0 + (i / (events.length - 1)) * (x1 - x0);
      const hot = String(p.highlight || '') === String(ev.date);
      const above = i % 2 === 0;
      const stemLen = above ? -120 : 120;
      g.strokeStyle = hot ? '#f28c6e' : 'rgba(232,194,119,0.52)';
      g.lineWidth = hot ? 4 : 2.5;
      g.beginPath(); g.moveTo(x, yRail); g.lineTo(x, yRail + stemLen); g.stroke();

      if (hot) {
        g.save();
        g.fillStyle = 'rgba(242, 140, 110, 0.25)';
        g.beginPath(); g.arc(x, yRail, 26 + 10 * Math.abs(Math.sin(t * Math.PI * 2)), 0, Math.PI * 2); g.fill();
        g.restore();
      }
      g.save();
      g.shadowColor = hot ? '#f28c6e' : '#ffe29c'; g.shadowBlur = hot ? 22 : 12;
      g.fillStyle = hot ? '#ffaa90' : '#ffe29c';
      g.beginPath(); g.arc(x, yRail, hot ? 14 : 10, 0, Math.PI * 2); g.fill();
      g.restore();

      const cw = Math.min(290, Math.max(210, (x1 - x0) / Math.max(1, events.length) + 46));
      const ch = 132;
      const cy = above ? yRail + stemLen - ch : yRail + stemLen;
      drawGlassCard(g, x - cw / 2, cy, cw, ch, 18, { border: hot ? '#f28c6e' : 'rgba(232,194,119,0.34)', lineWidth: hot ? 3.5 : 2 });
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.font = font(26, 700, FONT_MONO);
      g.fillStyle = hot ? '#ffbfa8' : '#ffe29c';
      g.fillText(String(ev.date), x, cy + 44);
      g.font = font(22, 500, FONT_SANS);
      g.fillStyle = '#faf6e8';
      drawWrapped(g, String(ev.label || ''), x, cy + 82, cw - 28, 28, 2);
    });
  }

  function renderTitleCard(g, shot, p, t, ctx) {
    // Decorative luminous critical line through center background
    const cx = LW / 2;
    g.save();
    g.strokeStyle = 'rgba(242, 140, 110, 0.28)';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(cx, 120); g.lineTo(cx, LH - 120); g.stroke();
    const r = 180 + 18 * Math.sin(t * Math.PI * 2);
    const rg = g.createRadialGradient(cx, LH * 0.48, 12, cx, LH * 0.48, r);
    rg.addColorStop(0, 'rgba(255, 226, 156, 0.16)');
    rg.addColorStop(1, 'rgba(99, 223, 180, 0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(cx, LH * 0.48, r, 0, Math.PI * 2); g.fill();
    g.restore();

    const rise = (1 - seg(t, 0, 0.42, easeOutCubic)) * 34;
    g.font = font(22, 600, FONT_SANS);
    const eyebrow = shot.kicker || p.eyebrow || filmLabel(g, ctx.filmTitle, LW - 172, uiText('cinema.title'));
    drawBadge(g, eyebrow, cx, 276 + rise, '#ffe29c', 'center');

    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = font(74, 700, FONT_SERIF);
    g.fillStyle = '#faf6e8';
    const headline = shot.title || p.title || ctx.filmTitle || uiText('cinema.name');
    const lines = wrapLines(g, headline, 1460, 2);
    lines.forEach((ln, i) => g.fillText(ln, cx, 444 + rise + i * 96, 1460));

    const sub = p.subtitle || p.question || '';
    if (sub) {
      const sy = 444 + rise + lines.length * 96 + 18;
      drawGlassCard(g, cx - 560, sy, 1120, 96, 48, { border: 'rgba(99,223,180,0.40)' });
      g.font = font(30, 500, FONT_SANS);
      g.fillStyle = '#c8f0e0';
      g.textBaseline = 'middle';
      g.fillText(sub, cx, sy + 49, 1060);
    }

    if (p.meta) {
      g.font = font(22, 500, FONT_MONO);
      g.fillStyle = 'rgba(232,194,119,0.75)';
      g.textBaseline = 'alphabetic';
      g.fillText(p.meta, cx, LH - 150, LW - 172);
    }
  }

  function renderFormulaSpotlight(g, p, t) {
    // Centered glowing formula card
    drawGlassCard(g, 160, 240, LW - 320, 236, 30, { border: 'rgba(255, 226, 156, 0.56)', lineWidth: 3 });
    g.save();
    g.shadowColor = 'rgba(255, 214, 128, 0.45)';
    g.shadowBlur = 18;
    g.font = font(Number(p.fontSize) || 58, 700, FONT_MONO);
    g.fillStyle = '#ffeab8';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(p.formula || 'ζ(s) = 0  ⇒  Re(s) = 1/2'), LW / 2, 338);
    g.restore();

    if (p.caption) {
      g.font = font(26, 500, FONT_SANS);
      g.fillStyle = '#b4d6c8';
      g.textAlign = 'center';
      g.fillText(String(p.caption), LW / 2, 424);
    }

    const steps = Array.isArray(p.steps) ? p.steps.slice(0, 4) : [];
    if (steps.length) {
      const gap = 28;
      const cw = (LW - 172 - gap * (steps.length - 1)) / steps.length;
      steps.forEach((st, i) => {
        const a = seg(t, 0.14 + i * 0.14, 0.42 + i * 0.14, easeOutCubic);
        const cx = 86 + i * (cw + gap);
        g.save();
        g.globalAlpha = clamp(a, 0.15, 1);
        drawGlassCard(g, cx, 536 + (1 - a) * 26, cw, 370, 24, { border: i % 2 === 0 ? 'rgba(99,223,180,0.42)' : 'rgba(232,194,119,0.42)' });
        g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        g.font = font(34, 700, FONT_MONO);
        g.fillStyle = i % 2 === 0 ? '#7ef0c7' : '#ffe29c';
        g.fillText(String(st.term || ''), cx + 34, 616 + (1 - a) * 26);
        g.font = font(25, 400, FONT_SANS);
        g.fillStyle = '#e8f0eb';
        drawWrapped(g, String(st.meaning || ''), cx + 34, 676 + (1 - a) * 26, cw - 68, 40, 5);
        g.restore();
      });
    }
  }

  function renderSpacingGue(g, p, t, ctx) {
    drawGlassCard(g, 86, 214, 1210, 740, 26);
    const math = ctx.math || (typeof window !== 'undefined' && window.ResearchTools && window.ResearchTools.math);
    let bins = Array.isArray(p.bins) && p.bins.length ? p.bins : null;
    let rmsGue = Number.isFinite(Number(p.rmsGue)) ? Number(p.rmsGue) : null;
    let rmsPoisson = Number.isFinite(Number(p.rmsPoisson)) ? Number(p.rmsPoisson) : null;
    let meanVal = Number.isFinite(Number(p.mean)) ? Number(p.mean) : null;
    let step = Number(p.step) || 0.2;

    if (!bins && math && (ctx.zeros100 || []).length > 10) {
      const zeros = ctx.zeros100.map(z => z.gamma);
      const sp = math.normalizedSpacings(zeros);
      const hist = math.histogramDensity(sp, 15, 3.0);
      bins = hist.density;
      step = hist.step;
      rmsGue = math.curveRms(hist.density, hist.step, math.gueCurve);
      rmsPoisson = math.curveRms(hist.density, hist.step, math.poissonCurve);
      meanVal = sp.reduce((a, b) => a + b, 0) / sp.length;
    }
    if (!bins) bins = [0, 0.1, 0.56, 1.01, 1.11, 0.86, 0.51, 0.56, 0.25, 0.05, 0, 0, 0, 0, 0];

    const px0 = 186, px1 = 1236, py0 = 860, py1 = 300;
    const xMax = bins.length * step;
    const yMax = Math.max(1.25, ...bins) * 1.12;
    const xOf = s => px0 + (s / xMax) * (px1 - px0);
    const yOf = d => py0 - (d / yMax) * (py0 - py1);

    // Grid
    g.strokeStyle = 'rgba(186,218,206,0.16)'; g.lineWidth = 2;
    for (let k = 0; k <= 4; k++) {
      const yv = (yMax * k) / 4, yy = yOf(yv);
      g.beginPath(); g.moveTo(px0, yy); g.lineTo(px1, yy); g.stroke();
      g.font = font(21, 500, FONT_MONO); g.fillStyle = '#9ac0b0'; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillText(yv.toFixed(2), px0 - 16, yy);
    }

    // Glowing emerald histogram bars
    const grow = seg(t, 0.05, 0.55, easeOutCubic);
    bins.forEach((d, i) => {
      const bx = xOf(i * step) + 4;
      const bw = Math.max(8, xOf((i + 1) * step) - xOf(i * step) - 8);
      const bh = Math.max(0, (py0 - yOf(d)) * grow);
      const bg = g.createLinearGradient(0, py0 - bh, 0, py0);
      bg.addColorStop(0, 'rgba(99, 223, 180, 0.85)');
      bg.addColorStop(1, 'rgba(34, 108, 84, 0.35)');
      g.fillStyle = bg;
      g.fillRect(bx, py0 - bh, bw, bh);
      g.strokeStyle = '#63dfb4'; g.lineWidth = 2;
      g.strokeRect(bx, py0 - bh, bw, bh);
    });

    // Poisson dashed curve
    const poisson = s => Math.exp(-s);
    const gue = s => (32 / (Math.PI * Math.PI)) * s * s * Math.exp((-4 * s * s) / Math.PI);
    g.save();
    g.setLineDash([10, 8]);
    g.strokeStyle = '#f28c6e'; g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const s = (xMax * i) / 120;
      const xx = xOf(s), yy = yOf(poisson(s));
      if (i === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
    }
    g.stroke();
    g.setLineDash([]);
    g.restore();

    // Glowing golden GUE curve
    g.save();
    g.shadowColor = 'rgba(255, 220, 128, 0.85)'; g.shadowBlur = 18;
    g.strokeStyle = '#ffe29c'; g.lineWidth = 5;
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const s = (xMax * i) / 120;
      const xx = xOf(s), yy = yOf(gue(s));
      if (i === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
    }
    g.stroke();
    g.restore();

    // Axes & legend
    g.strokeStyle = 'rgba(232,194,119,0.65)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(px0, py0); g.lineTo(px1, py0); g.moveTo(px0, py1); g.lineTo(px0, py0); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'top'; g.font = font(21, 500, FONT_MONO); g.fillStyle = '#c8e4d8';
    for (let s = 0; s <= xMax + 0.01; s += 0.5) g.fillText(s.toFixed(1), xOf(s), py0 + 16);
    drawBadge(g, uiText('cinema.gue'), px1 - 240, 240, '#ffe29c', 'right');
    drawBadge(g, uiText('cinema.poisson'), px1, 240, '#f28c6e', 'right');

    // Right comparison card
    drawGlassCard(g, 1328, 214, 506, 740, 26, { border: 'rgba(255,226,156,0.38)' });
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = font(22, 600, FONT_MONO); g.fillStyle = '#ffe29c';
    g.fillText(uiText('cinema.repulsion'), 1372, 288);
    g.font = font(34, 700, FONT_SERIF); g.fillStyle = '#faf6e8';
    g.fillText(p.sampleLabel || uiText('cinema.sample'), 1372, 344);

    const stats = [
      [uiText('cinema.gueError'), rmsGue !== null ? rmsGue.toFixed(4) : '—', '#63dfb4'],
      [uiText('cinema.poissonError'), rmsPoisson !== null ? rmsPoisson.toFixed(4) : '—', '#f28c6e'],
      [uiText('cinema.mean'), meanVal !== null ? meanVal.toFixed(4) : '—', '#ffe29c']
    ];
    stats.forEach(([lbl, val, col], idx) => {
      const ry = 408 + idx * 130;
      drawGlassCard(g, 1368, ry, 426, 108, 18, { bgTop: 'rgba(10,28,22,0.78)', border: col });
      g.font = font(21, 500, FONT_SANS); g.fillStyle = '#a8c8ba';
      g.fillText(lbl, 1398, ry + 38);
      g.font = font(42, 700, FONT_MONO); g.fillStyle = col;
      g.fillText(val, 1398, ry + 86);
    });
    g.font = font(22, 400, FONT_SANS); g.fillStyle = '#d4e6dc';
    drawWrapped(g, uiText('cinema.rare'), 1372, 840, 420, 34, 3);
  }

  function renderTakeawayCard(g, p, t) {
    const points = Array.isArray(p.points) ? p.points.slice(0, 3) : [];
    const gap = 30;
    const cw = (LW - 172 - gap * Math.max(0, points.length - 1)) / Math.max(1, points.length);
    points.forEach((pt, i) => {
      const a = seg(t, i * 0.14, i * 0.14 + 0.36, easeOutCubic);
      const cx = 86 + i * (cw + gap);
      const heading = typeof pt === 'string' ? uiText('cinema.point', i + 1) : (pt.title || uiText('cinema.point', i + 1));
      const body = typeof pt === 'string' ? pt : (pt.body || pt.text || '');
      g.save();
      g.globalAlpha = clamp(a, 0.2, 1);
      drawGlassCard(g, cx, 240 + (1 - a) * 28, cw, 470, 26, { border: 'rgba(99,223,180,0.40)' });
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.font = font(56, 700, FONT_MONO); g.fillStyle = '#ffe29c';
      g.fillText(`0${i + 1}`, cx + 38, 330 + (1 - a) * 28);
      g.font = font(34, 700, FONT_SERIF); g.fillStyle = '#faf6e8';
      drawWrapped(g, heading, cx + 38, 396 + (1 - a) * 28, cw - 76, 46, 2);
      g.font = font(26, 400, FONT_SANS); g.fillStyle = '#cfe4da';
      drawWrapped(g, body, cx + 38, 498 + (1 - a) * 28, cw - 76, 42, 5);
      g.restore();
    });

    const boundary = p.boundary || uiText('cinema.finite');
    drawGlassCard(g, 86, 766, LW - 172, 152, 24, { bgTop: 'rgba(54, 24, 18, 0.84)', bgBot: 'rgba(28, 13, 10, 0.90)', border: 'rgba(242, 140, 110, 0.62)', lineWidth: 3 });
    drawBadge(g, uiText('cinema.limits'), 124, 796, '#ffaa90', 'left');
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = font(28, 600, FONT_SANS); g.fillStyle = '#ffe3d8';
    drawWrapped(g, boundary, 124, 876, LW - 248, 38, 2);
  }

  function drawVisual(g, W, H, shot, progress, ctx = {}) {
    const v = shot.visual || { type: 'timeline', params: {} };
    const p = v.params || {};
    const rawProgress = clamp(Number(progress) || 0, 0, 1);
    const pAnim = ctx.playing === false && rawProgress < 0.08 ? 0.88 : rawProgress;

    g.save();
    g.scale(W / LW, H / LH);

    drawCinemaBackdrop(g, pAnim, Number(ctx.shotIndex) || 0);

    // Subtle cinematic fade-in on entry
    const enterAlpha = ctx.playing === false ? 1 : seg(rawProgress, 0, 0.08, easeOutCubic);
    if (v.type !== 'title-card') drawCinemaHeader(g, shot, ctx, enterAlpha);

    g.save();
    g.globalAlpha = enterAlpha;
    switch (v.type) {
      case 'number-line-region': renderNumberLineRegion(g, p, pAnim, autoTitleFor(shot), shot.classroomCue); break;
      case 'zeros-on-line': renderZerosOnLine(g, p, pAnim, ctx); break;
      case 'prime-staircase-waves': renderPrimeStaircaseWaves(g, p, pAnim, ctx); break;
      case 'claim-scope-compare': renderClaimScopeCompare(g, p, pAnim); break;
      case 'proof-relations': renderProofRelations(g, p, pAnim, shot.classroomCue); break;
      case 'timeline': renderTimeline(g, p, pAnim); break;
      case 'title-card': renderTitleCard(g, shot, p, pAnim, ctx); break;
      case 'formula-spotlight': renderFormulaSpotlight(g, p, pAnim); break;
      case 'spacing-gue': renderSpacingGue(g, p, pAnim, ctx); break;
      case 'takeaway-card': renderTakeawayCard(g, p, pAnim); break;
      default:
        drawGlassCard(g, 180, 320, LW - 360, 420, 26);
        g.fillStyle = '#ffe29c'; g.font = font(42, 600, FONT_SERIF); g.textAlign = 'center';
        g.fillText(uiText('cinema.unknown', v.type), LW / 2, 530);
    }
    g.restore();

    drawCinemaFooter(g, shot, rawProgress, ctx);
    g.restore();
  }

  function createPlayer(container, opts) {
    const { storyboard, archives, zeros100 = [], onOpenSource = null, math = null } = opts;
    const i18n = window.ClassroomI18n;
    let language = i18n.normalizeLocale(opts.language) || i18n.locale;
    const shots = storyboard.shots || [];
    const root = document.createElement('div'); root.className = 'rm-player';
    const canvas = document.createElement('canvas'); canvas.className = 'rm-canvas'; canvas.width = 1920; canvas.height = 1080; canvas.tabIndex = 0;
    canvas.setAttribute('role', 'button');
    const cap = document.createElement('p'); cap.className = 'rm-caption'; cap.setAttribute('aria-live', 'polite');
    const bar = document.createElement('div'); bar.className = 'rm-controls';
    const btnPlay = document.createElement('button'); btnPlay.type = 'button'; btnPlay.className = 'rm-btn rm-play';
    const btnPrev = document.createElement('button'); btnPrev.type = 'button'; btnPrev.className = 'rm-btn'; btnPrev.textContent = '‹';
    const btnNext = document.createElement('button'); btnNext.type = 'button'; btnNext.className = 'rm-btn'; btnNext.textContent = '›';
    const seek = document.createElement('input'); seek.type = 'range'; seek.className = 'rm-seek'; seek.min = '0'; seek.max = '1000'; seek.value = '0';
    const time = document.createElement('span'); time.className = 'rm-time'; time.textContent = '0:00 / 0:00';
    const speedSel = document.createElement('select'); speedSel.className = 'rm-select';
    for (const s of ['0.75', '1', '1.25', '1.5', '2']) { const o = document.createElement('option'); o.value = s; o.textContent = s + '×'; if (s === '1') o.selected = true; speedSel.append(o); }
    const btnSub = document.createElement('button'); btnSub.type = 'button'; btnSub.className = 'rm-btn'; btnSub.setAttribute('aria-pressed', 'true');
    const btnVoice = document.createElement('button'); btnVoice.type = 'button'; btnVoice.className = 'rm-btn'; btnVoice.setAttribute('aria-pressed', 'false');
    const btnSrc = document.createElement('button'); btnSrc.type = 'button'; btnSrc.className = 'rm-btn rm-src';
    const srcLine = document.createElement('p'); srcLine.className = 'rm-srcline';
    bar.append(btnPlay, btnPrev, btnNext, seek, time, speedSel, btnSub, btnVoice, btnSrc);
    root.append(canvas, cap, srcLine, bar);
    container.append(root);
    const g = canvas.getContext('2d');
    let index = 0, elapsed = 0, playing = false, speed = 1, subs = true, voice = false, raf = 0, lastTs = 0, ended = false;
    const durs = shots.map(s => Math.max(0.5, Number(s.duration) || 5));
    const total = durs.reduce((a, b) => a + b, 0);
    const startOf = i => durs.slice(0, i).reduce((a, b) => a + b, 0);
    const fmtTime = t => { const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${m}:${String(s).padStart(2, '0')}`; };
    const currentShot = () => shots[Math.min(shots.length - 1, Math.max(0, index))];
    function narration(shot) {
      return i18n.narrationFor(shot, language, storyboard.language);
    }
    function shotAt(t) { let acc = 0; for (let i = 0; i < durs.length; i++) { if (t < acc + durs[i] || i === durs.length - 1) return { i, local: Math.max(0, Math.min(durs[i], t - acc)) }; acc += durs[i]; } return { i: 0, local: 0 }; }
    function speak(shot) {
      if (!voice) return;
      try {
        if (typeof speechSynthesis === 'undefined' || !window.SpeechSynthesisUtterance) return;
        speechSynthesis.cancel();
        const track = narration(shot);
        const u = new SpeechSynthesisUtterance(track.text);
        u.lang = track.lang === 'en' ? 'en-US' : 'zh-CN'; u.rate = Math.min(2, Math.max(0.5, speed));
        speechSynthesis.speak(u);
      } catch {}
    }
    function paint() {
      const shot = currentShot(); if (!shot) return;
      const local = elapsed - startOf(index);
      const prog = Math.max(0, Math.min(1, local / durs[index]));
      drawVisual(g, canvas.width, canvas.height, shot, prog, {
        zeros100, math, playing, shotIndex: index, totalShots: shots.length, filmTitle: storyboard.title,
        evidenceStatus: storyboard.evidenceStatus
      });
      const track = narration(shot);
      cap.lang = i18n.normalizeLocale(track.lang);
      cap.textContent = subs ? track.text : '';
      cap.hidden = !subs;
      const ref = archives ? archives.refInfo(shot.sourceRef) : null;
      srcLine.textContent = ref && ref.source ? uiText('cinema.source', ref.source.title, ref.anchorLabel ? ' · ' + ref.anchorLabel : '') : uiText('cinema.credit', shot.sourceRef || '');
      seek.value = String(Math.round((elapsed / total) * 1000));
      time.textContent = `${fmtTime(elapsed)} / ${fmtTime(total)}`;
      btnPlay.textContent = playing ? uiText('cinema.pause') : (ended ? uiText('cinema.replay') : uiText('cinema.play'));
    }
    function tick(ts) {
      if (!playing) return;
      const dt = Math.min(0.1, (ts - lastTs) / 1000 || 0); lastTs = ts;
      elapsed += dt * speed;
      if (elapsed >= total) {
        elapsed = total; playing = false; ended = true;
        index = shots.length - 1;
        if (voice && typeof speechSynthesis !== 'undefined') { try { speechSynthesis.cancel(); } catch {} }
        paint(); return;
      }
      const at = shotAt(elapsed);
      if (at.i !== index) { index = at.i; if (voice) speak(currentShot()); }
      paint();
      raf = requestAnimationFrame(tick);
    }
    function play() {
      if (!shots.length) return;
      if (ended) { elapsed = 0; index = 0; ended = false; }
      playing = true; lastTs = performance.now();
      if (voice) speak(currentShot());
      cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); paint();
    }
    function pause() { playing = false; cancelAnimationFrame(raf); if (voice && typeof speechSynthesis !== 'undefined') { try { speechSynthesis.cancel(); } catch {} } paint(); }
    function seekTo(t) { elapsed = Math.max(0, Math.min(total, t)); const at = shotAt(elapsed); index = at.i; ended = false; paint(); }
    btnPlay.addEventListener('click', () => { if (playing) pause(); else play(); });
    btnPrev.addEventListener('click', () => { pause(); index = Math.max(0, index - 1); seekTo(startOf(index)); });
    btnNext.addEventListener('click', () => { pause(); index = Math.min(shots.length - 1, index + 1); seekTo(startOf(index)); });
    seek.addEventListener('input', () => { const t = Number(seek.value) / 1000 * total; pause(); seekTo(t); });
    speedSel.addEventListener('change', () => { speed = Number(speedSel.value) || 1; });
    function refreshControls() {
      canvas.setAttribute('aria-label', uiText('cinema.sourceHint'));
      btnPrev.setAttribute('aria-label', uiText('cinema.previous'));
      btnNext.setAttribute('aria-label', uiText('cinema.next'));
      seek.setAttribute('aria-label', uiText('cinema.progress'));
      speedSel.setAttribute('aria-label', uiText('cinema.speed'));
      btnSrc.textContent = uiText('cinema.openSource');
      btnSub.textContent = subs ? uiText('cinema.captionsOn') : uiText('cinema.captionsOff');
      btnVoice.textContent = btnVoice.disabled ? uiText('cinema.voiceUnavailable')
        : voice ? uiText('cinema.voiceOn') : uiText('cinema.voiceOff');
      btnSub.setAttribute('aria-pressed', String(subs));
      btnVoice.setAttribute('aria-pressed', String(voice));
    }
    // A film-only request changes the audio track and captions. A site-wide
    // change also updates the controls, source line and paused canvas.
    function setLanguage(tag) {
      const next = i18n.normalizeLocale(tag);
      if (!next) throw new RangeError(uiText('cinema.invalidLanguage'));
      const previous = narration(currentShot());
      language = next;
      const track = narration(currentShot());
      if (playing && voice && (track.lang !== previous.lang || track.text !== previous.text)) speak(currentShot());
      paint();
      return track.lang;
    }
    btnSub.addEventListener('click', () => { subs = !subs; refreshControls(); paint(); });
    btnVoice.addEventListener('click', () => {
      const ok = typeof speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
      if (!ok) { btnVoice.disabled = true; refreshControls(); return; }
      voice = !voice;
      refreshControls();
      if (voice && playing) speak(currentShot()); else if (!voice) { try { speechSynthesis.cancel(); } catch {} }
    });
    const openSource = () => { const shot = currentShot(); if (shot && onOpenSource) onOpenSource(shot.sourceRef, shot); };
    canvas.addEventListener('click', openSource);
    canvas.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSource(); } });
    btnSrc.addEventListener('click', openSource);
    const unsubscribe = i18n.subscribe(tag => { refreshControls(); setLanguage(tag); });
    refreshControls();
    paint();
    return {
      root, play, pause, seekTo, openSource,
      getState: () => ({ index, elapsed, total, playing, speed, subtitles: subs, voice,
        language, narrationLanguage: narration(currentShot()).lang }),
      setLanguage, destroy() { unsubscribe(); pause(); root.remove(); }
    };
  }

  // ── AI task sheet & storyboard import ──
  function aiTaskSheet(archive, archives, { language = window.ClassroomI18n.audioLanguage, duration = 75, difficulty = 'intermediate', focus = 'statement,scope,evidence' } = {}) {
    const target = window.ClassroomI18n.normalizeLocale(language);
    if (!target) throw new RangeError(uiText('cinema.invalidLanguage'));
    const level = { beginner: uiText('archives.beginner'), intermediate: uiText('archives.intermediate'), research: uiText('archives.research') };
    const mainPoints = String(focus) === 'statement,scope,evidence' ? uiText('cinema.defaultFocus') : String(focus);
    const sources = (archive.sourceIds || []).map(id => { const s = archives.source(id); return s ? uiText('cinema.sourceRecord', s.id, s.title, s.author, s.date, s.version, s.url, (s.anchors || []).join(uiText('common.listSeparator'))) : ''; }).filter(Boolean).join('\n');
    const refs = (archive.interpretations.closeReading || []).map(c => '- ' + uiText('common.entry', c.ref, c.plain)).join('\n');
    const unverified = (archive.interpretations.structure.unverified || []).map(u => '- ' + u).join('\n');
    return [
      uiText('cinema.task'),
      uiText('cinema.taskSpec', target === 'en' ? uiText('app.english') : uiText('cinema.chinese'),
        duration, Object.hasOwn(level, difficulty) ? level[difficulty] : difficulty, mainPoints),
      uiText('cinema.rules'),
      uiText('cinema.sourceRule'),
      uiText('cinema.evidenceRule'),
      uiText('cinema.visualRule', VISUAL_TYPES.join(uiText('common.listSeparator'))),
      uiText('cinema.durationRule', duration),
      uiText('cinema.schema', duration, target === 'en' ? 'en' : 'zh', difficulty),
      ``,
      uiText('cinema.file', archive.id, archive.title),
      uiText('cinema.summary', archive.oneLine),
      uiText('cinema.statement', archive.statement),
      uiText('cinema.range', archive.scope),
      uiText('cinema.evidence', (archive.evidenceStatus || []).map(s => archives.EVIDENCE_LABELS[s] || s).join(uiText('common.listSeparator'))),
      ``,
      uiText('cinema.sources'),
      sources,
      ``,
      uiText('cinema.readings'),
      refs,
      ``,
      uiText('cinema.unverified'),
      unverified
    ].join('\n');
  }

  function parseStoryboardJSON(text, { maxBytes = 256 * 1024 } = {}) {
    const raw = String(text || '');
    if (raw.length > maxBytes) throw new Error(uiText('cinema.tooLarge'));
    let obj;
    try { obj = JSON.parse(raw); } catch (e) { throw new Error(uiText('cinema.invalidJson') + e.message); }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error(uiText('cinema.object'));
    if (typeof obj.title !== 'string' || !obj.title.trim()) throw new Error(uiText('cinema.noTitle'));
    if (!Array.isArray(obj.shots) || obj.shots.length < 1) throw new Error(uiText('cinema.noShots'));
    if (obj.shots.length > 40) throw new Error(uiText('cinema.tooMany'));
    const shots = obj.shots.map((s, i) => {
      if (!s || typeof s !== 'object') throw new Error(uiText('cinema.invalidShot', i + 1));
      if (typeof s.narration !== 'string' || !s.narration.trim()) throw new Error(uiText('cinema.noNarration', i + 1));
      if (s.narration.length > 2000) throw new Error(uiText('cinema.tooLong', i + 1));
      if (s.narrationZh !== undefined && typeof s.narrationZh !== 'string') throw new Error(uiText('cinema.invalidZh', i + 1));
      if (s.narrationEn !== undefined && typeof s.narrationEn !== 'string') throw new Error(uiText('cinema.invalidEn', i + 1));
      if (!s.visual || !VISUAL_TYPES.includes(s.visual.type)) throw new Error(uiText('cinema.invalidVisual', i + 1));
      if (!s.visual.params || typeof s.visual.params !== 'object' || Array.isArray(s.visual.params)) throw new Error(uiText('cinema.invalidParams', i + 1));
      if (typeof s.sourceRef !== 'string' || !/^(src|local|archive|book):[a-z0-9-]+#[a-z0-9.:-]+$/i.test(s.sourceRef)) throw new Error(uiText('cinema.invalidRef', i + 1));
      const duration = Number(s.duration);
      if (!Number.isFinite(duration) || duration < 2 || duration > 120) throw new Error(uiText('cinema.invalidDuration', i + 1));
      if (s.data !== undefined && (typeof s.data !== 'object' || s.data === null || Array.isArray(s.data))) throw new Error(uiText('cinema.invalidData', i + 1));
      return {
        id: typeof s.id === 'string' && s.id ? s.id.slice(0, 40) : `s${i + 1}`,
        ...(s.title ? { title: String(s.title).slice(0, 120) } : {}),
        ...(s.kicker ? { kicker: String(s.kicker).slice(0, 80) } : {}),
        ...(s.evidenceStatus ? { evidenceStatus: String(s.evidenceStatus).slice(0, 60) } : {}),
        narration: s.narration.slice(0, 2000),
        ...(s.narrationZh ? { narrationZh: s.narrationZh.slice(0, 2000) } : {}),
        ...(s.narrationEn ? { narrationEn: s.narrationEn.slice(0, 2000) } : {}),
        visual: { type: s.visual.type, params: JSON.parse(JSON.stringify(s.visual.params).slice(0, 20000)) },
        sourceRef: s.sourceRef,
        data: s.data || {},
        duration
      };
    });
    return {
      id: typeof obj.id === 'string' && obj.id ? obj.id.slice(0, 80) : ('ai-draft:' + Date.now().toString(36)),
      aiDraft: true,
      title: obj.title.slice(0, 160),
      targetDuration: Number(obj.targetDuration) || shots.reduce((a, s) => a + s.duration, 0),
      language: window.ClassroomI18n.normalizeLocale(obj.language) === 'en' ? 'en' : 'zh',
      difficulty: ['beginner', 'intermediate', 'research'].includes(obj.difficulty) ? obj.difficulty : 'intermediate',
      focus: Array.isArray(obj.focus) ? obj.focus.slice(0, 8).map(String) : ['statement'],
      shots
    };
  }

  const api = Object.freeze({ VISUAL_TYPES, evidenceLabel, createPlayer, aiTaskSheet, parseStoryboardJSON, drawVisual });
  if (typeof window !== 'undefined') window.ResearchMedia = api;
  if (typeof globalThis !== 'undefined') globalThis.ResearchMedia = api;
})();
