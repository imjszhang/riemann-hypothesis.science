/* Present only the notebook projection the reader has chosen. No slide,
 * question or speaker note is sent through the Agent state channel. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const join = values => values.filter(Boolean).join(' · ');
  function question(row) {
    switch (row.type) {
      case 'lead':
        if (row.params?.claim === 'claim:finite-not-proof') return uiText('building.guestFinite');
        if (row.params?.claim === 'claim:oai-003-scope') return uiText('building.guestScope');
        if (row.params?.claim) return uiText('building.guestClaim');
        return uiText('building.projectLead');
      case 'chart': return row.params?.grid === 'zeta-65-v1' ? uiText('building.terrainProject')
        : row.params?.ks ? uiText('building.projectWave') : uiText('building.projectGap');
      case 'plan': return uiText('building.projectPlan');
      case 'response':
      case 'result': return uiText('building.projectReply');
      case 'reading':
      case 'archive': return uiText('building.projectReading');
      case 'comparison': return uiText('building.projectScope');
      default: return uiText('building.projectNote');
    }
  }
  function chart(row) {
    const p = row.params;
    if (row.type !== 'chart' || !p || !row.summary) return null;
    if (p.grid === 'zeta-65-v1') return window.ClassroomLocation.forEntry(row);
    if (p.maxX === 60 && p.points === 1200 && Array.isArray(p.ks) && p.ks.length === 2) {
      return window.ClassroomLocation.forEntry(row);
    }
    if (Number.isInteger(p.first) && p.last === p.first + 1) {
      return window.ClassroomLocation.parse('zeros', { pair: p.first });
    }
    return null;
  }
  // Keep just the references for records with follow-ups. Rebase citation
  // numbers after filtering, including references shared by multiple records.
  function followups(packet, selected) {
    const records = [], references = [], questions = [], refs = new Map();
    packet.records.forEach((record, i) => {
      const question = selected[i]?.trim();
      if (!question) return;
      const row = { ...record };
      if (row.sourceNumbers) row.sourceNumbers = row.sourceNumbers.map(n => {
        if (!refs.has(n)) {
          references.push(packet.references[n - 1]);
          refs.set(n, references.length);
        }
        return refs.get(n);
      });
      records.push(row);
      questions.push(uiText('building.projectNumber', records.length) + ' · ' + question);
    });
    return {
      title: uiText('building.projectHandoff', records.length), task: uiText('building.projectAsk'),
      question: [packet.question, ...questions].filter(Boolean).join('\n'), records, references
    };
  }
  const printStyles = `
    * { box-sizing:border-box }
    :root { background:#f1eee6; color:#193933; font:16px/1.62 system-ui,sans-serif }
    body { background:#fffffb; margin:2em auto; max-width:910px; padding:clamp(20px,6vw,62px); overflow-wrap:anywhere }
    small { color:#37665c; font-size:13px; letter-spacing:.05em; font-weight:650 }
    h1, h2, h3 { line-height:1.22; margin:12px 0; font-family:Georgia,'Songti SC',serif }
    h1 { font-size:clamp(27px,5vw,43px) }
    h2 { font-size:clamp(23px,4vw,31px) }
    p { margin:8px 0; white-space:pre-wrap }
    article { margin-top:40px; padding-top:22px; border-top:4px solid }
    .bu-screen-q { padding:16px; border-left:4px solid #bd6d32; background:#f7f1df; margin:16px 0 }
    .bu-screen-q strong { font-size:1.16em; display:block; font-weight:600 }
    .bu-screen-extra { white-space:pre-wrap; font-size:.875em }
    .bu-screen-facts { font-size:.88em; color:#40524c }
    .bu-screen-rule { font-size:.9em; margin:15px 0; color:#714320 }
    figure { margin:16px 0; break-inside:avoid }
    figcaption { color:#435550; font-size:13px }
    img { width:100%; display:block; margin-bottom:.5em }
    dl { font-size:.88em }
    dt { margin:12px 0 3px; font-weight:700 }
    a { color:#096256; text-underline-offset:.17em }
    pre { white-space:pre-wrap; font-size:13px; padding:12px; background:#e8efe9 }
    .bu-print-params { display:flex; flex-wrap:wrap; gap:5px 13px; padding:9px 12px; background:#ebf1ec; font-size:12px }
    .bu-print-params span { min-width:0; max-width:100%; overflow-wrap:anywhere }
    .bu-print-params code { font:inherit; font-variant-numeric:tabular-nums }
    .bu-print-params b { color:#123d36; margin-right:.4em }
    @page {
      size:A4; margin:15mm 16mm 16mm;
      @bottom-left { content:"Riemann-Hypothesis.science"; color:#45756b; font:8pt Georgia,serif }
      @bottom-right { content:counter(page) " / " counter(pages); color:#45756b; font:9pt system-ui,sans-serif }
    }
    @media print {
      :root { font-size:10.5pt; line-height:1.48; background:#fff }
      figcaption { margin-top:5pt }
      img { width:auto; height:auto; max-width:100%; max-height:81mm; margin:auto }
      .bu-print-params { font-size:8.5pt; padding:6pt; break-inside:avoid }
      article:first-of-type img { max-height:73mm }
      .bu-screen-refs a::after { color:#445652; overflow-wrap:anywhere; line-height:1.35 }
      .bu-screen-facts h3 { margin:7pt 0 3pt }
      pre { break-inside:avoid; padding:6pt 0 }
      .bu-screen-refs p { break-inside:avoid }
      .bu-screen-q { padding:5pt 8pt; margin:10pt 0 }
      .bu-screen-rule, figure { margin:9pt 0 }
      body { margin:0; padding:0; background:#fff }
      small { font-size:9pt }
      h1 { font-size:22pt }
      h2 { font-size:18pt }
      article { margin:0; padding:10pt 0 0 }
      article+article { break-before:page }
      article:first-of-type { margin-top:12pt }
      h1,h2,h3,dt,.bu-screen-q { break-after:avoid }
      a::after { content:"  " attr(href); display:block; font-size:8pt }
      figcaption,pre { font-size:8.5pt }
    }
  `;
  function create(ctx) {
    const { el, button, external, illustrate, idle } = ctx;
    const modal = document.getElementById('buildingProjection');
    const personal = new Map(), borrowed = new WeakMap();
    let packet, ids, cursor, revealed, writing, firstQuestion = true, trigger, guest, remembered, onReturn;
    function close() {
      if (!modal.open) return false;
      modal.close();
      modal.replaceChildren();
      idle(false);
      onReturn?.(cursor);
      const back = trigger?.isConnected ? trigger : document.getElementById(trigger?.id || '');
      (back || document.getElementById('buildingDesk')).focus({ preventScroll: true });
      trigger = packet = ids = remembered = onReturn = null;
      return true;
    }
    function links(parent, row) {
      if (!row.sourceNumbers?.length) return;
      const card = el(parent, 'section', 'bu-screen-refs');
      el(card, 'h3', '', uiText('building.projectRefs'));
      for (const i of row.sourceNumbers) {
        const ref = packet.references[i - 1];
        const text = '[' + i + '] ' + join([ref.title || ref.id || uiText('building.projectReference', i),
          ref.author, ref.date, ref.version]);
        const item = el(card, 'p');
        if (!external(item, ref.url, text + ' ↗')) item.textContent = text;
      }
    }
    function evidence(parent, row, print = false) {
      const spot = chart(row);
      const block = el(parent, 'div', 'bu-screen-results');
      const text = el(block, 'div', 'bu-screen-source');
      if (spot) {
        block.classList.add('has-figure');
        const figure = el(block, 'figure');
        const canvas = document.createElement('canvas');
        canvas.width = 1440;
        canvas.height = spot.focus.view === 'terrain' ? 910 : spot.target === 'zeros' ? 712 : 850;
        illustrate(canvas, spot);
        if (print) {
          const img = el(figure, 'img');
          img.alt = row.title;
          img.src = canvas.toDataURL('image/png');
        } else {
          canvas.setAttribute('aria-label', row.summary);
          canvas.setAttribute('role', 'img');
          figure.append(canvas);
        }
        el(figure, 'figcaption', '', uiText('building.projectPlot'));
      }
      if (row.summary) {
        const body = el(text, 'p', 'bu-screen-body', row.summary);
        if (row.type === 'chart') {
          // Keep a small scientific exponent on the same line as its mantissa.
          const values = row.summary.split(/(-?[0-9](?:\.[0-9]{1,15})?[Ee][+-][0-9]{1,3})/);
          if (values.length > 1 && values.length < 120) {
            body.replaceChildren();
            values.forEach((value,i) => {
              if (i % 2) el(body,'span','',value).style.whiteSpace = 'nowrap';
              else body.append(value);
            });
          }
        }
      }
      if (row.observation) el(text, 'p', 'bu-screen-extra', row.observation);
      if (row.note) el(text, 'p', 'bu-screen-rule', row.note);
      if (row.annotation) {
        el(text, 'small', '', uiText('building.comment'));
        el(text, 'p', 'bu-screen-extra', row.annotation);
      }
      const facts = el(parent, print ? 'section' : 'details', 'bu-screen-facts');
      el(facts, print ? 'h3' : 'summary', '', uiText('building.projectOrigin'));
      el(facts, 'p', '', join([row.source, row.createdAt, row.archiveId, row.archiveVersion]));
      if (row.authors) el(facts, 'p', '', join(row.authors));
      if (row.evidenceStatus) el(facts, 'p', '', join(row.evidenceStatus));
      if (print && row.params && typeof row.params === 'object' && Object.keys(row.params).length <= 16) {
        const fields = el(facts, 'div', 'bu-print-params');
        for (const [key, value] of Object.entries(row.params)) {
          if (value === undefined) continue;
          const field = el(fields, 'span');
          el(field, 'b', '', key);
          el(field, 'code', '', typeof value === 'string' ? value : JSON.stringify(value));
        }
      } else if (row.params) el(facts, 'pre', '', JSON.stringify(row.params, null, print ? 0 : 2));
      if (!row.summary && !row.observation && !row.note) facts.open = true;
      links(parent, row);
    }
    function prompt(parent, row) {
      const q = el(parent, 'div', 'bu-screen-q');
      el(q, 'small', '', uiText('building.projectTopic'));
      el(q, 'strong', '', question(row));
    }
    function handout() {
      const html = window.ClassroomDocument.documentText(ctx, packet.title, printStyles, parent => {
        el(parent, 'small', '', (guest ? uiText('building.guestLabel') : uiText('building.projectLeadIn')) + '  /  ' + uiText('building.projectFile'));
        if (guest) el(parent, 'p', 'bu-screen-rule', uiText('building.guestPrint'));
        el(parent, 'h1', '', packet.title);
        el(parent, 'p', '', packet.question || packet.task);
        for (const [i, row] of packet.records.entries()) {
          const item = el(parent, 'article');
          el(item, 'small', '', uiText('building.packetRecord', i + 1, window.ClassroomMaterials.typeName(row.type)));
          el(item, 'h2', '', row.title);
          prompt(item, row);
          evidence(item, row, true);
        }
      });
      ctx.download('seminar-handout.html', html, 'text/html;charset=utf-8');
    }
    function inquiries() {
      return ids.map(id => remembered.get(id) || '');
    }
    function toBrief() {
      const selected = followups(guest ? { ...packet, question: '' } : packet, inquiries());
      if (!selected.records.length) return;
      if (guest) {
        // Neither the imported task nor its introductory question can
        // address an Agent. Only the reader's follow-ups head this brief.
        selected.task = uiText('building.guestAsk');
      }
      const text = window.ClassroomMaterials.textFor(selected);
      close();
      ctx.openBrief({ type: 'brief', title: selected.title, data: { text } });
    }
    function editor(parent, row, badge) {
      const panel = el(parent, 'aside', 'bu-screen-side');
      const head = el(panel, 'div', 'bu-line');
      el(head, 'h3', '', uiText('building.projectNotes'));
      const fold = button(head, '×', () => { writing = false; render('projectionNotes'); }, 'bu-round');
      fold.setAttribute('aria-label', uiText('building.projectPanelClose'));
      fold.id = 'projectionFold';
      el(panel, 'p', '', uiText('building.projectCounter', cursor + 1, ids.length) + '  ·  ' + row.title);
      const id = ids[cursor];
      const input = ctx.field(panel, 'projectionQuestion', uiText('building.projectCapture'), remembered.get(id) || '',
        1200, update, 5);
      const fill = button(panel, uiText('building.projectQuestionHint'), () => {
        input.value = question(row);
        update(input.value);
        input.focus();
      }, 'bu-subtle');
      fill.id = 'projectionUse';
      el(panel, 'p', 'bu-screen-warning', uiText('building.projectWarning'));
      const draft = button(panel, '', toBrief, 'bu-primary');
      draft.id = 'projectionDraft';
      function update(value) {
        if (value) remembered.set(id, value);
        else remembered.delete(id);
        const n = inquiries().filter(s => s.trim()).length;
        draft.disabled = !n;
        fill.disabled = Boolean(value.trim());
        draft.textContent = uiText('building.projectDraft', n);
        badge.textContent = uiText('building.projectNotes') + ' · ' + n;
      }
      update(input.value);
    }
    function move(index, focus) {
      if (index < 0 || index >= packet.records.length) return;
      cursor = index;
      revealed = !firstQuestion;
      render(focus);
    }
    function flip() {
      revealed = !revealed;
      if (window.innerWidth <= 835) writing = false;
      render('projectionReveal');
    }
    function render(focus) {
      if (!packet) return;
      const { records } = packet;
      const row = records[cursor], typeName = window.ClassroomMaterials.typeName(row.type);
      const fragment = document.createDocumentFragment();
      const top = el(fragment, 'div', 'bu-screen-top');
      el(top, 'span', 'bu-screen-brand', guest ? uiText('building.guestLabel') : uiText('building.projectLeadIn'));
      const chooser = el(top, 'select');
      chooser.id = 'projectionIndex';
      chooser.setAttribute('aria-label', uiText('building.projectSteps'));
      for (const [i, item] of records.entries()) el(chooser, 'option', '', (i + 1) + '   /   ' + item.title).value = i;
      chooser.value = cursor;
      chooser.addEventListener('change', () => move(Number(chooser.value), chooser.id));
      const i18n = window.ClassroomI18n;
      const target = i18n.locale === 'en' ? 'zh-CN' : 'en';
      const language = button(top, '', () => i18n.changeLanguage(target), 'bu-screen-control');
      language.id = 'projectionLanguage';
      language.title = uiText('common.switch');
      language.setAttribute('aria-label', language.title);
      el(language, 'span', '', target === 'en' ? 'EN' : '中文').lang = target;
      const print = button(top, '', handout, 'bu-screen-control');
      el(print, 'span', 'bu-handout-long', uiText('building.projectHandout'));
      el(print, 'span', 'bu-handout-short', uiText('building.projectHandoutShort'));
      print.setAttribute('aria-label', uiText('building.projectHandout'));
      print.id = 'projectionHandout';
      print.title = uiText('building.projectHandoutHint');
      const exit = button(top, '×', close, 'bu-screen-control bu-screen-round');
      exit.setAttribute('aria-label', uiText('building.projectClose'));
      exit.id = 'projectionClose';
      const wrap = el(fragment, 'div', 'bu-screen-wrap');
      const article = el(wrap, 'article', 'bu-screen-slide' + (revealed ? ' has-evidence' : ''));
      article.id = 'projectionSlide';
      article.tabIndex = 0;
      article.setAttribute('aria-label', row.title);
      const inside = el(article, 'div', 'bu-screen-inner');
      const cap = el(inside, 'div', 'bu-screen-meta');
      el(cap, 'small', '', typeName);
      const phase = revealed ? uiText('building.projectReveal') : uiText('building.projectMode');
      el(cap, 'small', '', guest ? uiText('building.guestLabel') + ' · ' + phase : phase);
      el(cap, 'small', '', uiText('building.projectCounter', cursor + 1, records.length));
      const title = el(inside, 'h2', '', row.title);
      title.id = 'projectionHeading';
      const announcement = el(fragment, 'span', 'bu-sr', [cap.textContent, row.title,
        revealed ? '' : question(row)].join('  '));
      announcement.setAttribute('role', 'status');
      if (revealed) evidence(inside, row);
      else {
        prompt(inside, row);
        if (packet.question) el(inside, 'p', 'bu-screen-focus', packet.question);
        el(inside, 'p', 'bu-screen-keys', uiText('building.projectHow'));
      }
      const rail = el(fragment, 'div', 'bu-screen-bottom');
      const mode = el(rail, 'label', 'bu-screen-mode');
      mode.title = uiText('building.projectSwitch');
      const first = el(mode, 'input');
      first.id = 'projectionMode';
      first.type = 'checkbox';
      first.checked = firstQuestion;
      first.addEventListener('change', () => { firstQuestion = first.checked; });
      el(mode, 'span', '', uiText('building.projectPrompts'));
      const controls = el(rail, 'div', 'bu-screen-controls');
      const bar = el(controls, 'progress');
      bar.max = records.length;
      bar.value = cursor + 1;
      bar.setAttribute('aria-label', uiText('building.projectCounter', cursor + 1, records.length));
      const prev = button(controls, '‹', () => move(cursor - 1, 'projectionReveal'), 'bu-screen-control bu-screen-round');
      prev.id = 'projectionPrev';
      prev.disabled = cursor === 0;
      prev.setAttribute('aria-label', uiText('building.projectPrev'));
      const reveal = button(controls, revealed ? uiText('building.projectHide') : uiText('building.projectShow'), flip, 'bu-screen-flip');
      reveal.id = 'projectionReveal';
      reveal.setAttribute('aria-expanded', String(revealed));
      reveal.setAttribute('aria-controls', 'projectionSlide');
      const next = button(controls, '›', () => move(cursor + 1, 'projectionReveal'), 'bu-screen-control bu-screen-round');
      next.id = 'projectionNext';
      next.disabled = cursor === records.length - 1;
      next.setAttribute('aria-label', uiText('building.projectNext'));
      const count = inquiries().filter(s => s.trim()).length;
      const notes = button(rail, uiText('building.projectNotes') + ' · ' + count,
        () => { writing = !writing; render(writing ? 'projectionQuestion' : 'projectionNotes'); }, 'bu-screen-control');
      notes.id = 'projectionNotes';
      notes.setAttribute('aria-label', writing ? uiText('building.projectPanelClose') : uiText('building.projectOpenNote'));
      notes.setAttribute('aria-expanded', String(writing));
      if (writing) editor(wrap, row, notes);
      modal.replaceChildren(fragment);
      modal.classList.toggle('is-writing', writing);
      modal.scrollTop = 0;
      if (focus && modal.open) {
        const control = document.getElementById(focus);
        (control && !control.disabled ? control : reveal).focus({ preventScroll: true });
      }
    }
    modal.addEventListener('cancel', event => { event.preventDefault(); close(); });
    modal.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (writing) { writing = false; render('projectionNotes'); }
        else close();
        return;
      }
      if (event.target.matches('textarea,input,select')) return;
      if (event.key === 'ArrowLeft') move(cursor - 1, 'projectionReveal');
      else if (event.key === 'ArrowRight') move(cursor + 1, 'projectionReveal');
      else if (event.key === 'Home') move(0, 'projectionReveal');
      else if (event.key === 'End') move(packet.records.length - 1, 'projectionReveal');
      else if (event.key === ' ' && !event.target.matches('button,a,summary')) flip();
      else return;
      event.preventDefault();
    });
    function start(selected, { guest: borrowedCopy = false, startAt = 0, onReturn: resume } = {}) {
      if (!selected?.records.length || modal.open) return;
      packet = selected;
      onReturn = resume;
      guest = borrowedCopy;
      // An identical imported slide must never reveal a private question
      // from another packet. Ejecting the file releases its question map.
      if (guest && !borrowed.has(packet)) borrowed.set(packet, new Map());
      remembered = guest ? borrowed.get(packet) : personal;
      ids = packet.records.map((r,i) => guest ? i : JSON.stringify([r, (r.sourceNumbers || []).map(n => packet.references[n - 1])]));
      cursor = startAt;
      revealed = !firstQuestion;
      writing = false;
      trigger = document.activeElement;
      render();
      modal.showModal();
      idle(true);
      document.getElementById('projectionReveal').focus({ preventScroll: true });
    }
    function refresh() {
      if (!modal.open) return;
      const active = document.activeElement;
      const selection = active?.id === 'projectionQuestion' && [active.selectionStart, active.selectionEnd];
      const slide = document.getElementById('projectionSlide');
      const top = slide.scrollTop;
      const expanded = slide.querySelector('details[open]');
      render(active?.id);
      const next = document.getElementById('projectionSlide');
      if (expanded) next.querySelector('details')?.setAttribute('open', '');
      next.scrollTop = top;
      if (selection) document.getElementById('projectionQuestion')?.setSelectionRange(...selection);
    }
    return { start, close, refresh };
  }
  window.ClassroomProjection = Object.freeze({ create, question, chart, followups });
})();
