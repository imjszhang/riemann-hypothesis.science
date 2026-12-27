/* 放映角：分镜播放器、数学画面、AI 任务单与导入校验。
 * 画面全部由 canvas 2D 现场绘制（离线、无外部资源），每一镜都能回到原文位置。
 * 不显示假进度；没有合适语音时字幕照常显示。 */
(() => {
  'use strict';

  const VISUAL_TYPES = ['number-line-region', 'zeros-on-line', 'prime-staircase-waves', 'claim-scope-compare', 'proof-relations', 'timeline'];
  const STATUS_COLORS = {
    'author-declaration': '#94691f', 'preprint': '#94691f', 'formal-proof': '#2a7353', 'external-check': '#1f5d8a',
    'missing': '#a85030', 'not-run': '#6b6b6b', 'project-run': '#2a7353'
  };
  const STATUS_LABELS = {
    'author-declaration': '作者声明', 'preprint': '预印本', 'formal-proof': '形式化证明', 'external-check': '外部核对',
    'missing': '未找到', 'not-run': 'not-run', 'project-run': '本项目执行'
  };

  function font(size, weight = 400, family = '"PingFang SC","Songti SC",Georgia,serif') { return `${weight} ${size}px ${family}`; }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wrapText(g, text, x, y, maxW, lineH, maxLines) {
    const chars = String(text || '').split('');
    let line = '', lines = [];
    for (const ch of chars) {
      if (g.measureText(line + ch).width > maxW) { lines.push(line); line = ch; if (lines.length >= maxLines) break; } else line += ch;
    }
    if (line && lines.length < maxLines) lines.push(line);
    lines.forEach((l, i) => g.fillText(l, x, y + i * lineH));
    return lines.length;
  }

  function drawVisual(g, W, H, shot, progress, ctx) {
    const v = shot.visual || { type: 'timeline', params: {} }, p = v.params || {};
    g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, W, H);
    // subtle paper frame
    g.strokeStyle = 'rgba(27,51,44,.16)'; g.lineWidth = 1; g.strokeRect(14, 14, W - 28, H - 28);
    g.fillStyle = '#1b332c'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    if (v.type === 'number-line-region') {
      const smin = Number.isFinite(p.sigmaMin) ? p.sigmaMin : 0, smax = Number.isFinite(p.sigmaMax) ? p.sigmaMax : 1;
      const x0 = 90, x1 = W - 90, y = H * 0.56, xOf = s => x0 + (s - smin) / (smax - smin) * (x1 - x0);
      g.fillStyle = 'rgba(68,110,93,.08)'; g.fillRect(xOf(0), 90, xOf(1) - xOf(0), H - 170);
      g.fillStyle = '#5a6c64'; g.font = font(15); g.textAlign = 'center';
      g.fillText('临界带 0 < Re(s) < 1', (xOf(0) + xOf(1)) / 2, 78);
      g.strokeStyle = '#1b332c'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
      for (const t of [0, 0.5, 0.875, 1]) {
        if (t < smin || t > smax) continue;
        const x = xOf(t); g.strokeStyle = 'rgba(27,51,44,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x, y + 7); g.stroke();
        g.fillStyle = '#1b332c'; g.font = font(16, 600); g.fillText(t === 0.5 ? '1/2' : t === 0.875 ? '7/8' : String(t), x, y + 34);
      }
      // critical line
      g.strokeStyle = '#a85030'; g.lineWidth = 4; g.beginPath(); g.moveTo(xOf(0.5), 110); g.lineTo(xOf(0.5), H - 90); g.stroke();
      g.fillStyle = '#a85030'; g.font = font(17, 600); g.textAlign = 'left'; g.fillText('Re(s) = 1/2', xOf(0.5) + 10, 132);
      if (Array.isArray(p.highlightRegion)) {
        const [a, b] = p.highlightRegion;
        const pulse = 0.18 + 0.12 * Math.sin(progress * Math.PI * 2);
        g.fillStyle = `rgba(168,80,48,${pulse})`; g.fillRect(xOf(a), 105, xOf(b) - xOf(a), H - 195);
        g.strokeStyle = '#a85030'; g.lineWidth = 2; g.strokeRect(xOf(a), 105, xOf(b) - xOf(a), H - 195);
      }
      if (Number.isFinite(p.boundary)) {
        const x = xOf(p.boundary); g.strokeStyle = '#94691f'; g.lineWidth = 2.5; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(x, 100); g.lineTo(x, H - 96); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#94691f'; g.font = font(16, 600); g.textAlign = 'right'; g.fillText('边界 Re(s) = 7/8', x - 10, 124);
      }
      if (p.label) { g.fillStyle = '#1b332c'; g.font = font(22, 600); g.textAlign = 'left'; g.fillText(p.label, 60, H - 44); }
      // animated sweep
      const sx = x0 + ((progress * 0.6 + 0.2) % 1) * (x1 - x0);
      g.strokeStyle = 'rgba(31,58,46,.18)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx, 100); g.lineTo(sx, H - 96); g.stroke();
    } else if (v.type === 'zeros-on-line') {
      const count = Math.max(1, Math.min(100, Number(p.count) || 20));
      const zeros = (ctx.zeros100 || []).map(z => z.gamma).slice(0, count);
      const maxH = Math.max(1, zeros[zeros.length - 1] || 30);
      const x = W * 0.5, y0 = H - 70, y1 = 70, yOf = h => y0 - (h / maxH) * (y0 - y1);
      g.strokeStyle = '#a85030'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y1); g.lineTo(x, y0); g.stroke();
      g.fillStyle = '#a85030'; g.font = font(17, 600); g.textAlign = 'center'; g.fillText(p.label || 'Re(s) = 1/2', x, y1 - 18);
      g.strokeStyle = 'rgba(27,51,44,.18)'; g.lineWidth = 1; for (const h of [0, maxH / 2, maxH]) { g.beginPath(); g.moveTo(x - 170, yOf(h)); g.lineTo(x + 170, yOf(h)); g.stroke(); g.fillStyle = '#5a6c64'; g.font = font(12, 400, 'ui-monospace,monospace'); g.textAlign = 'right'; g.fillText(h.toFixed(0), x - 176, yOf(h) + 4); }
      const shown = Math.min(zeros.length, Math.max(1, Math.ceil(progress * zeros.length)));
      for (let i = 0; i < shown; i++) {
        const yy = yOf(zeros[i]); const pop = i === shown - 1 ? 1 : 0.9;
        g.fillStyle = '#1f3a2e'; g.beginPath(); g.arc(x, yy, 5.5 * pop + 1, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(31,58,46,.55)'; g.font = font(11, 400, 'ui-monospace,monospace'); g.textAlign = 'left'; g.fillText(`γ${i + 1}≈${zeros[i].toFixed(2)}`, x + 14, yy + 4);
      }
      g.fillStyle = '#5a6c64'; g.font = font(13); g.textAlign = 'center'; g.fillText(`已出现 ${shown} / ${zeros.length} 个零点（仅沿 1/2 线）`, W / 2, H - 28);
    } else if (v.type === 'prime-staircase-waves') {
      const maxX = Math.max(10, Number(p.maxX) || 60);
      const K = Math.max(0, Math.min(100, Math.round((Number(p.zeroCount) || 50) * progress)));
      const math = (ctx.math || (typeof window !== 'undefined' && window.ResearchTools && window.ResearchTools.math));
      if (math) {
        const xs = new Float64Array(260); for (let i = 0; i < xs.length; i++) xs[i] = 2.04 + (maxX - 2.04) * i / 259;
        const exact = math.computePsiExact(xs, maxX).psi;
        const approx = math.computePsiExplicit(xs, (ctx.zeros100 || []).map(z => z.gamma), K);
        const yMax = Math.max(...exact, ...approx) * 1.06 + 1;
        const px = x => 70 + (x - 2) / (maxX - 2) * (W - 140), py = y => H - 70 - (y / yMax) * (H - 150);
        g.strokeStyle = 'rgba(27,51,44,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(70, H - 70); g.lineTo(W - 70, H - 70); g.moveTo(70, 70); g.lineTo(70, H - 70); g.stroke();
        g.strokeStyle = '#1f3a2e'; g.lineWidth = 2; g.beginPath(); exact.forEach((v, i) => i ? g.lineTo(px(xs[i]), py(v)) : g.moveTo(px(xs[i]), py(v))); g.stroke();
        g.strokeStyle = '#a85030'; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); approx.forEach((v, i) => i ? g.lineTo(px(xs[i]), py(v)) : g.moveTo(px(xs[i]), py(v))); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#1b332c'; g.font = font(17, 600); g.textAlign = 'left'; g.fillText(`ψ(x)：前 ${K} 个零点波的截断`, 70, 52);
        g.fillStyle = '#5a6c64'; g.font = font(13); g.fillText('— 精确阶梯   --- 显式公式近似（有限零点，不证明 RH）', 70, H - 34);
      }
    } else if (v.type === 'claim-scope-compare') {
      const items = Array.isArray(p.items) ? p.items.slice(0, 4) : [];
      const rowH = (H - 150) / Math.max(1, items.length);
      g.font = font(17, 600); g.textAlign = 'left'; g.fillStyle = '#1b332c';
      g.fillText('陈述范围对比', 60, 56);
      items.forEach((it, idx) => {
        const top = 86 + idx * rowH, x0 = 70, x1 = W - 70;
        g.fillStyle = '#1b332c'; g.font = font(16, 600); g.textAlign = 'left'; g.fillText(String(it.label || ''), x0, top + 20);
        if (it.note) { g.fillStyle = '#5a6c64'; g.font = font(13); g.fillText(String(it.note), x0, top + rowH - 12); }
        if (it.kind === 'bar') {
          const maxV = Math.max(...items.filter(x => x.kind === 'bar').map(x => Number(x.value) || 1));
          const w = Math.max(4, (Number(it.value) / maxV) * (x1 - x0 - 20));
          g.fillStyle = idx === 0 ? '#a85030' : '#2a7353'; g.fillRect(x0, top + 32, w, 16);
          g.fillStyle = '#1b332c'; g.font = font(13, 400, 'ui-monospace,monospace'); g.textAlign = 'left'; g.fillText(Number(it.value).toLocaleString('en-US'), x0 + w + 8, top + 45);
        } else {
          const y = top + 44; g.strokeStyle = 'rgba(27,51,44,.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
          const xOf = s => x0 + s * (x1 - x0);
          for (const t of [0, 0.5, 0.875, 1]) { g.strokeStyle = 'rgba(27,51,44,.25)'; g.beginPath(); g.moveTo(xOf(t), y - 5); g.lineTo(xOf(t), y + 5); g.stroke(); g.fillStyle = '#5a6c64'; g.font = font(11, 400, 'ui-monospace,monospace'); g.textAlign = 'center'; g.fillText(t === 0.5 ? '1/2' : t === 0.875 ? '7/8' : String(t), xOf(t), y + 20); }
          if (it.kind === 'half-plane') {
            const a = Number(it.from) || 0, b = Number(it.to) || 1;
            g.fillStyle = 'rgba(148,105,31,.35)'; g.fillRect(xOf(a), y - 18, xOf(b) - xOf(a), 36);
            g.strokeStyle = '#94691f'; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(xOf(a), y - 24); g.lineTo(xOf(a), y + 24); g.stroke(); g.setLineDash([]);
          } else {
            const at = Number.isFinite(it.at) ? it.at : 0.5;
            g.strokeStyle = '#a85030'; g.lineWidth = 5; g.beginPath(); g.moveTo(xOf(at), y - 26); g.lineTo(xOf(at), y + 26); g.stroke();
          }
        }
      });
    } else if (v.type === 'proof-relations') {
      const nodes = Array.isArray(p.nodes) ? p.nodes.slice(0, 6) : [], edges = Array.isArray(p.edges) ? p.edges : [];
      const cols = Math.min(nodes.length, 4), rows = Math.ceil(nodes.length / cols);
      const pos = new Map();
      nodes.forEach((n, i) => { const c = i % cols, r = Math.floor(i / cols); pos.set(n.id, { x: 80 + (c + 0.5) * (W - 160) / cols, y: 110 + (r + 0.5) * (H - 220) / Math.max(1, rows) }); });
      const shown = Math.max(1, Math.ceil(progress * nodes.length));
      for (const e of edges) {
        const a = pos.get(e.from), b = pos.get(e.to); if (!a || !b) continue;
        g.strokeStyle = e.dashed ? '#a85030' : 'rgba(27,51,44,.55)'; g.lineWidth = 2; g.setLineDash(e.dashed ? [7, 5] : []); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]);
        if (e.label) { g.fillStyle = '#5a6c64'; g.font = font(12); g.textAlign = 'center'; g.fillText(String(e.label), (a.x + b.x) / 2, (a.y + b.y) / 2 - 8); }
      }
      nodes.forEach((n, i) => {
        const pt = pos.get(n.id), active = i < shown; const bw = Math.min(190, (W - 160) / cols - 18), bh = 54;
        const status = n.status || 'author-declaration';
        g.globalAlpha = active ? 1 : 0.28;
        roundRect(g, pt.x - bw / 2, pt.y - bh / 2, bw, bh, 10);
        g.fillStyle = i === shown - 1 ? 'rgba(255,255,255,.98)' : '#fffdf6'; g.fill(); g.strokeStyle = STATUS_COLORS[status] || '#1b332c'; g.lineWidth = 2.5; g.stroke();
        g.fillStyle = '#1b332c'; g.font = font(14, 600); g.textAlign = 'center'; g.textBaseline = 'middle';
        wrapText(g, String(n.label || ''), pt.x, pt.y - (n.status ? 8 : 0), bw - 14, 17, 2);
        if (n.status) { g.fillStyle = STATUS_COLORS[status] || '#1b332c'; g.font = font(11, 500); g.fillText(STATUS_LABELS[status] || status, pt.x, pt.y + 16); }
        g.textBaseline = 'alphabetic'; g.globalAlpha = 1;
      });
      if (p.note) { g.fillStyle = '#a85030'; g.font = font(14, 500); g.textAlign = 'left'; g.fillText(String(p.note), 60, H - 34); }
    } else if (v.type === 'timeline') {
      const events = Array.isArray(p.events) ? p.events.slice(0, 8) : [];
      g.fillStyle = '#5a6c64'; g.font = font(15, 600); g.textAlign = 'center';
      g.fillText('时间脉络', W / 2, 74);
      const y = H * 0.54, x0 = 70, x1 = W - 70;
      g.strokeStyle = 'rgba(27,51,44,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
      events.forEach((ev, i) => {
        const x = events.length === 1 ? (x0 + x1) / 2 : x0 + (i / (events.length - 1)) * (x1 - x0);
        const hot = p.highlight === ev.date || (p.highlight && String(ev.date) === String(p.highlight));
        g.strokeStyle = hot ? '#a85030' : 'rgba(27,51,44,.45)'; g.lineWidth = hot ? 3 : 1.5; g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x, y + 16); g.stroke();
        if (hot) { const r = 8 + 5 * Math.abs(Math.sin(progress * Math.PI)); g.fillStyle = 'rgba(168,80,48,.25)'; g.beginPath(); g.arc(x, y, r + 6, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = hot ? '#a85030' : '#1b332c'; g.beginPath(); g.arc(x, y, hot ? 8 : 5, 0, Math.PI * 2); g.fill();
        g.font = font(14, hot ? 700 : 500, 'ui-monospace,monospace'); g.textAlign = 'center'; g.fillText(String(ev.date), x, y - 28);
        g.fillStyle = hot ? '#a85030' : '#1b332c'; g.font = font(14, hot ? 600 : 400); wrapText(g, String(ev.label || ''), x, y + 44, Math.max(90, (x1 - x0) / Math.max(1, events.length) - 12), 18, 2);
      });
    } else {
      g.fillStyle = '#5a6c64'; g.font = font(18); g.fillText('（未知画面类型）', 60, 80);
    }
    // progress bar inside frame
    g.fillStyle = 'rgba(27,51,44,.12)'; g.fillRect(14, H - 20, W - 28, 4);
    g.fillStyle = '#a85030'; g.fillRect(14, H - 20, (W - 28) * Math.max(0, Math.min(1, progress)), 4);
  }

  function createPlayer(container, opts) {
    const { storyboard, archives, zeros100 = [], language = 'zh', onOpenSource = null, math = null } = opts;
    const shots = storyboard.shots || [];
    const root = document.createElement('div'); root.className = 'rm-player';
    const canvas = document.createElement('canvas'); canvas.className = 'rm-canvas'; canvas.width = 960; canvas.height = 540; canvas.tabIndex = 0;
    canvas.setAttribute('role', 'button'); canvas.setAttribute('aria-label', '当前分镜画面：点击打开出处');
    const cap = document.createElement('p'); cap.className = 'rm-caption'; cap.setAttribute('aria-live', 'polite');
    const bar = document.createElement('div'); bar.className = 'rm-controls';
    const btnPlay = document.createElement('button'); btnPlay.type = 'button'; btnPlay.className = 'rm-btn rm-play'; btnPlay.textContent = '▶ 播放';
    const btnPrev = document.createElement('button'); btnPrev.type = 'button'; btnPrev.className = 'rm-btn'; btnPrev.textContent = '‹'; btnPrev.setAttribute('aria-label', '上一镜');
    const btnNext = document.createElement('button'); btnNext.type = 'button'; btnNext.className = 'rm-btn'; btnNext.textContent = '›'; btnNext.setAttribute('aria-label', '下一镜');
    const seek = document.createElement('input'); seek.type = 'range'; seek.className = 'rm-seek'; seek.min = '0'; seek.max = '1000'; seek.value = '0'; seek.setAttribute('aria-label', '播放进度');
    const time = document.createElement('span'); time.className = 'rm-time'; time.textContent = '0:00 / 0:00';
    const speedSel = document.createElement('select'); speedSel.className = 'rm-select'; speedSel.setAttribute('aria-label', '播放速度');
    for (const s of ['0.75', '1', '1.25', '1.5', '2']) { const o = document.createElement('option'); o.value = s; o.textContent = s + '×'; if (s === '1') o.selected = true; speedSel.append(o); }
    const btnSub = document.createElement('button'); btnSub.type = 'button'; btnSub.className = 'rm-btn'; btnSub.textContent = '字幕：开'; btnSub.setAttribute('aria-pressed', 'true');
    const btnVoice = document.createElement('button'); btnVoice.type = 'button'; btnVoice.className = 'rm-btn'; btnVoice.textContent = '旁白：关'; btnVoice.setAttribute('aria-pressed', 'false');
    const btnSrc = document.createElement('button'); btnSrc.type = 'button'; btnSrc.className = 'rm-btn rm-src'; btnSrc.textContent = '看当前出处 ↗';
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
    function narrationText(shot) {
      if (language === 'en' && shot.narrationEn) return shot.narrationEn;
      return shot.narration || '';
    }
    function shotAt(t) { let acc = 0; for (let i = 0; i < durs.length; i++) { if (t < acc + durs[i] || i === durs.length - 1) return { i, local: Math.max(0, Math.min(durs[i], t - acc)) }; acc += durs[i]; } return { i: 0, local: 0 }; }
    function speak(shot) {
      if (!voice) return;
      try {
        if (typeof speechSynthesis === 'undefined' || !window.SpeechSynthesisUtterance) return;
        speechSynthesis.cancel();
        const text = narrationText(shot);
        const u = new SpeechSynthesisUtterance(text);
        u.lang = language === 'en' ? 'en-US' : 'zh-CN'; u.rate = Math.min(2, Math.max(0.5, speed));
        speechSynthesis.speak(u);
      } catch { /* speech unavailable: subtitles remain */ }
    }
    function paint() {
      const shot = currentShot(); if (!shot) return;
      const local = elapsed - startOf(index);
      const prog = Math.max(0, Math.min(1, local / durs[index]));
      drawVisual(g, canvas.width, canvas.height, shot, prog, { zeros100, math });
      cap.textContent = subs ? narrationText(shot) : '';
      cap.hidden = !subs;
      const ref = archives ? archives.refInfo(shot.sourceRef) : null;
      srcLine.textContent = ref && ref.source ? `出处：${ref.source.title}${ref.anchorLabel ? ' · ' + ref.anchorLabel : ''}` : `出处：${shot.sourceRef}`;
      seek.value = String(Math.round((elapsed / total) * 1000));
      time.textContent = `${fmtTime(elapsed)} / ${fmtTime(total)}`;
      btnPlay.textContent = playing ? '❚❚ 暂停' : (ended ? '↻ 重播' : '▶ 播放');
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
    btnSub.addEventListener('click', () => { subs = !subs; btnSub.textContent = subs ? '字幕：开' : '字幕：关'; btnSub.setAttribute('aria-pressed', String(subs)); paint(); });
    btnVoice.addEventListener('click', () => {
      const ok = typeof speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
      if (!ok) { btnVoice.textContent = '旁白：不可用'; btnVoice.disabled = true; return; }
      voice = !voice; btnVoice.textContent = voice ? '旁白：开' : '旁白：关'; btnVoice.setAttribute('aria-pressed', String(voice));
      if (voice && playing) speak(currentShot()); else if (!voice) { try { speechSynthesis.cancel(); } catch {} }
    });
    const openSource = () => { const shot = currentShot(); if (shot && onOpenSource) onOpenSource(shot.sourceRef, shot); };
    canvas.addEventListener('click', openSource);
    canvas.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSource(); } });
    btnSrc.addEventListener('click', openSource);
    paint();
    return {
      root, play, pause, seekTo, openSource,
      getState: () => ({ index, elapsed, total, playing, speed, subtitles: subs, voice }),
      setLanguage: () => {}, destroy() { pause(); cancelAnimationFrame(raf); root.remove(); }
    };
  }

  // ── AI task sheet & storyboard import ──
  function aiTaskSheet(archive, archives, { language = 'zh', duration = 75, difficulty = 'intermediate', focus = 'statement,scope,evidence' } = {}) {
    const sources = (archive.sourceIds || []).map(id => { const s = archives.source(id); return s ? `- ${s.id}：${s.title}（${s.author}，${s.date}，${s.version}）\n  ${s.url}\n  可用出处锚点：${(s.anchors || []).join('、')}` : ''; }).filter(Boolean).join('\n');
    const refs = (archive.interpretations.closeReading || []).map(c => `- ${c.ref}：${c.plain}`).join('\n');
    const unverified = (archive.interpretations.structure.unverified || []).map(u => '- ' + u).join('\n');
    return [
      `你是数学研究助理。请为下面这份研究档案写一份可直接导入本站放映角的分镜（storyboard）。`,
      `语言：${language === 'en' ? 'English' : '中文'}；目标总时长约 ${duration} 秒；难度：${difficulty}；重点：${focus}。`,
      `硬性要求：`,
      `1. 只使用下面列出的来源与原文位置；每一镜必须给出 sourceRef，格式为 "源ID#锚点"（例如 src:oai-384-paper#theorem:1.1），锚点必须在下面列出的可用锚点中。`,
      `2. 区分作者声明、预印本、形式化证明、外部核对、本项目执行；本项目没有重跑的就写 not-run。不得超出档案的 scope；不得写“证明了”“已获认可”等越界结论。`,
      `3. 画面必须解释旁白：visual.type 只能取 ${VISUAL_TYPES.join('、')} 之一；params 按类型提供（number-line-region: sigmaMin,sigmaMax,line,boundary,highlightRegion；zeros-on-line: count,label；prime-staircase-waves: maxX,zeroCount；claim-scope-compare: items[{label,kind,at/from/to/value,note}]；proof-relations: nodes[{id,label,status}],edges[{from,to,label,dashed}],note；timeline: events[{date,label}],highlight）。`,
      `4. 每镜 5–15 秒；总时长尽量接近 ${duration} 秒；只返回 JSON，不要 Markdown 代码块，不要解释。`,
      `返回 JSON 结构：{"title":"…","targetDuration":${duration},"language":"${language}","difficulty":"${difficulty}","focus":["…"],"shots":[{"id":"s1","narration":"…","visual":{"type":"…","params":{}},"sourceRef":"src:…#…","data":{},"duration":8}]}`,
      ``,
      `档案：${archive.id} · ${archive.title}`,
      `一句话：${archive.oneLine}`,
      `陈述：${archive.statement}`,
      `范围：${archive.scope}`,
      `证据状态：${(archive.evidenceStatus || []).map(s => archives.EVIDENCE_LABELS[s] || s).join('、')}`,
      ``,
      `来源：`,
      sources,
      ``,
      `已核读的原文位置与白话：`,
      refs,
      ``,
      `明确未核实 / 不能越过：`,
      unverified
    ].join('\n');
  }

  function parseStoryboardJSON(text, { maxBytes = 256 * 1024 } = {}) {
    const raw = String(text || '');
    if (raw.length > maxBytes) throw new Error('分镜文件过大（上限 256 KB）');
    let obj;
    try { obj = JSON.parse(raw); } catch (e) { throw new Error('不是有效的 JSON：' + e.message); }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('分镜必须是 JSON 对象');
    if (typeof obj.title !== 'string' || !obj.title.trim()) throw new Error('缺少 title');
    if (!Array.isArray(obj.shots) || obj.shots.length < 1) throw new Error('缺少 shots 数组');
    if (obj.shots.length > 40) throw new Error('shots 过多（上限 40）');
    const shots = obj.shots.map((s, i) => {
      if (!s || typeof s !== 'object') throw new Error(`第 ${i + 1} 镜不是对象`);
      if (typeof s.narration !== 'string' || !s.narration.trim()) throw new Error(`第 ${i + 1} 镜缺少 narration`);
      if (s.narration.length > 2000) throw new Error(`第 ${i + 1} 镜旁白过长`);
      if (s.narrationEn !== undefined && typeof s.narrationEn !== 'string') throw new Error(`第 ${i + 1} 镜 narrationEn 无效`);
      if (!s.visual || !VISUAL_TYPES.includes(s.visual.type)) throw new Error(`第 ${i + 1} 镜 visual.type 无效`);
      if (!s.visual.params || typeof s.visual.params !== 'object' || Array.isArray(s.visual.params)) throw new Error(`第 ${i + 1} 镜 visual.params 必须是对象`);
      if (typeof s.sourceRef !== 'string' || !/^src:[a-z0-9-]+#[a-z0-9.:-]+$/i.test(s.sourceRef)) throw new Error(`第 ${i + 1} 镜 sourceRef 格式无效（应为 源ID#锚点）`);
      const duration = Number(s.duration);
      if (!Number.isFinite(duration) || duration < 2 || duration > 120) throw new Error(`第 ${i + 1} 镜 duration 需在 2–120 秒之间`);
      if (s.data !== undefined && (typeof s.data !== 'object' || s.data === null || Array.isArray(s.data))) throw new Error(`第 ${i + 1} 镜 data 必须是对象`);
      return { id: typeof s.id === 'string' && s.id ? s.id.slice(0, 40) : `s${i + 1}`, narration: s.narration.slice(0, 2000), ...(s.narrationEn ? { narrationEn: s.narrationEn.slice(0, 2000) } : {}), visual: { type: s.visual.type, params: JSON.parse(JSON.stringify(s.visual.params).slice(0, 20000)) }, sourceRef: s.sourceRef, data: s.data || {}, duration };
    });
    return {
      id: 'ai-draft:' + Date.now().toString(36),
      aiDraft: true,
      title: obj.title.slice(0, 160),
      targetDuration: Number(obj.targetDuration) || shots.reduce((a, s) => a + s.duration, 0),
      language: obj.language === 'en' ? 'en' : 'zh',
      difficulty: ['beginner', 'intermediate', 'research'].includes(obj.difficulty) ? obj.difficulty : 'intermediate',
      focus: Array.isArray(obj.focus) ? obj.focus.slice(0, 8).map(String) : ['statement'],
      shots
    };
  }

  function openScienceFilmSteps() {
    return [
      '打开 Open-Science 1.4.5（本项目的目标产品版本），进入包含本次研究档案的会话。',
      '在会话中确认或新增一次真实运行（Run），保存输入、参数、输出与来源；不要把离线导出的 Markdown/JSON 改名为 .science。',
      '从产品实际提供的 Research Film 入口，以该会话为输入生成研究影片（导出请求没有分支筛选参数）。',
      '核对产品存储的影片产物、预览与来源记录；影片可播放不等于科学审核通过，本项目仍需人工审阅解读与结论范围。',
      '如果当前宿主没有声明支持影片能力，此入口不显示按钮，请按上述步骤在 Open-Science 产品内操作。'
    ];
  }

  const api = Object.freeze({ VISUAL_TYPES, createPlayer, aiTaskSheet, parseStoryboardJSON, openScienceFilmSteps, drawVisual });
  if (typeof window !== 'undefined') window.ResearchMedia = api;
  if (typeof globalThis !== 'undefined') globalThis.ResearchMedia = api;
})();
